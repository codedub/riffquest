"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import type { RunResult } from "@/lib/game/scoring";
import { Button, Stars, buttonClass } from "../ui";

const HEADLINES = ["Good effort. Keep at it!", "Riff complete!", "Great playing!", "Flawless!"];

export function Results({ result, onAgain }: { result: RunResult; onAgain: (bpm?: number) => void }) {
  const pct = Math.round(result.accuracy * 100);
  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-stage-950/80 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="results-title"
      data-testid="results"
    >
      <motion.div
        className="panel w-full max-w-lg border-volt/30 bg-amp-800 p-6 text-center shadow-glow sm:p-8"
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
      >
        <motion.div initial={{ scale: 0.4, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.15, type: "spring", stiffness: 300, damping: 14 }} className="flex justify-center">
          <Stars count={result.stars} size={56} />
        </motion.div>
        <h2 id="results-title" className="display mt-4 text-5xl text-bone">
          {HEADLINES[result.stars]}
        </h2>
        {result.selfCheck && <p className="mt-2 text-sm text-steel">Some notes were self-checked, so they don’t count towards accuracy.</p>}

        <dl className="mt-6 grid grid-cols-3 gap-2 text-left">
          <Stat label="Accuracy" value={`${pct}%`} testId="accuracy" />
          {result.mode === "playalong" ? (
            <Stat label="Timing" value={result.meanAbsOffsetMs !== null ? `±${Math.round(result.meanAbsOffsetMs)} ms` : "–"} />
          ) : (
            <Stat label="First try" value={`${result.firstTry}/${result.totalNotes}`} />
          )}
          <Stat label="XP earned" value={`+${result.xp}`} accent />
        </dl>

        {result.mode === "playalong" && (
          <p className="mt-4 text-sm text-steel">
            {result.judgements.perfect} perfect · {result.judgements.great} great · {result.judgements.good} good · {result.judgements.miss} missed
          </p>
        )}

        {result.suggestion && <p className="mt-4 rounded-xl bg-volt/10 px-4 py-3 text-[0.95rem] font-semibold text-volt-light">{result.suggestion.message}</p>}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {result.suggestion ? (
            <Button variant="go" size="lg" className="flex-1" onClick={() => onAgain(result.suggestion!.bpm)} autoFocus>
              Play at {result.suggestion.bpm} BPM
            </Button>
          ) : (
            <Button variant="go" size="lg" className="flex-1" onClick={() => onAgain()} autoFocus data-testid="again">
              Play again
            </Button>
          )}
          <Link href="/" className={buttonClass("secondary", "lg", "flex-1")}>
            Pick another riff
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Stat({ label, value, accent, testId }: { label: string; value: string; accent?: boolean; testId?: string }) {
  return (
    <div className="rounded-xl bg-stage-900 px-3 py-3">
      <dt className="text-xs font-semibold text-steel">{label}</dt>
      <dd className={`display-wide mt-1 text-2xl ${accent ? "text-blaze" : "text-bone"}`} data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}
