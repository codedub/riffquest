import { describe, expect, it } from "vitest";
import { CHORDS, CHORD_IDS, chordStrings, mutedStrings, shapeMatchesChord, type ChordId } from "@/lib/music/chords";
import { chromaFromSignal, judgeChord } from "@/lib/audio/chroma";
import { synthesizePluck, mixInto } from "@/lib/audio/synth";
import { midiToFrequency } from "@/lib/music/notes";
import { addNoise } from "./helpers";

const SR = 48000;

/** Simulated down-strum: each sounding string plucked 15 ms after the previous. */
function strum(id: ChordId, opts: { skip?: number[]; extra?: number[]; seed?: number } = {}): Float32Array {
  const out = new Float32Array(SR);
  chordStrings(CHORDS[id]).forEach((s, i) => {
    if (opts.skip?.includes(s.string)) return;
    mixInto(out, synthesizePluck({ frequency: midiToFrequency(s.midi), sampleRate: SR, durationSec: 0.9, amplitude: 0.3, seed: (opts.seed ?? 1) * 10 + i }), 0.05 + i * 0.015, SR);
  });
  for (const m of opts.extra ?? []) mixInto(out, synthesizePluck({ frequency: midiToFrequency(m), sampleRate: SR, durationSec: 0.9, amplitude: 0.3 }), 0.05, SR);
  return addNoise(out, 0.003);
}

const windowAfterStrum = (sig: Float32Array) => sig.subarray(Math.floor(SR * 0.25), Math.floor(SR * 0.25) + 8192);

describe("chord shapes", () => {
  it("every shape only sounds notes of its chord", () => {
    for (const id of CHORD_IDS) expect(shapeMatchesChord(CHORDS[id]), id).toBe(true);
  });
  it("muted strings are as taught", () => {
    expect(mutedStrings(CHORDS.C)).toEqual([6]);
    expect(mutedStrings(CHORDS.D)).toEqual([6, 5]);
    expect(chordStrings(CHORDS.Em).length).toBe(6);
  });
});

describe("chord check (simulated strums)", () => {
  for (const id of CHORD_IDS) {
    it(`recognises a clean ${id} strum`, () => {
      const v = judgeChord(chromaFromSignal(windowAfterStrum(strum(id)), SR), id);
      expect(v.best, `${id} best=${v.best} sim=${v.similarity.toFixed(3)}`).toBe(id);
      expect(v.pass).toBe(true);
    });
  }
  it("rejects the wrong chord", () => {
    const pairs: [ChordId, ChordId][] = [["C", "Em"], ["G", "Am"], ["D", "E"], ["Em", "A"], ["Am", "D"], ["E5", "A5"], ["G5", "D5"], ["Dm", "D"]];
    for (const [played, target] of pairs) {
      const v = judgeChord(chromaFromSignal(windowAfterStrum(strum(played)), SR), target);
      expect(v.pass, `${played} played, ${target} expected`).toBe(false);
    }
  });
  it("tells major from minor (E vs Em)", () => {
    expect(judgeChord(chromaFromSignal(windowAfterStrum(strum("E")), SR), "Em").pass).toBe(false);
    expect(judgeChord(chromaFromSignal(windowAfterStrum(strum("Em")), SR), "E").pass).toBe(false);
  });
  it("still accepts a strum with one string missed", () => {
    expect(judgeChord(chromaFromSignal(windowAfterStrum(strum("G", { skip: [1] })), SR), "G").pass).toBe(true);
    expect(judgeChord(chromaFromSignal(windowAfterStrum(strum("Em", { skip: [6] })), SR), "Em").pass).toBe(true);
  });
  it("only compares against the chords on offer", () => {
    const v = judgeChord(chromaFromSignal(windowAfterStrum(strum("C")), SR), "C", ["C", "G"]);
    expect(v.pass).toBe(true);
  });
});
