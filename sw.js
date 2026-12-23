// Service worker: guarda la app para usarla sin conexión.
// Las tasas no pasan por acá: la app las guarda por su cuenta.
// Archivos de la app: primero lo guardado (abre al instante, con o sin conexión).
// Cada publicación cambia VERSION: el navegador baja el service worker nuevo, que guarda
// todos los archivos juntos, y la app se recarga una vez para usarlos.
const VERSION = 'cuanto-v28';
const SHELL = [
  './', 'index.html', 'styles.css', 'data.js', 'app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...['BRL', 'ARS', 'USD', 'PYG', 'EUR', 'UYU', 'CLP', 'BOB', 'PEN', 'COP', 'MXN', 'CRC', 'DOP', 'CAD', 'GBP', 'CHF', 'JPY', 'THB', 'AUD'].map((c) => 'flags/' + c + '.svg')
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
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
