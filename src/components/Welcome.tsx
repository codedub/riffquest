"use client";
/**
 * First launch: the Christmas gift reveal (if Dad switched it on) followed by
 * onboarding. Everything is saved on this device.
 */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getAudioEngine } from "@/lib/audio/engine";
import { AVATARS, FINISHES } from "@/lib/game/progression";
import { dadStore, profileStore, settingsStore, useDad, useHydrated, useProfile, useSettings } from "@/lib/store/local";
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
  const dad = useDad();
  const profile = useProfile();
  const [stage, setStage] = useState<"gift" | "onboard" | null>(null);

  useEffect(() => {
    if (!hydrated || stage) return;
    const preview = new URLSearchParams(window.location.search).get("preview") === "1";
    setStage(dad.welcomePending || preview ? "gift" : "onboard");
  }, [hydrated, dad.welcomePending, stage]);

  if (!stage) return null;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 pb-10 pt-6">
      <AnimatePresence mode="wait">
        {stage === "gift" ? (
          <GiftReveal
            key="gift"
            title={dad.welcomeTitle || "Happy Christmas!"}
            name={dad.childName || profile.nickname}
            message={dad.welcomeMessage}
            onDone={() => {
              const preview = new URLSearchParams(window.location.search).get("preview") === "1";
              if (preview) {
                window.location.href = "/dad";
                return;
              }
              dadStore.set({ welcomePending: false });
              setStage("onboard");
            }}
          />
        ) : (
          <Onboarding key="onboard" defaultName={dad.childName} />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function GiftReveal({ title, name, message, onDone }: { title: string; name: string; message: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const openGift = async () => {
    setOpen(true);
    try {
      const e = getAudioEngine();
      await e.ensureContext();
      e.playSfx("complete");
    } catch {
      /* sound is a bonus */
    }
  };
  return (
    <motion.section className="flex flex-1 flex-col items-center justify-center text-center" exit={{ opacity: 0, y: -20 }} data-testid="gift">
      {!open ? (
        <>
          <motion.button
            type="button"
            onClick={openGift}
            className="focus-ring rounded-3xl p-4"
            aria-label="Open your present"
            animate={{ y: [0, -10, 0], rotate: [0, -2, 2, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <GiftBox />
          </motion.button>
          <p className="display mt-6 text-5xl text-bone">{name ? `${name}, this is for you` : "This is for you"}</p>
          <p className="mt-3 text-lg text-steel">Tap the present to open it.</p>
        </>
      ) : (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 180, damping: 18 }} className="w-full">
          <Sparks />
          <div className="mx-auto mb-6 flex justify-center">
            <LogoMark size={72} />
          </div>
          <h1 className="display text-6xl text-bone sm:text-7xl">{title}</h1>
          {message && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="mx-auto mt-6 max-w-xl rounded-2xl border border-white/10 bg-amp-800/90 p-6 text-left shadow-glow"
            >
              <p className="whitespace-pre-line text-lg leading-relaxed text-bone" data-testid="gift-message">
                {message}
              </p>
            </motion.div>
          )}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-8">
            <Button variant="go" size="xl" onClick={onDone}>
              Let’s rock
            </Button>
          </motion.div>
        </motion.div>
      )}
    </motion.section>
  );
}

function GiftBox() {
  return (
    <svg width="200" height="200" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <linearGradient id="gb" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#B88BFF" />
          <stop offset="1" stopColor="#6B2FE0" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="186" rx="70" ry="8" fill="#000" opacity="0.35" />
      <rect x="36" y="86" width="128" height="96" rx="10" fill="url(#gb)" />
      <rect x="26" y="66" width="148" height="30" rx="8" fill="#C3A0FF" />
      <rect x="90" y="66" width="20" height="116" fill="#3DFF9A" />
      <path d="M100 66c-14-24-44-30-44-12 0 14 30 12 44 12zM100 66c14-24 44-30 44-12 0 14-30 12-44 12z" fill="none" stroke="#3DFF9A" strokeWidth="9" strokeLinejoin="round" />
    </svg>
  );
}

function Sparks() {
  const colours = ["#9D5CFF", "#3DFF9A", "#FF8A2A", "#4FC8FF", "#FF5CC8"];
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute block h-2.5 w-2.5 rounded-sm"
          style={{ left: `${(i * 37) % 100}%`, top: "-4%", background: colours[i % colours.length] }}
          initial={{ y: 0, rotate: 0, opacity: 1 }}
          animate={{ y: "110vh", rotate: 360 + i * 20, opacity: [1, 1, 0] }}
          transition={{ duration: 2.4 + (i % 5) * 0.4, delay: (i % 9) * 0.12, ease: "easeIn" }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Onboarding({ defaultName }: { defaultName: string }) {
  const router = useRouter();
  const profile = useProfile();
  const settings = useSettings();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.nickname || defaultName);
  const STEPS = 7;

  const next = () => setStep((s) => Math.min(STEPS - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));
  const finish = (to: string) => {
    profileStore.set({ onboarded: true, nickname: name.trim() || "Rockstar", createdAt: profile.createdAt || new Date().toISOString() });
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
