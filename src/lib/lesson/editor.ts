/**
 * Pure editing operations for the riff editor. The editor holds a draft that
 * may be incomplete; `validateDraft` turns it into a schema-valid riff.
 */
import { safeParseRiff, type Riff, type RiffEvent, type RiffInput } from "./schema";

export type Draft = RiffInput & { sections: { id: string; name: string; repeat?: number; events: RiffEvent[] }[] };
export type DraftSection = Draft["sections"][number];

export const DURATIONS = [
  { beats: 4, label: "Whole", short: "4" },
  { beats: 2, label: "Half", short: "2" },
  { beats: 1, label: "Beat", short: "1" },
  { beats: 0.5, label: "Half beat", short: "½" },
] as const;

export function slugId(title: string, rand = Math.random): string {
  const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "riff";
  const suffix = Math.floor(rand() * 36 ** 4).toString(36).padStart(4, "0");
  return `custom-${base}-${suffix}`;
}

export function newDraft(title = "My new riff", rand = Math.random): Draft {
  return {
    schemaVersion: 1,
    id: slugId(title, rand),
    title,
    artist: "Dad",
    licence: "original",
    description: "A riff from Dad.",
    difficulty: 1,
    techniques: [],
    tags: ["from dad"],
    tuning: "standard",
    timeSignature: { beatsPerBar: 4, beatUnit: 4 },
    tempo: { default: 80, min: 40, max: 140 },
    instructions: ["Follow the glowing notes. Take it slowly first."],
    tips: [],
    sections: [{ id: "part-1", name: "Part 1", repeat: 1, events: [] }],
  };
}

/** Suggested finger in first position: fret 1–4 uses the same finger, open strings use none. */
export function autoFinger(fret: number): number | undefined {
  if (fret === 0) return 0;
  return fret <= 4 ? fret : undefined;
}

export function addNote(sec: DraftSection, string: number, fret: number, beats: number, at = sec.events.length): DraftSection {
  const finger = autoFinger(fret);
  const ev: RiffEvent = finger === undefined ? { type: "note", string, fret, beats } : { type: "note", string, fret, beats, finger };
  return { ...sec, events: [...sec.events.slice(0, at), ev, ...sec.events.slice(at)] };
}

export function addRest(sec: DraftSection, beats: number, at = sec.events.length): DraftSection {
  return { ...sec, events: [...sec.events.slice(0, at), { type: "rest", beats }, ...sec.events.slice(at)] };
}

export function removeAt(sec: DraftSection, i: number): DraftSection {
  return { ...sec, events: sec.events.filter((_, j) => j !== i) };
}

export function moveEvent(sec: DraftSection, i: number, dir: -1 | 1): DraftSection {
  const j = i + dir;
  if (j < 0 || j >= sec.events.length) return sec;
  const events = [...sec.events];
  [events[i], events[j]] = [events[j], events[i]];
  return { ...sec, events };
}

export function setBeats(sec: DraftSection, i: number, beats: number): DraftSection {
  return { ...sec, events: sec.events.map((e, j) => (j === i ? { ...e, beats } : e)) };
}

export function setFinger(sec: DraftSection, i: number, finger: number | undefined): DraftSection {
  return {
    ...sec,
    events: sec.events.map((e, j) => {
      if (j !== i || e.type !== "note") return e;
      const { finger: _drop, ...rest } = e;
      void _drop;
      return finger === undefined ? rest : { ...rest, finger };
    }),
  };
}

export function sectionBeats(sec: DraftSection): number {
  return sec.events.reduce((a, e) => a + e.beats, 0);
}

/** Beats needed to fill the last bar (0 when the section is whole bars). */
export function beatsToFillBar(sec: DraftSection, beatsPerBar: number): number {
  const rem = sectionBeats(sec) % beatsPerBar;
  return rem === 0 ? 0 : beatsPerBar - rem;
}

export function newSection(existing: DraftSection[]): DraftSection {
  let n = existing.length + 1;
  while (existing.some((s) => s.id === `part-${n}`)) n++;
  return { id: `part-${n}`, name: `Part ${n}`, repeat: 1, events: [] };
}

export type DraftCheck = { ok: true; riff: Riff; warnings: string[] } | { ok: false; errors: string[] };

export function validateDraft(d: Draft): DraftCheck {
  const cleaned = {
    ...d,
    instructions: (d.instructions ?? []).map((s) => s.trim()).filter(Boolean),
    tips: (d.tips ?? []).map((s) => s.trim()).filter(Boolean),
    sections: d.sections.filter((s) => s.events.length > 0),
  };
  const errors: string[] = [];
  if (!cleaned.title.trim()) errors.push("Give the riff a title.");
  if (cleaned.sections.length === 0) errors.push("Add at least one note.");
  if (cleaned.instructions.length === 0) errors.push("Add at least one instruction line.");
  if (errors.length) return { ok: false, errors };
  const r = safeParseRiff(cleaned);
  if (!r.success) return { ok: false, errors: r.error.issues.map((i) => `${i.path.join(".") || "riff"}: ${i.message}`) };
  const bpb = r.data.timeSignature.beatsPerBar;
  const warnings = r.data.sections.filter((s) => s.events.reduce((a, e) => a + e.beats, 0) % bpb !== 0).map((s) => `“${s.name}” does not end on a whole bar. Add notes or a rest to fill it.`);
  return { ok: true, riff: r.data, warnings };
}
