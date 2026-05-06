export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function TeacherEarningsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("teacher_profiles")
    .select("status")
    .eq("user_id", user!.id)
    .maybeSingle();

  if (!profile || profile.status !== "approved") redirect("/teacher/pending");

  const { data } = await supabase
    .from("sessions")
    .select(
      `id, status, rate_per_min, explanation_seconds, created_at, ended_at,
       student:student_profiles!sessions_student_id_fkey(name)`
    )
    .eq("teacher_id", user!.id)
    .eq("status", "ended")
    .order("ended_at", { ascending: false });

  const sessions = (data ?? []) as unknown as Array<{
    id: string;
    status: string;
    rate_per_min: number;
    explanation_seconds: number;
    created_at: string;
    ended_at: string | null;
    student: { name: string } | null;
  }>;

  const totalYen = sessions.reduce(
    (sum, s) => sum + Math.floor((s.explanation_seconds / 60) * s.rate_per_min),
    0
  );

  // Group by month for summary
  const byMonth: Record<string, { count: number; yen: number }> = {};
  for (const s of sessions) {
    const date = new Date(s.ended_at ?? s.created_at);
    const key = `${date.getFullYear()}年${date.getMonth() + 1}月`;
    if (!byMonth[key]) byMonth[key] = { count: 0, yen: 0 };
    byMonth[key].count += 1;
    byMonth[key].yen += Math.floor(
      (s.explanation_seconds / 60) * s.rate_per_min
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/teacher" className="text-sm text-gray-500 mb-4 block">
        ← ホームへ
      </Link>
      <h1 className="text-lg font-bold mb-1">売上確認</h1>
      <p className="text-sm text-gray-500 mb-6">終了した授業の売上合計です</p>

      <div className="bg-blue-600 rounded-xl p-5 mb-6 text-white text-center">
        <p className="text-sm opacity-80 mb-1">累計売上</p>
        <p className="text-3xl font-bold">{totalYen.toLocaleString()}円</p>
        <p className="text-sm opacity-80 mt-1">{sessions.length}件の授業</p>
      </div>

      {Object.keys(byMonth).length > 0 && (
        <>
          <h2 className="text-base font-bold mb-3">月別集計</h2>
          <ul className="space-y-2 mb-8">
            {Object.entries(byMonth).map(([month, stat]) => (
              <li
                key={month}
                className="bg-white rounded-xl px-4 py-3 border border-gray-100 shadow-sm flex items-center justify-between"
              >
                <span className="text-sm text-gray-700">{month}</span>
                <span className="text-sm text-gray-500">
                  {stat.count}件 /{" "}
                  <span className="font-semibold text-gray-800">
                    {stat.yen.toLocaleString()}円
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="text-base font-bold mb-3">授業履歴</h2>

      {sessions.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-8">
          まだ終了した授業がありません
        </p>
      ) : (
        <ul className="space-y-3">
          {sessions.map((s) => {
            const studentName = s.student?.name ?? "生徒";
            const yen = Math.floor(
              (s.explanation_seconds / 60) * s.rate_per_min
            );
            const mins = Math.floor(s.explanation_seconds / 60);
            const secs = s.explanation_seconds % 60;
            const durationStr =
              mins > 0
                ? `${mins}分${secs > 0 ? `${secs}秒` : ""}`
                : `${secs}秒`;
            return (
              <li
                key={s.id}
                className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-semibold text-gray-800">
                    {studentName}
                  </span>
                  <span className="text-sm font-semibold text-gray-800">
                    {yen}円
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-400">
                  <span>説明 {durationStr}</span>
                  <span>
                    {new Date(s.ended_at ?? s.created_at).toLocaleDateString(
                      "ja-JP"
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
