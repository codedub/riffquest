"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { getAudioEngine } from "@/lib/audio/engine";
import { useNoteEvents } from "@/lib/audio/hooks";
import { FRET_FINDER, fretFinderPoints, fretFinderTargets, gameXp, starsFor } from "@/lib/game/games";
import { TUNINGS } from "@/lib/music/guitar";
import { noteName, notesMatch } from "@/lib/music/notes";
import { STRING_NAMES, wrongNoteAdvice } from "@/lib/music/describe";
import { useSettings } from "@/lib/store/local";
import { Fretboard, type FretMarker } from "../../Fretboard";
import { GameShell, type GameProps } from "../GameShell";

export function FretFinderGame() {
  return (
    <GameShell
      game="fret-finder"
      title="Fret Finder"
      levels={[
        { id: "easy", name: "Low E", description: "Find notes on the low E string, frets 0 to 5." },
        { id: "medium", name: "E and A", description: "Low E and A strings, frets 0 to 7." },
        { id: "hard", name: "Anywhere", description: "Find the note on any string you like." },
      ]}
      intro={
        <p>
          A note name pops up. Find it on your guitar and play it before the time runs out. The quicker you are, the more points you get. Practice mode has no timer and gives hints.
        </p>
      }
      Game={Round}
    />
  );
}

function Round({ level, mode, onFinish }: GameProps) {
  const settings = useSettings();
  const def = FRET_FINDER[level];
  const targets = useMemo(() => fretFinderTargets(level, Date.now() % 100000), [level]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [found, setFound] = useState(0);
  const [reveal, setReveal] = useState<"found" | "missed" | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [left, setLeft] = useState(1);
  const startedAt = useRef(performance.now());
  const streak = useRef(0);
  const bestStreak = useRef(0);
  const target = targets[i];
  const timed = mode === "play";

  const advance = (ok: boolean, points = 0) => {
    if (ok) {
      setFound((n) => n + 1);
      setScore((s) => s + points);
      streak.current++;
      bestStreak.current = Math.max(bestStreak.current, streak.current);
    } else streak.current = 0;
    setReveal(ok ? "found" : "missed");
    setHint(null);
    setTimeout(() => {
      setReveal(null);
      if (i + 1 >= targets.length) {
        const f = found + (ok ? 1 : 0);
        const acc = f / targets.length;
        const stars = starsFor(acc);
        onFinish({
          score: score + points,
          accuracy: acc,
          bestCombo: bestStreak.current,
          stars,
          notes: f,
          xp: gameXp(stars, f),
          lines: [`Found ${f} of ${targets.length} notes.`, bestStreak.current > 2 ? `${bestStreak.current} in a row at best.` : ""].filter(Boolean),
        });
      } else {
        setI((n) => n + 1);
        startedAt.current = performance.now();
      }
    }, 1400);
  };

  useEffect(() => {
    if (!timed || reveal) return;
    let raf = 0;
    const loop = () => {
      const frac = 1 - (performance.now() - startedAt.current) / def.timeMs;
      setLeft(Math.max(0, frac));
      if (frac <= 0) advance(false);
      else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, reveal, timed]);

  useNoteEvents((ev) => {
    if (reveal || ev.kind !== "attack" || !target) return;
    const ok = def.anywhere ? notesMatch(ev.midi, target.midi, true) : ev.midi === target.midi;
    if (ok) {
      if (settings.soundEffects) getAudioEngine().playSfx("hit");
      advance(true, timed ? fretFinderPoints(performance.now() - startedAt.current, def.timeMs) : 100);
    } else if (!def.anywhere) {
      setHint(wrongNoteAdvice(noteName(ev.midi), ev.midi - target.midi));
    } else setHint(`That was ${noteName(ev.midi, false)}. Keep looking.`);
  });

  const name = noteName(target.midi, false);
  const markers: FretMarker[] = reveal ? [{ string: target.string, fret: target.fret, kind: reveal === "found" ? "correct" : "wrong", label: name }] : [];
  return (
    <section className="panel p-4 sm:p-6" aria-live="polite">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-steel">
          Note {i + 1} of {targets.length}
        </p>
        <p className="display-wide text-3xl text-bone" data-testid="ff-score">
          {score.toLocaleString("en-GB")}
        </p>
      </div>
      <div className="mt-4 text-center">
        <p className="text-lg text-steel">{def.anywhere ? "Find this note anywhere" : `Find it on the ${STRING_NAMES[target.string]}`}</p>
        <motion.p key={i} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="display text-[8rem] leading-none text-bone" data-testid="ff-target">
          {name}
        </motion.p>
        {timed && (
          <div className="mx-auto mt-2 h-3 max-w-md overflow-hidden rounded-full bg-stage-950">
            <div className={`h-full rounded-full ${left < 0.3 ? "bg-blaze" : "bg-neon"}`} style={{ width: `${left * 100}%` }} />
          </div>
        )}
        <p className={`mt-3 h-7 text-lg font-semibold ${reveal === "found" ? "text-neon" : reveal === "missed" ? "text-blaze-light" : "text-blaze-light"}`}>
          {reveal === "found" ? "Found it!" : reveal === "missed" ? `Here it is: fret ${target.fret} on the ${STRING_NAMES[target.string]}` : mode === "practice" ? hint : null}
        </p>
      </div>
      <div className="mt-4">
        <Fretboard tuning={TUNINGS.standard} frets={def.anywhere ? 8 : def.maxFret + 1} handedness={settings.handedness} markers={markers} highlightStrings={def.anywhere ? [] : [target.string]} showNoteNames={mode === "practice" && hint !== null} />
      </div>
    </section>
  );
}
