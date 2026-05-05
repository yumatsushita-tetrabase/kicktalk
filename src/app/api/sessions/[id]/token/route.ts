import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createLiveKitToken } from "@/lib/livekit/server";

// LiveKit トークン発行エンドポイント
//
// ============================================================
// 責務の分離（重要）:
//   このエンドポイントは LiveKit への接続情報を返すのみ。
//   課金の開始・停止・説明時間の計測はこのエンドポイントでは行わない。
//   session 状態の管理はアプリ側の sessions テーブルで行う。
// ============================================================

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;

  const supabase = await createClient();

  // TODO: 認証済みユーザーの取得
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // TODO: sessions テーブルから session を取得し、以下を検証する
  //   1. session が存在するか
  //   2. リクエストユーザーが session の student_id または teacher_id と一致するか
  //   3. session の status が ended でないか
  //   4. household のパック残高が十分か（student の場合）

  // TODO: user.role に応じてトークンの権限を調整する
  //   student: canPublish = true（音声・映像送信）
  //   teacher: canPublish = true（音声・映像送信）

  const roomName = `session_${sessionId}`;

  const token = await createLiveKitToken({
    roomName,
    participantIdentity: user.id,
    participantName: user.email ?? user.id,
  });

  return NextResponse.json({
    token,
    wsUrl: process.env.LIVEKIT_WS_URL,
  });
}
