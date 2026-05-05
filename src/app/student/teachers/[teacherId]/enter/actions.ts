"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function enterSession(teacherId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 講師がまだ待機中か確認
  const { data: profile } = await supabase
    .from("teacher_profiles")
    .select("rate_per_min, is_waiting, status")
    .eq("user_id", teacherId)
    .maybeSingle();

  if (!profile || !profile.is_waiting || profile.status !== "approved") {
    redirect(`/student/teachers/${teacherId}?error=not_waiting`);
  }

  // 生徒の household を取得
  const { data: member, error: memberError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .eq("role", "student")
    .maybeSingle();

  console.error("[enterSession] user.id:", user.id);
  console.error("[enterSession] member:", member, "memberError:", memberError);

  if (!member) redirect("/student?error=no_household");

  // セッション作成
  const { data: session, error } = await supabase
    .from("sessions")
    .insert({
      household_id: member.household_id,
      student_id: user.id,
      teacher_id: teacherId,
      rate_per_min: profile.rate_per_min,
      status: "in_room",
    })
    .select("id")
    .single();

  if (error || !session) redirect(`/student/teachers/${teacherId}?error=session_failed`);

  // 入室イベント記録
  await supabase.from("session_events").insert({
    session_id: session.id,
    event_type: "entered",
  });

  redirect(`/student/session/${session.id}`);
}
