import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const STATUS_LABEL: Record<string, string> = {
  in_room: "入室中",
  explanation_started: "説明中",
  paused: "一時停止中",
  ended: "終了",
};

const STATUS_COLOR: Record<string, string> = {
  in_room: "bg-blue-100 text-blue-700",
  explanation_started: "bg-green-100 text-green-700",
  paused: "bg-yellow-100 text-yellow-700",
  ended: "bg-gray-100 text-gray-500",
};

export default async function StudentSessionPage({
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
    .select("status, rate_per_min, explanation_seconds, started_at, teacher_id, users!sessions_teacher_id_fkey(display_name)")
    .eq("id", sessionId)
    .eq("student_id", user!.id)
    .maybeSingle();

  if (!session) notFound();

  const teacherName =
    (session.users as { display_name: string } | null)?.display_name ?? "講師";
  const explanationMin = Math.floor((session.explanation_seconds ?? 0) / 60);
  const explanationSec = (session.explanation_seconds ?? 0) % 60;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <h1 className="text-lg font-bold mb-1">{teacherName} さんの授業</h1>
      <p className="text-sm text-gray-500 mb-6">{session.rate_per_min}円/分</p>

      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 mb-6 text-center">
        <span
          className={`inline-block text-sm font-semibold px-3 py-1 rounded-full mb-4 ${
            STATUS_COLOR[session.status] ?? "bg-gray-100 text-gray-500"
          }`}
        >
          {STATUS_LABEL[session.status] ?? session.status}
        </span>

        <p className="text-xs text-gray-400 mb-1">説明時間</p>
        <p className="text-3xl font-bold text-gray-800">
          {String(explanationMin).padStart(2, "0")}:{String(explanationSec).padStart(2, "0")}
        </p>
      </div>

      <p className="text-xs text-gray-400 text-center">
        課金は講師が「説明開始」を押した時点から始まります
      </p>

      {session.status === "ended" && (
        <a
          href="/student"
          className="block w-full mt-6 bg-gray-800 text-white text-center font-semibold py-4 rounded-xl text-base"
        >
          ホームへ戻る
        </a>
      )}
    </div>
  );
}
