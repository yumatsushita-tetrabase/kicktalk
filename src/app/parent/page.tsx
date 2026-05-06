export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/actions/auth";

export default async function ParentHomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: userData }, { data: membership }] = await Promise.all([
    supabase.from("users").select("display_name").eq("id", user!.id).single(),
    supabase
      .from("household_members")
      .select("household_id")
      .eq("user_id", user!.id)
      .eq("role", "parent")
      .maybeSingle(),
  ]);

  let recentSessions: Array<{
    id: string;
    status: string;
    rate_per_min: number;
    explanation_seconds: number;
    created_at: string;
    student: { name: string } | null;
    teacher: { display_name: string } | null;
  }> = [];

  if (membership?.household_id) {
    const { data } = await supabase
      .from("sessions")
      .select(
        `id, status, rate_per_min, explanation_seconds, created_at,
         student:student_profiles!sessions_student_id_fkey(name),
         teacher:users!sessions_teacher_id_fkey(display_name)`
      )
      .eq("household_id", membership.household_id)
      .order("created_at", { ascending: false })
      .limit(5);

    if (data) {
      recentSessions = data as unknown as typeof recentSessions;
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-xl font-bold">
          こんにちは、{userData?.display_name ?? "保護者"} さん
        </h1>
        <form action={logout}>
          <button type="submit" className="text-xs text-gray-400 border border-gray-200 rounded-lg px-3 py-1">
            ログアウト
          </button>
        </form>
      </div>
      <p className="text-gray-500 text-sm mb-6">
        お子さんの授業状況を確認できます
      </p>

      <Link
        href="/parent/select-student"
        className="block w-full bg-blue-600 text-white text-center font-semibold py-4 rounded-xl text-base mb-8"
      >
        生徒モードで使う
      </Link>

      <div className="grid grid-cols-2 gap-3 mb-8">
        <Link
          href="/parent/history"
          className="block bg-white rounded-xl p-4 border border-gray-100 shadow-sm text-center"
        >
          <p className="text-2xl mb-1">&#128203;</p>
          <p className="text-sm font-semibold text-gray-700">利用履歴</p>
        </Link>
        <Link
          href="/parent/students"
          className="block bg-white rounded-xl p-4 border border-gray-100 shadow-sm text-center"
        >
          <p className="text-2xl mb-1">&#128106;</p>
          <p className="text-sm font-semibold text-gray-700">生徒管理</p>
        </Link>
        <Link
          href="/parent/billing"
          className="block bg-white rounded-xl p-4 border border-gray-100 shadow-sm text-center"
        >
          <p className="text-2xl mb-1">&#128179;</p>
          <p className="text-sm font-semibold text-gray-700">お支払い</p>
        </Link>
        <Link
          href="/parent/profile"
          className="block bg-white rounded-xl p-4 border border-gray-100 shadow-sm text-center"
        >
          <p className="text-2xl mb-1">&#9881;</p>
          <p className="text-sm font-semibold text-gray-700">プロフィール</p>
        </Link>
      </div>

      <h2 className="text-base font-bold mb-3">最近の授業</h2>

      {recentSessions.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-10">
          まだ授業の記録がありません
        </p>
      ) : (
        <ul className="space-y-3">
          {recentSessions.map((s) => {
            const studentName = s.student?.name ?? "生徒";
            const teacherName = s.teacher?.display_name ?? "講師";
            const totalYen = Math.floor(
              (s.explanation_seconds / 60) * s.rate_per_min
            );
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
                  <p className="text-xs text-gray-400">
                    {studentName} ・{" "}
                    {new Date(s.created_at).toLocaleDateString("ja-JP")}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
