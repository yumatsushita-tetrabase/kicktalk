"use client";

import { useEffect, useState } from "react";
import {
  LiveKitRoom,
  GridLayout,
  ParticipantTile,
  RoomAudioRenderer,
  ControlBar,
  useTracks,
} from "@livekit/components-react";
import { Track } from "livekit-client";
import "@livekit/components-styles";

type TokenData = { token: string; wsUrl: string };

function RoomLayout() {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <GridLayout tracks={tracks} style={{ flex: 1 }}>
        <ParticipantTile />
      </GridLayout>
      <ControlBar controls={{ leave: false }} />
      <RoomAudioRenderer />
    </div>
  );
}

export function CallView({ sessionId }: { sessionId: string }) {
  const [tokenData, setTokenData] = useState<TokenData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/sessions/${sessionId}/token`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json() as Promise<TokenData>;
      })
      .then(setTokenData)
      .catch(() => setError(true));
  }, [sessionId]);

  if (error) {
    return (
      <div className="bg-red-50 text-red-500 text-sm text-center py-3 rounded-xl mb-4">
        通話への接続に失敗しました
      </div>
    );
  }

  if (!tokenData) {
    return (
      <div className="bg-gray-100 text-gray-400 text-sm text-center py-6 rounded-xl mb-4">
        通話に接続中...
      </div>
    );
  }

  return (
    <div className="rounded-xl overflow-hidden mb-4" style={{ height: "320px" }}>
      <LiveKitRoom
        token={tokenData.token}
        serverUrl={tokenData.wsUrl}
        connect={true}
        audio={true}
        video={true}
        style={{ height: "100%" }}
      >
        <RoomLayout />
      </LiveKitRoom>
    </div>
  );
}
