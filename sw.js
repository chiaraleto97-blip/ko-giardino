// Kō – service worker (funziona anche offline). Aggiornando l'app, alzare VERSIONE.
const VERSIONE = 'ko-v7';
const FILE = ['./', './index.html', './arte.js', './app.js', './ricompense.js', './sabbia.js', './ponte.js', './ponte-apps-script.gs', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  "./img/bambu-0.webp", "./img/bambu-1.webp", "./img/bambu-2.webp", "./img/bambu-3.webp", "./img/bonsai-0.webp", "./img/bonsai-1.webp", "./img/bonsai-2.webp", "./img/bonsai-3.webp", "./img/bonsai-4.webp", "./img/carta-scura.webp", "./img/carta-washi.webp", "./img/icona-enso.webp", "./img/icona-foglia.webp", "./img/icona-germoglio.webp", "./img/icona-goccia.webp", "./img/icona-gru.webp", "./img/icona-sassi.webp", "./img/ko-annaffia.webp", "./img/ko-dorme.webp", "./img/ko-germoglio.webp", "./img/ko-gioia.webp", "./img/ko-gru.webp", "./img/ko-legge.webp", "./img/ko-medita.webp", "./img/ko-origami.webp", "./img/ko-piega.webp", "./img/ko-saluta.webp", "./img/lanterna-0.webp", "./img/lanterna-1.webp", "./img/lanterna-2.webp", "./img/lanterna-3.webp", "./img/sabbia.webp", "./img/sc-annota.png", "./img/sc-detta.png", "./img/sc-oggi.png", "./img/scena-crescita.webp", "./img/scena-giardino.webp", "./img/scena-percorso.webp"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(FILE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSIONE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Google e Gemini: sempre in rete
  e.respondWith(
    fetch(e.request).then(r => { if (r.ok) { const copia = r.clone(); caches.open(VERSIONE).then(c => c.put(e.request, copia)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
