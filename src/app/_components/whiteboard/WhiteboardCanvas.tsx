"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useTransition,
} from "react";
import { VideoTrack, type TrackReference } from "@livekit/components-react";
import { createClient } from "@/lib/supabase/client";

// ─── Types ───────────────────────────────────────────────────────────────────

type DrawTool = "pen" | "laser" | "eraser-stroke" | "eraser-point" | "select" | "text" | "image";
type LineStyle = "solid" | "dashed" | "dotted";
type LaserMode = "dot" | "trail-seq" | "trail-timed";
type SessionStatus = "in_room" | "explanation_started" | "paused" | "ended";

type CanvasOp =
  | { op: "add"; obj: object }
  | { op: "modify"; id: string; obj: object }
  | { op: "delete"; id: string }
  | { op: "clear" }
  | { op: "init"; json: object };

type LaserPayload = { x: number; y: number; color: string };

import type { Canvas as FabricCanvas, Path as FabricPath } from "fabric";

export interface WhiteboardCanvasProps {
  sessionId: string;
  isTeacher: boolean;
  canWrite: boolean;
  studentCanWrite: boolean;
  remoteTrack?: TrackReference;
  onClose: () => void;
  onToggleStudentWrite?: () => void;
  status?: SessionStatus;
  baseSeconds?: number;
  startedAt?: string | null;
  actionStart?: () => Promise<void>;
  actionPause?: () => Promise<void>;
  actionResume?: () => Promise<void>;
  actionEnd?: () => Promise<void>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function dashArray(style: LineStyle, w: number): number[] | null {
  if (style === "dashed") return [w * 4, w * 2];
  if (style === "dotted") return [1, w * 3];
  return null;
}

// ── Shape-snap helpers ────────────────────────────────────────────────────────

type Pt = { x: number; y: number };

function ptLineDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx === 0 && dy === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdp(pts: Pt[], eps: number): Pt[] {
  if (pts.length <= 2) return pts;
  let maxD = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = ptLineDist(pts[i], pts[0], pts[pts.length - 1]);
    if (d > maxD) { maxD = d; idx = i; }
  }
  if (maxD > eps) {
    return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)];
  }
  return [pts[0], pts[pts.length - 1]];
}

function extractPathPts(pathData: [string, ...number[]][]): Pt[] {
  const pts: Pt[] = [];
  for (const cmd of pathData) {
    switch (cmd[0]) {
      case "M": case "L": pts.push({ x: cmd[1], y: cmd[2] }); break;
      case "Q": pts.push({ x: cmd[3], y: cmd[4] }); break;
      case "C": pts.push({ x: cmd[5], y: cmd[6] }); break;
    }
  }
  return pts;
}

// ─── Toolbar icons (inline SVG) ───────────────────────────────────────────────

const PenSvg = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
  </svg>
);
const LaserSvg = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" stroke="currentColor" strokeWidth="2" fill="none" />
  </svg>
);
const EraserSvg = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M15.14 3a1 1 0 0 1 .71.29l4.86 4.86a1 1 0 0 1 0 1.41l-9 9a1 1 0 0 1-.71.29H7a1 1 0 0 1-.71-.29L2.44 14.7a1 1 0 0 1 0-1.41l9-9A1 1 0 0 1 12.17 4H15.14zM4 21h16v-2H4v2z" />
  </svg>
);
const SelectSvg = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M4 0l16 12-7 1 4 8-3 1-4-8-6 5z" />
  </svg>
);
const TextSvg = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M5 4v3h5.5v12h3V7H19V4H5z" />
  </svg>
);
const ImageSvg = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M21 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5z" />
  </svg>
);
const TrashSvg = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
    <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
  </svg>
);

// ─── Tool button ─────────────────────────────────────────────────────────────

