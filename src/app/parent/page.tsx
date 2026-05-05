import { createClient } from "@/lib/supabase/server";

export default async function ParentHomePage() {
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
        こんにちは、{data?.display_name ?? "保護者"} さん
      </h1>
      <p className="text-gray-500 text-sm">親ダッシュボード（実装予定）</p>
    </div>
  );
}
