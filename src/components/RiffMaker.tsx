"use client";
import Link from "next/link";
import { useState } from "react";
import { getAudioEngine } from "@/lib/audio/engine";
import { TUNINGS, fretToMidi, type StringNumber } from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";
import { autoFinger, slugId, validateDraft, type Draft } from "@/lib/lesson/editor";
import type { RiffEvent } from "@/lib/lesson/schema";
import { riffHref, saveCustomRiff } from "@/lib/store/customRiffs";
import { recordSongWritten, useHydrated, useProfile, useSettings } from "@/lib/store/local";
import { ACHIEVEMENTS } from "@/lib/game/progression";
import { Fretboard, type FretMarker } from "./Fretboard";
import { StaticTab } from "./learn/Visuals";
import { Button, Icon, LinkButton, Segmented } from "./ui";

const MAX_NOTES = 32;

/**
 * Riff Maker: tap notes on the fretboard to build a riff, listen back, and
 * save it to the library (on the family server) to practise with the mic.
 * Simpler than Dad's riff editor: one part, short or long notes, rests.
 */
export function RiffMaker() {
  const hydrated = useHydrated();
  const settings = useSettings();
  const profile = useProfile();
  const [events, setEvents] = useState<RiffEvent[]>([]);
  const [length, setLength] = useState<"0.5" | "1" | "2">("1");
  const [title, setTitle] = useState("");
  const [bpm, setBpm] = useState(80);
  const [status, setStatus] = useState<{ ok: boolean; text: string; id?: string; trophies?: string[] } | null>(null);
  const [playing, setPlaying] = useState(false);
  if (!hydrated) return null;

  const beats = events.reduce((a, e) => a + e.beats, 0);
  const notes = events.filter((e): e is Extract<RiffEvent, { type: "note" }> => e.type === "note");
  const last = notes[notes.length - 1];
  const markers: FretMarker[] = last ? [{ string: last.string as StringNumber, fret: last.fret, kind: "correct", key: `${events.length}` }] : [];

  const add = async (ev: RiffEvent) => {
    if (events.length >= MAX_NOTES) return;
    setStatus(null);
    setEvents((e) => [...e, ev]);
    if (ev.type === "note") {
      const engine = getAudioEngine();
      await engine.ensureContext();
      engine.playNote(fretToMidi(TUNINGS.standard, ev.string as StringNumber, ev.fret), { durationMs: 700 });
    }
  };

  const playBack = async () => {
    const engine = getAudioEngine();
    await engine.ensureContext();
    const ms = 60000 / bpm;
    let t = engine.now() + 200;
    for (const e of events) {
      if (e.type === "note") engine.playNote(fretToMidi(TUNINGS.standard, e.string as StringNumber, e.fret), { atMs: t, durationMs: Math.min(e.beats * ms * 0.95, 1500) });
      t += e.beats * ms;
    }
    setPlaying(true);
    setTimeout(() => setPlaying(false), t - engine.now());
  };

  const save = async () => {
    const name = title.trim() || "My riff";
    // pad to a whole bar with a rest so it loops cleanly
    const pad = (4 - (beats % 4)) % 4;
    const draft: Draft = {
      schemaVersion: 1,
      id: slugId(name),
      title: name,
      artist: profile.nickname || "Me",
      licence: "original",
      description: `A riff made by ${profile.nickname || "me"} in Riff Maker.`,
      difficulty: Math.min(5, Math.max(1, new Set(notes.map((n) => n.string)).size)),
      techniques: [],
      tags: ["my riff"],
      tuning: "standard",
      timeSignature: { beatsPerBar: 4, beatUnit: 4 },
      tempo: { default: bpm, min: 40, max: 160 },
      instructions: ["You wrote this one! Follow the glowing notes."],
      tips: [],
      sections: [{ id: "part-1", name: "My riff", repeat: 1, events: pad ? [...events, { type: "rest", beats: pad }] : events }],
    };
    const check = validateDraft(draft);
    if (!check.ok) return setStatus({ ok: false, text: check.errors[0] });
    const r = await saveCustomRiff(check.riff, true);
    if (!r.ok) return setStatus({ ok: false, text: `Couldn't save: ${r.error}` });
    const trophies = recordSongWritten();
    setStatus({ ok: true, text: `Saved “${name}”. +20 XP`, id: check.riff.id, trophies });
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 pb-12 pt-3 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display flex-1 text-4xl text-bone">Riff Maker</h1>
      </header>
      <p className="text-steel">Tap the fretboard to add notes. Pick short or long notes first. Listen back, change anything you like, then save it to your library.</p>

      <section className="panel p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-3 px-1">
          <Segmented<"0.5" | "1" | "2">
            label="Note length"
            value={length}
            onChange={setLength}
            options={[
              { value: "0.5", label: "Short" },
              { value: "1", label: "Medium" },
              { value: "2", label: "Long" },
            ]}
          />
          <Button onClick={() => add({ type: "rest", beats: Number(length) })} disabled={events.length >= MAX_NOTES}>
            Add a gap
          </Button>
          <p className="ml-auto text-sm text-steel">
            {notes.length} note{notes.length === 1 ? "" : "s"} · {beats} beat{beats === 1 ? "" : "s"}
          </p>
        </div>
        <div data-testid="maker-fretboard">
          <Fretboard tuning={TUNINGS.standard} frets={12} handedness={settings.handedness} showNoteNames={settings.showNoteNames} markers={markers} onTap={(s, f) => add({ type: "note", string: s, fret: f, beats: Number(length), finger: autoFinger(f) ?? (f === 0 ? 0 : undefined) })} />
        </div>
      </section>

      <section className="panel p-4 sm:p-5">
        {notes.length ? (
          <>
            <StaticTab notes={notes.slice(-16).map((n) => ({ string: n.string, fret: n.fret }))} />
            <p className="mt-2 text-sm text-steel">{notes.map((n) => noteName(fretToMidi(TUNINGS.standard, n.string as StringNumber, n.fret), false)).join(" ")}</p>
          </>
        ) : (
          <p className="text-steel">Your riff appears here. Try four notes on the low E string to start.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="primary" onClick={playBack} disabled={!notes.length || playing} data-testid="maker-play">
            <Icon name="play" size={18} /> Listen
          </Button>
          <Button onClick={() => setEvents((e) => e.slice(0, -1))} disabled={!events.length}>
            Undo
          </Button>
          <Button variant="ghost" onClick={() => setEvents([])} disabled={!events.length}>
            Clear
          </Button>
          <label className="flex items-center gap-2 text-sm text-steel">
            Speed
            <input type="range" min={50} max={140} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="accent-volt" aria-label="Playback speed" />
            {bpm}
          </label>
        </div>
      </section>

      <section className="panel flex flex-wrap items-end gap-3 p-4 sm:p-5">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-sm font-semibold text-steel">
          Name your riff
          <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Dragon Attack" className="focus-ring w-full rounded-xl border border-white/10 bg-stage-950 px-4 py-3 text-base font-normal text-bone placeholder:text-steel-dim" data-testid="maker-title" />
        </label>
        <Button variant="go" size="lg" onClick={save} disabled={notes.length < 2} data-testid="maker-save">
          Save to my riffs
        </Button>
        {status && (
          <div className={`w-full text-lg font-semibold ${status.ok ? "text-neon" : "text-blaze-light"}`} role="status">
            {status.text}
            {status.trophies?.map((k) => (
              <p key={k} className="text-bone">
                Achievement unlocked: {ACHIEVEMENTS.find((a) => a.key === k)?.name}
              </p>
            ))}
            {status.id && (
              <LinkButton href={riffHref(status.id)} variant="primary" className="ml-0 mt-3">
                Play it with the mic
              </LinkButton>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
