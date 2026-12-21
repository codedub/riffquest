import { afterEach, describe, expect, it } from "vitest";
import { CoachStatsSchema, coachConfigured, coachTip } from "@/server/coach";

const stats = { level: 3, streakDays: 2, minutesThisWeek: 40, lessonsDone: 5, needsWork: [], strongest: [], accuracyTrend: "up" as const };

describe("optional AI coach", () => {
  afterEach(() => {
    delete process.env.COACH_ENABLED;
    delete process.env.ANTHROPIC_API_KEY;
  });
  it("is off by default and never calls out", async () => {
    expect(coachConfigured()).toBe(false);
    const r = await coachTip(stats);
    expect(r.ok).toBe(false);
  });
  it("needs both the switch and a key", () => {
    process.env.COACH_ENABLED = "true";
    expect(coachConfigured()).toBe(false);
    process.env.ANTHROPIC_API_KEY = "test";
    expect(coachConfigured()).toBe(true);
  });
  it("accepts only aggregated numbers: no names or free text", () => {
    expect(CoachStatsSchema.safeParse(stats).success).toBe(true);
    expect(CoachStatsSchema.safeParse({ ...stats, nickname: "Eoin" }).success).toBe(false);
    expect(CoachStatsSchema.safeParse({ ...stats, message: "hi" }).success).toBe(false);
  });
});
