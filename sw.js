// Scope every entry to this project, even on a shared github.io origin.
const ROOT = new URL(self.registration.scope);
const PREFIX = 'causality-' + ROOT.pathname;
// One number for the whole page. index.html asks for its files with ?v=VERSION, and a new number replaces
// the cached page. tools/bump.mjs raises it here and in the pages together.
const VERSION = 167;
const SHELL = PREFIX + 'shell-' + VERSION;
const MEDIA = PREFIX + 'media';
const LIMIT = 384 * 1024 * 1024;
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
    // The walkthroughs moved into media/films/. Copies kept under their old addresses are never asked for again.
    const media = await caches.open(MEDIA);
    for (const key of await media.keys()) {
      if (!new URL(key.url).pathname.includes('/media/films/')) await media.delete(key);
    }
    await self.clients.claim();
  })());
});

let writes = Promise.resolve();
async function saveVideo(url, response) {
  const blob = await response.blob();
  if (!blob.size || blob.size > LIMIT || (response.headers.has('content-length') &&
      blob.size !== Number(response.headers.get('content-length')))) return;
  // Serialize metadata updates and evict the oldest entries before writing.
  writes = writes.catch(() => {}).then(async () => {
    const cache = await caches.open(MEDIA);
    const keys = await cache.keys();
    const remove = [], keep = [];
    let bytes = blob.size;
    for (const key of keys.reverse()) {
      const old = await cache.match(key);
      const size = Number(old?.headers.get('content-length'));
      if (!size || new URL(key.url).pathname === new URL(url).pathname || bytes + size > LIMIT) {
        remove.push(key);
      } else {
        bytes += size;
        keep.push(key.url);
      }
    }
    for (const key of remove) await cache.delete(key);
    await cache.put(url, new Response(blob, {headers:{'Content-Type':'video/mp4',
      'Content-Length':String(blob.size), 'Accept-Ranges':'bytes'}}));
    for (const c of await self.clients.matchAll()) {
      if (c.url.startsWith(ROOT.href)) c.postMessage({saved:[url, ...keep]});
    }
  });
  await writes;
}

function byteRange(blob, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || !(match[1] || match[2])) return new Response(blob);
  const start = match[1] ? +match[1] : Math.max(0, blob.size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(+match[2], blob.size - 1) : blob.size - 1;
  if (start > end) return new Response(null, {status:416, headers:{'Content-Range':'bytes */'+blob.size}});
  return new Response(blob.slice(start, end+1, 'video/mp4'), {status:206, headers:{
    'Content-Type':'video/mp4', 'Accept-Ranges':'bytes', 'Content-Length':String(end-start+1),
    'Content-Range':`bytes ${start}-${end}/${blob.size}`}});
}

const downloads = new Map();
async function video(request, event) {
  const range = request.headers.get("range");
  const cache = await caches.open(MEDIA);
  const inFlight = downloads.get(request.url);
  if (inFlight) await Promise.race([inFlight, new Promise(resolve => setTimeout(resolve, 250))]);
  const cached = await cache.match(request.url);
  if (cached) return range ? byteRange(await cached.blob(), range) : cached;
  if (range && range !== 'bytes=0-') {
    // Native media seeks can start before a background copy finishes.
    const partial = await fetch(request);
    if (partial.status === 200) return byteRange(await partial.blob(), range);
    return new Response(partial.body, {status:partial.status, headers:partial.headers});
  }
  // The first viewer receives the stream immediately. Store only complete files.
  const response = await fetch(request.url);
  if (response.status !== 200 || !response.headers.get('content-type')?.includes('video/mp4')) return response;
  const write = saveVideo(request.url, response.clone()).catch(() => {}).finally(() => downloads.delete(request.url));
  downloads.set(request.url,write);
  event.waitUntil(write);
  const length = Number(response.headers.get('content-length'));
  if (!range || !length) return response;
  const headers = new Headers(response.headers);
  headers.set('Content-Range', `bytes 0-${length-1}/${length}`);
  headers.set('Accept-Ranges', 'bytes');
  return new Response(response.body, {status:206, headers});
}

async function asset(request, path, event) {
  const cache = await caches.open(SHELL);
  const navigation = request.mode === 'navigate';
  const key = navigation ? ROOT.href : request.url;
  const hit = await cache.match(key);
  if (hit && !navigation) return hit;
  try {
    const fresh = await fetch(request);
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
  if (/^media\/films\/[A-Z]\d+(-fast)?\.mp4$/.test(path)) {
    event.respondWith(video(req,event).catch(() => fetch(req)));
  } else if (path === '' || shellFiles.some(file => file.split('?')[0] === path) ||
             /^media\/films\/[A-Z]\d+(-thumb)?\.jpg$/.test(path)) {
    event.respondWith(asset(req, path, event).catch(() => fetch(req)));
  }
});
