"use client";
import Link from "next/link";
import { useState } from "react";
import { CHORDS, CHORD_IDS, type ChordId } from "@/lib/music/chords";
import { useHydrated } from "@/lib/store/local";
import { Icon, Segmented } from "../ui";
import { ChordCheck, ChordDiagram } from "./ChordViews";

/** Free practice of any chord: string check or strum check. */
export function ChordLab() {
  const hydrated = useHydrated();
  const [id, setId] = useState<ChordId>("Em");
  const [mode, setMode] = useState<"strings" | "strum">("strings");
  const [round, setRound] = useState(0);
  if (!hydrated) return null;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-12 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display text-4xl text-bone">Chord lab</h1>
      </header>
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {CHORD_IDS.map((c) => (
          <li key={c}>
            <button
              type="button"
              aria-pressed={c === id}
              onClick={() => {
                setId(c);
                setRound((r) => r + 1);
              }}
              className={`focus-ring flex w-full flex-col items-center rounded-2xl border p-1.5 ${c === id ? "border-volt bg-volt/15" : "border-white/10 bg-stage-900 hover:border-white/25"}`}
            >
              <ChordDiagram id={c} size={72} />
              <span className="sr-only">{CHORDS[c].name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="display flex-1 text-3xl text-bone">{CHORDS[id].name}</h2>
        <Segmented
          label="Check mode"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setRound((r) => r + 1);
          }}
          options={[
            { value: "strings", label: "String by string" },
            { value: "strum", label: "Strum check" },
          ]}
        />
      </div>
      <div className="panel p-4 sm:p-6">
        <ChordCheck key={`${id}-${mode}-${round}`} id={id} mode={mode} onDone={() => undefined} />
      </div>
      <p className="text-sm text-steel">
        String by string uses the same note detection as the riffs, so it’s the most reliable check. Strum check listens to the whole chord at once; it can tell different chords apart, but can’t always
        spot one muted string.
      </p>
    </div>
  );
}
