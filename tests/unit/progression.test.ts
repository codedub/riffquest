import { describe, expect, it } from "vitest";
import {
  addDays,
  challengeMet,
  currentStreak,
  dailyChallenge,
  earnedAchievements,
  lastNDays,
  levelInfo,
  titleForLevel,
  xpForLevel,
  type RunRecord,
} from "@/lib/game/progression";
import { RIFFS } from "@/content/riffs";

const run = (o: Partial<RunRecord>): RunRecord => ({
  riffId: "robot-stomp", mode: "wait", stars: 1, accuracy: 0.7, bpm: 80, xp: 30, day: "2026-12-25", at: "", challengeTempo: false, ...o,
});

describe("levels", () => {
  it("starts at level 1 as a Bedroom Guitarist", () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, title: "Bedroom Guitarist", xpIntoLevel: 0 });
  });
  it("uses increasing XP steps", () => {
    expect(xpForLevel(2)).toBe(60);
    expect(xpForLevel(3)).toBe(140);
    expect(levelInfo(139).level).toBe(2);
    expect(levelInfo(140).level).toBe(3);
  });
  it("career titles match the brief", () => {
    expect(titleForLevel(5)).toBe("Garage Band Rookie");
    expect(titleForLevel(12)).toBe("Street Performer");
    expect(titleForLevel(50)).toBe("Guitar Legend");
  });
  it("caps at level 50", () => {
    expect(levelInfo(10_000_000).level).toBe(50);
  });
});

describe("streaks", () => {
  const today = "2026-12-28";
  it("counts consecutive days including today", () => {
    const p = { "2026-12-26": 120, "2026-12-27": 300, "2026-12-28": 90 };
    expect(currentStreak(p, today)).toBe(3);
  });
  it("keeps yesterday's streak alive until today is over", () => {
    expect(currentStreak({ "2026-12-26": 120, "2026-12-27": 300 }, today)).toBe(2);
  });
  it("needs a minute of practice to count", () => {
    expect(currentStreak({ "2026-12-28": 30 }, today)).toBe(0);
  });
  it("handles month boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("lists the last 7 days in order", () => {
    const days = lastNDays({ "2026-12-28": 60 }, 7, today);
    expect(days.length).toBe(7);
    expect(days[6]).toEqual({ day: today, seconds: 60 });
    expect(days[0].day).toBe("2026-12-22");
  });
});

describe("challenges", () => {
  it("daily challenge is stable for a day and valid", () => {
    const a = dailyChallenge(RIFFS, ["robot-stomp"], "2026-12-25");
    const b = dailyChallenge(RIFFS, ["robot-stomp"], "2026-12-25");
    expect(a).toEqual(b);
    expect(RIFFS.some((r) => r.id === a.riffId)).toBe(true);
  });
  it("brand-new players get a wait-mode challenge", () => {
    const c = dailyChallenge(RIFFS, [], "2026-12-25");
    expect(c.mode).toBe("wait");
    expect(c.riffId).toBe(RIFFS[0].id);
  });
  it("checks riff, mode and stars", () => {
    const c = { riffId: "robot-stomp", mode: "wait" as const, stars: 2 as const };
    expect(challengeMet(c, run({ stars: 2 }))).toBe(true);
    expect(challengeMet(c, run({ stars: 1 }))).toBe(false);
    expect(challengeMet(c, run({ stars: 3, mode: "playalong" }))).toBe(false);
  });
});

describe("achievements", () => {
  const base = { xp: 0, notesPlayed: 0, practice: {}, runs: [], bestStars: {}, tunedAll: false, dadChallengesDone: 0, gameRiffIds: ["coin-collector"], today: "2026-12-28" };
  it("nothing for a brand-new player", () => {
    expect(earnedAchievements(base)).toEqual([]);
  });
  it("first riff, first note, perfect and game music", () => {
    const got = earnedAchievements({ ...base, notesPlayed: 12, runs: [run({ riffId: "coin-collector", stars: 3, accuracy: 1 })] });
    expect(got).toEqual(expect.arrayContaining(["first-note", "first-riff", "perfect", "game-music"]));
  });
  it("streak and level achievements", () => {
    const practice = { "2026-12-26": 100, "2026-12-27": 100, "2026-12-28": 100 };
    const got = earnedAchievements({ ...base, practice, xp: xpForLevel(5) });
    expect(got).toEqual(expect.arrayContaining(["streak-3", "level-5"]));
    expect(got).not.toContain("streak-7");
  });
});

import { recommendNext } from "@/lib/game/recommend";

describe("recommendation", () => {
  const p = { genres: [] as string[], canAlready: [] as string[] };
  const best = (stars: number) => ({ stars, accuracy: 1, score: 0, bestBpm: 0, plays: 1, lastPlayed: "" });
  it("starts brand-new players on the open-string warm-up", () => {
    expect(recommendNext(RIFFS, {}, p).id).toBe("string-roll-call");
  });
  it("skips the warm-up for a player who can already play a one-string riff", () => {
    expect(recommendNext(RIFFS, {}, { ...p, canAlready: ["sna"] }).id).toBe("robot-stomp");
  });
  it("moves on once a riff has 2 stars", () => {
    expect(recommendNext(RIFFS, { "string-roll-call": best(2) }, p).id).toBe("robot-stomp");
  });
  it("lifts game music for players who like it", () => {
    expect(recommendNext(RIFFS, { "string-roll-call": best(3) }, { genres: ["Game music"], canAlready: [] }).id).toBe("coin-collector");
  });
});
