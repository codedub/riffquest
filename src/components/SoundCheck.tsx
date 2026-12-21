"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { useLiveFrame, useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { computeLatency, type LatencyResult } from "@/lib/audio/calibration";
import { LookaheadScheduler } from "@/lib/audio/scheduler";
import { STRING_NUMBERS, TUNINGS, type StringNumber } from "@/lib/music/guitar";
import { noteName, notesMatch } from "@/lib/music/notes";
import { settingsStore, useSettings, type MotionPref } from "@/lib/store/local";
import { LevelMeter, MicPanel } from "./MicPanel";
import { MicHealth } from "./MicHealth";
import { Button, Icon, RangeSlider, Segmented, Toggle } from "./ui";

function Step({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <section className="panel p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-bold ${done ? "bg-neon text-stage-950" : "bg-volt/20 text-volt-light"}`}>
          {done ? <Icon name="check" size={18} /> : n}
        </span>
        <h2 className="display-wide text-xl text-bone">{title}</h2>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function SoundCheck() {
  const s = useSettings();
  const mic = useMicState();
  const frame = useLiveFrame();
  const live = mic === "live";

  /* Noise calibration */
  const [measuring, setMeasuring] = useState(false);
  const measureNoise = async () => {
    setMeasuring(true);
    const floor = await getAudioEngine().measureNoise(2000);
    settingsStore.set({ noiseFloor: floor, noiseCalibrated: true });
    setMeasuring(false);
  };
  const roomLabel = s.noiseFloor < 0.003 ? "Nice and quiet" : s.noiseFloor < 0.012 ? "A little background noise. That's fine." : "Quite noisy. Notes need to be played firmly.";

  /* String test */
  const [heard, setHeard] = useState<Set<StringNumber>>(new Set());
  const [lastNote, setLastNote] = useState<string | null>(null);
  const [onsetFlash, setOnsetFlash] = useState(0);
  useEffect(() => getAudioEngine().onOnset(() => setOnsetFlash((x) => x + 1)), []);

  /* Latency */
  const [calibrating, setCalibrating] = useState<null | "count" | "play">(null);
  const [beat, setBeat] = useState(0);
  const [latency, setLatency] = useState<LatencyResult | null>(null);
  const calib = useRef<{ clicks: number[]; notes: number[]; sched?: LookaheadScheduler; timer?: ReturnType<typeof setInterval> }>({ clicks: [], notes: [] });

  useNoteEvents((ev) => {
    setLastNote(noteName(ev.midi));
    if (ev.kind === "attack") {
      for (const st of STRING_NUMBERS) {
        if (notesMatch(ev.midi, TUNINGS.standard.strings[st - 1], true)) setHeard((h) => (h.has(st) ? h : new Set(h).add(st)));
      }
      if (calibrating === "play") calib.current.notes.push(ev.time);
    }
  });

  const startCalibration = async () => {
    const engine = getAudioEngine();
    await engine.ensureContext();
    const ms = 60000 / 90;
    const t0 = engine.now() + 400;
    const clicks = Array.from({ length: 12 }, (_, i) => t0 + i * ms);
    calib.current = { clicks: clicks.slice(4), notes: [] };
    const sched = new LookaheadScheduler(() => engine.now(), clicks.map((at, i) => ({ at, run: (t) => engine.playClick(t, i % 4 === 0) })));
    calib.current.sched = sched;
    sched.start();
    setLatency(null);
    setCalibrating("count");
    calib.current.timer = setInterval(() => {
      const now = engine.now();
      const i = Math.floor((now - t0) / ms);
      setBeat(i);
      if (i >= 4) setCalibrating("play");
      if (now > clicks[clicks.length - 1] + 500) {
        clearInterval(calib.current.timer);
        const r = computeLatency(calib.current.clicks, calib.current.notes);
        setLatency(r);
        setCalibrating(null);
        if (r.ok) settingsStore.set({ latencyMs: r.offsetMs, latencyCalibrated: true });
      }
    }, 30);
  };
  useEffect(() => () => {
    clearInterval(calib.current.timer);
    calib.current.sched?.stop();
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pb-12 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display text-4xl text-bone">Sound check</h1>
      </header>
      <p className="text-steel">Five quick steps so RiffQuest hears your guitar clearly. You only need to do this once on each device.</p>

      <Step n={1} title="Turn on the microphone" done={live}>
        {live ? (
          <div className="space-y-3">
            <LevelMeter frame={frame} />
            <MicHealth always />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-steel" aria-live="polite">
              <span>
                Hearing:{" "}
                <strong className="text-bone" data-testid="live-note">
                  {frame?.pitch && frame.rms >= frame.gate ? `${noteName(Math.round(69 + 12 * Math.log2(frame.pitch.frequency / 440)))} · ${frame.pitch.frequency.toFixed(1)} Hz` : "nothing yet"}
                </strong>
              </span>
              <span>Last note: <strong className="text-bone">{lastNote ?? "–"}</strong></span>
              <span key={onsetFlash} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${onsetFlash ? "animate-[pulseRing_0.5s_ease-out_1] bg-neon" : "bg-amp-600"}`} /> Pick detected
              </span>
            </div>
          </div>
        ) : (
          <MicPanel compact />
        )}
      </Step>

      <Step n={2} title="Check the room is quiet" done={s.noiseCalibrated}>
        <p className="text-sm text-steel">Keep the guitar still and stay quiet for two seconds. RiffQuest learns how loud the room is so it can ignore it.</p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Button variant="primary" disabled={!live || measuring} onClick={measureNoise}>
            {measuring ? "Listening… shh" : s.noiseCalibrated ? "Measure again" : "Measure background noise"}
          </Button>
          {s.noiseCalibrated && <span className="text-sm text-bone">{roomLabel}</span>}
        </div>
        <div className="mt-5">
          <RangeSlider
            id="sensitivity"
            label="Sensitivity"
            min={0}
            max={100}
            value={Math.round(s.sensitivity * 100)}
            valueLabel={`${Math.round(s.sensitivity * 100)}%`}
            onChange={(v) => settingsStore.set({ sensitivity: v / 100 })}
          />
          <p className="text-sm text-steel">Higher picks up softer notes. Lower ignores more background noise. The orange line on the level meter moves as you change it.</p>
        </div>
      </Step>

      <Step n={3} title="Play each open string" done={heard.size === 6}>
        <p className="text-sm text-steel">Pick each string once and let it ring. Each one lights up green when RiffQuest hears it.</p>
        <div className="mt-4 grid grid-cols-6 gap-2">
          {[...STRING_NUMBERS].reverse().map((st) => (
            <div key={st} className={`flex h-16 flex-col items-center justify-center rounded-xl border ${heard.has(st) ? "border-neon bg-neon/15" : "border-white/10 bg-stage-900"}`}>
              <span className={`display text-2xl ${heard.has(st) ? "text-neon" : "text-bone"}`}>{noteName(TUNINGS.standard.strings[st - 1], false)}</span>
              <span className="text-xs text-steel">String {st}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-steel">
          If a string will not light up, tune it first, move closer to the device, or raise the sensitivity.{" "}
          <Link href="/tuner" className="font-semibold text-volt-light underline-offset-4 hover:underline">
            Open the tuner
          </Link>
        </p>
      </Step>

      <Step n={4} title="Line up the timing" done={s.latencyCalibrated}>
        <p className="text-sm text-steel">
          Phones and tablets add a small delay between a sound and the screen. You will hear four count-in clicks, then pick any string on each of the next
          eight clicks. This only matters for Play Along.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Button variant="primary" disabled={!live || calibrating !== null} onClick={startCalibration}>
            {calibrating === "count" ? `Get ready… ${4 - beat}` : calibrating === "play" ? `Play on the click! ${Math.max(0, beat - 3)} of 8` : "Start timing check"}
          </Button>
          {latency && (
            <span className={`text-sm ${latency.ok ? "text-neon" : "text-blaze-light"}`}>
              {latency.ok
                ? `Done. Your setup is about ${latency.offsetMs} ms behind, and RiffQuest will allow for that.`
                : `Only ${latency.matched} of 8 picks were heard clearly. Try again, a bit louder.`}
            </span>
          )}
        </div>
        <div className="mt-5">
          <RangeSlider
            id="latency"
            label="Timing adjustment"
            min={-100}
            max={350}
            step={5}
            value={s.latencyMs}
            valueLabel={`${s.latencyMs} ms`}
            onChange={(v) => settingsStore.set({ latencyMs: v })}
          />
        </div>
      </Step>

      <Step n={5} title="Your setup" done>
        <div className="divide-y divide-white/[0.06]">
          <Toggle
            id="headphones"
            label="I’m wearing headphones"
            description="Lets RiffQuest play guide notes while it listens. Wired headphones work best; Bluetooth adds delay."
            checked={s.headphones}
            onChange={(v) => settingsStore.set({ headphones: v })}
          />
          <Toggle id="lefty" label="Left-handed" description="Flips the fretboard so the nut is on the right." checked={s.handedness === "left"} onChange={(v) => settingsStore.set({ handedness: v ? "left" : "right" })} />
          <Toggle id="names2" label="Show note names" checked={s.showNoteNames} onChange={(v) => settingsStore.set({ showNoteNames: v })} />
          <Toggle
            id="strict"
            label="Strict octave"
            description="Off: a note one octave away still counts, because small microphones can mishear low strings. Turn on once things work reliably."
            checked={s.strictOctave}
            onChange={(v) => settingsStore.set({ strictOctave: v })}
          />
          <Toggle id="sfx" label="Sound effects" checked={s.soundEffects} onChange={(v) => settingsStore.set({ soundEffects: v })} />
          <Toggle id="tunecheck" label="Offer a tuning check before practice" checked={s.tuningCheckBeforePractice} onChange={(v) => settingsStore.set({ tuningCheckBeforePractice: v })} />
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="font-semibold text-bone">Motion</span>
            <Segmented<MotionPref>
              label="Motion"
              size="sm"
              value={s.motion}
              onChange={(m) => settingsStore.set({ motion: m })}
              options={[
                { value: "system", label: "Device setting" },
                { value: "reduced", label: "Reduced" },
                { value: "full", label: "Full" },
              ]}
            />
          </div>
        </div>
      </Step>

      <p className="px-1 text-sm text-steel-dim">
        Privacy: the microphone sound is analysed on this device only. RiffQuest never records it, stores it or sends it anywhere.
      </p>
    </div>
  );
}
