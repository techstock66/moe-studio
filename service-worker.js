const CACHE = 'moe-studio-pwa-v7';
const assets = [
  './', './index.html', './preview/retention.html', './preview/studio.js', './preview/compositor.js', './preview/presets.js', './preview/DejaVuSans.ttf',
  './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
];
const cacheable = new Set(assets.map(asset => new URL(asset,self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key =>
    key.startsWith('moe-studio-pwa-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !cacheable.has(event.request.url)) return;
  event.respondWith(fetch(event.request).then(async response => {
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(event.request,response.clone());
    }
    return response;
  }, () => caches.match(event.request)));
});
