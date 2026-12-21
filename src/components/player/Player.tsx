"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Riff } from "@/lib/lesson/schema";
import { buildTimeline, beatsToMs } from "@/lib/lesson/timeline";
import { TUNINGS, openStringMidi, type StringNumber } from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";
import { describePosition, STRING_HINTS, wrongNoteAdvice } from "@/lib/music/describe";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { LookaheadScheduler, type ScheduledItem } from "@/lib/audio/scheduler";
import { PlayAlongSession, WaitModeSession, type RunResult } from "@/lib/game/scoring";
import { Playhead } from "@/lib/game/playhead";
import { recordPractice, recordRun, settingsStore, useProgress, useSettings, type RunOutcome, type ViewMode } from "@/lib/store/local";
import { Fretboard, type FretMarker } from "../Fretboard";
import { HighwayView, TabView, type NoteState } from "../NoteViews";
import { MicPanel } from "../MicPanel";
import { MicHealth } from "../MicHealth";
import { ActionBar, Button, Icon, RangeSlider, Segmented, Stars, Toggle } from "../ui";
import { Results } from "./Results";
import { findLesson } from "@/content/lessons";
import { exerciseOf, type ExerciseStep, type Lesson } from "@/lib/lesson/lessons";

export type Mode = "wait" | "playalong" | "practice";
type Phase = "ready" | "demo" | "countin" | "playing" | "results";

interface Feedback {
  tone: "good" | "nudge" | "info";
  text: string;
  id: number;
}

const MODE_LABEL: Record<Mode, string> = { wait: "Wait for me", playalong: "Play along", practice: "Practice" };
const MODE_INFO: Record<Mode, string> = {
  wait: "The riff waits for you. Play each note when you’re ready.",
  playalong: "The riff keeps moving at the tempo you pick. Hit each note in time.",
  practice: "No score. Loop the riff or one section as many times as you like.",
};

/**
 * When `external` is set (Dad vs Me, concerts) the run is not recorded here:
 * the result goes to `onResult` and the usual results card is not shown.
 */
export interface ExternalRun {
  onResult: (r: RunResult) => void;
  mode?: Mode;
  bpm?: number;
  /** Shown above the player, e.g. "Eoin's turn". */
  banner?: string;
}

