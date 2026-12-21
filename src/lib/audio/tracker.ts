/**
 * NoteTracker turns a stream of analysis frames (level + pitch) into discrete
 * note events.
 *
 * Rules:
 * - A note is only reported after an ONSET (sharp rise in level, or sound
 *   starting from silence) followed by a STABLE pitch for a few frames.
 * - Each onset produces at most one "attack" event. A sustained or ringing note
 *   therefore cannot be scored more than once: the player has to pick again.
 * - If the pitch moves to a new stable note while the string is still ringing
 *   (slide, hammer-on, pull-off) a "legato" event is reported once for that note.
 * - Frames are ignored while `suppressed` (the app is playing its own sounds
 *   through the speaker).
 */

import type { PitchResult } from "./pitch";
import { centsOffNearest, frequencyToMidiFloat } from "../music/notes";

export interface AnalysisFrame {
  /** Milliseconds on the audio clock. */
  time: number;
  rms: number;
  pitch: PitchResult | null;
  suppressed?: boolean;
}

export interface NoteEvent {
  kind: "attack" | "legato";
  midi: number;
  frequency: number;
  cents: number;
  clarity: number;
  /** Onset time in ms on the audio clock (when the note started, not when it was confirmed). */
  time: number;
  /** Time the pitch was confirmed. confirmedAt - time = recognition delay. */
  confirmedAt: number;
}

export interface TrackerOptions {
  /** RMS level above which the signal counts as "sound". */
  gate: number;
  /** Level must rise by this ratio over ~lookbackMs to count as a new pick. */
  onsetRatio?: number;
  lookbackMs?: number;
  refractoryMs?: number;
  /** Consecutive agreeing pitch frames required to confirm a note. */
  stableFrames?: number;
  /** Allowed spread between those frames, in semitones. */
  stabilityTolerance?: number;
  minClarity?: number;
  /** Give up on an onset that never settles on a pitch after this long. */
  confirmTimeoutMs?: number;
}

const DEFAULTS = {
  onsetRatio: 1.7,
  lookbackMs: 45,
  refractoryMs: 90,
  stableFrames: 3,
  stabilityTolerance: 0.35,
  minClarity: 0.8,
  confirmTimeoutMs: 450,
};

export class NoteTracker {
  private opts: Required<TrackerOptions>;
  private history: { time: number; rms: number }[] = [];
  private wasActive = false;
  private lastOnset = -Infinity;
  private armed = false;
  private onsetTime = 0;
  private candidate: number | null = null;
  private candidateCount = 0;
  private candidateStart = 0;
  /** Note currently ringing (after it was reported). */
  private sounding: number | null = null;
  private onsetListeners: ((t: number) => void)[] = [];

  constructor(options: TrackerOptions) {
    this.opts = { ...DEFAULTS, ...options };
  }

  setGate(gate: number): void {
    this.opts.gate = gate;
  }

  get gate(): number {
    return this.opts.gate;
  }

  onOnset(fn: (t: number) => void): () => void {
    this.onsetListeners.push(fn);
    return () => {
      this.onsetListeners = this.onsetListeners.filter((f) => f !== fn);
    };
  }

  reset(): void {
    this.history = [];
    this.wasActive = false;
    this.armed = false;
    this.candidate = null;
    this.candidateCount = 0;
    this.sounding = null;
    this.lastOnset = -Infinity;
  }

