/**
 * Career levels, streaks, achievements, daily challenge and Dad's challenge.
 * Pure functions: the store calls them, the tests exercise them directly.
 * Rules from the brief: reward practice, never remove earned progress,
 * no punishment for missed days.
 */
import type { Riff } from "../lesson/schema";

/* ------------------------------------------------------------------ */
/* Levels                                                              */
/* ------------------------------------------------------------------ */

export const MAX_LEVEL = 50;

/** XP needed to go from level L to L+1. */
export function xpToNext(level: number): number {
  return 60 + 20 * (level - 1);
}

/** Total XP needed to reach a level (level 1 = 0). */
export function xpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
}

export interface LevelInfo {
  level: number;
  title: string;
  xpIntoLevel: number;
  xpForNext: number;
  /** 0..1 */
  progress: number;
}

export const CAREER_TITLES: { level: number; title: string }[] = [
  { level: 1, title: "Bedroom Guitarist" },
  { level: 5, title: "Garage Band Rookie" },
  { level: 10, title: "Street Performer" },
  { level: 15, title: "Local Gig Hero" },
  { level: 20, title: "Support Act" },
  { level: 30, title: "Headliner" },
  { level: 40, title: "Festival Rockstar" },
  { level: 50, title: "Guitar Legend" },
];

export function titleForLevel(level: number): string {
  let t = CAREER_TITLES[0].title;
  for (const c of CAREER_TITLES) if (level >= c.level) t = c.title;
  return t;
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  const into = xp - xpForLevel(level);
  const need = level >= MAX_LEVEL ? 1 : xpToNext(level);
  return { level, title: titleForLevel(level), xpIntoLevel: into, xpForNext: need, progress: level >= MAX_LEVEL ? 1 : Math.min(1, into / need) };
}

/* ------------------------------------------------------------------ */
/* Dates and streaks                                                   */
/* ------------------------------------------------------------------ */

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + delta, 12));
}

/** A day counts towards the streak after this much practice. */
export const STREAK_MIN_SECONDS = 60;

/**
 * Consecutive practice days ending today, or ending yesterday if today has
 * not been played yet (so the streak is not shown as lost during the day).
 */
export function currentStreak(practice: Record<string, number>, today = dayKey()): number {
  const played = (k: string) => (practice[k] ?? 0) >= STREAK_MIN_SECONDS;
  let start = played(today) ? today : addDays(today, -1);
  let n = 0;
  while (played(start)) {
    n++;
    start = addDays(start, -1);
  }
  return n;
}

export function lastNDays(practice: Record<string, number>, n: number, today = dayKey()): { day: string; seconds: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(today, i - (n - 1));
    return { day, seconds: practice[day] ?? 0 };
  });
}

/* ------------------------------------------------------------------ */
/* Runs, challenges                                                    */
/* ------------------------------------------------------------------ */

export interface RunRecord {
  riffId: string;
  mode: "wait" | "playalong";
  stars: number;
  accuracy: number;
  bpm: number;
  xp: number;
  day: string;
  at: string;
  challengeTempo: boolean;
}

export interface Challenge {
  riffId: string;
  mode: "wait" | "playalong";
  stars: 1 | 2 | 3;
}

export function challengeMet(c: Challenge, run: RunRecord): boolean {
  return run.riffId === c.riffId && run.mode === c.mode && run.stars >= c.stars;
}

/** Same challenge for everyone on a given day; picks from riffs the player has started or the next new one. */
export function dailyChallenge(riffs: Riff[], playedIds: string[], day = dayKey()): Challenge {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const firstNew = riffs.find((r) => !playedIds.includes(r.id));
  const pool = riffs.filter((r) => playedIds.includes(r.id));
  if (firstNew) pool.push(firstNew);
  const riff = pool[h % pool.length] ?? riffs[0];
  const played = playedIds.includes(riff.id);
  const mode: Challenge["mode"] = played && h % 3 === 0 ? "playalong" : "wait";
  const stars = (played ? (h % 2 === 0 ? 3 : 2) : 2) as Challenge["stars"];
  return { riffId: riff.id, mode, stars };
}

