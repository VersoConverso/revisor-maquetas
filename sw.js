// Service worker: guarda la cubierta de la app para abrirla sin conexión.
// Nunca guarda datos de Firebase ni de Google: esas peticiones pasan de largo.
const VERSION = 'revisor-v3';
const SHELL = ['./', 'index.html', 'privacidad.html', 'manifest.webmanifest', 'icon.svg',
  'css/app.css', 'js/main.js', 'js/app.js', 'js/config.js', 'js/fb.js', 'js/util.js', 'js/store.js', 'js/notecard.js',
  'js/importer.js', 'js/prompt.js', 'js/install.js', 'js/ideas.js',
  'js/views/login.js', 'js/views/join.js', 'js/views/home.js', 'js/views/review.js', 'js/views/screen.js',
  'js/views/importar.js', 'js/views/admin.js', 'js/views/account.js',
  'js/vendor/firebase.js', 'js/vendor/pdf.min.mjs', 'js/vendor/pdf.worker.min.mjs',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Firebase, Google y demás: sin caché
  e.respondWith(
    fetch(e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' })).then((r) => { // sin la caché del navegador: así se ve la versión nueva en cuanto se publica
      if (r.ok && e.request.mode !== 'navigate') { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html')))
  );
});
