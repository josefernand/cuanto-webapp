// Service worker: guarda la app para usarla sin conexión.
// Las tasas no pasan por acá: la app las guarda por su cuenta.
// Archivos de la app: primero la red (para tener siempre la última versión);
// si no hay conexión o tarda demasiado, lo guardado.
const VERSION = 'cuanto-v16';
const SHELL = [
  './', 'index.html', 'styles.css', 'data.js', 'app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'flags/BRL.svg', 'flags/ARS.svg', 'flags/USD.svg', 'flags/PYG.svg', 'flags/EUR.svg', 'flags/UYU.svg'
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

  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const fromCache = () => cache.match(req, { ignoreSearch: true })
      .then((hit) => hit || (req.mode === 'navigate' ? cache.match('index.html') : undefined));
    const net = fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    });
    // Si la red tarda más de 4 s (señal mala), se usa lo guardado y la red sigue actualizando el cache.
    const timeout = new Promise((resolve) => setTimeout(async () => resolve(await fromCache()), 4000));
    try {
      const res = await Promise.race([net, timeout]);
      return res || await net;
    } catch (err) {
      const hit = await fromCache();
      if (hit) return hit;
      throw err;
    }
  }));
});
