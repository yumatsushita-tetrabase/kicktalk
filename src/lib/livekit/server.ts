import { AccessToken } from "livekit-server-sdk";

// ============================================================
// LiveKit サーバーサイドユーティリティ
//
// 責務の分離:
//   LiveKit の責務 → 音声・映像通信の接続・維持・参加者管理
//   KickTalk の責務 → session 状態・課金制御・説明時間計測
//
// LIVEKIT_API_SECRET はサーバーサイドのみ使用。
// クライアントコードには絶対に渡さないこと。
// ============================================================

type TokenParams = {
  roomName: string;
  participantIdentity: string; // user_id を渡す
  participantName: string;
};

export async function createLiveKitToken({
  roomName,
  participantIdentity,
  participantName,
}: TokenParams): Promise<string> {
  const at = new AccessToken(
    process.env.LIVEKIT_API_KEY!,
    process.env.LIVEKIT_API_SECRET!,
    {
      identity: participantIdentity,
      name: participantName,
    }
  );

  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
  });

  return await at.toJwt();
}
