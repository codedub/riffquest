"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { getAudioEngine } from "@/lib/audio/engine";
import { CHORD_RUSH, CHORD_RUSH_SECONDS, chordRushStars, gameXp, nextChord, seeded } from "@/lib/game/games";
import { CHORDS, type ChordId } from "@/lib/music/chords";
import { useSettings } from "@/lib/store/local";
import { ChordDiagram, useStrumJudge } from "../../chords/ChordViews";
import { Button } from "../../ui";
import { GameShell, type GameProps } from "../GameShell";

export function ChordRushGame() {
  return (
    <GameShell
      game="chord-rush"
      title="Chord Rush"
      levels={[
        { id: "easy", name: "Four chords", description: "Em, Am, E and A." },
        { id: "medium", name: "Seven chords", description: "Adds D, G and C." },
        { id: "hard", name: "All open chords", description: "Adds D minor and the easy F." },
      ]}
      intro={
        <p>
          A chord pops up. Make the shape and strum it once. As soon as it sounds right, the next one appears. How many can you get in {CHORD_RUSH_SECONDS} seconds? Practice mode has no clock and shows the diagrams.
        </p>
      }
      Game={Round}
    />
  );
}

function Round({ level, mode, onFinish }: GameProps) {
  const settings = useSettings();
  const pool = CHORD_RUSH[level];
  const rand = useMemo(() => seeded(Date.now() % 100000), []);
  const [chord, setChord] = useState<ChordId>(() => nextChord(pool, null, rand));
  const [count, setCount] = useState(0);
  const [score, setScore] = useState(0);
  const [heard, setHeard] = useState<string | null>(null);
  const [left, setLeft] = useState(CHORD_RUSH_SECONDS);
  const [flash, setFlash] = useState(0);
  const shownAt = useRef(performance.now());
  const t0 = useRef(performance.now());
  const done = useRef(false);
  const timed = mode === "play";
  const diagrams = !timed || level === "easy";

  const end = (c: number, s: number) => {
    if (done.current) return;
    done.current = true;
    const stars = chordRushStars(c);
    onFinish({ score: s, accuracy: Math.min(1, c / 12), bestCombo: c, stars, notes: c, xp: gameXp(stars, c * 2), lines: [`${c} chord${c === 1 ? "" : "s"} in ${CHORD_RUSH_SECONDS} seconds.`] });
  };

  useEffect(() => {
    if (!timed) return;
    const t = setInterval(() => {
      const l = Math.max(0, CHORD_RUSH_SECONDS - Math.floor((performance.now() - t0.current) / 1000));
      setLeft(l);
    }, 200);
    return () => clearInterval(t);
  }, [timed]);
  useEffect(() => {
    if (timed && left === 0) end(count, score);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  const advance = (ok: boolean) => {
    if (ok) {
      const ms = performance.now() - shownAt.current;
      const pts = 100 + Math.round(Math.max(0, 4000 - ms) / 40);
      setCount((c) => c + 1);
      setScore((s) => s + pts);
      setFlash((f) => f + 1);
      if (settings.soundEffects) getAudioEngine().playSfx("hit");
    }
    setHeard(null);
    setChord((c) => nextChord(pool, c, rand));
    shownAt.current = performance.now();
  };

  useStrumJudge(done.current ? null : chord, pool, (v) => {
    if (v.pass) advance(true);
    else setHeard(v.best !== chord ? `Sounded like ${CHORDS[v.best].label ?? v.best}. Check your fingers.` : "Nearly. Press firmly and strum again.");
  });

  return (
    <section className="panel p-5 text-center sm:p-8" aria-live="polite">
      <div className="flex items-center justify-between">
        <p className="display-wide text-3xl text-bone" data-testid="cr-score">
          {score.toLocaleString("en-GB")}
        </p>
        {timed ? <p className={`display text-4xl ${left <= 10 ? "text-blaze" : "text-bone"}`}>{left}s</p> : <p className="text-sm font-semibold text-steel">{count} chords</p>}
      </div>
      <motion.div key={`${chord}-${flash}`} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mt-4 flex flex-col items-center">
        <p className="display text-[7rem] leading-none text-bone" data-testid="cr-chord">
          {CHORDS[chord].label ?? chord}
        </p>
        <p className="text-steel">{CHORDS[chord].name}</p>
        {diagrams && (
          <div className="mt-3">
            <ChordDiagram id={chord} size={150} />
          </div>
        )}
      </motion.div>
      <p className="mt-3 h-7 font-semibold text-blaze-light">{heard}</p>
      {!timed && (
        <Button className="mt-2" onClick={() => advance(false)}>
          Skip this chord
        </Button>
      )}
    </section>
  );
}
