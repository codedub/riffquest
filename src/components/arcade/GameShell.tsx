"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState } from "@/lib/audio/hooks";
import { arcadeKey, type Difficulty } from "@/lib/game/arcade";
import { ACHIEVEMENTS, titleForLevel } from "@/lib/game/progression";
import { recordArcade, recordPractice, useHydrated, useProgress, type ArcadeOutcome } from "@/lib/store/local";
import { MicPanel } from "../MicPanel";
import { MicHealth } from "../MicHealth";
import { ActionBar, Button, Icon, Segmented, Stars, buttonClass } from "../ui";

export interface GameLevel {
  id: Difficulty;
  name: string;
  description: string;
}

export type GameMode = "play" | "practice";

export interface GameResult {
  score: number;
  /** 0–1 */
  accuracy: number;
  bestCombo: number;
  stars: 0 | 1 | 2 | 3;
  notes: number;
  xp: number;
  /** One or two short lines for the results card. */
  lines: string[];
}

export interface GameProps {
  level: Difficulty;
  mode: GameMode;
  onFinish: (r: GameResult) => void;
  onQuit: () => void;
}

/**
 * Common frame for the Arcade games: level and mode picker, microphone check,
 * running the round, saving the score and the results card. Practice rounds
 * count towards practice time but never towards scores.
 */
export function GameShell({
  game,
  title,
  intro,
  levels,
  Game,
  extraOptions,
}: {
  game: string;
  title: string;
  intro: ReactNode;
  levels: GameLevel[];
  Game: (p: GameProps) => ReactNode;
  extraOptions?: ReactNode;
}) {
  const hydrated = useHydrated();
  const progress = useProgress();
  const mic = useMicState();
  const [level, setLevel] = useState<Difficulty>("easy");
  const [mode, setMode] = useState<GameMode>("play");
  const [phase, setPhase] = useState<"menu" | "playing" | "results">("menu");
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<{ r: GameResult; outcome: ArcadeOutcome | null } | null>(null);

  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(() => recordPractice(5), 5000);
    return () => clearInterval(t);
  }, [phase]);

  if (!hydrated) return null;
  const finish = (r: GameResult) => {
    const outcome = mode === "play" ? recordArcade(arcadeKey(game, level), { score: r.score, accuracy: r.accuracy, bestCombo: r.bestCombo, xp: r.xp, notes: r.notes }) : null;
    setResult({ r, outcome });
    setPhase("results");
  };
  const start = () => {
    setRound((n) => n + 1);
    setPhase("playing");
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-4 px-3 pb-10 pt-3 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/arcade" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to the arcade">
          <Icon name="back" />
        </Link>
        <h1 className="display flex-1 text-4xl text-bone">{title}</h1>
        {phase === "playing" && (
          <Button variant="warn" onClick={() => setPhase("menu")} data-testid="game-stop">
            <Icon name="stop" size={18} /> Stop
          </Button>
        )}
      </header>

      {phase === "playing" && <Game key={round} level={level} mode={mode} onFinish={finish} onQuit={() => setPhase("menu")} />}

      {phase === "results" && result && (
        <motion.section initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="panel p-6 text-center sm:p-10" data-testid="game-results">
          {mode === "practice" ? (
            <p className="display text-5xl text-bone">Practice done!</p>
          ) : (
            <>
              {result.outcome?.newBest && <p className="mx-auto mb-2 w-fit rounded-full bg-blaze px-4 py-1 text-sm font-black text-stage-950">New personal best!</p>}
              <p className="display-wide text-6xl text-bone" data-testid="game-score">
                {result.r.score.toLocaleString("en-GB")}
              </p>
              <div className="mt-2 flex justify-center">
                <Stars count={result.r.stars} size={40} />
              </div>
            </>
          )}
          {result.r.lines.map((l) => (
            <p key={l} className="mt-2 text-steel">
              {l}
            </p>
          ))}
          {result.outcome && <p className="display-wide mt-3 text-2xl text-blaze">+{result.outcome.xpGained} XP</p>}
          {result.outcome && result.outcome.levelAfter > result.outcome.levelBefore && (
            <p className="mt-2 font-semibold text-volt-light">
              Level {result.outcome.levelAfter}! {titleForLevel(result.outcome.levelAfter)}
            </p>
          )}
          {result.outcome?.newAchievements.map((k) => (
            <p key={k} className="mt-1 font-semibold text-bone">
              Achievement unlocked: {ACHIEVEMENTS.find((a) => a.key === k)?.name}
            </p>
          ))}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button variant="go" size="lg" onClick={start} data-testid="game-again">
              Play again
            </Button>
            <Button size="lg" onClick={() => setPhase("menu")}>
              Change level
            </Button>
            <Link href="/arcade" className={buttonClass("ghost", "lg")}>
              Arcade
            </Link>
          </div>
        </motion.section>
      )}

      {phase === "menu" && (
        <>
          <section className="panel p-5 sm:p-6">
            <div className="max-w-2xl text-bone/90">{intro}</div>
            <div className="mt-5 grid gap-2 sm:grid-cols-3">
              {levels.map((d) => {
                const best = progress.arcade?.[arcadeKey(game, d.id)];
                return (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={level === d.id}
                    onClick={() => setLevel(d.id)}
                    className={`focus-ring rounded-2xl border p-4 text-left ${level === d.id ? "border-volt bg-volt/15" : "border-white/10 bg-stage-900 hover:border-white/25"}`}
                  >
                    <p className="display-wide text-lg text-bone">{d.name}</p>
                    <p className="mt-1 text-xs text-steel">{d.description}</p>
                    <p className={`mt-2 text-xs font-semibold ${best ? "text-blaze-light" : "text-steel-dim"}`}>{best ? `Best ${best.score.toLocaleString("en-GB")}` : "No score yet"}</p>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Segmented<GameMode>
                label="Mode"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "play", label: "Play for score" },
                  { value: "practice", label: "Practice" },
                ]}
              />
              {extraOptions}
            </div>
            {mic !== "live" && <p className="mt-4 text-sm text-steel">Your guitar is the controller, so the microphone needs to be on. Sound is checked on this device and never recorded.</p>}
          </section>
          {mic !== "live" && mic !== "idle" && mic !== "requesting" && <MicPanel compact />}
          <MicHealth />
          <ActionBar width="max-w-5xl">
            <span className="hidden flex-1 text-sm text-steel sm:block">
              {levels.find((l) => l.id === level)?.name} · {mode === "practice" ? "Practice" : "Play for score"}
            </span>
            {mic === "live" ? (
              <Button variant="go" size="lg" className="flex-1 sm:min-w-[260px] sm:flex-none" onClick={start} data-testid="game-start">
                <Icon name="play" size={22} /> {mode === "practice" ? "Start practice" : "Start"}
              </Button>
            ) : (
              <Button variant="primary" size="lg" className="flex-1 sm:min-w-[260px] sm:flex-none" onClick={() => getAudioEngine().startMic()} disabled={mic === "requesting"}>
                <Icon name="mic" size={22} /> Turn on the microphone
              </Button>
            )}
          </ActionBar>
        </>
      )}
    </div>
  );
}
