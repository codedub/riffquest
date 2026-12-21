"use client";
/**
 * Interactive six-string fretboard (SVG).
 *
 * Orientation matches guitar tab: string 1 (thin, high e) at the top,
 * string 6 (thick, low E) at the bottom, nut on the left for right-handed players
 * and on the right for left-handed players. Fret spacing follows a real
 * 2^(1/12) scale. Tapping a fret plays that exact pitch.
 */
import { memo } from "react";
import {
  DOUBLE_INLAY_FRETS,
  INLAY_FRETS,
  STRING_NUMBERS,
  fretCentreFraction,
  fretToMidi,
  fretWireFraction,
  stringLabel,
  type StringNumber,
  type Tuning,
} from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";

export type MarkerKind = "next" | "upcoming" | "correct" | "wrong" | "detected" | "muted";

export interface FretMarker {
  string: StringNumber;
  fret: number;
  kind: MarkerKind;
  finger?: number;
  /** Optional text instead of the finger number. */
  label?: string;
  key?: string;
}

interface Props {
  tuning: Tuning;
  frets?: number;
  handedness?: "right" | "left";
  showNoteNames?: boolean;
  markers?: FretMarker[];
  highlightStrings?: StringNumber[];
  onTap?: (s: StringNumber, fret: number) => void;
  className?: string;
  ariaLabel?: string;
}

const W = 1000;
const H = 250;
const NUT_X = 82;
const END_X = 988;
const TOP = 30;
const GAP = 36;
const OPEN_X = 50;

const stringY = (s: StringNumber) => TOP + (s - 1) * GAP;
const STRING_WIDTH: Record<StringNumber, number> = { 1: 1.3, 2: 1.6, 3: 2.1, 4: 2.6, 5: 3.1, 6: 3.6 };

