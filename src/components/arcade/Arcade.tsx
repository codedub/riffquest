"use client";
import Link from "next/link";
import { arcadeKey, DIFFICULTIES } from "@/lib/game/arcade";
import { useDad, useHydrated, useProgress } from "@/lib/store/local";
import { Icon, LinkButton } from "../ui";

const GAMES = [
  { id: "string-defender", name: "String Defender", href: "/arcade/string-defender", text: "Invaders drop down the strings. Play the right fret to blast them before they land.", colour: "#3DFF9A" },
  { id: "fret-finder", name: "Fret Finder", href: "/arcade/fret-finder", text: "A note name pops up. Find it on the neck and play it, fast.", colour: "#3DD6FF" },
  { id: "echo", name: "Echo Challenge", href: "/arcade/echo", text: "Listen to a phrase, then play it back. It gets longer every round.", colour: "#FFD23F" },
  { id: "chord-rush", name: "Chord Rush", href: "/arcade/chord-rush", text: "How many chords can you strum in 60 seconds?", colour: "#FF8A2A", needs: { lesson: "w3-e-minor", label: "Learn E minor in World 3 first" } },
  { id: "rhythm-hero", name: "Rhythm Hero", href: "/arcade/rhythm-hero", text: "Lock in with the drummer. Only your strumming timing counts.", colour: "#FF5CA8", needs: { lesson: "w4-feel-the-beat", label: "Finish the first World 4 lesson first" } },
];

export function Arcade() {
  const hydrated = useHydrated();
  const progress = useProgress();
  const dad = useDad();
  if (!hydrated) return null;
  const bestOf = (game: string) => Math.max(0, ...DIFFICULTIES.map((d) => progress.arcade?.[arcadeKey(game, d.id)]?.score ?? 0));
  const played = (game: string) => DIFFICULTIES.some((d) => progress.arcade?.[arcadeKey(game, d.id)]);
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
        <h2 className="display text-6xl text-bone">Riff Runner</h2>
        <p className="mt-2 max-w-md text-bone/90">Notes race down a neon highway. Hit them on time to build your combo and get the crowd going. Three levels, a practice mode and a fresh riff every round.</p>
        {played("riff-runner") && <p className="mt-3 font-semibold text-blaze-light">Your best: {bestOf("riff-runner").toLocaleString("en-GB")}</p>}
        <LinkButton href="/arcade/riff-runner" variant="go" size="xl" className="relative mt-6">
          <Icon name="play" size={26} /> Play Riff Runner
        </LinkButton>
      </section>

      <ul className="grid gap-3 sm:grid-cols-2" aria-label="More games">
        {GAMES.map((g) => {
          const locked = g.needs && !dad.lessonsUnlocked && !progress.lessons?.[g.needs.lesson];
          return (
            <li key={g.id} className="panel relative flex flex-col overflow-hidden p-5">
              <span className="absolute inset-x-0 top-0 h-1" style={{ background: g.colour }} aria-hidden="true" />
              <h2 className="display-wide text-2xl text-bone">{g.name}</h2>
              <p className="mt-1 flex-1 text-sm text-steel">{g.text}</p>
              {played(g.id) && <p className="mt-2 text-sm font-semibold text-blaze-light">Best {bestOf(g.id).toLocaleString("en-GB")}</p>}
              {locked ? (
                <p className="mt-4 rounded-xl bg-stage-950/60 px-3 py-2 text-sm text-steel">{g.needs!.label}</p>
              ) : (
                <LinkButton href={g.href} variant="primary" className="mt-4 self-start">
                  <Icon name="play" size={18} /> Play
                </LinkButton>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
