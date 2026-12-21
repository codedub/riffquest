import { median } from "../music/tuner";

export interface LatencyResult {
  offsetMs: number;
  matched: number;
  spreadMs: number;
  ok: boolean;
}

/**
 * Match each detected note to the nearest click and take the median offset.
 * The result covers speaker delay, microphone delay, detection delay and the
 * player's own habit of rushing or dragging, which is exactly what Play Along
 * needs to subtract.
 */
export function computeLatency(clickTimes: number[], noteTimes: number[], windowMs = 320, minMatches = 5): LatencyResult {
  const offsets: number[] = [];
  const used = new Set<number>();
  for (const n of noteTimes) {
    let best = -1;
    let bestD = Infinity;
    clickTimes.forEach((c, i) => {
      const d = n - c;
      if (!used.has(i) && Math.abs(d) <= windowMs && Math.abs(d) < Math.abs(bestD)) {
        best = i;
        bestD = d;
      }
    });
    if (best >= 0) {
      used.add(best);
      offsets.push(bestD);
    }
  }
  const offsetMs = Math.round(median(offsets));
  const spreadMs = offsets.length ? Math.round(median(offsets.map((o) => Math.abs(o - offsetMs)))) : 0;
  return { offsetMs, matched: offsets.length, spreadMs, ok: offsets.length >= minMatches && spreadMs <= 80 };
}
