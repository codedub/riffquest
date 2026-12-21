"use client";
/**
 * Device-local persistence for Phase 1 (localStorage).
 * Phase 2 adds server sync through the API; the shapes here become the
 * offline cache. Nothing in here is ever sent anywhere in Phase 1.
 */
import { useSyncExternalStore } from "react";
import { RIFFS } from "@/content/riffs";
import { WEEKLY_XP, weekKey, weeklyChallenge, weeklyProgress, type WeekCounters } from "@/lib/game/plan";
import {
  challengeMet,
  currentStreak,
  dailyChallenge,
  dayKey,
  earnedAchievements,
  levelInfo,
  DAD_BONUS_XP,
  DAILY_BONUS_XP,
  type Challenge,
  type RunRecord,
} from "../game/progression";

export type ViewMode = "fretboard" | "tab" | "highway" | "combined";
export type MotionPref = "system" | "reduced" | "full";

export interface Settings {
  handedness: "right" | "left";
  showNoteNames: boolean;
  /** 0..1 */
  sensitivity: number;
  /** RMS level measured in a quiet room. */
  noiseFloor: number;
  noiseCalibrated: boolean;
  /** Added to detected note times in Play Along (positive = player/device is late). */
  latencyMs: number;
  latencyCalibrated: boolean;
  headphones: boolean;
  strictOctave: boolean;
  motion: MotionPref;
  view: ViewMode;
  soundEffects: boolean;
  tuningCheckBeforePractice: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  handedness: "right",
  showNoteNames: false,
  sensitivity: 0.55,
  noiseFloor: 0.003,
  noiseCalibrated: false,
  latencyMs: 0,
  latencyCalibrated: false,
  headphones: false,
  strictOctave: false,
  motion: "system",
  view: "combined",
  soundEffects: true,
  tuningCheckBeforePractice: true,
};

export interface RiffBest {
  stars: number;
  accuracy: number;
  score: number;
  bestBpm: number;
  plays: number;
  lastPlayed: string;
}

export interface Progress {
  xp: number;
  notesPlayed: number;
  best: Record<string, RiffBest>;
  /** Most recent runs first, capped at 300. */
  runs: RunRecord[];
  /** Seconds practised per local day (YYYY-MM-DD). */
  practice: Record<string, number>;
  /** Achievement key → ISO date unlocked. */
  achievements: Record<string, string>;
  tunedAll: boolean;
  dailyDone: Record<string, boolean>;
  dadChallengesDone: number;
  bestStreak: number;
  /** Lesson id → result. */
  lessons: Record<string, { stars: number; completedAt: string }>;
  /** Arcade game + difficulty → personal bests. */
  arcade: Record<string, ArcadeBest>;
  /** Best average chord-change time in ms, keyed "Em>C". */
  chordChanges: Record<string, number>;
  /**
   * Bumped by "Reset progress". When two copies have different epochs, the
   * newer epoch wins outright, so a reset is not undone by an older device.
   */
  epoch: number;
  /** Venue id → best concert result. */
  concerts: Record<string, { score: number; plays: number; completedAt: string }>;
  /** Riffs saved from Riff Maker. */
  songsWritten: number;
  /** Week (Monday) → counters for the weekly challenge. */
  weekly: Record<string, WeekCounters>;
  /** Dad vs Me results. */
  duels: { player: number; dad: number; draws: number };
}

export interface ArcadeBest {
  score: number;
  accuracy: number;
  bestCombo: number;
  plays: number;
}

export const DEFAULT_PROGRESS: Progress = {
  xp: 0,
  notesPlayed: 0,
  best: {},
  runs: [],
  practice: {},
  achievements: {},
  tunedAll: false,
  dailyDone: {},
  dadChallengesDone: 0,
  bestStreak: 0,
  lessons: {},
  arcade: {},
  chordChanges: {},
  epoch: 0,
  concerts: {},
  songsWritten: 0,
  weekly: {},
  duels: { player: 0, dad: 0, draws: 0 },
};

export interface Profile {
  onboarded: boolean;
  nickname: string;
  avatar: string;
  guitarType: "acoustic" | "electric";
  finish: string;
  genres: string[];
  dailyGoalMin: number;
  /** What the player said they can already do at onboarding. */
  canAlready: string[];
  createdAt: string;
  /** Studio: built-in guitar sound and stage backdrop (unlocked by level). */
  amp: "clean" | "crunch" | "lead" | "space";
  stage: string;
}

export const DEFAULT_PROFILE: Profile = {
  onboarded: false,
  nickname: "",
  avatar: "bolt",
  guitarType: "acoustic",
  finish: "sunburst",
  genres: [],
  dailyGoalMin: 10,
  canAlready: [],
  createdAt: "",
  amp: "clean",
  stage: "bedroom",
};

