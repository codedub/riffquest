"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { DRUM_PATTERNS, JAM_KEYS, bassLine, chordHits, progression, scalePositions, tapTempo, type JamStyle } from "@/lib/audio/jam";
import { TUNINGS } from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";
import { recordPractice, useHydrated, useProfile, useSettings } from "@/lib/store/local";
import { Fretboard, type FretMarker } from "../Fretboard";
import { MicPanel } from "../MicPanel";
import { Button, Icon, RangeSlider, Segmented, Toggle } from "../ui";

const STYLES: { value: JamStyle; label: string; bpm: number }[] = [
  { value: "rock", label: "Rock", bpm: 100 },
  { value: "pop", label: "Pop", bpm: 92 },
  { value: "blues", label: "Blues", bpm: 84 },
  { value: "acoustic", label: "Acoustic", bpm: 80 },
];

/**
 * Jam Room: a backing band (drums, bass, chords) to play along with freely.
 * Nothing is scored. Co-op view shows big chords for a second guitarist
 * (Dad) while the player improvises with the highlighted scale.
 */
export function JamRoom() {
  const hydrated = useHydrated();
  const settings = useSettings();
  const profile = useProfile();
  const mic = useMicState();
  const [style, setStyle] = useState<JamStyle>("rock");
  const [keyId, setKeyId] = useState("e-minor");
  const [bpm, setBpm] = useState(100);
  const [countIn, setCountIn] = useState(true);
  const [vol, setVol] = useState({ drums: 80, bass: 70, chords: 55 });
  const [coop, setCoop] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [bar, setBar] = useState(-1);
  const [beat, setBeat] = useState(0);
  const [heard, setHeard] = useState<FretMarker[]>([]);
  const taps = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const live = useRef({ style, keyId, bpm, vol, coop });
  live.current = { style, keyId, bpm, vol, coop };

  const key = JAM_KEYS.find((k) => k.id === keyId)!;
  const chords = useMemo(() => progression(style, key), [style, key]);
  const scale = useMemo(() => scalePositions(key, style === "blues"), [key, style]);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
    setBar(-1);
  }, []);
  useEffect(() => stop, [stop]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => recordPractice(5), 5000);
    return () => clearInterval(t);
  }, [playing]);

  const start = useCallback(async () => {
    const engine = getAudioEngine();
    await engine.ensureContext();
    stop();
    let step = countIn ? -16 : 0;
    let next = engine.now() + 200;
    setPlaying(true);
    timer.current = setInterval(() => {
      const { style: st, keyId: kid, bpm: tempo, vol: v } = live.current;
      const k = JAM_KEYS.find((x) => x.id === kid)!;
      const prog = progression(st, k);
      const stepMs = 60000 / tempo / 4;
      while (next < engine.now() + 120) {
        const at = next;
        if (step < 0) {
          if (step % 4 === 0) engine.playTick(at, step === -16);
        } else {
          const s = step % 16;
          const b = Math.floor(step / 16);
          const chord = prog[b % prog.length];
          const dg = v.drums / 100;
          for (const d of DRUM_PATTERNS[st][s]) engine.playDrum(d, at, dg);
          for (const [bs, midi] of bassLine(st, chord)) if (bs === s) engine.playBass(midi, at, stepMs * (st === "rock" ? 1.8 : 3.5), (v.bass / 100) * 0.55);
          if (chordHits(st).includes(s) && v.chords > 0)
            chord.voicing.forEach((m, i) => engine.playNote(m, { atMs: at + i * 12, durationMs: stepMs * 3.6, gain: (v.chords / 100) * 0.3, suppress: false }));
          if (s === 0) setTimeout(() => setBar(b), Math.max(0, at - engine.now()));
        }
        if (step % 4 === 0) {
          const bt = (((step / 4) % 4) + 4) % 4;
          setTimeout(() => setBeat(bt), Math.max(0, at - engine.now()));
        }
        step++;
        next += stepMs;
      }
    }, 25);
  }, [countIn, stop]);

  useNoteEvents((ev) => {
    if (!playing || ev.kind !== "attack") return;
    const p = scale.find((x) => x.fret <= 12 && TUNINGS.standard.strings[x.string - 1] + x.fret === ev.midi);
    if (!p) return;
    setHeard((h) => [...h.slice(-5), { string: p.string, fret: p.fret, kind: "correct", label: noteName(ev.midi, false), key: `${ev.time}` }]);
  });

  if (!hydrated) return null;
  const current = bar >= 0 ? chords[bar % chords.length] : null;
  const upcoming = chords[(Math.max(0, bar) + 1) % chords.length];
  const markers: FretMarker[] = [
    ...scale.map((p) => ({ string: p.string, fret: p.fret, kind: (p.root ? "next" : "upcoming") as FretMarker["kind"], label: p.root ? "R" : "" })),
    ...heard,
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 pb-12 pt-3 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display flex-1 text-4xl text-bone">Jam Room</h1>
        {playing ? (
          <Button variant="warn" onClick={stop} data-testid="jam-stop">
            <Icon name="stop" size={18} /> Stop band
          </Button>
        ) : (
          <Button variant="go" onClick={start} data-testid="jam-start">
            <Icon name="play" size={18} /> Start band
          </Button>
        )}
      </header>

      <section className={`panel grid gap-4 p-5 ${coop ? "sm:grid-cols-2" : ""}`} aria-live="polite">
        <div>
          <p className="text-sm font-semibold text-steel">{coop ? `${profile.nickname || "Player"}: improvise with these notes` : "Now playing"}</p>
          <div className="mt-1 flex items-end gap-4">
            <motion.p key={`${bar}`} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="display text-7xl leading-none text-bone" data-testid="jam-chord">
              {current?.name ?? (playing ? "1 2 3 4" : chords[0].name)}
            </motion.p>
            {playing && current && <p className="pb-2 text-lg text-steel">next {upcoming.name}</p>}
          </div>
          <div className="mt-3 flex gap-2" aria-hidden="true">
            {[0, 1, 2, 3].map((b) => (
              <span key={b} className={`h-3 flex-1 rounded-full ${playing && beat === b ? (b === 0 ? "bg-blaze" : "bg-volt") : "bg-amp-700"}`} />
            ))}
          </div>
        </div>
        {coop && (
          <div className="rounded-2xl border border-blaze/40 bg-blaze/10 p-4" data-testid="coop-dad">
            <p className="text-sm font-semibold text-blaze-light">Dad: strum these chords</p>
            <ol className="mt-2 flex flex-wrap gap-2">
              {chords.map((c, i) => (
                <li key={i} className={`display rounded-xl px-3 py-1 text-3xl ${bar >= 0 && bar % chords.length === i ? "bg-blaze text-stage-950" : "bg-stage-950/60 text-bone"}`}>
                  {c.name}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-sm text-steel">One chord per bar. Turn the band’s chords down so Dad’s guitar is the rhythm part.</p>
          </div>
        )}
      </section>

      <section className="panel p-3 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <h2 className="display-wide text-lg text-bone">
            {key.name} {style === "blues" ? "blues scale" : "pentatonic"}
          </h2>
          <p className="text-sm text-steel">R marks the home note. Every lit note sounds good over the band.</p>
        </div>
        <div className="mt-2">
          <Fretboard tuning={TUNINGS.standard} frets={12} handedness={settings.handedness} markers={markers} />
        </div>
        {playing && !settings.headphones && <p className="mt-2 text-sm text-steel">Notes you play light up when you use headphones (turn them on in Sound check), so the band isn’t mistaken for your guitar.</p>}
      </section>

      <section className="panel grid gap-5 p-5 lg:grid-cols-2" aria-label="Band settings">
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-semibold text-steel">Style</p>
            <Segmented<JamStyle>
              label="Style"
              value={style}
              onChange={(v) => {
                setStyle(v);
                if (!playing) setBpm(STYLES.find((s) => s.value === v)!.bpm);
              }}
              options={STYLES.map(({ value, label }) => ({ value, label }))}
            />
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-steel">Key</p>
            <Segmented label="Key" value={keyId} onChange={setKeyId} options={JAM_KEYS.map((k) => ({ value: k.id, label: k.name }))} />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <RangeSlider id="jam-bpm" label="Tempo" min={50} max={180} value={bpm} onChange={setBpm} valueLabel={`${bpm} BPM`} />
            </div>
            <Button
              onClick={() => {
                const now = performance.now();
                taps.current = [...taps.current.filter((t) => now - t < 4000), now];
                const t = tapTempo(taps.current);
                if (t) setBpm(t);
              }}
              data-testid="tap-tempo"
            >
              Tap tempo
            </Button>
          </div>
        </div>
        <div className="space-y-3">
          <RangeSlider id="jam-drums" label="Drums" min={0} max={100} value={vol.drums} onChange={(v) => setVol((x) => ({ ...x, drums: v }))} valueLabel={`${vol.drums}%`} />
          <RangeSlider id="jam-bass" label="Bass" min={0} max={100} value={vol.bass} onChange={(v) => setVol((x) => ({ ...x, bass: v }))} valueLabel={`${vol.bass}%`} />
          <RangeSlider id="jam-chords" label="Chords" min={0} max={100} value={vol.chords} onChange={(v) => setVol((x) => ({ ...x, chords: v }))} valueLabel={`${vol.chords}%`} />
          <Toggle id="jam-countin" label="Count-in before the band starts" checked={countIn} onChange={setCountIn} />
          <Toggle id="jam-coop" label="Co-op view: Dad plays chords, you play the scale" checked={coop} onChange={setCoop} />
        </div>
      </section>
      {mic !== "live" && <MicPanel compact />}
    </div>
  );
}