export const DAILY_BONUS_XP = 25;
export const DAD_BONUS_XP = 50;

/* ------------------------------------------------------------------ */
/* Achievements                                                        */
/* ------------------------------------------------------------------ */

export interface AchievementDef {
  key: string;
  name: string;
  description: string;
  icon: "note" | "riff" | "star" | "flame" | "clock" | "bolt" | "crown" | "tuner" | "game" | "dad";
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { key: "first-note", name: "First Note", description: "Play your first note into the microphone.", icon: "note" },
  { key: "tuned-up", name: "Tuned Up", description: "Tune all six strings with the tuner.", icon: "tuner" },
  { key: "first-lesson", name: "First Lesson", description: "Complete your first lesson.", icon: "note" },
  { key: "world-1", name: "Bedroom Boss", description: "Beat the World 1 boss.", icon: "crown" },
  { key: "arcade-first", name: "Insert Coin", description: "Play a round of Riff Runner.", icon: "game" },
  { key: "combo-25", name: "Combo King", description: "Hit 25 notes in a row in Riff Runner.", icon: "bolt" },
  { key: "world-2", name: "Riff Rookie", description: "Beat the World 2 boss.", icon: "crown" },
  { key: "world-3", name: "Chord Hero", description: "Beat the World 3 boss.", icon: "crown" },
  { key: "world-4", name: "Rhythm Machine", description: "Beat the World 4 boss.", icon: "crown" },
  { key: "world-5", name: "Rockstar", description: "Beat the World 5 boss.", icon: "crown" },
  { key: "world-6", name: "Guitar Legend", description: "Beat the final boss in World 6.", icon: "crown" },
  { key: "arcade-all", name: "Arcade Regular", description: "Play every game in the Arcade.", icon: "game" },
  { key: "concert", name: "Live on Stage", description: "Finish a full concert.", icon: "crown" },
  { key: "songwriter", name: "Songwriter", description: "Save a riff you made in Riff Maker.", icon: "riff" },
  { key: "first-riff", name: "First Riff", description: "Finish your first riff.", icon: "riff" },
  { key: "perfect", name: "Perfect Performance", description: "Finish a riff with 100% accuracy.", icon: "star" },
  { key: "three-stars-5", name: "Star Collector", description: "Get 3 stars on five different riffs.", icon: "star" },
  { key: "play-along", name: "In The Pocket", description: "Get 2 stars or more in Play Along.", icon: "bolt" },
  { key: "challenge-tempo", name: "Speed Demon", description: "Finish a riff at its challenge tempo.", icon: "bolt" },
  { key: "game-music", name: "Player One", description: "Finish a game music riff.", icon: "game" },
  { key: "streak-3", name: "Three Days of Practice", description: "Practise three days in a row.", icon: "flame" },
  { key: "streak-7", name: "Seven-Day Streak", description: "Practise seven days in a row.", icon: "flame" },
  { key: "notes-100", name: "100 Notes", description: "Play 100 notes.", icon: "note" },
  { key: "notes-1000", name: "1,000 Notes", description: "Play 1,000 notes.", icon: "note" },
  { key: "hour", name: "Hour of Power", description: "Practise for one hour in total.", icon: "clock" },
  { key: "dad-challenge", name: "Challenge Accepted", description: "Complete a challenge from Dad.", icon: "dad" },
  { key: "level-5", name: "Garage Band Rookie", description: "Reach level 5.", icon: "crown" },
  { key: "level-10", name: "Street Performer", description: "Reach level 10.", icon: "crown" },
];

/** Every Arcade game id; used for the "play them all" trophy. */
export const ARCADE_GAMES = ["riff-runner", "rhythm-hero", "fret-finder", "echo", "string-defender", "chord-rush"] as const;

