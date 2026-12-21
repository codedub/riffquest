/**
 * Adaptive practice: a short daily plan, spaced review of things already
 * learned, a weekly challenge and insights for Dad. Everything is derived from
 * the saved progress, so there is nothing extra to sync or lose.
 */
import type { Riff } from "../lesson/schema";
import type { World } from "../lesson/lessons";
import { addDays, dayKey, type RunRecord } from "./progression";

/* ------------------------------------------------------------------ */
/* Weeks                                                               */
/* ------------------------------------------------------------------ */

/** Monday of the week containing the given day, as YYYY-MM-DD. */
export function weekKey(day = dayKey()): string {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(y, m - 1, d, 12);
  const offset = (date.getDay() + 6) % 7;
  return addDays(day, -offset);
}

export function daysOfWeek(week: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(week, i));
}

export interface WeekCounters {
  arcade: number;
  lessons: number;
  done: boolean;
}

export interface WeeklyDef {
  id: "days" | "minutes" | "arcade" | "lessons" | "stars";
  title: string;
  goal: number;
  unit: string;
}

const WEEKLY: WeeklyDef[] = [
  { id: "days", title: "Practise on 4 different days", goal: 4, unit: "days" },
  { id: "minutes", title: "Practise for 60 minutes in total", goal: 60, unit: "minutes" },
  { id: "arcade", title: "Play 5 Arcade rounds", goal: 5, unit: "rounds" },
  { id: "lessons", title: "Finish 3 lessons", goal: 3, unit: "lessons" },
  { id: "stars", title: "Get 2 stars or more on 4 riffs", goal: 4, unit: "riffs" },
];

export const WEEKLY_XP = 100;

export function weeklyChallenge(week = weekKey()): WeeklyDef {
  let h = 7;
  for (const ch of week) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return WEEKLY[h % WEEKLY.length];
}

export function weeklyProgress(
  def: WeeklyDef,
  p: { practice: Record<string, number>; runs: RunRecord[]; weekly?: Record<string, WeekCounters> },
  week = weekKey(),
): number {
  const days = daysOfWeek(week);
  switch (def.id) {
    case "days":
      return days.filter((d) => (p.practice[d] ?? 0) >= 120).length;
    case "minutes":
      return Math.floor(days.reduce((s, d) => s + (p.practice[d] ?? 0), 0) / 60);
    case "arcade":
      return p.weekly?.[week]?.arcade ?? 0;
    case "lessons":
      return p.weekly?.[week]?.lessons ?? 0;
    case "stars":
      return new Set(p.runs.filter((r) => days.includes(r.day) && r.stars >= 2).map((r) => r.riffId)).size;
  }
}

/* ------------------------------------------------------------------ */
/* Spaced review                                                       */
/* ------------------------------------------------------------------ */

/** Days until a riff should come back: weaker results come back sooner. */
export function reviewInterval(stars: number, plays: number): number {
  const base = stars >= 3 ? 7 : stars === 2 ? 3 : 1;
  return Math.min(30, base * Math.max(1, Math.min(4, Math.floor(plays / 2) + 1)));
}

export interface ReviewItem {
  riffId: string;
  dueDay: string;
  overdueDays: number;
  stars: number;
}

export function dueReviews(best: Record<string, { stars: number; plays: number; lastPlayed: string }>, today = dayKey()): ReviewItem[] {
  const items: ReviewItem[] = [];
  for (const [riffId, b] of Object.entries(best)) {
    if (riffId.startsWith("custom-")) continue;
    const last = dayKey(new Date(b.lastPlayed));
    const dueDay = addDays(last, reviewInterval(b.stars, b.plays));
    if (dueDay <= today) items.push({ riffId, dueDay, stars: b.stars, overdueDays: daysBetween(dueDay, today) });
  }
  return items.sort((a, b) => a.stars - b.stars || b.overdueDays - a.overdueDays);
}

function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/* ------------------------------------------------------------------ */
/* Daily plan                                                          */
/* ------------------------------------------------------------------ */

export interface PlanItem {
  id: string;
  kind: "warmup" | "review" | "new" | "fun";
  title: string;
  detail: string;
  href: string;
  minutes: number;
  done: boolean;
}

export interface PlanInput {
  worlds: World[];
  riffs: Riff[];
  lessons: Record<string, { completedAt: string }>;
  best: Record<string, { stars: number; plays: number; lastPlayed: string }>;
  runs: RunRecord[];
  arcade: Record<string, { plays: number }>;
  practiceToday: number;
  goalMinutes: number;
  today?: string;
}

const GAMES: { id: string; name: string; href: string; needs?: string }[] = [
  { id: "riff-runner", name: "Riff Runner", href: "/arcade/riff-runner" },
  { id: "fret-finder", name: "Fret Finder", href: "/arcade/fret-finder" },
  { id: "echo", name: "Echo Challenge", href: "/arcade/echo" },
  { id: "string-defender", name: "String Defender", href: "/arcade/string-defender" },
  { id: "rhythm-hero", name: "Rhythm Hero", href: "/arcade/rhythm-hero", needs: "w4-feel-the-beat" },
  { id: "chord-rush", name: "Chord Rush", href: "/arcade/chord-rush", needs: "w3-e-minor" },
];

