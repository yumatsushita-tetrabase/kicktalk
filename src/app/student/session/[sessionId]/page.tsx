export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StudentCallUI } from "./StudentCallUI";

export default async function StudentSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;

  const cookieStore = await cookies();
  const studentProfileId = cookieStore.get("hkt_student")?.value;
  if (!studentProfileId) redirect("/parent");

  const supabase = await createClient();

  const { data: session } = await supabase
    .from("sessions")
    .select(
      "status, rate_per_min, explanation_seconds, explanation_started_at, users!sessions_teacher_id_fkey(display_name)"
    )
    .eq("id", sessionId)
    .eq("student_id", studentProfileId)
    .maybeSingle();

  if (!session) notFound();

  const teacherName =
    (session.users as unknown as { display_name: string } | null)?.display_name ?? "講師";

  return (
    <StudentCallUI
      sessionId={sessionId}
      teacherName={teacherName}
      ratePer_min={session.rate_per_min}
      initialStatus={session.status as "in_room" | "explanation_started" | "paused" | "ended"}
      initialExplanationSeconds={session.explanation_seconds ?? 0}
      initialExplanationStartedAt={session.explanation_started_at ?? null}
    />
  );
}
