export const dynamic = "force-dynamic";

import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateTeacherStatus } from "./actions";

const statusLabel: Record<string, string> = {
  pending: "審査待ち",
  approved: "承認済み",
  rejected: "否認",
};

export default async function AdminTeachersPage() {
  const supabase = createAdminClient();

  const { data } = await supabase
    .from("teacher_profiles")
    .select(
      "id, bio, rate_per_min, rate_limit, status, is_waiting, created_at, users(display_name, email)"
    )
    .order("created_at", { ascending: false });

  const teachers = (data ?? []) as unknown as Array<{
    id: string;
    bio: string | null;
    rate_per_min: number;
    rate_limit: number;
    status: string;
    is_waiting: boolean;
    created_at: string;
    users: { display_name: string; email: string } | null;
  }>;

  const pending = teachers.filter((t) => t.status === "pending");
  const others = teachers.filter((t) => t.status !== "pending");

  const TeacherCard = ({ t }: { t: (typeof teachers)[0] }) => {
    const name = t.users?.display_name ?? "講師";
    const email = t.users?.email ?? "";
    return (
      <li className="bg-white rounded-xl px-4 py-3 border border-gray-100 shadow-sm">
        <div className="flex items-center justify-between mb-0.5">
          <span className="text-sm font-semibold text-gray-800">{name}</span>
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              t.status === "approved"
                ? "bg-green-100 text-green-700"
                : t.status === "rejected"
                ? "bg-red-100 text-red-500"
                : "bg-yellow-100 text-yellow-700"
            }`}
          >
            {statusLabel[t.status] ?? t.status}
          </span>
        </div>
        <p className="text-xs text-gray-400 mb-1">{email}</p>
        <p className="text-xs text-gray-500 mb-2">
          {t.rate_per_min}円/分（上限 {t.rate_limit}円）
          {t.is_waiting && (
            <span className="ml-2 text-green-600 font-medium">待機中</span>
          )}
        </p>
        {t.bio && (
          <p className="text-xs text-gray-400 mb-2 line-clamp-2">{t.bio}</p>
        )}
        <div className="flex gap-2">
          {t.status !== "approved" && (
            <form action={updateTeacherStatus}>
              <input type="hidden" name="profile_id" value={t.id} />
              <input type="hidden" name="status" value="approved" />
              <button
                type="submit"
                className="text-xs bg-green-600 text-white rounded-lg px-3 py-1 font-medium"
              >
                承認
              </button>
            </form>
          )}
          {t.status !== "rejected" && (
            <form action={updateTeacherStatus}>
              <input type="hidden" name="profile_id" value={t.id} />
              <input type="hidden" name="status" value="rejected" />
              <button
                type="submit"
                className="text-xs border border-red-200 text-red-400 rounded-lg px-3 py-1"
              >
                否認
              </button>
            </form>
          )}
          {t.status !== "pending" && (
            <form action={updateTeacherStatus}>
              <input type="hidden" name="profile_id" value={t.id} />
              <input type="hidden" name="status" value="pending" />
              <button
                type="submit"
                className="text-xs border border-gray-200 text-gray-400 rounded-lg px-3 py-1"
              >
                審査待ちに戻す
              </button>
            </form>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/admin" className="text-sm text-gray-500 mb-4 block">
        ← ダッシュボードへ
      </Link>
      <h1 className="text-lg font-bold mb-6">講師一覧・承認管理</h1>

      {pending.length > 0 && (
        <>
          <h2 className="text-sm font-bold text-yellow-700 mb-3">
            審査待ち（{pending.length}件）
          </h2>
          <ul className="space-y-3 mb-8">
            {pending.map((t) => (
              <TeacherCard key={t.id} t={t} />
            ))}
          </ul>
        </>
      )}

      <h2 className="text-sm font-bold text-gray-600 mb-3">
        全講師（{others.length}件）
      </h2>
      <ul className="space-y-3">
        {others.map((t) => (
          <TeacherCard key={t.id} t={t} />
        ))}
      </ul>
    </div>
  );
}
