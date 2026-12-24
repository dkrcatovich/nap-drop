// Service worker: lets the game work offline once it has been opened.
// Network first (so you always get the newest files), falling back to the saved copy.
const CACHE = 'napdrop-v10';
const FILES = ['./', 'index.html', 'style.css', 'game.js', 'kit.js', 'levels.js', 'prizes.js', 'dog-sprite.js', 'vendor/matter.min.js', 'manifest.webmanifest', 'cloud.js', 'account.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => {
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then((r) => {
    const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});
