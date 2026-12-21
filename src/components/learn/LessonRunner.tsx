"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { WORLDS } from "@/content/lessons";
import { getRiff } from "@/content/riffs";
import type { Lesson, LessonStep } from "@/lib/lesson/lessons";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { TUNINGS, fretToMidi, type StringNumber } from "@/lib/music/guitar";
import { noteName, notesMatch } from "@/lib/music/notes";
import { describePosition, wrongNoteAdvice } from "@/lib/music/describe";
import { ACHIEVEMENTS, titleForLevel } from "@/lib/game/progression";
import { completeLesson, settingsStore, useHydrated, useProgress, useSettings } from "@/lib/store/local";
import { Fretboard, type FretMarker } from "../Fretboard";
import { MicPanel } from "../MicPanel";
import { ActionBar, Button, Icon, LinkButton, Stars, buttonClass } from "../ui";
import { LessonVisual, StaticTab } from "./Visuals";
import { ChordChanges, ChordCheck } from "../chords/ChordViews";
import { RhythmDrill } from "../rhythm/RhythmDrill";

/** What still needs doing before Next lights up. */
const HINTS: Partial<Record<LessonStep["type"], string>> = {
  choice: "Pick the right answer to carry on",
  checklist: "Tick each one to carry on",
  tap: "Tap the right spot to carry on",
  play: "Play the note to carry on",
  tuner: "Tune up to carry on",
  chord: "Play the chord to carry on",
  changes: "Finish the changes to carry on",
  rhythm: "Press Start and strum along",
};

