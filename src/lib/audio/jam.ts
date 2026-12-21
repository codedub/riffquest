/**
 * Jam Room backing band: drum patterns, chord progressions in a few keys, bass
 * lines and the scale to improvise with. Pure data and functions; the Jam Room
 * component schedules them on the audio clock.
 */
import { TUNINGS, fretToMidi, type StringNumber } from "../music/guitar";

export type JamStyle = "rock" | "pop" | "blues" | "acoustic";
export type Drum = "kick" | "snare" | "hat";

/** 16 sixteenth-note steps per bar; each step lists the drums that play. */
export const DRUM_PATTERNS: Record<JamStyle, Drum[][]> = {
  rock: steps({ kick: [0, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] }),
  pop: steps({ kick: [0, 6, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] }),
  // shuffle: hats on the triplet-ish swung eighths (approximated on 16ths)
  blues: steps({ kick: [0, 8], snare: [4, 12], hat: [0, 3, 4, 7, 8, 11, 12, 15] }),
  acoustic: steps({ kick: [0, 8], snare: [], hat: [0, 4, 8, 12] }),
};

function steps(p: Record<Drum, number[]>): Drum[][] {
  return Array.from({ length: 16 }, (_, i) => (Object.keys(p) as Drum[]).filter((d) => p[d].includes(i)));
}

export interface JamKey {
  id: string;
  name: string;
  /** MIDI of the tonic in the bass register. */
  root: number;
  minor: boolean;
}

export const JAM_KEYS: JamKey[] = [
  { id: "e-minor", name: "E minor", root: 40, minor: true },
  { id: "a-minor", name: "A minor", root: 45, minor: true },
  { id: "g-major", name: "G major", root: 43, minor: false },
  { id: "c-major", name: "C major", root: 48, minor: false },
];

/** Scale degree (semitones above the tonic) and quality for each bar. */
const PROGRESSIONS: Record<JamStyle, { minor: [number, "maj" | "min" | "7"][]; major: [number, "maj" | "min" | "7"][] }> = {
  rock: { minor: [[0, "min"], [8, "maj"], [3, "maj"], [10, "maj"]], major: [[0, "maj"], [5, "maj"], [7, "maj"], [5, "maj"]] },
  pop: { minor: [[0, "min"], [3, "maj"], [10, "maj"], [8, "maj"]], major: [[0, "maj"], [7, "maj"], [9, "min"], [5, "maj"]] },
  blues: {
    minor: [[0, "7"], [0, "7"], [0, "7"], [0, "7"], [5, "7"], [5, "7"], [0, "7"], [0, "7"], [7, "7"], [5, "7"], [0, "7"], [7, "7"]],
    major: [[0, "7"], [0, "7"], [0, "7"], [0, "7"], [5, "7"], [5, "7"], [0, "7"], [0, "7"], [7, "7"], [5, "7"], [0, "7"], [7, "7"]],
  },
  acoustic: { minor: [[0, "min"], [10, "maj"], [8, "maj"], [10, "maj"]], major: [[0, "maj"], [9, "min"], [5, "maj"], [7, "maj"]] },
};

const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

export interface JamChord {
  name: string;
  bass: number;
  /** Chord tones in a mid register for the strummed pad. */
  voicing: number[];
}

export function progression(style: JamStyle, key: JamKey): JamChord[] {
  const p = key.minor ? PROGRESSIONS[style].minor : PROGRESSIONS[style].major;
  return p.map(([deg, q]) => {
    const bass = key.root + deg - (key.root + deg > 50 ? 12 : 0);
    const third = q === "min" ? 3 : 4;
    const tones = q === "7" ? [0, 4, 7, 10] : [0, third, 7];
    const base = bass + 12;
    return { name: NAMES[bass % 12] + (q === "min" ? "m" : q === "7" ? "7" : ""), bass, voicing: [...tones.map((t) => base + t), base + 12] };
  });
}

/** Bass notes within one bar: (step, midi) pairs. */
export function bassLine(style: JamStyle, chord: JamChord): [number, number][] {
  const r = chord.bass;
  switch (style) {
    case "rock":
      return [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, r]);
    case "pop":
      return [[0, r], [6, r], [8, r + 7], [12, r]];
    case "blues":
      return [[0, r], [4, r + 4], [8, r + 7], [12, r + 9]];
    case "acoustic":
      return [[0, r], [8, r + 7]];
  }
}

/** Chord pad hits within one bar (steps). */
export function chordHits(style: JamStyle): number[] {
  return style === "rock" ? [0, 8] : style === "pop" ? [0, 6, 12] : style === "blues" ? [0, 8] : [0, 4, 8, 10, 12];
}

/** Pentatonic (minor or major) positions for improvising, frets 0–12. */
export function scalePositions(key: JamKey, blues = false): { string: StringNumber; fret: number; root: boolean }[] {
  const tonicPc = key.root % 12;
  const intervals = key.minor ? (blues ? [0, 3, 5, 6, 7, 10] : [0, 3, 5, 7, 10]) : blues ? [0, 2, 3, 4, 7, 9] : [0, 2, 4, 7, 9];
  const out: { string: StringNumber; fret: number; root: boolean }[] = [];
  for (const s of [6, 5, 4, 3, 2, 1] as StringNumber[])
    for (let f = 0; f <= 12; f++) {
      const pc = (((fretToMidi(TUNINGS.standard, s, f) - tonicPc) % 12) + 12) % 12;
      if (intervals.includes(pc)) out.push({ string: s, fret: f, root: pc === 0 });
    }
  return out;
}

/** Tap tempo: average of the last few intervals, clamped to a sensible range. */
export function tapTempo(taps: number[]): number | null {
  const recent = taps.slice(-5);
  if (recent.length < 2) return null;
  const gaps = recent.slice(1).map((t, i) => t - recent[i]).filter((g) => g > 200 && g < 2000);
  if (!gaps.length) return null;
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  return Math.max(50, Math.min(180, Math.round(60000 / avg)));
}
