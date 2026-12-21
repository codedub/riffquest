"use client";
import { useEffect, useState } from "react";
import { coachStats } from "@/lib/coachStats";
import { dayKey } from "@/lib/game/progression";
import { progressStore, useDad } from "@/lib/store/local";
import { Button } from "./ui";

const KEY = "riffquest.coachTip.v1";

/** Optional AI practice tip. Hidden unless Dad switched it on and the server supports it. */
export function CoachCard() {
  const dad = useDad();
  const [available, setAvailable] = useState(false);
  const [tip, setTip] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dad.coachEnabled) return;
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (saved?.day === dayKey()) setTip(saved.tip);
    } catch {
      /* ignore */
    }
    fetch("/api/coach", { headers: { "x-riffquest": "1" } })
      .then((r) => r.json())
      .then((b) => setAvailable(Boolean(b.available)))
      .catch(() => setAvailable(false));
  }, [dad.coachEnabled]);

  if (!dad.coachEnabled || !available) return null;
  const ask = async () => {
    setState("loading");
    try {
      const res = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json", "x-riffquest": "1" }, body: JSON.stringify(coachStats(progressStore.get())) });
      const b = await res.json();
      if (!res.ok) throw new Error(b.error ?? "The coach is unavailable.");
      setTip(b.tip);
      localStorage.setItem(KEY, JSON.stringify({ day: dayKey(), tip: b.tip }));
      setState("idle");
    } catch (e) {
      setError((e as Error).message);
      setState("error");
    }
  };
  return (
    <section className="panel mt-3 p-5" aria-label="Coach tip">
      <p className="text-sm font-semibold text-neon">Coach tip (AI)</p>
      {tip ? <p className="mt-1 text-lg text-bone">{tip}</p> : <p className="mt-1 text-steel">Get a practice tip based on how you’ve been playing.</p>}
      {state === "error" && <p className="mt-1 text-sm text-blaze-light">{error}</p>}
      {!tip && (
        <Button className="mt-3" onClick={ask} disabled={state === "loading"}>
          {state === "loading" ? "Thinking…" : "Get today’s tip"}
        </Button>
      )}
    </section>
  );
}
