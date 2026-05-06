export const dynamic = "force-dynamic";

import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";

const roleLabel: Record<string, string> = {
  parent: "保護者",
  student: "生徒",
  teacher: "講師",
  admin: "管理者",
};

export default async function AdminUsersPage() {
  const supabase = createAdminClient();

  const { data } = await supabase
    .from("users")
    .select("id, email, display_name, role, created_at")
    .order("created_at", { ascending: false });

  const users = data ?? [];

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/admin" className="text-sm text-gray-500 mb-4 block">
        ← ダッシュボードへ
      </Link>
      <h1 className="text-lg font-bold mb-1">ユーザー一覧</h1>
      <p className="text-sm text-gray-500 mb-6">全 {users.length} 件</p>

      <ul className="space-y-2">
        {users.map((u) => (
          <li
            key={u.id}
            className="bg-white rounded-xl px-4 py-3 border border-gray-100 shadow-sm"
          >
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-sm font-semibold text-gray-800">
                {u.display_name ?? "（未設定）"}
              </span>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  u.role === "admin"
                    ? "bg-purple-100 text-purple-700"
                    : u.role === "teacher"
                    ? "bg-blue-100 text-blue-700"
                    : u.role === "parent"
                    ? "bg-green-100 text-green-700"
                    : u.role === "student"
                    ? "bg-yellow-100 text-yellow-700"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {u.role ? (roleLabel[u.role] ?? u.role) : "未設定"}
              </span>
            </div>
            <p className="text-xs text-gray-400">{u.email}</p>
            <p className="text-xs text-gray-300">
              {new Date(u.created_at).toLocaleDateString("ja-JP")} 登録
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
