export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { setWaiting } from "./actions";
import { AutoRefresh } from "./_components/AutoRefresh";

export default async function TeacherHomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: userData }, { data: profile }] = await Promise.all([
    supabase.from("users").select("display_name").eq("id", user!.id).single(),
    supabase
      .from("teacher_profiles")
      .select("is_waiting, rate_per_min, status")
      .eq("user_id", user!.id)
      .maybeSingle(),
  ]);

  if (!profile || profile.status !== "approved") redirect("/teacher/pending");

  // アクティブなセッションがあればセッションページへ
  const { data: activeSession } = await supabase
    .from("sessions")
    .select("id")
    .eq("teacher_id", user!.id)
    .in("status", ["in_room", "explanation_started", "paused"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (activeSession) redirect(`/teacher/session/${activeSession.id}`);

  const isWaiting = profile.is_waiting;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {isWaiting && <AutoRefresh />}

      <h1 className="text-xl font-bold mb-1">
        こんにちは、{userData?.display_name ?? "講師"} さん
      </h1>
      <p className="text-sm text-gray-500 mb-8">
        単価: {profile.rate_per_min ?? "—"}円/分
      </p>

      <div
        className={`rounded-xl p-5 mb-6 text-center ${
          isWaiting
            ? "bg-green-50 border border-green-200"
            : "bg-white border border-gray-100"
        }`}
      >
        <span
          className={`inline-block text-sm font-semibold px-3 py-1 rounded-full mb-2 ${
            isWaiting
              ? "bg-green-100 text-green-700"
              : "bg-gray-100 text-gray-500"
          }`}
        >
          {isWaiting ? "待機中" : "オフライン"}
        </span>
        <p className="text-sm text-gray-500">
          {isWaiting
            ? "生徒からの入室を受け付けています"
            : "待機を開始すると生徒から見えるようになります"}
        </p>
      </div>

      <form action={setWaiting}>
        <input type="hidden" name="is_waiting" value={isWaiting ? "false" : "true"} />
        <button
          type="submit"
          className={`w-full font-semibold py-4 rounded-xl text-base ${
            isWaiting ? "bg-red-500 text-white" : "bg-blue-600 text-white"
          }`}
        >
          {isWaiting ? "待機を終了する" : "待機を開始する"}
        </button>
      </form>
    </div>
  );
}
