export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  startExplanation,
  pauseExplanation,
  resumeExplanation,
  endSession,
} from "./actions";
import { TeacherCallUI } from "./TeacherCallUI";

export default async function TeacherSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: session } = await supabase
    .from("sessions")
    .select(
      "status, rate_per_min, explanation_seconds, explanation_started_at, student_profiles!sessions_student_id_fkey(name)"
    )
    .eq("id", sessionId)
    .eq("teacher_id", user!.id)
    .maybeSingle();

  if (!session) notFound();

  const studentName =
    (session.student_profiles as unknown as { name: string } | null)?.name ?? "生徒";

  return (
    <TeacherCallUI
      sessionId={sessionId}
      studentName={studentName}
      ratePer_min={session.rate_per_min}
      initialStatus={session.status as "in_room" | "explanation_started" | "paused" | "ended"}
      initialExplanationSeconds={session.explanation_seconds ?? 0}
      initialExplanationStartedAt={session.explanation_started_at ?? null}
      actionStart={startExplanation.bind(null, sessionId)}
      actionPause={pauseExplanation.bind(null, sessionId)}
      actionResume={resumeExplanation.bind(null, sessionId)}
      actionEnd={endSession.bind(null, sessionId)}
    />
  );
}
