const CACHE_NAME = 'etuvendo-shell-v4';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/assets/logo-etuvendo.svg',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('etuvendo-shell-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() || {}; } catch { data = { body: event.data?.text() || '' }; }
  const title = data.title || 'EtuVendo';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || 'Tu as une nouvelle notification.',
    icon: '/assets/logo-etuvendo.svg',
    badge: '/assets/logo-etuvendo.svg',
    tag: data.tag || 'etuvendo-notification',
    data: { url: data.url || '/#notifications' },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const destination = new URL(event.notification.data?.url || '/#notifications', self.location.origin);
  if (destination.origin !== self.location.origin) return;
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async windows => {
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.navigate(destination.href);
      return existing.focus();
    }
    return clients.openWindow(destination.href);
  }));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // L'API et les médias distants ne sont jamais mis en cache par le shell.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    const network = fetch(request);
    const cacheUpdate = network.then(response => {
      if (response.ok) return caches.open(CACHE_NAME).then(cache => cache.put('/index.html', response.clone()));
    }).catch(() => {});
    event.waitUntil(cacheUpdate);
    event.respondWith(network.catch(async () => (await caches.match('/index.html')) || Response.error()));
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || url.pathname === '/manifest.webmanifest') {
    const cached = caches.match(request);
    const network = fetch(request);
    const cacheUpdate = network.then(response => {
      if (response.ok) return caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
    }).catch(() => {});
    // Register the background promise while the fetch event is still active.
    event.waitUntil(cacheUpdate);
    event.respondWith(cached.then(hit => hit || network).catch(() => Response.error()));
  }
});
