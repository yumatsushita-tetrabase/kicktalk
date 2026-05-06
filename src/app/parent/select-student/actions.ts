"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function selectStudent(formData: FormData) {
  const studentProfileId = formData.get("student_profile_id") as string | null;
  if (!studentProfileId) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 自分の household に属する student_profile か確認 + PIN設定済みか確認
  const { data: profile } = await supabase
    .from("student_profiles")
    .select("id, household_id")
    .eq("id", studentProfileId)
    .maybeSingle();

  if (!profile) return;

  const { data: household } = await supabase
    .from("households")
    .select("parent_pin_hash")
    .eq("id", profile.household_id)
    .maybeSingle();

  if (!household?.parent_pin_hash) {
    // PIN未設定 → プロフィールページへ誘導
    redirect("/parent/profile?pin_required=1");
  }

  const cookieStore = await cookies();
  cookieStore.set("hkt_student", studentProfileId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  redirect("/student");
}
