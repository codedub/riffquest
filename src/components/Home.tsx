"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { RIFFS } from "@/content/riffs";
import { getAudioEngine } from "@/lib/audio/engine";
import { useMicState, useNoteEvents } from "@/lib/audio/hooks";
import { stringsUsed, estimatedSeconds } from "@/lib/lesson/timeline";
import { TUNINGS, positionsForMidi, type StringNumber } from "@/lib/music/guitar";
import { noteName } from "@/lib/music/notes";
import { STRING_NAMES } from "@/lib/music/describe";
import { ACHIEVEMENTS, currentStreak, dailyChallenge, dayKey, levelInfo, DAILY_BONUS_XP, type Challenge } from "@/lib/game/progression";
import { orderForPlayer, recommendNext } from "@/lib/game/recommend";
import { WEEKLY_XP, dailyPlan, weekKey, weeklyChallenge, weeklyProgress } from "@/lib/game/plan";
import { useDad, useHydrated, useProfile, useProgress, useSettings } from "@/lib/store/local";
import { Fretboard, type FretMarker } from "./Fretboard";
import { Logo } from "./Logo";
import { Avatar, GuitarArt } from "./Art";
import { Button, DifficultyPips, Icon, LinkButton, Stars } from "./ui";
import { WORLDS } from "@/content/lessons";
import { nextLesson } from "@/lib/lesson/lessons";
import { useSyncStatus } from "@/lib/sync/client";
import { SyncBadge } from "./SyncBadge";
import { CoachCard } from "./CoachCard";
import { findAnyRiff, riffHref, useCustomRiffs } from "@/lib/store/customRiffs";

type Filter = "all" | "mine" | "dad" | "game" | "one" | "classic" | "original";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All riffs" },
  { id: "mine", label: "My riffs" },
  { id: "dad", label: "From Dad" },
  { id: "game", label: "Game music" },
  { id: "one", label: "One string" },
  { id: "classic", label: "Classics" },
  { id: "original", label: "Originals" },
];

