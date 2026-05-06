"use client";

import { useState, useEffect, useRef, useTransition } from "react";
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
import {
  WhiteboardCanvas,
  type WhiteboardCanvasProps,
} from "@/app/_components/whiteboard/WhiteboardCanvas";

type SessionStatus = "in_room" | "explanation_started" | "paused" | "ended";
type ConsentState = "idle" | "waiting" | "timeout";

interface Props {
  sessionId: string;
  studentName: string;
  ratePer_min: number;
  initialStatus: SessionStatus;
  initialExplanationSeconds: number;
  initialExplanationStartedAt: string | null;
  actionStart: () => Promise<void>;
  actionPause: () => Promise<void>;
  actionResume: () => Promise<void>;
  actionEnd: () => Promise<void>;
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
function ShareIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
      <path d="M20 3H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h6v2H8v2h8v-2h-2v-2h6a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 13H4V5h16v11z" />
      {active && <path d="M13 10V7l-4 4 4 4v-3h4v-2h-4z" />}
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

// ─── Inner room UI ────────────────────────────────────────────────────────────

function RoomUI({
  studentName,
  ratePer_min,
  initialStatus,
  initialExplanationSeconds,
  initialExplanationStartedAt,
  actionStart,
  actionPause,
  actionResume,
  actionEnd,
  sessionId,
}: Omit<Props, "sessionId"> & { sessionId: string }) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } =
    useLocalParticipant();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<SessionStatus>(initialStatus);
  const [baseSeconds, setBaseSeconds] = useState(initialExplanationSeconds);
  const [startedAt, setStartedAt] = useState<string | null>(initialExplanationStartedAt);
  const [consent, setConsent] = useState<ConsentState>("idle");
  const [whiteboardOpen, setWhiteboardOpen] = useState(false);
  const [studentCanWrite, setStudentCanWrite] = useState(false);
  const consentTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);

  // Timer
  const [dispSec, setDispSec] = useState(initialExplanationSeconds);
  useEffect(() => {
    if (status !== "explanation_started" || !startedAt) { setDispSec(baseSeconds); return; }
    const calc = () => baseSeconds + Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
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

    ch.on("broadcast", { event: "consent:approved" }, () => {
      if (consentTimeoutRef.current) clearTimeout(consentTimeoutRef.current);
      setConsent("idle");
      // Execute the queued action
      pendingActionRef.current?.();
      pendingActionRef.current = null;
    });

    ch.on("broadcast", { event: "wb:state" }, ({ payload }: any) => {
      // Reflect state if student changed it (shouldn't happen, teacher controls)
      if (payload?.studentCanWrite !== undefined) setStudentCanWrite(payload.studentCanWrite);
    });

    ch.subscribe();
    channelRef.current = ch;
    return () => { ch.unsubscribe(); channelRef.current = null; };
  }, [sessionId]);

  // Store pending action to execute after consent
  const pendingActionRef = useRef<(() => void) | null>(null);

  const requestConsent = (action: "start" | "resume", then: () => void) => {
    pendingActionRef.current = then;
    channelRef.current?.send({
      type: "broadcast",
      event: "consent:request",
      payload: { action },
    });
    setConsent("waiting");
    consentTimeoutRef.current = setTimeout(() => {
      setConsent("timeout");
      pendingActionRef.current = null;
      setTimeout(() => setConsent("idle"), 3000);
    }, 30000);
  };

  const handleStart = () => {
    const now = new Date().toISOString();
    requestConsent("start", () => {
      startTransition(async () => {
        await actionStart();
        setStartedAt(now);
        setStatus("explanation_started");
      });
    });
  };

  const handlePause = () => {
    const current = startedAt
      ? baseSeconds + Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000)
      : baseSeconds;
    startTransition(async () => {
      await actionPause();
      setBaseSeconds(current);
      setStartedAt(null);
      setStatus("paused");
    });
  };

  const handleResume = () => {
    const now = new Date().toISOString();
    requestConsent("resume", () => {
      startTransition(async () => {
        await actionResume();
        setStartedAt(now);
        setStatus("explanation_started");
      });
    });
  };

  const handleEnd = () => {
    startTransition(async () => { await actionEnd(); });
  };

  const handleToggleWhiteboard = () => {
    const next = !whiteboardOpen;
    setWhiteboardOpen(next);
    channelRef.current?.send({
      type: "broadcast",
      event: "wb:state",
      payload: { enabled: next, studentCanWrite },
    });
  };

  const handleToggleStudentWrite = () => {
    const next = !studentCanWrite;
    setStudentCanWrite(next);
    channelRef.current?.send({
      type: "broadcast",
      event: "wb:state",
      payload: { enabled: whiteboardOpen, studentCanWrite: next },
    });
  };

  // Whiteboard: wrap session action props to also update local state
  const wbActionStart = async () => { await actionStart(); setStartedAt(new Date().toISOString()); setStatus("explanation_started"); };
  const wbActionPause = async () => {
    const cur = startedAt ? baseSeconds + Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000) : baseSeconds;
    await actionPause(); setBaseSeconds(cur); setStartedAt(null); setStatus("paused");
  };
  const wbActionResume = async () => { await actionResume(); setStartedAt(new Date().toISOString()); setStatus("explanation_started"); };
  const wbActionEnd = async () => { await actionEnd(); };

  if (whiteboardOpen) {
    return (
      <>
        <WhiteboardCanvas
          sessionId={sessionId}
          isTeacher={true}
          canWrite={true}
          studentCanWrite={studentCanWrite}
          remoteTrack={remoteTrack}
          onClose={handleToggleWhiteboard}
          onToggleStudentWrite={handleToggleStudentWrite}
          status={status}
          baseSeconds={baseSeconds}
          startedAt={startedAt}
          actionStart={wbActionStart}
          actionPause={wbActionPause}
          actionResume={wbActionResume}
          actionEnd={wbActionEnd}
        />
        <RoomAudioRenderer />
      </>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-900">
      {/* Video area */}
      <div className="relative flex-1 min-h-0 bg-gray-900 overflow-hidden">
        {remoteTrack ? (
          <VideoTrack
            trackRef={remoteTrack}
            style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <div className="w-20 h-20 rounded-full bg-gray-700 flex items-center justify-center text-3xl">👤</div>
            <p className="text-gray-400 text-sm">{studentName}さんの入室を待っています</p>
          </div>
        )}
        <div className="absolute top-3 left-3"><StatusBadge status={status} /></div>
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
            <p className="text-white text-sm font-semibold">{studentName}さん</p>
            <p className="text-gray-500 text-xs">{ratePer_min}円/分</p>
          </div>
          <div className="text-right">
            <p className="text-white text-3xl font-bold tabular-nums leading-none">{timerMin}:{timerSec}</p>
            <p className="text-gray-500 text-xs mt-0.5">説明時間</p>
          </div>
        </div>

        {/* Media + whiteboard controls */}
        <div className="flex justify-center gap-8 mb-5">
          <MediaButton
            enabled={isMicrophoneEnabled}
            onToggle={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
            enabledIcon={<MicIcon />} disabledIcon={<MicOffIcon />}
            label={isMicrophoneEnabled ? "マイク" : "ミュート"}
          />
          <MediaButton
            enabled={isCameraEnabled}
            onToggle={() => localParticipant.setCameraEnabled(!isCameraEnabled)}
            enabledIcon={<CameraIcon />} disabledIcon={<CameraOffIcon />}
            label={isCameraEnabled ? "カメラ" : "カメラオフ"}
          />
          <MediaButton
            enabled={!isScreenShareEnabled}
            onToggle={() => localParticipant.setScreenShareEnabled(!isScreenShareEnabled)}
            enabledIcon={<ShareIcon active={false} />} disabledIcon={<ShareIcon active={true} />}
            label={isScreenShareEnabled ? "共有中" : "画面共有"} inactiveRed={false}
          />
          <button type="button" onClick={handleToggleWhiteboard} className="flex flex-col items-center gap-1.5">
            <div className="w-12 h-12 rounded-full bg-white/15 text-white flex items-center justify-center">
              <NoteSvg />
            </div>
            <span className="text-gray-400 text-xs">ノート</span>
          </button>
        </div>

        {/* Consent waiting feedback */}
        {consent === "waiting" && (
          <p className="text-center text-yellow-400 text-xs mb-2">生徒の承認を待っています...</p>
        )}
        {consent === "timeout" && (
          <p className="text-center text-red-400 text-xs mb-2">生徒が応答しませんでした</p>
        )}

        {/* Session actions */}
        <div className="space-y-2">
          {status === "in_room" && (
            <button type="button" onClick={handleStart} disabled={isPending || consent === "waiting"}
              className="w-full bg-green-600 text-white font-semibold py-3.5 rounded-xl text-sm disabled:opacity-50">
              説明を開始する
            </button>
          )}
          {status === "explanation_started" && (
            <button type="button" onClick={handlePause} disabled={isPending}
              className="w-full bg-yellow-500 text-white font-semibold py-3.5 rounded-xl text-sm disabled:opacity-50">
              一時停止
            </button>
          )}
          {status === "paused" && (
            <button type="button" onClick={handleResume} disabled={isPending || consent === "waiting"}
              className="w-full bg-green-600 text-white font-semibold py-3.5 rounded-xl text-sm disabled:opacity-50">
              説明を再開する
            </button>
          )}
          {status !== "ended" && (
            <button type="button" onClick={handleEnd} disabled={isPending}
              className="w-full bg-red-600/90 text-white font-semibold py-3 rounded-xl text-sm disabled:opacity-50">
              セッションを終了する
            </button>
          )}
        </div>
      </div>

      <RoomAudioRenderer />
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function TeacherCallUI(props: Props) {
  const [tokenData, setTokenData] = useState<{ token: string; wsUrl: string } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/sessions/${props.sessionId}/token`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<{ token: string; wsUrl: string }>; })
      .then(setTokenData)
      .catch(() => setError(true));
  }, [props.sessionId]);

  if (error) return (
    <div className="flex items-center justify-center h-screen bg-gray-900">
      <p className="text-red-400 text-sm">通話への接続に失敗しました</p>
    </div>
  );

  if (!tokenData) return (
    <div className="flex items-center justify-center h-screen bg-gray-900">
      <p className="text-gray-400 text-sm">接続中...</p>
    </div>
  );

  return (
    <LiveKitRoom token={tokenData.token} serverUrl={tokenData.wsUrl} connect audio video style={{ height: "100dvh" }}>
      <RoomUI {...props} />
    </LiveKitRoom>
  );
}
