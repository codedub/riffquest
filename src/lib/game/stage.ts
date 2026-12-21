/**
 * Dad vs Me scoring and virtual concerts (venues, setlists, crowd rating).
 */
import type { Riff } from "../lesson/schema";
import type { RunResult } from "./scoring";

/** Duel score: mostly accuracy, plus timing. Same rules for both players. */
export function duelScore(r: Pick<RunResult, "accuracy" | "timing">): number {
  return Math.round(r.accuracy * 700 + (r.timing ?? 0) * 300);
}

export function duelWinner(a: number, b: number): "player" | "dad" | "draw" {
  if (Math.abs(a - b) <= 10) return "draw";
  return a > b ? "player" : "dad";
}

export interface Venue {
  id: string;
  name: string;
  description: string;
  unlockLevel: number;
  /** Highest riff difficulty in the setlist. */
  maxDifficulty: number;
  crowd: number;
}

export const VENUES: Venue[] = [
  { id: "bedroom", name: "Bedroom Gig", description: "Your family on the bed. The toughest critics.", unlockLevel: 1, maxDifficulty: 1, crowd: 4 },
  { id: "garage", name: "Garage Party", description: "Friends from the street and one confused dog.", unlockLevel: 3, maxDifficulty: 2, crowd: 20 },
  { id: "school-hall", name: "School Hall", description: "The whole school is watching. Including the teachers.", unlockLevel: 6, maxDifficulty: 2, crowd: 300 },
  { id: "rock-club", name: "Rock Club", description: "A sweaty little club with a big sound system.", unlockLevel: 9, maxDifficulty: 3, crowd: 500 },
  { id: "festival", name: "Summer Festival", description: "A field full of fans and a sunset behind the stage.", unlockLevel: 12, maxDifficulty: 4, crowd: 20000 },
  { id: "stadium", name: "Stadium Show", description: "The biggest stage of all. Lights, fireworks, legend status.", unlockLevel: 15, maxDifficulty: 5, crowd: 70000 },
];

/**
 * Three songs: the player's strongest riffs the venue allows (things they can
 * already play make a good show), topped up with the easiest unplayed ones.
 */
export function setlist(venue: Venue, riffs: Riff[], best: Record<string, { stars: number }>): Riff[] {
  const allowed = riffs.filter((r) => r.difficulty <= venue.maxDifficulty);
  const played = allowed.filter((r) => (best[r.id]?.stars ?? 0) >= 1).sort((a, b) => (best[b.id]?.stars ?? 0) - (best[a.id]?.stars ?? 0) || b.difficulty - a.difficulty);
  const fresh = allowed.filter((r) => !best[r.id]).sort((a, b) => a.difficulty - b.difficulty);
  const list = [...played.slice(0, 3), ...fresh].slice(0, 3);
  // finish on the hardest song for a big ending
  return list.sort((a, b) => a.difficulty - b.difficulty);
}

export function crowdRating(avgAccuracy: number): { stars: 0 | 1 | 2 | 3; text: string } {
  if (avgAccuracy >= 0.9) return { stars: 3, text: "The crowd goes wild! Encore! Encore!" };
  if (avgAccuracy >= 0.75) return { stars: 2, text: "Huge cheers. They're singing along." };
  if (avgAccuracy >= 0.5) return { stars: 1, text: "Good gig. The crowd is nodding along." };
  return { stars: 0, text: "Every legend has a tricky first gig. Practise the setlist and go again." };
}

export function concertXp(stars: number, songs: number): number {
  return 20 + stars * 15 + songs * 5;
}
