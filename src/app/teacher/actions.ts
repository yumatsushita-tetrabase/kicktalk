"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function setWaiting(formData: FormData) {
  const isWaiting = formData.get("is_waiting") === "true";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("teacher_profiles")
    .update({ is_waiting: isWaiting })
    .eq("user_id", user.id);

  revalidatePath("/teacher");
}
