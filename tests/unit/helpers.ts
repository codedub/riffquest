/** Deterministic test signal generators. All signals are simulated, not recordings. */

export function sine(freq: number, sr: number, seconds: number, amp = 0.5, phase = 0): Float32Array {
  const n = Math.floor(sr * seconds);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin(2 * Math.PI * freq * (i / sr) + phase);
  return out;
}

/** Harmonic series with given relative amplitudes (index 0 = fundamental). */
export function harmonic(freq: number, sr: number, seconds: number, amps: number[]): Float32Array {
  const n = Math.floor(sr * seconds);
  const out = new Float32Array(n);
  amps.forEach((a, h) => {
    const f = freq * (h + 1);
    for (let i = 0; i < n; i++) out[i] += a * Math.sin(2 * Math.PI * f * (i / sr) + h * 0.7);
  });
  return out;
}

export function addNoise(signal: Float32Array, amp: number, seed = 1): Float32Array {
  let s = seed;
  const out = new Float32Array(signal.length);
  for (let i = 0; i < signal.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    out[i] = signal[i] + amp * ((s / 4294967296) * 2 - 1);
  }
  return out;
}

export function tail(signal: Float32Array, n: number): Float32Array {
  return signal.subarray(signal.length - n);
}

export function cents(a: number, b: number): number {
  return 1200 * Math.log2(a / b);
}
