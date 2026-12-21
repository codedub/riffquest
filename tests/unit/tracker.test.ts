import { describe, expect, it } from "vitest";
import { analyseBuffer } from "@/lib/audio/offline";
import { synthesizePluck, mixInto } from "@/lib/audio/synth";
import { NoteTracker, gateFromNoiseFloor, noiseFloorFromSamples } from "@/lib/audio/tracker";
import { midiToFrequency } from "@/lib/music/notes";
import { addNoise, sine } from "./helpers";

const sr = 48000;

function riff(notes: { midi: number; at: number }[], seconds: number, noise = 0): Float32Array {
  const buf = new Float32Array(Math.floor(sr * seconds));
  for (const n of notes) {
    mixInto(buf, synthesizePluck({ frequency: midiToFrequency(n.midi), sampleRate: sr, durationSec: 1.5, amplitude: 0.6 }), n.at, sr);
  }
  return noise > 0 ? addNoise(buf, noise) : buf;
}

describe("NoteTracker — simulated plucks", () => {
  it("reports each pluck of a one-string riff once, with correct pitch and timing", () => {
    const seq = [45, 45, 48, 45, 50, 48, 47, 45]; // A2 A2 C3 A2 D3 C3 B2 A2
    const notes = seq.map((midi, i) => ({ midi, at: 0.3 + i * 0.4 }));
    const events = analyseBuffer(riff(notes, 4, 0.002), { sampleRate: sr });
    const attacks = events.filter((e) => e.kind === "attack");
    expect(attacks.map((e) => e.midi)).toEqual(seq);
    attacks.forEach((e, i) => {
      const offset = e.time - notes[i].at * 1000;
      expect(offset).toBeGreaterThanOrEqual(-5);
      expect(offset).toBeLessThan(40);
    });
  });

  it("scores a repeated note twice only when it is picked twice", () => {
    const notes = [
      { midi: 40, at: 0.2 },
      { midi: 40, at: 0.7 },
      { midi: 40, at: 1.2 },
    ];
    const attacks = analyseBuffer(riff(notes, 2.5), { sampleRate: sr }).filter((e) => e.kind === "attack");
    expect(attacks.length).toBe(3);
    expect(attacks.every((e) => e.midi === 40)).toBe(true);
  });

  it("does not re-score a single sustained note (anti-repeat)", () => {
    const sustained = sine(196, sr, 3, 0.3);
    const events = analyseBuffer(sustained, { sampleRate: sr });
    expect(events.length).toBe(1);
    expect(events[0].midi).toBe(55);
  });

  it("ignores background noise below the gate", () => {
    const quiet = addNoise(new Float32Array(sr * 2), 0.004);
    expect(analyseBuffer(quiet, { sampleRate: sr }).length).toBe(0);
  });

  it("reports a slide to a new note as a legato event", () => {
    // 1 s of A2 then an instant change to B2 at the same level (no new pick)
    const a = sine(110, sr, 1, 0.3);
    const b = sine(123.47, sr, 1, 0.3);
    const joined = new Float32Array(a.length + b.length);
    joined.set(a);
    joined.set(b, a.length);
    const events = analyseBuffer(joined, { sampleRate: sr });
    expect(events.map((e) => [e.kind, e.midi])).toEqual([
      ["attack", 45],
      ["legato", 47],
    ]);
  });

  it("ignores frames while the app's own audio is playing", () => {
    const t = new NoteTracker({ gate: 0.01 });
    for (let i = 0; i < 30; i++) {
      const ev = t.process({ time: i * 10, rms: 0.2, pitch: { frequency: 220, clarity: 0.99 }, suppressed: true });
      expect(ev).toBeNull();
    }
  });
});

describe("Gate and noise floor", () => {
  it("raises the gate as sensitivity falls", () => {
    expect(gateFromNoiseFloor(0.01, 0)).toBeGreaterThan(gateFromNoiseFloor(0.01, 1));
  });
  it("never drops below the minimum gate", () => {
    expect(gateFromNoiseFloor(0, 1)).toBeGreaterThan(0);
  });
  it("uses the 90th percentile of the samples", () => {
    const levels = Array.from({ length: 100 }, (_, i) => i / 1000);
    expect(noiseFloorFromSamples(levels)).toBeCloseTo(0.09, 5);
  });
});

describe("NoteTracker — one pick is one note (real-guitar behaviour, simulated)", () => {
  /** A pluck whose level swells and wobbles after the pick, as an acoustic guitar body does. */
  function wobblyPluck(midi: number, swell: number, rateHz: number): Float32Array {
    const p = synthesizePluck({ frequency: midiToFrequency(midi), sampleRate: sr, durationSec: 1.6, amplitude: 0.4 });
    for (let i = 0; i < p.length; i++) p[i] *= 1 + swell * Math.sin((2 * Math.PI * rateHz * i) / sr - Math.PI / 2) * Math.exp(-i / (sr * 0.5));
    return p;
  }
  it("does not count a second note when a ringing note swells or wobbles", () => {
    for (const [swell, rate] of [[0.6, 4], [0.7, 6], [0.5, 9], [0.8, 3]] as const) {
      const buf = new Float32Array(sr * 2);
      mixInto(buf, wobblyPluck(40, swell, rate), 0.2, sr);
      const attacks = analyseBuffer(addNoise(buf, 0.002), { sampleRate: sr }).filter((e) => e.kind === "attack");
      expect(attacks.map((e) => e.midi), `swell ${swell} at ${rate} Hz`).toEqual([40]);
    }
  });
  it("does not count a swell on a loud ringing note as a second pick", () => {
    // Level doubles over 60 ms with no pick click, well above the gate
    const p = synthesizePluck({ frequency: midiToFrequency(45), sampleRate: sr, durationSec: 1.6, amplitude: 0.3 });
    for (let i = 0; i < p.length; i++) p[i] *= 1 + 1.6 / (1 + Math.exp(-(i / sr - 0.3) * 90));
    const buf = new Float32Array(sr * 2);
    mixInto(buf, p, 0.2, sr);
    const attacks = analyseBuffer(addNoise(buf, 0.002), { sampleRate: sr }).filter((e) => e.kind === "attack");
    expect(attacks.map((e) => e.midi)).toEqual([45]);
  });
  it("a quiet re-pick of a faded note well above the gate still counts", () => {
    const buf = new Float32Array(sr * 4);
    mixInto(buf, synthesizePluck({ frequency: midiToFrequency(40), sampleRate: sr, durationSec: 1.2, amplitude: 0.5 }), 0.2, sr);
    mixInto(buf, synthesizePluck({ frequency: midiToFrequency(40), sampleRate: sr, durationSec: 1.2, amplitude: 0.15 }), 2.4, sr);
    const attacks = analyseBuffer(addNoise(buf, 0.002), { sampleRate: sr }).filter((e) => e.kind === "attack");
    expect(attacks.length).toBe(2);
  });
  it("still hears quick repeats of the same note (eighth notes at 150 BPM)", () => {
    const notes = Array.from({ length: 8 }, (_, i) => ({ midi: 40, at: 0.3 + i * 0.2 }));
    const attacks = analyseBuffer(riff(notes, 2.5, 0.002), { sampleRate: sr }).filter((e) => e.kind === "attack");
    expect(attacks.length).toBe(8);
  });
});
