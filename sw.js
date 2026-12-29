/* Teclas 3D CCB — service worker. Ao publicar uma versão nova, mude CACHE_NAME.
   Os caches de hinos e sons baixados pelo usuário não são apagados. */
const CACHE_NAME = 'teclas-3d-ccb-v1.0.1';
const KEEP = [CACHE_NAME, 'teclas-3d-ccb-hinos', 'teclas-3d-ccb-sons'];
const CORE = ['./', './index.html', './style.css', './manifest.json', './privacidade.html',
  './hinos/index.json', './samples/piano/index.json', './samples/organ/index.json', './js/xml.js', './js/mxl.js', './js/arranger.js', './js/organ-adjust.js', './js/music.js',
  './js/pdf.js', './js/app.js', './icons/icon-192.png', './icons/icon-512.png',
  './icons/favicon.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE_NAME).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(x => !KEEP.includes(x)).map(x => caches.delete(x))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
