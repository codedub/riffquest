/**
 * Chord checking by pitch-class profile ("chroma").
 *
 * A strum is a mix of several notes, which monophonic pitch detection cannot
 * untangle. Instead the spectrum is folded into 12 pitch classes and compared
 * with the profile the target shape should produce (its notes plus their
 * natural harmonics). This answers "did that sound like the chord we asked
 * for?" among the chords the player knows. It cannot say which physical string
 * was played or catch one wrong string reliably: the string-by-string check
 * does that.
 */
import { fft, nextPowerOfTwo } from "./pitch";
import { chordStrings, CHORDS, type ChordId } from "../music/chords";

export const CHROMA_MIN_HZ = 70;
export const CHROMA_MAX_HZ = 1400;

export function chromaFromSignal(signal: Float32Array, sampleRate: number): Float64Array {
  const n = nextPowerOfTwo(signal.length);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < signal.length; i++) re[i] = signal[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (signal.length - 1)));
  fft(re, im, false);
  const chroma = new Float64Array(12);
  const lo = Math.ceil((CHROMA_MIN_HZ * n) / sampleRate);
  const hi = Math.min(n / 2 - 1, Math.floor((CHROMA_MAX_HZ * n) / sampleRate));
  for (let k = lo; k <= hi; k++) {
    const f = (k * sampleRate) / n;
    const mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
    const midi = 69 + 12 * Math.log2(f / 440);
    const pc = ((Math.round(midi) % 12) + 12) % 12;
    // Weight by closeness to the semitone centre to reduce leakage between neighbours
    const w = 1 - Math.min(1, Math.abs(midi - Math.round(midi)) * 2) * 0.6;
    chroma[pc] += Math.sqrt(mag) * w;
  }
  return normalise(chroma);
}

function normalise(v: Float64Array): Float64Array {
  let s = 0;
  for (const x of v) s += x * x;
  const n = Math.sqrt(s) || 1;
  return v.map((x) => x / n);
}

/**
 * Pearson correlation of two profiles. Centring first stresses which pitch
 * classes are present versus absent, which separates chords sharing two notes
 * (E vs Em, C vs Em) far better than plain cosine similarity.
 */
export function cosine(a: Float64Array, b: Float64Array): number {
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < 12; i++) {
    ma += a[i] / 12;
    mb += b[i] / 12;
  }
  let s = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < 12; i++) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    s += x * y;
    na += x * x;
    nb += y * y;
  }
  return s / (Math.sqrt(na * nb) || 1);
}

/** Expected profile for a shape: each sounding note plus decaying harmonics. */
export function chordTemplate(id: ChordId): Float64Array {
  const t = new Float64Array(12);
  for (const s of chordStrings(CHORDS[id])) {
    for (let h = 1; h <= 6; h++) {
      const f = 440 * Math.pow(2, (s.midi - 69) / 12) * h;
      if (f > CHROMA_MAX_HZ) break;
      const pc = ((Math.round(s.midi + 12 * Math.log2(h)) % 12) + 12) % 12;
      t[pc] += Math.sqrt(1 / h);
    }
  }
  return normalise(t);
}

const TEMPLATES = new Map<ChordId, Float64Array>();
function template(id: ChordId) {
  if (!TEMPLATES.has(id)) TEMPLATES.set(id, chordTemplate(id));
  return TEMPLATES.get(id)!;
}

export interface ChordVerdict {
  target: ChordId;
  similarity: number;
  best: ChordId;
  bestSimilarity: number;
  pass: boolean;
}

export const PASS_SIMILARITY = 0.7;
export const MARGIN = 0.03;

/**
 * Pass if the strum matches the target well and no other chord in the
 * candidate set matches clearly better.
 */
/**
 * Default rivals: chords of the same kind. A power chord is a subset of the
 * major and minor shapes, so comparing across kinds would punish a good strum.
 */
export function defaultCandidates(target: ChordId): ChordId[] {
  const g = CHORDS[target].group ?? "open";
  return (Object.keys(CHORDS) as ChordId[]).filter((c) => {
    const cg = CHORDS[c].group ?? "open";
    return g === "power" ? cg === "power" : cg !== "power";
  });
}

export function judgeChord(chroma: Float64Array, target: ChordId, candidates: ChordId[] = defaultCandidates(target)): ChordVerdict {
  let best: ChordId = target;
  let bestSim = -1;
  for (const c of new Set([...candidates, target])) {
    if (c !== target && CHORDS[c].pcs.length === CHORDS[target].pcs.length && CHORDS[c].pcs.every((p) => CHORDS[target].pcs.includes(p))) continue; // same notes, other shape
    const sim = cosine(chroma, template(c));
    if (sim > bestSim) {
      bestSim = sim;
      best = c;
    }
  }
  const similarity = cosine(chroma, template(target));
  return { target, similarity, best, bestSimilarity: bestSim, pass: similarity >= PASS_SIMILARITY && similarity >= bestSim - MARGIN };
}
