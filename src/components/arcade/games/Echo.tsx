"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { getAudioEngine } from "@/lib/audio/engine";
import { useNoteEvents } from "@/lib/audio/hooks";
import { ECHO_ROUNDS, echoPhrase, gameXp, starsFor, type Pos } from "@/lib/game/games";
import { noteName } from "@/lib/music/notes";
import { useSettings } from "@/lib/store/local";
import { StaticTab } from "../../learn/Visuals";
import { Button, Icon } from "../../ui";
import { GameShell, type GameProps } from "../GameShell";

export function EchoGame() {
  return (
    <GameShell
      game="echo"
      title="Echo Challenge"
      levels={[
        { id: "easy", name: "Open strings", description: "Echo phrases made of open strings." },
        { id: "medium", name: "Low riffs", description: "Low E and A strings, frets 0 to 3." },
        { id: "hard", name: "Pentatonic", description: "Notes from the E minor pentatonic scale." },
      ]}
      intro={
        <p>
          Listen to a short phrase, then play it back. Each round gets one note longer. You have three lives, and you can listen again as often as you like. Practice mode shows you the notes.
        </p>
      }
      Game={Round}
    />
  );
}

type Phase = "listen" | "echo" | "right" | "wrong";

function Round({ level, mode, onFinish }: GameProps) {
  const settings = useSettings();
  const [round, setRound] = useState(0);
  const [phrase, setPhrase] = useState<Pos[]>(() => echoPhrase(level, ECHO_ROUNDS[0], Date.now() % 100000));
  const [pos, setPos] = useState(0);
  const [phase, setPhase] = useState<Phase>("listen");
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [echoed, setEchoed] = useState(0);
  const mistakesThisRound = useRef(0);
  const firstTryRounds = useRef(0);
  const done = useRef(false);

  const play = useCallback(async (p: Pos[]) => {
    const e = getAudioEngine();
    await e.ensureContext();
    setPhase("listen");
    setPos(0);
    const step = level === "easy" ? 700 : 600;
    const t0 = e.now() + 300;
    let end = 0;
    p.forEach((n, k) => (end = e.playNote(n.midi, { atMs: t0 + k * step, durationMs: step * 0.9, gain: 0.7 })));
    setTimeout(() => setPhase((ph) => (ph === "listen" ? "echo" : ph)), Math.max(0, end - e.now()) + 50);
  }, [level]);

  useEffect(() => {
    void play(phrase);
  }, [phrase, play]);

  const finish = useCallback(
    (finalScore: number, finalEchoed: number, roundsDone: number) => {
      if (done.current) return;
      done.current = true;
      const acc = roundsDone / ECHO_ROUNDS.length;
      const stars = starsFor(acc);
      onFinish({
        score: finalScore,
        accuracy: acc,
        bestCombo: firstTryRounds.current,
        stars,
        notes: finalEchoed,
        xp: gameXp(stars, finalEchoed),
        lines: [`${roundsDone} of ${ECHO_ROUNDS.length} rounds echoed.`, `Longest phrase: ${roundsDone ? ECHO_ROUNDS[roundsDone - 1] : 0} notes.`],
      });
    },
    [onFinish],
  );

  useNoteEvents((ev) => {
    if (phase !== "echo" || ev.kind !== "attack") return;
    const want = phrase[pos];
    if (ev.midi === want.midi) {
      if (pos + 1 < phrase.length) {
        setPos(pos + 1);
        return;
      }
      // round complete
      if (settings.soundEffects) getAudioEngine().playSfx("hit");
      const bonus = mistakesThisRound.current === 0 ? 50 : 0;
      if (bonus) firstTryRounds.current++;
      const s = score + phrase.length * 50 + bonus;
      const ec = echoed + phrase.length;
      setScore(s);
      setEchoed(ec);
      setPhase("right");
      mistakesThisRound.current = 0;
      setTimeout(() => {
        if (round + 1 >= ECHO_ROUNDS.length) return finish(s, ec, round + 1);
        setRound(round + 1);
        setPhrase(echoPhrase(level, ECHO_ROUNDS[round + 1], Date.now() % 100000));
      }, 1100);
    } else {
      mistakesThisRound.current++;
      setPhase("wrong");
      const l = mode === "play" ? lives - 1 : lives;
      setLives(l);
      setTimeout(() => {
        if (l <= 0) return finish(score, echoed, round);
        void play(phrase);
      }, 1300);
    }
  });

  return (
    <section className="panel p-4 text-center sm:p-8" aria-live="polite">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-steel">
          Round {round + 1} of {ECHO_ROUNDS.length} · {phrase.length} notes
        </p>
        <p className="display-wide text-3xl text-bone">{score.toLocaleString("en-GB")}</p>
      </div>
      {mode === "play" && (
        <p className="mt-1 text-left text-sm font-semibold text-blaze-light" aria-label={`${lives} lives left`}>
          {"♥ ".repeat(lives).trim()}
        </p>
      )}
      <motion.p key={phase} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`display mt-6 text-6xl ${phase === "right" ? "text-neon" : phase === "wrong" ? "text-blaze" : "text-bone"}`} data-testid="echo-phase">
        {phase === "listen" ? "Listen…" : phase === "echo" ? "Your turn!" : phase === "right" ? "Echoed!" : "Not quite, listen again"}
      </motion.p>
      <div className="mt-6 flex justify-center gap-3" aria-label={`${pos} of ${phrase.length} notes played`}>
        {phrase.map((_, k) => (
          <span key={k} className={`h-6 w-6 rounded-full ${k < pos || phase === "right" ? "bg-neon" : "bg-amp-600"}`} />
        ))}
      </div>
      {mode === "practice" && (
        <div className="mx-auto mt-6 max-w-xl">
          <StaticTab notes={phrase.map((n) => ({ string: n.string, fret: n.fret }))} />
          <p className="mt-2 text-sm text-steel">{phrase.map((n) => noteName(n.midi, false)).join(" · ")}</p>
        </div>
      )}
      <Button className="mt-6" onClick={() => void play(phrase)} disabled={phase === "listen"}>
        <Icon name="ear" /> Listen again
      </Button>
    </section>
  );
}
