import { describe, expect, it } from "vitest";
import { RIFFS } from "@/content/riffs";
import { WORLDS } from "@/content/lessons";
import { dailyPlan, dueReviews, insights, reviewInterval, weekKey, weeklyChallenge, weeklyProgress } from "@/lib/game/plan";
import type { RunRecord } from "@/lib/game/progression";

const run = (riffId: string, day: string, stars: number, accuracy: number): RunRecord => ({ riffId, mode: "wait", stars, accuracy, bpm: 70, xp: 10, day, at: `${day}T10:00:00`, challengeTempo: false });

describe("weeks and weekly challenges", () => {
  it("weeks start on Monday", () => {
    expect(weekKey("2026-12-21")).toBe("2026-12-21"); // Monday
    expect(weekKey("2026-12-27")).toBe("2026-12-21"); // Sunday
    expect(weekKey("2026-12-28")).toBe("2026-12-28");
  });
  it("the weekly challenge is stable within a week", () => {
    expect(weeklyChallenge("2026-12-21")).toEqual(weeklyChallenge("2026-12-21"));
  });
  it("counts progress from saved data", () => {
    const week = "2026-12-21";
    const p = { practice: { "2026-12-21": 900, "2026-12-22": 60, "2026-12-23": 1800, "2026-12-14": 3000 }, runs: [run("robot-stomp", "2026-12-22", 2, 0.8), run("neon-run", "2026-12-23", 3, 0.95), run("neon-run", "2026-12-15", 3, 1)], weekly: { [week]: { arcade: 3, lessons: 1, done: false } } };
    expect(weeklyProgress({ id: "days", title: "", goal: 4, unit: "" }, p, week)).toBe(2);
    expect(weeklyProgress({ id: "minutes", title: "", goal: 60, unit: "" }, p, week)).toBe(46);
    expect(weeklyProgress({ id: "arcade", title: "", goal: 5, unit: "" }, p, week)).toBe(3);
    expect(weeklyProgress({ id: "stars", title: "", goal: 4, unit: "" }, p, week)).toBe(2);
  });
});

describe("spaced review", () => {
  it("weaker riffs come back sooner", () => {
    expect(reviewInterval(1, 1)).toBeLessThan(reviewInterval(2, 1));
    expect(reviewInterval(2, 1)).toBeLessThan(reviewInterval(3, 1));
    expect(reviewInterval(3, 20)).toBeLessThanOrEqual(30);
  });
  it("lists due riffs, weakest first, and skips custom riffs", () => {
    const due = dueReviews(
      {
        "robot-stomp": { stars: 3, plays: 1, lastPlayed: "2026-12-01T10:00:00" },
        "neon-run": { stars: 1, plays: 1, lastPlayed: "2026-12-19T10:00:00" },
        "coin-collector": { stars: 3, plays: 1, lastPlayed: "2026-12-20T10:00:00" },
        "custom-abc": { stars: 1, plays: 1, lastPlayed: "2026-12-01T10:00:00" },
      },
      "2026-12-21",
    );
    expect(due.map((d) => d.riffId)).toEqual(["neon-run", "robot-stomp"]);
  });
});

describe("daily plan", () => {
  const base = { worlds: WORLDS, riffs: RIFFS, lessons: {}, best: {}, runs: [], arcade: {}, practiceToday: 0, goalMinutes: 10, today: "2026-12-21" };
  it("starts a new player with a warm-up, the first lesson and a game", () => {
    const plan = dailyPlan(base);
    expect(plan.map((p) => p.kind)).toEqual(["warmup", "new", "fun"]);
    expect(plan[1].href).toBe(`/learn/${WORLDS[0].lessons[0].id}`);
    expect(plan.every((p) => !p.done)).toBe(true);
  });
  it("adds a due review and ticks what was played today", () => {
    const plan = dailyPlan({
      ...base,
      best: { "neon-run": { stars: 1, plays: 2, lastPlayed: "2026-12-18T10:00:00" } },
      runs: [run("string-roll-call", "2026-12-21", 3, 1)],
    });
    expect(plan.find((p) => p.kind === "review")?.href).toBe("/play/neon-run");
    expect(plan.find((p) => p.kind === "warmup")?.done).toBe(true);
  });
  it("only suggests games whose lessons are done", () => {
    for (let d = 1; d <= 28; d++) {
      const plan = dailyPlan({ ...base, today: `2027-02-${String(d).padStart(2, "0")}` });
      expect(["/arcade/rhythm-hero", "/arcade/chord-rush"]).not.toContain(plan.at(-1)!.href);
    }
  });
});

describe("insights", () => {
  it("finds techniques that need work and the accuracy trend", () => {
    const runs = [
      run("neon-run", "2026-12-20", 1, 0.5),
      run("neon-run", "2026-12-19", 1, 0.6),
      run("string-roll-call", "2026-12-20", 3, 1),
      run("string-roll-call", "2026-12-12", 3, 0.9),
    ];
    const ins = insights(runs, RIFFS, "2026-12-21");
    expect(ins.accuracyThisWeek).toBeCloseTo(0.7, 5);
    expect(ins.accuracyLastWeek).toBeCloseTo(0.9, 5);
    expect(ins.needsWork.length).toBeGreaterThan(0);
    expect(ins.favourite?.plays).toBe(2);
  });
});
