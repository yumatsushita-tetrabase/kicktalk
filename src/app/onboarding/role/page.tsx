import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getRedirectPathForUser } from "@/lib/auth/helpers";
import { selectRole } from "./actions";

export default async function OnboardingRolePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // すでに role が設定済みなら適切なページへ
  const { data: userRecord } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (userRecord?.role) {
    redirect(await getRedirectPathForUser(user.id));
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-sm">
        <h1 className="text-xl font-bold text-center mb-2">ようこそ</h1>
        <p className="text-center text-gray-500 text-sm mb-8">
          あなたの役割を選んでください
        </p>

        <div className="space-y-3">
          <form action={selectRole}>
            <input type="hidden" name="role" value="parent" />
            <button
              type="submit"
              className="w-full p-4 border-2 border-gray-200 rounded-xl text-left hover:border-black transition-colors"
            >
              <div className="font-medium">保護者</div>
              <div className="text-sm text-gray-500 mt-0.5">
                お子様の学習を管理・サポートする
              </div>
            </button>
          </form>

          <form action={selectRole}>
            <input type="hidden" name="role" value="teacher" />
            <button
              type="submit"
              className="w-full p-4 border-2 border-gray-200 rounded-xl text-left hover:border-black transition-colors"
            >
              <div className="font-medium">講師</div>
              <div className="text-sm text-gray-500 mt-0.5">
                生徒に指導を提供する（審査あり）
              </div>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
