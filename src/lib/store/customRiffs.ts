"use client";
/** Dad's riffs: fetched from the server, cached on the device for offline practice. */
import { useSyncExternalStore } from "react";
import { getRiff } from "@/content/riffs";
import type { Riff } from "../lesson/schema";

export interface StoredRiff {
  id: string;
  riff: Riff;
  published: boolean;
  updatedAt: string;
}

const KEY = "riffquest.customRiffs.v1";
let items: StoredRiff[] = [];
let loaded = false;
const listeners = new Set<() => void>();
const HEADERS = { "Content-Type": "application/json", "x-riffquest": "1" };

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    items = JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    items = [];
  }
}

function set(next: StoredRiff[]) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

function get() {
  load();
  return items;
}

const EMPTY: StoredRiff[] = [];
export function useCustomRiffs(): StoredRiff[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    get,
    () => EMPTY,
  );
}

export async function refreshCustomRiffs(): Promise<void> {
  try {
    const res = await fetch("/api/riffs", { cache: "no-store" });
    if (res.ok) set((await res.json()).riffs);
  } catch {
    /* offline: keep the cached copy */
  }
}

export async function saveCustomRiff(riff: Riff, published: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/riffs", { method: "POST", headers: HEADERS, body: JSON.stringify({ riff, published }) });
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      return { ok: false, error: res.status === 503 ? "Server storage is not set up, so riffs can’t be saved yet." : b.detail ?? b.error ?? "Save failed." };
    }
    const saved: StoredRiff = await res.json();
    set([saved, ...get().filter((x) => x.id !== saved.id)]);
    return { ok: true };
  } catch {
    return { ok: false, error: "No connection to the server. Try again when online." };
  }
}

export async function deleteCustomRiff(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/riffs/${id}`, { method: "DELETE", headers: HEADERS });
    if (!res.ok && res.status !== 404) return false;
    set(get().filter((x) => x.id !== id));
    return true;
  } catch {
    return false;
  }
}

export function findCustomRiff(id: string): StoredRiff | undefined {
  return get().find((x) => x.id === id);
}

/** Built-in or custom riff by id. */
export function findAnyRiff(id: string): Riff | undefined {
  return getRiff(id) ?? findCustomRiff(id)?.riff;
}

export function riffHref(id: string): string {
  return id.startsWith("custom-") ? `/play/custom?id=${encodeURIComponent(id)}` : `/play/${id}`;
}
