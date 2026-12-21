"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useDad, useHydrated } from "@/lib/store/local";
import { PinGate } from "../DadMode";

/** Wraps any Dad-only page in the same PIN check as Dad Mode. */
export function DadGate({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const dad = useDad();
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => setUnlocked(sessionStorage.getItem("rq.dad") === "1"), []);
  if (!hydrated) return null;
  return unlocked ? <>{children}</> : <PinGate hasPin={Boolean(dad.pinHash)} onUnlock={() => setUnlocked(true)} />;
}
