"use client";
import { useEffect, useMemo, useState } from "react";
import { rhythmRound, PATTERNS } from "@/lib/game/rhythm";
import type { ChordId } from "@/lib/music/chords";
import { useMicState } from "@/lib/audio/hooks";
import { useSettings } from "@/lib/store/local";
import { MicPanel } from "../MicPanel";
import { Button, Icon, RangeSlider, Stars } from "../ui";
import { RhythmLane, StrumFeedback } from "./RhythmLane";
import { useRhythmRun } from "./useRhythmRun";

/**
 * Strumming exercise used by lessons: shows the pattern, counts in, listens for
 * strums and passes when timing accuracy reaches the target.
 */
export function RhythmDrill({
  patterns,
  bars,
  bpm: startBpm,
  chords,
  target,
  onDone,
}: {
  patterns: string[];
  bars: number;
  bpm: number;
  chords?: ChordId[];
  target: number;
  onDone?: (accuracy: number) => void;
}) {
  const mic = useMicState();
  const settings = useSettings();
  const [bpm, setBpm] = useState(startBpm);
  const hits = useMemo(() => rhythmRound(patterns, bars, chords), [patterns, bars, chords]);
  const run = useRhythmRun(hits, { bpm, drums: true });
  const [passed, setPassed] = useState(false);
  const r = run.result;
  useEffect(() => {
    if (r && r.accuracy >= target && !passed) {
      setPassed(true);
      onDone?.(r.accuracy);
    }
  }, [r, target, passed, onDone]);
  const busy = run.phase === "countin" || run.phase === "playing";
  const p = PATTERNS[patterns[0]];

  return (
    <div className="space-y-4">
      <p className="text-steel">
        {p.description} Down arrows are strums towards the floor, up arrows back towards your face{patterns.some((x) => PATTERNS[x].hits.some((h) => h.dir === "mute")) ? ", and x means rest your strumming hand on the strings for a muted “chuck”" : ""}.
      </p>
      <div className="flex min-h-[4rem] flex-wrap items-center gap-3">
        {busy ? (
          <>
            <p className="display text-4xl text-bone" aria-live="polite">
              {run.phase === "countin" ? `${Math.min(4, Math.max(1, Math.floor(run.beat + 5)))}…` : `Streak ${run.streak}`}
            </p>
            <StrumFeedback last={run.last} />
            <Button variant="ghost" className="ml-auto" onClick={run.cancel}>
              <Icon name="stop" /> Stop
            </Button>
          </>
        ) : (
          <>
            <Button variant="go" size="lg" onClick={run.start} data-testid="rhythm-start">
              <Icon name="play" /> {r ? "Go again" : "Start"}
            </Button>
            <div className="min-w-[200px] flex-1">
              <RangeSlider label="Speed" id="rhythm-bpm" min={40} max={140} value={bpm} onChange={setBpm} valueLabel={`${bpm} BPM`} />
            </div>
          </>
        )}
      </div>
      <RhythmLane hits={hits} states={run.states} beat={run.beat} />
      {busy && (
        <Button size="xl" className="w-full" onPointerDown={run.tap} data-testid="strum-button">
          Tap to strum
        </Button>
      )}
      {r && !busy && (
        <div className={`rounded-2xl p-4 ${r.accuracy >= target ? "bg-neon/10" : "bg-stage-900"}`} data-testid="rhythm-result">
          <div className="flex items-center gap-3">
            <Stars count={r.stars} size={24} />
            <p className="text-lg font-semibold text-bone">
              {Math.round(r.accuracy * 100)}% on the beat
              {r.meanAbsOffsetMs !== null && `, ${r.judgements.perfect} perfect`}
            </p>
          </div>
          <p className="mt-1 text-steel">{r.accuracy >= target ? "Locked in. Nice strumming!" : `Get ${Math.round(target * 100)}% to pass. Try it a bit slower.`}</p>
        </div>
      )}
      {mic !== "live" && !busy && (
        <div className="space-y-2">
          <MicPanel compact />
          <p className="text-sm text-steel">No microphone? Use the strum button that appears when you start{settings.headphones ? "" : ". Strum detection works best with the phone or tablet close to the guitar"}.</p>
        </div>
      )}
    </div>
  );
}
