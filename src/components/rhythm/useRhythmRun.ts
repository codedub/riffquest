"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { LookaheadScheduler, type ScheduledItem } from "@/lib/audio/scheduler";
import { PlayAlongSession, type Judgement, type RunResult } from "@/lib/game/scoring";
import type { RhythmHit } from "@/lib/game/rhythm";
import { recordPractice, settingsStore } from "@/lib/store/local";

export type RhythmPhase = "idle" | "countin" | "playing" | "done";
export type HitState = "pending" | "missed" | Judgement;

export interface RhythmOptions {
  bpm: number;
  /**
   * Beat under the ticks. Through speakers only hi-hats play (they sit above
   * the strum detector's band); with headphones the kick and snare join in.
   */
  drums?: boolean;
}

/**
 * Runs one rhythm round: four-beat count-in, beat ticks (and optional drums)
 * through the look-ahead scheduler, strums from the microphone's low band or
 * from the on-screen strum button, scored with the Play Along timing windows.
 */
export function useRhythmRun(hits: RhythmHit[], opts: RhythmOptions) {
  const [phase, setPhase] = useState<RhythmPhase>("idle");
  const [states, setStates] = useState<HitState[]>(() => hits.map(() => "pending"));
  const [beat, setBeat] = useState(-4);
  const [last, setLast] = useState<{ j: Judgement | "early" | "late" | "extra"; key: number } | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [streak, setStreak] = useState(0);
  const session = useRef<PlayAlongSession | null>(null);
  const sched = useRef<LookaheadScheduler | null>(null);
  const zero = useRef(0);
  const raf = useRef(0);
  const phaseRef = useRef<RhythmPhase>("idle");
  phaseRef.current = phase;
  const msPerBeat = 60000 / opts.bpm;

  const stop = useCallback(() => {
    sched.current?.stop();
    sched.current = null;
    cancelAnimationFrame(raf.current);
    getAudioEngine().clearSuppression();
  }, []);

  useEffect(() => () => stop(), [stop]);
  useEffect(() => {
    setStates(hits.map(() => "pending"));
    setResult(null);
    setPhase("idle");
  }, [hits]);

  useEffect(() => {
    if (phase !== "countin" && phase !== "playing") return;
    const t = setInterval(() => recordPractice(5), 5000);
    return () => clearInterval(t);
  }, [phase]);

  const strum = useCallback((time: number) => {
    const s = session.current;
    if (!s || phaseRef.current !== "playing") return;
    const latency = settingsStore.get().latencyMs;
    const r = s.submit(0, time - latency - zero.current);
    if (r && r !== "wrong") {
      setStates((st) => st.map((v, i) => (i === r.noteIndex ? r.judgement : v)));
      setLast({ j: r.judgement === "good" ? (r.deltaMs < 0 ? "early" : "late") : r.judgement, key: time });
      setStreak(s.streak);
    } else if (r === null) {
      setLast({ j: "extra", key: time });
    }
  }, []);

  useEffect(() => getAudioEngine().onStrum(strum), [strum]);

  const start = useCallback(async () => {
    stop();
    const engine = getAudioEngine();
    await engine.ensureContext();
    const total = hits.length ? Math.ceil((hits[hits.length - 1].beat + 1) / 4) * 4 : 4;
    const z = engine.now() + 400 + 4 * msPerBeat;
    zero.current = z;
    session.current = new PlayAlongSession(hits, opts.bpm, true);
    setStates(hits.map(() => "pending"));
    setResult(null);
    setStreak(0);
    setLast(null);
    const items: ScheduledItem[] = [];
    for (let b = -4; b < total; b++) {
      const at = z + b * msPerBeat;
      const accent = b % 4 === 0 || b === -4;
      items.push({ at, run: (t) => engine.playTick(t, accent) });
      if (opts.drums && b >= 0) {
        if (settingsStore.get().headphones) items.push({ at, run: (t) => engine.playDrum(b % 2 === 0 ? "kick" : "snare", t, 0.8) });
        items.push({ at: at + msPerBeat / 2, run: (t) => engine.playDrum("hat", t, 0.6) });
      }
    }
    sched.current = new LookaheadScheduler(() => engine.now(), items);
    sched.current.start();
    setPhase("countin");
    const loop = () => {
      const now = engine.now();
      const latency = settingsStore.get().latencyMs;
      const b = (now - z) / msPerBeat;
      setBeat(b);
      if (b >= 0 && phaseRef.current === "countin") setPhase("playing");
      const s = session.current!;
      const missed = s.tick(now - latency - z);
      if (missed.length) {
        setStates((st) => st.map((v, i) => (missed.includes(i) ? "missed" : v)));
        setStreak(0);
      }
      if (now - latency - z > s.endTime + 300) {
        stop();
        setResult(s.result(30, 200, false));
        setPhase("done");
        return;
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  }, [hits, msPerBeat, opts.bpm, opts.drums, stop]);

  const cancel = useCallback(() => {
    stop();
    setPhase("idle");
  }, [stop]);

  /** On-screen strum button (no microphone, or for checking the idea first). */
  const tap = useCallback(() => strum(getAudioEngine().now() + settingsStore.get().latencyMs), [strum]);

  return { phase, states, beat, last, result, streak, bestStreak: session.current?.bestStreak ?? 0, start, cancel, tap };
}
