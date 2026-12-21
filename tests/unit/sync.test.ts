import { describe, expect, it, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/server/schema";
import { createPlayer, getPlayer, listPlayers, savePlayer, deletePlayer, StateSchema } from "@/server/players";
import { mergeStates, mergeProgress } from "@/lib/sync/merge";
import type { RunRecord } from "@/lib/game/progression";

const run = (at: string, riffId = "robot-stomp"): RunRecord => ({ riffId, mode: "wait", stars: 2, accuracy: 0.9, bpm: 80, xp: 30, day: at.slice(0, 10), at, challengeTempo: false });

describe("state merge (device + server)", () => {
  it("never loses progress from either side", () => {
    const local = { xp: 300, notesPlayed: 100, runs: [run("2026-12-21T10:00:00Z")], practice: { "2026-12-21": 600 }, achievements: { "first-riff": "2026-12-21T10:00:00Z" }, best: { "robot-stomp": { stars: 2, accuracy: 0.9, score: 900, bestBpm: 80, plays: 3, lastPlayed: "2026-12-21" } } };
    const remote = { xp: 250, notesPlayed: 140, runs: [run("2026-12-20T10:00:00Z", "neon-run")], practice: { "2026-12-20": 300, "2026-12-21": 120 }, achievements: { "first-riff": "2026-12-20T09:00:00Z", "first-note": "2026-12-20T09:00:00Z" }, best: { "robot-stomp": { stars: 3, accuracy: 0.8, score: 1000, bestBpm: 70, plays: 2, lastPlayed: "2026-12-20" } }, lessons: { "w1-l1": { stars: 3, completedAt: "2026-12-20" } } };
    const m = mergeProgress(local, remote);
    expect(m.xp).toBe(300);
    expect(m.notesPlayed).toBe(140);
    expect(m.runs!.map((r) => r.riffId)).toEqual(["robot-stomp", "neon-run"]);
    expect(m.practice).toEqual({ "2026-12-20": 300, "2026-12-21": 600 });
    expect(m.achievements).toEqual({ "first-riff": "2026-12-20T09:00:00Z", "first-note": "2026-12-20T09:00:00Z" });
    expect(m.best!["robot-stomp"]).toMatchObject({ stars: 3, accuracy: 0.9, score: 1000, bestBpm: 80, plays: 3 });
    expect(m.lessons!["w1-l1"].stars).toBe(3);
  });
  it("is idempotent: merging a state with itself changes nothing", () => {
    const p = { xp: 10, runs: [run("2026-12-21T10:00:00Z")], practice: { a: 1 } };
    expect(mergeProgress(p, p).runs!.length).toBe(1);
  });
  it("profile and settings come from the most recently edited copy", () => {
    const m = mergeStates(
      { profile: { nickname: "Eoin", avatar: "flame" }, updatedAt: "2026-12-21T12:00:00Z" },
      { profile: { nickname: "E", avatar: "bolt", dailyGoalMin: 15 }, updatedAt: "2026-12-21T11:00:00Z" },
    );
    expect(m.profile).toMatchObject({ nickname: "Eoin", avatar: "flame", dailyGoalMin: 15 });
  });
});

describe("player storage (embedded Postgres)", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let db: any;
  beforeAll(async () => {
    db = drizzle(new PGlite(), { schema });
    await migrate(db, { migrationsFolder: "drizzle" });
  }, 60_000);

  it("creates, lists and reads players", async () => {
    const a = await createPlayer(db, { name: "Eoin", avatar: "flame", state: { progress: { xp: 120 } } });
    await createPlayer(db, { name: "Brother", avatar: "bolt", state: {} });
    const list = await listPlayers(db);
    expect(list.map((p) => p.name).sort()).toEqual(["Brother", "Eoin"]);
    expect(list.find((p) => p.name === "Eoin")!.xp).toBe(120);
    expect((await getPlayer(db, a.id))!.version).toBe(1);
  });

  it("saves with optimistic concurrency and reports conflicts", async () => {
    const p = await createPlayer(db, { name: "Sync", avatar: "bolt", state: { progress: { xp: 1 } } });
    const first = await savePlayer(db, p.id, 1, { name: "Sync", avatar: "bolt", state: { progress: { xp: 50 } } });
    expect(first).toEqual({ ok: true, version: 2 });
    const stale = await savePlayer(db, p.id, 1, { name: "Sync", avatar: "bolt", state: { progress: { xp: 20 } } });
    expect(stale.ok).toBe(false);
    if (!stale.ok && stale.reason === "conflict") {
      expect(stale.version).toBe(2);
      expect(stale.state.progress!.xp).toBe(50);
    }
  });

  it("returns not-found for a missing player and deletes", async () => {
    expect(await savePlayer(db, "00000000-0000-0000-0000-000000000000", 1, { name: "x", avatar: "bolt", state: {} })).toEqual({ ok: false, reason: "not-found" });
    const p = await createPlayer(db, { name: "Temp", avatar: "bolt", state: {} });
    expect(await deletePlayer(db, p.id)).toBe(true);
    expect(await getPlayer(db, p.id)).toBeNull();
  });

  it("rejects unknown top-level keys and oversized state", () => {
    expect(StateSchema.safeParse({ hack: 1 }).success).toBe(false);
    expect(StateSchema.safeParse({ progress: { blob: "x".repeat(600_000) } }).success).toBe(false);
    expect(StateSchema.safeParse({ progress: { xp: 1 } }).success).toBe(true);
  });
});

describe("arcade bests merge", () => {
  it("keeps the best of each field from both devices", () => {
    const m = mergeProgress({ arcade: { "riff-runner:easy": { score: 900, accuracy: 0.8, bestCombo: 10, plays: 3 } } }, { arcade: { "riff-runner:easy": { score: 700, accuracy: 0.95, bestCombo: 30, plays: 5 }, "riff-runner:hard": { score: 100, accuracy: 0.4, bestCombo: 2, plays: 1 } } });
    expect(m.arcade!["riff-runner:easy"]).toEqual({ score: 900, accuracy: 0.95, bestCombo: 30, plays: 5 });
    expect(m.arcade!["riff-runner:hard"].score).toBe(100);
  });
});

describe("reset (epoch)", () => {
  it("a reset beats older progress from any device, in either order", () => {
    const old = { epoch: 0, xp: 5000, achievements: { "first-riff": "2026-12-20" }, lessons: { "w1-meet-your-guitar": { stars: 3, completedAt: "x" } } };
    const fresh = { epoch: 1766300000000, xp: 0, achievements: {}, lessons: {} };
    expect(mergeProgress(old, fresh)).toEqual(fresh);
    expect(mergeProgress(fresh, old)).toEqual(fresh);
  });
  it("progress after the reset merges normally", () => {
    const a = { epoch: 7, xp: 40, runs: [] };
    const b = { epoch: 7, xp: 60, runs: [] };
    expect(mergeProgress(a, b).xp).toBe(60);
  });
});
