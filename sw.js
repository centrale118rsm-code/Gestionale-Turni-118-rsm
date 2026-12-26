// Portale Admin 118: funziona anche installato sul telefono.
// Prima la rete (dati e pagine sempre freschi), la copia salvata solo se la rete manca.
// Tocca SOLO le sue cache (prefisso "portale-admin-"): le altre app sullo stesso sito hanno le loro.
const CACHE = 'portale-admin-v23';
const SHELL = ['./', 'index.html', 'vecchio.html', 'css/portale.css', 'js/config.js', 'js/core.js', 'js/data.js', 'js/checks.js', 'js/pages.js', 'js/attivita.js', 'js/comuni.js', 'js/bibbia.js', 'js/modifiche.js', 'js/derby.js', 'nuovo.html', 'css/nuovo.css', 'js/nuovo/base.js', 'js/nuovo/accessi.js', 'js/nuovo/persone.js', 'js/nuovo/ruota.js', 'js/nuovo/giochi.js', 'js/nuovo/sistema.js', 'js/nuovo/stile.js', 'css/stile.css', 'js/auto/gt-engine.js', 'js/auto/motore.js', 'js/auto/worker.js', 'js/auto/regole.js', 'js/auto/pagine.js', 'js/nuovo/app.js', 'js/nuovo/copie.js', 'js/nuovo/strumenti.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('portale-admin-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
    const u = new URL(e.request.url);
    if(e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
    // no-cache: chiede sempre al sito se c'è una versione nuova (GitHub Pages lascerebbe quella vecchia per 10 minuti)
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if(r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)).catch(() => {}); } return r; })
        .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
