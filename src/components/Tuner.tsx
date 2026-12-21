"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState } from "@/lib/audio/hooks";
import { STRING_NUMBERS, TUNINGS, type StringNumber, type TuningId } from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";
import { STRING_NAMES } from "@/lib/music/describe";
import { median, nearestString, readingForString, tuningGuidance, IN_TUNE_CENTS, type StringReading } from "@/lib/music/tuner";
import { MicPanel, LevelMeter } from "./MicPanel";
import { MicHealth } from "./MicHealth";
import { Button, Icon, Segmented, buttonClass } from "./ui";
import { useLiveFrame } from "@/lib/audio/hooks";
import { recordTunedAll } from "@/lib/store/local";

const DEG_PER_CENT = 1.2; // ±50 cents → ±60°

export function Tuner() {
  const mic = useMicState();
  const frame = useLiveFrame();
  const [tuningId, setTuningId] = useState<TuningId>("standard");
  const [target, setTarget] = useState<"auto" | StringNumber>("auto");
  const [reading, setReading] = useState<(StringReading & { frequency: number }) | null>(null);
  const [needle, setNeedle] = useState(0);
  const [stale, setStale] = useState(true);
  const [tuned, setTuned] = useState<Set<StringNumber>>(new Set());
  const [next, setNext] = useState<string | null>(null);
  const tuning = TUNINGS[tuningId];

  const history = useRef<number[]>([]);
  const lastHeard = useRef(0);
  const inTuneSince = useRef<number | null>(null);
  const needleRef = useRef(0);

  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get("next");
    if (n && /^\/[a-z0-9/-]*$/.test(n)) setNext(n);
  }, []);

  useEffect(() => {
    const engine = getAudioEngine();
    let raf = 0;
    const off = engine.onFrame((f) => {
      if (f.suppressed || !f.pitch || f.pitch.clarity < 0.85 || f.rms < f.gate) return;
      history.current.push(f.pitch.frequency);
      if (history.current.length > 7) history.current.shift();
      lastHeard.current = performance.now();
    });
    const loop = () => {
      const now = performance.now();
      const fresh = now - lastHeard.current < 350;
      setStale(!fresh);
      if (fresh && history.current.length >= 3) {
        const freq = median(history.current);
        const r = target === "auto" ? nearestString(freq, tuning) : readingForString(freq, tuning, target);
        setReading({ ...r, frequency: freq });
        const clamped = Math.max(-50, Math.min(50, r.cents));
        needleRef.current += (clamped - needleRef.current) * 0.35;
        setNeedle(needleRef.current);
        if (Math.abs(r.cents) <= IN_TUNE_CENTS) {
          inTuneSince.current ??= now;
          if (now - inTuneSince.current > 600) {
            setTuned((prev) => (prev.has(r.string) ? prev : new Set(prev).add(r.string)));
          }
        } else inTuneSince.current = null;
      } else if (!fresh) {
        inTuneSince.current = null;
        if (now - lastHeard.current > 1500) history.current = [];
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, [target, tuning]);

  useEffect(() => {
    if (tuned.size === 6) {
      sessionStorage.setItem("rq.tuned", "1");
      recordTunedAll();
    }
  }, [tuned]);

  const guidance = reading ? tuningGuidance(reading.cents) : null;
  const inTune = guidance?.status === "in-tune" && !stale;
  const colour = !guidance || stale ? "#6A7394" : inTune ? "#3DFF9A" : guidance.status.startsWith("close") ? "#C3A0FF" : "#FF8A2A";
  const focusString: StringNumber | null = target === "auto" ? reading?.string ?? null : target;

  const playReference = async () => {
    const engine = getAudioEngine();
    await engine.ensureContext();
    const s = focusString ?? 6;
    engine.playNote(tuning.strings[s - 1], { durationMs: 2200 });
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 pb-10 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href={next ?? "/"} className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back">
          <Icon name="back" />
        </Link>
        <h1 className="display flex-1 text-4xl text-bone">Tuner</h1>
        <Segmented<TuningId>
          label="Tuning"
          size="sm"
          value={tuningId}
          onChange={(t) => {
            setTuningId(t);
            setTuned(new Set());
          }}
          options={[
            { value: "standard", label: "Standard" },
            { value: "dropD", label: "Drop D" },
          ]}
        />
      </header>

      {mic !== "live" && <MicPanel />}
      <MicHealth />

      <section className="panel relative overflow-hidden px-4 pb-6 pt-4 sm:px-8" aria-label="Tuning gauge">
        <div className="mx-auto max-w-xl">
          <svg viewBox="0 0 400 225" className="w-full" role="img" aria-label={reading && !stale ? `${noteName(reading.targetMidi)}, ${Math.round(reading.cents)} cents` : "Waiting for a note"}>
            <path d={arc(200, 200, 160, -60, 60)} fill="none" stroke="#232733" strokeWidth="16" strokeLinecap="round" />
            <path d={arc(200, 200, 160, -15 * DEG_PER_CENT, 15 * DEG_PER_CENT)} fill="none" stroke="#9D5CFF" strokeOpacity="0.35" strokeWidth="16" />
            <path d={arc(200, 200, 160, -IN_TUNE_CENTS * DEG_PER_CENT, IN_TUNE_CENTS * DEG_PER_CENT)} fill="none" stroke="#3DFF9A" strokeOpacity={inTune ? 1 : 0.55} strokeWidth="16" />
            {Array.from({ length: 11 }, (_, i) => (i - 5) * 10).map((c) => {
              const a = ((c * DEG_PER_CENT - 90) * Math.PI) / 180;
              const r1 = c === 0 ? 122 : 130;
              return (
                <line key={c} x1={200 + Math.cos(a) * r1} y1={200 + Math.sin(a) * r1} x2={200 + Math.cos(a) * 142} y2={200 + Math.sin(a) * 142} stroke={c === 0 ? "#EEF0F7" : "#4A5170"} strokeWidth={c === 0 ? 3 : 2} strokeLinecap="round" />
              );
            })}
            <text x="62" y="148" fontSize="14" fill="#9AA3C2" fontWeight="700" textAnchor="middle" fontFamily="Manrope Variable">Too low</text>
            <text x="338" y="148" fontSize="14" fill="#9AA3C2" fontWeight="700" textAnchor="middle" fontFamily="Manrope Variable">Too high</text>
            <g style={{ transform: `rotate(${needle * DEG_PER_CENT}deg)`, transformOrigin: "200px 200px", transition: "transform 60ms linear" }}>
              <line x1="200" y1="200" x2="200" y2="58" stroke={colour} strokeWidth="5" strokeLinecap="round" />
              <circle cx="200" cy="58" r="7" fill={colour} />
            </g>
            <circle cx="200" cy="200" r="13" fill="#191C24" stroke={colour} strokeWidth="4" />
          </svg>
        </div>

        <div className="mt-2 text-center" aria-live="polite">
          <p className="display text-[5.5rem] leading-none transition-colors sm:text-[7rem]" style={{ color: colour }} data-testid="tuner-note">
            {reading && !stale ? noteName(reading.targetMidi, false) : "–"}
          </p>
          <p className="mt-1 text-steel">
            {reading && !stale ? (
              <>
                {STRING_NAMES[reading.string]} · {reading.frequency.toFixed(1)} Hz · {reading.cents > 0 ? "+" : ""}
                {Math.round(reading.cents)} cents
              </>
            ) : mic === "live" ? (
              "Play one string and let it ring"
            ) : (
              "Turn on the microphone to start"
            )}
          </p>
          {guidance && !stale && (
            <div className="mx-auto mt-4 max-w-md">
              <p className="display-wide text-2xl" style={{ color: colour }}>
                {guidance.headline}
              </p>
              <p className="mt-1 text-bone">{guidance.detail}</p>
            </div>
          )}
        </div>
        {mic === "live" && <LevelMeter frame={frame} className="mx-auto mt-6 max-w-md" />}
      </section>

      <section className="panel p-4 sm:p-5" aria-label="Strings">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="display-wide text-lg text-bone">Strings</h2>
          <div className="flex gap-2">
            <Button variant={target === "auto" ? "primary" : "secondary"} onClick={() => setTarget("auto")}>
              Auto detect
            </Button>
            <Button onClick={playReference}>
              <Icon name="ear" /> Hear {focusString ? noteName(tuning.strings[focusString - 1], false) : "low E"}
            </Button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-6 gap-2">
          {[...STRING_NUMBERS].reverse().map((s) => {
            const active = focusString === s;
            const done = tuned.has(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => setTarget(target === s ? "auto" : s)}
                aria-pressed={target === s}
                className={`focus-ring relative flex h-20 flex-col items-center justify-center rounded-xl border text-center transition-colors ${
                  active ? "border-volt bg-volt/15" : "border-white/10 bg-stage-900 hover:border-white/25"
                }`}
              >
                <span className={`display text-3xl ${done ? "text-neon" : "text-bone"}`}>{noteName(tuning.strings[s - 1], false)}</span>
                <span className="text-xs text-steel">String {s}</span>
                {done && (
                  <span className="absolute right-1.5 top-1.5 text-neon" aria-label="Tuned">
                    <Icon name="check" size={16} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-steel">
          Low to high, left to right. Turning a peg one way makes the note go up, the other way makes it go down. Turn slowly and keep playing the string while you
          turn. If a string is far away from its note, ask a grown-up to help.
        </p>
        {next && (
          <div className="mt-4 flex justify-end">
            <Link
              href={next}
              onClick={() => sessionStorage.setItem("rq.tuned", "1")}
              className={buttonClass(tuned.size === 6 ? "go" : "secondary", "lg")}
            >
              {tuned.size === 6 ? "All tuned. Let’s play" : "Back to the riff"}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

function arc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const p = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`;
  };
  return `M ${p(startDeg)} A ${r} ${r} 0 0 1 ${p(endDeg)}`;
}