export interface DadChallenge extends Challenge {
  reward: string;
  setAt: string;
  completedAt?: string;
}

export interface DadSettings {
  pinHash: string;
  note: string;
  noteAt: string;
  challenge: DadChallenge | null;
  /** Lets the player open every lesson without finishing the previous one. */
  lessonsUnlocked: boolean;
  /** Optional AI coach tips on the home screen (needs the server to be set up for it). */
  coachEnabled: boolean;
}

export const DEFAULT_DAD: DadSettings = {
  pinHash: "",
  note: "",
  noteAt: "",
  challenge: null,
  lessonsUnlocked: false,
  coachEnabled: false,
};

function createStore<T extends object>(key: string, defaults: T) {
  let state: T = defaults;
  let loaded = false;
  const listeners = new Set<() => void>();

  function load() {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) state = { ...defaults, ...JSON.parse(raw) };
    } catch {
      state = defaults;
    }
  }

  function get(): T {
    load();
    return state;
  }

  function set(patch: Partial<T> | ((s: T) => Partial<T>)) {
    load();
    const p = typeof patch === "function" ? patch(state) : patch;
    state = { ...state, ...p };
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* storage full or private mode: keep in memory */
    }
    listeners.forEach((l) => l());
  }

  function subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  }

  function useStore(): T {
    return useSyncExternalStore(subscribe, get, () => defaults);
  }

  function reset() {
    set(defaults);
  }

  return { get, set, subscribe, useStore, reset };
}

export const settingsStore = createStore<Settings>("riffquest.settings.v1", DEFAULT_SETTINGS);
export const progressStore = createStore<Progress>("riffquest.progress.v1", DEFAULT_PROGRESS);
export const profileStore = createStore<Profile>("riffquest.profile.v1", DEFAULT_PROFILE);
export const dadStore = createStore<DadSettings>("riffquest.dad.v1", DEFAULT_DAD);

export const useSettings = settingsStore.useStore;
export const useProgress = progressStore.useStore;
export const useProfile = profileStore.useStore;
export const useDad = dadStore.useStore;

/** Client-side hydration guard: true after the first render in the browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

export interface RunOutcome {
  xpGained: number;
  lessonCompleted: boolean;
  levelBefore: number;
  levelAfter: number;
  newAchievements: string[];
  dailyCompleted: boolean;
  dadCompleted: DadChallenge | null;
}

const GAME_RIFFS = RIFFS.filter((r) => r.tags.includes("game music")).map((r) => r.id);

/** Count towards this week's challenge and award its XP once when complete. */
function withWeekly(p: Progress, bump: Partial<Pick<WeekCounters, "arcade" | "lessons">> = {}): Progress {
  const week = weekKey();
  const cur = p.weekly?.[week] ?? { arcade: 0, lessons: 0, done: false };
  const next: WeekCounters = { arcade: cur.arcade + (bump.arcade ?? 0), lessons: cur.lessons + (bump.lessons ?? 0), done: cur.done };
  let xp = p.xp;
  const def = weeklyChallenge(week);
  if (!next.done && weeklyProgress(def, { ...p, weekly: { ...(p.weekly ?? {}), [week]: next } }, week) >= def.goal) {
    next.done = true;
    xp += WEEKLY_XP;
  }
  // keep the last 12 weeks only
  const weekly = Object.fromEntries(Object.entries({ ...(p.weekly ?? {}), [week]: next }).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 12));
  return { ...p, xp, weekly };
}

function unlockAchievements(p: Progress): { achievements: Record<string, string>; fresh: string[] } {
  const bestStars = Object.fromEntries(Object.entries(p.best).map(([k, v]) => [k, v.stars]));
  const earned = earnedAchievements({ ...p, bestStars, gameRiffIds: GAME_RIFFS, concerts: Object.keys(p.concerts ?? {}).length, songsWritten: p.songsWritten ?? 0 });
  const fresh = earned.filter((k) => !p.achievements[k]);
  const now = new Date().toISOString();
  const achievements = { ...p.achievements };
  fresh.forEach((k) => (achievements[k] = now));
  return { achievements, fresh };
}

/**
 * Record a finished run. Bests only ever go up; earned progress is never removed.
 * Also checks the daily challenge, Dad's challenge and achievements.
 */
