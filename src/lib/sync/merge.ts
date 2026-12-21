/**
 * Merge two copies of a player's state (this device and the server).
 * Progress is merged field by field so nothing earned on either side is lost;
 * profile, settings and Dad Mode take the most recently edited copy.
 */
import type { DadSettings, Profile, Progress, RiffBest, Settings } from "../store/local";
import type { RunRecord } from "../game/progression";

export interface SyncState {
  profile?: Partial<Profile>;
  settings?: Partial<Settings>;
  progress?: Partial<Progress>;
  dad?: Partial<DadSettings>;
  updatedAt?: string;
}

const maxNum = (a?: number, b?: number) => Math.max(a ?? 0, b ?? 0);

function mergeBest(a: Record<string, RiffBest> = {}, b: Record<string, RiffBest> = {}): Record<string, RiffBest> {
  const out: Record<string, RiffBest> = { ...a };
  for (const [id, r] of Object.entries(b)) {
    const l = out[id];
    out[id] = l
      ? {
          stars: Math.max(l.stars, r.stars),
          accuracy: Math.max(l.accuracy, r.accuracy),
          score: Math.max(l.score, r.score),
          bestBpm: Math.max(l.bestBpm, r.bestBpm),
          plays: Math.max(l.plays, r.plays),
          lastPlayed: l.lastPlayed > r.lastPlayed ? l.lastPlayed : r.lastPlayed,
        }
      : r;
  }
  return out;
}

function mergeRecordMax(a: Record<string, number> = {}, b: Record<string, number> = {}) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

function mergeMin(a: Record<string, number> = {}, b: Record<string, number> = {}) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = out[k] === undefined ? v : Math.min(out[k], v);
  return out;
}

function mergeEarliest(a: Record<string, string> = {}, b: Record<string, string> = {}) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = out[k] && out[k] < v ? out[k] : v;
  return out;
}

function mergeRuns(a: RunRecord[] = [], b: RunRecord[] = []): RunRecord[] {
  const seen = new Map<string, RunRecord>();
  for (const r of [...a, ...b]) seen.set(`${r.at}|${r.riffId}`, r);
  return [...seen.values()].sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, 300);
}

function mergeLessons(a: Progress["lessons"] = {}, b: Progress["lessons"] = {}): Progress["lessons"] {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const l = out[k];
    out[k] = l ? { stars: Math.max(l.stars, v.stars), completedAt: l.completedAt < v.completedAt ? l.completedAt : v.completedAt } : v;
  }
  return out;
}

function mergeArcade(a: Progress["arcade"] = {}, b: Progress["arcade"] = {}): Progress["arcade"] {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const l = out[k];
    out[k] = l ? { score: Math.max(l.score, v.score), accuracy: Math.max(l.accuracy, v.accuracy), bestCombo: Math.max(l.bestCombo, v.bestCombo), plays: Math.max(l.plays, v.plays) } : v;
  }
  return out;
}

function mergeConcerts(a: Progress["concerts"] = {}, b: Progress["concerts"] = {}): Progress["concerts"] {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const o = out[k];
    out[k] = o ? { score: Math.max(o.score, v.score), plays: Math.max(o.plays, v.plays), completedAt: o.completedAt < v.completedAt ? o.completedAt : v.completedAt } : v;
  }
  return out;
}

function mergeWeekly(a: Progress["weekly"] = {}, b: Progress["weekly"] = {}): Progress["weekly"] {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const o = out[k];
    out[k] = o ? { arcade: Math.max(o.arcade, v.arcade), lessons: Math.max(o.lessons, v.lessons), done: o.done || v.done } : v;
  }
  return out;
}

export function mergeProgress(a: Partial<Progress> = {}, b: Partial<Progress> = {}): Partial<Progress> {
  // A reset (newer epoch) wins outright: progress from before it is discarded.
  const ea = a.epoch ?? 0;
  const eb = b.epoch ?? 0;
  if (ea !== eb) return ea > eb ? a : b;
  return {
    ...a,
    ...b,
    xp: maxNum(a.xp, b.xp),
    notesPlayed: maxNum(a.notesPlayed, b.notesPlayed),
    best: mergeBest(a.best, b.best),
    runs: mergeRuns(a.runs, b.runs),
    practice: mergeRecordMax(a.practice, b.practice),
    achievements: mergeEarliest(a.achievements, b.achievements),
    tunedAll: Boolean(a.tunedAll || b.tunedAll),
    dailyDone: { ...(a.dailyDone ?? {}), ...(b.dailyDone ?? {}) },
    dadChallengesDone: maxNum(a.dadChallengesDone, b.dadChallengesDone),
    bestStreak: maxNum(a.bestStreak, b.bestStreak),
    lessons: mergeLessons(a.lessons, b.lessons),
    arcade: mergeArcade(a.arcade, b.arcade),
    chordChanges: mergeMin(a.chordChanges, b.chordChanges),
    concerts: mergeConcerts(a.concerts, b.concerts),
    songsWritten: maxNum(a.songsWritten, b.songsWritten),
    weekly: mergeWeekly(a.weekly, b.weekly),
    duels: {
      player: maxNum(a.duels?.player, b.duels?.player),
      dad: maxNum(a.duels?.dad, b.duels?.dad),
      draws: maxNum(a.duels?.draws, b.duels?.draws),
    },
    epoch: ea,
  };
}

export function mergeStates(local: SyncState, remote: SyncState): SyncState {
  const localNewer = (local.updatedAt ?? "") >= (remote.updatedAt ?? "");
  const newer = localNewer ? local : remote;
  const older = localNewer ? remote : local;
  return {
    profile: { ...older.profile, ...newer.profile },
    settings: { ...older.settings, ...newer.settings },
    dad: { ...older.dad, ...newer.dad },
    progress: mergeProgress(local.progress, remote.progress),
    updatedAt: newer.updatedAt,
  };
}
