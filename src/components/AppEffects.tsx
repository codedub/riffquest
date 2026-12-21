"use client";
import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { useProfile, useSettings } from "@/lib/store/local";
import { startSync } from "@/lib/sync/client";

/** Keeps the audio engine and <html> attributes in step with saved settings. */
export function AppEffects({ children }: { children: ReactNode }) {
  const s = useSettings();
  const profile = useProfile();

  useEffect(() => startSync(), []);

  // Offline support (production only, so development always shows fresh code)
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    const e = getAudioEngine();
    e.setLevels(s.noiseFloor, s.sensitivity);
    e.headphones = s.headphones;
  }, [s.noiseFloor, s.sensitivity, s.headphones]);

  useEffect(() => getAudioEngine().setAmp(profile.amp ?? "clean"), [profile.amp]);

  useEffect(() => {
    if (s.motion === "system") document.documentElement.removeAttribute("data-motion");
    else document.documentElement.setAttribute("data-motion", s.motion);
  }, [s.motion]);

  const reduced = s.motion === "reduced" ? "always" : s.motion === "full" ? "never" : "user";
  return <MotionConfig reducedMotion={reduced}>{children}</MotionConfig>;
}
