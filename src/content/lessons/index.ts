import { WorldSchema, type Lesson, type World } from "@/lib/lesson/lessons";
import world1 from "./world-1.json";

export const WORLDS: World[] = [WorldSchema.parse(world1)];

/** Shown on the map, clearly marked as coming later. */
export const UPCOMING_WORLDS = [
  { id: 2, title: "The Riff Rookie", description: "Two-string riffs, alternate picking, playing with a metronome." },
  { id: 3, title: "The Chord Hero", description: "Em, Am, E, A, D, G, C and easy F. Your first songs with chords." },
  { id: 4, title: "The Rhythm Machine", description: "Strumming patterns, muting, changing chords in time with drums." },
  { id: 5, title: "The Rockstar", description: "Power chords, palm muting, hammer-ons, slides and your first solo." },
  { id: 6, title: "The Guitar Legend", description: "Barre chords, fingerpicking, improvising and writing your own songs." },
];

export function findLesson(id: string): { world: World; lesson: Lesson; index: number } | null {
  for (const w of WORLDS) {
    const index = w.lessons.findIndex((l) => l.id === id);
    if (index >= 0) return { world: w, lesson: w.lessons[index], index };
  }
  return null;
}
