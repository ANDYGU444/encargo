// Guarda solo los archivos de la app (nunca datos ni mapas). Con internet siempre trae la versión nueva.
const CACHE = 'encargo-v8';
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'vendor/leaflet.css', 'vendor/leaflet.js', 'vendor/qrcode.js', 'fonts/overpass.woff2',
  'icons/icono.svg', 'icons/icono-192.png', 'js/app.js', 'js/almacen.js', 'js/cripto.js', 'js/datos.js', 'js/demo.js', 'js/departamentos.js', 'js/exportar.js', 'js/importar.js', 'js/predicacion.js', 'js/salidas.js', 'js/github.js', 'js/google.js', 'js/imprimir.js', 'js/lugares.js', 'js/mapa.js', 'js/programa.js', 'js/publicadores.js', 'js/reuniones.js', 'js/ui.js'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('encargo-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then((k) => k.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? Response.error())));
});
