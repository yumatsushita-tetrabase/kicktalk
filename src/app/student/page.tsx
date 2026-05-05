import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function StudentHomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data } = await supabase
    .from("users")
    .select("display_name")
    .eq("id", user!.id)
    .single();

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <h1 className="text-xl font-bold mb-1">
        こんにちは、{data?.display_name ?? "生徒"} さん
      </h1>
      <p className="text-gray-500 text-sm mb-8">今日も一緒に頑張りましょう</p>

      <Link
        href="/student/teachers"
        className="block w-full bg-blue-600 text-white text-center font-semibold py-4 rounded-xl text-base"
      >
        今すぐ話せる講師を探す
      </Link>
    </div>
  );
}
