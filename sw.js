const CACHE_NAME = 'obdnopro-02v72';
const FILES_TO_CACHE = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png'];
const NET_TIMEOUT_MS = 3000;

self.addEventListener('install', e => {
  // один недоступный файл не должен ломать установку
  e.waitUntil(caches.open(CACHE_NAME).then(c => Promise.allSettled(FILES_TO_CACHE.map(f => c.add(f)))));
  // v68: без self.skipWaiting() — новая версия включается только по кнопке «Обновить» (сообщение SKIP_WAITING)
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// Сеть в приоритете (новая версия и новые профили подтягиваются сразу).
// Если сеть молчит дольше NET_TIMEOUT_MS или её нет, отдаём кэш (гараж без связи).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  e.respondWith((async () => {
    const net = fetch(e.request).then(res => {
      if (res && res.status === 200) {
        const clone = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
      }
      return res;
    });
    try {
      return await Promise.race([
        net,
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), NET_TIMEOUT_MS))
      ]);
    } catch (err) {
      const cached = await caches.match(e.request, { ignoreSearch: true });
      if (cached) return cached;
      return net;
    }
  })());
});
