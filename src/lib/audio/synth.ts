/**
 * Karplus-Strong plucked-string synthesis with a first-order all-pass fractional
 * delay, so synthesised notes are in tune to within a cent across the neck.
 * Pure function: produces a Float32Array that the browser wraps in an AudioBuffer
 * and that the tests feed straight into the pitch detector.
 */

export interface PluckOptions {
  frequency: number;
  sampleRate: number;
  durationSec?: number;
  /** Seconds for the note to fall by 60 dB (before the extra high-frequency damping). */
  t60?: number;
  /** 0..1 — lower is a darker, softer pick. */
  brightness?: number;
  /** Peak amplitude after normalisation. */
  amplitude?: number;
  /** Seeded noise so tests are deterministic. */
  seed?: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function synthesizePluck(opts: PluckOptions): Float32Array<ArrayBuffer> {
  const sr = opts.sampleRate;
  const f = opts.frequency;
  const duration = opts.durationSec ?? 2.5;
  const t60 = opts.t60 ?? Math.min(4, 1.2 + 220 / f);
  const brightness = opts.brightness ?? 0.7;
  const amplitude = opts.amplitude ?? 0.8;
  const rand = mulberry32(opts.seed ?? Math.round(f * 1000));

  const length = Math.floor(sr * duration);
  const out = new Float32Array(length);

  const period = sr / f;
  // Averaging filter adds 0.5 samples of delay; all-pass supplies the fraction.
  const N = Math.floor(period - 0.6);
  const d = period - 0.5 - N; // in [0.1, 1.1)
  const C = (1 - d) / (1 + d);
  const g = Math.pow(10, -3 / (f * t60));

  // Excitation: one period of noise, smoothed for a softer pick attack.
  let prev = 0;
  const smooth = 1 - brightness * 0.8;
  for (let i = 0; i <= N && i < length; i++) {
    const n = rand() * 2 - 1;
    prev = prev * smooth + n * (1 - smooth);
    out[i] = prev;
  }
  // Remove DC from the excitation so the note does not thump.
  let mean = 0;
  for (let i = 0; i <= N && i < length; i++) mean += out[i];
  mean /= N + 1;
  for (let i = 0; i <= N && i < length; i++) out[i] -= mean;

  let apIn1 = 0;
  let apOut1 = 0;
  for (let n = N + 1; n < length; n++) {
    const a = out[n - N];
    const b = out[n - N - 1];
    const x = g * 0.5 * (a + b);
    const y = C * x + apIn1 - C * apOut1;
    apIn1 = x;
    apOut1 = y;
    out[n] = y;
  }

  // Normalise and apply a short fade-in and fade-out to avoid clicks.
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const k = peak > 0 ? amplitude / peak : 0;
  const fadeIn = Math.floor(sr * 0.002);
  const fadeOut = Math.floor(sr * 0.05);
  for (let i = 0; i < length; i++) {
    let env = 1;
    if (i < fadeIn) env = i / fadeIn;
    if (i > length - fadeOut) env = (length - i) / fadeOut;
    out[i] *= k * env;
  }
  return out;
}

/** Mix a pluck into a longer buffer at a given start time (seconds). */
export function mixInto(target: Float32Array, source: Float32Array, startSec: number, sampleRate: number, gain = 1): void {
  const start = Math.floor(startSec * sampleRate);
  for (let i = 0; i < source.length && start + i < target.length; i++) {
    if (start + i >= 0) target[start + i] += source[i] * gain;
  }
}
