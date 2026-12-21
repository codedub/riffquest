"use client";
/**
 * Dad Mode: PIN-protected parent area on this device.
 * The PIN is stored as a SHA-256 hash with the player's saved state. It keeps a
 * 10-year-old out of the settings; access to the site itself is protected by
 * the family password at the proxy.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { RIFFS, getRiff } from "@/content/riffs";
import { lastNDays, levelInfo, currentStreak, dayKey } from "@/lib/game/progression";
import { insights } from "@/lib/game/plan";
import {
  dadStore,
  hashPin,
  resetProgress,
  profileStore,
  progressStore,
  useDad,
  useHydrated,
  useProfile,
  useProgress,
  settingsStore,
} from "@/lib/store/local";
import { Button, Icon, Toggle, buttonClass } from "./ui";
import { SyncBadge } from "./SyncBadge";
import { signOutPlayer, syncNow, useSyncStatus } from "@/lib/sync/client";
import { findAnyRiff, useCustomRiffs } from "@/lib/store/customRiffs";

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

export function PinGate({ hasPin, onUnlock }: { hasPin: boolean; onUnlock: () => void }) {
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

/** Only shown when the family sign-in is switched on for this server. */
function SignOutButton() {
  const [required, setRequired] = useState(false);
  useEffect(() => {
    fetch("/api/session", { headers: { "x-riffquest": "1" } })
      .then((r) => r.json())
      .then((b) => setRequired(Boolean(b.required)))
      .catch(() => undefined);
  }, []);
  if (!required) return null;
  return (
    <Button
      onClick={async () => {
        await fetch("/api/session", { method: "DELETE", headers: { "x-riffquest": "1" } });
        window.location.replace("/signin");
      }}
      data-testid="sign-out"
    >
      Sign this device out
    </Button>
  );
}

