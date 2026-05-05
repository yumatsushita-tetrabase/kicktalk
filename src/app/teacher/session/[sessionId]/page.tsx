export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { startExplanation, pauseExplanation, resumeExplanation, endSession } from "./actions";
import { AutoRefresh } from "../../_components/AutoRefresh";
import { ExplanationTimer } from "../../_components/ExplanationTimer";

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
    .select("status, rate_per_min, explanation_seconds, explanation_started_at, student_id, users!sessions_student_id_fkey(display_name)")
    .eq("id", sessionId)
    .eq("teacher_id", user!.id)
    .maybeSingle();

  if (!session) notFound();

  const studentName =
    (session.users as { display_name: string } | null)?.display_name ?? "生徒";

  const start = startExplanation.bind(null, sessionId);
  const pause = pauseExplanation.bind(null, sessionId);
  const resume = resumeExplanation.bind(null, sessionId);
  const end = endSession.bind(null, sessionId);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {session.status === "in_room" && <AutoRefresh intervalMs={5000} />}

      <h1 className="text-lg font-bold mb-1">{studentName} さんが入室中</h1>
      <p className="text-sm text-gray-500 mb-6">{session.rate_per_min}円/分</p>

      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 mb-6 text-center">
        <p className="text-xs text-gray-400 mb-1">説明時間</p>
        <ExplanationTimer
          baseSeconds={session.explanation_seconds ?? 0}
          startedAt={session.status === "explanation_started" ? session.explanation_started_at : null}
        />
        <span
          className={`inline-block text-xs font-semibold px-3 py-1 rounded-full ${
            session.status === "in_room"
              ? "bg-blue-100 text-blue-700"
              : session.status === "explanation_started"
              ? "bg-green-100 text-green-700"
              : session.status === "paused"
              ? "bg-yellow-100 text-yellow-700"
              : "bg-gray-100 text-gray-500"
          }`}
        >
          {session.status === "in_room"
            ? "入室中"
            : session.status === "explanation_started"
            ? "説明中"
            : session.status === "paused"
            ? "一時停止中"
            : "終了"}
        </span>
      </div>

      <div className="space-y-3">
        {session.status === "in_room" && (
          <form action={start}>
            <button
              type="submit"
              className="w-full bg-green-600 text-white font-semibold py-4 rounded-xl text-base"
            >
              説明を開始する
            </button>
          </form>
        )}

        {session.status === "explanation_started" && (
          <form action={pause}>
            <button
              type="submit"
              className="w-full bg-yellow-500 text-white font-semibold py-4 rounded-xl text-base"
            >
              一時停止
            </button>
          </form>
        )}

        {session.status === "paused" && (
          <form action={resume}>
            <button
              type="submit"
              className="w-full bg-green-600 text-white font-semibold py-4 rounded-xl text-base"
            >
              説明を再開する
            </button>
          </form>
        )}

        {session.status !== "ended" && (
          <form action={end}>
            <button
              type="submit"
              className="w-full bg-red-500 text-white font-semibold py-4 rounded-xl text-base"
            >
              セッションを終了する
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
