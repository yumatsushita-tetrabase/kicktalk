export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { selectStudent } from "./actions";

export default async function SelectStudentPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: membership } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user!.id)
    .eq("role", "parent")
    .maybeSingle();

  const students: Array<{ id: string; name: string }> = [];

  if (membership?.household_id) {
    const { data } = await supabase
      .from("student_profiles")
      .select("id, name")
      .eq("household_id", membership.household_id)
      .order("created_at");

    if (data) students.push(...data);
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/parent" className="text-sm text-gray-500 mb-4 block">
        ← ホームへ
      </Link>
      <h1 className="text-lg font-bold mb-1">だれが使いますか？</h1>
      <p className="text-sm text-gray-500 mb-6">生徒を選んでください</p>

      {students.length === 0 ? (
        <div className="text-center text-gray-400 py-12">
          <p className="mb-4">まだ生徒が登録されていません</p>
          <Link
            href="/parent/students"
            className="text-blue-500 text-sm underline"
          >
            生徒を追加する
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {students.map((s) => (
            <form key={s.id} action={selectStudent}>
              <input type="hidden" name="student_profile_id" value={s.id} />
              <button
                type="submit"
                className="w-full bg-white rounded-xl px-5 py-4 border border-gray-100 shadow-sm text-left flex items-center justify-between"
              >
                <span className="text-base font-semibold text-gray-800">
                  {s.name}
                </span>
                <span className="text-gray-300 text-xl">›</span>
              </button>
            </form>
          ))}
        </div>
      )}
    </div>
  );
}