export function recordRun(
  riffId: string,
  r: { stars: number; accuracy: number; score: number; bpm: number; xp: number; notes: number; mode: "wait" | "playalong"; challengeTempo: boolean },
  lesson?: { id: string; stars: number; mode: "wait" | "playalong"; xp: number },
): RunOutcome {
  const before = progressStore.get();
  const day = dayKey();
  const run: RunRecord = { riffId, mode: r.mode, stars: r.stars, accuracy: r.accuracy, bpm: r.bpm, xp: r.xp, day, at: new Date().toISOString(), challengeTempo: r.challengeTempo };

  const daily = dailyChallenge(RIFFS, Object.keys(before.best), day);
  const dailyCompleted = !before.dailyDone[day] && challengeMet(daily, run);

  const dad = dadStore.get().challenge;
  const dadCompleted = dad && !dad.completedAt && challengeMet(dad, run) ? { ...dad, completedAt: run.at } : null;
  if (dadCompleted) dadStore.set({ challenge: dadCompleted });

  const lessonPassed = Boolean(lesson && r.mode === lesson.mode && r.stars >= lesson.stars);
  const lessonFirstTime = lessonPassed && !before.lessons?.[lesson!.id];
  const bonus = (dailyCompleted ? DAILY_BONUS_XP : 0) + (dadCompleted ? DAD_BONUS_XP : 0) + (lessonFirstTime ? lesson!.xp : 0);
  const lessons = lessonPassed ? markLesson(before.lessons ?? {}, lesson!.id, r.stars) : before.lessons ?? {};
  const prev = before.best[riffId];
  const next: RiffBest = {
    stars: Math.max(prev?.stars ?? 0, r.stars),
    accuracy: Math.max(prev?.accuracy ?? 0, r.accuracy),
    score: Math.max(prev?.score ?? 0, r.score),
    bestBpm: r.stars >= 2 ? Math.max(prev?.bestBpm ?? 0, r.bpm) : prev?.bestBpm ?? 0,
    plays: (prev?.plays ?? 0) + 1,
    lastPlayed: run.at,
  };
  let updated: Progress = {
    ...before,
    xp: before.xp + r.xp + bonus,
    notesPlayed: before.notesPlayed + r.notes,
    best: { ...before.best, [riffId]: next },
    runs: [run, ...before.runs].slice(0, 300),
    dailyDone: dailyCompleted ? { ...before.dailyDone, [day]: true } : before.dailyDone,
    dadChallengesDone: before.dadChallengesDone + (dadCompleted ? 1 : 0),
    lessons,
  };
  const { achievements, fresh } = unlockAchievements(updated);
  updated = { ...updated, achievements };
  progressStore.set(updated);
  return {
    xpGained: r.xp + bonus,
    lessonCompleted: lessonPassed,
    levelBefore: levelInfo(before.xp).level,
    levelAfter: levelInfo(updated.xp).level,
    newAchievements: fresh,
    dailyCompleted,
    dadCompleted,
  };
}

function markLesson(lessons: Progress["lessons"], id: string, stars: number): Progress["lessons"] {
  const prev = lessons[id];
  return { ...lessons, [id]: { stars: Math.max(prev?.stars ?? 0, stars), completedAt: prev?.completedAt ?? new Date().toISOString() } };
}

/** Finish a lesson that has no scored exercise. Returns XP gained and new achievements. */
export function completeLesson(id: string, xp: number): { xpGained: number; newAchievements: string[]; levelBefore: number; levelAfter: number } {
  const before = progressStore.get();
  const first = !before.lessons?.[id];
  let updated: Progress = withWeekly({ ...before, xp: before.xp + (first ? xp : 0), lessons: markLesson(before.lessons ?? {}, id, 3) }, { lessons: first ? 1 : 0 });
  const { achievements, fresh } = unlockAchievements(updated);
  updated = { ...updated, achievements };
  progressStore.set(updated);
  return { xpGained: first ? xp : 0, newAchievements: fresh, levelBefore: levelInfo(before.xp).level, levelAfter: levelInfo(updated.xp).level };
}

export interface ArcadeOutcome {
  xpGained: number;
  newBest: boolean;
  newAchievements: string[];
  levelBefore: number;
  levelAfter: number;
}

