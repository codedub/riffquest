"use client";
/**
 * Device-local persistence for Phase 1 (localStorage).
 * Phase 2 adds server sync through the API; the shapes here become the
 * offline cache. Nothing in here is ever sent anywhere in Phase 1.
 */
import { useSyncExternalStore } from "react";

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
}

export const DEFAULT_PROGRESS: Progress = { xp: 0, notesPlayed: 0, best: {} };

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

export const useSettings = settingsStore.useStore;
export const useProgress = progressStore.useStore;

/** Record a finished run. Bests only ever go up; earned progress is never removed. */
export function recordRun(riffId: string, r: { stars: number; accuracy: number; score: number; bpm: number; xp: number; notes: number }) {
  progressStore.set((p) => {
    const prev = p.best[riffId];
    const next: RiffBest = {
      stars: Math.max(prev?.stars ?? 0, r.stars),
      accuracy: Math.max(prev?.accuracy ?? 0, r.accuracy),
      score: Math.max(prev?.score ?? 0, r.score),
      bestBpm: r.stars >= 2 ? Math.max(prev?.bestBpm ?? 0, r.bpm) : prev?.bestBpm ?? 0,
      plays: (prev?.plays ?? 0) + 1,
      lastPlayed: new Date().toISOString(),
    };
    return { xp: p.xp + r.xp, notesPlayed: p.notesPlayed + r.notes, best: { ...p.best, [riffId]: next } };
  });
}