export interface AchievementContext {
  xp: number;
  notesPlayed: number;
  practice: Record<string, number>;
  runs: RunRecord[];
  bestStars: Record<string, number>;
  tunedAll: boolean;
  dadChallengesDone: number;
  gameRiffIds: string[];
  lessons?: Record<string, unknown>;
  arcade?: Record<string, { bestCombo: number; plays: number }>;
  concerts?: number;
  songsWritten?: number;
  today?: string;
}

export function earnedAchievements(ctx: AchievementContext): string[] {
  const out: string[] = [];
  const streak = currentStreak(ctx.practice, ctx.today);
  const totalSeconds = Object.values(ctx.practice).reduce((a, b) => a + b, 0);
  const level = levelInfo(ctx.xp).level;
  const has = (k: string, cond: boolean) => cond && out.push(k);
  has("first-note", ctx.notesPlayed >= 1);
  has("tuned-up", ctx.tunedAll);
  has("first-lesson", Object.keys(ctx.lessons ?? {}).length >= 1);
  has("world-1", Boolean(ctx.lessons?.["w1-boss-neon-run"]));
  has("world-2", Boolean(ctx.lessons?.["w2-boss-thunder-train"]));
  has("world-3", Boolean(ctx.lessons?.["w3-boss-campfire"]));
  has("world-4", Boolean(ctx.lessons?.["w4-boss-drum-off"]));
  has("world-5", Boolean(ctx.lessons?.["w5-boss-rock-anthem"]));
  has("world-6", Boolean(ctx.lessons?.["w6-boss-legend"]));
  has("arcade-all", ARCADE_GAMES.every((g) => Object.entries(ctx.arcade ?? {}).some(([k, a]) => k.startsWith(`${g}:`) && a.plays >= 1)));
  has("concert", (ctx.concerts ?? 0) >= 1);
  has("songwriter", (ctx.songsWritten ?? 0) >= 1);
  has("arcade-first", Object.values(ctx.arcade ?? {}).some((a) => a.plays >= 1));
  has("combo-25", Object.values(ctx.arcade ?? {}).some((a) => a.bestCombo >= 25));
  has("first-riff", ctx.runs.some((r) => r.stars >= 1));
  has("perfect", ctx.runs.some((r) => r.accuracy >= 0.999));
  has("three-stars-5", Object.values(ctx.bestStars).filter((s) => s >= 3).length >= 5);
  has("play-along", ctx.runs.some((r) => r.mode === "playalong" && r.stars >= 2));
  has("challenge-tempo", ctx.runs.some((r) => r.challengeTempo && r.stars >= 1));
  has("game-music", ctx.runs.some((r) => r.stars >= 1 && ctx.gameRiffIds.includes(r.riffId)));
  has("streak-3", streak >= 3);
  has("streak-7", streak >= 7);
  has("notes-100", ctx.notesPlayed >= 100);
  has("notes-1000", ctx.notesPlayed >= 1000);
  has("hour", totalSeconds >= 3600);
  has("dad-challenge", ctx.dadChallengesDone >= 1);
  has("level-5", level >= 5);
  has("level-10", level >= 10);
  return out;
}

/* ------------------------------------------------------------------ */
/* Unlockables                                                         */
/* ------------------------------------------------------------------ */

export interface Finish {
  id: string;
  name: string;
  unlockLevel: number;
  body: [string, string];
  accent: string;
}

export interface AmpDef {
  id: "clean" | "crunch" | "lead" | "space";
  name: string;
  description: string;
  unlockLevel: number;
}

