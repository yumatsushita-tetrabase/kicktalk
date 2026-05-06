import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { enterSession } from "./actions";

export default async function EnterConfirmPage({
  params,
}: {
  params: Promise<{ teacherId: string }>;
}) {
  const { teacherId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: member }] = await Promise.all([
    supabase
      .from("teacher_profiles")
      .select("bio, rate_per_min, is_waiting, users(display_name)")
      .eq("user_id", teacherId)
      .eq("status", "approved")
      .maybeSingle(),
    supabase
      .from("household_members")
      .select("households(pack_minutes_remaining)")
      .eq("user_id", user!.id)
      .eq("role", "student")
      .maybeSingle(),
  ]);

  if (!profile || !profile.is_waiting) notFound();

  const name =
    (profile.users as unknown as { display_name: string } | null)?.display_name ?? "講師";
  const packMinutes =
    (member?.households as unknown as { pack_minutes_remaining: number } | null)
      ?.pack_minutes_remaining ?? null;

  const action = enterSession.bind(null, teacherId);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <Link
        href={`/student/teachers/${teacherId}`}
        className="text-sm text-gray-500 mb-6 block"
      >
        ← 講師詳細へ
      </Link>

      <h1 className="text-lg font-bold mb-6">入室を確認する</h1>

      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 mb-4 space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-gray-500">講師</span>
          <span className="font-medium text-gray-800">{name}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-500">単価</span>
          <span className="font-medium text-gray-800">{profile.rate_per_min}円/分</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-500">パック残高</span>
          <span className="font-medium text-gray-800">
            {packMinutes !== null ? `${packMinutes}分` : "—"}
          </span>
        </div>
      </div>

      <p className="text-xs text-gray-400 mb-6 leading-relaxed">
        課金は講師が「説明開始」を押した時点から始まります。
        入室しただけでは料金は発生しません。
      </p>

      <form action={action}>
        <button
          type="submit"
          className="w-full bg-blue-600 text-white font-semibold py-4 rounded-xl text-base"
        >
          入室する
        </button>
      </form>
    </div>
  );
}
