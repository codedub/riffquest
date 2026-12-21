"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { RIFFS } from "@/content/riffs";
import type { RunResult } from "@/lib/game/scoring";
import { levelInfo, titleForLevel, ACHIEVEMENTS } from "@/lib/game/progression";
import { VENUES, concertXp, crowdRating, setlist, type Venue } from "@/lib/game/stage";
import { recordConcert, recordRun, useHydrated, useProgress } from "@/lib/store/local";
import { Player } from "../player/Player";
import { Button, Icon, Stars } from "../ui";

/**
 * Virtual concert: three songs back to back at a venue, in Play Along. Each
 * song counts as a normal run; the whole show earns a crowd rating and XP.
 */
export function Concert() {
  const hydrated = useHydrated();
  const progress = useProgress();
  const [venue, setVenue] = useState<Venue | null>(null);
  const [song, setSong] = useState(0);
  const [results, setResults] = useState<RunResult[]>([]);
  const [outcome, setOutcome] = useState<ReturnType<typeof recordConcert> | null>(null);
  // Frozen when the show starts, so finishing a song can't reshuffle the setlist
  const [list, setList] = useState<typeof RIFFS>([]);
  if (!hydrated) return null;
  const level = levelInfo(progress.xp).level;

  if (venue && song < list.length) {
    const riff = list[song];
    return (
      <Player
        key={`${venue.id}-${song}`}
        riff={riff}
        external={{
          mode: "playalong",
          banner: `${venue.name}: song ${song + 1} of ${list.length}. The crowd is waiting!`,
          onResult: (r) => {
            recordRun(riff.id, { stars: r.stars, accuracy: r.accuracy, score: r.score, bpm: r.bpm, xp: r.xp, notes: r.hits, mode: "playalong", challengeTempo: false });
            const all = [...results, r];
            setResults(all);
            if (all.length === list.length) {
              const avg = all.reduce((s, x) => s + x.accuracy, 0) / all.length;
              const rating = crowdRating(avg);
              setOutcome(recordConcert(venue.id, all.reduce((s, x) => s + x.score, 0), concertXp(rating.stars, all.length)));
            }
            setSong(song + 1);
          },
        }}
      />
    );
  }

  if (venue && outcome) {
    const avg = results.reduce((s, x) => s + x.accuracy, 0) / results.length;
    const rating = crowdRating(avg);
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pb-12 pt-8">
        <motion.section initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="panel p-6 text-center sm:p-10" data-testid="concert-result">
          <p className="text-sm font-semibold text-neon">{venue.name}</p>
          <p className="display mt-2 text-5xl text-bone">{rating.text}</p>
          <div className="mt-4 flex justify-center">
            <Stars count={rating.stars} size={48} />
          </div>
          <ol className="mx-auto mt-6 max-w-sm space-y-2 text-left">
            {results.map((r, i) => (
              <li key={i} className="flex items-center justify-between rounded-xl bg-stage-900 px-4 py-2">
                <span className="text-bone">{list[i]?.title}</span>
                <Stars count={r.stars} size={16} />
              </li>
            ))}
          </ol>
          <p className="display-wide mt-5 text-3xl text-blaze">+{outcome.xpGained} XP</p>
          {outcome.levelAfter > outcome.levelBefore && <p className="mt-2 font-semibold text-volt-light">Level {outcome.levelAfter}! {titleForLevel(outcome.levelAfter)}</p>}
          {outcome.newAchievements.map((k) => (
            <p key={k} className="mt-1 font-semibold text-bone">
              Achievement unlocked: {ACHIEVEMENTS.find((a) => a.key === k)?.name}
            </p>
          ))}
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              variant="go"
              size="lg"
              onClick={() => {
                setVenue(null);
                setSong(0);
                setResults([]);
                setOutcome(null);
              }}
            >
              Back to venues
            </Button>
          </div>
        </motion.section>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-12 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to home">
          <Icon name="back" />
        </Link>
        <h1 className="display text-4xl text-bone">Concerts</h1>
      </header>
      <p className="text-steel">Play a three-song show in Play Along. New venues open as you level up. Each song counts towards your stars too.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {VENUES.map((v) => {
          const open = level >= v.unlockLevel;
          const best = progress.concerts?.[v.id];
          const songs = open ? setlist(v, RIFFS, progress.best) : [];
          return (
            <li key={v.id} className={`panel flex flex-col p-5 ${open ? "" : "opacity-60"}`}>
              <p className="display-wide text-2xl text-bone">{v.name}</p>
              <p className="mt-1 text-sm text-steel">{v.description}</p>
              <p className="mt-2 text-xs font-semibold text-steel">Crowd: {v.crowd.toLocaleString("en-GB")}</p>
              {open ? (
                <>
                  <p className="mt-3 text-sm text-bone/90">Setlist: {songs.map((s) => s.title).join(", ")}</p>
                  {best && <p className="mt-1 text-sm font-semibold text-blaze-light">Played {best.plays}× · best {best.score.toLocaleString("en-GB")}</p>}
                  <Button variant="primary" className="mt-4 self-start" onClick={() => {
                      setList(songs);
                      setVenue(v);
                    }}
                    data-testid={`venue-${v.id}`}>
                    <Icon name="play" size={18} /> Play the show
                  </Button>
                </>
              ) : (
                <p className="mt-4 rounded-xl bg-stage-950/60 px-3 py-2 text-sm text-steel">Opens at level {v.unlockLevel}</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
