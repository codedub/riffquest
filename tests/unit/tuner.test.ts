import { describe, expect, it } from "vitest";
import { median, nearestString, readingForString, tuningGuidance } from "@/lib/music/tuner";
import { TUNINGS } from "@/lib/music/guitar";

describe("tuner", () => {
  it("auto-detects each standard string from its reference frequency", () => {
    const refs: [number, number][] = [[82.41, 6], [110, 5], [146.83, 4], [196, 3], [246.94, 2], [329.63, 1]];
    for (const [hz, s] of refs) {
      const r = nearestString(hz, TUNINGS.standard);
      expect(r.string).toBe(s);
      expect(Math.abs(r.cents)).toBeLessThan(1);
    }
  });
  it("a flat low E is still recognised as string 6", () => {
    const r = nearestString(79, TUNINGS.standard);
    expect(r.string).toBe(6);
    expect(r.cents).toBeLessThan(-50);
  });
  it("drop D targets D2 on string 6", () => {
    const r = nearestString(73.42, TUNINGS.dropD);
    expect(r.string).toBe(6);
    expect(Math.abs(r.cents)).toBeLessThan(1);
  });
  it("manual string selection measures against the chosen string", () => {
    expect(readingForString(110, TUNINGS.standard, 6).cents).toBeCloseTo(500, 0);
  });
  it("gives tighten/loosen guidance with a safety warning when far out", () => {
    expect(tuningGuidance(2).status).toBe("in-tune");
    expect(tuningGuidance(-10).detail).toMatch(/Tighten/);
    expect(tuningGuidance(30).detail).toMatch(/Loosen/);
    expect(tuningGuidance(-250).detail).toMatch(/grown-up/);
    expect(tuningGuidance(150).detail).toMatch(/snap/);
  });
  it("median", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});
