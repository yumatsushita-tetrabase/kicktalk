export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function ParentSessionDetailPage({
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
      `id, status, rate_per_min, explanation_seconds, created_at, ended_at,
       household_id,
       student:student_profiles!sessions_student_id_fkey(name),
       teacher:users!sessions_teacher_id_fkey(display_name)`
    )
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) notFound();

  // Verify parent belongs to this household
  const { data: membership } = await supabase
    .from("household_members")
    .select("id")
    .eq("household_id", session.household_id)
    .eq("user_id", user!.id)
    .eq("role", "parent")
    .maybeSingle();

  if (!membership) notFound();

  const s = session as unknown as {
    id: string;
    status: string;
    rate_per_min: number;
    explanation_seconds: number;
    created_at: string;
    ended_at: string | null;
    household_id: string;
    student: { name: string } | null;
    teacher: { display_name: string } | null;
  };

  const studentName = s.student?.name ?? "生徒";
  const teacherName = s.teacher?.display_name ?? "講師";
  const totalYen = Math.floor((s.explanation_seconds / 60) * s.rate_per_min);
  const mins = Math.floor(s.explanation_seconds / 60);
  const secs = s.explanation_seconds % 60;
  const durationStr =
    mins > 0 ? `${mins}分${secs > 0 ? `${secs}秒` : ""}` : `${secs}秒`;
  const isActive = s.status !== "ended";

  const statusLabel: Record<string, string> = {
    in_room: "入室中",
    explanation_started: "説明中",
    paused: "一時停止中",
    ended: "終了",
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/parent/history" className="text-sm text-gray-500 mb-4 block">
        ← 利用履歴へ
      </Link>
      <h1 className="text-lg font-bold mb-6">授業の詳細</h1>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-50">
        <Row label="講師" value={`${teacherName} 先生`} />
        <Row label="生徒" value={studentName} />
        <Row
          label="ステータス"
          value={
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                isActive
                  ? "bg-green-100 text-green-700"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              {statusLabel[s.status] ?? s.status}
            </span>
          }
        />
        <Row
          label="開始日時"
          value={new Date(s.created_at).toLocaleString("ja-JP")}
        />
        {s.ended_at && (
          <Row
            label="終了日時"
            value={new Date(s.ended_at).toLocaleString("ja-JP")}
          />
        )}
        <Row label="説明時間" value={s.explanation_seconds > 0 ? durationStr : "—"} />
        <Row label="単価" value={`${s.rate_per_min}円/分`} />
        <Row
          label="合計金額"
          value={
            isActive ? (
              <span className="text-green-600 font-semibold">計算中</span>
            ) : (
              <span className="text-gray-800 font-semibold">{totalYen}円</span>
            )
          }
        />
      </div>
    </div>
  );
}

function Row({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm text-gray-800">{value}</span>
    </div>
  );
}
