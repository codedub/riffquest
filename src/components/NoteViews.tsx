"use client";
/**
 * Tablature and note-highway views. Both scroll by reading a shared Playhead in
 * an animation-frame loop and writing a transform straight to the SVG group.
 */
import { useEffect, useRef } from "react";
import type { TimedNote } from "@/lib/lesson/timeline";
import type { Playhead } from "@/lib/game/playhead";
import { STRING_NUMBERS, stringLabel, type StringNumber, type Tuning } from "@/lib/music/guitar";

export type NoteState = "pending" | "current" | "hit" | "perfect" | "great" | "good" | "missed" | "wrong";

interface ViewProps {
  notes: TimedNote[];
  totalBeats: number;
  beatsPerBar: number;
  states: NoteState[];
  playhead: Playhead;
  tuning: Tuning;
}

function usePlayheadTransform(ref: React.RefObject<SVGGElement | null>, playhead: Playhead, ppb: number, anchorX: number) {
  useEffect(() => {
    let raf = 0;
    let last = NaN;
    const loop = () => {
      const beat = playhead.beat;
      if (beat !== last && ref.current) {
        ref.current.setAttribute("transform", `translate(${(anchorX - beat * ppb).toFixed(2)} 0)`);
        last = beat;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ref, playhead, ppb, anchorX]);
}

const STATE_COLOUR: Record<NoteState, { box: string; text: string; stroke: string }> = {
  pending: { box: "#0A1024", text: "#EEF0F7", stroke: "#0A1024" },
  current: { box: "#9D5CFF", text: "#FFFFFF", stroke: "#C3A0FF" },
  hit: { box: "#0A1024", text: "#3DFF9A", stroke: "#0A1024" },
  perfect: { box: "#0A1024", text: "#3DFF9A", stroke: "#0A1024" },
  great: { box: "#0A1024", text: "#7DFFBB", stroke: "#0A1024" },
  good: { box: "#0A1024", text: "#C9F5DC", stroke: "#0A1024" },
  missed: { box: "#0A1024", text: "#6A7394", stroke: "#0A1024" },
  wrong: { box: "#2A1A10", text: "#FFB36E", stroke: "#FF8A2A" },
};

/* ---------------------------------------------------------------- */

export function TabView({ notes, totalBeats, beatsPerBar, states, playhead, tuning }: ViewProps) {
  const ref = useRef<SVGGElement>(null);
  const PPB = 92;
  const ANCHOR = 230;
  const TOP = 34;
  const GAP = 26;
  const H = TOP * 2 + GAP * 5;
  usePlayheadTransform(ref, playhead, PPB, ANCHOR);
  const bars = Math.ceil(totalBeats / beatsPerBar);
  const y = (s: StringNumber) => TOP + (s - 1) * GAP;

  return (
    <svg viewBox={`0 0 1000 ${H}`} className="block h-auto w-full" role="img" aria-label="Guitar tablature">
      <defs>
        <linearGradient id="tab-fade" x1="0" x2="1">
          <stop offset="0" stopColor="#0F1733" stopOpacity="1" />
          <stop offset="0.07" stopColor="#0F1733" stopOpacity="1" />
          <stop offset="0.14" stopColor="#0F1733" stopOpacity="0" />
          <stop offset="0.92" stopColor="#0F1733" stopOpacity="0" />
          <stop offset="1" stopColor="#0F1733" stopOpacity="1" />
        </linearGradient>
      </defs>
      {STRING_NUMBERS.map((s) => (
        <line key={s} x1="0" x2="1000" y1={y(s)} y2={y(s)} stroke="#3B4466" strokeWidth="1.5" />
      ))}
      <rect x={ANCHOR - 2} y={TOP - 18} width="4" height={GAP * 5 + 36} rx="2" fill="#9D5CFF" opacity="0.55" />
      <g ref={ref}>
        {Array.from({ length: bars + 1 }, (_, b) => (
          <line key={b} x1={b * beatsPerBar * PPB - PPB * 0.35} x2={b * beatsPerBar * PPB - PPB * 0.35} y1={y(1)} y2={y(6)} stroke={b === bars ? "#C3CADF" : "#3B4466"} strokeWidth={b === bars ? 4 : 2} />
        ))}
        {notes.map((n, i) => {
          const c = STATE_COLOUR[states[i] ?? "pending"];
          const x = n.beat * PPB;
          const label = String(n.fret);
          const w = label.length > 1 ? 30 : 22;
          return (
            <g key={i}>
              <rect x={x - w / 2} y={y(n.string) - 12} width={w} height="24" rx="6" fill={c.box} stroke={c.stroke} strokeWidth="2" />
              <text x={x} y={y(n.string) + 6} textAnchor="middle" fontSize="18" fontWeight="800" fill={c.text} fontFamily="Manrope Variable, sans-serif">
                {label}
              </text>
              {n.technique && (
                <text x={x - PPB * 0.5} y={y(n.string) - 16} textAnchor="middle" fontSize="15" fontWeight="800" fill="#FFB46B" fontFamily="Manrope Variable, sans-serif">
                  {n.technique === "s" ? "/" : n.technique === "pm" ? "PM" : n.technique}
                </text>
              )}
            </g>
          );
        })}
      </g>
      <rect x="0" y="0" width="1000" height={H} fill="url(#tab-fade)" pointerEvents="none" />
      {STRING_NUMBERS.map((s) => (
        <text key={s} x="22" y={y(s) + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill="#9AA3C2" fontFamily="Manrope Variable, sans-serif">
          {stringLabel(tuning, s)}
        </text>
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------------- */

/** Lane colours per string, used only on the highway. */
export const LANE_COLOURS: Record<StringNumber, string> = {
  1: "#FF5CC8",
  2: "#FF8A2A",
  3: "#3DFF9A",
  4: "#4FC8FF",
  5: "#FFD84A",
  6: "#9D5CFF",
};

export function HighwayView({ notes, states, playhead, tuning }: ViewProps) {
  const ref = useRef<SVGGElement>(null);
  const PPB = 150;
  const HIT_X = 170;
  const TOP = 26;
  const LANE = 34;
  const H = TOP * 2 + LANE * 5;
  usePlayheadTransform(ref, playhead, PPB, HIT_X);
  const y = (s: StringNumber) => TOP + (s - 1) * LANE;

  return (
    <svg viewBox={`0 0 1000 ${H}`} className="block h-auto w-full" role="img" aria-label="Note highway">
      <defs>
        <linearGradient id="hw-floor" x1="0" x2="1">
          <stop offset="0" stopColor="#0A1024" />
          <stop offset="1" stopColor="#172144" />
        </linearGradient>
        <filter id="hw-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect x="0" y="0" width="1000" height={H} fill="url(#hw-floor)" rx="10" />
      {STRING_NUMBERS.map((s) => (
        <line key={s} x1="0" x2="1000" y1={y(s)} y2={y(s)} stroke={LANE_COLOURS[s]} strokeOpacity="0.28" strokeWidth="2" />
      ))}
      <g ref={ref}>
        {notes.map((n, i) => {
          const st = states[i] ?? "pending";
          const x = n.beat * PPB;
          const len = Math.max(0, n.beats * PPB - 34);
          const col = LANE_COLOURS[n.string];
          const done = st === "hit" || st === "perfect" || st === "great" || st === "good";
          const missed = st === "missed";
          return (
            <g key={i} opacity={done ? 0.25 : missed ? 0.3 : 1}>
              {len > 0 && <rect x={x} y={y(n.string) - 5} width={len + 14} height="10" rx="5" fill={col} opacity="0.35" />}
              <rect
                x={x - 17}
                y={y(n.string) - 15}
                width="34"
                height="30"
                rx="9"
                fill={missed ? "#30364A" : col}
                stroke={st === "current" ? "#FFFFFF" : st === "wrong" ? "#FF8A2A" : "none"}
                strokeWidth="3"
                filter={st === "current" ? "url(#hw-glow)" : undefined}
              />
              <text x={x} y={y(n.string) + 6.5} textAnchor="middle" fontSize="18" fontWeight="800" fill="#060914" fontFamily="Manrope Variable, sans-serif">
                {n.fret}
              </text>
            </g>
          );
        })}
      </g>
      <rect x={HIT_X - 3} y={TOP - 20} width="6" height={LANE * 5 + 40} rx="3" fill="#EEF0F7" filter="url(#hw-glow)" opacity="0.9" />
      <rect x="0" y="0" width="64" height={H} fill="#0A1024" opacity="0.92" />
      {STRING_NUMBERS.map((s) => (
        <text key={s} x="30" y={y(s) + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill={LANE_COLOURS[s]} fontFamily="Manrope Variable, sans-serif">
          {stringLabel(tuning, s)}
        </text>
      ))}
    </svg>
  );
}
