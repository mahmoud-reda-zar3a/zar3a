// زرعة service worker v80: network-first for HTML/JS; offline Quran downloads live in IndexedDB and are never cleared here.
const CACHE = 'zar3a-v80';
const SHELL = ['/', '/index.html', '/app.js?v=80', '/data.js?v=80', '/manifest.json?v=80', '/icon.svg', '/houka.svg?v=80', '/houka-plain.svg?v=80', '/prayer-times.svg?v=80', '/mushaf.svg?v=80', '/crop-camera.svg?v=80', '/crop-camera-plain.svg?v=80', '/nav-camera.svg?v=80', '/azkar-morning.svg?v=80', '/azkar-evening.svg?v=80', '/friends.svg?v=80', '/friends-plain.svg?v=80', '/deeni.svg?v=80', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && !k.startsWith('zar3a-offline')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/') || url.origin !== location.origin) return;
  const fresh = e.request.mode === 'navigate' || /\.(html|js|css|json)$/.test(url.pathname);
  if (fresh) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request).then(hit => hit || caches.match('/index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request, { cache: 'no-store' }).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match('/index.html'))));
});

// Web Push: notification appears on the phone screen even when the app is closed.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || '🔔 زرعة';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png',
    dir: 'rtl', lang: 'ar', vibrate: [200, 100, 200],
    data: { target: d.target || 'notifications', meta: d.meta || null, url: '/' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {};
  const target = data.target || 'notifications';
  const meta = data.meta || null;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if ('focus' in c) { c.postMessage({ type: 'zar3a-open', target, meta }); return c.focus(); }
    }
    let url = '/?open=' + encodeURIComponent(target);
    if (meta && meta.kind === 'plan-step') url += '&plan=' + encodeURIComponent(meta.planId) + '&step=' + encodeURIComponent(meta.stepIndex);
    return clients.openWindow(url);
  }));
});
