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
