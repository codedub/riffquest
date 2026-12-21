/**
 * Riff Runner: round generator and difficulty levels.
 * Rounds are built like riffs: a two-bar phrase, repeated with a variation,
 * so they feel musical rather than random. Seeded, so a round can be replayed.
 */
import { TUNINGS, fretToMidi, type StringNumber } from "../music/guitar";
import type { TimedNote } from "../lesson/timeline";

export type Difficulty = "easy" | "medium" | "hard";

export interface DifficultyDef {
  id: Difficulty;
  name: string;
  description: string;
  strings: StringNumber[];
  maxFret: number;
  /** Probability that a beat is split into two eighth notes. */
  eighths: number;
  bpm: { default: number; min: number; max: number };
  phrases: number;
}

export const DIFFICULTIES: DifficultyDef[] = [
  { id: "easy", name: "Open strings", description: "Open strings only, one note per beat.", strings: [6, 5, 4, 3, 2, 1], maxFret: 0, eighths: 0, bpm: { default: 60, min: 40, max: 110 }, phrases: 3 },
  { id: "medium", name: "First frets", description: "Low E and A strings, frets 0 to 3, a few quick notes.", strings: [6, 5], maxFret: 3, eighths: 0.25, bpm: { default: 72, min: 45, max: 130 }, phrases: 4 },
  { id: "hard", name: "Riff master", description: "Three strings, frets 0 to 5, lots of quick notes.", strings: [6, 5, 4], maxFret: 5, eighths: 0.6, bpm: { default: 84, min: 50, max: 160 }, phrases: 4 },
];

export function difficulty(id: Difficulty): DifficultyDef {
  return DIFFICULTIES.find((d) => d.id === id)!;
}

export function arcadeKey(game: string, d: Difficulty): string {
  return `${game}:${d}`;
}

function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Step {
  string: StringNumber;
  fret: number;
  beats: number;
}

function phrase(def: DifficultyDef, rand: () => number): Step[] {
  const steps: Step[] = [];
  let si = Math.floor(rand() * def.strings.length);
  let fret = 0;
  for (let beat = 0; beat < 8; beat++) {
    const split = beat !== 7 && rand() < def.eighths;
    const count = split ? 2 : 1;
    for (let k = 0; k < count; k++) {
      // Small moves: stay near the last string and fret, like a real riff
      if (rand() < 0.45) si = Math.max(0, Math.min(def.strings.length - 1, si + (rand() < 0.5 ? -1 : 1) * (rand() < 0.8 ? 1 : 2)));
      if (def.maxFret > 0) fret = rand() < 0.35 ? 0 : Math.max(0, Math.min(def.maxFret, fret + Math.floor(rand() * 5) - 2));
      steps.push({ string: def.strings[si], fret, beats: split ? 0.5 : beat === 7 ? 1 : 1 });
    }
  }
  return steps;
}

/** Variation: same rhythm, the second bar changes. */
function vary(p: Step[], def: DifficultyDef, rand: () => number): Step[] {
  let beat = 0;
  return p.map((s) => {
    const out = { ...s };
    if (beat >= 4 && rand() < 0.6) {
      out.string = def.strings[Math.floor(rand() * def.strings.length)];
      out.fret = def.maxFret > 0 ? Math.floor(rand() * (def.maxFret + 1)) : 0;
    }
    beat += s.beats;
    return out;
  });
}

/** A round: A, A, B, A (and so on), each phrase two bars of 4/4. */
export function generateRound(id: Difficulty, seed: number): TimedNote[] {
  const def = difficulty(id);
  const rand = rng(seed);
  const a = phrase(def, rand);
  const b = vary(a, def, rand);
  const order = Array.from({ length: def.phrases }, (_, i) => (i % 4 === 2 ? b : a));
  const notes: TimedNote[] = [];
  let beat = 0;
  for (const p of order) {
    for (const s of p) {
      notes.push({ index: notes.length, string: s.string, fret: s.fret, midi: fretToMidi(TUNINGS.standard, s.string, s.fret), beat, beats: s.beats, sectionId: "round", pass: 0 });
      beat += s.beats;
    }
  }
  return notes;
}

export function roundBeats(notes: TimedNote[]): number {
  const last = notes[notes.length - 1];
  return last ? last.beat + last.beats : 0;
}
