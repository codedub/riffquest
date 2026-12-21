"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { LookaheadScheduler, type ScheduledItem } from "@/lib/audio/scheduler";
import { DIFFICULTIES, arcadeKey, difficulty, generateRound, type Difficulty } from "@/lib/game/arcade";
import { PlayAlongSession, WaitModeSession, comboMultiplier, starsForPlayAlong, xpForRun, type Judgement } from "@/lib/game/scoring";
import { Playhead } from "@/lib/game/playhead";
import { ACHIEVEMENTS, titleForLevel } from "@/lib/game/progression";
import { recordArcade, recordPractice, useHydrated, useProgress, useSettings, type ArcadeOutcome } from "@/lib/store/local";
import type { TimedNote } from "@/lib/lesson/timeline";
import { HighwayCanvas, type GemState, type HighwayHandle } from "./HighwayCanvas";
import { MicPanel } from "../MicPanel";
import { MicHealth } from "../MicHealth";
import { Button, Icon, RangeSlider, Segmented, Stars, Toggle, buttonClass } from "../ui";

const GAME = "riff-runner";
type Phase = "menu" | "countin" | "playing" | "results";
type Mode = "play" | "practice";

interface Summary {
  mode: Mode;
  score: number;
  accuracy: number;
  bestCombo: number;
  stars: 0 | 1 | 2 | 3;
  judgements: Record<Judgement, number>;
  outcome: ArcadeOutcome | null;
  total: number;
}

const LABEL: Record<string, string> = { perfect: "Perfect!", great: "Great!", good: "Good" };

