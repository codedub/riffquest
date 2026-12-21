"use client";
import Link from "next/link";
import { DIFFICULTIES, arcadeKey } from "@/lib/game/arcade";
import { useHydrated, useProgress } from "@/lib/store/local";
import { Icon, LinkButton } from "../ui";

const COMING = [
  { name: "String Defender", text: "Targets land on strings and frets. Play the right note to blast them." },
  { name: "Fret Finder", text: "A note name pops up. Find it on the neck and play it." },
  { name: "Echo Challenge", text: "Listen to a short riff, then play it back. It gets longer each round." },
  { name: "Chord Rush", text: "Switch chord shapes against the clock." },
  { name: "Rhythm Hero", text: "Lock in with drum patterns and nail the timing." },
];

export function Arcade() {
  const hydrated = useHydrated();
  const progress = useProgress();
  if (!hydrated) return null;
  const bests = DIFFICULTIES.map((d) => progress.arcade?.[arcadeKey("riff-runner", d.id)]).filter(Boolean);
  const best = Math.max(0, ...bests.map((b) => b!.score));
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pb-12 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display text-4xl text-bone">Arcade</h1>
      </header>
      <p className="text-steel">Your guitar is the controller in every game.</p>

      <section className="panel relative overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(circle_at_80%_50%,rgba(157,92,255,0.35),transparent_60%)]" aria-hidden="true" />
        <p className="text-sm font-semibold text-neon">Play now</p>
        <h2 className="display mt-1 text-6xl text-bone">Riff Runner</h2>
        <p className="mt-2 max-w-md text-bone/90">Notes race down a neon highway. Hit them on time to build your combo and get the crowd going. Three levels, a practice mode and a fresh riff every round.</p>
        {bests.length > 0 && <p className="mt-3 font-semibold text-blaze-light">Your best: {best.toLocaleString("en-GB")}</p>}
        <LinkButton href="/arcade/riff-runner" variant="go" size="xl" className="relative mt-6">
          <Icon name="play" size={26} /> Play Riff Runner
        </LinkButton>
      </section>

      <section aria-labelledby="coming-games">
        <h2 id="coming-games" className="display text-3xl text-bone">
          Coming soon
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {COMING.map((g) => (
            <li key={g.name} className="rounded-2xl border border-white/[0.06] bg-stage-900/70 p-4">
              <p className="display-wide text-lg text-steel">{g.name}</p>
              <p className="mt-1 text-sm text-steel-dim">{g.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
