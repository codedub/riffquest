import { describe, expect, it } from "vitest";
import { centsBetween, centsOffNearest, frequencyToMidi, midiToFrequency, noteName, notesMatch, parseNoteName } from "@/lib/music/notes";
import { TUNINGS, fretToFrequency, fretToMidi, fretWireFraction, positionsForMidi, stringLabel } from "@/lib/music/guitar";

describe("note to frequency", () => {
  it("matches the standard tuning reference frequencies from the brief", () => {
    const expected: [string, number][] = [["E2", 82.41], ["A2", 110.0], ["D3", 146.83], ["G3", 196.0], ["B3", 246.94], ["E4", 329.63]];
    for (const [name, hz] of expected) expect(midiToFrequency(parseNoteName(name))).toBeCloseTo(hz, 2);
  });
  it("A4 = 440 Hz = MIDI 69", () => {
    expect(midiToFrequency(69)).toBe(440);
    expect(frequencyToMidi(440)).toBe(69);
  });
  it("names notes with octaves", () => {
    expect(noteName(40)).toBe("E2");
    expect(noteName(61)).toBe("C#4");
    expect(parseNoteName("Bb3")).toBe(58);
  });
  it("measures cents", () => {
    expect(centsBetween(440 * Math.pow(2, 1 / 1200 * 10), 440)).toBeCloseTo(10, 6);
    const r = centsOffNearest(112);
    expect(r.midi).toBe(45);
    expect(r.cents).toBeCloseTo(31.2, 0);
  });
  it("octave-forgiving match", () => {
    expect(notesMatch(52, 40, true)).toBe(true);
    expect(notesMatch(52, 40, false)).toBe(false);
    expect(notesMatch(41, 40, true)).toBe(false);
  });
});

describe("guitar string and fret mapping", () => {
  const std = TUNINGS.standard;
  it("numbers strings 1 (high e) to 6 (low E)", () => {
    expect(fretToMidi(std, 1, 0)).toBe(64);
    expect(fretToMidi(std, 6, 0)).toBe(40);
    expect(stringLabel(std, 1)).toBe("e");
    expect(stringLabel(std, 6)).toBe("E");
  });
  it("fret 5 equals the next open string except G→B (fret 4)", () => {
    expect(fretToMidi(std, 6, 5)).toBe(fretToMidi(std, 5, 0));
    expect(fretToMidi(std, 5, 5)).toBe(fretToMidi(std, 4, 0));
    expect(fretToMidi(std, 4, 5)).toBe(fretToMidi(std, 3, 0));
    expect(fretToMidi(std, 3, 4)).toBe(fretToMidi(std, 2, 0));
    expect(fretToMidi(std, 2, 5)).toBe(fretToMidi(std, 1, 0));
  });
  it("12th fret is exactly one octave", () => {
    for (const s of [1, 2, 3, 4, 5, 6] as const) expect(fretToFrequency(std, s, 12)).toBeCloseTo(2 * fretToFrequency(std, s, 0), 6);
  });
  it("A string fret 5 is D3 at 146.83 Hz", () => {
    expect(fretToFrequency(std, 5, 5)).toBeCloseTo(146.83, 2);
  });
  it("drop D lowers only string 6 by a tone", () => {
    expect(fretToMidi(TUNINGS.dropD, 6, 0)).toBe(38);
    expect(TUNINGS.dropD.strings.slice(0, 5)).toEqual(std.strings.slice(0, 5));
  });
  it("finds every position of a note", () => {
    const pos = positionsForMidi(std, 64, 15); // E4
    expect(pos).toEqual([
      { string: 1, fret: 0 }, { string: 2, fret: 5 }, { string: 3, fret: 9 }, { string: 4, fret: 14 },
    ]);
  });
  it("uses real fret spacing (12th fret is at half the scale length)", () => {
    // On a full 24-fret view the 12th fret wire sits at 2/3 of the drawn length
    expect(fretWireFraction(12, 24)).toBeCloseTo(0.5 / 0.75, 6);
    expect(fretWireFraction(15, 15)).toBeCloseTo(1, 9);
    expect(fretWireFraction(1, 15) - fretWireFraction(0, 15)).toBeGreaterThan(fretWireFraction(15, 15) - fretWireFraction(14, 15));
  });
  it("rejects invalid frets", () => {
    expect(() => fretToMidi(std, 1, -1)).toThrow();
    expect(() => fretToMidi(std, 1, 1.5)).toThrow();
  });
});