/** Record an arcade round. Personal bests only go up. */
export function recordArcade(key: string, r: { score: number; accuracy: number; bestCombo: number; xp: number; notes: number }): ArcadeOutcome {
  const before = progressStore.get();
  const prev = before.arcade?.[key];
  const newBest = !prev || r.score > prev.score;
  const best: ArcadeBest = {
    score: Math.max(prev?.score ?? 0, r.score),
    accuracy: Math.max(prev?.accuracy ?? 0, r.accuracy),
    bestCombo: Math.max(prev?.bestCombo ?? 0, r.bestCombo),
    plays: (prev?.plays ?? 0) + 1,
  };
  let updated: Progress = withWeekly({ ...before, xp: before.xp + r.xp, notesPlayed: before.notesPlayed + r.notes, arcade: { ...(before.arcade ?? {}), [key]: best } }, { arcade: 1 });
  const { achievements, fresh } = unlockAchievements(updated);
  updated = { ...updated, achievements };
  progressStore.set(updated);
  return { xpGained: r.xp, newBest, newAchievements: fresh, levelBefore: levelInfo(before.xp).level, levelAfter: levelInfo(updated.xp).level };
}

/**
 * Fresh start: clears XP, levels, streaks, trophies, lessons, riff and arcade
 * bests on this device and (via sync) on the server and every other device.
 * Keeps the name, settings, Dad's riffs and the PIN. Unlockables chosen above
 * level 1 fall back to a starter one.
 */
export function resetProgress(): void {
  progressStore.set({ ...DEFAULT_PROGRESS, epoch: Date.now() });
  const p = profileStore.get();
  profileStore.set({
    avatar: ["bolt", "flame", "pick", "headphones"].includes(p.avatar) ? p.avatar : "bolt",
    finish: ["natural", "sunburst"].includes(p.finish) ? p.finish : "sunburst",
    amp: "clean",
    stage: "bedroom",
  });
  const d = dadStore.get();
  if (d.challenge) dadStore.set({ challenge: { ...d.challenge, completedAt: undefined } });
}

/** Record the average time for a set of chord changes; keeps the best (lowest). */
export function recordChordChanges(key: string, avgMs: number): boolean {
  const p = progressStore.get();
  const prev = p.chordChanges?.[key];
  if (prev !== undefined && prev <= avgMs) return false;
  progressStore.set({ chordChanges: { ...(p.chordChanges ?? {}), [key]: Math.round(avgMs) } });
  return true;
}

/** Add practice time for today (called every few seconds while playing). */
export function recordPractice(seconds: number): void {
  const day = dayKey();
  const p = progressStore.get();
  const practice = { ...p.practice, [day]: (p.practice[day] ?? 0) + seconds };
  const updated = withWeekly({ ...p, practice, bestStreak: Math.max(p.bestStreak, currentStreak(practice, day)) });
  const { achievements } = unlockAchievements(updated);
  progressStore.set({ ...updated, achievements });
}

/** A finished concert at a venue. */
export function recordConcert(venue: string, score: number, xp: number): { xpGained: number; newAchievements: string[]; levelBefore: number; levelAfter: number; newBest: boolean } {
  const before = progressStore.get();
  const prev = before.concerts?.[venue];
  let updated: Progress = {
    ...before,
    xp: before.xp + xp,
    concerts: { ...(before.concerts ?? {}), [venue]: { score: Math.max(prev?.score ?? 0, score), plays: (prev?.plays ?? 0) + 1, completedAt: prev?.completedAt ?? new Date().toISOString() } },
  };
  const { achievements, fresh } = unlockAchievements(updated);
  updated = { ...updated, achievements };
  progressStore.set(updated);
  return { xpGained: xp, newAchievements: fresh, levelBefore: levelInfo(before.xp).level, levelAfter: levelInfo(updated.xp).level, newBest: !prev || score > prev.score };
}

/** A riff saved from Riff Maker. */
export function recordSongWritten(): string[] {
  const before = progressStore.get();
  const updated = { ...before, songsWritten: (before.songsWritten ?? 0) + 1, xp: before.xp + 20 };
  const { achievements, fresh } = unlockAchievements(updated);
  progressStore.set({ ...updated, achievements });
  return fresh;
}

/** Dad vs Me result. Nobody loses progress: it's a friendly tally. */
export function recordDuel(winner: "player" | "dad" | "draw"): void {
  progressStore.set((p) => {
    const d = p.duels ?? { player: 0, dad: 0, draws: 0 };
    return { duels: { player: d.player + (winner === "player" ? 1 : 0), dad: d.dad + (winner === "dad" ? 1 : 0), draws: d.draws + (winner === "draw" ? 1 : 0) }, xp: p.xp + 15 };
  });
}

/** Notes heard outside a scored run (sound check, free play) still count. */
export function recordTunedAll(): string[] {
  const p = progressStore.get();
  if (p.tunedAll) return [];
  const updated = { ...p, tunedAll: true };
  const { achievements, fresh } = unlockAchievements(updated);
  progressStore.set({ tunedAll: true, achievements });
  return fresh;
}

/** SHA-256 of the PIN. Device-level protection for Dad Mode, not account security. */
export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`riffquest:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
