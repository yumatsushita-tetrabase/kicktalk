"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function setupParent(formData: FormData) {
  const displayName = (formData.get("display_name") as string).trim();
  if (!displayName) redirect("/onboarding/parent?error=name_required");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const admin = createAdminClient();

  // display_name を更新
  await admin
    .from("users")
    .update({ display_name: displayName })
    .eq("id", user.id);

  // household を作成
  const { data: household, error: householdError } = await admin
    .from("households")
    .insert({ name: `${displayName}の家庭` })
    .select("id")
    .single();

  if (householdError || !household) {
    redirect("/onboarding/parent?error=household_failed");
  }

  // household_members に親として追加
  await admin.from("household_members").insert({
    household_id: household.id,
    user_id: user.id,
    role: "parent",
  });

  redirect("/parent");
}
