"use client";

import { useState, useEffect } from "react";

export function ExplanationTimer({
  baseSeconds,
  startedAt,
}: {
  baseSeconds: number;
  startedAt: string | null;
}) {
  const [seconds, setSeconds] = useState(baseSeconds);

  useEffect(() => {
    if (!startedAt) return;
    const calc = () =>
      baseSeconds + Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
    setSeconds(calc());
    const id = setInterval(() => setSeconds(calc()), 1000);
    return () => clearInterval(id);
  }, [baseSeconds, startedAt]);

  const min = String(Math.floor(seconds / 60)).padStart(2, "0");
  const sec = String(seconds % 60).padStart(2, "0");

  return (
    <p className="text-4xl font-bold text-gray-800 mb-3">
      {min}:{sec}
    </p>
  );
}
