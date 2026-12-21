import { RIFFS } from "@/content/riffs";
import { WORLDS } from "@/content/lessons";
import { nextLesson } from "@/lib/lesson/lessons";
import { insights } from "@/lib/game/plan";
import { currentStreak, lastNDays, levelInfo } from "@/lib/game/progression";
import type { Progress } from "@/lib/store/local";

/** The only data the optional coach receives: aggregated numbers, no names. */
export function coachStats(p: Progress) {
  const ins = insights(p.runs, RIFFS);
  const a = ins.accuracyThisWeek;
  const b = ins.accuracyLastWeek;
  const trend = a === null || b === null ? "unknown" : a - b > 0.03 ? "up" : b - a > 0.03 ? "down" : "steady";
  return {
    level: levelInfo(p.xp).level,
    streakDays: currentStreak(p.practice),
    minutesThisWeek: Math.round(lastNDays(p.practice, 7).reduce((s, d) => s + d.seconds, 0) / 60),
    lessonsDone: Object.keys(p.lessons ?? {}).length,
    nextLesson: nextLesson(WORLDS, p.lessons ?? {})?.lesson.title,
    needsWork: ins.needsWork.map((t) => ({ technique: t.technique, accuracy: Math.round(t.accuracy * 100) / 100 })),
    strongest: ins.strongest.map((t) => t.technique),
    accuracyTrend: trend as "up" | "down" | "steady" | "unknown",
  };
}
