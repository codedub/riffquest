/**
 * Strumming patterns and rhythm rounds. A rhythm round is scored with the same
 * timing windows as Play Along, but any strum counts: only timing matters.
 */
import type { TimedNote } from "../lesson/timeline";
import type { ChordId } from "../music/chords";

export type StrumDir = "down" | "up" | "mute";

export interface StrumHit {
  beat: number;
  dir: StrumDir;
  accent?: boolean;
}

export interface StrumPattern {
  id: string;
  name: string;
  description: string;
  hits: StrumHit[];
}

export const PATTERNS: Record<string, StrumPattern> = {
  quarters: { id: "quarters", name: "Four downs", description: "Down on every beat.", hits: [0, 1, 2, 3].map((b) => ({ beat: b, dir: "down", accent: b === 0 })) },
  eighths: {
    id: "eighths",
    name: "Down-up eighths",
    description: "Down on the beat, up on the “and”.",
    hits: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((b) => ({ beat: b, dir: Number.isInteger(b) ? "down" : "up", accent: b === 0 || b === 2 })),
  },
  campfire: {
    id: "campfire",
    name: "Campfire",
    description: "Down, down-up, up-down-up. The most famous strum of all.",
    hits: [
      { beat: 0, dir: "down", accent: true },
      { beat: 1, dir: "down" },
      { beat: 1.5, dir: "up" },
      { beat: 2.5, dir: "up" },
      { beat: 3, dir: "down" },
      { beat: 3.5, dir: "up" },
    ],
  },
  chuck: {
    id: "chuck",
    name: "Rock chuck",
    description: "Strum on 1 and 3, muted “chuck” on 2 and 4.",
    hits: [
      { beat: 0, dir: "down", accent: true },
      { beat: 1, dir: "mute" },
      { beat: 2, dir: "down" },
      { beat: 3, dir: "mute" },
    ],
  },
  gallop: {
    id: "gallop",
    name: "Gallop",
    description: "Down, down-up on every beat, like a horse running.",
    hits: [0, 1, 2, 3].flatMap((b) => [
      { beat: b, dir: "down" as StrumDir, accent: b === 0 },
      { beat: b + 0.5, dir: "down" as StrumDir },
      { beat: b + 0.75, dir: "up" as StrumDir },
    ]),
  },
};

export type PatternId = keyof typeof PATTERNS;

export interface RhythmHit extends TimedNote {
  dir: StrumDir;
  accent: boolean;
  chord?: ChordId;
}

/** Repeat a pattern for a number of bars (4/4), optionally with a chord per bar. */
export function rhythmRound(patternIds: string[], bars: number, chords?: ChordId[]): RhythmHit[] {
  const out: RhythmHit[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const p = PATTERNS[patternIds[bar % patternIds.length]];
    for (const h of p.hits) {
      out.push({
        index: out.length,
        string: 6,
        fret: 0,
        midi: 0,
        beat: bar * 4 + h.beat,
        beats: 0.5,
        sectionId: p.id,
        pass: bar,
        dir: h.dir,
        accent: Boolean(h.accent),
        chord: chords?.length ? chords[bar % chords.length] : undefined,
      });
    }
  }
  out.forEach((h, i) => {
    const next = out[i + 1];
    h.beats = next ? next.beat - h.beat : 4 - (h.beat % 4);
  });
  return out;
}

/** Seeded round for the Rhythm Hero game: mixes patterns up to the level. */
export function rhythmHeroRound(level: 1 | 2 | 3, seed: number): RhythmHit[] {
  const pool = level === 1 ? ["quarters", "chuck"] : level === 2 ? ["quarters", "eighths", "campfire", "chuck"] : ["eighths", "campfire", "gallop", "chuck"];
  let a = seed >>> 0 || 1;
  const rand = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
  const bars = Array.from({ length: 8 }, (_, i) => (i % 2 === 1 ? null : pool[Math.floor(rand() * pool.length)]));
  const filled = bars.map((b, i) => b ?? bars[i - 1]!);
  return rhythmRound(filled, 8);
}
