"use client";
import { useCallback, useState } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { TUNINGS, positionsForMidi, type StringNumber } from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";
import { useHydrated, useSettings } from "@/lib/store/local";
import { Fretboard, type FretMarker } from "./Fretboard";
import { Button, Icon, PageHeader } from "./ui";

/** Free play: tap a fret or play a note and see everywhere it lives on the neck. */
export function FretExplorer() {
  const hydrated = useHydrated();
  const settings = useSettings();
  const mic = useMicState();
  const [markers, setMarkers] = useState<FretMarker[]>([]);
  const [heard, setHeard] = useState<string | null>(null);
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
  if (!hydrated) return null;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pb-12 pt-4 sm:px-8">
      <PageHeader title="Fret explorer" back="/more" backLabel="Back to More" />
      <p className="text-steel">Every note lives in more than one place on the neck. Tap a fret, or play a note on your guitar, and watch where else it is.</p>
      <div className="panel overflow-hidden px-2 pb-3 pt-4 sm:px-5">
        <Fretboard tuning={TUNINGS.standard} handedness={settings.handedness} markers={markers} showNoteNames onTap={onTap} ariaLabel="Interactive fretboard. Tap a fret to hear it." />
        <div className="mt-2 flex min-h-[3rem] flex-wrap items-center justify-between gap-3 px-2">
          <p className="text-steel" aria-live="polite">
            {heard ? (
              <>
                <span className="font-semibold text-neon">{heard}</span> can be played in every lit-up spot.
              </>
            ) : mic === "live" ? (
              "Listening. Play any note."
            ) : (
              "Tap any fret to hear it."
            )}
          </p>
          {mic !== "live" && (
            <Button variant="secondary" onClick={() => getAudioEngine().startMic()} disabled={mic === "requesting"}>
              <Icon name="mic" /> Listen to my guitar
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
