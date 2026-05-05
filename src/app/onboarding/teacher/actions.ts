"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function setupTeacher(formData: FormData) {
  const displayName = (formData.get("display_name") as string).trim();
  const bio = (formData.get("bio") as string).trim();
  const ratePerMin = parseInt(formData.get("rate_per_min") as string, 10);

  if (!displayName) redirect("/onboarding/teacher?error=name_required");
  if (isNaN(ratePerMin) || ratePerMin < 1 || ratePerMin > 30) {
    redirect("/onboarding/teacher?error=rate_invalid");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();

  // public.users の存在確認
  const { data: userRecord, error: userError } = await admin
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (userError || !userRecord) {
    console.error("[setupTeacher] users レコードが見つかりません", userError);
    redirect("/onboarding/teacher?error=user_not_found");
  }

  if (userRecord.role !== "teacher") {
    console.error("[setupTeacher] role が teacher ではありません:", userRecord.role);
    redirect("/onboarding/teacher?error=role_mismatch");
  }

  const { error: updateError } = await admin
    .from("users")
    .update({ display_name: displayName })
    .eq("id", user.id);

  if (updateError) {
    console.error("[setupTeacher] display_name 更新失敗", updateError);
    redirect("/onboarding/teacher?error=update_failed");
  }

  const { error: profileError } = await admin.from("teacher_profiles").insert({
    user_id: user.id,
    bio,
    rate_per_min: ratePerMin,
    status: "pending",
  });

  if (profileError) {
    console.error("[setupTeacher] teacher_profiles 挿入失敗", profileError);
    redirect("/onboarding/teacher?error=profile_failed");
  }

  redirect("/teacher/pending");
}
