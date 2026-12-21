import { centsBetween, midiToFrequency } from "./notes";
import { STRING_NUMBERS, type StringNumber, type Tuning } from "./guitar";

export const IN_TUNE_CENTS = 5;
export const CLOSE_CENTS = 15;
/** Beyond this the string is a long way out and a child should ask for help. */
export const FAR_CENTS = 100;

export interface StringReading {
  string: StringNumber;
  targetMidi: number;
  targetFrequency: number;
  cents: number;
}

/** Which open string is this frequency closest to (in cents)? */
export function nearestString(frequency: number, tuning: Tuning): StringReading {
  let best: StringReading | null = null;
  for (const s of STRING_NUMBERS) {
    const targetMidi = tuning.strings[s - 1];
    const targetFrequency = midiToFrequency(targetMidi);
    const cents = centsBetween(frequency, targetFrequency);
    if (!best || Math.abs(cents) < Math.abs(best.cents)) best = { string: s, targetMidi, targetFrequency, cents };
  }
  return best!;
}

export function readingForString(frequency: number, tuning: Tuning, s: StringNumber): StringReading {
  const targetMidi = tuning.strings[s - 1];
  const targetFrequency = midiToFrequency(targetMidi);
  return { string: s, targetMidi, targetFrequency, cents: centsBetween(frequency, targetFrequency) };
}

export type TuneStatus = "in-tune" | "close-low" | "close-high" | "low" | "high" | "far-low" | "far-high";

export interface Guidance {
  status: TuneStatus;
  headline: string;
  detail: string;
}

export function tuningGuidance(cents: number): Guidance {
  const c = Math.abs(cents);
  if (c <= IN_TUNE_CENTS) return { status: "in-tune", headline: "In tune!", detail: "Nailed it. Move on to the next string." };
  if (cents < -FAR_CENTS)
    return { status: "far-low", headline: "Much too low", detail: "This string is a long way out. Ask a grown-up to help you tighten it slowly." };
  if (cents > FAR_CENTS)
    return { status: "far-high", headline: "Much too high", detail: "Careful, it is too tight and could snap. Ask a grown-up to help you loosen it." };
  if (cents < 0)
    return c <= CLOSE_CENTS
      ? { status: "close-low", headline: "Nearly there", detail: "A tiny bit low. Tighten the peg just a touch." }
      : { status: "low", headline: "Too low", detail: "Tighten the string a little, then play it again." };
  return c <= CLOSE_CENTS
    ? { status: "close-high", headline: "Nearly there", detail: "A tiny bit high. Loosen the peg just a touch." }
    : { status: "high", headline: "Too high", detail: "Loosen the string a little, then play it again." };
}

/** Median of recent readings: steadies the needle without lag from averaging outliers. */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
