import { describe, expect, it } from "vitest";
import { McLeodPitchDetector, fft, rms } from "@/lib/audio/pitch";
import { synthesizePluck } from "@/lib/audio/synth";
import { TUNINGS, fretToFrequency, type StringNumber } from "@/lib/music/guitar";
import { addNoise, cents, harmonic, sine, tail } from "./helpers";

const RATES = [44100, 48000];
const W = 2048;

describe("FFT", () => {
  it("round-trips a signal", () => {
    const n = 64;
    const re = new Float64Array(n).map((_, i) => Math.sin(i * 0.3) + 0.2 * Math.cos(i));
    const orig = Float64Array.from(re);
    const im = new Float64Array(n);
    fft(re, im, false);
    fft(re, im, true);
    for (let i = 0; i < n; i++) expect(re[i] / n).toBeCloseTo(orig[i], 9);
  });
});

describe("McLeod pitch detector — simulated signals", () => {
  for (const sr of RATES) {
    const det = new McLeodPitchDetector({ sampleRate: sr, windowSize: W });

    it(`detects every open string as a pure tone within 2 cents @${sr}`, () => {
      for (const midi of TUNINGS.standard.strings) {
        const f = 440 * Math.pow(2, (midi - 69) / 12);
        const r = det.detect(tail(sine(f, sr, 0.2), W));
        expect(r).not.toBeNull();
        expect(Math.abs(cents(r!.frequency, f))).toBeLessThan(2);
        expect(r!.clarity).toBeGreaterThan(0.95);
      }
    });

    it(`detects every fret 0–15 on every string within 3 cents (harmonic-rich tone) @${sr}`, () => {
      for (const s of [1, 2, 3, 4, 5, 6] as StringNumber[]) {
        for (let fret = 0; fret <= 15; fret++) {
          const f = fretToFrequency(TUNINGS.standard, s, fret);
          const sig = harmonic(f, sr, 0.2, [1, 0.6, 0.4, 0.25, 0.15]);
          const r = det.detect(tail(sig, W));
          expect(r, `string ${s} fret ${fret}`).not.toBeNull();
          expect(Math.abs(cents(r!.frequency, f)), `string ${s} fret ${fret}`).toBeLessThan(3);
        }
      }
    });
  }

  const sr = 48000;
  const det = new McLeodPitchDetector({ sampleRate: sr, windowSize: W });

  it("finds the fundamental of a low E whose 2nd harmonic is louder (no octave jump)", () => {
    const f = 82.41;
    const r = det.detect(tail(harmonic(f, sr, 0.2, [0.3, 1, 0.7, 0.4, 0.3, 0.2]), W));
    expect(r).not.toBeNull();
    expect(Math.abs(cents(r!.frequency, f))).toBeLessThan(5);
  });

  it("finds a missing fundamental (phone mic roll-off) on the low E string", () => {
    const f = 82.41;
    const r = det.detect(tail(harmonic(f, sr, 0.2, [0, 1, 0.8, 0.5, 0.3]), W));
    expect(r).not.toBeNull();
    expect(Math.abs(cents(r!.frequency, f))).toBeLessThan(5);
  });

  it("tolerates background noise at roughly 20 dB SNR", () => {
    const f = 196.0;
    const noisy = addNoise(sine(f, sr, 0.2, 0.3), 0.03);
    const r = det.detect(tail(noisy, W));
    expect(r).not.toBeNull();
    expect(Math.abs(cents(r!.frequency, f))).toBeLessThan(5);
  });

  it("returns null for silence and for white noise", () => {
    expect(det.detect(new Float32Array(W))).toBeNull();
    const noise = addNoise(new Float32Array(W), 0.3, 7);
    const r = det.detect(noise);
    expect(r === null || r.clarity < 0.8).toBe(true);
  });

  it("detects Drop D low string (73.42 Hz)", () => {
    const f = 73.42;
    const r = det.detect(tail(harmonic(f, sr, 0.2, [1, 0.7, 0.4]), W));
    expect(r).not.toBeNull();
    expect(Math.abs(cents(r!.frequency, f))).toBeLessThan(3);
  });

  it("detects synthesised plucked strings (Karplus-Strong) across the neck", () => {
    for (const s of [1, 2, 3, 4, 5, 6] as StringNumber[]) {
      for (const fret of [0, 3, 5, 7, 12]) {
        const f = fretToFrequency(TUNINGS.standard, s, fret);
        const pluck = synthesizePluck({ frequency: f, sampleRate: sr, durationSec: 0.5 });
        const window = pluck.subarray(Math.floor(sr * 0.15), Math.floor(sr * 0.15) + W);
        const r = det.detect(window);
        expect(r, `string ${s} fret ${fret}`).not.toBeNull();
        expect(Math.abs(cents(r!.frequency, f)), `string ${s} fret ${fret}`).toBeLessThan(4);
      }
    }
  });

  it("computes RMS", () => {
    expect(rms(sine(100, sr, 1, 1))).toBeCloseTo(Math.SQRT1_2, 2);
  });
});
