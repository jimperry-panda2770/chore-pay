// The version comes from version.js. Raising it there is what tells phones there is an update.
importScripts('version.js');
const CACHE = 'chore-pay-v' + self.APP.version;
// The app's own files are kept on the phone so it opens fast. Pay data is never stored here.
const FILES = ['./', 'index.html', 'styles.css', 'kit.css', 'kit.js', 'back.js', 'back.css', 'snapshot.js', 'steps.js', 'google.js', 'app.js', 'version.js', 'working.js', 'working.css', 'vote.js', 'vote.css', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
  // Versions 1 and 2 had no Update now button, so replace those right away.
  .then(() => caches.keys()).then(keys => { if (keys.some(k => k === 'chore-pay-v1' || k === 'chore-pay-v2')) return self.skipWaiting(); })));
// The new version waits until someone taps Update now.
self.addEventListener('message', e => {
  if (e.data === 'about') e.ports[0].postMessage(self.APP);
  if (e.data === 'update') self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  // Clear this app's old copies only: other apps on the same GitHub address have their own.
  .then(keys => Promise.all(keys.filter(k => k.startsWith('chore-pay-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const saved = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  // config.js holds the web address, so always prefer the newest one.
  if (url.pathname.endsWith('/config.js')) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
      return r;
    }).catch(() => saved().then(r => r || Response.error())));
    return;
  }
  e.respondWith(saved().then(r => r || fetch(e.request)));
});