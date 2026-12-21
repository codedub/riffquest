"use client";
import Link from "next/link";
import { getAudioEngine } from "@/lib/audio/engine";
import { AMPS, STAGES, levelInfo } from "@/lib/game/progression";
import { profileStore, useHydrated, useProfile, useProgress } from "@/lib/store/local";
import { Avatar, GuitarArt } from "./Art";
import { Button, Icon } from "./ui";

const DEMO = [40, 43, 45, 40, 43, 46, 45, 40, 43, 45, 43, 40];

/** Studio: pick the amp for the built-in guitar sound and the stage backdrop. */
export function Studio() {
  const hydrated = useHydrated();
  const profile = useProfile();
  const progress = useProgress();
  if (!hydrated) return null;
  const level = levelInfo(progress.xp).level;
  const stage = STAGES.find((s) => s.id === profile.stage) ?? STAGES[0];

  const demo = async (amp: (typeof AMPS)[number]["id"]) => {
    const e = getAudioEngine();
    await e.ensureContext();
    e.setAmp(amp);
    const t0 = e.now() + 150;
    DEMO.forEach((m, i) => e.playNote(m + 12, { atMs: t0 + i * 220, durationMs: 260, gain: 0.7 }));
    setTimeout(() => e.setAmp(profileStore.get().amp ?? "clean"), DEMO.length * 220 + 900);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-12 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display text-4xl text-bone">Studio</h1>
      </header>

      <section className="panel relative flex items-end justify-center gap-8 overflow-hidden px-6 pb-6 pt-16" style={{ background: `linear-gradient(180deg, ${stage.lights[0]}, transparent 70%), ${stage.floor}` }} aria-label={`Your stage: ${stage.name}`}>
        <div className="absolute inset-x-0 bottom-0 h-10 bg-black/30" aria-hidden="true" />
        <Avatar id={profile.avatar} size={110} />
        <GuitarArt type={profile.guitarType} finish={profile.finish} width={70} />
        <div className="relative grid h-28 w-24 place-items-center rounded-xl border-4 border-stage-950 bg-amp-700 shadow-glow" aria-hidden="true">
          <div className="h-16 w-16 rounded-full border-4 border-stage-950 bg-[radial-gradient(circle,#3B4466_30%,#151B33_70%)]" />
          <span className="absolute top-1 text-[10px] font-black text-bone">{AMPS.find((a) => a.id === profile.amp)?.name ?? "Clean Combo"}</span>
        </div>
      </section>

      <section className="panel p-5" aria-labelledby="amps">
        <h2 id="amps" className="display text-3xl text-bone">
          Amps
        </h2>
        <p className="mt-1 text-sm text-steel">Changes the sound of the app’s guitar: demos, the Jam Room and Riff Maker. Your real guitar sounds the same.</p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {AMPS.map((a) => {
            const open = level >= a.unlockLevel;
            const on = (profile.amp ?? "clean") === a.id;
            return (
              <li key={a.id} className={`rounded-2xl border p-4 ${on ? "border-volt bg-volt/15" : "border-white/10 bg-stage-900"} ${open ? "" : "opacity-55"}`}>
                <p className="display-wide text-lg text-bone">{a.name}</p>
                <p className="text-sm text-steel">{a.description}</p>
                <div className="mt-3 flex gap-2">
                  {open ? (
                    <>
                      <Button size="md" onClick={() => demo(a.id)}>
                        <Icon name="play" size={16} /> Try it
                      </Button>
                      <Button size="md" variant={on ? "go" : "primary"} onClick={() => profileStore.set({ amp: a.id })} aria-pressed={on} data-testid={`amp-${a.id}`}>
                        {on ? "Plugged in" : "Plug in"}
                      </Button>
                    </>
                  ) : (
                    <p className="text-sm font-semibold text-steel">Unlocks at level {a.unlockLevel}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel p-5" aria-labelledby="stages">
        <h2 id="stages" className="display text-3xl text-bone">
          Stages
        </h2>
        <p className="mt-1 text-sm text-steel">Sets the lights behind the whole app.</p>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {STAGES.map((st) => {
            const open = level >= st.unlockLevel;
            const on = (profile.stage ?? "bedroom") === st.id;
            return (
              <li key={st.id}>
                <button
                  type="button"
                  disabled={!open}
                  aria-pressed={on}
                  onClick={() => profileStore.set({ stage: st.id })}
                  className={`focus-ring flex h-28 w-full flex-col justify-end rounded-2xl border p-3 text-left disabled:cursor-not-allowed ${on ? "border-volt" : "border-white/10"} ${open ? "" : "opacity-50"}`}
                  style={{ background: `radial-gradient(circle at 30% 20%, ${st.lights[0]}, transparent 60%), radial-gradient(circle at 80% 80%, ${st.lights[1]}, transparent 60%), ${st.floor}` }}
                >
                  <span className="font-semibold text-bone">{st.name}</span>
                  <span className="text-xs text-steel">{open ? (on ? "On stage" : "Choose") : `Level ${st.unlockLevel}`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
