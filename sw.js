const CACHE = 'dunas-de-sal-v32';

const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/fonts/pixelify-sans-latin.woff2',
  './assets/fonts/pixelify-sans-latin-ext.woff2',
  './src/config.js',
  './src/palette.js',
  './src/rng.js',
  './src/viewport.js',
  './src/editor.js',
  './src/catalog.js',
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
  './assets/sprites/vehicles.png',
  './assets/sprites/terrain.png',
  './assets/sprites/objects.png',
  './assets/sprites/ui.png',
  './assets/sprites/props.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll([...SHELL, ...ASSETS]))
      .then(() => self.skipWaiting()),
  );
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
