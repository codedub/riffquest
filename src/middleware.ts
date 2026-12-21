import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, familyPasscode, passcodeUsable, validSession } from "@/lib/session";

/**
 * Family sign-in gate. Does nothing unless FAMILY_PASSCODE is set on the
 * server. When it is, every page and API call needs the session cookie, apart
 * from the sign-in page, the sign-in API and the health check.
 */
const PUBLIC = ["/signin", "/api/session", "/api/health"];

export async function middleware(req: NextRequest) {
  const passcode = familyPasscode();
  if (passcode === null) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (passcodeUsable(passcode) && (await validSession(req.cookies.get(SESSION_COOKIE)?.value, passcode))) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sign in first" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  // Build the address from the request headers: behind the proxy the server
  // only knows itself as localhost, which would send the browser nowhere.
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  const to = new URL("/signin", `${proto}://${host}`);
  if (pathname !== "/") to.searchParams.set("next", pathname + search);
  const res = NextResponse.redirect(to, 307);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = {
  // App files, icons and the offline worker hold nothing private and must load on the sign-in page
  matcher: ["/((?!_next/static|_next/image|icons/|fonts/|favicon.ico|manifest.webmanifest|sw.js).*)"],
};
