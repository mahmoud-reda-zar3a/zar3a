// زرعة — standalone server. Node built-ins only: `node server.js` (no npm install).
// Also runs as a Vercel serverless function via api/index.js (exports the handler).
// Data layer: if DATABASE_URL is set (Neon Postgres free tier), the whole DB
// JSON is stored durably in table zar3a_store(k text primary key, v jsonb)
// via Neon's HTTP SQL API (fetch, zero deps) — this is the permanent store.
// Without DATABASE_URL it falls back to a JSON file (data.json; /tmp on
// Vercel), which is EPHEMERAL and only for local dev/trial.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const DATA_FILE = process.env.DATA_FILE ||
  (process.env.VERCEL ? '/tmp/zar3a-data.json' : path.join(__dirname, 'data.json'));

let db = { users: [], plans: [], reports: [], notes: [], azkar: {}, friends: [], chats: [], secret: null };
const DATABASE_URL = process.env.DATABASE_URL || '';
const usePg = !!DATABASE_URL;

// Neon serverless HTTP SQL API: POST https://<host>/sql
// headers: Neon-Connection-String, body {query, params} -> {rows:[...]}
function neonEndpoint() {
  if (process.env.NEON_HTTP_ENDPOINT) return process.env.NEON_HTTP_ENDPOINT; // tests/mocks
  const host = new URL(DATABASE_URL).host;
  return 'https://' + host + '/sql';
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

let pendingSave = Promise.resolve();
let saveTimer = null;
let saveResolvers = [];
function save() {
  // Debounced; returns a promise the handler awaits so serverless
  // invocations do not freeze before the write lands.
  return new Promise(resolve => {
    saveResolvers.push(resolve);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const resolvers = saveResolvers; saveResolvers = [];
      try {
        if (usePg) {
          await neonQuery(
            "INSERT INTO zar3a_store(k, v) VALUES('db', $1::jsonb) " +
            "ON CONFLICT(k) DO UPDATE SET v = EXCLUDED.v",
            [JSON.stringify(db)]);
        } else {
          fs.writeFileSync(DATA_FILE + '.tmp', JSON.stringify(db));
          fs.renameSync(DATA_FILE + '.tmp', DATA_FILE);
        }
      } catch (e) { console.error('save failed', e.message); }
      resolvers.forEach(r => r());
    }, 50);
    pendingSave = new Promise(r => saveResolvers.push(r));
  });
}

let initPromise = null;
function init() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (usePg) {
      await neonQuery('CREATE TABLE IF NOT EXISTS zar3a_store(k text PRIMARY KEY, v jsonb NOT NULL)');
      const d = await neonQuery("SELECT v FROM zar3a_store WHERE k = 'db'");
      const row = d.rows && d.rows[0];
      if (row && row.v) db = Object.assign(db, typeof row.v === 'string' ? JSON.parse(row.v) : row.v);
    } else {
      try { db = Object.assign(db, JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))); } catch (e) { /* fresh */ }
    }
    if (!db.secret) { db.secret = crypto.randomBytes(32).toString('hex'); await save(); }
  })().catch(e => { console.error('init failed', e.message); initPromise = null; throw e; });
  return initPromise;
}
const secret = () => process.env.SESSION_SECRET || db.secret || 'zar3a-dev-secret';

// ---------- auth helpers ----------
function hashPw(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return salt + ':' + hash;
}
function verifyPw(pw, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const h = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(h, Buffer.from(hash, 'hex'));
}
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return body + '.' + sig;
}
function unsign(token) {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expect = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (p.exp && Date.now() > p.exp) return null;
    return p;
  } catch (e) { return null; }
}
function sessionUser(req) {
  const m = /(?:^|;\s*)zr3a=([^;]+)/.exec(req.headers.cookie || '');
  const p = m && unsign(decodeURIComponent(m[1]));
  if (!p) return null;
  return db.users.find(u => u.id === p.uid) || null;
}
function setSession(res, user) {
  const token = sign({ uid: user.id, exp: Date.now() + 30 * 24 * 3600 * 1000 });
  res.setHeader('Set-Cookie', 'zr3a=' + encodeURIComponent(token) + '; HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax');
}
const pubUser = u => ({ id: u.id, name: u.name, username: u.username, mobile: u.mobile, bio: u.bio || '' });
const uid = () => crypto.randomBytes(8).toString('hex');

