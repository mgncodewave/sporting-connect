// Sporting Connect service worker — offline reading of members and calendar (last visited pages).
// Only same-origin GET navigations of those pages are cached; the cache is cleared on the login page (sign-out).
const PAGES = 'sc-pages-v1';
const OFFLINE_PATTERNS = [
  /^\/app\/[0-9a-f-]{36}\/members(\/[0-9a-f-]{36})?$/,
  /^\/app\/[0-9a-f-]{36}\/calendar(\/[0-9a-f-]{36})?$/,
  /^\/app\/[0-9a-f-]{36}$/,
];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !OFFLINE_PATTERNS.some((p) => p.test(url.pathname))) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(PAGES).then((c) => c.put(url.pathname, copy));
        }
        return res;
      })
      .catch(() => caches.match(url.pathname).then((hit) => hit ?? Response.error())),
  );
});
