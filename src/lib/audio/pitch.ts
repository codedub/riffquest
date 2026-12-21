/**
 * McLeod Pitch Method (MPM) monophonic pitch detector.
 *
 * Reference: P. McLeod & G. Wyvill, "A Smarter Way to Find Pitch", ICMC 2005.
 *
 * The normalised square difference function (NSDF) is computed with an FFT-based
 * autocorrelation (O(N log N)) so the detector is cheap enough to run 60-100
 * times per second on a tablet. Pure TypeScript with no DOM dependencies, so it
 * runs identically in the browser, an AudioWorklet, a Web Worker or Node tests.
 */

export interface PitchResult {
  /** Detected fundamental in Hz. */
  frequency: number;
  /** NSDF peak height, 0..1. Higher means a cleaner, more periodic signal. */
  clarity: number;
}

export interface PitchDetectorOptions {
  sampleRate: number;
  /** Analysis window length in samples. 2048 is ~43 ms at 48 kHz. */
  windowSize?: number;
  /** Lowest frequency to report. Guitar low E is 82.4 Hz; Drop D is 73.4 Hz. */
  minFrequency?: number;
  /** Highest frequency to report. High E fret 17 is ~880 Hz. */
  maxFrequency?: number;
  /** MPM "k" constant: choose the first key maximum above cutoff * highest maximum. */
  cutoff?: number;
  /** Ignore frames whose highest NSDF maximum is below this. */
  minClarity?: number;
}

export function rms(buffer: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i];
  return Math.sqrt(sum / buffer.length);
}

export function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** In-place iterative radix-2 complex FFT. inverse=true computes the unscaled inverse. */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  // Bit reversal
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cRe = 1;
      let cIm = 0;
      for (let k = 0; k < half; k++) {
        const aRe = re[i + k];
        const aIm = im[i + k];
        const bRe = re[i + k + half] * cRe - im[i + k + half] * cIm;
        const bIm = re[i + k + half] * cIm + im[i + k + half] * cRe;
        re[i + k] = aRe + bRe;
        im[i + k] = aIm + bIm;
        re[i + k + half] = aRe - bRe;
        im[i + k + half] = aIm - bIm;
        const nRe = cRe * wRe - cIm * wIm;
        cIm = cRe * wIm + cIm * wRe;
        cRe = nRe;
      }
    }
  }
}

export class McLeodPitchDetector {
  readonly sampleRate: number;
  readonly windowSize: number;
  readonly minFrequency: number;
  readonly maxFrequency: number;
  readonly cutoff: number;
  readonly minClarity: number;

  private readonly fftSize: number;
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  readonly nsdf: Float64Array;
  private readonly minLag: number;
  private readonly maxLag: number;

  constructor(opts: PitchDetectorOptions) {
    this.sampleRate = opts.sampleRate;
    this.windowSize = opts.windowSize ?? 2048;
    this.minFrequency = opts.minFrequency ?? 65;
    this.maxFrequency = opts.maxFrequency ?? 900;
    this.cutoff = opts.cutoff ?? 0.93;
    this.minClarity = opts.minClarity ?? 0.6;
    this.fftSize = nextPowerOfTwo(this.windowSize * 2);
    this.re = new Float64Array(this.fftSize);
    this.im = new Float64Array(this.fftSize);
    this.nsdf = new Float64Array(this.windowSize);
    this.minLag = Math.max(2, Math.floor(this.sampleRate / this.maxFrequency));
    this.maxLag = Math.min(this.windowSize - 2, Math.ceil(this.sampleRate / this.minFrequency));
  }

  /**
   * Detect the fundamental of the most recent `windowSize` samples of `input`.
   * Returns null for silence, noise or anything outside the configured range.
   */
  detect(input: Float32Array): PitchResult | null {
    const W = this.windowSize;
    const offset = input.length - W;
    if (offset < 0) throw new Error(`Buffer shorter than window (${input.length} < ${W})`);
    const { re, im, nsdf } = this;

    // Remove DC and load into FFT buffers (zero padded to avoid circular wrap)
    let mean = 0;
    for (let i = 0; i < W; i++) mean += input[offset + i];
    mean /= W;
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < W; i++) re[i] = input[offset + i] - mean;

    // m'(0) = 2 * sum(x^2)
    let m = 0;
    for (let i = 0; i < W; i++) m += re[i] * re[i];
    if (m < 1e-10) return null;
    m *= 2;

    // Keep a copy of x for the incremental m'(tau) update
    const x = this.copyX ?? (this.copyX = new Float64Array(W));
    for (let i = 0; i < W; i++) x[i] = re[i];

    // Autocorrelation r(tau) = IFFT(|FFT(x)|^2)
    fft(re, im, false);
    for (let i = 0; i < this.fftSize; i++) {
      re[i] = re[i] * re[i] + im[i] * im[i];
      im[i] = 0;
    }
    fft(re, im, true);
    const scale = 1 / this.fftSize;

    // NSDF n(tau) = 2 r(tau) / m'(tau)
    const limit = Math.min(W - 1, this.maxLag + 2);
    nsdf[0] = 1;
    for (let tau = 1; tau <= limit; tau++) {
      m -= x[tau - 1] * x[tau - 1] + x[W - tau] * x[W - tau];
      nsdf[tau] = m > 1e-12 ? (2 * re[tau] * scale) / m : 0;
    }

    // Peak picking: key maxima between positive-going and negative-going zero crossings
    let pos = 1;
    while (pos < limit && nsdf[pos] > 0) pos++; // skip the lobe around lag 0
    const peaks: number[] = [];
    let highest = 0;
    while (pos < limit) {
      while (pos < limit && nsdf[pos] <= 0) pos++;
      let maxPos = -1;
      let maxVal = -Infinity;
      while (pos < limit && nsdf[pos] > 0) {
        if (nsdf[pos] > maxVal) {
          maxVal = nsdf[pos];
          maxPos = pos;
        }
        pos++;
      }
      if (maxPos > 0 && maxPos >= this.minLag && maxPos <= this.maxLag) {
        peaks.push(maxPos);
        if (maxVal > highest) highest = maxVal;
      }
    }
    if (peaks.length === 0 || highest < this.minClarity) return null;

    const threshold = this.cutoff * highest;
    for (const p of peaks) {
      if (nsdf[p] >= threshold) {
        const a = nsdf[p - 1];
        const b = nsdf[p];
        const c = nsdf[p + 1];
        const denom = a - 2 * b + c;
        const delta = denom !== 0 ? (0.5 * (a - c)) / denom : 0;
        const tau = p + delta;
        const clarity = Math.min(1, b - 0.25 * (a - c) * delta);
        const frequency = this.sampleRate / tau;
        if (frequency < this.minFrequency || frequency > this.maxFrequency) return null;
        return { frequency, clarity };
      }
    }
    return null;
  }

  private copyX?: Float64Array;
}

/**
 * Brightness of the most recent ~20 ms: level of the sample-to-sample change
 * relative to the level itself. A pick or pluck starts with a short bright
 * click; a note that is simply ringing, swelling or wobbling does not. Used to
 * tell a real new pick from a ringing string getting louder.
 */
export function brightness(frame: Float32Array, tail = 1024): number {
  const start = Math.max(1, frame.length - tail);
  let d = 0;
  let e = 0;
  for (let i = start; i < frame.length; i++) {
    const x = frame[i];
    const dx = x - frame[i - 1];
    d += dx * dx;
    e += x * x;
  }
  return Math.sqrt(d / (e + 1e-12));
}
