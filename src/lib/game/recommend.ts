import type { Riff } from "../lesson/schema";
import type { Profile, RiffBest } from "../store/local";

/**
 * Next riff to suggest: the first one in learning order without 2 stars yet.
 * Skips the open-string warm-up for players who can already play a one-string
 * riff, and lifts game music riffs for players who chose that genre.
 */
export function orderForPlayer(riffs: Riff[], profile: Pick<Profile, "genres" | "canAlready">): Riff[] {
  const likesGames = profile.genres.includes("Game music");
  return riffs
    .map((r, i) => ({ r, key: i - (likesGames && r.tags.includes("game music") ? 1.5 : 0) }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.r);
}

export function recommendNext(riffs: Riff[], best: Record<string, RiffBest>, profile: Pick<Profile, "genres" | "canAlready">): Riff {
  const ordered = orderForPlayer(riffs, profile);
  const skipWarmup = profile.canAlready.includes("sna") && !best["string-roll-call"];
  const candidates = ordered.filter((r) => !(skipWarmup && r.id === "string-roll-call"));
  return candidates.find((r) => (best[r.id]?.stars ?? 0) < 2) ?? candidates.find((r) => (best[r.id]?.stars ?? 0) < 3) ?? candidates[0];
}
