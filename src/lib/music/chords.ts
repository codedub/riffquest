/**
 * Beginner chord shapes (standard tuning). Frets listed string 6 → 1, null = muted.
 * Fingers 1–4, 0 = open, null = muted.
 */
import { TUNINGS, type StringNumber } from "./guitar";
import { pitchClass } from "./notes";

export const CHORD_ID_LIST = ["Em", "Am", "E", "A", "D", "G", "C", "Fmini", "Dm", "F", "E5", "A5", "D5", "G5"] as const;
export type ChordId = (typeof CHORD_ID_LIST)[number];
export type ChordGroup = "open" | "power" | "barre";

export interface ChordShape {
  id: ChordId;
  name: string;
  /** Pitch classes of the chord (root first). */
  pcs: number[];
  /** Index 0 = string 6 (low E) … 5 = string 1 (high e). */
  frets: (number | null)[];
  fingers: (number | null)[];
  tip: string;
  group?: ChordGroup;
  /** Short label for diagrams (defaults to the id). */
  label?: string;
}

export const CHORDS: Record<ChordId, ChordShape> = {
  Em: { id: "Em", name: "E minor", pcs: [4, 7, 11], frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], tip: "Two fingers, all six strings. The easiest chord on the guitar." },
  Am: { id: "Am", name: "A minor", pcs: [9, 0, 4], frets: [null, 0, 2, 2, 1, 0], fingers: [null, 0, 2, 3, 1, 0], tip: "Same shape as E major, moved across one string. Don't play the low E." },
  E: { id: "E", name: "E major", pcs: [4, 8, 11], frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], tip: "Em plus your first finger on the G string. Big and bright." },
  A: { id: "A", name: "A major", pcs: [9, 1, 4], frets: [null, 0, 2, 2, 2, 0], fingers: [null, 0, 1, 2, 3, 0], tip: "Three fingers squeezed into fret 2. Keep the high e ringing." },
  D: { id: "D", name: "D major", pcs: [2, 6, 9], frets: [null, null, 0, 2, 3, 2], fingers: [null, null, 0, 1, 3, 2], tip: "A little triangle on the thin strings. Only strum the four thinnest." },
  G: { id: "G", name: "G major", pcs: [7, 11, 2], frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], tip: "Stretch from the thickest string to the thinnest. Strum all six." },
  C: { id: "C", name: "C major", pcs: [0, 4, 7], frets: [null, 3, 2, 0, 1, 0], fingers: [null, 3, 2, 0, 1, 0], tip: "Fingers 3, 2, 1 walk down the strings like stairs. Skip the low E." },
  Fmini: { id: "Fmini", name: "F (easy)", label: "F", pcs: [5, 9, 0], frets: [null, null, 3, 2, 1, 1], fingers: [null, null, 3, 2, 1, 1], tip: "Your first finger presses both thin strings at fret 1. Strum four strings." },
  Dm: { id: "Dm", name: "D minor", pcs: [2, 5, 9], frets: [null, null, 0, 2, 3, 1], fingers: [null, null, 0, 2, 3, 1], tip: "Like D major, but the thinnest string drops to fret 1. Sounds a bit sad." },
  F: { id: "F", name: "F major (full barre)", group: "barre", pcs: [5, 9, 0], frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], tip: "Your first finger lies flat across all six strings at fret 1. Roll it slightly onto its bony side. It takes weeks, so be patient." },
  E5: { id: "E5", name: "E5 power chord", group: "power", pcs: [4, 11], frets: [0, 2, null, null, null, null], fingers: [0, 1, null, null, null, null], tip: "Just two strings: open low E plus fret 2 on the A string. Rock music's favourite sound." },
  A5: { id: "A5", name: "A5 power chord", group: "power", pcs: [9, 4], frets: [null, 0, 2, null, null, null], fingers: [null, 0, 1, null, null, null], tip: "Open A string plus fret 2 on the D string. Mute the low E with the tip of your finger." },
  D5: { id: "D5", name: "D5 power chord", group: "power", pcs: [2, 9], frets: [null, null, 0, 2, null, null], fingers: [null, null, 0, 1, null, null], tip: "Open D string plus fret 2 on the G string." },
  G5: { id: "G5", name: "G5 power chord", group: "power", pcs: [7, 2], frets: [3, 5, null, null, null, null], fingers: [1, 3, null, null, null, null], tip: "First finger on fret 3 of the low E, third finger on fret 5 of the A. Move this shape anywhere." },
};

export const CHORD_IDS: ChordId[] = [...CHORD_ID_LIST];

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
