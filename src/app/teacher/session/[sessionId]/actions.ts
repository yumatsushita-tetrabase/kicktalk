"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function startExplanation(sessionId: string) {
  const supabase = await createClient();
  const { data: ok, error } = await supabase.rpc("start_explanation", {
    p_session_id: sessionId,
  });
  if (error || !ok) return;
  revalidatePath(`/teacher/session/${sessionId}`);
}

export async function pauseExplanation(sessionId: string) {
  const supabase = await createClient();
  const { data: ok, error } = await supabase.rpc("pause_explanation", {
    p_session_id: sessionId,
  });
  if (error || !ok) return;
  revalidatePath(`/teacher/session/${sessionId}`);
}

export async function resumeExplanation(sessionId: string) {
  const supabase = await createClient();
  const { data: ok, error } = await supabase.rpc("resume_explanation", {
    p_session_id: sessionId,
  });
  if (error || !ok) return;
  revalidatePath(`/teacher/session/${sessionId}`);
}

export async function endSession(sessionId: string) {
  const supabase = await createClient();
  const { data: ok, error } = await supabase.rpc("end_session", {
    p_session_id: sessionId,
  });
  if (error || !ok) return;
  redirect("/teacher");
}
