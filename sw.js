// Service worker do PWA
// Ao mudar qualquer arquivo do app, aumente VERSION para o celular baixar a nova versão.
const VERSION = 'v12';
const CACHE = 'gymapp-' + VERSION;
const ASSETS = [
  './', 'index.html', 'css/style.css', 'css/leaflet.css', 'manifest.webmanifest', 'icon.svg',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png',
  'icons/apple-touch-icon.png', 'icons/badge-96.png',
  'js/util.js', 'js/icons.js', 'js/store.js', 'js/exercises.js', 'js/format.js', 'js/charts.js', 'js/alarm.js', 'js/pwa.js',
  'js/home.js', 'js/workouts.js', 'js/player.js', 'js/leaflet.js', 'js/runs.js', 'js/history.js', 'js/chat.js', 'js/import.js', 'js/sessions.js', 'js/panel.js', 'js/sync.js', 'js/app.js',
];

self.addEventListener('install', e => {
  // não chama skipWaiting aqui: a página pergunta ao usuário antes de atualizar
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('gymapp-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

// Cache primeiro (abre instantâneo e funciona sem sinal na academia),
// atualizando o cache em segundo plano.
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // chamadas à IA passam direto

  const key = req.mode === 'navigate' ? 'index.html' : req;
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(key, { ignoreSearch: true });
      const network = fetch(req).then(res => {
        if (res.ok) cache.put(key, res.clone());
        return res;
      }).catch(() => null);
      if (cached) { e.waitUntil(network); return cached; }
      return (await network) || new Response('Offline', { status: 503 });
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
