"use client";

import { useEffect, useState } from "react";
import { formatElapsedSeconds } from "@/lib/utils";
import { calculateSessionCost } from "@/lib/billing";

export function LiveTimer({
  startTime,
  hourlyRate,
  frozenMinutes,
  showCost = false,
}: {
  startTime: string | Date | null;
  hourlyRate?: number;
  frozenMinutes?: number;
  showCost?: boolean;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!startTime || frozenMinutes !== undefined) return;
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [startTime, frozenMinutes]);

  if (!startTime) {
    return (
      <span dir="ltr" className="font-mono tabular-nums inline-block">
        00:00:00
      </span>
    );
  }

  const startMs = new Date(startTime).getTime();
  const elapsedSeconds =
    frozenMinutes !== undefined
      ? frozenMinutes * 60
      : Math.max(0, Math.floor((nowMs - startMs) / 1000));

  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const liveCost =
    hourlyRate !== undefined
      ? calculateSessionCost(hourlyRate, elapsedMinutes)
      : null;

  return (
    <span className="inline-flex items-baseline gap-2">
      <span dir="ltr" className="font-mono tabular-nums">
        {formatElapsedSeconds(elapsedSeconds)}
      </span>
      {showCost && liveCost !== null && (
        <span className="text-xs text-muted-foreground font-mono tabular-nums">
          ({liveCost.toFixed(2)} ج.م)
        </span>
      )}
    </span>
  );
}
