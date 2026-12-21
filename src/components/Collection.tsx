"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ACHIEVEMENTS, AVATARS, FINISHES, levelInfo, CAREER_TITLES } from "@/lib/game/progression";
import { profileStore, useHydrated, useProfile, useProgress } from "@/lib/store/local";
import { Avatar, GuitarArt } from "./Art";
import { Icon } from "./ui";

const TROPHY_PATHS: Record<string, string> = {
  note: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  riff: "M3 14l4-5 3 6 4-9 3 6 4-4",
  star: "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z",
  flame: "M12 2c1.2 3.8 5.5 6 5.5 11.2a5.5 5.5 0 0 1-11 0c0-3 1.8-4.6 2.3-7 1.8 1.2 2.9 3 3 5 1.1-2.4 1.2-5.6.2-9.2z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3 3",
  bolt: "M13.5 2 4 14h7l-1.5 8L19 10h-7z",
  crown: "M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19 19H5z",
  tuner: "M4 17a8 8 0 1 1 16 0M12 17l4-6",
  game: "M7 8h10a5 5 0 0 1 5 5v1.5a3 3 0 0 1-5.3 1.9L15 14.5H9l-1.7 1.9A3 3 0 0 1 2 14.5V13a5 5 0 0 1 5-5z",
  dad: "M12 21s-7-4.4-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z",
};

export function Collection() {
  const hydrated = useHydrated();
  const progress = useProgress();
  const profile = useProfile();
  if (!hydrated) return null;
  const lvl = levelInfo(progress.xp);
  const unlocked = Object.keys(progress.achievements).length;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pb-12 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display text-4xl text-bone">Your collection</h1>
      </header>

      <section className="panel flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
        <div className="flex justify-center rounded-2xl bg-[radial-gradient(circle_at_50%_40%,#22305C,#0A1024_70%)] px-8 py-4">
          <GuitarArt type={profile.guitarType} finish={profile.finish} width={120} />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-4">
            <Avatar id={profile.avatar} size={64} />
            <div>
              <p className="display text-4xl text-bone">{profile.nickname}</p>
              <p className="font-semibold text-volt-light">
                Level {lvl.level} · {lvl.title}
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm text-steel">Career path</p>
          <ol className="mt-2 flex flex-wrap gap-2">
            {CAREER_TITLES.map((c) => (
              <li key={c.level} className={`rounded-full px-3 py-1 text-sm font-semibold ${lvl.level >= c.level ? "bg-volt/20 text-volt-light" : "bg-amp-700 text-steel-dim"}`}>
                {c.level}: {c.title}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="trophies">
        <h2 id="trophies" className="display text-3xl text-bone">
          Trophy cabinet <span className="font-sans text-base font-semibold text-steel">{unlocked} of {ACHIEVEMENTS.length}</span>
        </h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {ACHIEVEMENTS.map((a, i) => {
            const got = progress.achievements[a.key];
            return (
              <motion.li
                key={a.key}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.02 }}
                className={`flex flex-col items-center rounded-2xl border p-4 text-center ${got ? "border-blaze/40 bg-blaze/10" : "border-white/[0.06] bg-stage-900/80"}`}
                data-testid={got ? "trophy-unlocked" : "trophy-locked"}
              >
                <svg width="40" height="40" viewBox="0 0 24 24" fill={got && a.icon !== "riff" && a.icon !== "clock" && a.icon !== "tuner" ? "#FF8A2A" : "none"} stroke={got ? "#FF8A2A" : "#30364A"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={TROPHY_PATHS[a.icon]} />
                </svg>
                <p className={`mt-2 font-bold ${got ? "text-bone" : "text-steel"}`}>{a.name}</p>
                <p className="mt-0.5 text-xs text-steel">{a.description}</p>
                {got && <p className="mt-1 text-xs text-blaze-light">{new Date(got).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p>}
              </motion.li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="guitars">
        <h2 id="guitars" className="display text-3xl text-bone">
          Guitars
        </h2>
        <div className="mt-2 flex gap-2">
          {(["acoustic", "electric"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={profile.guitarType === t}
              onClick={() => profileStore.set({ guitarType: t })}
              className={`focus-ring rounded-full px-4 py-2 text-sm font-semibold ${profile.guitarType === t ? "bg-volt text-white" : "bg-amp-700 text-steel"}`}
            >
              {t === "acoustic" ? "Acoustic" : "Electric"}
            </button>
          ))}
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FINISHES.map((f) => {
            const locked = lvl.level < f.unlockLevel;
            const sel = profile.finish === f.id;
            return (
              <li key={f.id}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => profileStore.set({ finish: f.id })}
                  aria-pressed={sel}
                  className={`focus-ring flex w-full flex-col items-center rounded-2xl border p-3 ${sel ? "border-volt bg-volt/15" : "border-white/[0.06] bg-stage-900/80"}`}
                >
                  <span className={locked ? "opacity-25 grayscale" : ""}>
                    <GuitarArt type={profile.guitarType} finish={f.id} width={60} />
                  </span>
                  <span className="mt-2 text-sm font-bold text-bone">{f.name}</span>
                  <span className="text-xs text-steel">{locked ? `Unlocks at level ${f.unlockLevel}` : sel ? "Playing this one" : "Tap to use"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="badges">
        <h2 id="badges" className="display text-3xl text-bone">
          Badges
        </h2>
        <ul className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-8">
          {AVATARS.map((a) => {
            const locked = lvl.level < a.unlockLevel;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => profileStore.set({ avatar: a.id })}
                  aria-pressed={profile.avatar === a.id}
                  aria-label={locked ? `${a.name}, unlocks at level ${a.unlockLevel}` : a.name}
                  className={`focus-ring flex w-full flex-col items-center gap-1 rounded-2xl border p-2 ${profile.avatar === a.id ? "border-volt bg-volt/15" : "border-transparent"}`}
                >
                  <Avatar id={a.id} size={52} locked={locked} />
                  <span className="text-xs text-steel">{locked ? `Lv ${a.unlockLevel}` : a.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
