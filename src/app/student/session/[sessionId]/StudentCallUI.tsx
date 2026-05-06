"use client";

import { useState, useEffect, useRef } from "react";
import {
  LiveKitRoom,
  useTracks,
  useLocalParticipant,
  VideoTrack,
  RoomAudioRenderer,
  type TrackReference,
} from "@livekit/components-react";
import { Track } from "livekit-client";
import "@livekit/components-styles";
import { createClient } from "@/lib/supabase/client";
import { WhiteboardCanvas } from "@/app/_components/whiteboard/WhiteboardCanvas";

type SessionStatus = "in_room" | "explanation_started" | "paused" | "ended";

interface Props {
  sessionId: string;
  teacherName: string;
  ratePer_min: number;
  initialStatus: SessionStatus;
  initialExplanationSeconds: number;
  initialExplanationStartedAt: string | null;
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M12 1a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V5a4 4 0 0 1 4-4z" />
      <path d="M19 11a7 7 0 0 1-14 0H3a9 9 0 0 0 8 8.94V22h2v-2.06A9 9 0 0 0 21 11h-2z" />
    </svg>
  );
}
function MicOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M2 4.27L3.28 3 21 20.72 19.73 22l-4-4A9 9 0 0 1 3 11H1a11 11 0 0 0 9.28 10.89V24h2v-2.11A11 11 0 0 0 21.91 13l1.09.91L24 12.73 8.27 2.27 2 4.27zM12 3a4 4 0 0 1 4 4v2.18l-8-8A4 4 0 0 1 12 3z" />
    </svg>
  );
}
function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M12 15.2A3.2 3.2 0 1 0 12 8.8a3.2 3.2 0 0 0 0 6.4z" />
      <path d="M9 3L7.17 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.17L15 3H9zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10z" />
    </svg>
  );
}
function CameraOffIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M1.5 1.5 0 3l4.5 4.5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h15.5l2 2 1.5-1.5zm14 14H5.5L4 14V8h.5l11 11zM8 3l2 2h4l1.83-2H20a2 2 0 0 1 2 2v11a2 2 0 0 1-.15.77l-1.85-1.85V5H9.85L8 3z" />
    </svg>
  );
}
function NoteSvg() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
    </svg>
  );
}

function StatusBadge({ status }: { status: SessionStatus }) {
  const map: Record<SessionStatus, { label: string; cls: string }> = {
    in_room: { label: "入室中", cls: "bg-blue-600" },
    explanation_started: { label: "説明中", cls: "bg-green-600" },
    paused: { label: "一時停止中", cls: "bg-yellow-500" },
    ended: { label: "終了", cls: "bg-gray-600" },
  };
  const { label, cls } = map[status];
  return (
    <span className={`${cls} text-white text-xs font-semibold px-3 py-1 rounded-full`}>
      {label}
    </span>
  );
}