/**
 * Four short blocks sized to the daily goal: warm-up, one review that is due,
 * the next new lesson, and a game. Ticks come from what was actually played today.
 */
export function dailyPlan(input: PlanInput): PlanItem[] {
  const today = input.today ?? dayKey();
  const playedToday = new Set(input.runs.filter((r) => r.day === today).map((r) => r.riffId));
  const lessonsToday = new Set(Object.entries(input.lessons).filter(([, v]) => dayKey(new Date(v.completedAt)) === today).map(([k]) => k));
  const scale = Math.max(0.6, Math.min(2, input.goalMinutes / 15));
  const m = (n: number) => Math.max(1, Math.round(n * scale));
  const items: PlanItem[] = [];

  items.push({
    id: "warmup",
    kind: "warmup",
    title: "Warm up: String Roll Call",
    detail: "Tune up, then wake your fingers with every open string.",
    href: "/play/string-roll-call",
    minutes: m(2),
    done: playedToday.has("string-roll-call"),
  });

  const review = dueReviews(input.best, today).find((r) => r.riffId !== "string-roll-call" && input.riffs.some((x) => x.id === r.riffId));
  if (review) {
    const riff = input.riffs.find((x) => x.id === review.riffId)!;
    items.push({
      id: `review-${riff.id}`,
      kind: "review",
      title: `Review: ${riff.title}`,
      detail: review.stars < 3 ? `You have ${review.stars} star${review.stars === 1 ? "" : "s"}. Go for one more.` : "Keep it fresh so you don't forget it.",
      href: `/play/${riff.id}`,
      minutes: m(4),
      done: playedToday.has(riff.id),
    });
  }

  let next: { id: string; title: string; world: number } | null = null;
  for (const w of input.worlds) {
    const l = w.lessons.find((x) => !input.lessons[x.id]);
    if (l) {
      next = { id: l.id, title: l.title, world: w.id };
      break;
    }
  }
  const justDone = [...lessonsToday][0];
  if (next || justDone) {
    items.push({
      id: "new",
      kind: "new",
      title: next ? `New: ${next.title}` : "New lesson",
      detail: next ? `World ${next.world}. Something new for your fingers.` : "You finished every lesson. Legend!",
      href: next ? `/learn/${next.id}` : "/learn",
      minutes: m(6),
      done: lessonsToday.size > 0,
    });
  }

  const open = GAMES.filter((g) => !g.needs || input.lessons[g.needs]);
  const plays = (id: string) => Object.entries(input.arcade).filter(([k]) => k.startsWith(`${id}:`)).reduce((s, [, v]) => s + v.plays, 0);
  let h = 0;
  for (const ch of today) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const least = [...open].sort((a, b) => plays(a.id) - plays(b.id) || 0);
  const game = least.filter((g) => plays(g.id) === plays(least[0].id))[h % least.filter((g) => plays(g.id) === plays(least[0].id)).length];
  items.push({ id: `fun-${game.id}`, kind: "fun", title: `Game: ${game.name}`, detail: "Finish with a game.", href: game.href, minutes: m(3), done: false });
  return items;
}

/* ------------------------------------------------------------------ */
/* Insights for Dad                                                    */
/* ------------------------------------------------------------------ */

export interface Insights {
  accuracyThisWeek: number | null;
  accuracyLastWeek: number | null;
  needsWork: { technique: string; accuracy: number; runs: number }[];
  strongest: { technique: string; accuracy: number; runs: number }[];
  favourite: { riffId: string; plays: number } | null;
}

export function insights(runs: RunRecord[], riffs: Riff[], today = dayKey()): Insights {
  const week = (from: number, to: number) => {
    const r = runs.filter((x) => x.day > addDays(today, -from) && x.day <= addDays(today, -to));
    return r.length ? r.reduce((s, x) => s + x.accuracy, 0) / r.length : null;
  };
  const byTech = new Map<string, { sum: number; n: number }>();
  const plays = new Map<string, number>();
  for (const r of runs) {
    plays.set(r.riffId, (plays.get(r.riffId) ?? 0) + 1);
    const riff = riffs.find((x) => x.id === r.riffId);
    for (const t of riff?.techniques ?? []) {
      const e = byTech.get(t) ?? { sum: 0, n: 0 };
      e.sum += r.accuracy;
      e.n++;
      byTech.set(t, e);
    }
  }
  const techs = [...byTech.entries()].filter(([, v]) => v.n >= 2).map(([technique, v]) => ({ technique, accuracy: v.sum / v.n, runs: v.n }));
  const fav = [...plays.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    accuracyThisWeek: week(7, 0),
    accuracyLastWeek: week(14, 7),
    needsWork: techs.filter((t) => t.accuracy < 0.8).sort((a, b) => a.accuracy - b.accuracy).slice(0, 3),
    strongest: techs.filter((t) => t.accuracy >= 0.8).sort((a, b) => b.accuracy - a.accuracy).slice(0, 3),
    favourite: fav ? { riffId: fav[0], plays: fav[1] } : null,
  };
}
