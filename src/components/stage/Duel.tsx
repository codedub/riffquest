"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { RIFFS } from "@/content/riffs";
import type { RunResult } from "@/lib/game/scoring";
import { duelScore, duelWinner } from "@/lib/game/stage";
import { recordDuel, useHydrated, useProfile, useProgress } from "@/lib/store/local";
import { Player } from "../player/Player";
import { Button, Icon, Stars } from "../ui";

type Turn = "pick" | "player" | "dad" | "result";

/**
 * Dad vs Me: both play the same riff in Play Along on this device, one after
 * the other. Highest mix of accuracy and timing wins. Just for fun: the tally
 * only goes up and nobody loses progress.
 */
export function Duel() {
  const hydrated = useHydrated();
  const profile = useProfile();
  const progress = useProgress();
  const [turn, setTurn] = useState<Turn>("pick");
  const [riffId, setRiffId] = useState(RIFFS[1].id);
  const [scores, setScores] = useState<{ player?: RunResult; dad?: RunResult }>({});
  if (!hydrated) return null;
  const name = profile.nickname || "Player";
  const riff = RIFFS.find((r) => r.id === riffId)!;
  const d = progress.duels ?? { player: 0, dad: 0, draws: 0 };

  if (turn === "player" || turn === "dad") {
    return (
      <Player
        key={turn}
        riff={riff}
        external={{
          mode: "playalong",
          banner: turn === "player" ? `Dad vs ${name}: ${name}'s turn. Play Along, best score wins.` : `Dad vs ${name}: Dad's turn. Beat ${duelScore(scores.player!)} points.`,
          onResult: (r) => {
            const next = { ...scores, [turn]: r };
            setScores(next);
            if (turn === "player") setTurn("dad");
            else {
              recordDuel(duelWinner(duelScore(next.player!), duelScore(r)));
              setTurn("result");
            }
          },
        }}
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pb-12 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display text-4xl text-bone">Dad vs {name}</h1>
      </header>

      {turn === "result" && scores.player && scores.dad && <DuelResult name={name} player={scores.player} dad={scores.dad} onAgain={() => setTurn("player")} onNew={() => setTurn("pick")} />}

      {turn === "pick" && (
        <>
          <p className="text-steel">
            Pick a riff. {name} plays first in Play Along, then Dad plays the same riff. Points come from accuracy and timing. Score so far: {name} {d.player}, Dad {d.dad}
            {d.draws ? `, ${d.draws} draw${d.draws === 1 ? "" : "s"}` : ""}.
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {RIFFS.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={r.id === riffId}
                  onClick={() => setRiffId(r.id)}
                  className={`focus-ring w-full rounded-2xl border p-3 text-left ${r.id === riffId ? "border-volt bg-volt/15" : "border-white/10 bg-stage-900 hover:border-white/25"}`}
                >
                  <p className="font-semibold text-bone">{r.title}</p>
                  <p className="text-xs text-steel">Difficulty {r.difficulty} of 5</p>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="go" size="xl" onClick={() => setTurn("player")} data-testid="duel-start">
            <Icon name="play" size={26} /> {name} goes first
          </Button>
        </>
      )}
    </div>
  );
}

function DuelResult({ name, player, dad, onAgain, onNew }: { name: string; player: RunResult; dad: RunResult; onAgain: () => void; onNew: () => void }) {
  const a = duelScore(player);
  const b = duelScore(dad);
  const w = duelWinner(a, b);
  return (
    <motion.section initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="panel p-6 text-center sm:p-8" data-testid="duel-result">
      <p className="display text-6xl text-bone">{w === "draw" ? "It's a draw!" : w === "player" ? `${name} wins!` : "Dad wins this one!"}</p>
      <div className="mt-6 grid grid-cols-2 gap-4">
        {[
          { who: name, r: player, s: a, win: w === "player" },
          { who: "Dad", r: dad, s: b, win: w === "dad" },
        ].map((x) => (
          <div key={x.who} className={`rounded-2xl p-4 ${x.win ? "border border-neon bg-neon/10" : "bg-stage-900"}`}>
            <p className="font-semibold text-steel">{x.who}</p>
            <p className="display-wide text-4xl text-bone">{x.s}</p>
            <div className="mt-1 flex justify-center">
              <Stars count={x.r.stars} size={20} />
            </div>
            <p className="mt-2 text-sm text-steel">
              {Math.round(x.r.accuracy * 100)}% notes, timing {Math.round((x.r.timing ?? 0) * 100)}%
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-steel">+15 XP for playing. Rematch?</p>
      <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
        <Button variant="go" size="lg" onClick={onAgain}>
          Rematch
        </Button>
        <Button size="lg" onClick={onNew}>
          Pick another riff
        </Button>
      </div>
    </motion.section>
  );
}
