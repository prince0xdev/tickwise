/**
 * Affiche une page claire quand le serveur est injoignable.
 * Aucune donnée du compte n'est gardée : seule cette page l'est.
 */
const CACHE = 'tickwise-1';
const PAGE = '/hors-ligne.html';

self.addEventListener('install', (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(PAGE, { cache: 'reload' }))).then(() => self.skipWaiting())));
self.addEventListener('activate', (event) => event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith('tickwise-') && name !== CACHE).map((name) => caches.delete(name)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.match(PAGE)) ?? Response.error()));
});
