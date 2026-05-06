export const dynamic = "force-dynamic";

import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminHomePage() {
  const supabase = createAdminClient();

  const [
    { count: userCount },
    { count: teacherCount },
    { count: sessionCount },
    { count: householdCount },
    { count: pendingCount },
    { count: activeCount },
  ] = await Promise.all([
    supabase.from("users").select("*", { count: "exact", head: true }),
    supabase
      .from("teacher_profiles")
      .select("*", { count: "exact", head: true })
      .eq("status", "approved"),
    supabase.from("sessions").select("*", { count: "exact", head: true }),
    supabase.from("households").select("*", { count: "exact", head: true }),
    supabase
      .from("teacher_profiles")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("sessions")
      .select("*", { count: "exact", head: true })
      .in("status", ["in_room", "explanation_started", "paused"]),
  ]);

  const stats = [
    { label: "総ユーザー数", value: userCount ?? 0, href: "/admin/users" },
    { label: "承認済み講師", value: teacherCount ?? 0, href: "/admin/teachers" },
    { label: "承認待ち講師", value: pendingCount ?? 0, href: "/admin/teachers" },
    { label: "総セッション数", value: sessionCount ?? 0, href: "/admin/sessions" },
    { label: "進行中セッション", value: activeCount ?? 0, href: "/admin/sessions" },
    { label: "household数", value: householdCount ?? 0, href: "/admin/households" },
  ];

  const navs = [
    { label: "ユーザー一覧", href: "/admin/users" },
    { label: "講師管理", href: "/admin/teachers" },
    { label: "セッション履歴", href: "/admin/sessions" },
    { label: "household一覧", href: "/admin/households" },
  ];

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <h1 className="text-xl font-bold mb-1">管理者ダッシュボード</h1>
      <p className="text-sm text-gray-500 mb-6">KickTalk 運用管理</p>

      <div className="grid grid-cols-2 gap-3 mb-8">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm text-center"
          >
            <p className="text-2xl font-bold text-gray-800">{s.value}</p>
            <p className="text-xs text-gray-500 mt-1">{s.label}</p>
          </Link>
        ))}
      </div>

      <h2 className="text-sm font-bold text-gray-600 mb-3">管理メニュー</h2>
      <ul className="space-y-2">
        {navs.map((n) => (
          <li key={n.label}>
            <Link
              href={n.href}
              className="flex items-center justify-between bg-white rounded-xl px-4 py-3 border border-gray-100 shadow-sm"
            >
              <span className="text-sm font-semibold text-gray-700">
                {n.label}
              </span>
              <span className="text-gray-300 text-lg">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
