export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { updateStudentProfile } from "./actions";

export default async function StudentProfilePage() {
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
      <Link href="/student" className="text-sm text-gray-500 mb-4 block">
        ← ホームへ
      </Link>
      <h1 className="text-lg font-bold mb-6">プロフィール編集</h1>

      <form action={updateStudentProfile} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            表示名
          </label>
          <input
            type="text"
            name="display_name"
            defaultValue={data?.display_name ?? ""}
            required
            maxLength={50}
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          type="submit"
          className="w-full bg-blue-600 text-white font-semibold py-4 rounded-xl text-base"
        >
          保存する
        </button>
      </form>
    </div>
  );
}
