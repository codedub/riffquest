/*
 * RiffQuest offline support. Pages and app files are cached as they are used,
 * so lessons, riffs, the tuner and games keep working without a connection.
 * The API (saving, Dad's riffs, coach) is never cached: it always goes to the
 * network, and the app's own sync queues changes until it is back online.
 * Microphone audio never passes through here.
 */
const VERSION = "rq-v1-1.1.0";
const SHELL = ["/", "/learn", "/tuner", "/arcade", "/chords", "/jam", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // network only
  if (url.pathname.startsWith("/signin")) return; // never cached

  // Built files never change under the same name: cache first
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/") || /\.(woff2?|png|svg|ico|wav)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  // Pages and data: network first, cached copy when offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        // Sent to the sign-in page: pass the redirect on and cache nothing
        if (res.redirected) return Response.redirect(res.url, 302);
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("/"))),
  );
});
