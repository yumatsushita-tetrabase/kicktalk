export const dynamic = "force-dynamic";

import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function StudentHomePage() {
  const cookieStore = await cookies();
  const studentProfileId = cookieStore.get("hkt_student")?.value;
  if (!studentProfileId) redirect("/parent");

  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("student_profiles")
    .select("name")
    .eq("id", studentProfileId)
    .maybeSingle();

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-xl font-bold">
          こんにちは、{profile?.name ?? "生徒"} さん
        </h1>
        <Link
          href="/student/switch"
          className="text-xs text-gray-400 border border-gray-200 rounded-lg px-3 py-1"
        >
          親に切り替え
        </Link>
      </div>
      <p className="text-gray-500 text-sm mb-8">今日も一緒に頑張りましょう</p>

      <Link
        href="/student/teachers"
        className="block w-full bg-blue-600 text-white text-center font-semibold py-4 rounded-xl text-base mb-3"
      >
        今すぐ話せる講師を探す
      </Link>

      <Link
        href="/student/history"
        className="block w-full bg-white text-gray-700 text-center font-semibold py-4 rounded-xl text-base border border-gray-200"
      >
        利用履歴を見る
      </Link>
    </div>
  );
}
