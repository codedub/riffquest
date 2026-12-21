import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Liveness probe for Docker and the reverse proxy. Reveals nothing sensitive. */
export function GET() {
  return NextResponse.json(
    { status: "ok", app: "riffquest", version: process.env.APP_VERSION ?? "0.1.0", time: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
