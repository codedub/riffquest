"use client";
/**
 * Dad Mode: PIN-protected parent area on this device.
 * The PIN is stored as a SHA-256 hash. It keeps a 10-year-old out of the
 * settings; it is not account security. Phase 2 moves this behind a server login.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { RIFFS, getRiff } from "@/content/riffs";
import { lastNDays, levelInfo, currentStreak, dayKey } from "@/lib/game/progression";
import {
  DEFAULT_PROGRESS,
  dadStore,
  hashPin,
  profileStore,
  progressStore,
  useDad,
  useHydrated,
  useProfile,
  useProgress,
  settingsStore,
} from "@/lib/store/local";
import { Button, Icon, Toggle } from "./ui";

export function DadMode() {
  const hydrated = useHydrated();
  const dad = useDad();
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => setUnlocked(sessionStorage.getItem("rq.dad") === "1"), []);
  if (!hydrated) return null;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pb-14 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display flex-1 text-4xl text-bone">Dad Mode</h1>
        {unlocked && (
          <Button
            variant="ghost"
            onClick={() => {
              sessionStorage.removeItem("rq.dad");
              setUnlocked(false);
            }}
          >
            Lock
          </Button>
        )}
      </header>
      {unlocked ? <DadPanel /> : <PinGate hasPin={Boolean(dad.pinHash)} onUnlock={() => setUnlocked(true)} />}
    </div>
  );
}

function PinGate({ hasPin, onUnlock }: { hasPin: boolean; onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [error, setError] = useState("");
  const submit = async () => {
    if (!/^\d{4,8}$/.test(pin)) return setError("Use 4 to 8 digits.");
    if (!hasPin) {
      if (pin !== pin2) return setError("The two PINs do not match.");
      dadStore.set({ pinHash: await hashPin(pin) });
    } else if ((await hashPin(pin)) !== dadStore.get().pinHash) {
      setPin("");
      return setError("That PIN is not right.");
    }
    sessionStorage.setItem("rq.dad", "1");
    onUnlock();
  };
  const field = "focus-ring h-14 w-full rounded-xl border border-white/10 bg-stage-950 px-4 text-center text-2xl tracking-[0.5em] text-bone";
  return (
    <form
      className="panel mx-auto mt-6 w-full max-w-sm space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <p className="text-bone">{hasPin ? "Enter your Dad Mode PIN." : "Set a PIN so only you can open Dad Mode on this device."}</p>
      <input className={field} type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} aria-label="PIN" autoFocus />
      {!hasPin && <input className={field} type="password" inputMode="numeric" autoComplete="off" value={pin2} onChange={(e) => setPin2(e.target.value)} aria-label="Repeat PIN" placeholder="again" />}
      {error && <p className="text-sm text-blaze-light" role="alert">{error}</p>}
      <Button type="submit" variant="primary" size="lg" className="w-full">
        {hasPin ? "Unlock" : "Set PIN"}
      </Button>
      {hasPin && <p className="text-xs text-steel">Forgotten it? Clearing this site’s data in the browser resets the PIN and all progress on this device.</p>}
    </form>
  );
}

function Section({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="display-wide text-xl text-bone">{title}</h2>
      {hint && <p className="mt-1 text-sm text-steel">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const input = "focus-ring w-full rounded-xl border border-white/10 bg-stage-950 px-4 py-3 text-bone placeholder:text-steel-dim";
const select = "focus-ring h-11 rounded-xl border border-white/10 bg-stage-950 px-3 text-bone";

function DadPanel() {
  const dad = useDad();
  const profile = useProfile();
  const progress = useProgress();
  const [name, setName] = useState(dad.childName || profile.nickname);
  const [title, setTitle] = useState(dad.welcomeTitle);
  const [message, setMessage] = useState(dad.welcomeMessage || defaultMessage(dad.childName || profile.nickname));
  const [note, setNote] = useState(dad.note);
  const [saved, setSaved] = useState("");
  const [ch, setCh] = useState({ riffId: dad.challenge?.riffId ?? RIFFS[1].id, mode: dad.challenge?.mode ?? "wait", stars: dad.challenge?.stars ?? 3, reward: dad.challenge?.reward ?? "" });
  const [clearProgress, setClearProgress] = useState(true);

  const flash = (s: string) => {
    setSaved(s);
    setTimeout(() => setSaved(""), 2500);
  };
  const lvl = levelInfo(progress.xp);
  const week = lastNDays(progress.practice, 7);
  const maxSec = Math.max(60, ...week.map((d) => d.seconds));
  const totalMin = Math.round(Object.values(progress.practice).reduce((a, b) => a + b, 0) / 60);

  const saveWelcome = () => {
    dadStore.set({ childName: name.trim(), welcomeTitle: title.trim() || "Happy Christmas!", welcomeMessage: message });
    flash("Welcome message saved");
  };

  const armGift = () => {
    saveWelcome();
    dadStore.set({ welcomePending: true });
    profileStore.set({ onboarded: false, nickname: name.trim() });
    if (clearProgress) progressStore.set(DEFAULT_PROGRESS);
    sessionStorage.removeItem("rq.dad");
    sessionStorage.removeItem("rq.tuned");
    window.location.href = "/";
  };

  const exportData = () => {
    const data = { exportedAt: new Date().toISOString(), profile: profileStore.get(), progress: progressStore.get(), settings: settingsStore.get(), dad: { ...dadStore.get(), pinHash: undefined } };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `riffquest-progress-${dayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      {saved && (
        <p className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-neon px-5 py-2 font-semibold text-stage-950 shadow-glow-neon" role="status">
          {saved}
        </p>
      )}

      <Section title="Christmas welcome" hint="Shown full screen the first time the app is opened after you press “Wrap it up”.">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-steel">
            His name
            <input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} data-testid="child-name" />
          </label>
          <label className="text-sm font-semibold text-steel">
            Heading
            <input className={`${input} mt-1`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} />
          </label>
        </div>
        <label className="mt-3 block text-sm font-semibold text-steel">
          Your message
          <textarea className={`${input} mt-1 min-h-[160px]`} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1200} data-testid="welcome-message" />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" onClick={saveWelcome}>
            Save message
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              saveWelcome();
              window.location.href = "/welcome?preview=1";
            }}
          >
            Preview
          </Button>
        </div>
        <div className="mt-5 rounded-xl border border-blaze/30 bg-blaze/10 p-4">
          <p className="font-semibold text-bone">Wrap it up for Christmas morning</p>
          <p className="mt-1 text-sm text-steel">
            The next time RiffQuest opens on this device it shows the present, your message, then his setup. Do this last, after testing, on the iPad he will use.
          </p>
          <label className="mt-3 flex items-center gap-2 text-sm text-bone">
            <input type="checkbox" checked={clearProgress} onChange={(e) => setClearProgress(e.target.checked)} className="h-5 w-5 accent-[#9D5CFF]" />
            Also clear the XP and practice history from my testing
          </label>
          <Button variant="warn" className="mt-3" onClick={armGift} data-testid="wrap-gift">
            Wrap it up
          </Button>
        </div>
      </Section>

      <Section title="Dad’s challenge" hint="Appears on his home screen. Completing it earns 50 XP and shows your reward.">
        <div className="flex flex-wrap items-center gap-2">
          <select className={select} value={ch.riffId} onChange={(e) => setCh({ ...ch, riffId: e.target.value })} aria-label="Riff">
            {RIFFS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
          <select className={select} value={ch.mode} onChange={(e) => setCh({ ...ch, mode: e.target.value as "wait" | "playalong" })} aria-label="Mode">
            <option value="wait">Wait for Me</option>
            <option value="playalong">Play Along</option>
          </select>
          <select className={select} value={ch.stars} onChange={(e) => setCh({ ...ch, stars: Number(e.target.value) as 1 | 2 | 3 })} aria-label="Stars">
            <option value={1}>1 star</option>
            <option value={2}>2 stars</option>
            <option value={3}>3 stars</option>
          </select>
        </div>
        <input className={`${input} mt-3`} placeholder="Real-world reward (optional), e.g. Pizza Friday" value={ch.reward} onChange={(e) => setCh({ ...ch, reward: e.target.value })} maxLength={60} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={() => {
              dadStore.set({ challenge: { ...ch, stars: ch.stars as 1 | 2 | 3, setAt: new Date().toISOString() } });
              flash("Challenge set");
            }}
          >
            Set challenge
          </Button>
          {dad.challenge && (
            <Button variant="ghost" onClick={() => dadStore.set({ challenge: null })}>
              Remove
            </Button>
          )}
          {dad.challenge && (
            <span className="text-sm text-steel">
              Current: {dad.challenge.stars} stars on {getRiff(dad.challenge.riffId)?.title}{" "}
              {dad.challenge.completedAt ? <strong className="text-neon">completed {new Date(dad.challenge.completedAt).toLocaleDateString("en-GB")}</strong> : "(not done yet)"}
            </span>
          )}
        </div>
      </Section>

      <Section title="Note on his home screen">
        <textarea className={`${input} min-h-[90px]`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Great work on Robot Stomp! Try Coin Collector next." />
        <div className="mt-3 flex gap-2">
          <Button
            variant="primary"
            onClick={() => {
              dadStore.set({ note: note.trim(), noteAt: new Date().toISOString() });
              flash("Note saved");
            }}
          >
            Save note
          </Button>
          {dad.note && (
            <Button
              variant="ghost"
              onClick={() => {
                setNote("");
                dadStore.set({ note: "" });
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </Section>

      <Section title="Progress">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Level", `${lvl.level} (${progress.xp} XP)`],
            ["Streak", `${currentStreak(progress.practice)} days (best ${progress.bestStreak})`],
            ["Practice", `${totalMin} min total`],
            ["Notes played", progress.notesPlayed.toLocaleString("en-GB")],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-stage-900 p-3">
              <dt className="text-xs font-semibold text-steel">{k}</dt>
              <dd className="mt-1 font-bold text-bone">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-sm font-semibold text-steel">Last 7 days (minutes)</p>
        <div className="mt-2 flex h-28 items-end gap-2">
          {week.map((d) => (
            <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-xs text-bone">{Math.round(d.seconds / 60)}</span>
              <div className="w-full rounded-t-md bg-volt" style={{ height: `${Math.max(3, (d.seconds / maxSec) * 72)}px`, opacity: d.seconds > 0 ? 1 : 0.25 }} />
              <span className="text-xs text-steel">{new Date(d.day + "T12:00").toLocaleDateString("en-GB", { weekday: "short" })}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-steel">
              <tr>
                <th className="py-2 pr-3 font-semibold">Riff</th>
                <th className="py-2 pr-3 font-semibold">Plays</th>
                <th className="py-2 pr-3 font-semibold">Best stars</th>
                <th className="py-2 pr-3 font-semibold">Best accuracy</th>
                <th className="py-2 font-semibold">Best tempo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-bone">
              {RIFFS.map((r) => {
                const b = progress.best[r.id];
                return (
                  <tr key={r.id}>
                    <td className="py-2 pr-3">{r.title}</td>
                    <td className="py-2 pr-3">{b?.plays ?? 0}</td>
                    <td className="py-2 pr-3">{b ? "★".repeat(b.stars) || "–" : "–"}</td>
                    <td className="py-2 pr-3">{b ? `${Math.round(b.accuracy * 100)}%` : "–"}</td>
                    <td className="py-2">{b?.bestBpm ? `${b.bestBpm} BPM` : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {progress.runs.length > 0 && (
          <>
            <p className="mt-6 text-sm font-semibold text-steel">Recent runs</p>
            <ul className="mt-2 space-y-1 text-sm text-bone">
              {progress.runs.slice(0, 8).map((r) => (
                <li key={r.at} className="flex flex-wrap gap-x-3 text-steel">
                  <span className="text-bone">{getRiff(r.riffId)?.title}</span>
                  <span>{r.mode === "playalong" ? "Play Along" : "Wait for Me"}</span>
                  <span>{r.bpm} BPM</span>
                  <span>{Math.round(r.accuracy * 100)}%</span>
                  <span>{"★".repeat(r.stars)}</span>
                  <span>{new Date(r.at).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Section title="Settings and data">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-semibold text-steel" htmlFor="goal">
            Daily goal
          </label>
          <select id="goal" className={select} value={profile.dailyGoalMin} onChange={(e) => profileStore.set({ dailyGoalMin: Number(e.target.value) })}>
            {[5, 10, 15, 20, 30].map((g) => (
              <option key={g} value={g}>
                {g} minutes
              </option>
            ))}
          </select>
        </div>
        <div className="mt-2 divide-y divide-white/[0.06]">
          <Toggle id="onboarded" label="Show setup again" description="Runs the setup screens on the next visit to the home page." checked={!profile.onboarded} onChange={(v) => profileStore.set({ onboarded: !v })} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={exportData}>Export progress (JSON)</Button>
          <Button
            variant="ghost"
            onClick={() => {
              dadStore.set({ pinHash: "" });
              sessionStorage.removeItem("rq.dad");
              window.location.reload();
            }}
          >
            Change PIN
          </Button>
        </div>
      </Section>
    </>
  );
}

function defaultMessage(name: string): string {
  const n = name || "mate";
  return `Happy Christmas ${n}!\n\nThis guitar is all yours, and so is RiffQuest. Play a little bit every day, take on my challenges, and before long we'll be jamming together.\n\nPick it up, have fun and make some noise.\n\nLove, Dad`;
}
