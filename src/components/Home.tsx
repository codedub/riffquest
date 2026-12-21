"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { RIFFS } from "@/content/riffs";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { stringsUsed, estimatedSeconds } from "@/lib/lesson/timeline";
import { TUNINGS, positionsForMidi, type StringNumber } from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";
import { STRING_NAMES } from "@/lib/music/describe";
import { useProgress, useSettings } from "@/lib/store/local";
import { Fretboard, type FretMarker } from "./Fretboard";
import { Logo } from "./Logo";
import { Button, DifficultyPips, Icon, LinkButton, Stars } from "./ui";

export function Home() {
  const progress = useProgress();
  const settings = useSettings();
  const mic = useMicState();
  const [markers, setMarkers] = useState<FretMarker[]>([]);
  const [heard, setHeard] = useState<string | null>(null);

  const next = RIFFS.find((r) => !progress.best[r.id]) ?? RIFFS.find((r) => (progress.best[r.id]?.stars ?? 0) < 3) ?? RIFFS[0];

  const light = useCallback((midi: number, kind: FretMarker["kind"]) => {
    setHeard(noteName(midi));
    setMarkers(positionsForMidi(TUNINGS.standard, midi, 15).map((p) => ({ ...p, kind, label: noteName(midi, false), key: `${kind}-${p.string}-${p.fret}-${Date.now()}` })));
  }, []);

  useNoteEvents((ev) => light(ev.midi, "correct"));

  const onTap = useCallback(
    async (s: StringNumber, f: number) => {
      const e = getAudioEngine();
      await e.ensureContext();
      const midi = TUNINGS.standard.strings[s - 1] + f;
      e.playNote(midi, { durationMs: 1400 });
      light(midi, "detected");
    },
    [light],
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-12 pt-4 sm:px-8">
      <header className="flex items-center justify-between gap-3">
        <Logo />
        <nav className="flex items-center gap-1" aria-label="Tools">
          <LinkButton href="/tuner" variant="ghost">
            <Icon name="tuner" /> <span className="hidden sm:inline">Tuner</span>
          </LinkButton>
          <LinkButton href="/setup" variant="ghost">
            <Icon name="settings" /> <span className="hidden sm:inline">Sound check</span>
          </LinkButton>
        </nav>
      </header>

      <section className="mt-10 grid items-end gap-8 sm:mt-14 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="display text-[3.6rem] text-bone sm:text-[5.5rem]">
            Your guitar is
            <br />
            the controller.
          </h1>
          <p className="mt-5 max-w-[34rem] text-lg text-steel">
            Play a real note and RiffQuest hears it, lights it up and scores it. Every riff waits for you until you’re ready to play along at full speed.
          </p>
        </div>
        <div className="flex flex-col gap-3 lg:items-end">
          <LinkButton href={`/play/${next.id}`} variant="go" size="xl" className="w-full lg:w-auto lg:min-w-[320px]">
            <Icon name="play" size={28} /> Start playing
          </LinkButton>
          <p className="text-steel lg:text-right" data-testid="next-up">
            Next up: <span className="font-semibold text-bone">{next.title}</span>, {stringsUsed(next).length === 1 ? STRING_NAMES[stringsUsed(next)[0]] : "all six strings"}
          </p>
          {!settings.noiseCalibrated && (
            <Link href="/setup" className="text-sm font-semibold text-volt-light underline-offset-4 hover:underline lg:text-right">
              First time here? Run the sound check
            </Link>
          )}
        </div>
      </section>

      <section className="mt-10" aria-label="Try the fretboard">
        <div className="panel overflow-hidden px-2 pb-3 pt-4 sm:px-5">
          <Fretboard tuning={TUNINGS.standard} handedness={settings.handedness} markers={markers} showNoteNames onTap={onTap} ariaLabel="Interactive fretboard. Tap a fret to hear it." />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 px-2">
            <p className="text-sm text-steel" aria-live="polite">
              {heard ? (
                <>
                  <span className="font-semibold text-neon">{heard}</span> can be played in every lit-up spot.
                </>
              ) : mic === "live" ? (
                "Play any note on your guitar and watch where it lives on the neck."
              ) : (
                "Tap any fret to hear it, or switch on the mic and play your guitar."
              )}
            </p>
            {mic !== "live" && (
              <Button variant="secondary" onClick={() => getAudioEngine().startMic()} disabled={mic === "requesting"}>
                <Icon name="mic" /> Listen to my guitar
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="riffs-heading">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="riffs-heading" className="display text-4xl text-bone">
            Riffs
          </h2>
          {progress.xp > 0 && (
            <p className="text-sm text-steel">
              <span className="font-semibold text-blaze">{progress.xp.toLocaleString("en-GB")} XP</span> earned · {progress.notesPlayed.toLocaleString("en-GB")} notes played
            </p>
          )}
        </div>
        <ul className="mt-4 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-amp-800/70">
          {RIFFS.map((r) => {
            const best = progress.best[r.id];
            const strings = stringsUsed(r);
            return (
              <li key={r.id}>
                <Link href={`/play/${r.id}`} className="focus-ring group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-white/[0.04] sm:px-6">
                  <div className="min-w-0 flex-1">
                    <p className="display-wide truncate text-xl text-bone group-hover:text-white">{r.title}</p>
                    <p className="truncate text-sm text-steel">
                      {r.artist} · {strings.length === 1 ? `${STRING_NAMES[strings[0]]} only` : `${strings.length} strings`} · about {Math.max(1, Math.round(estimatedSeconds(r) / 30) / 2)} min
                    </p>
                  </div>
                  <DifficultyPips level={r.difficulty} />
                  <span className="hidden w-[84px] justify-end sm:flex">{best ? <Stars count={best.stars} size={20} /> : <span className="text-sm text-steel-dim">New</span>}</span>
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-volt/15 text-volt-light transition-colors group-hover:bg-volt group-hover:text-white">
                    <Icon name="play" size={18} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <footer className="mt-12 text-sm text-steel-dim">
        RiffQuest Phase 1 prototype. Lessons, levels, the arcade and Dad Mode arrive in the Christmas build. All riffs are original or public domain.
      </footer>
    </div>
  );
}
