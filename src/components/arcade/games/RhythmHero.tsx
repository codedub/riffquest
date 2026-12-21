"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { rhythmHeroRound } from "@/lib/game/rhythm";
import { RHYTHM_HERO_BPM, gameXp } from "@/lib/game/games";
import { RhythmLane, StrumFeedback } from "../../rhythm/RhythmLane";
import { useRhythmRun } from "../../rhythm/useRhythmRun";
import { GameShell, type GameProps } from "../GameShell";

export function RhythmHeroGame() {
  return (
    <GameShell
      game="rhythm-hero"
      title="Rhythm Hero"
      levels={[
        { id: "easy", name: "Steady", description: "Down strums and chucks at 70 BPM." },
        { id: "medium", name: "Groove", description: "Down-ups and the campfire strum at 84 BPM." },
        { id: "hard", name: "Drummer's friend", description: "Gallops and mixed patterns at 96 BPM." },
      ]}
      intro={
        <p>
          Lock in with the drummer. Strum any chord (E minor is perfect) every time an arrow reaches the line: only your timing counts. Eight bars of mixed patterns. Practice mode plays a bit slower. With headphones on (Sound check) the kick and snare join in.
        </p>
      }
      Game={Round}
    />
  );
}

function Round({ level, mode, onFinish }: GameProps) {
  const hits = useMemo(() => rhythmHeroRound(level === "easy" ? 1 : level === "medium" ? 2 : 3, Date.now() % 100000), [level]);
  const bpm = RHYTHM_HERO_BPM[level] - (mode === "practice" ? 14 : 0);
  const run = useRhythmRun(hits, { bpm, drums: true });
  const [started, setStarted] = useState(false);
  const sent = useRef(false);

  useEffect(() => {
    if (!started) {
      setStarted(true);
      void run.start();
    }
  }, [started, run]);

  useEffect(() => {
    const r = run.result;
    if (!r || sent.current) return;
    sent.current = true;
    onFinish({
      score: r.score,
      accuracy: r.accuracy,
      bestCombo: run.bestStreak,
      stars: r.stars,
      notes: r.hits,
      xp: gameXp(r.stars, r.hits),
      lines: [`${Math.round(r.accuracy * 100)}% on the beat: ${r.judgements.perfect} perfect, ${r.judgements.great} great, ${r.judgements.good} good, ${r.judgements.miss} missed.`],
    });
  }, [run.result, run.bestStreak, onFinish]);

  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="display text-4xl text-bone" aria-live="polite">
          {run.phase === "countin" ? `${Math.min(4, Math.max(1, Math.floor(run.beat + 5)))}…` : `Streak ${run.streak}`}
        </p>
        <StrumFeedback last={run.last} />
        <p className="text-sm font-semibold text-steel">{bpm} BPM</p>
      </div>
      <div className="mt-4">
        <RhythmLane hits={hits} states={run.states} beat={run.beat} />
      </div>
    </section>
  );
}
