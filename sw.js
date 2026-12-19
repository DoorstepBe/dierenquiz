// Dierenquiz: bewaart alles op het toestel zodat de app ook zonder internet werkt.
const VERSION = 'dq-v3';
const CORE = ['./', './index.html', './manifest.webmanifest', './data/index.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-180.png'];
const THEMES = ['boerderij', 'huisdieren', 'bos', 'safari', 'jungle', 'ijszee', 'vogels', 'tuinvogels', 'beestjes']
  .map(t => './data/' + t + '.json');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
    const c = await caches.open(VERSION);
    // alle dieren alvast ophalen voor offline gebruik
    await Promise.allSettled(THEMES.map(async u => { if (!(await c.match(u))) await c.add(u); }));
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/index.html');
  if (url.origin === location.origin && isPage) {
    // pagina: eerst online proberen (voor updates), anders uit opslag
    e.respondWith(fetch(req.url, {cache: 'no-cache'}).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put('./index.html', cp)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // dieren, iconen en lettertype: uit opslag, anders ophalen en bewaren
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
      return r;
    })));
  }
});
