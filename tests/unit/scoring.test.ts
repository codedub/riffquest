import { describe, expect, it } from "vitest";
import { PlayAlongSession, WaitModeSession, comboMultiplier, judgeTiming, starsForPlayAlong, starsForWait, suggestTempo, xpForRun } from "@/lib/game/scoring";
import { RIFFS } from "@/content/riffs";
import { buildTimeline } from "@/lib/lesson/timeline";

const stomp = RIFFS.find((r) => r.id === "robot-stomp")!;
const notes = buildTimeline(stomp).notes;

describe("timing judgement", () => {
  it("uses symmetric windows", () => {
    expect(judgeTiming(0)).toBe("perfect");
    expect(judgeTiming(-50)).toBe("perfect");
    expect(judgeTiming(80)).toBe("great");
    expect(judgeTiming(-150)).toBe("good");
    expect(judgeTiming(400)).toBe("miss");
  });
  it("combo multiplier caps at x4", () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(8)).toBe(2);
    expect(comboMultiplier(100)).toBe(4);
  });
});

describe("Wait for Me", () => {
  it("perfect run earns 3 stars", () => {
    const s = new WaitModeSession(notes, true);
    for (const n of notes) expect(s.submit(n.midi).result).toBe("correct");
    expect(s.finished).toBe(true);
    const r = s.result(80, false);
    expect(r.accuracy).toBe(1);
    expect(r.stars).toBe(3);
  });
  it("wrong notes lower first-try accuracy but never block progress", () => {
    const s = new WaitModeSession(notes, true);
    notes.forEach((n, i) => {
      if (i % 4 === 0) expect(s.submit(n.midi + 1).result).toBe("wrong");
      s.submit(n.midi);
    });
    const r = s.result(80, false);
    expect(r.wrongAttempts).toBe(5);
    expect(r.accuracy).toBeCloseTo(14 / 19, 5);
    expect(r.stars).toBe(2);
  });
  it("hearing the previous note again is not a mistake", () => {
    const s = new WaitModeSession(notes, true);
    s.submit(notes[0].midi);
    if (notes[1].midi !== notes[0].midi) expect(s.submit(notes[0].midi).result).toBe("ignored");
    notes.slice(1).forEach((n) => s.submit(n.midi));
    expect(s.result(80, false).wrongAttempts).toBe(0);
  });
  it("one slip on a normal riff still earns three stars", () => {
    const s = new WaitModeSession(notes, true);
    notes.forEach((n, i) => {
      if (i === 2) s.submit(n.midi + 1);
      s.submit(n.midi);
    });
    expect(s.result(80, false).stars).toBe(3);
  });
  it("legato wrong notes are ignored, not punished", () => {
    const s = new WaitModeSession(notes, true);
    expect(s.submit(notes[0].midi + 3, "legato").result).toBe("ignored");
    expect(s.wrongAttempts).toBe(0);
  });
  it("accepts octave errors unless strict", () => {
    expect(new WaitModeSession(notes, true).submit(notes[0].midi + 12).result).toBe("correct");
    expect(new WaitModeSession(notes, false).submit(notes[0].midi + 12).result).toBe("wrong");
  });
  it("self-check (no microphone) never counts as a mistake", () => {
    const s = new WaitModeSession(notes, true);
    notes.forEach(() => s.selfCheck());
    const r = s.result(80, false);
    expect(r.selfCheck).toBe(true);
    expect(r.stars).toBe(1);
    expect(r.wrongAttempts).toBe(0);
  });
});

describe("Play Along", () => {
  const bpm = 80; // 750 ms per beat
  it("hits on time score perfect and build combo", () => {
    const s = new PlayAlongSession(notes, bpm, true);
    notes.forEach((n, i) => {
      const hit = s.submit(n.midi, s.noteTime(i) + 10);
      expect(hit).not.toBe("wrong");
      expect(hit && hit !== "wrong" && hit.judgement).toBe("perfect");
    });
    const r = s.result(40, 140, false);
    expect(r.accuracy).toBe(1);
    expect(r.stars).toBe(3);
    expect(r.judgements.perfect).toBe(notes.length);
    expect(r.score).toBeGreaterThan(notes.length * 100);
  });
  it("late notes are judged by offset", () => {
    const s = new PlayAlongSession(notes, bpm, true);
    const hit = s.submit(notes[0].midi, s.noteTime(0) + 90);
    expect(hit !== "wrong" && hit?.judgement).toBe("great");
  });
  it("matches a repeated pitch to the nearest due note", () => {
    const s = new PlayAlongSession(notes, bpm, true);
    const hit = s.submit(45, s.noteTime(1) - 20); // notes 0 and 1 are both A2
    expect(hit !== "wrong" && hit?.noteIndex).toBe(1);
  });
  it("misses unplayed notes when the window passes", () => {
    const s = new PlayAlongSession(notes, bpm, true);
    expect(s.tick(s.noteTime(2) + 300)).toEqual([0, 1, 2]);
    expect(s.stateOf(0)).toBe("missed");
  });
  it("wrong pitch while a note is due breaks the streak", () => {
    const s = new PlayAlongSession(notes, bpm, true);
    s.submit(notes[0].midi, s.noteTime(0));
    expect(s.submit(notes[1].midi + 2, s.noteTime(1))).toBe("wrong");
    expect(s.streak).toBe(0);
  });
  it("offset start supports a count-in", () => {
    const s = new PlayAlongSession(notes, bpm, true, 3000);
    expect(s.noteTime(0)).toBe(3000);
    expect(s.noteTime(1)).toBe(3750);
  });
});

describe("stars, XP and tempo advice", () => {
  it("star thresholds", () => {
    expect(starsForWait(0.85)).toBe(3);
    expect(starsForWait(0.7)).toBe(2);
    expect(starsForWait(0.1)).toBe(1);
    expect(starsForWait(0.8, 8, 7)).toBe(3); // one slip in eight notes
    expect(starsForPlayAlong(0.9, 0.6)).toBe(3);
    expect(starsForPlayAlong(0.9, 0.4)).toBe(2);
    expect(starsForPlayAlong(0.7, 0)).toBe(2);
    expect(starsForPlayAlong(0.45, 1)).toBe(1);
    expect(starsForPlayAlong(0.3, 1)).toBe(0);
  });
  it("XP rises with stars and challenge tempo", () => {
    expect(xpForRun(3, 20, false)).toBeGreaterThan(xpForRun(1, 20, false));
    expect(xpForRun(3, 20, true)).toBe(xpForRun(3, 20, false) + 15);
  });
  it("suggests slowing down after a rough run and speeding up after a clean one", () => {
    expect(suggestTempo(0.5, 80, 40, 140)?.bpm).toBe(70);
    expect(suggestTempo(0.95, 80, 40, 140)?.bpm).toBe(90);
    expect(suggestTempo(0.75, 80, 40, 140)).toBeNull();
    expect(suggestTempo(0.5, 40, 40, 140)).toBeNull();
  });
});
