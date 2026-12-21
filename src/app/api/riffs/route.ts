import type { NextRequest } from "next/server";
import { z } from "zod";
import { databaseConfigured, getDb } from "@/server/db";
import { listRiffs, saveRiff } from "@/server/riffs";
import { badWrite, json, rateLimited, readJson } from "@/server/guard";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const limited = rateLimited(req);
  if (limited) return limited;
  if (!databaseConfigured()) return json({ riffs: [] });
  return json({ riffs: await listRiffs(await getDb()) });
}

const Body = z.object({ riff: z.unknown(), published: z.boolean().default(false) });

export async function POST(req: NextRequest) {
  const blocked = rateLimited(req) ?? badWrite(req);
  if (blocked) return blocked;
  if (!databaseConfigured()) return json({ error: "Server storage is not configured" }, 503);
  try {
    const body = Body.parse(await readJson(req, 200_000));
    return json(await saveRiff(await getDb(), body.riff, body.published), 201);
  } catch (e) {
    return json({ error: "Invalid riff", detail: (e as Error).message.slice(0, 500) }, 400);
  }
}
