import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { databaseConfigured, getDb } from "@/server/db";

export const dynamic = "force-dynamic";

/** Liveness probe for Docker and the proxy. Reports database reachability, nothing sensitive. */
export async function GET() {
  let database: "ok" | "disabled" | "error" = "disabled";
  if (databaseConfigured()) {
    try {
      await (await getDb()).execute(sql`select 1`);
      database = "ok";
    } catch {
      database = "error";
    }
  }
  return NextResponse.json(
    { status: database === "error" ? "degraded" : "ok", app: "riffquest", version: process.env.APP_VERSION ?? "0.4.0", database, time: new Date().toISOString() },
    { status: database === "error" ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
