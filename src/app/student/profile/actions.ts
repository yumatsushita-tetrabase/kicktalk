"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updateStudentProfile(formData: FormData) {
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

  revalidatePath("/student");
  revalidatePath("/student/profile");
  redirect("/student");
}
