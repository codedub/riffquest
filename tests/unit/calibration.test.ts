import { describe, expect, it } from "vitest";
import { computeLatency } from "@/lib/audio/calibration";

const clicks = Array.from({ length: 8 }, (_, i) => 1000 + i * 667);

describe("latency calibration", () => {
  it("finds a consistent delay", () => {
    const notes = clicks.map((c, i) => c + 120 + (i % 2 ? 8 : -6));
    const r = computeLatency(clicks, notes);
    expect(r.ok).toBe(true);
    expect(r.matched).toBe(8);
    expect(Math.abs(r.offsetMs - 120)).toBeLessThanOrEqual(8);
  });
  it("ignores stray notes far from any click", () => {
    const notes = [...clicks.map((c) => c + 90), 1300, 5000];
    const r = computeLatency(clicks, notes);
    expect(r.matched).toBe(8);
    expect(r.offsetMs).toBe(90);
  });
  it("is not ok with too few matches", () => {
    expect(computeLatency(clicks, [clicks[0] + 100, clicks[1] + 100]).ok).toBe(false);
  });
  it("is not ok when the player is all over the place", () => {
    const notes = clicks.map((c, i) => c + (i % 2 ? 250 : -200));
    expect(computeLatency(clicks, notes).ok).toBe(false);
  });
});