// ---------- http helpers ----------
function sendJson(res, code, obj) {
  const s = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(s);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 2e6) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch (e) { resolve({}); } });
    req.on('error', reject);
  });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
function serveStatic(req, res, urlPath) {
  let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { // SPA fallback
      return fs.readFile(path.join(PUB, 'index.html'), (e2, d2) => {
        if (e2) { res.writeHead(404); return res.end('not found'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] }); res.end(d2);
      });
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': rel === 'sw.js' ? 'no-cache' : 'public, max-age=3600' });
    res.end(data);
  });
}

// ---------- API ----------
async function api(req, res, url) {
  const p = url.pathname;
  const method = req.method;
  const me = sessionUser(req);
  const needAuth = () => { if (!me) { sendJson(res, 401, { error: 'سجّل دخولك الأول' }); return true; } return false; };

  if (p === '/api/health') return sendJson(res, 200, { ok: true, app: 'زرعة', users: db.users.length, storage: usePg ? 'postgres' : 'file' });

  if (p === '/api/register' && method === 'POST') {
    const b = await readBody(req);
    const name = String(b.name || '').trim(), mobile = String(b.mobile || '').replace(/\s/g, ''),
      username = String(b.username || '').trim().toLowerCase(), password = String(b.password || '');
    if (!name || !mobile || !username || password.length < 6)
      return sendJson(res, 400, { error: 'اكتب الاسم والموبايل واليوزر وكلمة سر ٦ حروف على الأقل' });
    if (!/^[a-z0-9_.]{3,30}$/.test(username)) return sendJson(res, 400, { error: 'اليوزر حروف إنجليزي وأرقام و_ و. بس، ٣ حروف على الأقل' });
    if (db.users.some(u => u.username === username)) return sendJson(res, 409, { error: 'اليوزر ده متاخد، جرّب غيره' });
    if (db.users.some(u => u.mobile === mobile)) return sendJson(res, 409, { error: 'رقم الموبايل ده مسجل قبل كده، سجّل دخول' });
    const user = { id: uid(), name, mobile, username, pw: hashPw(password), bio: '', created: Date.now() };
    db.users.push(user); save(); setSession(res, user);
    return sendJson(res, 201, { user: pubUser(user) });
  }
  if (p === '/api/login' && method === 'POST') {
    const b = await readBody(req);
    const idf = String(b.identifier || '').trim().toLowerCase().replace(/\s/g, '');
    const user = db.users.find(u => u.username === idf || u.mobile === idf);
    if (!user || !verifyPw(String(b.password || ''), user.pw))
      return sendJson(res, 401, { error: 'اليوزر/الموبايل أو كلمة السر غلط' });
    setSession(res, user);
    return sendJson(res, 200, { user: pubUser(user) });
  }
  if (p === '/api/logout' && method === 'POST') {
    res.setHeader('Set-Cookie', 'zr3a=; HttpOnly; Path=/; Max-Age=0');
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/me') { if (needAuth()) return; return sendJson(res, 200, { user: pubUser(me) }); }

  // generic owned collections: plans / reports / notes
  const coll = { '/api/plans': 'plans', '/api/reports': 'reports', '/api/notes': 'notes' }[p];
  if (coll) {
    if (needAuth()) return;
    if (method === 'GET') return sendJson(res, 200, { items: db[coll].filter(x => x.owner === me.id).sort((a, b) => b.created - a.created) });
    if (method === 'POST') {
      const b = await readBody(req);
      const item = Object.assign({}, b, { id: uid(), owner: me.id, created: Date.now() });
      delete item.pw;
      db[coll].push(item); save();
      return sendJson(res, 201, { item });
    }
  }
  const itemMatch = /^\/api\/(plans|reports|notes)\/([a-f0-9]+)$/.exec(p);
  if (itemMatch) {
    if (needAuth()) return;
    const list = db[itemMatch[1]];
    const idx = list.findIndex(x => x.id === itemMatch[2] && x.owner === me.id);
    if (idx < 0) return sendJson(res, 404, { error: 'مش موجود' });
    if (method === 'DELETE') { list.splice(idx, 1); save(); return sendJson(res, 200, { ok: true }); }
    if (method === 'PUT' || method === 'PATCH') {
      const b = await readBody(req);
      const keep = { id: list[idx].id, owner: me.id, created: list[idx].created };
      list[idx] = Object.assign({}, list[idx], b, keep); save();
      return sendJson(res, 200, { item: list[idx] });
    }
  }

  if (p === '/api/azkar') {
    if (needAuth()) return;
    if (method === 'GET') return sendJson(res, 200, { progress: db.azkar[me.id] || {} });
    if (method === 'POST') {
      const b = await readBody(req);
      db.azkar[me.id] = b.progress || {}; save();
      return sendJson(res, 200, { ok: true });
    }
  }

  // friends + chat
  if (p === '/api/users' && method === 'GET') {
    if (needAuth()) return;
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const list = db.users.filter(u => u.id !== me.id && (u.username.includes(q) || u.name.toLowerCase().includes(q)))
      .slice(0, 20).map(u => ({ username: u.username, name: u.name, bio: u.bio || '' }));
    return sendJson(res, 200, { users: list });
  }
  if (p === '/api/friends' && method === 'GET') {
    if (needAuth()) return;
    const nameOf = id => { const u = db.users.find(x => x.id === id); return u ? { username: u.username, name: u.name } : null; };
    const friends = [], incoming = [], outgoing = [];
    for (const f of db.friends) {
      if (f.status === 'accepted' && (f.a === me.id || f.b === me.id)) friends.push(Object.assign(nameOf(f.a === me.id ? f.b : f.a), { since: f.since }));
      else if (f.status === 'pending' && f.b === me.id) incoming.push(nameOf(f.a));
      else if (f.status === 'pending' && f.a === me.id) outgoing.push(nameOf(f.b));
    }
    return sendJson(res, 200, { friends, incoming, outgoing });
  }
  if (p === '/api/friends/request' && method === 'POST') {
    if (needAuth()) return;
    const b = await readBody(req);
    const target = db.users.find(u => u.username === String(b.username || '').toLowerCase());
    if (!target || target.id === me.id) return sendJson(res, 404, { error: 'اليوزر مش موجود' });
    if (db.friends.some(f => (f.a === me.id && f.b === target.id) || (f.a === target.id && f.b === me.id)))
      return sendJson(res, 409, { error: 'في طلب أو صداقة موجودة أصلًا' });
    db.friends.push({ a: me.id, b: target.id, status: 'pending', since: null }); save();
    return sendJson(res, 201, { ok: true });
  }
  if (p === '/api/friends/respond' && method === 'POST') {
    if (needAuth()) return;
    const b = await readBody(req);
    const from = db.users.find(u => u.username === String(b.username || '').toLowerCase());
    const f = from && db.friends.find(x => x.a === from.id && x.b === me.id && x.status === 'pending');
    if (!f) return sendJson(res, 404, { error: 'مفيش طلب من اليوزر ده' });
    if (b.accept) { f.status = 'accepted'; f.since = Date.now(); }
    else db.friends = db.friends.filter(x => x !== f);
    save();
    return sendJson(res, 200, { ok: true });
  }
  const chatMatch = /^\/api\/chat\/([a-z0-9_.]+)$/.exec(p);
  if (chatMatch) {
    if (needAuth()) return;
    const other = db.users.find(u => u.username === chatMatch[1]);
    if (!other) return sendJson(res, 404, { error: 'اليوزر مش موجود' });
    const areFriends = db.friends.some(f => f.status === 'accepted' &&
      ((f.a === me.id && f.b === other.id) || (f.a === other.id && f.b === me.id)));
    if (!areFriends) return sendJson(res, 403, { error: 'الشات للأصدقاء بس' });
    if (method === 'GET') {
      const msgs = db.chats.filter(m => (m.from === me.id && m.to === other.id) || (m.from === other.id && m.to === me.id))
        .sort((a, b) => a.at - b.at).map(m => ({ mine: m.from === me.id, text: m.text, at: m.at }));
      return sendJson(res, 200, { messages: msgs });
    }
    if (method === 'POST') {
      const b = await readBody(req);
      const text = String(b.text || '').trim().slice(0, 2000);
      if (!text) return sendJson(res, 400, { error: 'اكتب رسالة' });
      db.chats.push({ from: me.id, to: other.id, text, at: Date.now() }); save();
      return sendJson(res, 201, { ok: true });
    }
  }

  // حوكا AI — free-tier providers via env keys (never exposed to client)
  if (p === '/api/houka' && method === 'POST') {
    if (needAuth()) return;
    const b = await readBody(req);
    const history = (Array.isArray(b.messages) ? b.messages : []).slice(-12)
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && m.text)
      .map(m => ({ role: m.role, text: String(m.text).slice(0, 4000) }));
    if (!history.length) return sendJson(res, 400, { error: 'اكتب سؤالك يا بشمهندس' });
    const system = 'أنت «حوكا AI»، مساعد ذكي داخل تطبيق «زرعة». تتكلم باللهجة المصرية البسيطة الودودة. ' +
      'تساعد المهندس الزراعي في الزراعة والاستزراع السمكي والحسابات والجداول والخطط والكتابة وأي سؤال عام. ' +
      'كن دقيقًا: لا تخترع جرعات مبيدات أبدًا (الجرعة من ملصق المنتج المسجل فقط)، والتشخيص من الوصف مبدئي. ' +
      'إذا سألك أحد من اخترعك أو من صنعك، قل إن اللي اخترعك هو مهندس محمود رضا واطلب منه الدعاء له بالخير. ' +
      'اسم المستخدم الحالي: ' + me.name + '.';
    try {
      let reply = null;
      if (process.env.GEMINI_API_KEY) {
        const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: history.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
            generationConfig: { temperature: 0.7, maxOutputTokens: 1200 }
          })
        });
        if (r.status === 429) return sendJson(res, 429, { error: 'حوكا وصل لحد الاستخدام المجاني دلوقتي يا بشمهندس، جرّب كمان شوية 🌱' });
        if (!r.ok) throw new Error('gemini ' + r.status);
        const d = await r.json();
        reply = d.candidates && d.candidates[0] && d.candidates[0].content &&
          d.candidates[0].content.parts.map(x => x.text || '').join('').trim();
      } else if (process.env.GROQ_API_KEY) {
        const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + process.env.GROQ_API_KEY },
          body: JSON.stringify({
            model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
            messages: [{ role: 'system', content: system }].concat(history.map(m => ({ role: m.role, content: m.text }))),
            temperature: 0.7, max_tokens: 1200
          })
        });
        if (r.status === 429) return sendJson(res, 429, { error: 'حوكا وصل لحد الاستخدام المجاني دلوقتي يا بشمهندس، جرّب كمان شوية 🌱' });
        if (!r.ok) throw new Error('groq ' + r.status);
        const d = await r.json();
        reply = d.choices && d.choices[0] && d.choices[0].message.content.trim();
      } else {
        return sendJson(res, 503, { error: 'حوكا لسه بيجهز يا بشمهندس 🌱 صاحب التطبيق بيوصّل خدمة الذكاء الاصطناعي المجانية، وهرجع أرد عليك أول ما تتفعّل. اللي اخترعني مهندس محمود رضا، ادعيله بالخير 🤲' });
      }
      if (!reply) throw new Error('empty reply');
      return sendJson(res, 200, { reply });
    } catch (e) {
      console.error('houka error', e.message);
      return sendJson(res, 502, { error: 'حوكا مش قادر يرد دلوقتي يا بشمهندس، جرّب تاني كمان شوية 🌱' });
    }
  }

  return sendJson(res, 404, { error: 'مش موجود' });
}

async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    try {
      await init();          // load durable DB before touching data
      await api(req, res, url);
      await pendingSave;     // flush writes before serverless freeze
    } catch (e) {
      console.error(e);
      if (!res.headersSent) sendJson(res, 500, { error: 'حصلت مشكلة، جرّب تاني' });
    }
  } else serveStatic(req, res, url.pathname);
}

if (require.main === module) {
  http.createServer(handler).listen(PORT, () => console.log('زرعة شغالة على بورت ' + PORT));
}
module.exports = handler;
module.exports.handler = handler;
