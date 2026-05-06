"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function enterSession(teacherId: string) {
  const cookieStore = await cookies();
  const studentProfileId = cookieStore.get("hkt_student")?.value;
  if (!studentProfileId) redirect("/parent");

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

  // student_profile の household を取得
  const { data: studentProfile } = await supabase
    .from("student_profiles")
    .select("household_id")
    .eq("id", studentProfileId)
    .maybeSingle();

  if (!studentProfile) redirect("/parent");

  // セッション作成
  const { data: session, error } = await supabase
    .from("sessions")
    .insert({
      household_id: studentProfile.household_id,
      student_id: studentProfileId,
      teacher_id: teacherId,
      rate_per_min: profile.rate_per_min,
      status: "in_room",
    })
    .select("id")
    .single();

  if (error || !session) redirect(`/student/teachers/${teacherId}?error=session_failed`);

  await supabase.from("session_events").insert({
    session_id: session.id,
    event_type: "entered",
  });

  redirect(`/student/session/${session.id}`);
}
