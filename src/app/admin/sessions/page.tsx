export const dynamic = "force-dynamic";

import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";

const statusLabel: Record<string, string> = {
  in_room: "入室中",
  explanation_started: "説明中",
  paused: "一時停止",
  ended: "終了",
};

export default async function AdminSessionsPage() {
  const supabase = createAdminClient();

  const { data } = await supabase
    .from("sessions")
    .select(
      `id, status, rate_per_min, explanation_seconds, created_at, ended_at,
       student:student_profiles!sessions_student_id_fkey(name),
       teacher:users!sessions_teacher_id_fkey(display_name)`
    )
    .order("created_at", { ascending: false });

  const sessions = (data ?? []) as unknown as Array<{
    id: string;
    status: string;
    rate_per_min: number;
    explanation_seconds: number;
    created_at: string;
    ended_at: string | null;
    student: { name: string } | null;
    teacher: { display_name: string } | null;
  }>;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/admin" className="text-sm text-gray-500 mb-4 block">
        ← ダッシュボードへ
      </Link>
      <h1 className="text-lg font-bold mb-1">セッション履歴</h1>
      <p className="text-sm text-gray-500 mb-6">全 {sessions.length} 件</p>

      <ul className="space-y-2">
        {sessions.map((s) => {
          const studentName = s.student?.name ?? "生徒";
          const teacherName = s.teacher?.display_name ?? "講師";
          const yen = Math.floor(
            (s.explanation_seconds / 60) * s.rate_per_min
          );
          const isActive = s.status !== "ended";
          return (
            <li
              key={s.id}
              className="bg-white rounded-xl px-4 py-3 border border-gray-100 shadow-sm"
            >
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-sm font-semibold text-gray-800">
                  {teacherName} × {studentName}
                </span>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    isActive
                      ? "bg-green-100 text-green-700"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {statusLabel[s.status] ?? s.status}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-400">
                <span>
                  {Math.floor(s.explanation_seconds / 60)}分 / {s.rate_per_min}円/分
                </span>
                {!isActive && <span>{yen}円</span>}
                <span>
                  {new Date(s.created_at).toLocaleDateString("ja-JP")}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