function ToolBtn({
  active,
  disabled,
  onClick,
  children,
  title,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`p-2.5 rounded-xl transition-colors ${
        active
          ? "bg-blue-600 text-white"
          : "text-gray-700 hover:bg-gray-100 disabled:opacity-30"
      }`}
    >
      {children}
    </button>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function WhiteboardCanvas({
  sessionId,
  isTeacher,
  canWrite,
  studentCanWrite,
  remoteTrack,
  onClose,
  onToggleStudentWrite,
  status,
  baseSeconds = 0,
  startedAt,
  actionStart,
  actionPause,
  actionResume,
  actionEnd,
}: WhiteboardCanvasProps) {
  // Canvas refs
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const laserElRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<FabricCanvas | null>(null);
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);

  // Tool setting refs (stable in event handlers)
  const toolRef = useRef<DrawTool>("pen");
  const penColorRef = useRef("#1a1a1a");
  const penWidthRef = useRef(4);
  const lineStyleRef = useRef<LineStyle>("solid");
  const laserColorRef = useRef("#ef4444");
  const laserModeRef = useRef<LaserMode>("trail-timed");

  // Laser point arrays (mutated in rAF loop)
  const localLaserPts = useRef<{ x: number; y: number; t: number }[]>([]);
  const remoteLaserPts = useRef<{ x: number; y: number; t: number }[]>([]);
  const laserRafRef = useRef<number | null>(null);
  const lastLaserBcast = useRef(0);
  const laserDrainRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const laserClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Undo/Redo
  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef(-1);
  const skipHistoryRef = useRef(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Shape snap (long-hold at stroke end)
  const shouldSnapRef = useRef(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // UI state
  const [tool, setTool] = useState<DrawTool>("pen");
  const [penColor, setPenColor] = useState("#1a1a1a");
  const [penWidth, setPenWidth] = useState(4);
  const [lineStyle, setLineStyle] = useState<LineStyle>("solid");
  const [laserMode, setLaserMode] = useState<LaserMode>("trail-timed");
  const [laserColor, setLaserColor] = useState("#ef4444");
  const [eraserMode, setEraserMode] = useState<"stroke" | "point">("stroke");
  const [showPanel, setShowPanel] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Timer
  const [dispSec, setDispSec] = useState(baseSeconds);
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

  // PiP drag
  const [pipPos, setPipPos] = useState({ x: 12, y: 56 });
  const pipDrag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const onPipDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pipDrag.current = { sx: e.clientX, sy: e.clientY, ox: pipPos.x, oy: pipPos.y };
    e.stopPropagation();
  };
  const onPipMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pipDrag.current) return;
    setPipPos({
      x: pipDrag.current.ox + e.clientX - pipDrag.current.sx,
      y: pipDrag.current.oy + e.clientY - pipDrag.current.sy,
    });
  };
  const onPipUp = () => { pipDrag.current = null; };

  // ── Broadcast helper ──────────────────────────────────────────────────────

  const broadcast = useCallback((event: string, payload: object) => {
    channelRef.current?.send({ type: "broadcast", event, payload });
  }, []);

  // Stable refs for callbacks used inside init useEffect
  const pushHistoryRef = useRef<() => void>(() => {});
  const undoRef = useRef<() => void>(() => {});
  const redoRef = useRef<() => void>(() => {});

  // ── History (undo/redo) ───────────────────────────────────────────────────

  const pushHistory = useCallback(() => {
    if (skipHistoryRef.current) return;
    const canvas = fabricRef.current;
    if (!canvas) return;
    const snap = JSON.stringify(canvas.toObject(["_id"]));
    const h = historyRef.current.slice(0, historyIdxRef.current + 1);
    h.push(snap);
    if (h.length > 50) h.shift();
    historyRef.current = h;
    historyIdxRef.current = h.length - 1;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(false);
  }, []);

  const undo = useCallback(async () => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current--;
    const canvas = fabricRef.current;
    if (!canvas) return;
    skipHistoryRef.current = true;
    await (canvas as any).loadFromJSON(JSON.parse(historyRef.current[historyIdxRef.current]));
    canvas.renderAll();
    skipHistoryRef.current = false;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
    broadcast("wb:op", { op: "init", json: canvas.toObject(["_id"]) });
  }, [broadcast]);

  const redo = useCallback(async () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current++;
    const canvas = fabricRef.current;
    if (!canvas) return;
    skipHistoryRef.current = true;
    await (canvas as any).loadFromJSON(JSON.parse(historyRef.current[historyIdxRef.current]));
    canvas.renderAll();
    skipHistoryRef.current = false;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
    broadcast("wb:op", { op: "init", json: canvas.toObject(["_id"]) });
  }, [broadcast]);

  // Keep refs in sync so the init effect closure can call the latest version
  useEffect(() => { pushHistoryRef.current = pushHistory; }, [pushHistory]);
  useEffect(() => { undoRef.current = undo; }, [undo]);
  useEffect(() => { redoRef.current = redo; }, [redo]);

  // ── Apply remote canvas op ────────────────────────────────────────────────

  const applyRemoteOp = useCallback(async (op: CanvasOp) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    skipHistoryRef.current = true;
    const { util } = await import("fabric");

    switch (op.op) {
      case "add": {
        const [obj] = await util.enlivenObjects([op.obj]);
        if (obj) { canvas.add(obj as any); canvas.renderAll(); }
        break;
      }
      case "modify": {
        const target = canvas.getObjects().find((o: any) => o._id === op.id);
        if (target) { target.set(op.obj as any); (target as any).setCoords(); canvas.renderAll(); }
        break;
      }
      case "delete": {
        const target = canvas.getObjects().find((o: any) => o._id === op.id);
        if (target) { canvas.remove(target); canvas.renderAll(); }
        break;
      }
      case "clear":
        canvas.clear();
        canvas.backgroundColor = "#ffffff";
        canvas.renderAll();
        break;
      case "init":
        await (canvas as any).loadFromJSON(op.json);
        canvas.renderAll();
        break;
    }
    skipHistoryRef.current = false;
  }, []);

  // ── Init Fabric canvas ────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    let cv: FabricCanvas | null = null;

    const init = async () => {
      const { Canvas, PencilBrush } = await import("fabric");

      if (cancelled) return;

      cv = new Canvas(canvasElRef.current!, {
        width: window.innerWidth,
        height: window.innerHeight,
        isDrawingMode: true,
        selection: false,
        backgroundColor: "#ffffff",
      });

      // Non-null local alias valid for the rest of init
      const canvas = cv;

      const brush = new PencilBrush(canvas);
      brush.color = penColorRef.current;
      brush.width = penWidthRef.current;
      canvas.freeDrawingBrush = brush;

      canvas.on("path:created", async (e: any) => {
        const path: FabricPath = e.path;
        (path as any)._id = crypto.randomUUID();
        const da = dashArray(lineStyleRef.current, penWidthRef.current);
        (path as any).set({ strokeDashArray: da });

        // ── Shape snap ──────────────────────────────────────────────────────
        if (shouldSnapRef.current) {
          shouldSnapRef.current = false;
          const localPts = extractPathPts((path as any).path ?? []);
          const bbox = (path as any).getBoundingRect?.() ?? { width: 100, height: 100 };
          const eps = Math.max(12, Math.max(bbox.width, bbox.height) * 0.06);
          const simplified = rdp(localPts, eps);
          const n = simplified.length;

          if (n >= 2 && n <= 9) {
            const { util } = await import("fabric");
            const m = (path as any).calcTransformMatrix();
            const offset: Pt = (path as any).pathOffset ?? { x: 0, y: 0 };
            const canvasPts = simplified.map((p) =>
              util.transformPoint({ x: p.x - offset.x, y: p.y - offset.y }, m)
            );

            const commonProps = {
              stroke: (path as any).stroke ?? penColorRef.current,
              strokeWidth: (path as any).strokeWidth ?? penWidthRef.current,
              strokeDashArray: (path as any).strokeDashArray ?? null,
              fill: "transparent",
              selectable: true,
            };

            canvas.remove(path as any);

            let snapped: any;
            if (n === 2) {
              const { Line } = await import("fabric");
              const [p1, p2] = canvasPts;
              snapped = new Line([p1.x, p1.y, p2.x, p2.y], commonProps);
            } else {
              const { Polygon } = await import("fabric");
              snapped = new Polygon(canvasPts, commonProps);
            }
            (snapped as any)._id = (path as any)._id;
            canvas.add(snapped);
            canvas.setActiveObject(snapped);
            canvas.renderAll();
            if (isTeacher || canWrite) {
              broadcast("wb:op", { op: "add", obj: snapped.toObject(["_id"]) });
            }
            pushHistoryRef.current();
            return;
          }
          // n out of range → fall through to normal path handling
        }
        // ── Normal path ─────────────────────────────────────────────────────
        canvas.renderAll();
        if (isTeacher || canWrite) {
          broadcast("wb:op", { op: "add", obj: (path as any).toObject(["_id"]) });
        }
        pushHistoryRef.current();
      });

      canvas.on("object:modified", (e: any) => {
        const obj = e.target;
        if (obj?._id && (isTeacher || canWrite)) {
          broadcast("wb:op", { op: "modify", id: obj._id, obj: obj.toObject(["_id"]) });
        }
        pushHistoryRef.current();
      });

      // Initial snapshot
      pushHistoryRef.current();

      const onKey = (e: KeyboardEvent) => {
        const meta = e.ctrlKey || e.metaKey;
        if (meta && e.key === "z") { e.preventDefault(); undoRef.current(); return; }
        if (meta && (e.key === "y" || (e.shiftKey && e.key === "z"))) { e.preventDefault(); redoRef.current(); return; }
        if (e.key !== "Delete" && e.key !== "Backspace") return;
        if (e.target !== document.body) return;
        const active = canvas.getActiveObjects();
        active.forEach((o: any) => {
          if (o._id && (isTeacher || canWrite)) {
            broadcast("wb:op", { op: "delete", id: o._id });
          }
          canvas.remove(o);
        });
        canvas.discardActiveObject();
        canvas.renderAll();
        pushHistoryRef.current();
      };
      window.addEventListener("keydown", onKey);

      const onResize = () => {
        canvas.setDimensions({ width: window.innerWidth, height: window.innerHeight });
        canvas.renderAll();
      };
      window.addEventListener("resize", onResize);

      fabricRef.current = canvas;

      // Teacher broadcasts current canvas for late joiners
      if (isTeacher) {
        setTimeout(() => {
          broadcast("wb:op", { op: "init", json: canvas.toObject(["_id"]) });
        }, 600);
      }

      return () => {
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("resize", onResize);
      };
    };

    let innerCleanup: (() => void) | undefined;
    init().then((c) => { innerCleanup = c; });

    return () => {
      cancelled = true;
      innerCleanup?.();
      cv?.dispose();
      cv = null;
      fabricRef.current = null;
    };
  }, []); // eslint-disable-line

  // ── Switch tool ───────────────────────────────────────────────────────────

  useEffect(() => {
    toolRef.current = tool;
    const canvas = fabricRef.current;
    if (!canvas) return;

    const canEdit = isTeacher || canWrite;

    (async () => {
      const { PencilBrush } = await import("fabric");
      let EraserBrush: any;
      try { EraserBrush = (await import("fabric") as any).EraserBrush; } catch { /* optional */ }

      // Reset
      canvas.isDrawingMode = false;
      canvas.selection = false;
      canvas.defaultCursor = "default";
      canvas.off("mouse:down");
      canvas.off("mouse:move");
      canvas.off("mouse:up");
      if (laserDrainRef.current) { clearInterval(laserDrainRef.current); laserDrainRef.current = null; }
      if (laserClearRef.current) { clearTimeout(laserClearRef.current); laserClearRef.current = null; }

      if (!canEdit && tool !== "laser") return;

      switch (tool) {
        case "pen": {
          canvas.isDrawingMode = true;
          const b = new PencilBrush(canvas);
          b.color = penColorRef.current;
          b.width = penWidthRef.current;
          canvas.freeDrawingBrush = b;

          // Reset snap on every new stroke start
          canvas.on("mouse:down", () => {
            shouldSnapRef.current = false;
            if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; }
          });
          // While drawing: reset timer on every move; when still for 500ms → mark snap
          canvas.on("mouse:move", () => {
            if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
            shouldSnapRef.current = false;
            holdTimerRef.current = setTimeout(() => { shouldSnapRef.current = true; }, 500);
          });
          // Clear timer on release (path:created fires right after)
          canvas.on("mouse:up", () => {
            if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; }
          });
          break;
        }
        case "eraser-point": {
          canvas.isDrawingMode = true;
          if (EraserBrush) {
            const b = new EraserBrush(canvas);
            b.width = 24;
            canvas.freeDrawingBrush = b;
          } else {
            // Fallback: paint white
            const b = new PencilBrush(canvas);
            b.color = "#ffffff";
            b.width = 24;
            canvas.freeDrawingBrush = b;
          }
          break;
        }
        case "eraser-stroke": {
          canvas.defaultCursor = "crosshair";
          let isErasing = false;
          const eraseAt = (e: any) => {
            const pt = e.scenePoint ?? e.absolutePointer;
            if (!pt) return;
            const hits = canvas.getObjects().filter((o: any) => o.containsPoint(pt));
            if (hits.length === 0) return;
            hits.forEach((o: any) => {
              if (o._id && (isTeacher || canWrite)) {
                broadcast("wb:op", { op: "delete", id: o._id });
              }
              canvas.remove(o);
            });
            canvas.renderAll();
            pushHistoryRef.current();
          };
          canvas.on("mouse:down", (e: any) => { isErasing = true; eraseAt(e); });
          canvas.on("mouse:move", (e: any) => { if (isErasing) eraseAt(e); });
          canvas.on("mouse:up", () => { isErasing = false; });
          break;
        }
        case "select": {
          canvas.selection = true;
          canvas.defaultCursor = "default";
          break;
        }
        case "text": {
          canvas.defaultCursor = "text";
          canvas.on("mouse:down", async (e: any) => {
            if (e.target) return;
            const { IText } = await import("fabric");
            const pos = e.scenePoint ?? e.absolutePointer ?? { x: 80, y: 80 };
            const txt = new IText("テキスト", {
              left: pos.x,
              top: pos.y,
              fill: penColorRef.current,
              fontSize: 20,
              fontWeight: "normal",
            } as any);
            (txt as any)._id = crypto.randomUUID();
            canvas.add(txt as any);
            canvas.setActiveObject(txt as any);
            (txt as any).enterEditing?.();
            canvas.renderAll();
            if (isTeacher || canWrite) {
              (txt as any).on("editing:exited", () => {
                broadcast("wb:op", {
                  op: "add",
                  obj: (txt as any).toObject(["_id"]),
                });
              });
            }
          });
          break;
        }
        case "laser": {
          canvas.defaultCursor = "crosshair";
          let isDown = false;
          canvas.on("mouse:down", () => {
            isDown = true;
            // Cancel any pending drain/clear from previous stroke
            if (laserDrainRef.current) { clearInterval(laserDrainRef.current); laserDrainRef.current = null; }
            if (laserClearRef.current) { clearTimeout(laserClearRef.current); laserClearRef.current = null; }
          });
          canvas.on("mouse:up", () => {
            isDown = false;
            const mode = laserModeRef.current;
            if (mode === "dot") {
              localLaserPts.current = [];
            } else if (mode === "trail-seq") {
              // Drain oldest point every 40ms until empty
              laserDrainRef.current = setInterval(() => {
                localLaserPts.current.shift();
                if (localLaserPts.current.length === 0 && laserDrainRef.current) {
                  clearInterval(laserDrainRef.current);
                  laserDrainRef.current = null;
                }
              }, 40);
            } else {
              // trail-timed: points fade naturally (1500ms); clear all after 5s inactivity
              laserClearRef.current = setTimeout(() => {
                localLaserPts.current = [];
                laserClearRef.current = null;
              }, 5000);
            }
          });
          canvas.on("mouse:move", (e: any) => {
            if (!isDown) return;
            const pos = e.scenePoint ?? e.absolutePointer ?? { x: 0, y: 0 };
            const now = Date.now();
            localLaserPts.current.push({ x: pos.x, y: pos.y, t: now });
            const mode = laserModeRef.current;
            if (mode === "dot") {
              localLaserPts.current = [{ x: pos.x, y: pos.y, t: now }];
            } else if (mode === "trail-seq") {
              if (localLaserPts.current.length > 40) localLaserPts.current.shift();
            } else {
              localLaserPts.current = localLaserPts.current.filter((p) => now - p.t < 1500);
            }
            if (now - lastLaserBcast.current > 33) {
              lastLaserBcast.current = now;
              broadcast("wb:laser", { x: pos.x, y: pos.y, color: laserColorRef.current });
            }
          });
          break;
        }
      }
    })();
  }, [tool, canWrite, isTeacher, broadcast]); // eslint-disable-line

  // Sync brush color/width refs
  useEffect(() => {
    penColorRef.current = penColor;
    const b = fabricRef.current?.freeDrawingBrush as any;
    if (b && tool === "pen") b.color = penColor;
  }, [penColor, tool]);

  useEffect(() => {
    penWidthRef.current = penWidth;
    const b = fabricRef.current?.freeDrawingBrush as any;
    if (b && tool === "pen") b.width = penWidth;
  }, [penWidth, tool]);

  useEffect(() => { lineStyleRef.current = lineStyle; }, [lineStyle]);
  useEffect(() => { laserColorRef.current = laserColor; }, [laserColor]);
  useEffect(() => { laserModeRef.current = laserMode; }, [laserMode]);

  // ── Realtime channel ──────────────────────────────────────────────────────

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel(`room:${sessionId}`, {
      config: { broadcast: { self: false } },
    });

    ch.on("broadcast", { event: "wb:op" }, ({ payload }: any) => {
      applyRemoteOp(payload as CanvasOp);
    });

    ch.on("broadcast", { event: "wb:laser" }, ({ payload }: any) => {
      const p = payload as LaserPayload;
      remoteLaserPts.current.push({ x: p.x, y: p.y, t: Date.now() });
      if (remoteLaserPts.current.length > 80) remoteLaserPts.current.shift();
    });

    ch.subscribe();
    channelRef.current = ch;
    return () => { ch.unsubscribe(); channelRef.current = null; };
  }, [sessionId, applyRemoteOp]);

  // ── Laser rAF render loop ─────────────────────────────────────────────────

  useEffect(() => {
    const el = laserElRef.current;
    if (!el) return;

    const render = () => {
      const ctx = el.getContext("2d");
      if (!ctx) return;
      el.width = window.innerWidth;
      el.height = window.innerHeight;
      ctx.clearRect(0, 0, el.width, el.height);

      const now = Date.now();

      // Local laser
      const localPts = localLaserPts.current;
      if (localPts.length > 0) {
        const mode = laserModeRef.current;
        const col = laserColorRef.current;
        if (mode === "dot") {
          const p = localPts[localPts.length - 1];
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.globalAlpha = 1;
        } else {
          for (let i = 0; i < localPts.length; i++) {
            const p = localPts[i];
            const opacity =
              mode === "trail-timed"
                ? Math.max(0, 1 - (now - p.t) / 1500)
                : (i + 1) / localPts.length;
            const r = i === localPts.length - 1 ? 8 : 4;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fillStyle = col;
            ctx.globalAlpha = opacity * 0.85;
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      // Remote laser (always timed fade)
      const remote = remoteLaserPts.current.filter((p) => now - p.t < 2000);
      remoteLaserPts.current = remote;
      for (let i = 0; i < remote.length; i++) {
        const p = remote[i];
        const opacity = Math.max(0, 1 - (now - p.t) / 2000);
        const r = i === remote.length - 1 ? 8 : 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = "#f97316";
        ctx.globalAlpha = opacity * 0.85;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      laserRafRef.current = requestAnimationFrame(render);
    };

    laserRafRef.current = requestAnimationFrame(render);
    return () => {
      if (laserRafRef.current) cancelAnimationFrame(laserRafRef.current);
    };
  }, []);

  // ── Image upload ──────────────────────────────────────────────────────────

  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleImageUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !fabricRef.current) return;

      // Resize to max 800px and convert to base64 so the data URL is
      // cross-client safe (objectURL is local-browser only).
      const bitmap = await createImageBitmap(file);
      const MAX = 800;
      const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
      const w = Math.round(bitmap.width * scale);
      const h = Math.round(bitmap.height * scale);
      const offscreen = document.createElement("canvas");
      offscreen.width = w;
      offscreen.height = h;
      offscreen.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
      const dataUrl = offscreen.toDataURL("image/jpeg", 0.75);

      const { FabricImage } = await import("fabric");
      const img = await FabricImage.fromURL(dataUrl);
      (img as any)._id = crypto.randomUUID();
      (img as any).scaleToWidth(Math.min(400, window.innerWidth * 0.5));
      fabricRef.current.add(img as any);
      fabricRef.current.renderAll();
      if (isTeacher || canWrite) {
        broadcast("wb:op", { op: "add", obj: (img as any).toObject(["_id"]) });
      }
      pushHistory();
      e.target.value = "";
    },
    [broadcast, isTeacher, canWrite, pushHistory]
  );

  const handleClear = () => {
    fabricRef.current?.clear();
    if (fabricRef.current) {
      (fabricRef.current as any).backgroundColor = "#ffffff";
      fabricRef.current.renderAll();
    }
    broadcast("wb:op", { op: "clear" });
    pushHistory();
  };

  const canEdit = isTeacher || canWrite;

  // ── Render ────────────────────────────────────────────────────────────────

  const tools: { id: DrawTool; icon: React.ReactNode; title: string }[] = [
    { id: "pen", icon: <PenSvg />, title: "ペン" },
    { id: "laser", icon: <LaserSvg />, title: "レーザーポインタ" },
    { id: "eraser-stroke", icon: <EraserSvg />, title: "消しゴム（ストローク）" },
    { id: "eraser-point", icon: <EraserSvg />, title: "消しゴム（点）" },
    { id: "select", icon: <SelectSvg />, title: "選択" },
    { id: "text", icon: <TextSvg />, title: "テキスト" },
    { id: "image", icon: <ImageSvg />, title: "画像" },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-white overflow-hidden touch-none">
      {/* Fabric canvas */}
      <canvas ref={canvasElRef} className="absolute inset-0" />

      {/* Laser overlay (pointer-events:none) */}
      <canvas
        ref={laserElRef}
        className="absolute inset-0 pointer-events-none"
        style={{ width: "100vw", height: "100vh" }}
      />

      {/* ── Top toolbar ── */}
      <div className="absolute top-0 left-0 right-0 bg-white/90 backdrop-blur border-b border-gray-200 flex items-center gap-1 px-2 py-1.5 overflow-x-auto z-10">
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 mr-1 shrink-0"
          title="ノートを閉じる"
        >
          ✕
        </button>

        <div className="w-px h-6 bg-gray-200 mx-1 shrink-0" />

        {/* Undo / Redo */}
        {canEdit && (
          <>
            <button
              type="button"
              title="元に戻す (Ctrl+Z)"
              disabled={!canUndo}
              onClick={() => undo()}
              className="p-2.5 rounded-xl text-gray-700 hover:bg-gray-100 disabled:opacity-30"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z" />
              </svg>
            </button>
            <button
              type="button"
              title="やり直す (Ctrl+Y)"
              disabled={!canRedo}
              onClick={() => redo()}
              className="p-2.5 rounded-xl text-gray-700 hover:bg-gray-100 disabled:opacity-30"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z" />
              </svg>
            </button>
            <div className="w-px h-6 bg-gray-200 mx-1 shrink-0" />
          </>
        )}

        {/* Tool buttons */}
        {tools.map((t) => (
          <ToolBtn
            key={t.id}
            active={tool === t.id}
            disabled={t.id !== "laser" && !canEdit}
            title={t.title}
            onClick={() => {
              if (t.id === "image") {
                fileInputRef.current?.click();
              } else {
                setTool(t.id);
              }
            }}
          >
            {t.icon}
          </ToolBtn>
        ))}

        <div className="w-px h-6 bg-gray-200 mx-1 shrink-0" />

        {/* Pen options (shown when pen selected) */}
        {tool === "pen" && (
          <>
            <input
              type="color"
              value={penColor}
              onChange={(e) => setPenColor(e.target.value)}
              className="w-8 h-8 rounded cursor-pointer border-0"
              title="色"
            />
            <input
              type="range"
              min={1}
              max={20}
              value={penWidth}
              onChange={(e) => setPenWidth(Number(e.target.value))}
              className="w-20"
              title="太さ"
            />
            {(["solid", "dashed", "dotted"] as LineStyle[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setLineStyle(s)}
                className={`px-2 py-1 text-xs rounded-lg border ${
                  lineStyle === s ? "bg-blue-600 text-white border-blue-600" : "border-gray-300"
                }`}
              >
                {s === "solid" ? "実線" : s === "dashed" ? "破線" : "点線"}
              </button>
            ))}
          </>
        )}

        {/* Laser options */}
        {tool === "laser" && (
          <>
            <input
              type="color"
              value={laserColor}
              onChange={(e) => setLaserColor(e.target.value)}
              className="w-8 h-8 rounded cursor-pointer border-0"
              title="レーザー色"
            />
            {(["dot", "trail-seq", "trail-timed"] as LaserMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setLaserMode(m)}
                className={`px-2 py-1 text-xs rounded-lg border whitespace-nowrap ${
                  laserMode === m ? "bg-blue-600 text-white border-blue-600" : "border-gray-300"
                }`}
              >
                {m === "dot" ? "点" : m === "trail-seq" ? "尾付き順次" : "尾付き時間"}
              </button>
            ))}
          </>
        )}

        {/* Text options */}
        {tool === "text" && (
          <input
            type="color"
            value={penColor}
            onChange={(e) => setPenColor(e.target.value)}
            className="w-8 h-8 rounded cursor-pointer border-0"
            title="テキスト色"
          />
        )}

        <div className="w-px h-6 bg-gray-200 mx-1 shrink-0" />

        {/* Clear */}
        {canEdit && (
          <button
            type="button"
            onClick={handleClear}
            className="p-2 rounded-xl text-red-500 hover:bg-red-50"
            title="全消去"
          >
            <TrashSvg />
          </button>
        )}

        {/* Teacher: student write permission */}
        {isTeacher && onToggleStudentWrite && (
          <button
            type="button"
            onClick={onToggleStudentWrite}
            className={`px-3 py-1 text-xs rounded-lg border ml-1 whitespace-nowrap ${
              studentCanWrite
                ? "bg-green-100 border-green-400 text-green-700"
                : "border-gray-300 text-gray-500"
            }`}
          >
            {studentCanWrite ? "生徒：書込可" : "生徒：閲覧のみ"}
          </button>
        )}

        {/* Teacher: session panel toggle */}
        {isTeacher && (
          <button
            type="button"
            onClick={() => setShowPanel((v) => !v)}
            className="ml-auto px-3 py-1 text-xs rounded-lg bg-gray-100 text-gray-600 shrink-0"
          >
            セッション {showPanel ? "▲" : "▼"}
          </button>
        )}
      </div>

      {/* ── Session panel (teacher, collapsible) ── */}
      {isTeacher && showPanel && (
        <div className="absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-gray-200 px-4 py-3 z-10">
          <div className="flex items-end justify-between mb-3">
            <div>
              <p className="text-xs text-gray-400">説明時間</p>
              <p className="text-2xl font-bold tabular-nums">
                {timerMin}:{timerSec}
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-3 py-1 rounded-full ${
                status === "in_room"
                  ? "bg-blue-100 text-blue-700"
                  : status === "explanation_started"
                  ? "bg-green-100 text-green-700"
                  : status === "paused"
                  ? "bg-yellow-100 text-yellow-700"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              {status === "in_room"
                ? "入室中"
                : status === "explanation_started"
                ? "説明中"
                : status === "paused"
                ? "一時停止中"
                : "終了"}
            </span>
          </div>
          <div className="flex gap-2">
            {status === "in_room" && actionStart && (
              <button
                type="button"
                onClick={() => startTransition(async () => { await actionStart(); })}
                disabled={isPending}
                className="flex-1 bg-green-600 text-white text-sm font-semibold py-2.5 rounded-xl disabled:opacity-50"
              >
                説明を開始する
              </button>
            )}
            {status === "explanation_started" && actionPause && (
              <button
                type="button"
                onClick={() => startTransition(async () => { await actionPause(); })}
                disabled={isPending}
                className="flex-1 bg-yellow-500 text-white text-sm font-semibold py-2.5 rounded-xl disabled:opacity-50"
              >
                一時停止
              </button>
            )}
            {status === "paused" && actionResume && (
              <button
                type="button"
                onClick={() => startTransition(async () => { await actionResume(); })}
                disabled={isPending}
                className="flex-1 bg-green-600 text-white text-sm font-semibold py-2.5 rounded-xl disabled:opacity-50"
              >
                再開する
              </button>
            )}
            {status !== "ended" && actionEnd && (
              <button
                type="button"
                onClick={() => startTransition(async () => { await actionEnd!(); })}
                disabled={isPending}
                className="flex-1 bg-red-600 text-white text-sm font-semibold py-2.5 rounded-xl disabled:opacity-50"
              >
                終了
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Draggable PiP ── */}
      {remoteTrack && (
        <div
          className="absolute w-32 h-44 rounded-xl overflow-hidden border-2 border-white shadow-lg bg-gray-800 cursor-grab active:cursor-grabbing z-20"
          style={{ left: pipPos.x, top: pipPos.y }}
          onPointerDown={onPipDown}
          onPointerMove={onPipMove}
          onPointerUp={onPipUp}
        >
          <VideoTrack
            trackRef={remoteTrack}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />
    </div>
  );
}