export function LessonRunner({ lesson }: { lesson: Lesson }) {
  const hydrated = useHydrated();
  const progress = useProgress();
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [finished, setFinished] = useState<ReturnType<typeof completeLesson> | null>(null);

  useEffect(() => {
    const s = Number(new URLSearchParams(window.location.search).get("step"));
    if (Number.isInteger(s) && s > 0 && s < lesson.steps.length) setStep(s);
  }, [lesson.steps.length]);
  useEffect(() => setReady(false), [step]);

  if (!hydrated) return null;
  const current = lesson.steps[step];
  const last = step === lesson.steps.length - 1;
  const world = WORLDS.find((w) => w.lessons.some((l) => l.id === lesson.id))!;
  const idx = world.lessons.findIndex((l) => l.id === lesson.id);
  const nextLesson = world.lessons[idx + 1];
  const autoReady = current.type === "info";

  const finish = () => {
    setFinished(completeLesson(lesson.id, lesson.xp));
    if (settingsStore.get().soundEffects) getAudioEngine().ensureContext().then(() => getAudioEngine().playSfx("complete"));
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/learn" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to the world map">
          <Icon name="back" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neon">
            World {world.id} · {lesson.boss ? "Boss" : `Lesson ${idx + 1}`}
          </p>
          <h1 className="display truncate text-3xl text-bone">{lesson.title}</h1>
        </div>
        {progress.lessons?.[lesson.id] && <Stars count={progress.lessons[lesson.id].stars} size={18} />}
      </header>
      <div className="mt-4 flex gap-1.5" role="progressbar" aria-label="Lesson progress" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={lesson.steps.length}>
        {lesson.steps.map((_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i < step ? "bg-neon" : i === step ? "bg-volt" : "bg-amp-700"}`} />
        ))}
      </div>
      {step === 0 && !finished && <p className="mt-4 rounded-xl bg-volt/10 px-4 py-2 text-sm text-volt-light">Goal: {lesson.objective}</p>}

      <main className="mt-6 flex-1">
        {finished ? (
          <Complete lesson={lesson} outcome={finished} nextId={nextLesson?.id} />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ x: 24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -24, opacity: 0 }} transition={{ duration: 0.18 }}>
              <StepView step={current} lesson={lesson} stepIndex={step} onReady={() => setReady(true)} />
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      {!finished && (
        <ActionBar>
          <Button variant="ghost" size="lg" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
            Back
          </Button>
          <span className="flex-1 text-right text-sm text-steel" aria-live="polite">
            {current.type !== "exercise" && !(ready || autoReady) ? HINTS[current.type] : ""}
          </span>
          {current.type === "exercise" ? (
            <LinkButton href={`/play/${current.riffId}?lesson=${lesson.id}`} variant="go" size="lg" className="min-w-[180px]">
              <Icon name="play" size={22} /> {progress.lessons?.[lesson.id] ? "Play again" : "Start"}
            </LinkButton>
          ) : last ? (
            <Button variant="go" size="lg" className="min-w-[180px]" onClick={finish} disabled={!(ready || autoReady)} data-testid="finish-lesson">
              Finish lesson
            </Button>
          ) : (
            <Button variant="primary" size="lg" className="min-w-[180px]" onClick={() => setStep((s) => s + 1)} disabled={!(ready || autoReady)} data-testid="lesson-next">
              Next
            </Button>
          )}
        </ActionBar>
      )}
    </div>
  );
}

function StepView({ step, lesson, stepIndex, onReady }: { step: LessonStep; lesson: Lesson; stepIndex: number; onReady: () => void }) {
  switch (step.type) {
    case "info":
      return (
        <div>
          <h2 className="display text-4xl text-bone">{step.title}</h2>
          <div className="mt-4 space-y-3 text-lg leading-relaxed text-bone/90">
            {step.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          {step.visual && (
            <div className="panel mt-6 p-3 sm:p-5">
              <LessonVisual visual={step.visual} />
            </div>
          )}
        </div>
      );
    case "choice":
      return <ChoiceStep step={step} onReady={onReady} />;
    case "checklist":
      return <ChecklistStep step={step} onReady={onReady} />;
    case "tap":
      return <TapStep step={step} onReady={onReady} />;
    case "play":
      return <PlayStep step={step} onReady={onReady} />;
    case "tuner":
      return <TunerStep step={step} lessonId={lesson.id} stepIndex={stepIndex} onReady={onReady} />;
    case "exercise":
      return <ExerciseStep step={step} lesson={lesson} />;
    case "chord":
      return (
        <div>
          <h2 className="display text-4xl text-bone">{step.prompt}</h2>
          <div className="mt-5">
            <ChordCheck key={`${step.chord}-${step.mode}`} id={step.chord} mode={step.mode} onDone={onReady} />
          </div>
        </div>
      );
    case "rhythm":
      return (
        <div>
          <h2 className="display text-4xl text-bone">{step.prompt}</h2>
          <div className="mt-5">
            <RhythmDrill key={stepIndex} patterns={step.patterns} bars={step.bars} bpm={step.bpm} chords={step.chords} target={step.target} onDone={onReady} />
          </div>
        </div>
      );
    case "changes":
      return (
        <div>
          <h2 className="display text-4xl text-bone">{step.prompt}</h2>
          <p className="mt-2 text-steel">Switch shapes and strum each chord once. Take your time; it gets faster with practice.</p>
          <div className="mt-5">
            <ChordChanges chords={step.chords} rounds={step.rounds} onDone={onReady} />
          </div>
        </div>
      );
  }
}

function ChoiceStep({ step, onReady }: { step: Extract<LessonStep, { type: "choice" }>; onReady: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const right = picked === step.answer;
  return (
    <div>
      <h2 className="display text-4xl text-bone">{step.question}</h2>
      {step.visual && <div className="mt-5">{step.visual.kind === "tab" ? <StaticTab notes={step.visual.notes} /> : <LessonVisual visual={step.visual} />}</div>}
      <div className="mt-6 grid gap-3">
        {step.options.map((o, i) => {
          const state = picked === null ? "idle" : i === step.answer && right ? "right" : i === picked ? "wrong" : "idle";
          return (
            <motion.button
              key={o}
              type="button"
              onClick={() => {
                if (right) return;
                setPicked(i);
                if (i === step.answer) onReady();
              }}
              animate={state === "wrong" ? { x: [0, -6, 6, 0] } : {}}
              className={`focus-ring rounded-2xl border px-5 py-4 text-left text-lg font-semibold ${
                state === "right" ? "border-neon bg-neon/15 text-bone" : state === "wrong" ? "border-blaze bg-blaze/10 text-blaze-light" : "border-white/10 bg-stage-900 text-bone hover:border-volt"
              }`}
            >
              {o}
            </motion.button>
          );
        })}
      </div>
      {picked !== null && <p className={`mt-4 text-lg font-semibold ${right ? "text-neon" : "text-blaze-light"}`}>{right ? `Correct! ${step.explain}` : "Not quite. Have another go."}</p>}
    </div>
  );
}

function ChecklistStep({ step, onReady }: { step: Extract<LessonStep, { type: "checklist" }>; onReady: () => void }) {
  const [ticked, setTicked] = useState<boolean[]>(step.items.map(() => false));
  useEffect(() => {
    if (ticked.every(Boolean)) onReady();
  }, [ticked, onReady]);
  return (
    <div>
      <h2 className="display text-4xl text-bone">{step.title}</h2>
      <p className="mt-2 text-steel">Tick each one when you’ve done it.</p>
      <ul className="mt-5 space-y-2">
        {step.items.map((item, i) => (
          <li key={item}>
            <button
              type="button"
              aria-pressed={ticked[i]}
              onClick={() => setTicked((t) => t.map((v, j) => (j === i ? !v : v)))}
              className={`focus-ring flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-lg ${ticked[i] ? "border-neon/50 bg-neon/10 text-bone" : "border-white/10 bg-stage-900 text-bone"}`}
            >
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 ${ticked[i] ? "border-neon bg-neon text-stage-950" : "border-steel-dim"}`}>{ticked[i] && <Icon name="check" size={18} />}</span>
              {item}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TapStep({ step, onReady }: { step: Extract<LessonStep, { type: "tap" }>; onReady: () => void }) {
  const settings = useSettings();
  const [marker, setMarker] = useState<FretMarker | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div>
      <h2 className="display text-4xl text-bone">{step.prompt}</h2>
      <p className="mt-2 text-steel">Tap it on the fretboard below.</p>
      <div className="panel mt-5 p-3 sm:p-5">
        <Fretboard
          tuning={TUNINGS.standard}
          frets={12}
          handedness={settings.handedness}
          markers={marker ? [marker] : []}
          highlightStrings={msg?.ok ? [step.target.string as StringNumber] : []}
          onTap={async (s, f) => {
            const e = getAudioEngine();
            await e.ensureContext();
            e.playNote(fretToMidi(TUNINGS.standard, s, f), { durationMs: 1000 });
            const ok = s === step.target.string && (step.target.fret === undefined || f === step.target.fret);
            setMarker({ string: s, fret: f, kind: ok ? "correct" : "wrong", key: `${s}-${f}-${Date.now()}` });
            setMsg(ok ? { ok, text: "Yes! That’s it." } : { ok, text: step.hint });
            if (ok) onReady();
          }}
        />
      </div>
      {msg && <p className={`mt-4 text-lg font-semibold ${msg.ok ? "text-neon" : "text-blaze-light"}`}>{msg.text}</p>}
    </div>
  );
}

function PlayStep({ step, onReady }: { step: Extract<LessonStep, { type: "play" }>; onReady: () => void }) {
  const settings = useSettings();
  const mic = useMicState();
  const target = fretToMidi(TUNINGS.standard, step.target.string as StringNumber, step.target.fret);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useNoteEvents((ev) => {
    if (done || ev.kind !== "attack") return;
    if (notesMatch(ev.midi, target, !settings.strictOctave)) {
      setDone(true);
      setMsg(null);
      if (settings.soundEffects) getAudioEngine().playSfx("hit");
      onReady();
    } else setMsg(wrongNoteAdvice(noteName(ev.midi), ev.midi - target));
  });
  return (
    <div>
      <h2 className="display text-4xl text-bone">{step.prompt}</h2>
      <p className="mt-2 text-steel">
        {describePosition(step.target.string as StringNumber, step.target.fret, step.finger)}. Note {noteName(target)}.
      </p>
      <div className="panel mt-5 p-3 sm:p-5">
        <Fretboard
          tuning={TUNINGS.standard}
          frets={12}
          handedness={settings.handedness}
          showNoteNames={settings.showNoteNames}
          highlightStrings={[step.target.string as StringNumber]}
          markers={[{ string: step.target.string as StringNumber, fret: step.target.fret, finger: step.finger, kind: done ? "correct" : "next" }]}
        />
      </div>
      <div className="mt-4" aria-live="polite">
        {done ? (
          <p className="text-xl font-bold text-neon">Heard it! Great playing.</p>
        ) : msg ? (
          <p className="text-lg font-semibold text-blaze-light">{msg}</p>
        ) : (
          mic === "live" && <p className="text-steel">Listening… {step.hint}</p>
        )}
      </div>
      {mic !== "live" && !done && (
        <div className="mt-4 space-y-3">
          <MicPanel compact />
          <Button
            onClick={() => {
              setDone(true);
              onReady();
            }}
          >
            <Icon name="check" /> I played it
          </Button>
        </div>
      )}
    </div>
  );
}

function TunerStep({ step, lessonId, stepIndex, onReady }: { step: Extract<LessonStep, { type: "tuner" }>; lessonId: string; stepIndex: number; onReady: () => void }) {
  const progress = useProgress();
  const tuned = progress.tunedAll;
  useEffect(() => {
    if (tuned) onReady();
  }, [tuned, onReady]);
  return (
    <div>
      <h2 className="display text-4xl text-bone">Tune your guitar</h2>
      <p className="mt-3 text-lg text-bone/90">{step.prompt}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={`/tuner?next=/learn/${lessonId}?step=${stepIndex}`} className={buttonClass("primary", "lg")}>
          <Icon name="tuner" /> Open the tuner
        </Link>
        <Button size="lg" onClick={onReady}>
          My guitar is tuned
        </Button>
      </div>
      {tuned && <p className="mt-4 font-semibold text-neon">All six strings tuned. Nice!</p>}
    </div>
  );
}

function ExerciseStep({ step, lesson }: { step: Extract<LessonStep, { type: "exercise" }>; lesson: Lesson }) {
  const riff = getRiff(step.riffId);
  const result = useProgress().lessons?.[lesson.id];
  if (!riff) return null;
  return (
    <div>
      <h2 className="display text-4xl text-bone">Your turn</h2>
      <p className="mt-3 text-lg text-bone/90">{step.prompt}</p>
      <div className="panel mt-6 flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-0 flex-1">
          <p className="display-wide text-2xl text-bone">{riff.title}</p>
          <p className="text-steel">
            {step.mode === "playalong" ? "Play Along" : "Wait for Me"}
            {step.bpm ? ` at ${step.bpm} BPM` : ""} · get {step.stars} star{step.stars > 1 ? "s" : ""}
          </p>
        </div>
        <Stars count={result?.stars ?? 0} max={3} size={24} />
      </div>
      {result && <p className="mt-4 font-semibold text-neon">Lesson complete. Replay any time to improve your stars.</p>}
    </div>
  );
}

function Complete({ lesson, outcome, nextId }: { lesson: Lesson; outcome: ReturnType<typeof completeLesson>; nextId?: string }) {
  const levelled = outcome.levelAfter > outcome.levelBefore;
  return (
    <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center" data-testid="lesson-complete">
      <div className="flex justify-center">
        <Stars count={3} size={56} />
      </div>
      <h2 className="display mt-4 text-6xl text-bone">Lesson complete!</h2>
      <p className="mt-2 text-lg text-steel">{lesson.title}</p>
      <p className="display-wide mt-4 text-3xl text-blaze">+{outcome.xpGained} XP</p>
      <ul className="mx-auto mt-4 max-w-md space-y-2 text-left">
        {levelled && (
          <li className="rounded-xl border border-volt/40 bg-volt/15 px-4 py-3 font-semibold text-bone">
            Level {outcome.levelAfter}! {titleForLevel(outcome.levelAfter)}
          </li>
        )}
        {outcome.newAchievements.map((k) => (
          <li key={k} className="rounded-xl bg-stage-900 px-4 py-3 font-semibold text-bone">
            Achievement unlocked: {ACHIEVEMENTS.find((a) => a.key === k)?.name}
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        {nextId && (
          <LinkButton href={`/learn/${nextId}`} variant="go" size="lg">
            Next lesson
          </LinkButton>
        )}
        <LinkButton href="/learn" variant="secondary" size="lg">
          World map
        </LinkButton>
      </div>
    </motion.div>
  );
}
