export const dynamic = "force-dynamic";

import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminHouseholdsPage() {
  const supabase = createAdminClient();

  const { data } = await supabase
    .from("households")
    .select(
      `id, name, created_at,
       household_members(
         id, role,
         users(display_name, email)
       )`
    )
    .order("created_at", { ascending: false });

  const households = (data ?? []) as unknown as Array<{
    id: string;
    name: string | null;
    created_at: string;
    household_members: Array<{
      id: string;
      role: string;
      users: { display_name: string; email: string } | null;
    }>;
  }>;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/admin" className="text-sm text-gray-500 mb-4 block">
        ← ダッシュボードへ
      </Link>
      <h1 className="text-lg font-bold mb-1">household一覧</h1>
      <p className="text-sm text-gray-500 mb-6">全 {households.length} 件</p>

      <ul className="space-y-3">
        {households.map((h) => {
          const parents = h.household_members.filter((m) => m.role === "parent");
          const students = h.household_members.filter(
            (m) => m.role === "student"
          );
          return (
            <li
              key={h.id}
              className="bg-white rounded-xl px-4 py-3 border border-gray-100 shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-gray-800">
                  {h.name ?? "名称未設定"}
                </span>
                <span className="text-xs text-gray-400">
                  {new Date(h.created_at).toLocaleDateString("ja-JP")}
                </span>
              </div>
              <div className="text-xs text-gray-500 space-y-0.5">
                {parents.map((m) => (
                  <p key={m.id}>
                    保護者: {m.users?.display_name ?? "—"}{" "}
                    <span className="text-gray-300">{m.users?.email}</span>
                  </p>
                ))}
                {students.map((m) => (
                  <p key={m.id}>
                    生徒: {m.users?.display_name ?? "—"}{" "}
                    <span className="text-gray-300">{m.users?.email}</span>
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