function MediaButton({
  enabled,
  onToggle,
  enabledIcon,
  disabledIcon,
  label,
  inactiveRed = true,
}: {
  enabled: boolean;
  onToggle: () => void;
  enabledIcon: React.ReactNode;
  disabledIcon: React.ReactNode;
  label: string;
  inactiveRed?: boolean;
}) {
  return (
    <button type="button" onClick={onToggle} className="flex flex-col items-center gap-1.5">
      <div
        className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
          enabled
            ? "bg-white/15 text-white"
            : inactiveRed
            ? "bg-red-500 text-white"
            : "bg-blue-600 text-white"
        }`}
      >
        {enabled ? enabledIcon : disabledIcon}
      </div>
      <span className="text-gray-400 text-xs">{label}</span>
    </button>
  );
}

// ─── Consent popup ────────────────────────────────────────────────────────────

function ConsentPopup({
  action,
  onApprove,
}: {
  action: "start" | "resume";
  onApprove: () => void;
}) {
  const label = action === "start" ? "説明を開始" : "説明を再開";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6">
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <p className="text-base font-bold text-gray-900 mb-2 text-center">
          先生が{label}しようとしています
        </p>
        <p className="text-sm text-gray-500 text-center mb-6">
          {label}すると料金が発生します。よろしいですか？
        </p>
        <button
          type="button"
          onClick={onApprove}
          className="w-full bg-green-600 text-white font-semibold py-3.5 rounded-xl text-sm"
        >
          許可する
        </button>
      </div>
    </div>
  );
}

// ─── Inner room UI ────────────────────────────────────────────────────────────

function RoomUI({
  sessionId,
  teacherName,
  ratePer_min,
  initialStatus,
  initialExplanationSeconds,
  initialExplanationStartedAt,
}: Props) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } =
    useLocalParticipant();

  const [status, setStatus] = useState<SessionStatus>(initialStatus);
  const [baseSeconds, setBaseSeconds] = useState(initialExplanationSeconds);
  const [startedAt, setStartedAt] = useState<string | null>(initialExplanationStartedAt);

  const [consentAction, setConsentAction] = useState<"start" | "resume" | null>(null);
  const [whiteboardOpen, setWhiteboardOpen] = useState(false);
  const [studentCanWrite, setStudentCanWrite] = useState(false);

  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);

  // Timer
  const [dispSec, setDispSec] = useState(initialExplanationSeconds);
  useEffect(() => {
    if (status !== "explanation_started" || !startedAt) {
      setDispSec(baseSeconds);
      return;
    }
    const calc = () =>
      baseSeconds + Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
    setDispSec(calc());
    const id = setInterval(() => setDispSec(calc()), 1000);
    return () => clearInterval(id);
  }, [status, baseSeconds, startedAt]);
  const timerMin = String(Math.floor(dispSec / 60)).padStart(2, "0");
  const timerSec = String(dispSec % 60).padStart(2, "0");

  // Tracks
  const allTracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: false },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  ) as TrackReference[];

  const remoteTrack =
    allTracks.find((t) => !t.participant.isLocal && t.source === Track.Source.ScreenShare) ??
    allTracks.find((t) => !t.participant.isLocal && t.source === Track.Source.Camera);

  const localCamera = allTracks.find(
    (t) => t.participant.isLocal && t.source === Track.Source.Camera
  );

  // Realtime channel
  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel(`room:${sessionId}`, {
      config: { broadcast: { self: false } },
    });

    ch.on("broadcast", { event: "consent:request" }, ({ payload }: any) => {
      const action = payload?.action as "start" | "resume" | undefined;
      if (action === "start" || action === "resume") {
        setConsentAction(action);
      }
    });

    ch.on("broadcast", { event: "wb:state" }, ({ payload }: any) => {
      if (payload?.enabled !== undefined) setWhiteboardOpen(!!payload.enabled);
      if (payload?.studentCanWrite !== undefined) setStudentCanWrite(!!payload.studentCanWrite);
    });

    // Status sync from session DB changes via broadcast (teacher sends after action)
    ch.on("broadcast", { event: "session:status" }, ({ payload }: any) => {
      if (payload?.status) setStatus(payload.status as SessionStatus);
      if (payload?.explanation_seconds !== undefined) setBaseSeconds(payload.explanation_seconds);
      if (payload?.explanation_started_at !== undefined)
        setStartedAt(payload.explanation_started_at);
    });

    ch.subscribe();
    channelRef.current = ch;
    return () => {
      ch.unsubscribe();
      channelRef.current = null;
    };
  }, [sessionId]);

  // Session ended: poll DB to confirm (fallback if broadcast missed)
  useEffect(() => {
    if (status === "ended") return;
    const supabase = createClient();
    const id = setInterval(async () => {
      const { data } = await supabase
        .from("sessions")
        .select("status, explanation_seconds, explanation_started_at")
        .eq("id", sessionId)
        .maybeSingle();
      if (data && data.status !== status) {
        setStatus(data.status as SessionStatus);
        setBaseSeconds(data.explanation_seconds ?? 0);
        setStartedAt(data.explanation_started_at ?? null);
      }
    }, 5000);
    return () => clearInterval(id);
  }, [sessionId, status]);

  const handleApproveConsent = () => {
    channelRef.current?.send({
      type: "broadcast",
      event: "consent:approved",
      payload: {},
    });
    setConsentAction(null);
  };

  if (whiteboardOpen) {
    return (
      <>
        {consentAction && (
          <ConsentPopup action={consentAction} onApprove={handleApproveConsent} />
        )}
        <WhiteboardCanvas
          sessionId={sessionId}
          isTeacher={false}
          canWrite={studentCanWrite}
          studentCanWrite={studentCanWrite}
          remoteTrack={remoteTrack}
          onClose={() => {}}
          status={status}
          baseSeconds={baseSeconds}
          startedAt={startedAt}
        />
        <RoomAudioRenderer />
      </>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-900">
      {consentAction && (
        <ConsentPopup action={consentAction} onApprove={handleApproveConsent} />
      )}

      {/* Video area */}
      <div className="relative flex-1 min-h-0 bg-gray-900 overflow-hidden">
        {remoteTrack ? (
          <VideoTrack
            trackRef={remoteTrack}
            style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <div className="w-20 h-20 rounded-full bg-gray-700 flex items-center justify-center text-3xl">
              👤
            </div>
            <p className="text-gray-400 text-sm">{teacherName}先生が入室するのを待っています</p>
          </div>
        )}
        <div className="absolute top-3 left-3">
          <StatusBadge status={status} />
        </div>
        {isCameraEnabled && localCamera && (
          <div className="absolute bottom-3 right-3 w-24 h-32 rounded-xl overflow-hidden border-2 border-white/20 bg-gray-800">
            <VideoTrack
              trackRef={localCamera}
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          </div>
        )}
      </div>

      {/* Control panel */}
      <div className="bg-gray-900 border-t border-white/10 px-5 pt-4 pb-8 shrink-0">
        <div className="flex items-end justify-between mb-4">
          <div>
            <p className="text-white text-sm font-semibold">{teacherName}先生</p>
            <p className="text-gray-500 text-xs">{ratePer_min}円/分</p>
          </div>
          <div className="text-right">
            <p className="text-white text-3xl font-bold tabular-nums leading-none">
              {timerMin}:{timerSec}
            </p>
            <p className="text-gray-500 text-xs mt-0.5">説明時間</p>
          </div>
        </div>

        {/* Media controls */}
        <div className="flex justify-center gap-8 mb-5">
          <MediaButton
            enabled={isMicrophoneEnabled}
            onToggle={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
            enabledIcon={<MicIcon />}
            disabledIcon={<MicOffIcon />}
            label={isMicrophoneEnabled ? "マイク" : "ミュート"}
          />
          <MediaButton
            enabled={isCameraEnabled}
            onToggle={() => localParticipant.setCameraEnabled(!isCameraEnabled)}
            enabledIcon={<CameraIcon />}
            disabledIcon={<CameraOffIcon />}
            label={isCameraEnabled ? "カメラ" : "カメラオフ"}
          />
          <button type="button" className="flex flex-col items-center gap-1.5 opacity-40" disabled>
            <div className="w-12 h-12 rounded-full bg-white/15 text-white flex items-center justify-center">
              <NoteSvg />
            </div>
            <span className="text-gray-400 text-xs">ノート</span>
          </button>
        </div>

        {status === "ended" && (
          <a
            href="/student"
            className="block w-full bg-gray-700 text-white text-center font-semibold py-3.5 rounded-xl text-sm"
          >
            ホームへ戻る
          </a>
        )}

        {status !== "ended" && (
          <p className="text-xs text-gray-600 text-center">
            {status === "explanation_started"
              ? "説明中です — 料金が発生しています"
              : status === "paused"
              ? "一時停止中です"
              : "先生の説明開始を待っています"}
          </p>
        )}
      </div>

      <RoomAudioRenderer />
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function StudentCallUI(props: Props) {
  const [tokenData, setTokenData] = useState<{ token: string; wsUrl: string } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/sessions/${props.sessionId}/token`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json() as Promise<{ token: string; wsUrl: string }>;
      })
      .then(setTokenData)
      .catch(() => setError(true));
  }, [props.sessionId]);

  if (error)
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <p className="text-red-400 text-sm">通話への接続に失敗しました</p>
      </div>
    );

  if (!tokenData)
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <p className="text-gray-400 text-sm">接続中...</p>
      </div>
    );

  return (
    <LiveKitRoom
      token={tokenData.token}
      serverUrl={tokenData.wsUrl}
      connect
      audio
      video
      style={{ height: "100dvh" }}
    >
      <RoomUI {...props} />
    </LiveKitRoom>
  );
}
