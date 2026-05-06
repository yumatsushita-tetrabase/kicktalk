"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function updateTeacherStatus(formData: FormData) {
  const profileId = formData.get("profile_id") as string | null;
  const status = formData.get("status") as string | null;

  if (!profileId || !["approved", "rejected", "pending"].includes(status ?? ""))
    return;

  // 管理者であることを確認
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();
  if (me?.role !== "admin") redirect("/login");

  // 管理者クライアントで更新
  const admin = createAdminClient();
  await admin
    .from("teacher_profiles")
    .update({ status })
    .eq("id", profileId);

  revalidatePath("/admin/teachers");
}
