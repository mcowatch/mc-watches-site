/* Garde seulement l'application vide (écrans, icônes). Jamais les commandes ni les clients. */
var CACHE = 'mc-gestion-1', FICHIERS = ['./', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FICHIERS); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (l) { return Promise.all(l.filter(function (k) { return /^mc-gestion-/.test(k) && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url), ici = new URL('./', self.location).href;
  if (e.request.method !== 'GET' || !FICHIERS.some(function (f) { return new URL(f, ici).href === u.origin + u.pathname; })) return;
  e.respondWith(fetch(e.request).then(function (r) { if (r.ok) { var k = r.clone(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(u.origin + u.pathname, k); })); } return r; }, function () { return caches.match(u.origin + u.pathname); }));
});
