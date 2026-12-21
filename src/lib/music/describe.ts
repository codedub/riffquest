import type { StringNumber } from "./guitar";

export const STRING_NAMES: Record<StringNumber, string> = {
  1: "high e string",
  2: "B string",
  3: "G string",
  4: "D string",
  5: "A string",
  6: "low E string",
};

export const STRING_HINTS: Record<StringNumber, string> = {
  1: "the thinnest",
  2: "second thinnest",
  3: "third thinnest",
  4: "third thickest",
  5: "second thickest",
  6: "the thickest",
};

/** Short, child-friendly instruction for one note. */
export function describePosition(string: StringNumber, fret: number, finger?: number): string {
  if (fret === 0) return `Open ${STRING_NAMES[string]}`;
  const f = finger ? ` with finger ${finger}` : "";
  return `Fret ${fret} on the ${STRING_NAMES[string]}${f}`;
}

/** Constructive feedback for a wrong note, in frets along the same string. */
export function wrongNoteAdvice(playedName: string, diff: number): string {
  const n = Math.abs(diff);
  const frets = `${n} fret${n === 1 ? "" : "s"}`;
  if (n === 12) return `You played ${playedName}. Right note, but one octave ${diff > 0 ? "too high" : "too low"}.`;
  if (n > 12) return `You played ${playedName}. Check you are on the glowing string.`;
  return diff > 0
    ? `You played ${playedName}, ${frets} too high. Move towards the tuning pegs.`
    : `You played ${playedName}, ${frets} too low. Move towards the sound hole.`;
}