/** Virtual amps for the built-in guitar sound (demos, Jam Room, Riff Maker). */
export const AMPS: AmpDef[] = [
  { id: "clean", name: "Clean Combo", description: "Bright and clear, like an acoustic.", unlockLevel: 1 },
  { id: "crunch", name: "Garage Crunch", description: "A little bit of grit for rock riffs.", unlockLevel: 4 },
  { id: "lead", name: "Neon Lead", description: "Big distortion and a short echo for solos.", unlockLevel: 7 },
  { id: "space", name: "Space Echo", description: "Dreamy repeats that float away.", unlockLevel: 10 },
];

export interface StageDef {
  id: string;
  name: string;
  unlockLevel: number;
  /** Two light-wash colours for the backdrop. */
  lights: [string, string];
  floor: string;
}

/** Studio backdrops for the whole app, unlocked by level. */
export const STAGES: StageDef[] = [
  { id: "bedroom", name: "Bedroom", unlockLevel: 1, lights: ["rgba(157,92,255,0.20)", "rgba(61,255,154,0.10)"], floor: "#172144" },
  { id: "garage", name: "Garage", unlockLevel: 3, lights: ["rgba(255,138,42,0.22)", "rgba(255,210,63,0.10)"], floor: "#2A1C14" },
  { id: "club", name: "Rock Club", unlockLevel: 6, lights: ["rgba(255,92,168,0.22)", "rgba(157,92,255,0.14)"], floor: "#2A1030" },
  { id: "arena", name: "Arena", unlockLevel: 10, lights: ["rgba(61,214,255,0.22)", "rgba(61,255,154,0.14)"], floor: "#0E2436" },
  { id: "festival", name: "Sunset Festival", unlockLevel: 14, lights: ["rgba(255,138,42,0.26)", "rgba(255,92,168,0.16)"], floor: "#301822" },
];

/** Original guitar finishes, unlocked by level. Never purchasable. */
export const FINISHES: Finish[] = [
  { id: "natural", name: "Natural Spruce", unlockLevel: 1, body: ["#E9C98F", "#B98A4E"], accent: "#5A3A1C" },
  { id: "sunburst", name: "Sunburst", unlockLevel: 1, body: ["#F2B04A", "#4A1E0E"], accent: "#1A0B05" },
  { id: "midnight", name: "Midnight", unlockLevel: 2, body: ["#2B3A6B", "#0A1024"], accent: "#C3CADF" },
  { id: "volt", name: "Electric Volt", unlockLevel: 3, body: ["#C3A0FF", "#6B2FE0"], accent: "#EEF0F7" },
  { id: "toxic", name: "Toxic Neon", unlockLevel: 5, body: ["#8CFFC4", "#16A35E"], accent: "#06221A" },
  { id: "lava", name: "Lava Flow", unlockLevel: 7, body: ["#FFB36E", "#C2271B"], accent: "#2A0A05" },
  { id: "arctic", name: "Arctic", unlockLevel: 10, body: ["#F4FAFF", "#8FB8E0"], accent: "#1C3350" },
  { id: "galaxy", name: "Galaxy", unlockLevel: 15, body: ["#5B3BB0", "#0B0620"], accent: "#FF8A2A" },
];

export const AVATARS: { id: string; name: string; unlockLevel: number; colour: string }[] = [
  { id: "bolt", name: "Bolt", unlockLevel: 1, colour: "#9D5CFF" },
  { id: "flame", name: "Flame", unlockLevel: 1, colour: "#FF8A2A" },
  { id: "pick", name: "Pick", unlockLevel: 1, colour: "#3DFF9A" },
  { id: "headphones", name: "Headphones", unlockLevel: 1, colour: "#4FC8FF" },
  { id: "rocket", name: "Rocket", unlockLevel: 3, colour: "#FF5CC8" },
  { id: "controller", name: "Controller", unlockLevel: 4, colour: "#FFD84A" },
  { id: "crown", name: "Crown", unlockLevel: 8, colour: "#FFB36E" },
  { id: "skull", name: "Rock Skull", unlockLevel: 12, colour: "#EEF0F7" },
];
