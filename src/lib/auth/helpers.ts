import { createAdminClient } from "@/lib/supabase/admin";

// ログイン済みユーザーの role と状態に応じたリダイレクト先を返す
export async function getRedirectPathForUser(userId: string): Promise<string> {
  const supabase = createAdminClient();

  const { data: user } = await supabase
    .from("users")
    .select("role")
    .eq("id", userId)
    .single();

  if (!user?.role) return "/onboarding/role";

  if (user.role === "parent") {
    const { data: member } = await supabase
      .from("household_members")
      .select("id")
      .eq("user_id", userId)
      .eq("role", "parent")
      .maybeSingle();
    return member ? "/parent" : "/onboarding/parent";
  }

  if (user.role === "teacher") {
    const { data: profile } = await supabase
      .from("teacher_profiles")
      .select("status")
      .eq("user_id", userId)
      .maybeSingle();
    if (!profile) return "/onboarding/teacher";
    return profile.status === "approved" ? "/teacher" : "/teacher/pending";
  }

  if (user.role === "student") return "/student";

  return "/onboarding/role";
}
