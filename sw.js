/* Fresh online learning content; the only application-managed cached page is the offline notice. */
const PREFIX = 'med2-2nen-kouki-offline-';
const CACHE = PREFIX + 'v1';
const ROOT = self.registration.scope;
const OFFLINE = new URL('offline.html', ROOT).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new Request(OFFLINE, {cache: 'reload'}));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  // Do not cache lessons, questions, results, images, scripts, fonts, or external requests.
  if (request.method !== 'GET' || request.mode !== 'navigate' || !request.url.startsWith(ROOT)) return;
  event.respondWith((async () => {
    try { return await fetch(request, {cache: 'no-cache'}); }
    catch {
      const cache = await caches.open(CACHE);
      const notice = await cache.match(OFFLINE);
      return notice || new Response('インターネット接続が必要です。接続後に再度開いてください。', {headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
