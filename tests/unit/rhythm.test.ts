import { describe, expect, it } from "vitest";
import { PATTERNS, rhythmHeroRound, rhythmRound } from "@/lib/game/rhythm";
import { StrumDetector, lowpass } from "@/lib/audio/tracker";
import { PlayAlongSession } from "@/lib/game/scoring";
import { synthesizePluck, mixInto } from "@/lib/audio/synth";
import { CHORDS, chordStrings } from "@/lib/music/chords";
import { midiToFrequency } from "@/lib/music/notes";
import { rms } from "@/lib/audio/pitch";
import { addNoise } from "./helpers";

const SR = 48000;

function strums(times: number[], seconds: number): Float32Array {
  const out = new Float32Array(Math.floor(SR * seconds));
  const strings = chordStrings(CHORDS.G);
  times.forEach((t, k) =>
    strings.forEach((s, i) => mixInto(out, synthesizePluck({ frequency: midiToFrequency(s.midi), sampleRate: SR, durationSec: 0.8, amplitude: 0.12, seed: k * 7 + i }), t + i * 0.008, SR)),
  );
  return out;
}

/** The app's beat tick: a short burst of high-passed noise (energy above 3 kHz). */
function ticks(times: number[], seconds: number): Float32Array {
  const out = new Float32Array(Math.floor(SR * seconds));
  let s = 99;
  for (const t of times) {
    const start = Math.floor(t * SR);
    let prev = 0;
    for (let i = 0; i < 1400 && start + i < out.length; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const n = (s / 4294967296) * 2 - 1;
      const hp = n - prev; // crude high-pass
      prev = n;
      out[start + i] += 0.6 * hp * Math.pow(1 - i / 1400, 4);
    }
  }
  return out;
}

function detect(signal: Float32Array): number[] {
  const low = lowpass(signal, SR, 600);
  const d = new StrumDetector(0.004);
  const hop = 480;
  const out: number[] = [];
  for (let end = 1024; end <= low.length; end += hop) {
    const t = (end / SR) * 1000;
    if (d.process(t, rms(low.subarray(end - 1024, end)))) out.push(t);
  }
  return out;
}

describe("strumming patterns", () => {
  it("every pattern fits in one 4/4 bar", () => {
    for (const p of Object.values(PATTERNS)) for (const h of p.hits) expect(h.beat).toBeLessThan(4);
  });
  it("rounds repeat patterns, carry chords per bar, and are ordered", () => {
    const r = rhythmRound(["campfire"], 2, ["G", "C"]);
    expect(r.length).toBe(12);
    expect(r[6].beat).toBe(4);
    expect(r[6].chord).toBe("C");
    r.forEach((h, i) => i && expect(h.beat).toBeGreaterThan(r[i - 1].beat));
  });
  it("Rhythm Hero rounds are 8 bars and reproducible", () => {
    expect(rhythmHeroRound(2, 5)).toEqual(rhythmHeroRound(2, 5));
    expect(Math.max(...rhythmHeroRound(3, 9).map((h) => h.beat))).toBeLessThan(32);
  });
});

describe("strum detection (simulated)", () => {
  const beatTimes = [0.5, 1.0, 1.5, 2.0, 2.25, 2.5, 3.0];
  it("finds every strum, including quick down-ups", () => {
    const hits = detect(addNoise(strums(beatTimes, 4), 0.002));
    expect(hits.length).toBe(beatTimes.length);
    hits.forEach((t, i) => expect(Math.abs(t - beatTimes[i] * 1000)).toBeLessThan(60)); // systematic delay is removed by timing calibration
  });
  it("ignores the app's own beat ticks", () => {
    expect(detect(addNoise(ticks([0.5, 1, 1.5, 2, 2.5], 3), 0.002)).length).toBe(0);
  });
  it("counts strums correctly while ticks play on top", () => {
    const mix = strums([0.5, 1.5, 2.5], 3.5);
    const t = ticks([0.5, 1, 1.5, 2, 2.5, 3], 3.5);
    for (let i = 0; i < mix.length; i++) mix[i] += t[i];
    expect(detect(mix).length).toBe(3);
  });
  it("scores strum timing with the Play Along windows", () => {
    const round = rhythmRound(["quarters"], 1);
    const s = new PlayAlongSession(round, 60, true);
    [10, 1040, 2090, 3300].forEach((t) => s.submit(0, t));
    s.tick(5000);
    const r = s.result(40, 140, false);
    expect(r.judgements).toMatchObject({ perfect: 2, great: 1, miss: 1 });
  });
});
