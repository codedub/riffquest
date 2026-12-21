"use client";
import { motion } from "framer-motion";
import type { RhythmHit } from "@/lib/game/rhythm";
import type { HitState } from "./useRhythmRun";

const COLOURS: Record<HitState, string> = {
  pending: "#E9E4F5",
  perfect: "#3DFF9A",
  great: "#3DFF9A",
  good: "#FFC36B",
  missed: "#FF6B5B",
  miss: "#FF6B5B",
};

/**
 * Strum lane: one bar per row, beats numbered 1–4 with “&” between, arrows for
 * down and up strums and an x for a muted chuck. A bright line shows where the
 * music is. Shows up to two rows at a time so it stays readable on a phone.
 */
export function RhythmLane({ hits, states, beat }: { hits: RhythmHit[]; states: HitState[]; beat: number }) {
  const bars = hits.length ? Math.ceil((hits[hits.length - 1].beat + 0.01) / 4) : 1;
  const current = Math.max(0, Math.min(bars - 1, Math.floor(Math.max(0, beat) / 4)));
  const first = Math.max(0, Math.min(current, bars - 2));
  const rows = [first, first + 1].filter((r) => r < bars);
  return (
    <div className="space-y-3" data-testid="rhythm-lane">
      {rows.map((bar) => (
        <div key={bar} className={`relative rounded-2xl border p-3 ${bar === current ? "border-volt/60 bg-stage-900" : "border-white/[0.06] bg-stage-900/50 opacity-70"}`}>
          <div className="flex justify-between px-[6%] text-sm font-semibold text-steel">
            {["1", "&", "2", "&", "3", "&", "4", "&"].map((c, i) => (
              <span key={i} className={c === "&" ? "text-steel-dim" : ""}>
                {c}
              </span>
            ))}
          </div>
          <div className="relative mt-1 h-20">
            {hits
              .filter((h) => Math.floor(h.beat / 4) === bar)
              .map((h) => {
                const x = 6 + ((h.beat % 4) / 4) * 88 + 88 / 16;
                const st = states[h.index];
                return (
                  <div key={h.index} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%` }}>
                    <svg width={h.accent ? 52 : 44} height={h.accent ? 52 : 44} viewBox="0 0 40 40" aria-label={`${h.dir} strum${h.chord ? ` ${h.chord}` : ""}`}>
                      {h.dir === "mute" ? (
                        <path d="M12 12l16 16M28 12L12 28" stroke={COLOURS[st]} strokeWidth="5" strokeLinecap="round" />
                      ) : (
                        <path d={h.dir === "down" ? "M20 6v24M10 21l10 10 10-10" : "M20 34V10M10 19l10-10 10 10"} fill="none" stroke={COLOURS[st]} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                      )}
                    </svg>
                  </div>
                );
              })}
            {bar === current && beat >= 0 && (
              <motion.div className="absolute inset-y-0 w-1 rounded-full bg-volt shadow-glow" style={{ left: `${6 + (((beat % 4) + 4) % 4) * 22 + 88 / 16}%` }} aria-hidden="true" />
            )}
          </div>
          {hits.find((h) => Math.floor(h.beat / 4) === bar)?.chord && <p className="display-wide absolute right-3 top-2 text-xl text-blaze-light">{hits.find((h) => Math.floor(h.beat / 4) === bar)!.chord}</p>}
        </div>
      ))}
    </div>
  );
}

export function StrumFeedback({ last }: { last: { j: string; key: number } | null }) {
  if (!last) return <p className="h-8" />;
  const text: Record<string, string> = { perfect: "Perfect!", great: "Great!", early: "A bit early", late: "A bit late", extra: "Extra strum" };
  const colour = last.j === "perfect" || last.j === "great" ? "text-neon" : "text-blaze-light";
  return (
    <motion.p key={last.key} initial={{ scale: 1.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`display h-8 text-3xl ${colour}`} aria-live="polite">
      {text[last.j]}
    </motion.p>
  );
}
