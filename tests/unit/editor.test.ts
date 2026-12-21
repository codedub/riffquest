import { describe, expect, it, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/server/schema";
import { deleteRiff, listRiffs, saveRiff } from "@/server/riffs";
import { addNote, addRest, autoFinger, beatsToFillBar, moveEvent, newDraft, newSection, removeAt, setBeats, setFinger, slugId, validateDraft } from "@/lib/lesson/editor";
import { buildTimeline } from "@/lib/lesson/timeline";

const fixed = () => 0.5;

describe("riff editor operations", () => {
  it("makes safe custom ids", () => {
    expect(slugId("Eoin's Big Riff!", fixed)).toMatch(/^custom-eoin-s-big-riff-[a-z0-9]{4}$/);
    expect(slugId("", fixed)).toMatch(/^custom-riff-/);
  });
  it("suggests fingers for first position", () => {
    expect(autoFinger(0)).toBe(0);
    expect(autoFinger(3)).toBe(3);
    expect(autoFinger(7)).toBeUndefined();
  });
  it("adds, moves, retimes and removes events", () => {
    let s = newDraft("x", fixed).sections[0];
    s = addNote(s, 5, 0, 1);
    s = addNote(s, 5, 3, 1);
    s = addRest(s, 1);
    s = addNote(s, 6, 7, 0.5);
    expect(s.events.map((e) => e.type)).toEqual(["note", "note", "rest", "note"]);
    expect(s.events[3]).not.toHaveProperty("finger");
    s = moveEvent(s, 0, 1);
    expect(s.events[0]).toMatchObject({ fret: 3 });
    expect(moveEvent(s, 0, -1)).toBe(s);
    s = setBeats(s, 3, 1);
    s = setFinger(s, 0, 2);
    expect(s.events[0]).toMatchObject({ finger: 2 });
    s = setFinger(s, 0, undefined);
    expect(s.events[0]).not.toHaveProperty("finger");
    s = removeAt(s, 2);
    expect(s.events.length).toBe(3);
    expect(beatsToFillBar(s, 4)).toBe(1);
  });
  it("numbers new sections without clashes", () => {
    const d = newDraft("x", fixed);
    expect(newSection(d.sections).id).toBe("part-2");
  });
  it("validates drafts with friendly errors and bar warnings", () => {
    const d = newDraft("Test", fixed);
    expect(validateDraft(d)).toEqual({ ok: false, errors: ["Add at least one note."] });
    d.sections[0] = addNote(addNote(addNote(d.sections[0], 5, 0, 1), 5, 2, 1), 5, 3, 1);
    const r = validateDraft(d);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.warnings.length).toBe(1);
      expect(buildTimeline(r.riff).notes.map((n) => n.midi)).toEqual([45, 47, 48]);
    }
  });
});

describe("custom riff storage (embedded Postgres)", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let db: any;
  beforeAll(async () => {
    db = drizzle(new PGlite(), { schema });
    await migrate(db, { migrationsFolder: "drizzle" });
  }, 60_000);

  it("saves, updates, lists and deletes", async () => {
    const d = newDraft("Stored", fixed);
    d.sections[0] = addNote(addNote(addNote(addNote(d.sections[0], 6, 0, 1), 6, 3, 1), 6, 5, 1), 6, 3, 1);
    const v = validateDraft(d);
    if (!v.ok) throw new Error("invalid");
    await saveRiff(db, v.riff, false);
    await saveRiff(db, { ...v.riff, title: "Stored v2" }, true);
    const list = await listRiffs(db);
    expect(list.length).toBe(1);
    expect(list[0]).toMatchObject({ published: true, riff: { title: "Stored v2" } });
    expect(await deleteRiff(db, v.riff.id)).toBe(true);
    expect(await listRiffs(db)).toEqual([]);
  });
  it("rejects invalid riffs and non-custom ids", async () => {
    await expect(saveRiff(db, { title: "nope" }, false)).rejects.toThrow();
    const d = newDraft("X", fixed);
    d.sections[0] = addNote(d.sections[0], 1, 0, 4);
    const v = validateDraft({ ...d, id: "robot-stomp" });
    if (!v.ok) throw new Error("invalid");
    await expect(saveRiff(db, v.riff, true)).rejects.toThrow(/custom-/);
  });
});