export function Player({ riff, external }: { riff: Riff; external?: ExternalRun }) {
  const settings = useSettings();
  const progress = useProgress();
  const mic = useMicState();
  const tuning = TUNINGS[riff.tuning];
  const allowOctave = !settings.strictOctave;

  const [mode, setMode] = useState<Mode>(external?.mode ?? "wait");
  const [section, setSection] = useState<string>("all");
  const [bpm, setBpm] = useState(external?.bpm ?? riff.tempo.default);
  const externalRef = useRef(external);
  externalRef.current = external;
  const [phase, setPhase] = useState<Phase>("ready");
  const [states, setStates] = useState<NoteState[]>([]);
  const [current, setCurrent] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [wrongMarker, setWrongMarker] = useState<FretMarker | null>(null);
  const [flash, setFlash] = useState<FretMarker | null>(null);
  const [countIn, setCountIn] = useState<number | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [loops, setLoops] = useState(0);
  const [clickTrack, setClickTrack] = useState(true);
  const [guideNotes, setGuideNotes] = useState(false);
  const [detected, setDetected] = useState<number | null>(null);
  const [score, setScore] = useState({ points: 0, streak: 0 });
  const [tunedThisSession, setTunedThisSession] = useState(true);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [lessonCtx, setLessonCtx] = useState<{ lesson: Lesson; ex: ExerciseStep } | null>(null);

  const timeline = useMemo(() => buildTimeline(riff, section === "all" ? undefined : section), [riff, section]);
  const notes = timeline.notes;
  const msPerBeat = beatsToMs(1, bpm);

  const playhead = useRef(new Playhead()).current;
  const waitRef = useRef<WaitModeSession | null>(null);
  const playRef = useRef<PlayAlongSession | null>(null);
  const schedRef = useRef<LookaheadScheduler | null>(null);
  const zeroRef = useRef(0);
  const rafRef = useRef(0);
  const phaseRef = useRef<Phase>("ready");
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const feedbackId = useRef(0);
  phaseRef.current = phase;

  // Practice time: counts while a run, count-in or demo is active
  useEffect(() => {
    if (phase !== "playing" && phase !== "countin" && phase !== "demo") return;
    const t = setInterval(() => recordPractice(5), 5000);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => {
    setTunedThisSession(sessionStorage.getItem("rq.tuned") === "1");
    setCanFullscreen(Boolean(document.fullscreenEnabled));
    const lessonId = new URLSearchParams(window.location.search).get("lesson");
    const found = lessonId ? findLesson(lessonId) : null;
    const ex = found ? exerciseOf(found.lesson) : undefined;
    if (found && ex && ex.riffId === riff.id) {
      setLessonCtx({ lesson: found.lesson, ex });
      setMode(ex.mode);
      if (ex.section) setSection(ex.section);
      if (ex.bpm) setBpm(Math.min(riff.tempo.max, Math.max(riff.tempo.min, ex.bpm)));
    }
    const mq = window.matchMedia("(max-width: 640px)");
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [riff.id, riff.tempo.max, riff.tempo.min]);

  const say = useCallback((tone: Feedback["tone"], text: string) => {
    feedbackId.current += 1;
    setFeedback({ tone, text, id: feedbackId.current });
  }, []);

  const resetVisuals = useCallback(() => {
    setStates(notes.map((_, i) => (i === 0 ? "current" : "pending")));
    setCurrent(0);
    setWrongMarker(null);
    setFlash(null);
    setScore({ points: 0, streak: 0 });
    playhead.mode = "ease";
    playhead.jump(notes[0]?.beat ?? 0);
  }, [notes, playhead]);

  // Reset when the selection changes
  useEffect(() => {
    resetVisuals();
    setFeedback(null);
  }, [resetVisuals]);

  // Shared animation loop: eases the playhead in Wait/Practice
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      playhead.step();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playhead]);

  const stopEverything = useCallback(() => {
    schedRef.current?.stop();
    schedRef.current = null;
    cancelAnimationFrame(rafRef.current);
    setCountIn(null);
    getAudioEngine().clearSuppression();
  }, []);

  useEffect(() => stopEverything, [stopEverything]);

  const finish = useCallback(
    (r: RunResult) => {
      stopEverything();
      setResult(r);
      setPhase("results");
      if (settings.soundEffects) getAudioEngine().playSfx("complete");
      if (externalRef.current) {
        externalRef.current.onResult(r);
        return;
      }
      const challengeTempo = Boolean(riff.tempo.challenge && r.bpm >= riff.tempo.challenge);
      setOutcome(
        recordRun(
          riff.id,
          { stars: r.stars, accuracy: r.accuracy, score: r.score, bpm: r.bpm, xp: r.xp, notes: r.hits, mode: r.mode, challengeTempo },
          lessonCtx && (!lessonCtx.ex.section || lessonCtx.ex.section === section) ? { id: lessonCtx.lesson.id, stars: lessonCtx.ex.stars, mode: lessonCtx.ex.mode, xp: lessonCtx.lesson.xp } : undefined,
        ),
      );
    },
    [riff.id, riff.tempo.challenge, settings.soundEffects, stopEverything, lessonCtx, section],
  );

  /* ---------------- Listen (demo) ---------------- */
  const listen = useCallback(async () => {
    const engine = getAudioEngine();
    await engine.ensureContext();
    stopEverything();
    resetVisuals();
    stageRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    setPhase("demo");
    say("info", "Listen and watch. Your turn next.");
    const start = engine.now() + 250;
    zeroRef.current = start;
    const items: ScheduledItem[] = notes.map((n) => ({
      at: start + n.beat * msPerBeat,
      run: (at) => engine.playNote(n.midi, { atMs: at, durationMs: Math.min(n.beats * msPerBeat * 0.95, 1800) }),
    }));
    schedRef.current = new LookaheadScheduler(() => engine.now(), items);
    schedRef.current.start();
    playhead.mode = "clock";
    const end = start + timeline.totalBeats * msPerBeat;
    const loop = () => {
      const t = engine.now();
      const beat = (t - start) / msPerBeat;
      playhead.beat = Math.max(0, beat);
      let idx = 0;
      for (let i = 0; i < notes.length; i++) if (notes[i].beat <= beat + 0.01) idx = i;
      setCurrent(idx);
      if (t >= end) {
        stopEverything();
        setPhase("ready");
        resetVisuals();
        say("info", "Your turn. Press Start when you’re ready.");
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [msPerBeat, notes, playhead, resetVisuals, say, stopEverything, timeline.totalBeats]);

  /* ---------------- Start ---------------- */
  const start = useCallback(async () => {
    const engine = getAudioEngine();
    await engine.ensureContext();
    stopEverything();
    resetVisuals();
    setResult(null);
    setLoops(0);
    setFeedback(null);
    stageRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });

    if (mode === "wait" || mode === "practice") {
      waitRef.current = new WaitModeSession(notes, allowOctave);
      setPhase("playing");
      say("info", mic === "live" ? "Play the glowing note." : "No microphone: tap “I played it” after each note.");
      return;
    }

    // Play Along: one bar count-in, then the riff on the audio clock
    const session = new PlayAlongSession(notes, bpm, allowOctave, 0);
    playRef.current = session;
    const bar = riff.timeSignature.beatsPerBar;
    const t0 = engine.now() + 400;
    const zero = t0 + bar * msPerBeat;
    zeroRef.current = zero;
    const items: ScheduledItem[] = [];
    for (let b = 0; b < bar; b++) items.push({ at: t0 + b * msPerBeat, run: (at) => engine.playClick(at, b === 0) });
    if (clickTrack) {
      for (let b = 0; b < Math.ceil(timeline.totalBeats); b++) {
        items.push({ at: zero + b * msPerBeat, run: (at) => engine.playClick(at, b % bar === 0) });
      }
    }
    if (guideNotes && settings.headphones) {
      for (const n of notes) {
        items.push({ at: zero + n.beat * msPerBeat, run: (at) => engine.playNote(n.midi, { atMs: at, durationMs: Math.min(n.beats * msPerBeat, 1200), gain: 0.35, suppress: false }) });
      }
    }
    schedRef.current = new LookaheadScheduler(() => engine.now(), items);
    schedRef.current.start();
    setPhase("countin");
    playhead.mode = "clock";

    const loop = () => {
      const t = engine.now() - zero;
      playhead.beat = t / msPerBeat;
      if (t < 0) {
        setCountIn(Math.min(bar, Math.floor((t + bar * msPerBeat) / msPerBeat) + 1));
      } else if (phaseRef.current === "countin") {
        setCountIn(null);
        setPhase("playing");
      }
      const missed = session.tick(t - settings.latencyMs);
      if (missed.length) {
        setStates((prev) => {
          const next = [...prev];
          missed.forEach((i) => (next[i] = "missed"));
          return next;
        });
        setScore({ points: session.score, streak: session.streak });
      }
      // current = first pending note
      let idx = notes.length - 1;
      for (let i = 0; i < notes.length; i++) {
        if (session.stateOf(i) === "pending") {
          idx = i;
          break;
        }
      }
      setCurrent(idx);
      if (t - settings.latencyMs > session.endTime + 250) {
        finish(session.result(riff.tempo.min, riff.tempo.max, Boolean(riff.tempo.challenge && bpm >= riff.tempo.challenge)));
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [allowOctave, bpm, clickTrack, finish, guideNotes, mic, mode, msPerBeat, notes, playhead, resetVisuals, riff, say, settings.headphones, settings.latencyMs, stopEverything, timeline.totalBeats]);

  const stop = useCallback(() => {
    stopEverything();
    setPhase("ready");
    resetVisuals();
    setFeedback(null);
  }, [resetVisuals, stopEverything]);

  /* ---------------- Wait / Practice progression ---------------- */
  const advanceWait = useCallback(
    (outcome: ReturnType<WaitModeSession["submit"]>) => {
      const session = waitRef.current!;
      const n = notes[outcome.noteIndex];
      if (settings.soundEffects) getAudioEngine().playSfx("hit");
      setFlash({ string: n.string, fret: n.fret, kind: "correct", finger: n.finger, key: `flash-${outcome.noteIndex}-${Date.now()}` });
      setWrongMarker(null);
      if (outcome.finished) {
        if (mode === "practice") {
          setLoops((l) => l + 1);
          waitRef.current = new WaitModeSession(notes, allowOctave);
          setStates(notes.map((_, i) => (i === 0 ? "current" : "pending")));
          setCurrent(0);
          playhead.target = notes[0].beat;
          say("good", "Loop complete. Go again!");
          return;
        }
        setStates((prev) => prev.map((s, i) => (i === outcome.noteIndex ? "hit" : s)));
        finish(session.result(bpm, false));
        return;
      }
      setStates((prev) => prev.map((s, i) => (i === outcome.noteIndex ? "hit" : i === session.index ? "current" : s)));
      setCurrent(session.index);
      playhead.target = notes[session.index].beat;
      const praise = ["Nice!", "Yes!", "Got it!", "Clean!", "Rock on!"];
      say("good", praise[outcome.noteIndex % praise.length]);
    },
    [allowOctave, bpm, finish, mode, notes, playhead, say, settings.soundEffects],
  );

  const selfCheck = useCallback(() => {
    const session = waitRef.current;
    if (!session || phase !== "playing") return;
    advanceWait(session.selfCheck());
  }, [advanceWait, phase]);

  /* ---------------- Microphone note events ---------------- */
  useNoteEvents((ev) => {
    setDetected(ev.midi);
    const p = phaseRef.current;
    if (p !== "playing" && p !== "countin") return;

    if ((mode === "wait" || mode === "practice") && waitRef.current && p === "playing") {
      const session = waitRef.current;
      const expected = session.current;
      if (!expected) return;
      const out = session.submit(ev.midi, ev.kind);
      if (out.result === "correct") advanceWait(out);
      else if (out.result === "wrong") {
        if (settings.soundEffects) getAudioEngine().playSfx("miss");
        const diff = ev.midi - expected.midi;
        say("nudge", wrongNoteAdvice(noteName(ev.midi), diff));
        const fret = ev.midi - openStringMidi(tuning, expected.string);
        setWrongMarker(fret >= 0 && fret <= 15 ? { string: expected.string, fret, kind: "wrong", label: noteName(ev.midi, false), key: `wrong-${Date.now()}` } : null);
        const idx = out.noteIndex;
        setStates((prev) => prev.map((s, i) => (i === idx ? "wrong" : s)));
        setTimeout(() => setStates((prev) => prev.map((s, i) => (i === idx && s === "wrong" ? "current" : s))), 500);
      }
      return;
    }

    if (mode === "playalong" && playRef.current) {
      const session = playRef.current;
      const t = ev.time - settings.latencyMs - zeroRef.current;
      const r = session.submit(ev.midi, t);
      if (r && r !== "wrong") {
        setStates((prev) => prev.map((s, i) => (i === r.noteIndex ? (r.judgement as NoteState) : s)));
        const late = r.deltaMs > 0 ? "late" : "early";
        say("good", r.judgement === "perfect" ? "Perfect!" : `${r.judgement === "great" ? "Great" : "Good"}, a little ${late}`);
        const n = notes[r.noteIndex];
        setFlash({ string: n.string, fret: n.fret, kind: "correct", finger: n.finger, key: `flash-${r.noteIndex}` });
      } else if (r === "wrong") {
        say("nudge", `That was ${noteName(ev.midi)}. Keep going!`);
      }
      setScore({ points: session.score, streak: session.streak });
    }
  });

  /* ---------------- Fretboard markers ---------------- */
  const markers = useMemo<FretMarker[]>(() => {
    const out: FretMarker[] = [];
    const n = notes[current];
    const showUpcoming = phase !== "demo";
    if (n && phase !== "results") {
      if (showUpcoming) {
        const seen = new Set([`${n.string}-${n.fret}`]);
        for (const u of notes.slice(current + 1, current + 4)) {
          const k = `${u.string}-${u.fret}`;
          if (seen.has(k)) continue;
          seen.add(k);
          out.push({ string: u.string, fret: u.fret, kind: "upcoming", finger: u.finger });
        }
      }
      out.push({ string: n.string, fret: n.fret, kind: "next", finger: n.finger, key: `next-${current}` });
    }
    if (flash) out.push(flash);
    if (wrongMarker) out.push(wrongMarker);
    if (phase === "ready" && detected !== null && mic === "live") {
      for (let s = 1 as StringNumber; s <= 6; s = (s + 1) as StringNumber) {
        const f = detected - openStringMidi(tuning, s);
        if (f >= 0 && f <= 15) out.push({ string: s, fret: f, kind: "detected", label: noteName(detected, false) });
      }
    }
    return out;
  }, [current, detected, flash, mic, notes, phase, tuning, wrongMarker]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 450);
    return () => clearTimeout(t);
  }, [flash]);

  const onTap = useCallback(
    async (s: StringNumber, f: number) => {
      if (phaseRef.current === "countin" || (phaseRef.current === "playing" && mode === "playalong")) return;
      const engine = getAudioEngine();
      await engine.ensureContext();
      engine.playNote(openStringMidi(tuning, s) + f, { durationMs: 1200 });
    },
    [mode, tuning],
  );

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else containerRef.current?.requestFullscreen?.().catch(() => undefined);
  };

  const view = settings.view;
  const setView = (v: ViewMode) => settingsStore.set({ view: v });
  const currentNote = notes[current];
  const busy = phase === "playing" || phase === "countin" || phase === "demo";
  const best = progress.best[riff.id];
  const needsMic = mode === "playalong" && mic !== "live";

  const fretboardEl = (
    <Fretboard
      tuning={tuning}
      frets={narrow && Math.max(...notes.map((n) => n.fret)) <= 12 ? 12 : 15}
      handedness={settings.handedness}
      showNoteNames={settings.showNoteNames}
      markers={markers}
      highlightStrings={currentNote && phase !== "results" ? [currentNote.string] : []}
      onTap={onTap}
      ariaLabel={currentNote ? `Fretboard. Next: ${describePosition(currentNote.string, currentNote.fret, currentNote.finger)}` : "Fretboard"}
    />
  );
  const viewProps = { notes, totalBeats: timeline.totalBeats, beatsPerBar: riff.timeSignature.beatsPerBar, states, playhead, tuning };

  return (
    <div ref={containerRef} className="mx-auto flex min-h-dvh w-full max-w-[1400px] flex-col gap-4 overflow-y-auto px-3 pt-3 sm:px-6">
      {/* Top bar */}
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="display truncate text-3xl text-bone sm:text-4xl">{riff.title}</h1>
          <p className="truncate text-sm text-steel">
            {riff.artist}
            {best ? (
              <span className="ml-3 inline-flex translate-y-[3px] items-center">
                <Stars count={best.stars} size={15} />
              </span>
            ) : null}
          </p>
        </div>
        <span
          className={`hidden items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold sm:inline-flex ${mic === "live" ? "bg-neon/10 text-neon" : "bg-white/5 text-steel"}`}
          aria-live="polite"
        >
          <Icon name={mic === "live" ? "mic" : "mic-off"} size={16} />
          {mic === "live" ? "Listening" : "Mic off"}
        </span>
        {canFullscreen && (
          <Button variant="ghost" onClick={toggleFullscreen} aria-label="Toggle fullscreen practice">
            <Icon name="expand" />
          </Button>
        )}
      </header>

      {external?.banner && (
        <p className="rounded-xl border border-blaze/40 bg-blaze/10 px-4 py-3 text-lg font-semibold text-bone" data-testid="external-banner">
          {external.banner}
        </p>
      )}

      {lessonCtx && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-neon/30 bg-neon/10 px-4 py-3" data-testid="lesson-banner">
          <span className="flex-1 text-bone">
            <strong>Lesson: {lessonCtx.lesson.title}.</strong> Get {lessonCtx.ex.stars} star{lessonCtx.ex.stars > 1 ? "s" : ""} in {lessonCtx.ex.mode === "playalong" ? "Play Along" : "Wait for Me"}
            {lessonCtx.ex.section ? ` on “${riff.sections.find((x) => x.id === lessonCtx.ex.section)?.name}”` : ""}.
          </span>
          <Link href={`/learn/${lessonCtx.lesson.id}`} className="text-sm font-semibold text-neon hover:underline">
            Back to lesson
          </Link>
        </div>
      )}

      <p className="hidden items-center gap-2 rounded-xl bg-volt/10 px-4 py-2 text-sm text-volt-light portrait:max-md:flex">
        Turn your device sideways for a bigger fretboard.
      </p>

      {/* Tuning check */}
      {!tunedThisSession && settings.tuningCheckBeforePractice && phase === "ready" && (
        <div className="panel flex flex-wrap items-center gap-3 px-4 py-3">
          <span className="basis-full text-sm text-bone sm:flex-1 sm:basis-auto">Quick tuning check first? An in-tune guitar makes scoring fairer.</span>
          <Link href={`/tuner?next=/play/${riff.id}`} className="focus-ring rounded-lg px-3 py-2 text-sm font-semibold text-volt-light hover:bg-volt/10">
            Tune now
          </Link>
          <button
            type="button"
            className="focus-ring rounded-lg px-3 py-2 text-sm font-semibold text-steel hover:text-bone"
            onClick={() => {
              sessionStorage.setItem("rq.tuned", "1");
              setTunedThisSession(true);
            }}
          >
            My guitar is tuned
          </button>
        </div>
      )}

      {/* Stage: instruction + views */}
      <section ref={stageRef} className="panel relative scroll-mt-3 overflow-hidden p-3 sm:p-5" aria-label="Practice stage">
        <div className="mb-3 flex min-h-[64px] flex-wrap items-center gap-x-6 gap-y-2 px-1">
          <div className="min-w-0 flex-1" aria-live="polite">
            {currentNote && phase !== "results" ? (
              <>
                <p className="display text-[1.7rem] leading-tight text-bone sm:text-4xl" data-testid="instruction">
                  {describePosition(currentNote.string, currentNote.fret, currentNote.finger)}
                </p>
                <p className="text-sm text-steel">
                  {STRING_HINTS[currentNote.string]} string · note {noteName(currentNote.midi)} · {current + 1} of {notes.length}
                </p>
              </>
            ) : null}
          </div>
          {mode === "playalong" && (phase === "playing" || phase === "countin") && (
            <div className="text-right">
              <p className="display-wide text-3xl text-bone" data-testid="score">
                {score.points.toLocaleString("en-GB")}
              </p>
              <p className="text-sm font-semibold text-neon">{score.streak >= 8 ? `x${Math.min(4, 1 + Math.floor(score.streak / 8))} combo` : `${score.streak} in a row`}</p>
            </div>
          )}
          {mode === "practice" && phase === "playing" && (
            <p className="display-wide text-xl text-neon">
              {loops} loop{loops === 1 ? "" : "s"}
            </p>
          )}
        </div>

        <div className="relative flex flex-col">
          {(view === "fretboard" || view === "combined" || view === "highway") && (
            <div className={view === "highway" ? "order-2 mt-3" : "order-1"}>{fretboardEl}</div>
          )}
          {(view === "tab" || view === "combined") && (
            <div className={`${view === "combined" ? "mt-3" : ""} order-2 rounded-xl bg-stage-800 px-1 py-2`}>
              <TabView {...viewProps} />
            </div>
          )}
          {view === "highway" && (
            <div className="order-1 overflow-hidden rounded-xl">
              <HighwayView {...viewProps} />
            </div>
          )}

          <AnimatePresence>
            {countIn !== null && (
              <motion.div
                key={countIn}
                initial={{ scale: 1.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-none absolute inset-0 grid place-items-center"
              >
                <span className="display text-[9rem] text-bone drop-shadow-[0_0_30px_rgba(157,92,255,0.9)]">{countIn}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Feedback line */}
        <div className="mt-3 flex min-h-[52px] items-center justify-between gap-3 px-1">
          <AnimatePresence mode="wait">
            {feedback && (
              <motion.p
                key={feedback.id}
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                data-testid="feedback"
                className={`text-lg font-bold ${feedback.tone === "good" ? "text-neon" : feedback.tone === "nudge" ? "text-blaze-light" : "text-bone"}`}
              >
                {feedback.text}
              </motion.p>
            )}
          </AnimatePresence>
          {phase === "playing" && (mode === "wait" || mode === "practice") && mic !== "live" && (
            <Button variant="primary" size="lg" onClick={selfCheck} data-testid="self-check">
              <Icon name="check" /> I played it
            </Button>
          )}
        </div>
      </section>

      <p className="px-1 text-sm text-steel">{needsMic ? "Play Along needs the microphone so it can hear your timing." : MODE_INFO[mode]}</p>

      {mic !== "live" && <MicPanel compact />}
      <MicHealth />

      {/* Controls */}
      <section className="grid gap-4 lg:grid-cols-[1fr_1fr]" aria-label="Practice options">
        <div className="panel flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-16 text-sm font-semibold text-steel">Mode</span>
            <Segmented<Mode>
              label="Learning mode"
              value={mode}
              onChange={(m) => {
                if (busy) stop();
                setMode(m);
              }}
              options={[
                { value: "wait", label: "Wait for me" },
                { value: "playalong", label: "Play along" },
                { value: "practice", label: "Practice" },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-16 text-sm font-semibold text-steel">Loop</span>
            <Segmented<string>
              label="Section"
              size="sm"
              value={section}
              onChange={(s) => {
                if (busy) stop();
                setSection(s);
              }}
              options={[{ value: "all", label: "Whole riff" }, ...riff.sections.map((s) => ({ value: s.id, label: s.name }))]}
            />
          </div>
          <RangeSlider
            id="tempo"
            label="Tempo"
            value={bpm}
            min={riff.tempo.min}
            max={riff.tempo.max}
            onChange={(v) => !busy && setBpm(v)}
            valueLabel={`${bpm} BPM${riff.tempo.challenge && bpm >= riff.tempo.challenge ? " · challenge" : ""}`}
          />
        </div>
        <div className="panel flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-16 text-sm font-semibold text-steel">View</span>
            <Segmented<ViewMode>
              label="View"
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: "combined", label: "Both" },
                { value: "fretboard", label: "Fretboard" },
                { value: "tab", label: "Tab" },
                { value: "highway", label: "Highway" },
              ]}
            />
          </div>
          <div className="divide-y divide-white/[0.06]">
            <Toggle id="names" label="Show note names" checked={settings.showNoteNames} onChange={(v) => settingsStore.set({ showNoteNames: v })} />
            {mode === "playalong" && <Toggle id="click" label="Click track" description="A tick on every beat while you play." checked={clickTrack} onChange={setClickTrack} />}
            {mode === "playalong" && (
              <Toggle
                id="guide"
                label="Guide notes"
                description={settings.headphones ? "Plays each note quietly as you go." : "Needs headphones, so the app does not hear itself. Turn on in Sound check."}
                checked={guideNotes && settings.headphones}
                onChange={(v) => settings.headphones && setGuideNotes(v)}
              />
            )}
          </div>
        </div>
      </section>

      <section className="panel p-4 sm:p-5">
        <h2 className="display-wide text-lg text-bone">How to play it</h2>
        <ul className="mt-2 space-y-1.5 text-[0.95rem] text-steel">
          {riff.instructions.map((t) => (
            <li key={t} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-volt" />
              {t}
            </li>
          ))}
          {riff.tips.map((t) => (
            <li key={t} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-neon" />
              {t}
            </li>
          ))}
        </ul>
        {riff.licenceNote && <p className="mt-3 text-xs text-steel-dim">{riff.licenceNote}</p>}
      </section>

      {phase !== "results" && (
        <ActionBar width="max-w-[1400px]">
          {!busy ? (
            <>
              <Button variant="go" size="lg" onClick={start} disabled={needsMic} data-testid="start" className="min-w-[160px] flex-1 sm:flex-none sm:px-10">
                <Icon name="play" size={22} /> {mode === "playalong" ? "Start play along" : mode === "practice" ? "Start practice" : "Start"}
              </Button>
              <Button variant="secondary" size="lg" onClick={listen} className="flex-1 sm:flex-none">
                <Icon name="ear" size={20} /> Listen first
              </Button>
            </>
          ) : (
            <Button variant="warn" size="lg" onClick={stop} data-testid="stop" className="min-w-[160px]">
              <Icon name="stop" size={20} /> Stop
            </Button>
          )}
          <span className="hidden flex-1 text-right text-sm text-steel md:block">
            {MODE_LABEL[mode]} · {bpm} BPM
          </span>
        </ActionBar>
      )}

      <AnimatePresence>
        {phase === "results" && result && !external && (
          <Results
            result={result}
            outcome={outcome}
            lessonId={lessonCtx?.lesson.id}
            onAgain={(newBpm) => {
              if (newBpm) setBpm(newBpm);
              setPhase("ready");
              resetVisuals();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
