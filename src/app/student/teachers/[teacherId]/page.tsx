import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function TeacherDetailPage({
  params,
}: {
  params: Promise<{ teacherId: string }>;
}) {
  const { teacherId } = await params;
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("teacher_profiles")
    .select("id, bio, rate_per_min, is_waiting, users(display_name)")
    .eq("user_id", teacherId)
    .eq("status", "approved")
    .maybeSingle();

  if (!profile) notFound();

  const name =
    (profile.users as unknown as { display_name: string } | null)?.display_name ?? "講師";

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link href="/student/teachers" className="text-sm text-gray-500 mb-6 block">
        ← 講師一覧へ
      </Link>

      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-bold text-gray-800">{name}</h1>
          <span className="text-blue-600 font-semibold">{profile.rate_per_min}円/分</span>
        </div>
        {profile.bio ? (
          <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">
            {profile.bio}
          </p>
        ) : (
          <p className="text-sm text-gray-400">自己紹介はまだありません</p>
        )}
      </div>

      {profile.is_waiting ? (
        <Link
          href={`/student/teachers/${teacherId}/enter`}
          className="block w-full bg-blue-600 text-white text-center font-semibold py-4 rounded-xl text-base"
        >
          入室を確認する
        </Link>
      ) : (
        <div className="text-center text-gray-400 py-4">
          <p className="text-sm">現在この講師は待機していません</p>
        </div>
      )}
    </div>
  );
}
