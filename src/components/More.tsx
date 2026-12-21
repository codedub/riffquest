"use client";
import Link from "next/link";
import { useHydrated } from "@/lib/store/local";
import { Icon, type IconName } from "./ui";

const GROUPS: { title: string; items: { href: string; name: string; text: string; icon: IconName }[] }[] = [
  {
    title: "Play together",
    items: [
      { href: "/jam", name: "Jam Room", text: "A backing band to play along with", icon: "band" },
      { href: "/duel", name: "Dad vs Me", text: "Same riff, best score wins", icon: "duel" },
      { href: "/concert", name: "Concerts", text: "Play a three-song show", icon: "stage" },
    ],
  },
  {
    title: "Make and collect",
    items: [
      { href: "/riff-maker", name: "Riff Maker", text: "Write your own riff", icon: "pencil" },
      { href: "/studio", name: "Studio", text: "Amps and stage lights", icon: "amp" },
      { href: "/collection", name: "Collection", text: "Trophies, guitars and badges", icon: "trophy" },
    ],
  },
  {
    title: "Tools",
    items: [
      { href: "/tuner", name: "Tuner", text: "Get all six strings in tune", icon: "tuner" },
      { href: "/chords", name: "Chord lab", text: "Every chord shape, with a check", icon: "chord" },
      { href: "/explore", name: "Fret explorer", text: "Find any note on the neck", icon: "fret" },
      { href: "/setup", name: "Sound check", text: "Microphone, headphones and timing", icon: "settings" },
    ],
  },
];

export function More() {
  const hydrated = useHydrated();
  if (!hydrated) return null;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-12 pt-6 sm:px-8">
      <h1 className="display text-5xl text-bone">More</h1>
      {GROUPS.map((g) => (
        <section key={g.title} aria-labelledby={`more-${g.title}`}>
          <h2 id={`more-${g.title}`} className="display-wide text-lg text-steel">
            {g.title}
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} className="panel focus-ring flex h-full items-center gap-4 p-4 hover:bg-amp-700/80">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-volt/15 text-volt-light">
                    <Icon name={i.icon} size={24} />
                  </span>
                  <span className="min-w-0">
                    <span className="display-wide block text-xl text-bone">{i.name}</span>
                    <span className="block text-sm text-steel">{i.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Link href="/dad" className="panel focus-ring flex items-center gap-4 self-start p-4 pr-6 hover:bg-amp-700/80">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/5 text-steel">
          <Icon name="lock" size={22} />
        </span>
        <span>
          <span className="block font-semibold text-bone">Dad Mode</span>
          <span className="block text-sm text-steel">Needs Dad’s PIN</span>
        </span>
      </Link>
    </main>
  );
}
