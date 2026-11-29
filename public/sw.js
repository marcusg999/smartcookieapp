/* Smart Cookie service worker (Group 4g): offline viewing for the installed app.
 *
 * - Pages: network first, always. A copy of a few pages is kept so a parent
 *   who's offline still sees the menu and their orders; anything else shows
 *   the offline page. Admin, school portal, auth, checkout and API requests
 *   are never cached.
 * - Static files (hashed build files, logo, icons) are cached forever: their
 *   names change with each build.
 * - Privacy: saved pages are deleted on sign-out (the page posts
 *   "clear-pages") and expire after 7 days.
 */
const VERSION = "v1";
const STATIC = `sc-static-${VERSION}`;
const PAGES = `sc-pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const PAGE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SAVED_PAGES = ["/", "/menu", "/plans", "/faq", "/order", "/orders", "/account"];
const NEVER = [/^\/admin/, /^\/school/, /^\/api\//, /^\/auth\//, /^\/checkout/, /^\/sign-/, /^\/welcome/, /^\/r\//];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE_URL, "/brand/logo-192.webp", "/icons/icon-192.png"]).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "clear-pages") event.waitUntil(caches.delete(PAGES));
});

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/") || url.pathname.startsWith("/icons/");

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (NEVER.some((re) => re.test(url.pathname))) return;

  if (isStatic(url)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode !== "navigate") return; // RSC/data requests go straight to the network.
  const savable = SAVED_PAGES.includes(url.pathname);
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (savable && res.ok && res.type === "basic") {
          const copy = res.clone();
          const headers = new Headers(copy.headers);
          headers.set("x-sc-saved-at", String(Date.now()));
          copy
            .blob()
            .then((body) =>
              caches.open(PAGES).then((c) => c.put(url.pathname, new Response(body, { status: copy.status, headers }))),
            );
        }
        return res;
      })
      .catch(async () => {
        if (savable) {
          const hit = await caches.open(PAGES).then((c) => c.match(url.pathname));
          const savedAt = Number(hit?.headers.get("x-sc-saved-at") ?? 0);
          if (hit && Date.now() - savedAt < PAGE_MAX_AGE_MS) return hit;
        }
        return (await caches.match(OFFLINE_URL)) || new Response("Offline", { status: 503 });
      }),
  );
});
