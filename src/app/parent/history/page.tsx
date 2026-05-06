export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function ParentHistoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: membership } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user!.id)
    .eq("role", "parent")
    .maybeSingle();

  let sessions: Array<{
    id: string;
    status: string;
    rate_per_min: number;
    explanation_seconds: number;
    created_at: string;
    ended_at: string | null;
    student: { name: string } | null;
    teacher: { display_name: string } | null;
  }> = [];

  if (membership?.household_id) {
    const { data } = await supabase
      .from("sessions")
      .select(
        `id, status, rate_per_min, explanation_seconds, created_at, ended_at,
         student:student_profiles!sessions_student_id_fkey(name),
         teacher:users!sessions_teacher_id_fkey(display_name)`
      )
      .eq("household_id", membership.household_id)
      .order("created_at", { ascending: false });

    if (data) {
      sessions = data as unknown as typeof sessions;
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/parent" className="text-sm text-gray-500 mb-4 block">
        ← ホームへ
      </Link>
      <h1 className="text-lg font-bold mb-1">利用履歴</h1>
      <p className="text-sm text-gray-500 mb-6">これまでの授業の一覧です</p>

      {sessions.length === 0 ? (
        <div className="text-center text-gray-400 mt-16">
          <p className="text-base">まだ授業の記録がありません</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {sessions.map((s) => {
            const studentName = s.student?.name ?? "生徒";
            const teacherName = s.teacher?.display_name ?? "講師";
            const totalYen = Math.floor(
              (s.explanation_seconds / 60) * s.rate_per_min
            );
            const mins = Math.floor(s.explanation_seconds / 60);
            const secs = s.explanation_seconds % 60;
            const durationStr =
              mins > 0
                ? `${mins}分${secs > 0 ? `${secs}秒` : ""}`
                : `${secs}秒`;
            const isActive = s.status !== "ended";
            return (
              <li key={s.id}>
                <Link
                  href={`/parent/history/${s.id}`}
                  className="block bg-white rounded-xl p-4 border border-gray-100 shadow-sm"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold text-gray-800">
                      {teacherName} 先生
                    </span>
                    {isActive ? (
                      <span className="text-xs bg-green-100 text-green-700 font-medium px-2 py-0.5 rounded-full">
                        授業中
                      </span>
                    ) : (
                      <span className="text-sm font-medium text-gray-700">
                        {totalYen}円
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-400">
                    <span>{studentName}</span>
                    {!isActive && <span>説明 {durationStr}</span>}
                    <span>
                      {new Date(s.created_at).toLocaleDateString("ja-JP")}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
