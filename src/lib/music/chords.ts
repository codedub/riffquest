/**
 * Beginner chord shapes (standard tuning). Frets listed string 6 → 1, null = muted.
 * Fingers 1–4, 0 = open, null = muted.
 */
import { TUNINGS, type StringNumber } from "./guitar";
import { pitchClass } from "./notes";

export type ChordId = "Em" | "Am" | "E" | "A" | "D" | "G" | "C" | "Fmini";

export interface ChordShape {
  id: ChordId;
  name: string;
  /** Pitch classes of the chord (root first). */
  pcs: number[];
  /** Index 0 = string 6 (low E) … 5 = string 1 (high e). */
  frets: (number | null)[];
  fingers: (number | null)[];
  tip: string;
}

export const CHORDS: Record<ChordId, ChordShape> = {
  Em: { id: "Em", name: "E minor", pcs: [4, 7, 11], frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], tip: "Two fingers, all six strings. The easiest chord on the guitar." },
  Am: { id: "Am", name: "A minor", pcs: [9, 0, 4], frets: [null, 0, 2, 2, 1, 0], fingers: [null, 0, 2, 3, 1, 0], tip: "Same shape as E major, moved across one string. Don't play the low E." },
  E: { id: "E", name: "E major", pcs: [4, 8, 11], frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], tip: "Em plus your first finger on the G string. Big and bright." },
  A: { id: "A", name: "A major", pcs: [9, 1, 4], frets: [null, 0, 2, 2, 2, 0], fingers: [null, 0, 1, 2, 3, 0], tip: "Three fingers squeezed into fret 2. Keep the high e ringing." },
  D: { id: "D", name: "D major", pcs: [2, 6, 9], frets: [null, null, 0, 2, 3, 2], fingers: [null, null, 0, 1, 3, 2], tip: "A little triangle on the thin strings. Only strum the four thinnest." },
  G: { id: "G", name: "G major", pcs: [7, 11, 2], frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], tip: "Stretch from the thickest string to the thinnest. Strum all six." },
  C: { id: "C", name: "C major", pcs: [0, 4, 7], frets: [null, 3, 2, 0, 1, 0], fingers: [null, 3, 2, 0, 1, 0], tip: "Fingers 3, 2, 1 walk down the strings like stairs. Skip the low E." },
  Fmini: { id: "Fmini", name: "F (easy)", pcs: [5, 9, 0], frets: [null, null, 3, 2, 1, 1], fingers: [null, null, 3, 2, 1, 1], tip: "Your first finger presses both thin strings at fret 1. Strum four strings." },
};

export const CHORD_IDS = Object.keys(CHORDS) as ChordId[];

export interface ChordString {
  string: StringNumber;
  fret: number;
  finger: number | null;
  midi: number;
}

/** Strings that sound in the shape, thickest first. */
export function chordStrings(c: ChordShape): ChordString[] {
  const out: ChordString[] = [];
  c.frets.forEach((f, i) => {
    if (f === null) return;
    const s = (6 - i) as StringNumber;
    out.push({ string: s, fret: f, finger: c.fingers[i], midi: TUNINGS.standard.strings[s - 1] + f });
  });
  return out;
}

export function mutedStrings(c: ChordShape): StringNumber[] {
  return c.frets.flatMap((f, i) => (f === null ? [(6 - i) as StringNumber] : []));
}

/** Check that a shape only sounds notes from its chord. */
export function shapeMatchesChord(c: ChordShape): boolean {
  return chordStrings(c).every((s) => c.pcs.includes(pitchClass(s.midi)));
}
