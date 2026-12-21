import { midiToFrequency, noteName } from "./notes";

/**
 * Strings are numbered the guitarist's way: 1 = thinnest (high e), 6 = thickest (low E).
 * Tunings list open-string MIDI notes from string 1 to string 6.
 */
export type StringNumber = 1 | 2 | 3 | 4 | 5 | 6;
export const STRING_NUMBERS: StringNumber[] = [1, 2, 3, 4, 5, 6];

export interface Tuning {
  id: TuningId;
  name: string;
  description: string;
  /** Open-string MIDI notes, index 0 = string 1 (high e). */
  strings: [number, number, number, number, number, number];
}

export type TuningId = "standard" | "dropD";

export const TUNINGS: Record<TuningId, Tuning> = {
  standard: {
    id: "standard",
    name: "Standard",
    description: "E A D G B E — the tuning almost every beginner song uses.",
    strings: [64, 59, 55, 50, 45, 40], // E4 B3 G3 D3 A2 E2
  },
  dropD: {
    id: "dropD",
    name: "Drop D",
    description: "Low string down to D for heavy riffs. Everything else stays the same.",
    strings: [64, 59, 55, 50, 45, 38], // E4 B3 G3 D3 A2 D2
  },
};

export const DEFAULT_TUNING = TUNINGS.standard;
export const MAX_FRET = 24;

/** Short labels for strings, high to low, matching tab convention. */
export function stringLabel(tuning: Tuning, s: StringNumber): string {
  const midi = tuning.strings[s - 1];
  const name = noteName(midi, false);
  return s === 1 ? name.toLowerCase() : name;
}

export function openStringMidi(tuning: Tuning, s: StringNumber): number {
  return tuning.strings[s - 1];
}

export function fretToMidi(tuning: Tuning, s: StringNumber, fret: number): number {
  if (fret < 0 || fret > MAX_FRET || !Number.isInteger(fret)) throw new Error(`Invalid fret ${fret}`);
  return openStringMidi(tuning, s) + fret;
}

export function fretToFrequency(tuning: Tuning, s: StringNumber, fret: number): number {
  return midiToFrequency(fretToMidi(tuning, s, fret));
}

export interface FretPosition {
  string: StringNumber;
  fret: number;
}

/** Every place on the neck (up to maxFret) where a MIDI note can be played. */
export function positionsForMidi(tuning: Tuning, midi: number, maxFret = 15): FretPosition[] {
  const out: FretPosition[] = [];
  for (const s of STRING_NUMBERS) {
    const fret = midi - openStringMidi(tuning, s);
    if (fret >= 0 && fret <= maxFret) out.push({ string: s, fret });
  }
  return out;
}

/**
 * Horizontal position of a fret wire as a fraction of the visible neck length,
 * using real guitar spacing (each fret is 2^(-1/12) the width of the previous one).
 */
export function fretWireFraction(fret: number, visibleFrets: number): number {
  const total = 1 - Math.pow(2, -visibleFrets / 12);
  return (1 - Math.pow(2, -fret / 12)) / total;
}

/** Centre of the space behind a fret (where the finger goes), as a fraction. */
export function fretCentreFraction(fret: number, visibleFrets: number): number {
  if (fret === 0) return 0;
  return (fretWireFraction(fret - 1, visibleFrets) + fretWireFraction(fret, visibleFrets)) / 2;
}

/** Inlay dots on a standard neck. 12 and 24 are doubles. */
export const INLAY_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
export const DOUBLE_INLAY_FRETS = [12, 24];
