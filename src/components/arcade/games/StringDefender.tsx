"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getAudioEngine } from "@/lib/audio/engine";
import { useNoteEvents } from "@/lib/audio/hooks";
import { DEFENDER, defenderWave, gameXp, starsFor, type Invader } from "@/lib/game/games";
import type { StringNumber } from "@/lib/music/guitar";
import { STRING_NAMES } from "@/lib/music/describe";
import { useSettings } from "@/lib/store/local";
import { GameShell, type GameProps } from "../GameShell";

export function StringDefenderGame() {
  return (
    <GameShell
      game="string-defender"
      title="String Defender"
      levels={[
        { id: "easy", name: "Open strings", description: "Invaders on all six open strings. Slow and steady." },
        { id: "medium", name: "Low frets", description: "Low E, A and D strings, frets 0 to 3." },
        { id: "hard", name: "Full assault", description: "Every string, frets 0 to 5, and faster." },
      ]}
      intro={
        <p>
          Invaders drop down the strings. Each one shows a fret number: play that note on that string to blast it before it lands. Three shields protect your base. In practice mode invaders wait at the bottom until you play them.
        </p>
      }
      Game={Round}
    />
  );
}

const LANES: StringNumber[] = [6, 5, 4, 3, 2, 1];
const COLOURS: Record<StringNumber, string> = { 6: "#FF8A2A", 5: "#FFD23F", 4: "#3DFF9A", 3: "#3DD6FF", 2: "#9D5CFF", 1: "#FF5CA8" };

function Round({ level, mode, onFinish }: GameProps) {
  const settings = useSettings();
  const def = DEFENDER[level];
  const wave = useMemo(() => defenderWave(level, Date.now() % 100000), [level]);
  const travel = mode === "practice" ? def.travelMs * 1.4 : def.travelMs;
  const [now, setNow] = useState(0);
  const [hit, setHit] = useState<Record<number, number>>({}); // id → time blasted
  const [landed, setLanded] = useState<Record<number, boolean>>({});
  const [score, setScore] = useState(0);
  const t0 = useRef(performance.now());
  const streak = useRef(0);
  const best = useRef(0);
  const finished = useRef(false);
  const shields = 3 - Object.keys(landed).length;
  const lanes = settings.handedness === "left" ? [...LANES].reverse() : LANES;

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setNow(performance.now() - t0.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const progressOf = (v: Invader) => Math.min(1, (now - v.spawnAt) / travel);
  const active = wave.filter((v) => now >= v.spawnAt && hit[v.id] === undefined && !landed[v.id]);

  // Invaders reaching the base cost a shield (practice: they wait instead)
  useEffect(() => {
    if (mode === "practice") return;
    const reached = active.filter((v) => progressOf(v) >= 1);
    if (reached.length) {
      streak.current = 0;
      setLanded((l) => ({ ...l, ...Object.fromEntries(reached.map((v) => [v.id, true])) }));
      if (settings.soundEffects) getAudioEngine().playSfx("miss");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  // End of wave
  useEffect(() => {
    if (finished.current) return;
    const resolved = Object.keys(hit).length + Object.keys(landed).length;
    if (shields <= 0 || resolved >= wave.length) {
      finished.current = true;
      const blasted = Object.keys(hit).length;
      const acc = blasted / wave.length;
      const stars = shields <= 0 ? Math.min(1, starsFor(acc)) as 0 | 1 : starsFor(acc);
      setTimeout(
        () =>
          onFinish({
            score: score + (shields > 0 ? shields * 250 : 0),
            accuracy: acc,
            bestCombo: best.current,
            stars,
            notes: blasted,
            xp: gameXp(stars, blasted),
            lines: [shields > 0 ? `Base saved with ${shields} shield${shields === 1 ? "" : "s"} left (+${shields * 250}).` : "The base fell this time. Try a slower level or practice mode.", `${blasted} of ${wave.length} invaders blasted.`],
          }),
        700,
      );
    }
  }, [hit, landed, shields, wave.length, score, onFinish]);

  useNoteEvents((ev) => {
    if (ev.kind !== "attack" || finished.current) return;
    const target = active.filter((v) => v.midi === ev.midi).sort((a, b) => progressOf(b) - progressOf(a))[0];
    if (!target) return;
    streak.current++;
    best.current = Math.max(best.current, streak.current);
    setScore((s) => s + 100 + Math.round(100 * (1 - progressOf(target))) + Math.min(5, streak.current) * 10);
    setHit((h) => ({ ...h, [target.id]: now }));
    if (settings.soundEffects) getAudioEngine().playSfx("hit");
  });

  return (
    <section className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-stage-950" style={{ height: "min(66vh, 600px)" }} aria-label="String Defender">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(157,92,255,0.22),transparent_60%)]" aria-hidden="true" />
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-4">
        <p className="display-wide text-3xl text-bone" data-testid="sd-score">
          {score.toLocaleString("en-GB")}
        </p>
        <p className="font-semibold text-neon" aria-label={`${shields} shields left`}>
          {mode === "play" ? `Shields ${"■ ".repeat(Math.max(0, shields)).trim()}` : "Practice: no damage"}
        </p>
      </div>
      <div className="absolute inset-0 grid grid-cols-6">
        {lanes.map((s) => (
          <div key={s} className="relative border-x border-white/[0.04]">
            <div className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 opacity-40" style={{ background: COLOURS[s] }} />
            <p className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs font-semibold text-steel" title={STRING_NAMES[s]}>
              {["", "e", "B", "G", "D", "A", "E"][s]}
            </p>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-8 h-1.5 bg-gradient-to-r from-volt via-neon to-blaze opacity-80" aria-hidden="true" />
      <AnimatePresence>
        {wave
          .filter((v) => now >= v.spawnAt && hit[v.id] === undefined && !landed[v.id])
          .map((v) => {
            const col = lanes.indexOf(v.string);
            const y = progressOf(v);
            return (
              <motion.div
                key={v.id}
                exit={{ scale: 2, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="absolute grid h-14 w-14 -translate-x-1/2 place-items-center rounded-2xl border-2 text-2xl font-black text-stage-950 shadow-glow"
                style={{ left: `${((col + 0.5) / 6) * 100}%`, top: `calc(${y} * (100% - 7.5rem) + 3.5rem)`, background: COLOURS[v.string], borderColor: "#fff" }}
                aria-label={`Fret ${v.fret} on the ${STRING_NAMES[v.string]}`}
              >
                {v.fret}
              </motion.div>
            );
          })}
      </AnimatePresence>
    </section>
  );
}
