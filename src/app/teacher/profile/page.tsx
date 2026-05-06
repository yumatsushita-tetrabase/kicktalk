export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateProfile } from "./actions";

export default async function TeacherProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: userData }, { data: profile }] = await Promise.all([
    supabase.from("users").select("display_name").eq("id", user!.id).single(),
    supabase
      .from("teacher_profiles")
      .select("bio, rate_per_min, status")
      .eq("user_id", user!.id)
      .maybeSingle(),
  ]);

  if (!profile || profile.status !== "approved") redirect("/teacher/pending");

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/teacher" className="text-sm text-gray-500 mb-4 block">
        ← ホームへ
      </Link>
      <h1 className="text-lg font-bold mb-6">プロフィール編集</h1>

      <form action={updateProfile} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            表示名
          </label>
          <input
            type="text"
            name="display_name"
            defaultValue={userData?.display_name ?? ""}
            required
            maxLength={50}
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            自己紹介
          </label>
          <textarea
            name="bio"
            defaultValue={profile.bio ?? ""}
            rows={5}
            maxLength={500}
            placeholder="得意科目や指導スタイルなどを書いてください"
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            単価（円/分）
          </label>
          <input
            type="number"
            name="rate_per_min"
            defaultValue={profile.rate_per_min}
            min={1}
            max={9999}
            required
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
