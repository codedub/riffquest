"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { UPCOMING_WORLDS, WORLDS } from "@/content/lessons";
import { exerciseOf, lessonUnlocked, worldOpen } from "@/lib/lesson/lessons";
import { useDad, useHydrated, useProfile, useProgress } from "@/lib/store/local";
import { Icon, Stars } from "../ui";

export function WorldMap() {
  const hydrated = useHydrated();
  const progress = useProgress();
  const profile = useProfile();
  const dad = useDad();
  if (!hydrated) return null;
  const done = progress.lessons ?? {};

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-14 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display text-4xl text-bone">World map</h1>
      </header>

      {WORLDS.map((w, wi) => {
        const unlockAll = dad.lessonsUnlocked || (w.id === 1 && profile.canAlready.includes("sna"));
        const open0 = worldOpen(WORLDS, wi, done);
        const completed = w.lessons.filter((l) => done[l.id]).length;
        const firstOpen = w.lessons.findIndex((l) => !done[l.id]);
        return (
          <section key={w.id} aria-labelledby={`world-${w.id}`}>
            <div className="panel overflow-hidden p-6">
              <p className="text-sm font-semibold text-neon">
                World {w.id}
                {!open0 && !unlockAll && <span className="ml-2 text-steel">· beat the World {w.id - 1} boss to open</span>}
              </p>
              <h2 id={`world-${w.id}`} className="display mt-1 text-5xl text-bone">
                {w.title}
              </h2>
              <p className="mt-2 max-w-[60ch] text-steel">{w.description}</p>
              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-amp-700">
                <div className="h-full rounded-full bg-gradient-to-r from-volt to-neon" style={{ width: `${(completed / w.lessons.length) * 100}%` }} />
              </div>
              <p className="mt-1 text-sm text-steel" data-testid={`world-progress-${w.id}`}>
                {completed} of {w.lessons.length} complete
              </p>
            </div>

            <ol className="relative mt-6 space-y-3 pl-2">
              <span className="absolute bottom-6 left-[34px] top-6 w-1 rounded-full bg-amp-700" aria-hidden="true" />
              {w.lessons.map((l, i) => {
                const open = lessonUnlocked(w, i, done, unlockAll, open0);
                const result = done[l.id];
                const current = i === firstOpen;
                const ex = exerciseOf(l);
                const inner = (
                  <>
                    <span
                      className={`relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full border-4 text-xl font-black ${
                        result ? "border-neon bg-neon text-stage-950" : current && open ? "border-volt bg-volt text-white shadow-glow" : open ? "border-volt/60 bg-stage-900 text-bone" : "border-amp-600 bg-stage-900 text-steel-dim"
                      }`}
                    >
                      {current && open && !result && <span className="absolute inset-0 rounded-full border-4 border-volt animate-pulse-ring" aria-hidden="true" />}
                      {result ? <Icon name="check" size={24} /> : l.boss ? "★" : open ? i + 1 : "·"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`display-wide block truncate text-xl ${open ? "text-bone" : "text-steel-dim"}`}>{l.title}</span>
                      <span className="block truncate text-sm text-steel">
                        {l.boss ? "Boss · " : ""}
                        {l.minutes} min · {ex ? "play along on your guitar" : "learn and try"} · +{l.xp} XP
                      </span>
                    </span>
                    {result ? <Stars count={result.stars} size={18} /> : open && <span className="text-sm font-semibold text-volt-light">{current ? "Start" : "Open"}</span>}
                  </>
                );
                return (
                  <motion.li key={l.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}>
                    {open ? (
                      <Link href={`/learn/${l.id}`} className={`focus-ring flex items-center gap-4 rounded-2xl p-2 pr-4 hover:bg-white/[0.04] ${l.boss ? "border border-blaze/30 bg-blaze/5" : ""}`} data-testid={`lesson-${l.id}`}>
                        {inner}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-4 rounded-2xl p-2 pr-4" aria-disabled="true">
                        {inner}
                      </div>
                    )}
                  </motion.li>
                );
              })}
            </ol>
          </section>
        );
      })}

      {UPCOMING_WORLDS.length > 0 && (
      <section aria-labelledby="coming" className="mt-4">
        <h2 id="coming" className="display text-3xl text-bone">
          Coming next
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {UPCOMING_WORLDS.map((w) => (
            <li key={w.id} className="rounded-2xl border border-white/[0.06] bg-stage-900/70 p-4">
              <p className="text-xs font-semibold text-steel">World {w.id} · coming soon</p>
              <p className="display-wide mt-1 text-lg text-steel">{w.title}</p>
              <p className="mt-1 text-sm text-steel-dim">{w.description}</p>
            </li>
          ))}
        </ul>
      </section>
      )}
    </div>
  );
}
