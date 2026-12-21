/**
 * Optional AI coach. Off unless the server has COACH_ENABLED=true and an
 * ANTHROPIC_API_KEY, and Dad has switched it on in Dad Mode. Only aggregated
 * practice numbers are sent (no name, no audio, no free text from the child),
 * and the reply is one short practice tip.
 */
import { z } from "zod";

export const CoachStatsSchema = z
  .object({
    level: z.number().int().min(1).max(200),
    streakDays: z.number().int().min(0).max(3650),
    minutesThisWeek: z.number().int().min(0).max(10000),
    lessonsDone: z.number().int().min(0).max(500),
    nextLesson: z.string().max(60).optional(),
    needsWork: z.array(z.object({ technique: z.string().max(40), accuracy: z.number().min(0).max(1) })).max(3),
    strongest: z.array(z.string().max(40)).max(3),
    accuracyTrend: z.enum(["up", "down", "steady", "unknown"]),
  })
  .strict();

export type CoachStats = z.infer<typeof CoachStatsSchema>;

export function coachConfigured(): boolean {
  return process.env.COACH_ENABLED === "true" && Boolean(process.env.ANTHROPIC_API_KEY);
}

const SYSTEM = [
  "You are a friendly guitar coach inside a practice app for a 10-year-old beginner on acoustic guitar.",
  "Reply with one practice tip of at most 60 words, in UK English, warm and encouraging.",
  "Base it only on the practice numbers given. Suggest one concrete thing to practise next and how.",
  "Never ask questions, never ask for personal information, never mention other apps, websites, purchases or social media, and never use links.",
].join(" ");

// Simple daily cap per server (protects cost); resets at midnight server time.
let day = "";
let count = 0;
const DAILY_CAP = Number(process.env.COACH_DAILY_LIMIT ?? 20);

export async function coachTip(stats: CoachStats): Promise<{ ok: true; tip: string } | { ok: false; status: number; error: string }> {
  if (!coachConfigured()) return { ok: false, status: 503, error: "The coach is not set up on this server." };
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    count = 0;
  }
  if (count >= DAILY_CAP) return { ok: false, status: 429, error: "The coach has given all of today's tips. Try again tomorrow." };
  count++;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.COACH_MODEL || "claude-haiku-5-5",
        max_tokens: 160,
        system: SYSTEM,
        messages: [{ role: "user", content: `Practice numbers: ${JSON.stringify(stats)}` }],
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { ok: false, status: 502, error: "The coach is unavailable right now." };
    const body = (await res.json()) as { content?: { type: string; text?: string }[] };
    const tip = (body.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join(" ").trim().slice(0, 500);
    if (!tip) return { ok: false, status: 502, error: "The coach had nothing to say." };
    return { ok: true, tip };
  } catch {
    return { ok: false, status: 502, error: "The coach is unavailable right now." };
  }
}
