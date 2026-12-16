self.importScripts('./service-worker-assets.js');
const cacheName = `isis-flow-${self.assetsManifest.version}`;
// Pages consumes these configuration files instead of serving their original bytes.
const assets = self.assetsManifest.assets.filter(asset => !/(^|\/)(service-worker\.js|_headers|_redirects)$/.test(asset.url));
// A reload can claim this session once. Nothing is written to browser storage.
const reloads = new Map();
function handleReload(event) {
  const data = event.data;
  if (!data || !['ISIS_STORE_RELOAD', 'ISIS_TAKE_RELOAD'].includes(data.type)
      || !/^[0-9a-f-]{36}$/.test(data.id) || event.source?.type !== 'window') return;
  const scope = new URL(self.registration.scope);
  const sender = new URL(event.source.url);
  if (sender.origin !== scope.origin || ![scope.pathname, scope.pathname + 'index.html'].includes(sender.pathname)) return;
  if (data.type === 'ISIS_STORE_RELOAD') {
    if (reloads.has(data.id)) return;
    const entry = { data, expires: Date.now() + 20000, client: event.source.id };
    reloads.set(data.id, entry);
    setTimeout(() => { if (reloads.get(data.id) === entry) reloads.delete(data.id); }, 20000);
    return;
  }
  event.waitUntil((async () => {
    // The new document can load before the old document's pagehide message arrives.
    for (let attempt = 0; !reloads.has(data.id) && attempt < 5; attempt++)
      await new Promise(resolve => setTimeout(resolve, 60));
    const entry = reloads.get(data.id);
    if (!entry || entry.client === event.source.id || !event.ports[0]) {
      event.ports[0]?.postMessage(null);
      return;
    }
    entry.client = event.source.id;
    const payload = entry.data;
    entry.data = null;
    event.ports[0].postMessage(entry.expires > Date.now() ? payload : null);
  })());
}
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(assets.map(asset => new Request(asset.url, { integrity: asset.hash, cache: 'no-cache' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('isis-flow-') && name !== cacheName) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('message', event => {
  handleReload(event);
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
