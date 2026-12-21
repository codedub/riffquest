/**
 * Scoring for the three learning modes.
 *
 * Design rules (from the brief): reward progress, never take away earned
 * progress, and never penalise the player when the microphone is the problem.
 */
import { notesMatch } from "../music/notes";
import type { TimedNote } from "../lesson/timeline";

export type Judgement = "perfect" | "great" | "good" | "miss";

/** Widened in 1.2 after real-guitar play: a beginner on an acoustic, through a tablet microphone. */
export const TIMING_WINDOWS_MS = { perfect: 70, great: 120, good: 180, outer: 250 } as const;
export const JUDGEMENT_POINTS: Record<Judgement, number> = { perfect: 100, great: 70, good: 40, miss: 0 };
const JUDGEMENT_TIMING_VALUE: Record<Judgement, number> = { perfect: 1, great: 0.7, good: 0.4, miss: 0 };

export function judgeTiming(deltaMs: number): Judgement {
  const d = Math.abs(deltaMs);
  if (d <= TIMING_WINDOWS_MS.perfect) return "perfect";
  if (d <= TIMING_WINDOWS_MS.great) return "great";
  if (d <= TIMING_WINDOWS_MS.good) return "good";
  return "miss";
}

/** Combo multiplier: x1, then +1 for every 8 hits in a row, capped at x4. */
export function comboMultiplier(streak: number): number {
  return Math.min(4, 1 + Math.floor(streak / 8));
}

export type Stars = 0 | 1 | 2 | 3;

export interface RunResult {
  mode: "wait" | "playalong";
  totalNotes: number;
  hits: number;
  firstTry: number;
  wrongAttempts: number;
  /** 0..1 */
  accuracy: number;
  /** 0..1, play along only */
  timing: number | null;
  meanAbsOffsetMs: number | null;
  score: number;
  stars: Stars;
  xp: number;
  bpm: number;
  selfCheck: boolean;
  suggestion: TempoSuggestion | null;
  judgements: Record<Judgement, number>;
}

export interface TempoSuggestion {
  direction: "slower" | "faster";
  bpm: number;
  message: string;
}

/** Rules-based tempo advice (first slice of the adaptive learning system). */
export function suggestTempo(accuracy: number, bpm: number, min: number, max: number): TempoSuggestion | null {
  if (accuracy < 0.6 && bpm - 10 >= min) {
    return { direction: "slower", bpm: Math.max(min, bpm - 10), message: `Try it at ${Math.max(min, bpm - 10)} BPM. Slow and clean beats fast and messy.` };
  }
  if (accuracy >= 0.9 && bpm + 10 <= max) {
    return { direction: "faster", bpm: Math.min(max, bpm + 10), message: `That was solid. Ready for ${Math.min(max, bpm + 10)} BPM?` };
  }
  return null;
}

/**
 * Wait for Me: three stars allow a slip or two (85% first try, or a single
 * slip on any riff of six notes or more). Finishing always earns a star.
 */
export function starsForWait(accuracy: number, total = 0, firstTry = 0): Stars {
  if (accuracy >= 0.85 || (total >= 6 && total - firstTry <= 1)) return 3;
  if (accuracy >= 0.6) return 2;
  return 1;
}

/** Play Along: three stars need most notes hit and reasonable timing, not perfection. */
export function starsForPlayAlong(accuracy: number, timing: number): Stars {
  if (accuracy >= 0.85 && timing >= 0.55) return 3;
  if (accuracy >= 0.65) return 2;
  if (accuracy >= 0.4) return 1;
  return 0;
}

export function xpForRun(stars: Stars, totalNotes: number, challengeTempo: boolean): number {
  const base = 10 + Math.min(20, Math.round(totalNotes / 2));
  return base + stars * 10 + (challengeTempo ? 15 : 0);
}

/* ------------------------------------------------------------------ */
/* Wait for Me                                                         */
/* ------------------------------------------------------------------ */

export interface WaitAttemptOutcome {
  result: "correct" | "wrong" | "ignored";
  noteIndex: number;
  finished: boolean;
}

export class WaitModeSession {
  index = 0;
  private wrongOnCurrent = 0;
  firstTry = 0;
  wrongAttempts = 0;
  selfChecked = 0;

  constructor(
    readonly notes: TimedNote[],
    readonly allowOctave: boolean,
  ) {}

  get finished(): boolean {
    return this.index >= this.notes.length;
  }

  get current(): TimedNote | undefined {
    return this.notes[this.index];
  }

  /** A detected note. Legato events can complete a note but never count as mistakes. */
  submit(midi: number, kind: "attack" | "legato" = "attack"): WaitAttemptOutcome {
    const current = this.current;
    if (!current) return { result: "ignored", noteIndex: this.index, finished: true };
    if (notesMatch(midi, current.midi, this.allowOctave)) {
      if (this.wrongOnCurrent === 0) this.firstTry++;
      const noteIndex = this.index;
      this.index++;
      this.wrongOnCurrent = 0;
      return { result: "correct", noteIndex, finished: this.finished };
    }
    if (kind === "legato") return { result: "ignored", noteIndex: this.index, finished: false };
    // The note just played, heard again (still ringing, or a double trigger), is not a mistake.
    const prev = this.notes[this.index - 1];
    if (prev && notesMatch(midi, prev.midi, this.allowOctave)) return { result: "ignored", noteIndex: this.index, finished: false };
    this.wrongOnCurrent++;
    this.wrongAttempts++;
    return { result: "wrong", noteIndex: this.index, finished: false };
  }

