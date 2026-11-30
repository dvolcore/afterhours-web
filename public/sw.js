/*
 * Afterhours service worker.
 *
 * What it does: keeps the hashed build files (/_expo/static/, /assets/, /icons/) so a second open is
 * fast and a flaky connection does not break the app, and shows a plain page when you open the app
 * with no connection at all.
 *
 * What it never does: it never stores a page (the HTML shell is always fetched fresh, so a new
 * release shows on the next open), never touches another origin (Supabase, fonts hosts), never
 * touches a request that carries an Authorization header, a query string, a hash, a Range header,
 * a video or audio, a non-GET method, or anything under /reset-password. Nothing private is stored.
 *
 * Kill switch: replace this file with scripts/sw-off.js on the next deploy (see docs/P1_WIRING.md).
 * Bump VERSION to flush every stored file on all devices.
 */
'use strict';

const VERSION = 'ah-sw-1';
const CACHE_PREFIX = 'ah-static-';
const CACHE_NAME = CACHE_PREFIX + VERSION;
const STATIC_PREFIXES = ['/_expo/static/', '/assets/', '/icons/'];
const BYPASS_PREFIXES = ['/reset-password', '/motion/', '/images/'];
const HASHED = /[-.][0-9a-f]{32}\.[a-z0-9]+$/i;
const MAX_ITEM_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_BYTES = 24 * 1024 * 1024;
const SIZE_HEADER = 'x-ah-size';

const OFFLINE_HTML =
  '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
  '<meta name="color-scheme" content="dark"><title>Afterhours</title>' +
  '<style>html,body{margin:0;height:100%;background:#100b10;color:#faeef0;font:17px/1.5 system-ui,-apple-system,sans-serif}' +
  'main{min-height:100%;display:flex;flex-direction:column;justify-content:center;padding:32px;box-sizing:border-box;max-width:480px;margin:0 auto}' +
  'h1{font:600 30px/1.2 Georgia,serif;margin:0 0 12px}p{margin:0 0 24px;color:#d9c6d0}' +
  'button{font:600 17px system-ui,sans-serif;min-height:48px;padding:0 28px;border:0;border-radius:24px;background:#cf536f;color:#faeef0}</style></head>' +
  '<body><main data-offline-page="true"><h1>You are offline</h1>' +
  '<p>Afterhours needs a connection to open. Your things are safe and nothing is lost. Try again when you are back online.</p>' +
  '<button onclick="location.reload()">Try again</button></main></body></html>';

/** Decide what to do with a request. Returns 'bypass', 'navigate', 'hashed' or 'static'. */
function classify(request, origin) {
  let url;
  try { url = new URL(request.url); } catch (e) { return 'bypass'; }
  if (url.origin !== origin) return 'bypass';
  if (request.method !== 'GET') return 'bypass';
  if (url.search || url.hash) return 'bypass';
  const headers = request.headers;
  if (headers && (headers.get('authorization') || headers.get('range'))) return 'bypass';
  if (request.destination === 'video' || request.destination === 'audio') return 'bypass';
  const path = url.pathname;
  if (BYPASS_PREFIXES.some(p => path.startsWith(p))) return 'bypass';
  if (request.mode === 'navigate') return 'navigate';
  if (!STATIC_PREFIXES.some(p => path.startsWith(p))) return 'bypass';
  if (/\.(mp4|webm|mov|m4a|mp3)$/i.test(path)) return 'bypass';
  return HASHED.test(path) ? 'hashed' : 'static';
}

/** A response is safe to keep only when it is a plain 200 of the kind its file name says. */
function storable(url, response) {
  if (!response || response.status !== 200 || response.type === 'opaque' || response.type === 'opaqueredirect') return false;
  const type = (response.headers.get('content-type') || '').toLowerCase();
  if (type.includes('text/html')) return false; // a missing file answered by the index fallback
  const path = new URL(url).pathname;
  if (/\.m?js$/i.test(path) && !/javascript|ecmascript/.test(type)) return false;
  if (/\.css$/i.test(path) && !type.includes('text/css')) return false;
  if (/\.(png|jpe?g|webp|gif|svg|ico)$/i.test(path) && !type.startsWith('image/')) return false;
  if (response.headers.get('set-cookie') || response.headers.get('content-range')) return false;
  return true;
}

async function trim(cache) {
  const keys = await cache.keys();
  const sizes = [];
  let total = 0;
  for (const key of keys) {
    const hit = await cache.match(key);
    const size = hit ? Number(hit.headers.get(SIZE_HEADER)) || 0 : 0;
    sizes.push(size);
    total += size;
  }
  for (let i = 0; i < keys.length - 1 && total > MAX_TOTAL_BYTES; i++) {
    await cache.delete(keys[i]);
    total -= sizes[i];
  }
}

async function remember(cache, request, response) {
  const url = request.url;
  if (!storable(url, response)) return;
  const blob = await response.clone().blob();
  if (blob.size > MAX_ITEM_BYTES) return;
  const headers = new Headers(response.headers);
  headers.set(SIZE_HEADER, String(blob.size));
  await cache.put(url, new Response(blob, { status: 200, statusText: response.statusText, headers }));
  await trim(cache);
}

async function offlineResponse() {
  return new Response(OFFLINE_HTML, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

async function handleNavigate(request) {
  try {
    // no-cache: always revalidate the shell so a new release shows on the next open. Never stored.
    return await fetch(request.url, { cache: 'no-cache', redirect: 'manual', credentials: 'same-origin' });
  } catch (e) {
    return offlineResponse();
  }
}

async function handleStatic(request, hashed) {
  const cache = await caches.open(CACHE_NAME);
  if (hashed) {
    const hit = await cache.match(request.url);
    if (hit) return hit;
  }
  try {
    const response = await fetch(request.url, { credentials: 'same-origin' });
    try { await remember(cache, request, response); } catch (e) { /* storage full: serve the network copy */ }
    return response;
  } catch (e) {
    const hit = await cache.match(request.url);
    if (hit) return hit;
    throw e;
  }
}

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  self.addEventListener('install', event => {
    event.waitUntil(self.skipWaiting());
  });

  self.addEventListener('activate', event => {
    event.waitUntil((async () => {
      const names = await caches.keys();
      await Promise.all(names.filter(n => n.startsWith('ah-') && n !== CACHE_NAME).map(n => caches.delete(n)));
      await self.clients.claim();
    })());
  });

  self.addEventListener('fetch', event => {
    const kind = classify(event.request, self.location.origin);
    if (kind === 'bypass') return;
    if (kind === 'navigate') { event.respondWith(handleNavigate(event.request)); return; }
    event.respondWith(handleStatic(event.request, kind === 'hashed'));
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { VERSION, CACHE_NAME, classify, storable, OFFLINE_HTML };
}
