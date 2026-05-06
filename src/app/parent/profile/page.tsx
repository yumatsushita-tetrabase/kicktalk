export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { updateParentProfile } from "./actions";
import { PinForm } from "./PinForm";

export default async function ParentProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ pin_required?: string }>;
}) {
  const { pin_required } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data }, { data: membership }] = await Promise.all([
    supabase.from("users").select("display_name").eq("id", user!.id).single(),
    supabase
      .from("household_members")
      .select("household_id, households(parent_pin_hash)")
      .eq("user_id", user!.id)
      .eq("role", "parent")
      .maybeSingle(),
  ]);

  const hasPin =
    !!(membership?.households as unknown as { parent_pin_hash: string | null } | null)
      ?.parent_pin_hash;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/parent" className="text-sm text-gray-500 mb-4 block">
        ← ホームへ
      </Link>
      <h1 className="text-lg font-bold mb-6">プロフィール編集</h1>

      {pin_required && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6 text-sm text-amber-800">
          生徒モードを使う前に、下の「生徒→親 切替 PIN」を設定してください
        </div>
      )}

      <form action={updateParentProfile} className="space-y-5">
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

      <PinForm hasPin={hasPin} />
    </div>
  );
}
