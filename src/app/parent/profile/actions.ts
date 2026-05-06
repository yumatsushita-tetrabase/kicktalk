"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updateParentProfile(formData: FormData) {
  const displayName = (formData.get("display_name") as string | null)?.trim();
  if (!displayName) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("users")
    .update({ display_name: displayName })
    .eq("id", user.id);

  revalidatePath("/parent");
  revalidatePath("/parent/profile");
  redirect("/parent");
}

export async function setPinAction(
  formData: FormData
): Promise<{ error?: string; success?: boolean }> {
  const pin = (formData.get("pin") as string | null)?.trim();
  const confirm = (formData.get("confirm_pin") as string | null)?.trim();

  if (!pin || pin.length < 4) return { error: "PINは4桁以上で入力してください" };
  if (pin !== confirm) return { error: "PINが一致しません" };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: member } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .eq("role", "parent")
    .maybeSingle();

  if (!member) return { error: "家庭情報が見つかりません" };

  const hash = crypto
    .createHash("sha256")
    .update(`${member.household_id}:${pin}`)
    .digest("hex");

  await supabase
    .from("households")
    .update({ parent_pin_hash: hash })
    .eq("id", member.household_id);

  revalidatePath("/parent/profile");
  return { success: true };
}
