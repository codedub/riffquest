"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { RIFFS } from "@/content/riffs";
import { estimatedSeconds, stringsUsed } from "@/lib/lesson/timeline";
import type { Riff } from "@/lib/lesson/schema";
import { STRING_NAMES } from "@/lib/music/describe";
import { orderForPlayer } from "@/lib/game/recommend";
import { riffHref, useCustomRiffs } from "@/lib/store/customRiffs";
import { useHydrated, useProfile, useProgress } from "@/lib/store/local";
import { DifficultyPips, Icon, LinkButton, Stars } from "./ui";

type Filter = "all" | "mine" | "dad" | "game" | "one" | "classic" | "original";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All riffs" },
  { id: "mine", label: "My riffs" },
  { id: "dad", label: "From Dad" },
  { id: "game", label: "Game music" },
  { id: "one", label: "One string" },
  { id: "classic", label: "Classics" },
  { id: "original", label: "Originals" },
];

const EMPTY: Partial<Record<Filter, string>> = {
  mine: "You haven’t made a riff yet. Open Riff Maker and write your first one.",
  dad: "Dad hasn’t added any riffs yet.",
};

export function RiffRow({ riff }: { riff: Riff }) {
  const best = useProgress().best[riff.id];
  const strings = stringsUsed(riff);
  return (
    <Link href={riffHref(riff.id)} className="focus-ring group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-white/[0.04] sm:px-6">
      <div className="min-w-0 flex-1">
        <p className="display-wide truncate text-xl text-bone group-hover:text-white">
          {riff.title}
          {riff.id.startsWith("custom-") && <span className="ml-2 rounded-md bg-blaze/15 px-2 py-0.5 align-middle font-sans text-xs font-bold text-blaze-light">{riff.tags.includes("my riff") ? "My riff" : "From Dad"}</span>}
          {riff.tags.includes("game music") && <span className="ml-2 rounded-md bg-neon/15 px-2 py-0.5 align-middle font-sans text-xs font-bold text-neon">Game</span>}
        </p>
        <p className="truncate text-sm text-steel">
          {riff.artist} · {strings.length === 1 ? `${STRING_NAMES[strings[0]]} only` : `${strings.length} strings`} · about {Math.max(1, Math.round(estimatedSeconds(riff) / 30) / 2)} min
        </p>
      </div>
      <DifficultyPips level={riff.difficulty} />
      <span className="hidden w-[84px] justify-end sm:flex">{best ? <Stars count={best.stars} size={20} /> : <span className="text-sm text-steel-dim">New</span>}</span>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-volt/15 text-volt-light transition-colors group-hover:bg-volt group-hover:text-white">
        <Icon name="play" size={18} />
      </span>
    </Link>
  );
}

/** Every riff: built-in, from Dad and his own, with filters. */
export function RiffLibrary() {
  const hydrated = useHydrated();
  const profile = useProfile();
  const progress = useProgress();
  const customs = useCustomRiffs();
  const [filter, setFilter] = useState<Filter>("all");
  const riffs = useMemo(() => {
    const custom = customs.filter((c) => c.published).map((c) => c.riff);
    return [...custom, ...orderForPlayer(RIFFS, profile)].filter((r) => {
      if (filter === "dad") return r.id.startsWith("custom-") && !r.tags.includes("my riff");
      if (filter === "mine") return r.tags.includes("my riff");
      if (filter === "game") return r.tags.includes("game music");
      if (filter === "classic") return r.tags.includes("classic");
      if (filter === "original") return r.licence === "original" && !r.id.startsWith("custom-");
      if (filter === "one") return stringsUsed(r).length === 1;
      return true;
    });
  }, [filter, profile, customs]);
  if (!hydrated) return null;
  const starred = RIFFS.filter((r) => (progress.best[r.id]?.stars ?? 0) >= 1).length;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-12 pt-6 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-5xl text-bone">Riffs</h1>
          <p className="mt-1 text-steel">
            {starred} of {RIFFS.length} riffs with a star
          </p>
        </div>
        <LinkButton href="/riff-maker" variant="secondary">
          <Icon name="pencil" size={18} /> Make your own
        </LinkButton>
      </div>
      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter riffs">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`focus-ring h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${filter === f.id ? "bg-volt text-white" : "bg-amp-700 text-steel hover:text-bone"}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {riffs.length ? (
        <ul className="mt-4 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-amp-800/70">
          {riffs.map((r) => (
            <li key={r.id}>
              <RiffRow riff={r} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="panel mt-4 p-6 text-steel">{EMPTY[filter] ?? "No riffs here yet."}</p>
      )}
      <p className="mt-8 text-sm text-steel-dim">All built-in riffs are original RiffQuest music or public-domain melodies.</p>
    </main>
  );
}
