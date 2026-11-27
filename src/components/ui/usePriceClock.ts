"use client";

import { useEffect, useState } from "react";
import { hasPriceRisen, minimumPriceAt, monthlyPriceAt, timeLeftToRise } from "@/config/pricing";

/**
 * Current price and the time left before it rises. nowMs is null until the
 * page mounts (static export: the time must come from the browser), and the
 * pre-rise price shows until then.
 */
export function usePriceClock(tickMs = 1000) {
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), tickMs);
    return () => window.clearInterval(id);
  }, [tickMs]);

  return {
    nowMs,
    monthlyNgn: monthlyPriceAt(nowMs),
    minimumNgn: minimumPriceAt(nowMs),
    risen: nowMs !== null && hasPriceRisen(nowMs),
    left: nowMs === null ? null : timeLeftToRise(nowMs),
  };
}
