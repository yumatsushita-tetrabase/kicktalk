import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function WaitingTeachersPage() {
  const supabase = await createClient();

  const { data: teachers } = await supabase
    .from("teacher_profiles")
    .select("id, user_id, bio, rate_per_min, users(display_name)")
    .eq("status", "approved")
    .eq("is_waiting", true);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/student" className="text-sm text-gray-500 mb-4 block">
        ← ホームへ
      </Link>
      <h1 className="text-lg font-bold mb-1">待機中の講師</h1>
      <p className="text-sm text-gray-500 mb-6">今すぐ話せる講師の一覧です</p>

      {!teachers || teachers.length === 0 ? (
        <div className="text-center text-gray-400 mt-16">
          <p className="text-base">現在待機中の講師はいません</p>
          <p className="text-sm mt-1">しばらくしてからもう一度確認してください</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {teachers.map((t) => {
            const name =
              (t.users as unknown as { display_name: string } | null)?.display_name ?? "講師";
            const bioExcerpt = t.bio ? t.bio.slice(0, 60) + (t.bio.length > 60 ? "…" : "") : "";
            return (
              <li key={t.id}>
                <Link
                  href={`/student/teachers/${t.user_id}`}
                  className="block bg-white rounded-xl p-4 shadow-sm border border-gray-100"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-gray-800">{name}</span>
                    <span className="text-sm text-blue-600 font-medium">
                      {t.rate_per_min}円/分
                    </span>
                  </div>
                  {bioExcerpt && (
                    <p className="text-sm text-gray-500">{bioExcerpt}</p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
