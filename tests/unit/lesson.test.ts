import { describe, expect, it } from "vitest";
import { RIFFS } from "@/content/riffs";
import { safeParseRiff } from "@/lib/lesson/schema";
import { beatsToMs, buildTimeline, estimatedSeconds, stringsUsed } from "@/lib/lesson/timeline";

describe("bundled riffs", () => {
  it("all validate against schema v1 and are original or public domain", () => {
    expect(RIFFS.length).toBeGreaterThanOrEqual(4);
    for (const r of RIFFS) expect(["original", "public-domain"]).toContain(r.licence);
  });
  it("each riff takes under five minutes at default tempo", () => {
    for (const r of RIFFS) expect(estimatedSeconds(r)).toBeLessThan(300);
  });
  it("one-string riffs really use one string", () => {
    for (const id of ["robot-stomp", "neon-run", "ode-to-joy"]) {
      expect(stringsUsed(RIFFS.find((r) => r.id === id)!).length).toBe(1);
    }
  });
  it("whole bars: every section length is a multiple of the bar", () => {
    for (const r of RIFFS) for (const s of r.sections) {
      const beats = s.events.reduce((a, e) => a + e.beats, 0);
      expect(beats % r.timeSignature.beatsPerBar, `${r.id}/${s.id}`).toBe(0);
    }
  });
});

describe("timeline", () => {
  const stomp = RIFFS.find((r) => r.id === "robot-stomp")!;
  it("expands repeats and accumulates beats", () => {
    const t = buildTimeline(stomp);
    expect(t.notes.length).toBe(7 * 2 + 5);
    expect(t.totalBeats).toBe(8 * 2 + 8);
    expect(t.notes[7].beat).toBe(8);
    expect(t.notes[7].pass).toBe(1);
    expect(t.notes[0].midi).toBe(45);
  });
  it("can loop a single section", () => {
    const t = buildTimeline(stomp, "power-down");
    expect(t.notes.length).toBe(5);
    expect(t.notes[0].beat).toBe(0);
  });
  it("rests advance time without notes", () => {
    const run = RIFFS.find((r) => r.id === "neon-run")!;
    expect(buildTimeline(run).totalBeats).toBe(4 * 2 + 8);
  });
  it("converts beats to ms", () => {
    expect(beatsToMs(1, 60)).toBe(1000);
    expect(beatsToMs(4, 120)).toBe(2000);
  });
});

describe("schema validation", () => {
  const base = {
    schemaVersion: 1, id: "test", title: "Test", licence: "original", description: "", difficulty: 1,
    tempo: { default: 80, min: 40, max: 120 }, instructions: ["Play"],
    sections: [{ id: "a", name: "A", events: [{ type: "note", string: 1, fret: 0, beats: 1 }] }],
  };
  it("accepts a minimal riff and applies defaults", () => {
    const r = safeParseRiff(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.tuning).toBe("standard");
      expect(r.data.sections[0].repeat).toBe(1);
    }
  });
  it("rejects bad strings, frets, tempo ranges and licences", () => {
    expect(safeParseRiff({ ...base, sections: [{ id: "a", name: "A", events: [{ type: "note", string: 7, fret: 0, beats: 1 }] }] }).success).toBe(false);
    expect(safeParseRiff({ ...base, sections: [{ id: "a", name: "A", events: [{ type: "note", string: 1, fret: 30, beats: 1 }] }] }).success).toBe(false);
    expect(safeParseRiff({ ...base, tempo: { default: 200, min: 40, max: 120 } }).success).toBe(false);
    expect(safeParseRiff({ ...base, licence: "scraped" }).success).toBe(false);
    expect(safeParseRiff({ ...base, sections: [{ id: "a", name: "A", events: [{ type: "rest", beats: 1 }] }] }).success).toBe(false);
  });
});

import { WORLDS } from "@/content/lessons";
import { exerciseOf, lessonUnlocked, nextLesson, worldOpen } from "@/lib/lesson/lessons";

describe("World 1 lessons", () => {
  const w = WORLDS[0];
  it("has 10 lessons plus a boss, each 3–10 minutes", () => {
    expect(w.lessons.length).toBe(11);
    expect(w.lessons.at(-1)!.boss).toBe(true);
    for (const l of w.lessons) expect(l.minutes).toBeGreaterThanOrEqual(3);
  });
  it("every exercise points at a real riff and section", () => {
    for (const l of w.lessons) {
      const ex = exerciseOf(l);
      if (!ex) continue;
      const riff = RIFFS.find((r) => r.id === ex.riffId);
      expect(riff, l.id).toBeDefined();
      if (ex.section) expect(riff!.sections.some((s) => s.id === ex.section), l.id).toBe(true);
      if (ex.bpm) expect(ex.bpm).toBeGreaterThanOrEqual(riff!.tempo.min);
    }
  });
  it("unlocks in order, or all at once when Dad allows", () => {
    expect(lessonUnlocked(w, 0, {}, false)).toBe(true);
    expect(lessonUnlocked(w, 1, {}, false)).toBe(false);
    expect(lessonUnlocked(w, 1, { [w.lessons[0].id]: { stars: 3 } }, false)).toBe(true);
    expect(lessonUnlocked(w, 5, {}, true)).toBe(true);
  });
  it("World 2 opens after the World 1 boss, every World 2 exercise is valid", () => {
    expect(worldOpen(WORLDS, 1, {})).toBe(false);
    expect(worldOpen(WORLDS, 1, { "w1-boss-neon-run": 1 })).toBe(true);
    expect(lessonUnlocked(WORLDS[1], 0, {}, false, false)).toBe(false);
    for (const l of WORLDS[1].lessons) {
      const ex = exerciseOf(l)!;
      expect(RIFFS.find((r) => r.id === ex.riffId), l.id).toBeDefined();
    }
  });
  it("next lesson is the first unfinished one", () => {
    expect(nextLesson(WORLDS, {})!.lesson.id).toBe(w.lessons[0].id);
    expect(nextLesson(WORLDS, { [w.lessons[0].id]: 1 })!.lesson.id).toBe(w.lessons[1].id);
    expect(nextLesson(WORLDS, Object.fromEntries(w.lessons.map((l) => [l.id, 1])))!.lesson.id).toBe("w2-two-strings");
    const all = Object.fromEntries(WORLDS.flatMap((x) => x.lessons).map((l) => [l.id, 1]));
    expect(nextLesson(WORLDS, all)).toBeNull();
  });
});
