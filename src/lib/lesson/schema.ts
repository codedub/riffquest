/**
 * RiffQuest riff/exercise format, version 1. Documented in LESSON_SCHEMA.md.
 * Content lives in JSON files (src/content/riffs) separate from code and is
 * validated with this schema at build time and on import.
 */
import { z } from "zod";

export const LICENCES = ["original", "public-domain", "user-authorised"] as const;

export const NoteEventSchema = z.object({
  type: z.literal("note"),
  /** 1 = high e, 6 = low E */
  string: z.number().int().min(1).max(6),
  fret: z.number().int().min(0).max(24),
  /** Length in beats (1 = quarter note in 4/4). */
  beats: z.number().positive().max(16),
  /** Suggested fretting finger: 0 = open, 1 index … 4 little finger. */
  finger: z.number().int().min(0).max(4).optional(),
  /**
   * How the note is sounded: h = hammer-on, p = pull-off, s = slide into it
   * (all without picking, from the previous note), pm = palm-muted pick.
   */
  technique: z.enum(["h", "p", "s", "pm"]).optional(),
});

export const RestEventSchema = z.object({
  type: z.literal("rest"),
  beats: z.number().positive().max(16),
});

export const EventSchema = z.discriminatedUnion("type", [NoteEventSchema, RestEventSchema]);

export const SectionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(40),
  repeat: z.number().int().min(1).max(16).default(1),
  events: z.array(EventSchema).min(1),
});

export const RiffSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(1).max(60),
    artist: z.string().max(60).default("RiffQuest Original"),
    licence: z.enum(LICENCES),
    licenceNote: z.string().max(200).optional(),
    description: z.string().max(240),
    difficulty: z.number().int().min(1).max(5),
    techniques: z.array(z.string()).default([]),
    /** Library groupings, e.g. "game music", "classic", "original". */
    tags: z.array(z.string().max(30)).max(8).default([]),
    tuning: z.enum(["standard", "dropD"]).default("standard"),
    timeSignature: z
      .object({ beatsPerBar: z.number().int().min(1).max(12), beatUnit: z.union([z.literal(4), z.literal(8)]) })
      .default({ beatsPerBar: 4, beatUnit: 4 }),
    tempo: z.object({
      default: z.number().int().min(30).max(240),
      min: z.number().int().min(30).max(240),
      max: z.number().int().min(30).max(240),
      challenge: z.number().int().min(30).max(240).optional(),
    }),
    instructions: z.array(z.string().max(160)).min(1).max(6),
    tips: z.array(z.string().max(160)).max(6).default([]),
    sections: z.array(SectionSchema).min(1),
  })
  .superRefine((r, ctx) => {
    if (r.tempo.min > r.tempo.default || r.tempo.default > r.tempo.max) {
      ctx.addIssue({ code: "custom", message: "tempo.min <= tempo.default <= tempo.max is required" });
    }
    const ids = new Set<string>();
    for (const s of r.sections) {
      if (ids.has(s.id)) ctx.addIssue({ code: "custom", message: `Duplicate section id ${s.id}` });
      ids.add(s.id);
    }
    if (!r.sections.some((s) => s.events.some((e) => e.type === "note"))) {
      ctx.addIssue({ code: "custom", message: "A riff needs at least one note" });
    }
  });

export type Riff = z.infer<typeof RiffSchema>;
export type RiffInput = z.input<typeof RiffSchema>;
export type RiffSection = z.infer<typeof SectionSchema>;
export type RiffEvent = z.infer<typeof EventSchema>;

export function parseRiff(data: unknown): Riff {
  return RiffSchema.parse(data);
}

export function safeParseRiff(data: unknown) {
  return RiffSchema.safeParse(data);
}
