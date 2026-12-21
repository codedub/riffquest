"use client";
import type { LessonStep } from "@/lib/lesson/lessons";
import { TUNINGS, type StringNumber, stringLabel } from "@/lib/music/guitar";
import { useSettings } from "@/lib/store/local";
import { Fretboard } from "../Fretboard";
import { GuitarArt } from "../Art";
import { ChordDiagram } from "../chords/ChordViews";

type Visual = NonNullable<Extract<LessonStep, { type: "info" }>["visual"]>;

export function LessonVisual({ visual }: { visual: Visual }) {
  const settings = useSettings();
  switch (visual.kind) {
    case "guitar-parts":
      return <GuitarParts />;
    case "chord":
      return (
        <div className="flex justify-center">
          <ChordDiagram id={visual.chord} size={200} />
        </div>
      );
    case "pick":
      return <PickGrip />;
    case "tab":
      return <StaticTab notes={visual.notes} />;
    case "fretboard":
      return (
        <Fretboard
          tuning={TUNINGS.standard}
          frets={12}
          handedness={settings.handedness}
          showNoteNames={visual.noteNames}
          highlightStrings={visual.highlightStrings as StringNumber[]}
          markers={visual.markers.map((m) => ({ string: m.string as StringNumber, fret: m.fret, finger: m.finger, label: m.label, kind: m.finger ? "next" : "upcoming" }))}
        />
      );
  }
}

const PARTS: { label: string; at: [number, number]; side: "l" | "r"; dy?: number }[] = [
  { label: "Headstock", at: [60, 9], side: "l", dy: -8 },
  { label: "Nut", at: [60, 21], side: "l", dy: 10 },
  { label: "Neck", at: [60, 62], side: "l" },
  { label: "Sound hole", at: [56, 122], side: "l" },
  { label: "Tuning pegs", at: [72, 12], side: "r" },
  { label: "Frets", at: [66, 40], side: "r" },
  { label: "Body", at: [92, 145], side: "r", dy: -6 },
  { label: "Bridge", at: [74, 163], side: "r", dy: 12 },
];

function GuitarParts() {
  const gx = 150;
  const gy = 10;
  return (
    <svg viewBox="0 0 420 235" className="mx-auto block w-full max-w-xl" role="img" aria-label="Parts of the guitar: headstock, tuning pegs, nut, neck, frets, body, sound hole and bridge">
      <GuitarArt type="acoustic" finish="sunburst" width={120} x={gx} y={gy} />
      {PARTS.map((p) => {
        const px = gx + p.at[0];
        const py = gy + p.at[1];
        const lx = p.side === "l" ? 112 : 308;
        const ty = py + (p.dy ?? 0);
        const bend = p.side === "l" ? px - 18 : px + 18;
        return (
          <g key={p.label}>
            <polyline points={`${lx},${ty} ${bend},${ty} ${px},${py}`} fill="none" stroke="#9D5CFF" strokeWidth="1.5" />
            <circle cx={px} cy={py} r="3" fill="#3DFF9A" />
            <text x={p.side === "l" ? 106 : 314} y={ty + 5} textAnchor={p.side === "l" ? "end" : "start"} fontSize="14" fontWeight="700" fill="#EEF0F7" fontFamily="Manrope Variable, sans-serif">
              {p.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function PickGrip() {
  return (
    <svg viewBox="0 0 320 170" className="mx-auto block w-full max-w-md" role="img" aria-label="A pick held between thumb and the side of the first finger, with only the tip showing">
      <path d="M60 30c20-14 70-14 90 0 14 10 6 40-45 110C54 70 46 40 60 30z" fill="#9D5CFF" stroke="#C3A0FF" strokeWidth="3" />
      <path d="M95 140l10 22" stroke="#3DFF9A" strokeWidth="3" strokeLinecap="round" />
      <text x="114" y="164" fontSize="14" fontWeight="700" fill="#3DFF9A" fontFamily="Manrope Variable, sans-serif">
        Tip: only this bit shows
      </text>
      <rect x="200" y="40" width="100" height="34" rx="17" fill="#FFB36E" opacity="0.9" />
      <text x="250" y="62" textAnchor="middle" fontSize="13" fontWeight="800" fill="#2A0A05" fontFamily="Manrope Variable, sans-serif">
        Thumb on top
      </text>
      <rect x="200" y="90" width="100" height="34" rx="17" fill="#E9C98F" opacity="0.9" />
      <text x="250" y="112" textAnchor="middle" fontSize="13" fontWeight="800" fill="#2A0A05" fontFamily="Manrope Variable, sans-serif">
        Finger below
      </text>
      <path d="M200 57h-40M200 107h-45" stroke="#9AA3C2" strokeWidth="1.5" strokeDasharray="4 3" />
    </svg>
  );
}

export function StaticTab({ notes }: { notes: { string: number; fret: number }[] }) {
  const W = 120 + notes.length * 70;
  const y = (s: number) => 24 + (s - 1) * 22;
  return (
    <svg viewBox={`0 0 ${W} 160`} className="mx-auto block w-full max-w-xl rounded-xl bg-stage-800" role="img" aria-label={`Tab: ${notes.map((n) => `string ${n.string} fret ${n.fret}`).join(", ")}`}>
      {[1, 2, 3, 4, 5, 6].map((s) => (
        <g key={s}>
          <line x1="50" x2={W - 20} y1={y(s)} y2={y(s)} stroke="#4A5170" strokeWidth="1.5" />
          <text x="24" y={y(s) + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#9AA3C2" fontFamily="Manrope Variable, sans-serif">
            {stringLabel(TUNINGS.standard, s as StringNumber)}
          </text>
        </g>
      ))}
      {notes.map((n, i) => (
        <g key={i}>
          <rect x={100 + i * 70 - 13} y={y(n.string) - 12} width="26" height="24" rx="6" fill="#0F1733" />
          <text x={100 + i * 70} y={y(n.string) + 6} textAnchor="middle" fontSize="19" fontWeight="800" fill="#EEF0F7" fontFamily="Manrope Variable, sans-serif">
            {n.fret}
          </text>
        </g>
      ))}
    </svg>
  );
}
