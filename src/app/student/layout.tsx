import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const cookieStore = await cookies();
  const studentProfileId = cookieStore.get("hkt_student")?.value;

  if (!studentProfileId) redirect("/parent");

  // cookie の student_profile が自分の household に属するか確認
  const { data: profile } = await supabase
    .from("student_profiles")
    .select("id")
    .eq("id", studentProfileId)
    .maybeSingle();

  if (!profile) redirect("/parent");

  return <>{children}</>;
}
