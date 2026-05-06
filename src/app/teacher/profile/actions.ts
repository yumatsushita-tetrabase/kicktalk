"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updateProfile(formData: FormData) {
  const displayName = (formData.get("display_name") as string | null)?.trim();
  const bio = (formData.get("bio") as string | null)?.trim() ?? "";
  const rateRaw = formData.get("rate_per_min");
  const rate = rateRaw ? parseInt(rateRaw as string, 10) : null;

  if (!displayName || displayName.length === 0) return;
  if (rate === null || isNaN(rate) || rate < 1 || rate > 9999) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await Promise.all([
    supabase
      .from("users")
      .update({ display_name: displayName })
      .eq("id", user.id),
    supabase
      .from("teacher_profiles")
      .update({ bio, rate_per_min: rate })
      .eq("user_id", user.id),
  ]);

  revalidatePath("/teacher");
  revalidatePath("/teacher/profile");
  redirect("/teacher");
}
