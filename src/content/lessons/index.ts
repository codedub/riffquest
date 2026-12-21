import { WorldSchema, type Lesson, type World } from "@/lib/lesson/lessons";
import world1 from "./world-1.json";
import world2 from "./world-2.json";
import world3 from "./world-3.json";
import world4 from "./world-4.json";
import world5 from "./world-5.json";
import world6 from "./world-6.json";

export const WORLDS: World[] = [WorldSchema.parse(world1), WorldSchema.parse(world2), WorldSchema.parse(world3), WorldSchema.parse(world4), WorldSchema.parse(world5), WorldSchema.parse(world6)];

/** Worlds still to come (none at the moment); the map shows them as coming later. */
export const UPCOMING_WORLDS: { id: number; title: string; description: string }[] = [];

export function findLesson(id: string): { world: World; lesson: Lesson; index: number } | null {
  for (const w of WORLDS) {
    const index = w.lessons.findIndex((l) => l.id === id);
    if (index >= 0) return { world: w, lesson: w.lessons[index], index };
  }
  return null;
}
