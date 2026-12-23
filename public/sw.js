// زرعة service worker v138: network-first for HTML/JS; offline Quran downloads live in IndexedDB and are never cleared here.
const CACHE = 'zar3a-v157';
const SHELL = ['/', '/index.html', '/app.js?v=94', '/data.js?v=94', '/manifest.json?v=94', '/icon.svg', '/houka.svg?v=94', '/houka-plain.svg?v=94', '/prayer-times.svg?v=94', '/mushaf.svg?v=94', '/crop-camera.svg?v=94', '/crop-camera-plain.svg?v=94', '/nav-camera.svg?v=94', '/azkar-morning.svg?v=94', '/azkar-evening.svg?v=94', '/friends.svg?v=94', '/friends-plain.svg?v=94', '/deeni.svg?v=94', '/icon-192.png', '/icon-512.png',
  // v155: أيقونة ركن الأحاديث وصوتي «صلِّ على محمد» لازم يكونوا محفوظين أوفلاين
  '/hadith-icon.jpg?v=155', '/sounds/salawat-f.mp3?v=155', '/sounds/salawat-m.mp3?v=155'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && !k.startsWith('zar3a-offline')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// v156: صوت الأذان (ملفات المؤذنين من GitHub) بيتحفظ في كاش خاص بيه، وبيتقدم من الكاش
// مع دعم طلبات Range — فالموبايل يشغّله أوفلاين وفي نفس ثانية الأذان حتى لو النت قطع.
const ADHAN_CACHE = 'zar3a-adhan-audio-v1';
async function adhanAudioResponse(req) {
  try {
    const c = await caches.open(ADHAN_CACHE);
    let hit = await c.match(req.url);
    if (!hit) {
      const net = await fetch(req);
      if (net && net.ok) c.put(req.url, net.clone()).catch(() => {});
      return net;
    }
    const range = req.headers.get('range');
    const buf = await hit.clone().arrayBuffer();
    if (!range || !buf.byteLength) {
      return new Response(buf, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': buf.byteLength, 'Accept-Ranges': 'bytes' } });
    }
    const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
    let start = m[1] ? parseInt(m[1], 10) : 0;
    let end = m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
    if (end > buf.byteLength - 1) end = buf.byteLength - 1;
    if (!(start >= 0) || start > end) { start = 0; end = buf.byteLength - 1; }
    const chunk = buf.slice(start, end + 1);
    return new Response(chunk, {
      status: 206, statusText: 'Partial Content',
      headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
        'Content-Length': chunk.byteLength, 'Accept-Ranges': 'bytes' }
    });
  } catch (err) {
    try { return await fetch(req); } catch (e2) { return new Response('', { status: 504 }); }
  }
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && url.hostname === 'raw.githubusercontent.com' && url.pathname.startsWith('/Kiwifu/adhan-mp3/')) {
    e.respondWith(adhanAudioResponse(e.request));
    return;
  }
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
// we supply زرعة icon, clean title/body, timestamp and actions.
// v125: إشعار المكالمة كارت رنة — بيقعد على الشاشة (requireInteraction) وبيعيد التنبيه مع كل رنة،
// وفيه زرارين «رد» و«رفض»، والضغط عليه بيفتح التطبيق على شاشة المكالمة نفسها.
// سجل صغير لآخر الإشعارات الواصلة — بيتكتب من غير ما يعتمد على خدمة إشعارات النظام،
// عشان يبان إن الـpush وصل فعلًا حتى لو النظام مش قادر يعرض الكارت.
function pushLog(rec) {
  return new Promise(res => {
    try {
      const rq = indexedDB.open('zar3a-pushlog', 1);
      rq.onupgradeneeded = () => { try { rq.result.createObjectStore('log', { keyPath: 'at' }); } catch (err) {} };
      rq.onsuccess = () => {
        try {
          const db = rq.result, tx = db.transaction('log', 'readwrite');
          tx.objectStore('log').put(rec);
          tx.oncomplete = () => { db.close(); res(true); };
          tx.onerror = () => { db.close(); res(false); };
        } catch (err) { res(false); }
      };
      rq.onerror = () => res(false);
    } catch (err) { res(false); }
  });
}
function pushLogRecent(callId, ms) {
  return new Promise(res => {
    try {
      const rq = indexedDB.open('zar3a-pushlog', 1);
      rq.onupgradeneeded = () => { try { rq.result.createObjectStore('log', { keyPath: 'at' }); } catch (err) {} };
      rq.onsuccess = () => {
        try {
          const db = rq.result, tx = db.transaction('log', 'readonly');
          const g = tx.objectStore('log').getAll();
          g.onsuccess = () => { db.close();
            res((g.result || []).some(r => r && r.callId === callId && r.shown !== false && (Date.now() - r.at) < ms)); };
          g.onerror = () => { db.close(); res(false); };
        } catch (err) { res(false); }
      };
      rq.onerror = () => res(false);
    } catch (err) { res(false); }
  });
}
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const isCall = d.kind === 'call' || d.target === 'call';
  const callId = (d.meta && d.meta.callId) || '';
  const title = d.title || 'إشعار جديد';
  e.waitUntil((async () => {
  let shown = false, why = '';
  // v128: السيرفر ممكن يبعت نفس المكالمة في رسالتين ورا بعض — كارت واحد بس في أول ٣ ثواني
  if (isCall && callId && await pushLogRecent(callId, 3000)) {
    await pushLog({ at: Date.now(), title, kind: 'call-dup', shown: false, why: 'duplicate', tag: d.tag || '', callId, body: d.body || '' });
    return;
  }
  try {
  await self.registration.showNotification(title, {
    body: d.body || '',
    icon: '/icon-512.png',
    badge: '/icon-192.png',
    dir: 'rtl', lang: 'ar',
    tag: d.tag || (d.id ? 'zar3a-' + d.id : 'zar3a-notification'),
    renotify: true,
    requireInteraction: isCall ? true : false,
    timestamp: d.at || Date.now(),
    vibrate: isCall ? [600, 300, 600, 300, 600, 300, 900] : [200, 100, 200],
    actions: isCall
      ? [{ action: 'answer', title: 'رد' }, { action: 'reject', title: 'رفض' }]
      : [{ action: 'open', title: 'افتح' }, { action: 'done', title: 'تم' }],
    data: { id: d.id || '', target: d.target || 'notifications', meta: d.meta || null, url: '/',
            call: isCall ? callId : '', kind: isCall ? 'call' : 'notif' }
  });
  shown = true;
  } catch (err) { why = String((err && err.message) || err); }
  await pushLog({ at: Date.now(), title, kind: isCall ? 'call' : 'notif', shown, why,
    tag: d.tag || '', callId: callId || '', body: d.body || '' });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {};
  const target = data.target || 'notifications';
  const meta = data.meta || null;
  const callId = data.call || '';
  // v125: «رفض» من الإشعار → بلّغ السيرفر إن المكالمة اترفضت من غير ما يفتح التطبيق
  if (callId && e.action === 'reject') {
    e.waitUntil(fetch('/api/call/signal', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callId, type: 'reject' })
    }).catch(() => {}));
    return;
  }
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
    if (data.id && !callId) {
      try {
        await fetch('/api/notifications/read', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: data.id })
        });
      } catch (err) {}
    }
    // التطبيق مفتوح في تاب؟ خلّيه يجيب شاشة المكالمة فورًا
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if ('focus' in c) {
        c.postMessage({ type: 'zar3a-open', target: callId ? 'call' : target, meta: callId ? { kind: 'call', callId } : meta });
        return c.focus();
      }
    }
    let url = '/?v=95&open=' + encodeURIComponent(callId ? 'call' : target);
    if (callId) url += '&call=' + encodeURIComponent(callId);
    if (meta && meta.kind === 'plan-step') url += '&plan=' + encodeURIComponent(meta.planId) + '&step=' + encodeURIComponent(meta.stepIndex);
    return clients.openWindow(url);
  })());
});
