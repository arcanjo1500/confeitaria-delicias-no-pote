/* Delícias no Pote — Service Worker (PWA)
 * Cacheia o shell do app (página inicial, manifesto e ícones) para
 * funcionar offline e permitir a instalação.
 * Não intercepta nada fora da origem do site: Firebase, CDNs de fonte
 * e demais requisições passam direto, sem cache.
 */
const CACHE = 'delicias-no-pote-v3';
const CORE = ['/', '/index.html', '/manifest.json', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Só GET da mesma origem. Todo o resto (Firestore, CDNs, POST) passa direto.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Navegação (a página): busca sempre a versão mais nova; o cache só
  // é usado quando não há rede. Assim, cada deploy chega ao cliente.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
    if (response && response.status === 200) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(event.request, copy));
    }
    return response;
          })
      .catch(() => caches.match('/index.html'))
      );
    return;
    }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          // Só guarda respostas válidas (200) e do mesmo tipo.
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => {
          // Sem rede: navegação volta para a página inicial em cache.
          if (event.request.mode === 'navigate') return caches.match('/index.html');
          return undefined;
        });
    })
  );
});