function Insights() {
  const progress = useProgress();
  const dad = useDad();
  const [coachAvailable, setCoachAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/coach", { headers: { "x-riffquest": "1" } })
      .then((r) => r.json())
      .then((b) => setCoachAvailable(Boolean(b.available)))
      .catch(() => setCoachAvailable(false));
  }, []);
  const ins = insights(progress.runs, RIFFS);
  const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
  const trend = ins.accuracyThisWeek !== null && ins.accuracyLastWeek !== null ? ins.accuracyThisWeek - ins.accuracyLastWeek : null;
  const d = progress.duels ?? { player: 0, dad: 0, draws: 0 };
  return (
    <Section title="Insights" hint="Worked out from his riff runs. Techniques need at least two runs before they show up.">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Accuracy this week", pct(ins.accuracyThisWeek)],
          ["Last week", pct(ins.accuracyLastWeek)],
          ["Trend", trend === null ? "–" : trend > 0.03 ? "Improving" : trend < -0.03 ? "Dipping" : "Steady"],
          ["Dad vs Me", `${d.player}–${d.dad}${d.draws ? ` (${d.draws} draws)` : ""}`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-stage-900 p-3">
            <dt className="text-xs font-semibold text-steel">{k}</dt>
            <dd className="mt-1 font-bold text-bone">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-stage-900 p-4">
          <p className="text-sm font-semibold text-blaze-light">Needs attention</p>
          {ins.needsWork.length ? (
            <ul className="mt-1 space-y-1 text-bone">
              {ins.needsWork.map((t) => (
                <li key={t.technique}>
                  {t.technique} <span className="text-steel">({pct(t.accuracy)} over {t.runs} runs)</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-steel">Nothing stands out yet.</p>
          )}
        </div>
        <div className="rounded-xl bg-stage-900 p-4">
          <p className="text-sm font-semibold text-neon">Going well</p>
          {ins.strongest.length ? (
            <ul className="mt-1 space-y-1 text-bone">
              {ins.strongest.map((t) => (
                <li key={t.technique}>
                  {t.technique} <span className="text-steel">({pct(t.accuracy)})</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-steel">Play a few more riffs to see strengths.</p>
          )}
          {ins.favourite && <p className="mt-2 text-sm text-steel">Most played: {getRiff(ins.favourite.riffId)?.title ?? "a custom riff"} ({ins.favourite.plays}×)</p>}
        </div>
      </div>
      <div className="mt-4 rounded-xl border border-white/10 p-4">
        <Toggle
          id="coach"
          label="AI coach tips on his home screen"
          description={
            coachAvailable === false
              ? "Not set up on this server. It needs COACH_ENABLED and an Anthropic API key in the server's .env (see DEPLOYMENT.md)."
              : "Sends only practice numbers (level, minutes, accuracy by technique) to the AI service. No name, no audio, no messages. One tip a day."
          }
          checked={dad.coachEnabled && coachAvailable !== false}
          onChange={(v) => dadStore.set({ coachEnabled: v })}
        />
      </div>
    </Section>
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
  const sync = useSyncStatus();
  const customs = useCustomRiffs();
  const [switchError, setSwitchError] = useState("");
  const [resetStage, setResetStage] = useState<"idle" | "confirm" | "done">("idle");
  const [note, setNote] = useState(dad.note);
  const [saved, setSaved] = useState("");
  const [ch, setCh] = useState({ riffId: dad.challenge?.riffId ?? RIFFS[1].id, mode: dad.challenge?.mode ?? "wait", stars: dad.challenge?.stars ?? 3, reward: dad.challenge?.reward ?? "" });

  const flash = (s: string) => {
    setSaved(s);
    setTimeout(() => setSaved(""), 2500);
  };
  const lvl = levelInfo(progress.xp);
  const week = lastNDays(progress.practice, 7);
  const maxSec = Math.max(60, ...week.map((d) => d.seconds));
  const totalMin = Math.round(Object.values(progress.practice).reduce((a, b) => a + b, 0) / 60);

  const switchPlayer = async () => {
    setSwitchError("");
    const ok = await signOutPlayer();
    if (!ok) return setSwitchError("Couldn’t save to the server first, so nothing was changed. Check the connection and try again.");
    sessionStorage.removeItem("rq.dad");
    window.location.href = "/welcome";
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

      <Section title="Riff editor" hint="Build your own riffs and exercises by tapping the fretboard. Publish them to his riff list.">
        <a href="/dad/riffs" className={buttonClass("primary", "lg")} data-testid="open-editor">
          Open the riff editor
        </a>
      </Section>

      <Section title="Player and saving" hint="Progress is saved on this device and copied to the server, so it is safe and follows him to other devices.">
        <div className="flex flex-wrap items-center gap-4">
          <p className="text-bone">
            Playing as <strong>{profile.nickname || "–"}</strong>
          </p>
          <SyncBadge status={sync.status} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => syncNow().then(() => flash("Saved"))}>
            Save now
          </Button>
          <Button onClick={switchPlayer} data-testid="switch-player">
            Switch player
          </Button>
        </div>
        {switchError && <p className="mt-3 text-sm text-blaze-light" role="alert">{switchError}</p>}
        <p className="mt-3 text-sm text-steel">“Switch player” saves this player to the server, clears them from this device and shows the “Who’s playing?” screen. Use it to add his brother later.</p>
        <div className="mt-2 divide-y divide-white/[0.06]">
          <Toggle
            id="unlock-lessons"
            label="Unlock all lessons"
            description="Lets him open any lesson without finishing the one before. Setup already unlocks World 1 if he can play a one-string riff."
            checked={dad.lessonsUnlocked}
            onChange={(v) => dadStore.set({ lessonsUnlocked: v })}
          />
        </div>
      </Section>

      <Section title="Dad’s challenge" hint="Appears on his home screen. Completing it earns 50 XP and shows your reward.">
        <div className="flex flex-wrap items-center gap-2">
          <select className={select} value={ch.riffId} onChange={(e) => setCh({ ...ch, riffId: e.target.value })} aria-label="Riff">
            {[...RIFFS, ...customs.filter((c) => c.published).map((c) => c.riff)].map((r) => (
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
              Current: {dad.challenge.stars} stars on {findAnyRiff(dad.challenge.riffId)?.title}{" "}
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

      <Insights />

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
        <div className="mt-5 rounded-xl border border-blaze/30 bg-blaze/10 p-4">
          <p className="font-semibold text-bone">Fresh start</p>
          <p className="mt-1 text-sm text-steel">
            Clears {profile.nickname || "this player"}’s XP, level, streaks, trophies, lessons, riff and arcade scores, here and on the server and every other device. Keeps his name, settings, your riffs and
            your PIN. Export first if you want a copy.
          </p>
          {resetStage === "idle" && (
            <Button variant="warn" className="mt-3" onClick={() => setResetStage("confirm")} data-testid="reset-progress">
              Reset progress
            </Button>
          )}
          {resetStage === "confirm" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-bone">This can’t be undone.</span>
              <Button
                variant="warn"
                onClick={async () => {
                  resetProgress();
                  await syncNow();
                  setResetStage("done");
                }}
                data-testid="reset-confirm"
              >
                Yes, reset everything
              </Button>
              <Button variant="ghost" onClick={() => setResetStage("idle")}>
                Cancel
              </Button>
            </div>
          )}
          {resetStage === "done" && <p className="mt-3 font-semibold text-neon" role="status">Done. {profile.nickname || "He"} starts again at level 1.</p>}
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
          <SignOutButton />
        </div>
      </Section>
    </>
  );
}
