"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import crypto from "crypto";

function hashPin(householdId: string, pin: string): string {
  return crypto
    .createHash("sha256")
    .update(`${householdId}:${pin}`)
    .digest("hex");
}

export async function verifyPinAndSwitch(
  _prev: { error: string },
  formData: FormData
): Promise<{ error: string }> {
  const pin = (formData.get("pin") as string | null)?.trim();
  if (!pin) return { error: "PINを入力してください" } as { error: string };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .eq("role", "parent")
    .maybeSingle();

  if (!membership) return { error: "家庭情報が見つかりません" };

  const { data: household } = await supabase
    .from("households")
    .select("parent_pin_hash")
    .eq("id", membership.household_id)
    .single();

  if (!household?.parent_pin_hash) {
    return { error: "PINが設定されていません。親モードのプロフィールからPINを設定してください" };
  }

  const hash = hashPin(membership.household_id, pin);
  if (hash !== household.parent_pin_hash) {
    return { error: "PINが正しくありません" };
  }

  const cookieStore = await cookies();
  cookieStore.delete("hkt_student");
  redirect("/parent");
}

export async function setPinAction(formData: FormData) {
  const pin = (formData.get("pin") as string | null)?.trim();
  const confirm = (formData.get("confirm") as string | null)?.trim();

  if (!pin || pin.length < 4) return { error: "4文字以上のPINを入力してください" };
  if (pin !== confirm) return { error: "PINが一致しません" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .eq("role", "parent")
    .maybeSingle();

  if (!membership) return { error: "家庭情報が見つかりません" };

  const hash = hashPin(membership.household_id, pin);

  await supabase
    .from("households")
    .update({ parent_pin_hash: hash })
    .eq("id", membership.household_id);

  redirect("/parent/profile");
}
