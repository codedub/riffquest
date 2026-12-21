import type { NextRequest } from "next/server";
import { CoachStatsSchema, coachConfigured, coachTip } from "@/server/coach";
import { badWrite, json, rateLimited, readJson } from "@/server/guard";

export const dynamic = "force-dynamic";

/** Whether the optional coach can be offered at all (Dad still has to switch it on). */
export async function GET(req: NextRequest) {
  const limited = rateLimited(req);
  if (limited) return limited;
  return json({ available: coachConfigured() });
}

export async function POST(req: NextRequest) {
  const blocked = rateLimited(req) ?? badWrite(req);
  if (blocked) return blocked;
  let stats;
  try {
    stats = CoachStatsSchema.parse(await readJson(req, 4_000));
  } catch {
    return json({ error: "Invalid stats" }, 400);
  }
  const r = await coachTip(stats);
  return r.ok ? json({ tip: r.tip }) : json({ error: r.error }, r.status);
}
