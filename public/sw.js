// Service worker de la barbería: caché básica para abrir rápido y sin internet.
// No toca Firebase: Firestore guarda sus datos aparte (IndexedDB) y sincroniza solo.
const CACHE = 'barberia-v1';
const BASICOS = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASICOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const guardar = (peticion, respuesta) => {
  if (respuesta && (respuesta.ok || respuesta.type === 'opaque')) {
    const copia = respuesta.clone();
    caches.open(CACHE).then((c) => c.put(peticion, copia));
  }
  return respuesta;
};

self.addEventListener('fetch', (event) => {
  const peticion = event.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);

  // Foto de la tarjeta (Pexels): guardada para que se vea sin internet.
  if (url.hostname === 'images.pexels.com') {
    event.respondWith(caches.match(peticion).then((c) => c || fetch(peticion).then((r) => guardar(peticion, r))));
    return;
  }

  // Todo lo demás de otros dominios (Firebase, WhatsApp, etc.) pasa directo.
  if (url.origin !== self.location.origin) return;

  // Páginas (/, /reservar, /tarjeta/...): red primero con 3 s de espera; si no hay, la copia guardada.
  if (peticion.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const respuesta = await Promise.race([
          fetch(peticion),
          new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('lento')), 3000)),
        ]);
        if (respuesta.ok) guardar('/', respuesta);
        return respuesta;
      } catch {
        return (await caches.match('/')) || Response.error();
      }
    })());
    return;
  }

  // Archivos con hash de Vite (/assets/...): no cambian nunca, se sirven desde la caché.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(peticion).then((c) => c || fetch(peticion).then((r) => guardar(peticion, r))));
    return;
  }

  // Resto (íconos, manifest): copia guardada al instante y se actualiza en segundo plano.
  event.respondWith(
    caches.match(peticion).then((c) => {
      const red = fetch(peticion).then((r) => guardar(peticion, r)).catch(() => c);
      return c || red;
    }),
  );
});