function FretboardImpl({
  tuning,
  frets = 15,
  handedness = "right",
  showNoteNames = false,
  markers = [],
  highlightStrings = [],
  onTap,
  className = "",
  ariaLabel,
}: Props) {
  const mirror = handedness === "left";
  const X = (x: number) => (mirror ? W - x : x);
  const wireX = (n: number) => NUT_X + (END_X - NUT_X) * fretWireFraction(n, frets);
  const centreX = (n: number) => (n === 0 ? OPEN_X : NUT_X + (END_X - NUT_X) * fretCentreFraction(n, frets));
  const neckLeft = Math.min(X(NUT_X), X(END_X));
  const midY = (stringY(3) + stringY(4)) / 2;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`block h-auto w-full touch-manipulation select-none ${className}`}
      role="img"
      aria-label={ariaLabel ?? "Guitar fretboard"}
    >
      <defs>
        <linearGradient id="fb-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1E1726" />
          <stop offset="0.5" stopColor="#151019" />
          <stop offset="1" stopColor="#1B1522" />
        </linearGradient>
        <filter id="fb-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Neck */}
      <rect x={neckLeft} y={TOP - 16} width={END_X - NUT_X} height={GAP * 5 + 32} rx="6" fill="url(#fb-wood)" stroke="#2A2233" />

      {/* Inlays */}
      {INLAY_FRETS.filter((f) => f <= frets).map((f) =>
        DOUBLE_INLAY_FRETS.includes(f) ? (
          <g key={f}>
            <circle cx={X(centreX(f))} cy={(stringY(2) + stringY(3)) / 2} r="6.5" fill="#3B3346" />
            <circle cx={X(centreX(f))} cy={(stringY(4) + stringY(5)) / 2} r="6.5" fill="#3B3346" />
          </g>
        ) : (
          <circle key={f} cx={X(centreX(f))} cy={midY} r="6.5" fill="#3B3346" />
        ),
      )}

      {/* Fret wires */}
      {Array.from({ length: frets }, (_, i) => i + 1).map((n) => (
        <line key={n} x1={X(wireX(n))} x2={X(wireX(n))} y1={TOP - 14} y2={TOP + GAP * 5 + 14} stroke="#8D93A6" strokeWidth="3" strokeLinecap="round" />
      ))}
      {/* Nut */}
      <rect x={X(NUT_X) - 4} y={TOP - 16} width="8" height={GAP * 5 + 32} rx="2" fill="#E9E3D3" />

      {/* Fret numbers */}
      {Array.from({ length: frets }, (_, i) => i + 1).map((n) => (
        <text
          key={n}
          x={X(centreX(n))}
          y={H - 6}
          textAnchor="middle"
          fontSize="15"
          fontWeight={INLAY_FRETS.includes(n) ? 800 : 500}
          fill={INLAY_FRETS.includes(n) ? "#C3CADF" : "#6A7394"}
          fontFamily="Manrope Variable, sans-serif"
        >
          {n}
        </text>
      ))}

      {/* Strings */}
      {STRING_NUMBERS.map((s) => {
        const y = stringY(s);
        const hot = highlightStrings.includes(s);
        return (
          <g key={s}>
            {hot && <line x1={X(NUT_X)} x2={X(END_X)} y1={y} y2={y} stroke="#9D5CFF" strokeWidth={STRING_WIDTH[s] + 8} strokeOpacity="0.35" filter="url(#fb-glow)" />}
            <line x1={X(NUT_X)} x2={X(END_X)} y1={y} y2={y} stroke={s >= 4 ? "#CDA56B" : "#DCE0EA"} strokeWidth={STRING_WIDTH[s]} />
            <text x={X(16)} y={y + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={hot ? "#C3A0FF" : "#6A7394"} fontFamily="Manrope Variable, sans-serif">
              {stringLabel(tuning, s)}
            </text>
          </g>
        );
      })}

      {/* Markers */}
      {markers.map((m, i) => {
        const cx = X(centreX(m.fret));
        const cy = stringY(m.string);
        const midi = fretToMidi(tuning, m.string, m.fret);
        const key = m.key ?? `${m.kind}-${m.string}-${m.fret}-${i}`;
        const text = m.label ?? (m.kind === "muted" ? "×" : m.finger !== undefined && m.finger > 0 ? String(m.finger) : m.fret === 0 ? "0" : "");
        const style = MARKER_STYLE[m.kind];
        return (
          <g key={key} className={m.kind === "correct" ? "rq-pop" : m.kind === "wrong" ? "rq-shake" : undefined}>
            {m.kind === "next" && <circle cx={cx} cy={cy} r="17" fill="none" stroke="#9D5CFF" strokeWidth="3" className="rq-pulse" />}
            <circle cx={cx} cy={cy} r={m.kind === "upcoming" ? 12 : 16} fill={style.fill} stroke={style.stroke} strokeWidth="2.5" filter={m.kind === "next" || m.kind === "correct" ? "url(#fb-glow)" : undefined} />
            {text && (
              <text x={cx} y={cy + 6} textAnchor="middle" fontSize={m.kind === "upcoming" ? 13 : 17} fontWeight="800" fill={style.text} fontFamily="Manrope Variable, sans-serif">
                {text}
              </text>
            )}
            {showNoteNames && m.kind !== "muted" && (
              <text x={cx} y={cy - 21} textAnchor="middle" fontSize="13" fontWeight="700" fill={style.stroke} fontFamily="Manrope Variable, sans-serif">
                {noteName(midi, false)}
              </text>
            )}
          </g>
        );
      })}

      {/* Tap targets: one per string per fret (fret 0 = open string area) */}
      {onTap &&
        STRING_NUMBERS.map((s) =>
          Array.from({ length: frets + 1 }, (_, f) => {
            const x0 = f === 0 ? OPEN_X - 24 : wireX(f - 1);
            const x1 = f === 0 ? NUT_X : wireX(f);
            const left = Math.min(X(x0), X(x1));
            return (
              <rect
                key={`${s}-${f}`}
                x={left}
                y={stringY(s) - GAP / 2}
                width={Math.abs(x1 - x0)}
                height={GAP}
                fill="transparent"
                style={{ cursor: "pointer" }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTap(s, f);
                }}
              >
                <title>{`String ${s}, ${f === 0 ? "open" : `fret ${f}`}: ${noteName(fretToMidi(tuning, s, f))}`}</title>
              </rect>
            );
          }),
        )}
    </svg>
  );
}

const MARKER_STYLE: Record<MarkerKind, { fill: string; stroke: string; text: string }> = {
  next: { fill: "#9D5CFF", stroke: "#C3A0FF", text: "#FFFFFF" },
  upcoming: { fill: "#172144", stroke: "#6B2FE0", text: "#C3A0FF" },
  correct: { fill: "#3DFF9A", stroke: "#B5FFD6", text: "#06221A" },
  wrong: { fill: "#2A1A10", stroke: "#FF8A2A", text: "#FFB36E" },
  detected: { fill: "rgba(61,255,154,0.22)", stroke: "#3DFF9A", text: "#B5FFD6" },
  muted: { fill: "#191C24", stroke: "#6A7394", text: "#9AA3C2" },
};

export const Fretboard = memo(FretboardImpl);
