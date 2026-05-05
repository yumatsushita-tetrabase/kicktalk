"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function selectRole(formData: FormData) {
  const role = formData.get("role") as string;
  if (!["parent", "teacher"].includes(role)) redirect("/onboarding/role");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // role の設定は admin client で行う（RLS ポリシーの更新を確実に通すため）
  // upsert でレコード未作成でも対応（マイグレーション前にサインアップしたユーザー向け）
  const admin = createAdminClient();
  await admin.from("users").upsert(
    { id: user.id, email: user.email!, role },
    { onConflict: "id" }
  );

  redirect(role === "parent" ? "/onboarding/parent" : "/onboarding/teacher");
}
