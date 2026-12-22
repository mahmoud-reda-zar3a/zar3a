// زرعة — v139: غلاف التشغيل.
// بياخد قفل كتابة واحد مشترك (صف في Neon) حوالين كل طلب بيكتب، عشان السيرفرين
// (Vercel وRailway) ما يغطيوش على بعض لما يكتبوا في نفس اللحظة، وبعد كده بيسلّم
// الطلب للسيرفر الأصلي في server.js. القراءة (GET) ما بتاخدش قفل.
const crypto = require('crypto');

const DATABASE_URL = process.env.DATABASE_URL || '';
const usePg = !!DATABASE_URL;
// v145: لما السيرفر ده يبقى الكاتب الوحيد مفيش داعي لقفل مشترك في Neon (كان بيكلف رحلتين زيادة لكل كتابة).
const SINGLE_WRITER = process.env.SINGLE_WRITER === '1';
const INSTANCE_ID = crypto.randomBytes(8).toString('hex');
const LOCK_KEY = 'lock:db';
const LOCK_TTL_MS = 25000;

function neonEndpoint() {
  if (process.env.NEON_HTTP_ENDPOINT) return process.env.NEON_HTTP_ENDPOINT;
  return 'https://' + new URL(DATABASE_URL).host + '/sql';
}

async function neonQuery(query, params) {
  const r = await fetch(neonEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': DATABASE_URL },
    body: JSON.stringify({ query, params: params || [] })
  });
  if (!r.ok) throw new Error('neon http ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 200));
  return r.json();
}

async function acquireLock(waitMs) {
  const deadline = Date.now() + (waitMs || 6000);
  for (;;) {
    try {
      const d = await neonQuery(
        "INSERT INTO zar3a_store(k,v) VALUES($1, jsonb_build_object('owner',$2::text,'until',(extract(epoch from now())*1000)::bigint + $3::bigint)) " +
        "ON CONFLICT(k) DO UPDATE SET v = EXCLUDED.v " +
        "WHERE (zar3a_store.v->>'until')::bigint < (extract(epoch from now())*1000)::bigint RETURNING k",
        [LOCK_KEY, INSTANCE_ID, LOCK_TTL_MS]);
      if (d.rows && d.rows.length) return true;
    } catch (e) {
      // الجدول لسه ما اتعملش: نسيب الطلب يعدي، server.js هو اللي بيعمل الجدول
      if (/does not exist|42P01/i.test(String(e && e.message))) return false;
    }
    if (Date.now() > deadline) return false;
    await new Promise(r => setTimeout(r, 40 + Math.random() * 70));
  }
}

async function releaseLock() {
  try {
    await neonQuery("DELETE FROM zar3a_store WHERE k=$1 AND v->>'owner'=$2", [LOCK_KEY, INSTANCE_ID]);
  } catch (e) { /* القفل هيسقط لوحده بعد الـTTL */ }
}

const base = require('./server');

function isWriteRequest(req) {
  const method = req.method || 'GET';
  const url = req.url || '';
  if (method === 'GET' || method === 'HEAD') return false;
  if (!url.startsWith('/api/')) return false;
  // مسارات طويلة (ذكاء اصطناعي / ميديا) ما بتاخدش القفل عشان ما تعلّقش السيرفر التاني
  if (url.startsWith('/api/chat/media/') || url.startsWith('/api/houka') || url.startsWith('/api/diagnose')) return false;
  return true;
}

async function handler(req, res) {
  if (res && typeof res.setHeader === 'function') res.setHeader('X-Zar3a-Boot', SINGLE_WRITER ? 'v145-memory' : 'v139-lock');
  if (!usePg || SINGLE_WRITER || !isWriteRequest(req)) return base(req, res);
  let locked = false;
  try {
    locked = await acquireLock(6000);
    return await base(req, res);
  } finally {
    if (locked) await releaseLock();
  }
}

if (require.main === module) {
  const http = require('http');
  const PORT = process.env.PORT || 3000;
  http.createServer(handler).listen(PORT, () => console.log('زرعة شغالة على بورت ' + PORT));
}

module.exports = handler;
module.exports.handler = handler;