  /** Manual mode: the player says they played it. Counted, but never as an error. */
  selfCheck(): WaitAttemptOutcome {
    if (this.finished) return { result: "ignored", noteIndex: this.index, finished: true };
    const noteIndex = this.index;
    this.selfChecked++;
    this.index++;
    this.wrongOnCurrent = 0;
    return { result: "correct", noteIndex, finished: this.finished };
  }

  result(bpm: number, challengeTempo: boolean): RunResult {
    const total = this.notes.length;
    const detected = total - this.selfChecked;
    const selfCheck = this.selfChecked > 0;
    // Self-checked notes are excluded from accuracy rather than counted as wrong.
    const accuracy = detected > 0 ? this.firstTry / detected : 1;
    const stars = selfCheck && detected === 0 ? 1 : starsForWait(accuracy, detected, this.firstTry);
    return {
      mode: "wait",
      totalNotes: total,
      hits: total,
      firstTry: this.firstTry,
      wrongAttempts: this.wrongAttempts,
      accuracy,
      timing: null,
      meanAbsOffsetMs: null,
      score: Math.round(this.firstTry * 100 + (total - this.firstTry) * 40),
      stars,
      xp: xpForRun(stars, total, challengeTempo),
      bpm,
      selfCheck,
      suggestion: null,
      judgements: { perfect: 0, great: 0, good: 0, miss: 0 },
    };
  }
}

/* ------------------------------------------------------------------ */
/* Play Along                                                          */
/* ------------------------------------------------------------------ */

export interface PlayAlongHit {
  noteIndex: number;
  judgement: Judgement;
  deltaMs: number;
}

export class PlayAlongSession {
  private matched: (PlayAlongHit | null)[];
  private missed: boolean[];
  streak = 0;
  bestStreak = 0;
  score = 0;
  wrongAttempts = 0;
  private times: number[];

  constructor(
    readonly notes: TimedNote[],
    readonly bpm: number,
    readonly allowOctave: boolean,
    /** Milliseconds from the session clock zero to beat 0. */
    readonly startOffsetMs = 0,
  ) {
    this.matched = notes.map(() => null);
    this.missed = notes.map(() => false);
    this.times = notes.map((n) => startOffsetMs + (n.beat * 60000) / bpm);
  }

  noteTime(i: number): number {
    return this.times[i];
  }

  get endTime(): number {
    const last = this.notes.length - 1;
    return last >= 0 ? this.times[last] + TIMING_WINDOWS_MS.outer : 0;
  }

  /**
   * A detected note at session time t (already latency-compensated).
   * Returns the hit, "wrong" if a note was due but the pitch was wrong, or null.
   */
  submit(midi: number, t: number): PlayAlongHit | "wrong" | null {
    let best = -1;
    let bestDelta = Infinity;
    let anyDue = false;
    for (let i = 0; i < this.notes.length; i++) {
      if (this.matched[i] || this.missed[i]) continue;
      const delta = t - this.times[i];
      if (Math.abs(delta) > TIMING_WINDOWS_MS.outer) continue;
      anyDue = true;
      if (notesMatch(midi, this.notes[i].midi, this.allowOctave) && Math.abs(delta) < Math.abs(bestDelta)) {
        best = i;
        bestDelta = delta;
      }
    }
    if (best >= 0) {
      const j = judgeTiming(bestDelta);
      const judgement: Judgement = j === "miss" ? "good" : j; // inside outer window counts as good
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.score += JUDGEMENT_POINTS[judgement] * comboMultiplier(this.streak - 1);
      const hit = { noteIndex: best, judgement, deltaMs: bestDelta };
      this.matched[best] = hit;
      return hit;
    }
    if (anyDue) {
      this.wrongAttempts++;
      this.streak = 0;
      return "wrong";
    }
    return null;
  }

  /** Advance the clock; returns indices of notes that just became misses. */
  tick(t: number): number[] {
    const newly: number[] = [];
    for (let i = 0; i < this.notes.length; i++) {
      if (this.matched[i] || this.missed[i]) continue;
      if (t - this.times[i] > TIMING_WINDOWS_MS.outer) {
        this.missed[i] = true;
        this.streak = 0;
        newly.push(i);
      }
    }
    return newly;
  }

  stateOf(i: number): "pending" | "missed" | Judgement {
    if (this.matched[i]) return this.matched[i]!.judgement;
    if (this.missed[i]) return "missed";
    return "pending";
  }

  result(min: number, max: number, challengeTempo: boolean): RunResult {
    const hits = this.matched.filter(Boolean) as PlayAlongHit[];
    const total = this.notes.length;
    const judgements = { perfect: 0, great: 0, good: 0, miss: total - hits.length };
    for (const h of hits) judgements[h.judgement as "perfect" | "great" | "good"]++;
    const accuracy = total ? hits.length / total : 0;
    const timing = hits.length ? hits.reduce((s, h) => s + JUDGEMENT_TIMING_VALUE[h.judgement], 0) / hits.length : 0;
    const meanAbs = hits.length ? hits.reduce((s, h) => s + Math.abs(h.deltaMs), 0) / hits.length : null;
    const stars = starsForPlayAlong(accuracy, timing);
    return {
      mode: "playalong",
      totalNotes: total,
      hits: hits.length,
      firstTry: hits.length,
      wrongAttempts: this.wrongAttempts,
      accuracy,
      timing,
      meanAbsOffsetMs: meanAbs,
      score: this.score,
      stars,
      xp: stars === 0 ? 5 : xpForRun(stars, total, challengeTempo),
      bpm: this.bpm,
      selfCheck: false,
      suggestion: suggestTempo(accuracy, this.bpm, min, max),
      judgements,
    };
  }
}
