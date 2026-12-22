// زرعة service worker v104: network-first for HTML/JS; offline Quran downloads live in IndexedDB and are never cleared here.
const CACHE = 'zar3a-v104';
const SHELL = ['/', '/index.html', '/app.js?v=94', '/data.js?v=94', '/manifest.json?v=94', '/icon.svg', '/houka.svg?v=94', '/houka-plain.svg?v=94', '/prayer-times.svg?v=94', '/mushaf.svg?v=94', '/crop-camera.svg?v=94', '/crop-camera-plain.svg?v=94', '/nav-camera.svg?v=94', '/azkar-morning.svg?v=94', '/azkar-evening.svg?v=94', '/friends.svg?v=94', '/friends-plain.svg?v=94', '/deeni.svg?v=94', '/icon-192.png', '/icon-512.png'];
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

// Web Push: Android/Chrome owns the final card background, lock-screen layout and grouping;
// we supply زرعة icon, clean title/body, timestamp and افتح/تم actions.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'إشعار جديد';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: '/icon-512.png',
    badge: '/icon-192.png',
    image: undefined,
    dir: 'rtl', lang: 'ar',
    tag: d.id ? 'zar3a-' + d.id : 'zar3a-notification',
    renotify: true,
    timestamp: d.at || Date.now(),
    vibrate: [200, 100, 200],
    actions: [
      { action: 'open', title: 'افتح' },
      { action: 'done', title: 'تم' }
    ],
    data: { id: d.id || '', target: d.target || 'notifications', meta: d.meta || null, url: '/' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {};
  const target = data.target || 'notifications';
  const meta = data.meta || null;
  if (e.action === 'done') {
    const isPlan = meta && meta.kind === 'plan-step';
    const endpoint = isPlan ? '/api/notifications/action' : '/api/notifications/read';
    const body = isPlan ? { id: data.id, action: 'done' } : { id: data.id };
    e.waitUntil(fetch(endpoint, {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).catch(() => {}));
    return;
  }
  e.waitUntil((async () => {
    if (data.id) {
      try {
        await fetch('/api/notifications/read', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: data.id })
        });
      } catch (err) {}
    }
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if ('focus' in c) { c.postMessage({ type: 'zar3a-open', target, meta }); return c.focus(); }
    }
    let url = '/?v=94&open=' + encodeURIComponent(target);
    if (meta && meta.kind === 'plan-step') url += '&plan=' + encodeURIComponent(meta.planId) + '&step=' + encodeURIComponent(meta.stepIndex);
    return clients.openWindow(url);
  })());
});