export function RiffRunner() {
  const hydrated = useHydrated();
  const settings = useSettings();
  const progress = useProgress();
  const mic = useMicState();
  const reduced = useReducedMotion() || settings.motion === "reduced";

  const [diff, setDiff] = useState<Difficulty>("easy");
  const [bpm, setBpm] = useState(difficulty("easy").bpm.default);
  const [mode, setMode] = useState<Mode>("play");
  const [clickTrack, setClickTrack] = useState(true);
  const [seed, setSeed] = useState(() => Date.now() % 100000);
  const [phase, setPhase] = useState<Phase>("menu");
  const [countIn, setCountIn] = useState<number | null>(null);
  const [hud, setHud] = useState({ score: 0, streak: 0, hype: 0.5, hits: 0 });
  const [summary, setSummary] = useState<Summary | null>(null);

  const notes = useMemo<TimedNote[]>(() => generateRound(diff, seed), [diff, seed]);
  const statesRef = useRef<GemState[]>([]);
  const beatRef = useRef(-4);
  const playhead = useRef(new Playhead()).current;
  const highway = useRef<HighwayHandle>(null);
  const playRef = useRef<PlayAlongSession | null>(null);
  const waitRef = useRef<WaitModeSession | null>(null);
  const schedRef = useRef<LookaheadScheduler | null>(null);
  const rafRef = useRef(0);
  const zeroRef = useRef(0);
  const phaseRef = useRef<Phase>("menu");
  const hypeRef = useRef(0.5);
  phaseRef.current = phase;
  const msPerBeat = 60000 / bpm;
  const getBeat = useCallback(() => beatRef.current, []);

  useEffect(() => setBpm(difficulty(diff).bpm.default), [diff]);

  // Practice time while a round is running
  useEffect(() => {
    if (phase !== "playing" && phase !== "countin") return;
    const t = setInterval(() => recordPractice(5), 5000);
    return () => clearInterval(t);
  }, [phase]);

  const stopAll = useCallback(() => {
    schedRef.current?.stop();
    schedRef.current = null;
    cancelAnimationFrame(rafRef.current);
    setCountIn(null);
  }, []);
  useEffect(() => stopAll, [stopAll]);

  const resetStates = useCallback(() => {
    statesRef.current = notes.map((_, i) => (i === 0 ? "current" : "pending"));
    hypeRef.current = 0.5;
    setHud({ score: 0, streak: 0, hype: 0.5, hits: 0 });
  }, [notes]);

  const bumpHype = (d: number) => {
    hypeRef.current = Math.max(0, Math.min(1, hypeRef.current + d));
  };

  const finishPlay = useCallback(() => {
    stopAll();
    const s = playRef.current!;
    const r = s.result(difficulty(diff).bpm.min, difficulty(diff).bpm.max, false);
    const stars = starsForPlayAlong(r.accuracy, r.timing ?? 0);
    const xp = stars === 0 ? 5 : xpForRun(stars, notes.length, false);
    const outcome = recordArcade(arcadeKey(GAME, diff), { score: s.score, accuracy: r.accuracy, bestCombo: s.bestStreak, xp, notes: r.hits });
    if (settings.soundEffects) getAudioEngine().playSfx("complete");
    setSummary({ mode: "play", score: s.score, accuracy: r.accuracy, bestCombo: s.bestStreak, stars, judgements: r.judgements, outcome, total: notes.length });
    setPhase("results");
  }, [diff, notes.length, settings.soundEffects, stopAll]);

  const start = useCallback(async () => {
    const engine = getAudioEngine();
    await engine.ensureContext();
    stopAll();
    resetStates();
    setSummary(null);

    if (mode === "practice") {
      waitRef.current = new WaitModeSession(notes, !settings.strictOctave);
      playhead.mode = "ease";
      playhead.jump(notes[0].beat - 2);
      playhead.target = notes[0].beat;
      setPhase("playing");
      const loop = () => {
        beatRef.current = playhead.step();
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
      return;
    }

    const session = new PlayAlongSession(notes, bpm, !settings.strictOctave, 0);
    playRef.current = session;
    const t0 = engine.now() + 400;
    const zero = t0 + 4 * msPerBeat;
    zeroRef.current = zero;
    const items: ScheduledItem[] = [];
    for (let b = 0; b < 4; b++) items.push({ at: t0 + b * msPerBeat, run: (at) => engine.playClick(at, b === 0) });
    const last = notes[notes.length - 1];
    if (clickTrack) for (let b = 0; b < Math.ceil(last.beat + last.beats); b++) items.push({ at: zero + b * msPerBeat, run: (at) => engine.playClick(at, b % 4 === 0) });
    schedRef.current = new LookaheadScheduler(() => engine.now(), items);
    schedRef.current.start();
    setPhase("countin");

    const loop = () => {
      const t = engine.now() - zero;
      beatRef.current = t / msPerBeat;
      if (t < 0) setCountIn(Math.min(4, Math.floor((t + 4 * msPerBeat) / msPerBeat) + 1));
      else if (phaseRef.current === "countin") {
        setCountIn(null);
        setPhase("playing");
      }
      const missed = session.tick(t - settings.latencyMs);
      if (missed.length) {
        missed.forEach((i) => (statesRef.current[i] = "missed"));
        bumpHype(-0.1 * missed.length);
        setHud((h) => ({ ...h, streak: 0, hype: hypeRef.current }));
      }
      const cur = statesRef.current.findIndex((s, i) => s !== "hit" && s !== "missed" && session.stateOf(i) === "pending");
      statesRef.current.forEach((s, i) => {
        if (s === "current" && i !== cur) statesRef.current[i] = "pending";
      });
      if (cur >= 0) statesRef.current[cur] = "current";
      if (t - settings.latencyMs > session.endTime + 300) {
        finishPlay();
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [bpm, clickTrack, finishPlay, mode, msPerBeat, notes, playhead, resetStates, settings.latencyMs, settings.strictOctave, stopAll]);

  const stop = () => {
    stopAll();
    setPhase("menu");
    beatRef.current = -4;
  };

  useNoteEvents((ev) => {
    const p = phaseRef.current;
    if (p !== "playing" && p !== "countin") return;

    if (mode === "practice" && waitRef.current) {
      const w = waitRef.current;
      const out = w.submit(ev.midi, ev.kind);
      if (out.result === "correct") {
        statesRef.current[out.noteIndex] = "hit";
        highway.current?.burst(out.noteIndex, "Yes!");
        if (settings.soundEffects) getAudioEngine().playSfx("hit");
        setHud((h) => ({ ...h, hits: h.hits + 1 }));
        if (out.finished) {
          stopAll();
          setSummary({ mode: "practice", score: 0, accuracy: w.firstTry / notes.length, bestCombo: 0, stars: 0, judgements: { perfect: 0, great: 0, good: 0, miss: 0 }, outcome: null, total: notes.length });
          setPhase("results");
          return;
        }
        statesRef.current[w.index] = "current";
        playhead.target = notes[w.index].beat;
      } else if (out.result === "wrong") highway.current?.nudge(out.noteIndex);
      return;
    }

    const s = playRef.current;
    if (!s) return;
    const r = s.submit(ev.midi, ev.time - settings.latencyMs - zeroRef.current);
    if (r && r !== "wrong") {
      statesRef.current[r.noteIndex] = "hit";
      highway.current?.burst(r.noteIndex, LABEL[r.judgement] ?? "Good");
      bumpHype(r.judgement === "perfect" ? 0.08 : 0.05);
      setHud((h) => ({ score: s.score, streak: s.streak, hype: hypeRef.current, hits: h.hits + 1 }));
    } else if (r === "wrong") {
      const cur = statesRef.current.findIndex((x) => x === "current");
      if (cur >= 0) highway.current?.nudge(cur);
      bumpHype(-0.04);
      setHud((h) => ({ ...h, streak: 0, hype: hypeRef.current }));
    }
  });

  if (!hydrated) return null;
  const def = difficulty(diff);
  const running = phase === "playing" || phase === "countin";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-4 px-3 pb-8 pt-3 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/arcade" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to the arcade">
          <Icon name="back" />
        </Link>
        <h1 className="display flex-1 text-4xl text-bone">Riff Runner</h1>
        {running && (
          <Button variant="warn" onClick={stop} data-testid="rr-stop">
            <Icon name="stop" size={18} /> Stop
          </Button>
        )}
      </header>

      {/* Stage */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.07]" style={{ height: "min(68vh, 640px)" }} aria-label="Game">
        <HighwayCanvas ref={highway} notes={notes} getBeat={getBeat} states={statesRef} beatsPerBar={4} handedness={settings.handedness} reducedMotion={Boolean(reduced)} lookAhead={mode === "practice" ? 5 : 4} />

        {running && (
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4">
            {mode === "play" ? (
              <>
                <div>
                  <p className="display-wide text-4xl text-bone drop-shadow" data-testid="rr-score">
                    {hud.score.toLocaleString("en-GB")}
                  </p>
                  <p className="text-sm font-semibold text-neon">{hud.streak > 0 ? `${hud.streak} in a row` : " "}</p>
                </div>
                <motion.p key={comboMultiplier(hud.streak)} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="display text-5xl text-blaze drop-shadow">
                  x{comboMultiplier(hud.streak)}
                </motion.p>
                <div className="w-40">
                  <p className="text-right text-xs font-semibold text-steel">Crowd hype</p>
                  <div className="mt-1 h-3 overflow-hidden rounded-full bg-stage-950/80">
                    <div className="h-full rounded-full bg-gradient-to-r from-volt via-neon to-blaze transition-[width] duration-200" style={{ width: `${hud.hype * 100}%` }} />
                  </div>
                </div>
              </>
            ) : (
              <p className="rounded-xl bg-stage-950/70 px-4 py-2 font-semibold text-bone" data-testid="rr-practice-hits">
                Practice: {hud.hits} of {notes.length}. The highway waits for you.
              </p>
            )}
          </div>
        )}

        <AnimatePresence>
          {countIn !== null && (
            <motion.div key={countIn} initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="display text-[10rem] text-bone drop-shadow-[0_0_30px_rgba(157,92,255,0.9)]">{countIn}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {phase === "menu" && (
          <div className="absolute inset-0 grid place-items-center bg-stage-950/55 p-4">
            <div className="w-full max-w-md text-center">
              <p className="display text-6xl text-bone">Ready?</p>
              <p className="mt-2 text-bone/90">Notes fly down the highway. Play each one on your guitar as it reaches the line. Columns are strings, numbers are frets.</p>
              <Button variant="go" size="xl" className="mt-6 w-full" onClick={start} disabled={mic !== "live"} data-testid="rr-start">
                <Icon name="play" size={26} /> {mode === "practice" ? "Start practice" : "Start"}
              </Button>
              {mic !== "live" && <p className="mt-3 text-sm text-blaze-light">Riff Runner uses your guitar as the controller, so turn on the microphone below.</p>}
            </div>
          </div>
        )}

        {phase === "results" && summary && <ResultsOverlay summary={summary} onAgain={() => start()} onNew={() => { setSeed(Date.now() % 100000); setPhase("menu"); }} />}
      </section>

      {mic !== "live" && <MicPanel compact />}
      <MicHealth />

      {!running && (
        <section className="grid gap-4 lg:grid-cols-[1.3fr_1fr]" aria-label="Game options">
          <div className="panel p-4 sm:p-5">
            <h2 className="display-wide text-lg text-bone">Level</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {DIFFICULTIES.map((d) => {
                const best = progress.arcade?.[arcadeKey(GAME, d.id)];
                return (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={diff === d.id}
                    onClick={() => {
                      setDiff(d.id);
                      setPhase("menu");
                    }}
                    className={`focus-ring rounded-2xl border p-4 text-left ${diff === d.id ? "border-volt bg-volt/15" : "border-white/10 bg-stage-900 hover:border-white/25"}`}
                  >
                    <p className="display-wide text-lg text-bone">{d.name}</p>
                    <p className="mt-1 text-xs text-steel">{d.description}</p>
                    <p className="mt-2 text-xs font-semibold text-blaze-light">{best ? `Best ${best.score.toLocaleString("en-GB")} · combo ${best.bestCombo}` : "No score yet"}</p>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="panel flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold text-steel">Mode</span>
              <Segmented<Mode>
                label="Mode"
                size="sm"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setPhase("menu");
                }}
                options={[
                  { value: "play", label: "Play for score" },
                  { value: "practice", label: "Practice" },
                ]}
              />
            </div>
            <RangeSlider id="rr-tempo" label="Tempo" min={def.bpm.min} max={def.bpm.max} value={bpm} onChange={setBpm} valueLabel={`${bpm} BPM`} />
            {mode === "play" && <Toggle id="rr-click" label="Click track" checked={clickTrack} onChange={setClickTrack} />}
            <Button variant="ghost" onClick={() => setSeed(Date.now() % 100000)}>
              <Icon name="repeat" size={18} /> New riff
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

function ResultsOverlay({ summary, onAgain, onNew }: { summary: Summary; onAgain: () => void; onNew: () => void }) {
  const o = summary.outcome;
  const pct = Math.round(summary.accuracy * 100);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center overflow-y-auto bg-stage-950/80 p-4 backdrop-blur-sm" data-testid="rr-results">
      <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="w-full max-w-md text-center">
        {summary.mode === "practice" ? (
          <>
            <p className="display text-5xl text-bone">Practice round done!</p>
            <p className="mt-2 text-steel">{pct}% first try. Ready to play for score?</p>
          </>
        ) : (
          <>
            {o?.newBest && <p className="mx-auto mb-2 w-fit rounded-full bg-blaze px-4 py-1 text-sm font-black text-stage-950">New personal best!</p>}
            <p className="display-wide text-6xl text-bone" data-testid="rr-final-score">
              {summary.score.toLocaleString("en-GB")}
            </p>
            <div className="mt-2 flex justify-center">
              <Stars count={summary.stars} size={40} />
            </div>
            <p className="mt-3 text-steel">
              {pct}% hit · best combo {summary.bestCombo} · {summary.judgements.perfect} perfect, {summary.judgements.great} great, {summary.judgements.good} good, {summary.judgements.miss} missed
            </p>
            {o && <p className="display-wide mt-3 text-2xl text-blaze">+{o.xpGained} XP</p>}
            {o && o.levelAfter > o.levelBefore && <p className="mt-2 font-semibold text-volt-light">Level {o.levelAfter}! {titleForLevel(o.levelAfter)}</p>}
            {o?.newAchievements.map((k) => (
              <p key={k} className="mt-1 font-semibold text-bone">
                Achievement unlocked: {ACHIEVEMENTS.find((a) => a.key === k)?.name}
              </p>
            ))}
          </>
        )}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button variant="go" size="lg" onClick={onAgain} data-testid="rr-again">
            Same riff again
          </Button>
          <Button size="lg" onClick={onNew}>
            New riff
          </Button>
          <Link href="/arcade" className={buttonClass("ghost", "lg")}>
            Arcade
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}
