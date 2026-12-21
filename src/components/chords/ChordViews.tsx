"use client";
/**
 * Chord diagram plus the two chord checks:
 *  - string by string: each sounding string is played alone and checked with
 *    the reliable single-note detector;
 *  - strum check: the whole strum is compared with the chord's pitch-class
 *    profile (see lib/audio/chroma.ts). Self-check is always available.
 */
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { CHORDS, chordStrings, type ChordId } from "@/lib/music/chords";
import { STRING_NAMES } from "@/lib/music/describe";
import { noteName, notesMatch } from "@/lib/music/notes";
import { chromaFromSignal, judgeChord, type ChordVerdict } from "@/lib/audio/chroma";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { recordChordChanges, useProgress, useSettings } from "@/lib/store/local";
import { MicPanel } from "../MicPanel";
import { Button, Icon } from "../ui";

export function ChordDiagram({ id, size = 180, highlightString }: { id: ChordId; size?: number; highlightString?: number }) {
  const settings = useSettings();
  const c = CHORDS[id];
  const left = settings.handedness === "left";
  const W = 160;
  const H = 210;
  const x0 = 28;
  const gap = 21;
  const top = 46;
  const fretH = 36;
  const col = (i: number) => x0 + (left ? 5 - i : i) * gap; // i: 0 = string 6
  const fretted = c.frets.filter((f): f is number => f !== null && f > 0);
  const base = Math.max(...fretted, 0) > 4 ? Math.min(...fretted) : 1;
  const rel = (f: number) => f - base + 1;
  const barreStrings = c.frets.map((f, i) => (f === base && c.fingers[i] === 1 ? i : -1)).filter((i) => i >= 0);
  const barre = barreStrings.length >= 3 ? barreStrings : [];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={size} height={(size * H) / W} role="img" aria-label={`${c.name} chord diagram`}>
      <text x={W / 2} y="20" textAnchor="middle" fontSize="20" fontWeight="800" fill="#EEF0F7" fontFamily="Saira Variable, sans-serif">
        {c.label ?? c.id}
      </text>
      {base === 1 && <rect x={x0 - 1} y={top - 5} width={gap * 5 + 2} height="6" rx="2" fill="#E9E3D3" />}
      {barre.length > 0 && (
        <rect x={Math.min(col(barre[0]), col(barre[barre.length - 1])) - 9} y={top + 0.5 * fretH - 9} width={Math.abs(col(barre[barre.length - 1]) - col(barre[0])) + 18} height="18" rx="9" fill="#9D5CFF" opacity="0.55" />
      )}
      {[0, 1, 2, 3, 4].map((f) => (
        <line key={f} x1={x0} x2={x0 + gap * 5} y1={top + f * fretH} y2={top + f * fretH} stroke="#4A5170" strokeWidth={f === 0 ? 0 : 2} />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const fret = c.frets[i];
        const finger = c.fingers[i];
        const hot = highlightString === 6 - i;
        return (
          <g key={i}>
            <line x1={col(i)} x2={col(i)} y1={top} y2={top + fretH * 4} stroke={hot ? "#C3A0FF" : "#9AA3C2"} strokeWidth={hot ? 3.5 : 1.2 + (5 - i) * 0.35} />
            {fret === null ? (
              <text x={col(i)} y={top - 12} textAnchor="middle" fontSize="15" fontWeight="800" fill="#FF8A2A" fontFamily="Manrope Variable, sans-serif">
                ×
              </text>
            ) : fret === 0 ? (
              <circle cx={col(i)} cy={top - 16} r="5.5" fill="none" stroke="#3DFF9A" strokeWidth="2" />
            ) : (
              <g>
                <circle cx={col(i)} cy={top + (rel(fret) - 0.5) * fretH} r="9" fill={hot ? "#C3A0FF" : "#9D5CFF"} />
                <text x={col(i)} y={top + (rel(fret) - 0.5) * fretH + 4.5} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" fontFamily="Manrope Variable, sans-serif">
                  {finger}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {[0, 1, 2, 3].map((f) => String(base + f)).map((n, f) => (
        <text key={n} x={x0 + gap * 5 + 12} y={top + (f + 0.5) * fretH + 4} fontSize="10" fill="#6A7394" fontFamily="Manrope Variable, sans-serif">
          {n}
        </text>
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */

export function useStrumJudge(target: ChordId | null, candidates: ChordId[] | undefined, onVerdict: (v: ChordVerdict) => void) {
  const cb = useRef(onVerdict);
  cb.current = onVerdict;
  const tgt = useRef(target);
  tgt.current = target;
  const cand = useRef(candidates);
  cand.current = candidates;
  useEffect(() => {
    const engine = getAudioEngine();
    let busy = false;
    return engine.onOnset(() => {
      if (busy || !tgt.current) return;
      busy = true;
      // Let the pick attack pass, then analyse ~170 ms of ringing strings
      setTimeout(() => {
        busy = false;
        const w = engine.captureChordWindow();
        if (!w || !tgt.current) return;
        cb.current(judgeChord(chromaFromSignal(w.samples, w.sampleRate), tgt.current, cand.current));
      }, 220);
    });
  }, []);
}

export function ChordCheck({ id, mode, onDone, candidates }: { id: ChordId; mode: "strings" | "strum"; onDone: () => void; candidates?: ChordId[] }) {
  const mic = useMicState();
  const settings = useSettings();
  const strings = chordStrings(CHORDS[id]);
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [tries, setTries] = useState(0);
  const [meter, setMeter] = useState(0);

  const finish = () => {
    setDone(true);
    if (settings.soundEffects) getAudioEngine().playSfx("hit");
    onDone();
  };

  useNoteEvents((ev) => {
    if (mode !== "strings" || done || ev.kind !== "attack") return;
    const s = strings[idx];
    if (notesMatch(ev.midi, s.midi, !settings.strictOctave)) {
      setMsg({ ok: true, text: `${STRING_NAMES[s.string]} rings clean.` });
      if (idx + 1 >= strings.length) finish();
      else setIdx(idx + 1);
    } else setMsg({ ok: false, text: `That was ${noteName(ev.midi)}. Check finger ${s.finger ?? ""} is pressing firmly and not touching other strings.` });
  });

  useStrumJudge(mode === "strum" && !done ? id : null, candidates, (v) => {
    setTries((t) => t + 1);
    setMeter(Math.max(0, v.similarity));
    if (v.pass) {
      setMsg({ ok: true, text: `That’s ${CHORDS[id].name}!` });
      finish();
    } else setMsg({ ok: false, text: v.best !== id ? `Sounded more like ${CHORDS[v.best].name}. Check your fingers and try again.` : "Nearly. Press firmly and strum all the strings shown." });
  });

  const hear = async () => {
    const e = getAudioEngine();
    await e.ensureContext();
    e.playStrum(strings.map((s) => s.midi));
  };

  const current = strings[idx];
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <div className="flex shrink-0 justify-center rounded-2xl bg-stage-900 p-3">
        <ChordDiagram id={id} highlightString={mode === "strings" && !done ? current?.string : undefined} />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <p className="text-bone/90">{CHORDS[id].tip}</p>
        {mode === "strings" ? (
          <p className="display-wide text-xl text-bone" data-testid="chord-instruction">
            {done ? "Every string rings clean!" : `String ${idx + 1} of ${strings.length}: pick the ${STRING_NAMES[current.string]} on its own${current.fret ? ` (fret ${current.fret}, finger ${current.finger})` : " (open)"}`}
          </p>
        ) : (
          <>
            <p className="display-wide text-xl text-bone">{done ? "Nailed it!" : "Hold the shape and strum once, from the thickest string shown."}</p>
            <div className="h-3 max-w-sm overflow-hidden rounded-full bg-amp-700" aria-label="How close the strum sounded">
              <motion.div className={`h-full rounded-full ${done ? "bg-neon" : "bg-volt"}`} animate={{ width: `${Math.round(meter * 100)}%` }} />
            </div>
          </>
        )}
        {msg && <p className={`font-semibold ${msg.ok ? "text-neon" : "text-blaze-light"}`}>{msg.text}</p>}
        <div className="flex flex-wrap gap-2">
          <Button onClick={hear}>
            <Icon name="ear" size={18} /> Hear it
          </Button>
          {!done && (mic !== "live" || tries >= 3 || mode === "strings") && (
            <Button onClick={finish} data-testid="chord-self-check">
              <Icon name="check" size={18} /> {mode === "strings" ? "I played them all" : "It sounded right"}
            </Button>
          )}
        </div>
        {mode === "strum" && tries >= 3 && !done && <p className="text-xs text-steel">Strum checking is new and still being tuned on real guitars. If it sounded right to you, tick it yourself.</p>}
        {mic !== "live" && <MicPanel compact />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function ChordChanges({ chords, rounds, onDone }: { chords: ChordId[]; rounds: number; onDone: () => void }) {
  const mic = useMicState();
  const settings = useSettings();
  const progress = useProgress();
  const seq = Array.from({ length: rounds }, () => chords).flat();
  const [i, setI] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [times, setTimes] = useState<number[]>([]);
  const lastOk = useRef<number | null>(null);
  const [newBest, setNewBest] = useState(false);
  const key = chords.join(">");
  const done = i >= seq.length;

  const advance = () => {
    const now = performance.now();
    const all = lastOk.current !== null ? [...times, now - lastOk.current] : times;
    setTimes(all);
    lastOk.current = now;
    if (settings.soundEffects) getAudioEngine().playSfx("hit");
    const next = i + 1;
    setI(next);
    if (next >= seq.length) {
      const avg = all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0;
      if (avg > 0) setNewBest(recordChordChanges(key, avg));
      onDone();
    }
  };

  useStrumJudge(done ? null : seq[i], chords, (v) => {
    if (v.pass) {
      setMsg({ ok: true, text: `${CHORDS[seq[i]].name}!` });
      advance();
    } else setMsg({ ok: false, text: v.best !== seq[i] ? `That sounded like ${CHORDS[v.best].name}.` : "Nearly. Press firmly and strum again." });
  });

  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const best = progress.chordChanges?.[key];
  return (
    <div>
      {!done ? (
        <div className="flex flex-wrap items-end gap-6">
          <div className="rounded-2xl border-2 border-volt bg-stage-900 p-3">
            <p className="text-center text-xs font-semibold text-volt-light">Now</p>
            <ChordDiagram id={seq[i]} size={170} />
          </div>
          {seq[i + 1] && (
            <div className="rounded-2xl bg-stage-900 p-3 opacity-70">
              <p className="text-center text-xs font-semibold text-steel">Next</p>
              <ChordDiagram id={seq[i + 1]} size={110} />
            </div>
          )}
          <div className="min-w-[200px] flex-1">
            <p className="display-wide text-xl text-bone" data-testid="changes-progress">
              Change {i + 1} of {seq.length}
            </p>
            {avg > 0 && <p className="text-sm text-steel">Average change: {(avg / 1000).toFixed(1)} s</p>}
            {best !== undefined && <p className="text-sm text-steel">Your best: {(best / 1000).toFixed(1)} s</p>}
            {msg && <p className={`mt-2 font-semibold ${msg.ok ? "text-neon" : "text-blaze-light"}`}>{msg.text}</p>}
            <Button className="mt-3" onClick={advance} data-testid="changes-self-check">
              <Icon name="check" size={18} /> I played it
            </Button>
          </div>
        </div>
      ) : (
        <p className="display-wide text-2xl text-neon" data-testid="changes-done">
          All changes done{avg > 0 ? `: average ${(avg / 1000).toFixed(1)} s per change` : ""}.{newBest ? " New personal best!" : ""}
        </p>
      )}
      {mic !== "live" && !done && (
        <div className="mt-4">
          <MicPanel compact />
        </div>
      )}
    </div>
  );
}
