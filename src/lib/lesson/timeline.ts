import { TUNINGS, fretToMidi, type StringNumber } from "../music/guitar";
import type { Riff } from "./schema";

export interface TimedNote {
  index: number;
  string: StringNumber;
  fret: number;
  midi: number;
  finger?: number;
  /** Beat position from the start of the selection (0-based). */
  beat: number;
  beats: number;
  sectionId: string;
  /** Pass number within a repeated section (0-based). */
  pass: number;
  technique?: "h" | "p" | "s" | "pm";
}

export interface Timeline {
  notes: TimedNote[];
  totalBeats: number;
}

export function beatsToMs(beats: number, bpm: number): number {
  return (beats * 60000) / bpm;
}

export function msToBeats(ms: number, bpm: number): number {
  return (ms * bpm) / 60000;
}

/**
 * Flatten a riff (optionally one section) into timed notes, expanding repeats.
 * Rests advance the clock without producing notes.
 */
export function buildTimeline(riff: Riff, sectionId?: string): Timeline {
  const tuning = TUNINGS[riff.tuning];
  const sections = sectionId ? riff.sections.filter((s) => s.id === sectionId) : riff.sections;
  if (sections.length === 0) throw new Error(`Unknown section ${sectionId}`);
  const notes: TimedNote[] = [];
  let beat = 0;
  for (const section of sections) {
    for (let pass = 0; pass < section.repeat; pass++) {
      for (const ev of section.events) {
        if (ev.type === "note") {
          const s = ev.string as StringNumber;
          notes.push({
            index: notes.length,
            string: s,
            fret: ev.fret,
            midi: fretToMidi(tuning, s, ev.fret),
            finger: ev.finger,
            beat,
            beats: ev.beats,
            sectionId: section.id,
            pass,
            ...(ev.technique ? { technique: ev.technique } : {}),
          });
        }
        beat += ev.beats;
      }
    }
  }
  return { notes, totalBeats: beat };
}

/** Strings used by a riff, for library filters ("one-string riff"). */
export function stringsUsed(riff: Riff): StringNumber[] {
  const set = new Set<StringNumber>();
  for (const s of riff.sections) for (const e of s.events) if (e.type === "note") set.add(e.string as StringNumber);
  return [...set].sort();
}

export function estimatedSeconds(riff: Riff, bpm = riff.tempo.default): number {
  return beatsToMs(buildTimeline(riff).totalBeats, bpm) / 1000;
}
