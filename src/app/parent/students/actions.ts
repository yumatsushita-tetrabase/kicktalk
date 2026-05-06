"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function addStudent(
  _prev: { error: string },
  formData: FormData
): Promise<{ error: string }> {
  const name = (formData.get("name") as string | null)?.trim();
  if (!name) return { error: "名前を入力してください" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership, error: memberErr } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .eq("role", "parent")
    .maybeSingle();

  if (memberErr) return { error: `家庭情報エラー: ${memberErr.message}` };
  if (!membership) return { error: "家庭情報が見つかりません" };

  const { error: insertErr } = await supabase.from("student_profiles").insert({
    household_id: membership.household_id,
    name,
  });

  if (insertErr) return { error: `登録エラー: ${insertErr.message}` };

  revalidatePath("/parent/students");
  return { error: "" };
}

export async function removeStudent(formData: FormData) {
  const profileId = formData.get("profile_id") as string | null;
  if (!profileId) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("student_profiles")
    .delete()
    .eq("id", profileId);

  revalidatePath("/parent/students");
}
