// Guarda la app en el móvil para que abra sin conexión. Los datos de los
// centros no pasan por aquí: están en IndexedDB (js/almacen.js).
const VERSION = 'desarrollo'; // la publicación lo cambia por el identificador del commit
const CACHE = 'miagenda-' + VERSION;
const ARCHIVOS = [
  './',
  'config.js',
  'estilo.css',
  'manifest.webmanifest',
  'fuentes/figtree-latin-wght-normal.woff2',
  'fuentes/figtree-latin-ext-wght-normal.woff2',
  'iconos/192.png',
  'iconos/icono.svg',
  'js/acceso.js',
  'js/acciones.js',
  'js/agenda.js',
  'js/ajustes.js',
  'js/almacen.js',
  'js/cita.js',
  'js/entrada.js',
  'js/estado.js',
  'js/gestos.js',
  'js/informes.js',
  'js/main.js',
  'js/pacientes.js',
  'js/sync.js',
  'js/util.js',
];

self.addEventListener('install', (e) => {
  const pedir = ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }));
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(pedir))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) =>
        Promise.all(ks.filter((k) => k.startsWith('miagenda-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches
      .open(CACHE)
      .then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }))
      .then((r) => r || fetch(e.request)),
  );
});
