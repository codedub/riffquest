import { describe, expect, it } from "vitest";
import { DIFFICULTIES, generateRound, roundBeats } from "@/lib/game/arcade";

describe("Riff Runner round generator", () => {
  it("is deterministic for a seed", () => {
    expect(generateRound("hard", 42)).toEqual(generateRound("hard", 42));
    expect(generateRound("hard", 42)).not.toEqual(generateRound("hard", 43));
  });
  for (const d of DIFFICULTIES) {
    it(`${d.id}: stays inside the allowed strings and frets, in whole bars`, () => {
      for (let seed = 1; seed <= 30; seed++) {
        const notes = generateRound(d.id, seed);
        expect(notes.length).toBeGreaterThanOrEqual(d.phrases * 8);
        for (const n of notes) {
          expect(d.strings).toContain(n.string);
          expect(n.fret).toBeGreaterThanOrEqual(0);
          expect(n.fret).toBeLessThanOrEqual(d.maxFret);
        }
        expect(roundBeats(notes)).toBe(d.phrases * 8);
        notes.forEach((n, i) => i > 0 && expect(n.beat).toBeGreaterThan(notes[i - 1].beat));
      }
    });
  }
  it("easy rounds have one note per beat", () => {
    expect(generateRound("easy", 7).every((n) => n.beats === 1)).toBe(true);
  });
  it("hard rounds include quick notes", () => {
    expect(generateRound("hard", 7).some((n) => n.beats === 0.5)).toBe(true);
  });
});
