const V = 'ar-v6-7-full-20261202';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './GLTFLoader.js', './SkeletonUtils.js', './char-anim.js', './assets-v7.js',
  './models/Male/Swat.glb', './models/Male/Punk.glb',
  './models/Male/Casual_Hoodie.glb', './models/Male/Worker.glb',
  './models/Female/Soldier.glb', './models/Female/Punk.glb',
  './models/decor/city-kit.glb',
  './models/vehicles/cargo-freighter-b4377e.glb'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(V)
      .then(c => c.addAll(FILES).catch(err => console.warn('SW precache partial', err)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(ks =>
      Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Network-first for HTML/JS so updates apply quickly
  const url = new URL(e.request.url);
  const isCode = url.pathname.endsWith('.html') || url.pathname.endsWith('.js') || url.pathname.endsWith('/');
  if (isCode) {
    e.respondWith(
      fetch(e.request).then(res => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(V).then(c => c.put(e.request, clone)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(e.request, { ignoreSearch: true }))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(r =>
      r || fetch(e.request).then(res => {
        if (res && res.ok && url.origin === location.origin) {
          const c = res.clone();
          caches.open(V).then(k => k.put(e.request, c)).catch(() => {});
        }
        return res;
      }).catch(err => {
        if (e.request.mode === 'navigate') return caches.match('./index.html');
        throw err;
      })
    )
  );
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
