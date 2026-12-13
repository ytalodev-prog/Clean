// PORTAL CLEAN · service worker (app instalável + notificações)
importScripts('config.js');
const C = self.CLEAN_CONFIG || {};
const CACHE = 'clean-v1';
const SHELL = ['./', 'index.html', 'app.js', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/logo.png', 'icons/logo-branco.png', 'icons/logo.jpg', 'icons/badge.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Arquivos do site: tenta a rede primeiro (sempre a versão nova) e usa o cache sem internet.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then((r) => {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
// Notificação: busca o texto do lembrete e mostra no celular
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let titulo = 'Portal Clean', corpo = 'Você tem novidades no portal.', url = './';
    try {
      if (e.data) { const j = e.data.json(); titulo = j.titulo || titulo; corpo = j.corpo || corpo; url = j.url || url; }
      else {
        const sub = await self.registration.pushManager.getSubscription();
        if (sub && C.SUPABASE_URL) {
          const r = await fetch(`${C.SUPABASE_URL}/functions/v1/lembretes?ultimo=${encodeURIComponent(sub.endpoint)}`, {
            headers: { Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY, apikey: C.SUPABASE_ANON_KEY },
          });
          if (r.ok) { const j = await r.json(); titulo = j.titulo || titulo; corpo = j.corpo || corpo; }
        }
      }
    } catch (err) { /* mostra o texto padrão */ }
    await self.registration.showNotification(titulo, { body: corpo, icon: 'icons/icon-192.png', badge: 'icons/badge.png', data: { url } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    let target = new URL('./', self.location.href).href;
    try {
      const requested = new URL(e.notification.data?.url || './', self.location.href);
      if (requested.origin === self.location.origin) target = requested.href;
    } catch (err) { /* usa a página inicial */ }
    const ws = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of ws) {
      if ('focus' in w && new URL(w.url).origin === self.location.origin) {
        if ('navigate' in w) await w.navigate(target);
        return w.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
