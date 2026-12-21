import { describe, expect, it } from "vitest";
import { CHORD_RUSH, DEFENDER, ECHO_POOLS, ECHO_ROUNDS, FRET_FINDER, chordRushStars, defenderWave, echoPhrase, fretFinderPoints, fretFinderTargets, nextChord, seeded, starsFor } from "@/lib/game/games";
import { CHORDS } from "@/lib/music/chords";
import { DRUM_PATTERNS, JAM_KEYS, bassLine, progression, scalePositions, tapTempo } from "@/lib/audio/jam";
import { VENUES, crowdRating, duelScore, duelWinner, setlist } from "@/lib/game/stage";
import { RIFFS } from "@/content/riffs";
import { mergeProgress } from "@/lib/sync/merge";

const LEVELS = ["easy", "medium", "hard"] as const;

describe("Fret Finder", () => {
  it("targets stay on the level's strings and frets, natural notes only, no repeats in a row", () => {
    for (const l of LEVELS) {
      const t = fretFinderTargets(l, 42);
      expect(t).toHaveLength(10);
      for (const p of t) {
        expect(FRET_FINDER[l].strings).toContain(p.string);
        expect(p.fret).toBeLessThanOrEqual(FRET_FINDER[l].maxFret);
        expect([1, 3, 6, 8, 10]).not.toContain(p.midi % 12);
      }
      t.forEach((p, i) => i && expect(p.midi % 12).not.toBe(t[i - 1].midi % 12));
    }
  });
  it("faster answers score more", () => {
    expect(fretFinderPoints(1000, 10000)).toBeGreaterThan(fretFinderPoints(8000, 10000));
    expect(fretFinderPoints(20000, 10000)).toBe(100);
  });
});

describe("Echo Challenge", () => {
  it("phrases use the level's pool and the right length", () => {
    for (const l of LEVELS)
      for (const n of ECHO_ROUNDS) {
        const p = echoPhrase(l, n, n * 7);
        expect(p).toHaveLength(n);
        for (const x of p) expect(ECHO_POOLS[l].map((q) => q.midi)).toContain(x.midi);
      }
  });
});

describe("String Defender", () => {
  it("waves spawn in order within the level's range", () => {
    for (const l of LEVELS) {
      const w = defenderWave(l, 3);
      expect(w).toHaveLength(DEFENDER[l].total);
      w.forEach((v, i) => i && expect(v.spawnAt).toBeGreaterThan(w[i - 1].spawnAt));
      for (const v of w) expect(v.fret).toBeLessThanOrEqual(DEFENDER[l].maxFret);
    }
  });
});

describe("Chord Rush", () => {
  it("never repeats the same chord twice in a row and only uses known chords", () => {
    const rand = seeded(5);
    let prev = null as null | (typeof CHORD_RUSH.easy)[number];
    for (let i = 0; i < 50; i++) {
      const c = nextChord(CHORD_RUSH.hard, prev, rand);
      expect(c).not.toBe(prev);
      expect(CHORDS[c]).toBeDefined();
      prev = c;
    }
    expect(chordRushStars(3)).toBe(0);
    expect(chordRushStars(12)).toBe(3);
    expect(starsFor(0.95)).toBe(3);
  });
});

describe("Jam Room", () => {
  it("drum patterns have 16 steps with a kick on beat 1", () => {
    for (const p of Object.values(DRUM_PATTERNS)) {
      expect(p).toHaveLength(16);
      expect(p[0]).toContain("kick");
    }
  });
  it("progressions start on the home chord and bass stays low", () => {
    const em = progression("rock", JAM_KEYS[0]);
    expect(em[0].name).toBe("Em");
    expect(progression("pop", JAM_KEYS[2])[0].name).toBe("G");
    expect(progression("blues", JAM_KEYS[0])).toHaveLength(12);
    for (const k of JAM_KEYS) for (const c of progression("rock", k)) expect(c.bass).toBeLessThanOrEqual(52);
    expect(bassLine("blues", em[0]).map(([s]) => s)).toEqual([0, 4, 8, 12]);
  });
  it("E minor pentatonic contains the open strings it should", () => {
    const pos = scalePositions(JAM_KEYS[0]);
    const open = pos.filter((p) => p.fret === 0).map((p) => p.string).sort();
    expect(open).toEqual([1, 2, 3, 4, 5, 6]);
    expect(pos.filter((p) => p.root).length).toBeGreaterThan(3);
  });
  it("tap tempo averages the taps", () => {
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0])).toBeNull();
  });
});

describe("Dad vs Me and concerts", () => {
  it("scores the same rules for both players", () => {
    expect(duelScore({ accuracy: 1, timing: 1 })).toBe(1000);
    expect(duelWinner(800, 795)).toBe("draw");
    expect(duelWinner(900, 700)).toBe("player");
    expect(duelWinner(600, 700)).toBe("dad");
  });
  it("setlists respect the venue's difficulty and prefer songs already played", () => {
    const garage = VENUES.find((v) => v.id === "garage")!;
    const list = setlist(garage, RIFFS, { "neon-run": { stars: 3 } });
    expect(list.length).toBe(3);
    for (const r of list) expect(r.difficulty).toBeLessThanOrEqual(garage.maxDifficulty);
    if (RIFFS.find((r) => r.id === "neon-run")!.difficulty <= garage.maxDifficulty) expect(list.map((r) => r.id)).toContain("neon-run");
    expect(crowdRating(0.95).stars).toBe(3);
    expect(crowdRating(0.2).stars).toBe(0);
  });
  it("sync keeps the best of new progress fields", () => {
    const m = mergeProgress(
      { epoch: 1, songsWritten: 2, duels: { player: 3, dad: 1, draws: 0 }, concerts: { garage: { score: 100, plays: 1, completedAt: "2026-12-02" } }, weekly: { "2026-12-21": { arcade: 2, lessons: 0, done: false } } },
      { epoch: 1, songsWritten: 1, duels: { player: 1, dad: 2, draws: 1 }, concerts: { garage: { score: 300, plays: 2, completedAt: "2026-12-05" } }, weekly: { "2026-12-21": { arcade: 1, lessons: 2, done: true } } },
    );
    expect(m.songsWritten).toBe(2);
    expect(m.duels).toEqual({ player: 3, dad: 2, draws: 1 });
    expect(m.concerts!.garage).toEqual({ score: 300, plays: 2, completedAt: "2026-12-02" });
    expect(m.weekly!["2026-12-21"]).toEqual({ arcade: 2, lessons: 2, done: true });
  });
});
