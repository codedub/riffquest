"use client";
import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { useSettings } from "@/lib/store/local";
import { startSync } from "@/lib/sync/client";

/** Keeps the audio engine and <html> attributes in step with saved settings. */
export function AppEffects({ children }: { children: ReactNode }) {
  const s = useSettings();

  useEffect(() => startSync(), []);

  useEffect(() => {
    const e = getAudioEngine();
    e.setLevels(s.noiseFloor, s.sensitivity);
    e.headphones = s.headphones;
  }, [s.noiseFloor, s.sensitivity, s.headphones]);

  useEffect(() => {
    if (s.motion === "system") document.documentElement.removeAttribute("data-motion");
    else document.documentElement.setAttribute("data-motion", s.motion);
  }, [s.motion]);

  const reduced = s.motion === "reduced" ? "always" : s.motion === "full" ? "never" : "user";
  return <MotionConfig reducedMotion={reduced}>{children}</MotionConfig>;
}