export function Home() {
  const hydrated = useHydrated();
  const router = useRouter();
  const progress = useProgress();
  const settings = useSettings();
  const profile = useProfile();
  const dad = useDad();
  const mic = useMicState();
  const sync = useSyncStatus();
  const [markers, setMarkers] = useState<FretMarker[]>([]);
  const [heard, setHeard] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const needsWelcome = hydrated && !profile.onboarded;
  useEffect(() => {
    if (needsWelcome) router.replace("/welcome");
  }, [needsWelcome, router]);

  const light = useCallback((midi: number, kind: FretMarker["kind"]) => {
    setHeard(noteName(midi));
    setMarkers(positionsForMidi(TUNINGS.standard, midi, 15).map((p) => ({ ...p, kind, label: noteName(midi, false), key: `${kind}-${p.string}-${p.fret}-${Date.now()}` })));
  }, []);
  useNoteEvents((ev) => light(ev.midi, "correct"));
  const onTap = useCallback(
    async (s: StringNumber, f: number) => {
      const e = getAudioEngine();
      await e.ensureContext();
      const midi = TUNINGS.standard.strings[s - 1] + f;
      e.playNote(midi, { durationMs: 1400 });
      light(midi, "detected");
    },
    [light],
  );

  const today = dayKey();
  const lvl = levelInfo(progress.xp);
  const streak = currentStreak(progress.practice, today);
  const todayMin = Math.floor((progress.practice[today] ?? 0) / 60);
  const totalMin = Math.floor(Object.values(progress.practice).reduce((a, b) => a + b, 0) / 60);
  const next = recommendNext(RIFFS, progress.best, profile);
  const lessonNext = nextLesson(WORLDS, progress.lessons ?? {});
  const daily = dailyChallenge(RIFFS, Object.keys(progress.best), today);
  const dailyDone = Boolean(progress.dailyDone[today]);
  const plan = dailyPlan({
    worlds: WORLDS,
    riffs: RIFFS,
    lessons: progress.lessons ?? {},
    best: progress.best,
    runs: progress.runs,
    arcade: progress.arcade ?? {},
    practiceToday: progress.practice[today] ?? 0,
    goalMinutes: profile.dailyGoalMin,
    today,
  });
  const week = weekKey(today);
  const weekly = weeklyChallenge(week);
  const weeklyNow = Math.min(weekly.goal, weeklyProgress(weekly, progress, week));
  const weeklyDone = Boolean(progress.weekly?.[week]?.done);
  const recent = Object.entries(progress.achievements)
    .sort((a, b) => b[1].localeCompare(a[1]))
    .slice(0, 3)
    .map(([k]) => ACHIEVEMENTS.find((a) => a.key === k))
    .filter(Boolean);

  const customs = useCustomRiffs();
  const riffs = useMemo(() => {
    const fromDad = customs.filter((c) => c.published).map((c) => c.riff);
    const ordered = [...fromDad, ...orderForPlayer(RIFFS, profile)];
    return ordered.filter((r) => {
      if (filter === "dad") return r.id.startsWith("custom-") && !r.tags.includes("my riff");
      if (filter === "mine") return r.tags.includes("my riff");
      if (filter === "game") return r.tags.includes("game music");
      if (filter === "classic") return r.tags.includes("classic");
      if (filter === "original") return r.licence === "original";
      if (filter === "one") return stringsUsed(r).length === 1;
      return true;
    });
  }, [filter, profile, customs]);

  if (!hydrated || needsWelcome) return null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-12 pt-4 sm:px-8">
      <header className="flex items-center justify-between gap-3">
        <Logo />
        <nav className="flex items-center gap-1" aria-label="Main">
          <SyncBadge status={sync.status} compact />
          <LinkButton href="/learn" variant="ghost">
            <Icon name="play" /> <span className="hidden md:inline">World map</span>
          </LinkButton>
          <LinkButton href="/chords" variant="ghost">
            <Icon name="check" /> <span className="hidden sm:inline">Chords</span>
          </LinkButton>
          <LinkButton href="/arcade" variant="ghost">
            <Icon name="ear" /> <span className="hidden md:inline">Arcade</span>
          </LinkButton>
          <LinkButton href="/collection" variant="ghost">
            <Icon name="check" /> <span className="hidden lg:inline">Collection</span>
          </LinkButton>
          <LinkButton href="/tuner" variant="ghost">
            <Icon name="tuner" /> <span className="hidden lg:inline">Tuner</span>
          </LinkButton>
          <LinkButton href="/setup" variant="ghost">
            <Icon name="settings" /> <span className="hidden lg:inline">Sound check</span>
          </LinkButton>
          <Link href="/dad" className="focus-ring ml-1 rounded-lg px-2 py-1 text-xs font-semibold text-steel-dim hover:text-steel">
            Dad
          </Link>
        </nav>
      </header>

      {/* Player hero */}
      <section className="mt-8 grid items-center gap-6 lg:grid-cols-[1fr_auto]">
        <div className="flex items-center gap-5">
          <Link href="/collection" aria-label="Your collection">
            <Avatar id={profile.avatar} size={84} />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="display truncate text-5xl text-bone sm:text-6xl" data-testid="greeting">
              Hey {profile.nickname || "rockstar"}
            </h1>
            <p className="mt-1 font-semibold text-volt-light">
              Level {lvl.level} · {lvl.title}
            </p>
            <div className="mt-3 max-w-md">
              <div className="h-3 overflow-hidden rounded-full bg-amp-700" role="progressbar" aria-label="XP to next level" aria-valuenow={Math.round(lvl.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                <motion.div className="h-full rounded-full bg-gradient-to-r from-volt to-neon" initial={{ width: 0 }} animate={{ width: `${lvl.progress * 100}%` }} transition={{ duration: 0.8 }} />
              </div>
              <p className="mt-1 text-sm text-steel">
                {lvl.xpIntoLevel} / {lvl.xpForNext} XP to level {lvl.level + 1}
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2 lg:items-end">
          {lessonNext ? (
            <>
              <LinkButton href={`/learn/${lessonNext.lesson.id}`} variant="go" size="xl" className="w-full lg:min-w-[340px]">
                <Icon name="play" size={28} /> Start playing
              </LinkButton>
              <p className="text-steel lg:text-right" data-testid="next-up">
                Next lesson: <span className="font-semibold text-bone">{lessonNext.lesson.title}</span>
                <span className="mx-2 text-steel-dim">or</span>
                <Link href={`/play/${next.id}`} className="font-semibold text-volt-light hover:underline">
                  jam {next.title}
                </Link>
              </p>
            </>
          ) : (
            <>
              <LinkButton href={`/play/${next.id}`} variant="go" size="xl" className="w-full lg:min-w-[340px]">
                <Icon name="play" size={28} /> Start playing
              </LinkButton>
              <p className="text-steel lg:text-right" data-testid="next-up">
                Next up: <span className="font-semibold text-bone">{next.title}</span>
              </p>
            </>
          )}
        </div>
      </section>

      {/* Stats strip */}
      <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Your practice">
        <Stat label={streak > 0 ? "Day streak" : "Streak"} value={streak > 0 ? String(streak) : "–"} sub={streak > 0 ? (progress.practice[today] ?? 0) >= 60 ? "Played today" : "Play today to keep it going" : "Play today to start one"} tone="blaze" />
        <GoalRing minutes={todayMin} goal={profile.dailyGoalMin} />
        <Stat label="Total practice" value={totalMin >= 60 ? `${Math.floor(totalMin / 60)}h ${totalMin % 60}m` : `${totalMin} min`} sub={`${progress.notesPlayed.toLocaleString("en-GB")} notes played`} />
        <Stat label="Best streak" value={String(Math.max(progress.bestStreak, streak))} sub="days in a row" />
      </section>

      {/* Challenges and note */}
      <section className="mt-6 grid gap-3 md:grid-cols-2" aria-label="Challenges">
        <ChallengeCard heading="Daily challenge" challenge={daily} done={dailyDone} reward={`+${DAILY_BONUS_XP} XP`} testId="daily" />
        {dad.challenge ? (
          <ChallengeCard heading="Dad’s challenge" challenge={dad.challenge} done={Boolean(dad.challenge.completedAt)} reward={dad.challenge.reward ? `Reward: ${dad.challenge.reward}` : "+50 XP"} accent testId="dad-challenge" />
        ) : dad.note ? null : (
          <div className="panel flex items-center gap-4 p-5">
            <GuitarArt type={profile.guitarType} finish={profile.finish} width={46} />
            <div>
              <p className="font-semibold text-bone">Your {profile.guitarType} guitar</p>
              <p className="text-sm text-steel">New finishes unlock at higher levels.</p>
              <Link href="/collection" className="text-sm font-semibold text-volt-light hover:underline">
                See your collection
              </Link>
            </div>
          </div>
        )}
        {dad.note && (
          <div className="panel border-blaze/30 p-5 md:col-span-2" data-testid="dad-note">
            <p className="text-sm font-semibold text-blaze-light">Note from Dad</p>
            <p className="mt-1 whitespace-pre-line text-lg text-bone">{dad.note}</p>
          </div>
        )}
      </section>

      {/* Today's plan and weekly challenge */}
      <section className="mt-6 grid items-start gap-3 lg:grid-cols-[1.6fr_1fr]" aria-label="Today’s plan">
        <div className="panel p-5" data-testid="daily-plan">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="display text-3xl text-bone">Today’s plan</h2>
            <p className="text-sm text-steel">about {plan.reduce((a, x) => a + x.minutes, 0)} min</p>
          </div>
          <ol className="mt-3 space-y-2">
            {plan.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className={`focus-ring flex items-center gap-3 rounded-2xl border px-4 py-3 hover:border-volt ${item.done ? "border-neon/40 bg-neon/10" : "border-white/10 bg-stage-900"}`}>
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${item.done ? "bg-neon text-stage-950" : "bg-amp-700 text-steel"}`}>{item.done ? <Icon name="check" size={18} /> : <Icon name="play" size={14} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-bone">{item.title}</span>
                    <span className="block truncate text-sm text-steel">{item.detail}</span>
                  </span>
                  <span className="text-sm text-steel-dim">{item.minutes} min</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
        <div className="panel flex flex-col p-5" data-testid="weekly">
          <p className="text-sm font-semibold text-neon">Weekly challenge</p>
          <p className="display-wide mt-1 text-xl text-bone">{weekly.title}</p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-amp-700" role="progressbar" aria-label="Weekly challenge progress" aria-valuenow={weeklyNow} aria-valuemin={0} aria-valuemax={weekly.goal}>
            <div className={`h-full rounded-full ${weeklyDone ? "bg-neon" : "bg-gradient-to-r from-volt to-blaze"}`} style={{ width: `${(weeklyNow / weekly.goal) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-steel">
            {weeklyDone ? `Done! +${WEEKLY_XP} XP earned.` : `${weeklyNow} of ${weekly.goal} ${weekly.unit}. Reward +${WEEKLY_XP} XP. A new one starts every Monday.`}
          </p>
        </div>
      </section>

      <CoachCard />

      <nav className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Play modes">
        {[
          { href: "/arcade", name: "Arcade", text: "Six games", testId: "arcade-card" },
          { href: "/jam", name: "Jam Room", text: "Backing band" },
          { href: "/concert", name: "Concerts", text: "Play a show" },
          { href: "/duel", name: "Dad vs Me", text: "Friendly duel" },
          { href: "/riff-maker", name: "Riff Maker", text: "Write a riff" },
          { href: "/studio", name: "Studio", text: "Amps and stage" },
        ].map((t) => (
          <Link key={t.href} href={t.href} data-testid={t.testId} className="panel focus-ring flex flex-col p-4 hover:bg-amp-700/80">
            <span className="display-wide text-lg text-bone">{t.name}</span>
            <span className="text-sm text-steel">{t.text}</span>
          </Link>
        ))}
      </nav>

      {recent.length > 0 && (
        <section className="mt-6 flex flex-wrap items-center gap-2" aria-label="Recent achievements">
          <span className="text-sm text-steel">Latest trophies:</span>
          {recent.map((a) => (
            <Link key={a!.key} href="/collection" className="rounded-full bg-blaze/10 px-3 py-1.5 text-sm font-semibold text-blaze-light hover:bg-blaze/20">
              {a!.name}
            </Link>
          ))}
        </section>
      )}

      {/* Riffs */}
      <section className="mt-10" aria-labelledby="riffs-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="riffs-heading" className="display text-4xl text-bone">
            Riffs
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter riffs">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`focus-ring rounded-full px-4 py-2 text-sm font-semibold ${filter === f.id ? "bg-volt text-white" : "bg-amp-700 text-steel hover:text-bone"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <ul className="mt-4 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-amp-800/70">
          {riffs.map((r) => {
            const best = progress.best[r.id];
            const strings = stringsUsed(r);
            return (
              <li key={r.id}>
                <Link href={riffHref(r.id)} className="focus-ring group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-white/[0.04] sm:px-6">
                  <div className="min-w-0 flex-1">
                    <p className="display-wide truncate text-xl text-bone group-hover:text-white">
                      {r.title}
                      {r.id.startsWith("custom-") && <span className="ml-2 align-middle rounded-md bg-blaze/15 px-2 py-0.5 font-sans text-xs font-bold text-blaze-light">{r.tags.includes("my riff") ? "My riff" : "From Dad"}</span>}
                      {r.tags.includes("game music") && <span className="ml-2 align-middle rounded-md bg-neon/15 px-2 py-0.5 font-sans text-xs font-bold text-neon">Game</span>}
                    </p>
                    <p className="truncate text-sm text-steel">
                      {r.artist} · {strings.length === 1 ? `${STRING_NAMES[strings[0]]} only` : `${strings.length} strings`} · about {Math.max(1, Math.round(estimatedSeconds(r) / 30) / 2)} min
                    </p>
                  </div>
                  <DifficultyPips level={r.difficulty} />
                  <span className="hidden w-[84px] justify-end sm:flex">{best ? <Stars count={best.stars} size={20} /> : <span className="text-sm text-steel-dim">New</span>}</span>
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-volt/15 text-volt-light transition-colors group-hover:bg-volt group-hover:text-white">
                    <Icon name="play" size={18} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Free play */}
      <section className="mt-10" aria-label="Try the fretboard">
        <h2 className="display text-3xl text-bone">Fret explorer</h2>
        <div className="panel mt-3 overflow-hidden px-2 pb-3 pt-4 sm:px-5">
          <Fretboard tuning={TUNINGS.standard} handedness={settings.handedness} markers={markers} showNoteNames onTap={onTap} ariaLabel="Interactive fretboard. Tap a fret to hear it." />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 px-2">
            <p className="text-sm text-steel" aria-live="polite">
              {heard ? (
                <>
                  <span className="font-semibold text-neon">{heard}</span> can be played in every lit-up spot.
                </>
              ) : mic === "live" ? (
                "Play any note on your guitar and watch where it lives on the neck."
              ) : (
                "Tap any fret to hear it, or switch on the mic and play your guitar."
              )}
            </p>
            {mic !== "live" && (
              <Button variant="secondary" onClick={() => getAudioEngine().startMic()} disabled={mic === "requesting"}>
                <Icon name="mic" /> Listen to my guitar
              </Button>
            )}
          </div>
        </div>
      </section>

      <footer className="mt-12 text-sm text-steel-dim">All riffs are original RiffQuest music or public-domain melodies. Progress is saved on this device and backed up to the RiffQuest server.</footer>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "blaze" }) {
  return (
    <div className="panel p-4">
      <p className="text-sm font-semibold text-steel">{label}</p>
      <p className={`display mt-1 text-4xl ${tone === "blaze" ? "text-blaze" : "text-bone"}`}>{value}</p>
      <p className="mt-1 text-xs text-steel">{sub}</p>
    </div>
  );
}

function GoalRing({ minutes, goal }: { minutes: number; goal: number }) {
  const pct = Math.min(1, minutes / goal);
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="panel flex items-center gap-3 p-4">
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="#232733" strokeWidth="7" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={pct >= 1 ? "#3DFF9A" : "#9D5CFF"} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <div>
        <p className="text-sm font-semibold text-steel">Today</p>
        <p className="display text-3xl text-bone">
          {minutes}/{goal}
        </p>
        <p className="text-xs text-steel">{pct >= 1 ? "Goal smashed!" : "minutes"}</p>
      </div>
    </div>
  );
}

function ChallengeCard({ heading, challenge, done, reward, accent, testId }: { heading: string; challenge: Challenge; done: boolean; reward: string; accent?: boolean; testId: string }) {
  const riff = findAnyRiff(challenge.riffId);
  if (!riff) return null;
  return (
    <Link
      href={riffHref(riff.id)}
      className={`panel focus-ring group flex items-center gap-4 p-5 transition-colors hover:bg-amp-700/80 ${accent ? "border-blaze/30" : ""}`}
      data-testid={testId}
    >
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${accent ? "text-blaze-light" : "text-neon"}`}>{heading}</p>
        <p className="display-wide mt-1 text-xl text-bone">
          {challenge.stars} stars on {riff.title}
        </p>
        <p className="text-sm text-steel">
          in {challenge.mode === "playalong" ? "Play Along" : "Wait for Me"} · {reward}
        </p>
      </div>
      {done ? (
        <span className="grid h-12 w-12 place-items-center rounded-full bg-neon text-stage-950" aria-label="Completed">
          <Icon name="check" size={24} />
        </span>
      ) : (
        <Stars count={0} max={challenge.stars} size={22} />
      )}
    </Link>
  );
}
