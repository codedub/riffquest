/**
 * Shared rules for the Arcade games (Fret Finder, Echo Challenge, String
 * Defender, Chord Rush, Rhythm Hero): levels, round generation and scoring.
 * Pure functions, so they are unit tested without a browser.
 */
import { TUNINGS, fretToMidi, type StringNumber } from "../music/guitar";
import type { ChordId } from "../music/chords";
import type { Difficulty } from "./arcade";

export function seeded(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function starsFor(accuracy: number): 0 | 1 | 2 | 3 {
  return accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : accuracy >= 0.4 ? 1 : 0;
}

export function gameXp(stars: number, effort: number): number {
  return Math.min(60, 8 + stars * 8 + Math.floor(effort / 4));
}

export interface Pos {
  string: StringNumber;
  fret: number;
  midi: number;
}

const pos = (string: StringNumber, fret: number): Pos => ({ string, fret, midi: fretToMidi(TUNINGS.standard, string, fret) });

/* Fret Finder ------------------------------------------------------- */

export const FRET_FINDER = {
  easy: { strings: [6] as StringNumber[], maxFret: 5, anywhere: false, timeMs: 12000 },
  medium: { strings: [6, 5] as StringNumber[], maxFret: 7, anywhere: false, timeMs: 10000 },
  hard: { strings: [6, 5, 4, 3, 2, 1] as StringNumber[], maxFret: 7, anywhere: true, timeMs: 9000 },
} satisfies Record<Difficulty, unknown>;

/** Ten natural-note targets (no sharps: easier to name), never the same twice in a row. */
export function fretFinderTargets(level: Difficulty, seed: number, count = 10): Pos[] {
  const def = FRET_FINDER[level];
  const rand = seeded(seed);
  const pool: Pos[] = [];
  for (const s of def.strings) for (let f = 0; f <= def.maxFret; f++) {
    const p = pos(s, f);
    if (![1, 3, 6, 8, 10].includes(p.midi % 12)) pool.push(p);
  }
  const out: Pos[] = [];
  while (out.length < count) {
    const p = pool[Math.floor(rand() * pool.length)];
    if (out.length && out[out.length - 1].midi % 12 === p.midi % 12) continue;
    out.push(p);
  }
  return out;
}

/** Points for a found note: faster is better. */
export function fretFinderPoints(elapsedMs: number, limitMs: number): number {
  return 100 + Math.round(100 * Math.max(0, 1 - elapsedMs / limitMs));
}

/* Echo Challenge ---------------------------------------------------- */

export const ECHO_POOLS: Record<Difficulty, Pos[]> = {
  easy: ([6, 5, 4, 3, 2, 1] as StringNumber[]).map((s) => pos(s, 0)),
  medium: [pos(6, 0), pos(6, 1), pos(6, 3), pos(5, 0), pos(5, 2), pos(5, 3)],
  hard: [pos(6, 0), pos(6, 3), pos(5, 0), pos(5, 2), pos(4, 0), pos(4, 2), pos(3, 0), pos(3, 2)],
};

export const ECHO_ROUNDS = [2, 3, 3, 4, 4, 5, 6, 8];

export function echoPhrase(level: Difficulty, length: number, seed: number): Pos[] {
  const pool = ECHO_POOLS[level];
  const rand = seeded(seed);
  const out: Pos[] = [];
  let i = Math.floor(rand() * pool.length);
  for (let n = 0; n < length; n++) {
    // mostly small steps so phrases sound like tunes
    const step = Math.round((rand() - 0.5) * (level === "easy" ? 4 : 3));
    i = Math.max(0, Math.min(pool.length - 1, i + (step === 0 && n > 0 && rand() < 0.5 ? 1 : step)));
    out.push(pool[i]);
  }
  return out;
}

/* String Defender --------------------------------------------------- */

export const DEFENDER = {
  easy: { strings: [6, 5, 4, 3, 2, 1] as StringNumber[], maxFret: 0, travelMs: 9000, spawnMs: 3400, total: 16 },
  medium: { strings: [6, 5, 4] as StringNumber[], maxFret: 3, travelMs: 8000, spawnMs: 2900, total: 18 },
  hard: { strings: [6, 5, 4, 3, 2, 1] as StringNumber[], maxFret: 5, travelMs: 6500, spawnMs: 2300, total: 20 },
} satisfies Record<Difficulty, unknown>;

export interface Invader extends Pos {
  id: number;
  spawnAt: number;
}

export function defenderWave(level: Difficulty, seed: number): Invader[] {
  const def = DEFENDER[level];
  const rand = seeded(seed);
  return Array.from({ length: def.total }, (_, id) => {
    const s = def.strings[Math.floor(rand() * def.strings.length)];
    const f = Math.floor(rand() * (def.maxFret + 1));
    // waves speed up a little towards the end
    const spawnAt = 1500 + id * def.spawnMs * (1 - (0.25 * id) / def.total);
    return { id, spawnAt, ...pos(s, f) };
  });
}

/* Chord Rush -------------------------------------------------------- */

export const CHORD_RUSH: Record<Difficulty, ChordId[]> = {
  easy: ["Em", "Am", "E", "A"],
  medium: ["Em", "Am", "E", "A", "D", "G", "C"],
  hard: ["Em", "Am", "E", "A", "D", "G", "C", "Dm", "Fmini"],
};

export const CHORD_RUSH_SECONDS = 60;

export function nextChord(pool: ChordId[], prev: ChordId | null, rand: () => number): ChordId {
  const options = pool.filter((c) => c !== prev);
  return options[Math.floor(rand() * options.length)];
}

export function chordRushStars(chords: number): 0 | 1 | 2 | 3 {
  return chords >= 12 ? 3 : chords >= 8 ? 2 : chords >= 4 ? 1 : 0;
}

/* Rhythm Hero ------------------------------------------------------- */

export const RHYTHM_HERO_BPM: Record<Difficulty, number> = { easy: 70, medium: 84, hard: 96 };
