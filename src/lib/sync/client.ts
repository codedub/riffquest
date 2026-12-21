"use client";
/**
 * Device ↔ server sync. The device stays the working copy (so practice works
 * offline); every change is pushed to the server a couple of seconds later and
 * merged with whatever the server has. Nothing here ever deletes progress.
 */
import { useSyncExternalStore } from "react";
import {
  DEFAULT_DAD,
  DEFAULT_PROFILE,
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  dadStore,
  profileStore,
  progressStore,
  settingsStore,
} from "../store/local";
import { mergeStates, type SyncState } from "./merge";
import { refreshCustomRiffs } from "../store/customRiffs";

const REF_KEY = "riffquest.player.v1";
const STAMP_KEY = "riffquest.updatedAt.v1";
const HEADERS = { "Content-Type": "application/json", "x-riffquest": "1" };

export type SyncStatus = "starting" | "synced" | "saving" | "offline" | "local-only" | "error";

interface Ref {
  id: string;
  version: number;
}

export interface PlayerSummary {
  id: string;
  name: string;
  avatar: string;
  xp: number;
  updatedAt: string;
}

let status: SyncStatus = "starting";
let lastSynced = "";
const statusListeners = new Set<() => void>();
let applying = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let inFlight: Promise<void> | null = null;

function setStatus(s: SyncStatus) {
  status = s;
  if (s === "synced") lastSynced = new Date().toISOString();
  statusListeners.forEach((l) => l());
}

export function useSyncStatus(): { status: SyncStatus; lastSynced: string } {
  const s = useSyncExternalStore(
    (l) => {
      statusListeners.add(l);
      return () => statusListeners.delete(l);
    },
    () => status,
    () => "starting" as SyncStatus,
  );
  return { status: s, lastSynced };
}

function getRef(): Ref | null {
  try {
    const raw = localStorage.getItem(REF_KEY);
    return raw ? (JSON.parse(raw) as Ref) : null;
  } catch {
    return null;
  }
}

function setRef(ref: Ref | null) {
  if (ref) localStorage.setItem(REF_KEY, JSON.stringify(ref));
  else localStorage.removeItem(REF_KEY);
}

export function currentPlayerId(): string | null {
  return typeof window === "undefined" ? null : getRef()?.id ?? null;
}

export function collectState(): SyncState {
  return {
    profile: profileStore.get(),
    settings: settingsStore.get(),
    progress: progressStore.get(),
    dad: dadStore.get(),
    updatedAt: localStorage.getItem(STAMP_KEY) ?? "",
  };
}

/** Microphone calibration belongs to the device, not the player, so it is never overwritten. */
const DEVICE_SETTINGS = ["noiseFloor", "noiseCalibrated", "latencyMs", "latencyCalibrated", "sensitivity", "headphones"] as const;

export function applyState(state: SyncState) {
  applying = true;
  try {
    const local = settingsStore.get();
    const device = Object.fromEntries(DEVICE_SETTINGS.map((k) => [k, local[k]]));
    profileStore.set({ ...DEFAULT_PROFILE, ...state.profile });
    settingsStore.set({ ...DEFAULT_SETTINGS, ...state.settings, ...device });
    progressStore.set({ ...DEFAULT_PROGRESS, ...state.progress });
    dadStore.set({ ...DEFAULT_DAD, ...state.dad });
    if (state.updatedAt) localStorage.setItem(STAMP_KEY, state.updatedAt);
  } finally {
    applying = false;
  }
}

function identity() {
  const p = profileStore.get();
  return { name: (p.nickname || "Player").slice(0, 20), avatar: p.avatar || "bolt" };
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, { ...init, headers: { ...HEADERS, ...(init?.headers ?? {}) }, cache: "no-store" });
  // Signed out (new device, or the family passcode changed): go to the sign-in page
  if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/signin")) {
    window.location.replace(`/signin?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
  return res;
}

/** Push local state; merge and retry once if the server has moved on. */
async function push(): Promise<void> {
  const ref = getRef();
  if (!profileStore.get().onboarded) return;
  setStatus("saving");
  try {
    if (!ref) {
      const res = await request("/api/players", { method: "POST", body: JSON.stringify({ ...identity(), state: collectState() }) });
      if (res.status === 503) return setStatus("local-only");
      if (!res.ok) return setStatus("error");
      const body = await res.json();
      setRef({ id: body.id, version: body.version });
      return setStatus("synced");
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await request(`/api/players/${ref.id}`, { method: "PUT", body: JSON.stringify({ baseVersion: ref.version, ...identity(), state: collectState() }) });
      if (res.ok) {
        ref.version = (await res.json()).version;
        setRef(ref);
        return setStatus("synced");
      }
      if (res.status === 409) {
        const body = await res.json();
        applyState(mergeStates(collectState(), body.state));
        ref.version = body.version;
        setRef(ref);
        continue;
      }
      if (res.status === 404) {
        setRef(null);
        return push();
      }
      if (res.status === 503) return setStatus("local-only");
      return setStatus("error");
    }
    setStatus("error");
  } catch {
    setStatus("offline");
  }
}

/** Pull the server copy and merge it into this device. */
async function pull(): Promise<void> {
  const ref = getRef();
  if (!ref) return;
  try {
    const res = await request(`/api/players/${ref.id}`);
    if (res.status === 404) {
      setRef(null);
      return;
    }
    if (res.status === 503) return setStatus("local-only");
    if (!res.ok) return setStatus("error");
    const body = await res.json();
    applyState(mergeStates(collectState(), body.state));
    setRef({ id: ref.id, version: body.version });
  } catch {
    setStatus("offline");
  }
}

export function syncNow(): Promise<void> {
  if (inFlight) return inFlight;
  if (timer) clearTimeout(timer);
  timer = null;
  inFlight = (async () => {
    await pull();
    await push();
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

function schedule() {
  if (applying) return;
  localStorage.setItem(STAMP_KEY, new Date().toISOString());
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    if (inFlight) inFlight.then(() => push());
    else inFlight = push().finally(() => (inFlight = null));
  }, 2000);
}

/** Called once by the app shell. */
export function startSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  [profileStore, settingsStore, progressStore, dadStore].forEach((s) => s.subscribe(schedule));
  window.addEventListener("online", () => syncNow());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      syncNow();
      refreshCustomRiffs();
    }
  });
  setInterval(() => {
    if (status === "offline" || status === "error") syncNow();
  }, 30_000);
  syncNow();
  refreshCustomRiffs();
}

/* ---------------- Players ---------------- */

export async function fetchPlayers(): Promise<PlayerSummary[] | null> {
  try {
    const res = await request("/api/players");
    if (!res.ok) return null;
    return (await res.json()).players as PlayerSummary[];
  } catch {
    return null;
  }
}

/** Use an existing server player on this device (replaces the local copy). */
export async function adoptPlayer(id: string): Promise<boolean> {
  const res = await request(`/api/players/${id}`);
  if (!res.ok) return false;
  const body = await res.json();
  applyState({ ...body.state, profile: { ...body.state.profile, onboarded: true } });
  setRef({ id, version: body.version });
  setStatus("synced");
  return true;
}

/** Save, then clear this device so a different player can sign in. */
export async function signOutPlayer(): Promise<boolean> {
  await syncNow();
  if (status !== "synced" && getRef()) return false;
  setRef(null);
  applyState({ profile: DEFAULT_PROFILE, settings: settingsStore.get(), progress: DEFAULT_PROGRESS, dad: DEFAULT_DAD, updatedAt: "" });
  localStorage.removeItem(STAMP_KEY);
  return true;
}
