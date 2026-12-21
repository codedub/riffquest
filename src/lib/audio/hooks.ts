"use client";
import { useEffect, useRef, useState } from "react";
import { getAudioEngine, type AudioEngine, type LiveFrame, type MicState } from "./engine";
import type { NoteEvent } from "./tracker";

export function useEngine(): AudioEngine | null {
  const [engine, setEngine] = useState<AudioEngine | null>(null);
  useEffect(() => setEngine(getAudioEngine()), []);
  return engine;
}

export function useMicState(): MicState {
  const [state, setState] = useState<MicState>("idle");
  useEffect(() => {
    const e = getAudioEngine();
    setState(e.micState);
    return e.onState(setState);
  }, []);
  return state;
}

/** Latest analysis frame, refreshed at screen rate (not every 10 ms poll). */
export function useLiveFrame(): LiveFrame | null {
  const [frame, setFrame] = useState<LiveFrame | null>(null);
  useEffect(() => {
    const e = getAudioEngine();
    let raf = 0;
    let latest: LiveFrame | null = null;
    const off = e.onFrame((f) => {
      latest = f;
    });
    const loop = () => {
      if (latest) setFrame(latest);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, []);
  return frame;
}

/** Subscribe to detected notes. The handler may change between renders. */
export function useNoteEvents(handler: (e: NoteEvent) => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => getAudioEngine().onNote((ev) => ref.current(ev)), []);
}
