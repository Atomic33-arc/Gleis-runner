// Service Worker für Gleis-Runner: macht das Spiel offline spielbar.
// Bei Änderungen an den Dateien VERSION hochzählen, dann wird der alte Cache ersetzt.
const VERSION = 'gr-v10';
const FILES = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Seite selbst: erst Netz (damit Updates ankommen), offline aus dem Cache
  // Andere Seiten im Repo (z. B. klingenzauber/) nicht anfassen
  const root = new URL('./', self.registration.scope).pathname;
  if (url.origin === location.origin && url.pathname !== root && url.pathname !== root + 'index.html' && !url.pathname.startsWith(root + 'icons/') && !url.pathname.endsWith('manifest.webmanifest')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Schriften von Google: aus dem Cache, im Hintergrund auffrischen
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !font) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; });
    return hit ? (net.catch(() => {}), hit) : net;
  })));
});
