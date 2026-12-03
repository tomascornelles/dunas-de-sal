const CACHE = 'dunas-de-sal-v63';

const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/fonts/vt323-latin.woff2',
  './assets/fonts/vt323-latin-ext.woff2',
  './src/config.js',
  './src/palette.js',
  './src/rng.js',
  './src/viewport.js',
  './src/audio.js',
  './src/particles.js',
  './src/assets.js',
  './src/input.js',
  './src/vehicle.js',
  './src/world.js',
  './src/stage.js',
  './src/roadbook.js',
  './src/format.js',
  './src/hud.js',
  './src/storage.js',
  './src/ui.js',
  './src/render.js',
  './src/main.js',
];

const ASSETS = [
  './assets/sprites/terrain.png',
  './assets/sprites/objects.png',
  './assets/sprites/ui.png',
  './assets/sprites/props.png',
  './assets/sprites/villages.png',
  './assets/sprites/large-obstacles.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/vehicles/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...SHELL, ...ASSETS]);
    try {
      const response = await fetch('./assets/vehicles/manifest.json');
      const manifest = await response.json();
      await cache.addAll(manifest.map((car) => `./assets/vehicles/${car.file}`));
    } catch {
      // Sin coche en disco se usa el rectángulo de reserva.
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((hit) => {
      if (hit) return hit;

      return fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    }),
  );
});
