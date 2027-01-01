// Scope every entry to this project, even on a shared github.io origin.
const ROOT = new URL(self.registration.scope);
const PREFIX = 'causality-' + ROOT.pathname;
// One number for the whole page. index.html asks for its files with ?v=VERSION, and a new number replaces
// the cached page. tools/bump.mjs raises it here and in the pages together.
const VERSION = 186;
const SHELL = PREFIX + 'shell-' + VERSION;
const shellFiles = ['index.html', 'assets/inter.woff2', 'assets/inter-italic.woff2',
  ...['assets/app.js', 'assets/styles.css', 'data/site.js', 'data/cuts.json', 'data/outlines.json', 'data/simulation.json'].map(file => file + '?v=' + VERSION)];
const files = ['./', ...shellFiles];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(files.map(file => new Request(new URL(file, ROOT), {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX + 'shell-') && key !== SHELL) await caches.delete(key);
    }
    // The page has no walkthrough films any more. The copies an earlier version kept in this browser are dropped.
    await caches.delete(PREFIX + 'media');
    await self.clients.claim();
  })());
});

async function asset(request, path, event) {
  const cache = await caches.open(SHELL);
  const navigation = request.mode === 'navigate';
  const key = navigation ? ROOT.href : request.url;
  const hit = await cache.match(key);
  if (hit && !navigation) return hit;
  try {
    // A new gallery can reuse a case ID. Revalidate the page before loading its captions and cuts.
    const fresh = navigation ? await fetch(request, {cache:'no-cache'}) : await fetch(request);
    if (!fresh.ok) return hit || fresh;
    event.waitUntil(cache.put(key, fresh.clone()).catch(() => {}));
    return fresh;
  } catch (error) {
    if (hit) return hit;
    throw error;
  }
}
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(ROOT.href)) return;
  const path = new URL(req.url).pathname.slice(ROOT.pathname.length);
  if (path === '' || shellFiles.some(file => file.split('?')[0] === path)) {
    event.respondWith(asset(req, path, event).catch(() => fetch(req)));
  }
});
