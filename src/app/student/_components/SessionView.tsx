"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ExplanationTimer } from "@/app/teacher/_components/ExplanationTimer";

type SessionState = {
  status: string;
  explanation_seconds: number;
  explanation_started_at: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  in_room: "入室中",
  explanation_started: "説明中",
  paused: "一時停止中",
  ended: "終了",
};

const STATUS_COLOR: Record<string, string> = {
  in_room: "bg-blue-100 text-blue-700",
  explanation_started: "bg-green-100 text-green-700",
  paused: "bg-yellow-100 text-yellow-700",
  ended: "bg-gray-100 text-gray-500",
};

export function SessionView({
  sessionId,
  initial,
}: {
  sessionId: string;
  initial: SessionState;
}) {
  const [session, setSession] = useState(initial);
  const router = useRouter();

  // ended 以外は2秒ごとにサーバーから最新状態を取得する
  useEffect(() => {
    if (session.status === "ended") return;
    const id = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(id);
  }, [session.status, router]);

  // サーバーから新しい initial が渡されたら状態を同期する
  useEffect(() => {
    setSession(initial);
  }, [initial]);

  return (
    <>
      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 mb-6 text-center">
        <span
          className={`inline-block text-sm font-semibold px-3 py-1 rounded-full mb-4 ${
            STATUS_COLOR[session.status] ?? "bg-gray-100 text-gray-500"
          }`}
        >
          {STATUS_LABEL[session.status] ?? session.status}
        </span>

        <p className="text-xs text-gray-400 mb-1">説明時間</p>
        <ExplanationTimer
          baseSeconds={session.explanation_seconds}
          startedAt={
            session.status === "explanation_started"
              ? session.explanation_started_at
              : null
          }
        />
      </div>

      <p className="text-xs text-gray-400 text-center">
        課金は講師が「説明開始」を押した時点から始まります
      </p>

      {session.status === "ended" && (
        <a
          href="/student"
          className="block w-full mt-6 bg-gray-800 text-white text-center font-semibold py-4 rounded-xl text-base"
        >
          ホームへ戻る
        </a>
      )}
    </>
  );
}
