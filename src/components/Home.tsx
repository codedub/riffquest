"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { RIFFS } from "@/content/riffs";
import { ACHIEVEMENTS, currentStreak, dailyChallenge, dayKey, levelInfo, DAILY_BONUS_XP, type Challenge } from "@/lib/game/progression";
import { orderForPlayer, recommendNext } from "@/lib/game/recommend";
import { WEEKLY_XP, dailyPlan, weekKey, weeklyChallenge, weeklyProgress } from "@/lib/game/plan";
import { useDad, useHydrated, useProfile, useProgress } from "@/lib/store/local";
import { Avatar } from "./Art";
import { Icon, LinkButton, Stars, type IconName } from "./ui";
import { RiffRow } from "./RiffLibrary";
import { WORLDS } from "@/content/lessons";
import { nextLesson } from "@/lib/lesson/lessons";
import { CoachCard } from "./CoachCard";
import { findAnyRiff, riffHref, useCustomRiffs } from "@/lib/store/customRiffs";

export function Home() {
  const hydrated = useHydrated();
  const router = useRouter();
  const progress = useProgress();
  const profile = useProfile();
  const dad = useDad();
  const needsWelcome = hydrated && !profile.onboarded;
  useEffect(() => {
    if (needsWelcome) router.replace("/welcome");
  }, [needsWelcome, router]);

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
  const picks = useMemo(() => {
    const newest = customs.filter((c) => c.published).slice(0, 1).map((c) => c.riff);
    const ordered = orderForPlayer(RIFFS, profile);
    const unplayed = ordered.filter((r) => !progress.best[r.id]);
    const improve = ordered.filter((r) => progress.best[r.id] && progress.best[r.id].stars < 3);
    const out: typeof RIFFS = [];
    for (const r of [...newest, next, ...improve.slice(0, 1), ...unplayed, ...ordered]) if (r && !out.some((x) => x.id === r.id)) out.push(r);
    return out.slice(0, 4);
  }, [customs, profile, progress.best, next]);

  if (!hydrated || needsWelcome) return null;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-12 sm:px-8">
      {/* Player hero */}
      <section className="mt-6 grid items-center gap-6 lg:grid-cols-[1fr_auto]">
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

      {/* Today's plan and weekly challenge */}
      <section className="mt-8 grid items-start gap-3 md:grid-cols-[1.5fr_1fr]" aria-label="Today’s plan">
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
        <div className="flex flex-col gap-3">

        <ChallengeCard heading="Daily challenge" challenge={daily} done={dailyDone} reward={`+${DAILY_BONUS_XP} XP`} testId="daily" />
        {dad.challenge ? (
          <ChallengeCard heading="Dad’s challenge" challenge={dad.challenge} done={Boolean(dad.challenge.completedAt)} reward={dad.challenge.reward ? `Reward: ${dad.challenge.reward}` : "+50 XP"} accent testId="dad-challenge" />
        ) : null}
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
        </div>
      </section>

      {dad.note && (
        <section className="mt-3" aria-label="Note from Dad">
          <div className="panel border-blaze/30 p-5" data-testid="dad-note">
            <p className="text-sm font-semibold text-blaze-light">Note from Dad</p>
            <p className="mt-1 whitespace-pre-line text-lg text-bone">{dad.note}</p>
          </div>
        </section>
      )}

      {/* Stats strip */}
      <section className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Your practice">
        <Stat label={streak > 0 ? "Day streak" : "Streak"} value={streak > 0 ? String(streak) : "–"} sub={streak > 0 ? (progress.practice[today] ?? 0) >= 60 ? "Played today" : "Play today to keep it going" : "Play today to start one"} tone="blaze" />
        <GoalRing minutes={todayMin} goal={profile.dailyGoalMin} />
        <Stat label="Total practice" value={totalMin >= 60 ? `${Math.floor(totalMin / 60)}h ${totalMin % 60}m` : `${totalMin} min`} sub={`${progress.notesPlayed.toLocaleString("en-GB")} notes played`} />
        <Stat label="Best streak" value={String(Math.max(progress.bestStreak, streak))} sub="days in a row" />
      </section>

      <CoachCard />

      <nav className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Play modes">
        {(
          [
            { href: "/arcade", name: "Arcade", text: "Six games", icon: "game", testId: "arcade-card" },
            { href: "/jam", name: "Jam Room", text: "Backing band", icon: "band" },
            { href: "/concert", name: "Concerts", text: "Play a show", icon: "stage" },
            { href: "/duel", name: "Dad vs Me", text: "Friendly duel", icon: "duel" },
            { href: "/riff-maker", name: "Riff Maker", text: "Write a riff", icon: "pencil" },
            { href: "/studio", name: "Studio", text: "Amps and stage", icon: "amp" },
          ] as { href: string; name: string; text: string; icon: IconName; testId?: string }[]
        ).map((t) => (
          <Link key={t.href} href={t.href} data-testid={t.testId} className="panel focus-ring flex flex-col gap-2 p-4 hover:bg-amp-700/80">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-volt/15 text-volt-light">
              <Icon name={t.icon} size={22} />
            </span>
            <span>
              <span className="display-wide block text-lg leading-tight text-bone">{t.name}</span>
              <span className="block text-sm text-steel">{t.text}</span>
            </span>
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

      {/* A few riffs to play next */}
      <section className="mt-10" aria-labelledby="riffs-heading">
        <div className="flex items-end justify-between gap-3">
          <h2 id="riffs-heading" className="display text-4xl text-bone">
            Riffs for you
          </h2>
          <Link href="/riffs" className="focus-ring rounded-lg px-2 py-2 font-semibold text-volt-light hover:underline">
            See all {RIFFS.length} riffs
          </Link>
        </div>
        <ul className="mt-4 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-amp-800/70">
          {picks.map((r) => (
            <li key={r.id}>
              <RiffRow riff={r} />
            </li>
          ))}
        </ul>
      </section>
    </main>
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
