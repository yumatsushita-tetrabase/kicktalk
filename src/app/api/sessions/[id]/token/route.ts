import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createLiveKitToken } from "@/lib/livekit/server";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 講師 or 生徒モードの親のどちらかであることを確認
  const cookieStore = await cookies();
  const studentProfileId = cookieStore.get("hkt_student")?.value;

  const { data: session } = await supabase
    .from("sessions")
    .select("id, teacher_id, student_id")
    .eq("id", sessionId)
    .neq("status", "ended")
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const isTeacher = session.teacher_id === user.id;
  const isStudentParent = studentProfileId && session.student_id === studentProfileId;

  if (!isTeacher && !isStudentParent) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // 表示名取得
  const { data: userProfile } = await supabase
    .from("users")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  let participantName = userProfile?.display_name ?? user.email ?? user.id;

  // 生徒モードの場合は生徒名を使う
  if (isStudentParent && studentProfileId) {
    const { data: sp } = await supabase
      .from("student_profiles")
      .select("name")
      .eq("id", studentProfileId)
      .maybeSingle();
    if (sp?.name) participantName = sp.name;
  }

  const token = await createLiveKitToken({
    roomName: `session_${sessionId}`,
    participantIdentity: isStudentParent ? `student_${studentProfileId}` : user.id,
    participantName,
  });

  return NextResponse.json({ token, wsUrl: process.env.LIVEKIT_WS_URL });
}
