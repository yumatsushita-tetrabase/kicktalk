export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { removeStudent } from "./actions";
import { AddStudentForm } from "./AddStudentForm";

export default async function ParentStudentsPage() {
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

  let students: Array<{ id: string; name: string }> = [];
  let dbError = "";

  if (membership?.household_id) {
    const { data, error } = await supabase
      .from("student_profiles")
      .select("id, name")
      .eq("household_id", membership.household_id)
      .order("created_at");

    if (error) dbError = error.message;
    if (data) students = data;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/parent" className="text-sm text-gray-500 mb-4 block">
        ← ホームへ
      </Link>
      <h1 className="text-lg font-bold mb-1">生徒管理</h1>
      <p className="text-sm text-gray-500 mb-6">
        家庭に登録された生徒の一覧です
      </p>

      {dbError && (
        <p className="text-xs text-red-500 mb-4 bg-red-50 rounded-xl px-4 py-3">
          DBエラー: {dbError}
        </p>
      )}

      {students.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-8">
          まだ生徒が登録されていません
        </p>
      ) : (
        <ul className="space-y-3 mb-8">
          {students.map((s) => (
            <li
              key={s.id}
              className="bg-white rounded-xl px-4 py-3 border border-gray-100 shadow-sm flex items-center justify-between"
            >
              <span className="text-sm font-semibold text-gray-800">
                {s.name}
              </span>
              <form action={removeStudent}>
                <input type="hidden" name="profile_id" value={s.id} />
                <button
                  type="submit"
                  className="text-xs text-red-400 border border-red-200 rounded-lg px-3 py-1"
                >
                  削除
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <AddStudentForm />
    </div>
  );
}
