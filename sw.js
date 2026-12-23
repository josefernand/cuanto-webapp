// Service worker: guarda la app para usarla sin conexión.
// Las tasas no pasan por acá: la app las guarda por su cuenta.
// Archivos de la app: primero lo guardado (abre al instante, con o sin conexión).
// Cada publicación cambia VERSION: el navegador baja el service worker nuevo, que guarda
// todos los archivos juntos, y la app se recarga una vez para usarlos.
const VERSION = 'cuanto-v31';
const SHELL = [
  './', 'index.html', 'styles.css', 'data.js', 'app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'paises.js'
];
// Banderas (circle-flags en jsDelivr): se guardan al usarlas; estas, de entrada, para el primer uso sin conexión
const FLAG_CDN = 'https://cdn.jsdelivr.net/npm/circle-flags@2.8.3/flags/';
const FLAG_CACHE = 'cuanto-banderas-1';
const FIRST_FLAGS = ['ar', 'br', 'uy', 'cl', 'py', 'us', 'eu'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => caches.open(FLAG_CACHE).then((c) => Promise.all(FIRST_FLAGS.map((f) =>
      c.match(FLAG_CDN + f + '.svg').then((hit) => hit || fetch(FLAG_CDN + f + '.svg', { mode: 'cors' })
        .then((r) => r.ok && c.put(FLAG_CDN + f + '.svg', r)).catch(() => null))))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== FLAG_CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.href.startsWith(FLAG_CDN)) {
    // Banderas: no cambian (versión fija), primero lo guardado; se conservan entre versiones de la app
    e.respondWith(caches.open(FLAG_CACHE).then(async (cache) => {
      const hit = await cache.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) cache.put(req.url, res.clone());
      return res;
    }));
    return;
  }
  if (!sameOrigin && !isFont) return; // APIs de tasas: directo a la red

  if (isFont) {
    // Las fuentes no cambian: primero lo guardado.
    e.respondWith(caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }));
    return;
  }

  // Archivos de la app: primero lo guardado de esta versión, así abre al instante.
  // Cuando hay una versión nueva, el service worker nuevo guarda todo junto y la app se recarga sola.
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true })
      || (req.mode === 'navigate' ? await cache.match('index.html') : undefined);
    if (hit) return hit;
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  }));
});
