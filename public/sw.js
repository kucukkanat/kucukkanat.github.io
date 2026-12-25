// The previous site installed a service worker that kept it available offline.
// This one replaces it: it clears those caches, removes itself and reloads open pages.
// Keep it for as long as people may still have the old site installed.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) await caches.delete(key);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
  })());
});