  process(frame: AnalysisFrame): NoteEvent | null {
    const o = this.opts;
    const { time, rms, pitch } = frame;

    if (frame.suppressed) {
      // App audio is playing: forget state so its tail cannot trigger a note.
      this.history.push({ time, rms });
      this.trimHistory(time);
      this.wasActive = rms >= o.gate;
      this.armed = false;
      this.sounding = null;
      this.candidate = null;
      return null;
    }

    const active = rms >= o.gate;
    const past = this.levelAt(time - o.lookbackMs);
    this.history.push({ time, rms });
    this.trimHistory(time);

    // --- Onset detection ---
    if (active && time - this.lastOnset >= o.refractoryMs) {
      const fromSilence = !this.wasActive;
      const jump = past !== null && rms > past * o.onsetRatio;
      if (fromSilence || jump) {
        this.lastOnset = time;
        this.onsetTime = time;
        this.armed = true;
        this.candidate = null;
        this.candidateCount = 0;
        this.onsetListeners.forEach((fn) => fn(time));
      }
    }
    this.wasActive = active;

    if (!active) {
      this.armed = false;
      this.sounding = null;
      this.candidate = null;
      this.candidateCount = 0;
      return null;
    }

    // --- Pitch confirmation ---
    const usable = pitch && pitch.clarity >= o.minClarity ? pitch : null;
    if (!usable) {
      if (this.armed && time - this.onsetTime > o.confirmTimeoutMs) this.armed = false;
      return null;
    }
    const mf = frequencyToMidiFloat(usable.frequency);

    if (this.candidate !== null && Math.abs(mf - this.candidate) <= o.stabilityTolerance) {
      this.candidateCount++;
      // running average keeps the estimate centred
      this.candidate = this.candidate + (mf - this.candidate) / this.candidateCount;
    } else {
      this.candidate = mf;
      this.candidateCount = 1;
      this.candidateStart = time;
    }

    if (this.candidateCount < o.stableFrames) {
      if (this.armed && time - this.onsetTime > o.confirmTimeoutMs) this.armed = false;
      return null;
    }

    const midi = Math.round(this.candidate);
    const { cents } = centsOffNearest(usable.frequency);

    if (this.armed) {
      this.armed = false;
      this.sounding = midi;
      return {
        kind: "attack",
        midi,
        frequency: usable.frequency,
        cents,
        clarity: usable.clarity,
        time: this.onsetTime,
        confirmedAt: time,
      };
    }

    if (this.sounding !== null && midi !== this.sounding) {
      this.sounding = midi;
      return {
        kind: "legato",
        midi,
        frequency: usable.frequency,
        cents,
        clarity: usable.clarity,
        time: this.candidateStart,
        confirmedAt: time,
      };
    }
    return null;
  }

  private levelAt(t: number): number | null {
    let best: { time: number; rms: number } | null = null;
    for (const h of this.history) {
      if (h.time <= t) best = h;
      else break;
    }
    return best ? best.rms : null;
  }

  private trimHistory(now: number): void {
    const cutoff = now - 400;
    while (this.history.length > 0 && this.history[0].time < cutoff) this.history.shift();
  }
}

/** Gate level from a measured noise floor and a 0..1 sensitivity. */
export function gateFromNoiseFloor(noiseFloor: number, sensitivity: number): number {
  const s = Math.min(1, Math.max(0, sensitivity));
  const multiplier = 1.6 + (1 - s) * 5; // sensitivity 1 → 1.6x floor, 0 → 6.6x floor
  return Math.max(noiseFloor * multiplier, 0.0015);
}

/** Robust noise floor: 90th percentile of RMS readings taken in a quiet room. */
export function noiseFloorFromSamples(levels: number[]): number {
  if (levels.length === 0) return 0.003;
  const sorted = [...levels].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))];
}

/**
 * Strum onset detector for rhythm exercises. It runs on a low-passed copy of
 * the microphone (below ~600 Hz), where guitar strums are strong and the app's
 * own high-pitched beat ticks are absent, so the player's strums are counted
 * but the metronome coming out of the speaker is not.
 */
export class StrumDetector {
  private history: { time: number; rms: number }[] = [];
  private lastOnset = -Infinity;
  private wasActive = false;
  /**
   * An onset is a level that clearly exceeds the loudest moment of the recent
   * past (25–120 ms ago). Comparing with the recent peak rather than one earlier
   * frame ignores the natural beating of several ringing strings.
   */
  constructor(
    public gate: number,
    private ratio = 1.3,
    private refractoryMs = 90,
  ) {}

  process(time: number, rms: number): boolean {
    let peak = 0;
    for (const h of this.history) if (h.time >= time - 120 && h.time <= time - 25) peak = Math.max(peak, h.rms);
    this.history.push({ time, rms });
    while (this.history.length && this.history[0].time < time - 200) this.history.shift();
    // Hysteresis: "sounding" ends only well below the gate, so a decaying
    // chord that wobbles around the gate does not count as a new strum.
    let onset = false;
    if (rms >= this.gate && time - this.lastOnset >= this.refractoryMs && (!this.wasActive ? rms >= this.gate * 1.5 : rms > peak * this.ratio)) {
      onset = true;
      this.lastOnset = time;
    }
    if (rms >= this.gate * 1.5) this.wasActive = true;
    else if (rms < this.gate * 0.5) this.wasActive = false;
    return onset;
  }
}

/** RBJ biquad low-pass, used by tests to mirror the browser's BiquadFilterNode. */
export function lowpass(signal: Float32Array, sampleRate: number, cutoff: number, q = 0.707): Float32Array {
  const w0 = (2 * Math.PI * cutoff) / sampleRate;
  const alpha = Math.sin(w0) / (2 * q);
  const cos = Math.cos(w0);
  const b0 = (1 - cos) / 2;
  const b1 = 1 - cos;
  const b2 = (1 - cos) / 2;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  const out = new Float32Array(signal.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < signal.length; i++) {
    const x = signal[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    out[i] = y;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
  }
  return out;
}
