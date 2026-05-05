"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function getSession(sessionId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: session } = await supabase
    .from("sessions")
    .select("id, status, explanation_seconds, explanation_started_at, teacher_id")
    .eq("id", sessionId)
    .eq("teacher_id", user.id)
    .maybeSingle();

  return { supabase, user, session };
}

export async function startExplanation(sessionId: string) {
  const { supabase, session } = await getSession(sessionId);
  if (!session || session.status !== "in_room") return;

  const now = new Date().toISOString();
  await supabase
    .from("sessions")
    .update({ status: "explanation_started", explanation_started_at: now })
    .eq("id", sessionId);

  await supabase.from("session_events").insert({
    session_id: sessionId,
    event_type: "explanation_started",
  });

  revalidatePath(`/teacher/session/${sessionId}`);
}

export async function pauseExplanation(sessionId: string) {
  const { supabase, session } = await getSession(sessionId);
  if (!session || session.status !== "explanation_started") return;

  const elapsed = session.explanation_started_at
    ? Math.floor((Date.now() - new Date(session.explanation_started_at).getTime()) / 1000)
    : 0;

  await supabase
    .from("sessions")
    .update({
      status: "paused",
      explanation_seconds: (session.explanation_seconds ?? 0) + elapsed,
      explanation_started_at: null,
    })
    .eq("id", sessionId);

  await supabase.from("session_events").insert({
    session_id: sessionId,
    event_type: "paused",
  });

  revalidatePath(`/teacher/session/${sessionId}`);
}

export async function resumeExplanation(sessionId: string) {
  const { supabase, session } = await getSession(sessionId);
  if (!session || session.status !== "paused") return;

  const now = new Date().toISOString();
  await supabase
    .from("sessions")
    .update({ status: "explanation_started", explanation_started_at: now })
    .eq("id", sessionId);

  await supabase.from("session_events").insert({
    session_id: sessionId,
    event_type: "resumed",
  });

  revalidatePath(`/teacher/session/${sessionId}`);
}

export async function endSession(sessionId: string) {
  const { supabase, session } = await getSession(sessionId);
  if (!session || session.status === "ended") return;

  let totalSeconds = session.explanation_seconds ?? 0;
  if (session.status === "explanation_started" && session.explanation_started_at) {
    totalSeconds += Math.floor(
      (Date.now() - new Date(session.explanation_started_at).getTime()) / 1000
    );
  }

  await supabase
    .from("sessions")
    .update({
      status: "ended",
      explanation_seconds: totalSeconds,
      explanation_started_at: null,
      ended_at: new Date().toISOString(),
    })
    .eq("id", sessionId);

  await supabase.from("session_events").insert({
    session_id: sessionId,
    event_type: "ended",
  });

  redirect("/teacher");
}
