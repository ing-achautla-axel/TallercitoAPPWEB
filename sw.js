/* Tallercito Plus: guarda la app para abrirla sin internet. Los datos de Supabase NO se guardan aquí
   (los maneja la app con su propia cola de sincronización); solo el "cascarón" de la app. */
const V = 'tp-v5';
const SHELL = ['./', 'index.html', 'fonts.css', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'qr.js', 'etiqueta.js', 'portal-admin.js',
  'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-latin-700-normal.woff2',
  'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/dm-sans-var-latin.woff',
  'brands/singer.png', 'brands/brother.png', 'brands/yamata.png', 'brands/yamato.png', 'brands/liberty.png', 'brands/hoseki.png', 'brands/toyama.png', 'brands/janome.png', 'brands/tokina.png',
  'brands/juki.png', 'brands/reach.png', 'brands/pfaff.png', 'brands/bernina.png', 'brands/dinnek.png', 'brands/zoje.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return; // Supabase y demás: directo a la red
  // Primero la red (para ver cambios nuevos); sin red, lo guardado.
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
