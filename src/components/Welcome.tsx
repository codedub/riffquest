"use client";
/**
 * First launch on a device: pick an existing player saved on the server
 * ("Who's playing?") or set up a new one.
 */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AVATARS, FINISHES, levelInfo } from "@/lib/game/progression";
import { profileStore, settingsStore, useHydrated, useProfile, useSettings } from "@/lib/store/local";
import { adoptPlayer, fetchPlayers, syncNow, type PlayerSummary } from "@/lib/sync/client";
import { Avatar, GuitarArt } from "./Art";
import { LogoMark } from "./Logo";
import { Button } from "./ui";

const CAN_ALREADY = [
  { id: "sna", label: "Seven Nation Army on one string" },
  { id: "chord-c", label: "The C chord" },
  { id: "chord-f", label: "The F chord" },
  { id: "new", label: "Nothing yet, I’m brand new" },
];
const GENRES = ["Rock", "Metal", "Pop", "Game music", "TV and film", "Acoustic"];
const GOALS = [5, 10, 15, 20, 30];

export function Welcome() {
  const hydrated = useHydrated();
  const profile = useProfile();
  const router = useRouter();
  const [players, setPlayers] = useState<PlayerSummary[] | null | undefined>(undefined);
  const [stage, setStage] = useState<"pick" | "onboard" | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    if (profile.onboarded) {
      router.replace("/");
      return;
    }
    fetchPlayers().then((list) => {
      setPlayers(list);
      setStage(list && list.length > 0 ? "pick" : "onboard");
    });
  }, [hydrated, profile.onboarded, router]);

  if (!stage) return null;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 pb-10 pt-6">
      <AnimatePresence mode="wait">
        {stage === "pick" && players ? (
          <PlayerPicker key="pick" players={players} onNew={() => setStage("onboard")} />
        ) : (
          <Onboarding key="onboard" />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function PlayerPicker({ players, onNew }: { players: PlayerSummary[]; onNew: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const pick = async (id: string) => {
    setBusy(id);
    const ok = await adoptPlayer(id);
    if (ok) router.replace("/");
    else {
      setBusy("");
      setError("Couldn’t load that player. Check the internet connection and try again.");
    }
  };
  return (
    <motion.section className="flex flex-1 flex-col justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="player-picker">
      <div className="mb-8 flex justify-center">
        <LogoMark size={64} />
      </div>
      <h1 className="display text-center text-6xl text-bone">Who’s playing?</h1>
      <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {players.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => pick(p.id)}
              disabled={Boolean(busy)}
              className="focus-ring flex w-full flex-col items-center gap-3 rounded-2xl border border-white/10 bg-amp-800/80 p-5 hover:border-volt"
            >
              <Avatar id={p.avatar} size={80} />
              <span className="display-wide text-2xl text-bone">{p.name}</span>
              <span className="text-sm text-steel">{busy === p.id ? "Loading…" : `Level ${levelInfo(p.xp).level}`}</span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onNew}
            disabled={Boolean(busy)}
            className="focus-ring flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/20 p-5 text-steel hover:border-neon hover:text-bone"
          >
            <span className="grid h-20 w-20 place-items-center rounded-full bg-stage-900 text-4xl">+</span>
            <span className="display-wide text-2xl">New player</span>
          </button>
        </li>
      </ul>
      {error && <p className="mt-6 text-center text-blaze-light" role="alert">{error}</p>}
    </motion.section>
  );
}

/* ------------------------------------------------------------------ */

function Onboarding() {
  const router = useRouter();
  const profile = useProfile();
  const settings = useSettings();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.nickname);
  const STEPS = 7;

  const next = () => setStep((s) => Math.min(STEPS - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));
  const finish = (to: string) => {
    profileStore.set({ onboarded: true, nickname: name.trim() || "Rockstar", createdAt: profile.createdAt || new Date().toISOString() });
    syncNow();
    router.push(to);
  };
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <motion.section className="flex flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} data-testid="onboarding">
      <div className="flex items-center gap-3">
        <LogoMark size={32} />
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-amp-700" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS} aria-label="Setup progress">
          <motion.div className="h-full rounded-full bg-neon" animate={{ width: `${((step + 1) / STEPS) * 100}%` }} />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }} transition={{ duration: 0.2 }} className="mt-10 flex-1">
          {step === 0 && (
            <Q title="What should we call you?" hint="This is your rockstar name. You can change it later.">
              <input
                className="focus-ring h-16 w-full rounded-2xl border border-white/10 bg-stage-950 px-5 text-2xl font-semibold text-bone placeholder:text-steel-dim"
                value={name}
                maxLength={20}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                aria-label="Your name"
                autoFocus
              />
            </Q>
          )}
          {step === 1 && (
            <Q title="Pick your badge" hint="More badges unlock as you level up.">
              <div className="grid grid-cols-4 gap-3">
                {AVATARS.map((a) => {
                  const locked = a.unlockLevel > 1;
                  const sel = profile.avatar === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      disabled={locked}
                      onClick={() => profileStore.set({ avatar: a.id })}
                      aria-pressed={sel}
                      className={`focus-ring flex flex-col items-center gap-2 rounded-2xl border p-3 ${sel ? "border-volt bg-volt/15" : "border-white/10 bg-stage-900"} disabled:opacity-60`}
                    >
                      <Avatar id={a.id} size={64} locked={locked} />
                      <span className="text-sm font-semibold text-bone">{locked ? `Level ${a.unlockLevel}` : a.name}</span>
                    </button>
                  );
                })}
              </div>
            </Q>
          )}
          {step === 2 && (
            <Q title="Choose your guitar" hint="Pick the type you play and a finish. Rarer finishes unlock later.">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className="flex justify-center rounded-2xl bg-stage-900 p-4">
                  <GuitarArt type={profile.guitarType} finish={profile.finish} width={110} />
                </div>
                <div className="flex-1 space-y-4">
                  <div className="flex gap-2">
                    {(["acoustic", "electric"] as const).map((t) => (
                      <Button key={t} variant={profile.guitarType === t ? "primary" : "secondary"} onClick={() => profileStore.set({ guitarType: t })}>
                        {t === "acoustic" ? "Acoustic" : "Electric"}
                      </Button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {FINISHES.map((f) => {
                      const locked = f.unlockLevel > 1;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={locked}
                          onClick={() => profileStore.set({ finish: f.id })}
                          aria-pressed={profile.finish === f.id}
                          className={`focus-ring flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm ${profile.finish === f.id ? "border-volt bg-volt/15" : "border-white/10 bg-stage-900"} disabled:opacity-50`}
                        >
                          <span className="h-5 w-5 shrink-0 rounded-full" style={{ background: `linear-gradient(135deg, ${f.body[0]}, ${f.body[1]})` }} />
                          <span className="font-semibold text-bone">{f.name}</span>
                          {locked && <span className="ml-auto text-xs text-steel">Lv {f.unlockLevel}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Q>
          )}
          {step === 3 && (
            <Q title="Which hand strums the strings?" hint="Most people strum with their right hand. If you strum with your left, we’ll flip the fretboard.">
              <div className="grid grid-cols-2 gap-3">
                {(["right", "left"] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => settingsStore.set({ handedness: h })}
                    aria-pressed={settings.handedness === h}
                    className={`focus-ring h-24 rounded-2xl border text-xl font-bold ${settings.handedness === h ? "border-volt bg-volt/15 text-bone" : "border-white/10 bg-stage-900 text-steel"}`}
                  >
                    {h === "right" ? "Right hand" : "Left hand"}
                  </button>
                ))}
              </div>
            </Q>
          )}
          {step === 4 && (
            <Q title="What can you play already?" hint="Pick everything you know. We’ll skip the bits you’ve got.">
              <Chips options={CAN_ALREADY.map((c) => ({ id: c.id, label: c.label }))} value={profile.canAlready} onToggle={(id) => profileStore.set({ canAlready: id === "new" ? ["new"] : toggle(profile.canAlready.filter((x) => x !== "new"), id) })} />
            </Q>
          )}
          {step === 5 && (
            <Q title="How long do you want to play each day?" hint="Little and often is the secret. You can change this any time.">
              <div className="grid grid-cols-5 gap-2">
                {GOALS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => profileStore.set({ dailyGoalMin: g })}
                    aria-pressed={profile.dailyGoalMin === g}
                    className={`focus-ring flex h-24 flex-col items-center justify-center rounded-2xl border ${profile.dailyGoalMin === g ? "border-neon bg-neon/15" : "border-white/10 bg-stage-900"}`}
                  >
                    <span className="display text-4xl text-bone">{g}</span>
                    <span className="text-xs text-steel">minutes</span>
                  </button>
                ))}
              </div>
            </Q>
          )}
          {step === 6 && (
            <Q title="What music do you like?" hint="We’ll put riffs you’ll enjoy at the top.">
              <Chips options={GENRES.map((g) => ({ id: g, label: g }))} value={profile.genres} onToggle={(g) => profileStore.set({ genres: toggle(profile.genres, g) })} />
              <div className="mt-8 rounded-2xl border border-white/10 bg-amp-800/80 p-5">
                <p className="display-wide text-xl text-bone">Last thing: the sound check</p>
                <p className="mt-1 text-steel">It takes two minutes and helps RiffQuest hear your guitar properly. Grab your guitar first.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button variant="go" size="lg" onClick={() => finish("/setup")} data-testid="finish-setup">
                    Do the sound check
                  </Button>
                  <Button variant="secondary" size="lg" onClick={() => finish("/")}>
                    Skip for now
                  </Button>
                </div>
              </div>
            </Q>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mt-8 flex items-center justify-between">
        <Button variant="ghost" onClick={back} disabled={step === 0}>
          Back
        </Button>
        {step < STEPS - 1 && (
          <Button variant="primary" size="lg" onClick={next} disabled={step === 0 && !name.trim()} data-testid="next">
            Next
          </Button>
        )}
      </div>
    </motion.section>
  );
}

function Q({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div>
      <h1 className="display text-5xl text-bone sm:text-6xl">{title}</h1>
      <p className="mb-8 mt-3 text-lg text-steel">{hint}</p>
      {children}
    </div>
  );
}

function Chips({ options, value, onToggle }: { options: { id: string; label: string }[]; value: string[]; onToggle: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(o.id)}
            className={`focus-ring rounded-full border px-5 py-3 text-lg font-semibold transition-colors ${on ? "border-neon bg-neon/15 text-bone" : "border-white/10 bg-stage-900 text-steel hover:text-bone"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
