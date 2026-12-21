/**
 * Guided lessons (schema v1). A lesson is a short sequence of steps: explain,
 * check understanding, try it on the guitar, and optionally finish with a
 * scored exercise in the riff player. Content lives in src/content/lessons.
 */
import { z } from "zod";
import { CHORD_ID_LIST } from "../music/chords";

const Pos = z.object({ string: z.number().int().min(1).max(6), fret: z.number().int().min(0).max(15).optional() });

const Visual = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("guitar-parts") }),
  z.object({ kind: z.literal("chord"), chord: z.enum(CHORD_ID_LIST) }),
  z.object({ kind: z.literal("pick") }),
  z.object({
    kind: z.literal("fretboard"),
    markers: z.array(z.object({ string: z.number().int().min(1).max(6), fret: z.number().int().min(0).max(15), finger: z.number().int().min(0).max(4).optional(), label: z.string().max(3).optional() })).default([]),
    highlightStrings: z.array(z.number().int().min(1).max(6)).default([]),
    noteNames: z.boolean().default(false),
  }),
  z.object({ kind: z.literal("tab"), notes: z.array(z.object({ string: z.number().int().min(1).max(6), fret: z.number().int().min(0).max(24) })).min(1).max(16) }),
]);

const ChordIdSchema = z.enum(CHORD_ID_LIST);

export const StepSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("rhythm"),
    prompt: z.string().max(140),
    patterns: z.array(z.enum(["quarters", "eighths", "campfire", "chuck", "gallop"])).min(1).max(4),
    bars: z.number().int().min(1).max(8),
    bpm: z.number().int().min(40).max(140),
    chords: z.array(ChordIdSchema).max(8).optional(),
    target: z.number().min(0.3).max(1).default(0.7),
  }),
  z.object({ type: z.literal("chord"), chord: ChordIdSchema, mode: z.enum(["strings", "strum"]), prompt: z.string().max(140) }),
  z.object({ type: z.literal("changes"), chords: z.array(ChordIdSchema).min(2).max(4), rounds: z.number().int().min(1).max(8), prompt: z.string().max(140) }),
  z.object({ type: z.literal("info"), title: z.string().max(60), body: z.array(z.string().max(300)).min(1).max(5), visual: Visual.optional() }),
  z.object({ type: z.literal("choice"), question: z.string().max(140), options: z.array(z.string().max(80)).min(2).max(4), answer: z.number().int().min(0), explain: z.string().max(200), visual: Visual.optional() }),
  z.object({ type: z.literal("checklist"), title: z.string().max(60), items: z.array(z.string().max(120)).min(1).max(8) }),
  z.object({ type: z.literal("tap"), prompt: z.string().max(120), target: Pos, hint: z.string().max(160) }),
  z.object({ type: z.literal("play"), prompt: z.string().max(120), target: Pos.required({ fret: true }), finger: z.number().int().min(0).max(4).optional(), hint: z.string().max(160) }),
  z.object({ type: z.literal("tuner"), prompt: z.string().max(160) }),
  z.object({
    type: z.literal("exercise"),
    prompt: z.string().max(160),
    riffId: z.string(),
    section: z.string().optional(),
    mode: z.enum(["wait", "playalong"]),
    stars: z.number().int().min(1).max(3),
    bpm: z.number().int().min(30).max(240).optional(),
  }),
]);

export const LessonSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().max(40),
    objective: z.string().max(140),
    minutes: z.number().int().min(1).max(15),
    xp: z.number().int().min(0).max(100),
    boss: z.boolean().default(false),
    steps: z.array(StepSchema).min(1).max(14),
  })
  .superRefine((l, ctx) => {
    l.steps.forEach((s, i) => {
      if (s.type === "exercise" && i !== l.steps.length - 1) ctx.addIssue({ code: "custom", message: `${l.id}: exercise must be the last step` });
      if (s.type === "choice" && s.answer >= s.options.length) ctx.addIssue({ code: "custom", message: `${l.id}: answer out of range` });
    });
  });

export const WorldSchema = z.object({
  id: z.number().int().min(1),
  title: z.string(),
  description: z.string(),
  lessons: z.array(LessonSchema).min(1),
});

export type Lesson = z.infer<typeof LessonSchema>;
export type LessonStep = z.infer<typeof StepSchema>;
export type World = z.infer<typeof WorldSchema>;
export type ExerciseStep = Extract<LessonStep, { type: "exercise" }>;

export function exerciseOf(lesson: Lesson): ExerciseStep | undefined {
  const last = lesson.steps[lesson.steps.length - 1];
  return last.type === "exercise" ? last : undefined;
}

/**
 * A lesson is open if Dad (or skip-ahead) unlocked the world, or the world is
 * open and it is the first lesson or the previous one is done.
 * A world opens when the previous world's last lesson (its boss) is done.
 */
export function lessonUnlocked(world: World, index: number, done: Record<string, unknown>, unlockAll: boolean, worldOpen = true): boolean {
  if (unlockAll) return true;
  if (!worldOpen) return false;
  if (index === 0) return true;
  return Boolean(done[world.lessons[index - 1].id]);
}

export function worldOpen(worlds: World[], index: number, done: Record<string, unknown>): boolean {
  if (index === 0) return true;
  const prev = worlds[index - 1];
  return Boolean(done[prev.lessons[prev.lessons.length - 1].id]);
}

export function nextLesson(worlds: World[], done: Record<string, unknown>): { world: World; lesson: Lesson; index: number } | null {
  for (const w of worlds) {
    const i = w.lessons.findIndex((l) => !done[l.id]);
    if (i >= 0) return { world: w, lesson: w.lessons[i], index: i };
  }
  return null;
}
