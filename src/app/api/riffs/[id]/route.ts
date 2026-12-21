import type { NextRequest } from "next/server";
import { databaseConfigured, getDb } from "@/server/db";
import { deleteRiff } from "@/server/riffs";
import { badWrite, json, rateLimited } from "@/server/guard";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const blocked = rateLimited(req) ?? badWrite(req);
  if (blocked) return blocked;
  if (!databaseConfigured()) return json({ error: "Server storage is not configured" }, 503);
  const { id } = await ctx.params;
  if (!/^custom-[a-z0-9-]{1,60}$/.test(id)) return json({ error: "Not found" }, 404);
  return (await deleteRiff(await getDb(), id)) ? json({ ok: true }) : json({ error: "Not found" }, 404);
}
