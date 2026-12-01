self.importScripts('./service-worker-assets.js');
const cacheName = `isis-flow-${self.assetsManifest.version}`;
// Pages consumes these configuration files instead of serving their original bytes.
const assets = self.assetsManifest.assets.filter(asset => !/(^|\/)(service-worker\.js|_headers|_redirects)$/.test(asset.url));
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(assets.map(asset => new Request(asset.url, { integrity: asset.hash, cache: 'no-cache' })));
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('isis-flow-') && name !== cacheName) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('message', event => {
  if (event.data === 'REPAIR_OFFLINE_CACHE') event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName);
      await cache.addAll(assets.map(asset => new Request(asset.url, { integrity: asset.hash, cache: 'no-cache' })));
      event.ports[0]?.postMessage({ ready: true });
    } catch { event.ports[0]?.postMessage({ ready: false }); }
  })());
  if (event.data === 'APPLY_UPDATE') self.skipWaiting();
  if (event.data === 'OFFLINE_STATUS') event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const entries = await Promise.all(assets.map(asset => cache.match(asset.url)));
    event.ports[0]?.postMessage({ ready: entries.every(Boolean), version: self.assetsManifest.version });
  })());
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) return;
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const appNavigation = event.request.mode === 'navigate' && !url.pathname.endsWith('/cep-aberto.html');
    const cached = await cache.match(appNavigation ? 'index.html' : event.request);
    // Pages canonicalizes /index.html to /. Navigation requests cannot reuse a
    // cached redirected response, so return the verified HTML as a fresh response.
    if (cached && event.request.mode === 'navigate')
      return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers: cached.headers });
    return cached || fetch(event.request);
  })());
});
