// زرعة — نسخة احتياطية مشفّرة بره السيرفر (تيليجرام). صفر مكتبات: crypto + zlib + fetch بس.
// المفتاح والتوكن من متغيرات البيئة فقط (BACKUP_KEY / TG_BACKUP_BOT_TOKEN / TG_BACKUP_CHAT_ID).
// مفيش أي بيانات مستخدمين في اسم الملف ولا في كابشن الرسالة: تاريخ وأحجام وبصمة بس.
const crypto = require('crypto');
const zlib = require('zlib');

const MAGIC = 'ZR3A1';
const MAX_UPLOAD_BYTES = 45 * 1024 * 1024; // حد أمان تحت سقف تيليجرام (٥٠ ميجا)

const envStr = k => String(process.env[k] || '').trim();
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

// v163: BACKUP_KEY يقبل شكلين — مفتاح base64 (٣٢ بايت) أو كلمة سر قوية بتشتق منها نفس الـ٣٢ بايت.
// الاشتقاق: PBKDF2-HMAC-SHA256 بعدد دورات ثابت + salt ثابت ومكتوب هنا مع رقم إصدار،
// عشان أي نسخة تتفتح في أي وقت على أي سيرفر. متغيّرش السالت ولا الدورات بعد كده أبدًا.
const KDF_VERSION = 'zar3a-backup-v1';
const KDF_SALT = 'zar3a-backup-v1|pbkdf2-sha256|salt|f3c1a9d84b7e2056';
const KDF_ITERATIONS = 200000;
const KDF_MIN_PASSPHRASE = 12;

let keyCache = null; // { raw, key, mode }

// بيرجّع { key: Buffer(32), mode: 'base64' | 'passphrase' } من غير ما يطبع القيمة أبدًا
function keyInfo() {
  const raw = envStr('BACKUP_KEY');
  if (!raw) throw new Error('BACKUP_KEY مش متظبط');
  if (keyCache && keyCache.raw === raw) return keyCache;
  let out;
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(raw) && raw.length === 44) {
    const buf = Buffer.from(raw, 'base64');
    if (buf.length === 32) out = { raw, key: buf, mode: 'base64' };
  }
  if (!out) {
    if (raw.length < KDF_MIN_PASSPHRASE)
      throw new Error('BACKUP_KEY كلمة سر قصيرة — لازم ' + KDF_MIN_PASSPHRASE + ' حرف على الأقل، أو مفتاح base64 ٤٤ حرف');
    const key = crypto.pbkdf2Sync(Buffer.from(raw, 'utf8'), Buffer.from(KDF_SALT, 'utf8'), KDF_ITERATIONS, 32, 'sha256');
    out = { raw, key, mode: 'passphrase' };
  }
  keyCache = out;
  return out;
}

// سطر واحد في اللوج بيقول الطريقة بس، من غير أي جزء من القيمة
function keyMode() {
  const i = keyInfo();
  return i.mode === 'base64'
    ? 'BACKUP_KEY: base64 32-byte key'
    : 'BACKUP_KEY: passphrase mode (' + KDF_VERSION + ', pbkdf2-sha256, ' + KDF_ITERATIONS + ' rounds)';
}

function keyBuf() {
  return keyInfo().key;
}

// الصيغة: ZR3A1 | IV(12) | tag(16) | ciphertext
function encrypt(plain) {
  const key = keyBuf();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([Buffer.from(MAGIC, 'latin1'), iv, cipher.getAuthTag(), body]);
}

function decrypt(enc) {
  const key = keyBuf();
  const buf = Buffer.from(enc);
  if (buf.length < 33 || buf.subarray(0, MAGIC.length).toString('latin1') !== MAGIC)
    throw new Error('الملف مش بصيغة نسخ زرعة');
  const iv = buf.subarray(5, 17), tag = buf.subarray(17, 33), body = buf.subarray(33);
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]);
}

function stamp(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function stampTime(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return stamp(d) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function fmtSize(n) {
  const b = Number(n) || 0;
  if (b >= 1024 * 1024) return (b / 1048576).toFixed(2) + ' ميجا';
  if (b >= 1024) return (b / 1024).toFixed(0) + ' كيلو';
  return b + ' بايت';
}

// كابشن الرسالة: تاريخ + أحجام + بصمة. مفيش أي بيانات عن المستخدمين.
function buildCaption(encBuf, plainBuf, when = new Date()) {
  return 'نسخة زرعة — ' + stampTime(when) + ' EET\n' +
    'الأصلي: ' + fmtSize(plainBuf.length) + '\n' +
    'المشفّر: ' + fmtSize(encBuf.length) + '\n' +
    'SHA-256: ' + sha256(encBuf);
}

function fileName(when = new Date()) { return 'zar3a-' + stamp(when) + '.json.gz.enc'; }

function tgUrl(method) {
  const token = envStr('TG_BACKUP_BOT_TOKEN');
  if (!token) throw new Error('TG_BACKUP_BOT_TOKEN مش متظبط');
  return 'https://api.telegram.org/bot' + token + '/' + method;
}

async function tgJson(method, payload) {
  const r = await fetch(tgUrl(method), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  });
  const j = await r.json().catch(() => ({}));
  if (!j || !j.ok) throw new Error('تيليجرام: ' + ((j && j.description) || ('HTTP ' + r.status)));
  return j.result;
}

async function tgSendDocument(buf, name, caption) {
  const chatId = envStr('TG_BACKUP_CHAT_ID');
  if (!chatId) throw new Error('TG_BACKUP_CHAT_ID مش متظبط');
  const fd = new FormData();
  fd.append('chat_id', chatId);
  fd.append('caption', caption);
  fd.append('disable_content_type_detection', 'true');
  fd.append('document', new Blob([buf], { type: 'application/octet-stream' }), name);
  const r = await fetch(tgUrl('sendDocument'), { method: 'POST', body: fd });
  const j = await r.json().catch(() => ({}));
  if (!j || !j.ok) throw new Error('تيليجرام: ' + ((j && j.description) || ('HTTP ' + r.status)));
  return j.result;
}

// القنوات اللي البوت شايفها في تحديثاته (عشان نطلع آي دي القناة من غير أي بوت خارجي)
async function listChannels() {
  const updates = await tgJson('getUpdates', { limit: 100, allowed_updates: ['channel_post', 'my_chat_member', 'message'] });
  const seen = new Map();
  for (const u of updates || []) {
    for (const k of ['channel_post', 'message', 'my_chat_member', 'edited_channel_post']) {
      const chat = u && u[k] && (u[k].chat || (u[k].chat && u[k].chat.id ? u[k].chat : null));
      if (chat && chat.id) seen.set(chat.id, { id: String(chat.id), title: chat.title || chat.username || '', type: chat.type || '' });
    }
  }
  return { count: seen.size, channels: [...seen.values()], updates: (updates || []).length };
}

function pickLatestBackup(updates) {
  let best = null;
  for (const u of updates || []) {
    for (const k of ['channel_post', 'message']) {
      const m = u && u[k];
      const d = m && m.document;
      if (!d || !d.file_name) continue;
      if (!/^zar3a-\d{4}-\d{2}-\d{2}\.json\.gz\.enc$/.test(d.file_name)) continue;
      const at = Number(m.date || 0);
      if (!best || at >= best.at) best = { fileId: d.file_id, name: d.file_name, size: Number(d.file_size || 0), at, caption: m.caption || '', messageId: m.message_id };
    }
  }
  return best;
}

async function tgDownload(fileId) {
  const f = await tgJson('getFile', { file_id: fileId });
  const path = f && f.file_path;
  if (!path) throw new Error('تيليجرام مارجّعش مسار الملف');
  const token = envStr('TG_BACKUP_BOT_TOKEN');
  const r = await fetch('https://api.telegram.org/file/bot' + token + '/' + path);
  if (!r.ok) throw new Error('تنزيل النسخة فشل: HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  return { buf, filePath: path };
}

// تشغيل نسخة واحدة: يقرا ملف البيانات، يضغط، يشفر، يرفع. ما بيمسحش أي رسالة.
async function runOnce(opts) {
  const o = opts || {};
  const started = Date.now();
  const fs = require('fs');
  const path = o.dataFile || process.env.DATA_FILE;
  if (!path) throw new Error('DATA_FILE مش معروف');
  const plain = await fs.promises.readFile(path);
  const gz = zlib.gzipSync(plain, { level: 9 });
  const enc = encrypt(gz);
  if (enc.length > MAX_UPLOAD_BYTES)
    throw new Error('الملف المشفّر ' + fmtSize(enc.length) + ' أكبر من سقف الرفع الآمن (' + fmtSize(MAX_UPLOAD_BYTES) + ')');
  const name = fileName();
  const caption = buildCaption(enc, plain);
  const msg = await tgSendDocument(enc, name, caption);
  // v165: بنحتفظ بالـfile_id اللي تيليجرام بيرجّعه، لأن البوت مش بيوصله تحديث عن رسالته هو،
  // فتجربة الاستعادة مكانتش بتلاقي النسخ من getUpdates. بالـfile_id بتنزّل النسخة مباشرة.
  const doc = (msg && msg.document) || {};
  return {
    ok: true,
    at: Date.now(),
    fileName: name,
    plainBytes: plain.length,
    gzBytes: gz.length,
    encBytes: enc.length,
    sha256: sha256(enc),
    messageId: msg && msg.message_id,
    fileId: doc.file_id || null,
    caption,
    chatTitle: msg && msg.chat && (msg.chat.title || msg.chat.username),
    ms: Date.now() - started
  };
}

// تجربة استعادة كاملة على السيرفر: تنزيل آخر نسخة من القناة، فك تشفير، فك ضغط، تحقق، وقياس الوقت.
// ما بتلمسش الداتا الحية ولا بتكتب أي حاجة على الديسك.
async function restoreTest(opts) {
  const o = opts || {};
  const t0 = Date.now();
  let latest = null, source = 'fileId';
  if (o.fileId) {
    // المسار الأساسي: ملف معروف من الرفع نفسه (البوت مش بيستقبل تحديث عن رسالته هو)
    latest = { fileId: String(o.fileId), name: o.fileName || 'zar3a-backup', size: Number(o.size || 0),
      at: o.at ? Math.floor(Number(o.at) / 1000) : Math.floor(Date.now() / 1000), caption: o.caption || '', messageId: o.messageId || null };
  } else {
    source = 'updates';
    const updates = await tgJson('getUpdates', { limit: 100, allowed_updates: ['channel_post', 'message'] });
    latest = pickLatestBackup(updates);
  }
  const t1 = Date.now();
  if (!latest) throw new Error('مفيش أي نسخة زرعة معروفة (مفيش file_id محفوظ ومفيش نسخة في تحديثات البوت)');
  const dl = await tgDownload(latest.fileId);
  const t2 = Date.now();
  const encBuf = dl.buf;
  const gotSha = sha256(encBuf);
  const plain = decrypt(encBuf);
  const t3 = Date.now();
  const gz = zlib.gunzipSync(plain);
  const t4 = Date.now();
  const text = gz.toString('utf8');
  const parsed = JSON.parse(text);
  const t5 = Date.now();
  const users = Array.isArray(parsed.users) ? parsed.users.length : 0;
  const chats = Array.isArray(parsed.chats) ? parsed.chats.length : 0;
  const friends = Array.isArray(parsed.friends) ? parsed.friends.length : 0;
  const captionSha = (/SHA-256:\s*([0-9a-f]{64})/i.exec(latest.caption || '') || [])[1] || null;
  return {
    ok: true,
    file: latest.name,
    messageAt: new Date(latest.at * 1000).toISOString(),
    telegramBytes: latest.size,
    downloadedBytes: encBuf.length,
    sizeMatchesTelegram: !latest.size || latest.size === encBuf.length,
    sha256: gotSha,
    captionSha256: captionSha,
    shaMatchesCaption: captionSha ? captionSha === gotSha : null,
    source,
    expectedSha256: o.sha256 || null,
    shaMatchesExpected: o.sha256 ? String(o.sha256).toLowerCase() === gotSha : null,
    messageId: latest.messageId || null,
    plainBytes: plain.length,
    jsonBytes: gz.length,
    users, chats, friends,
    hasUsersArray: Array.isArray(parsed.users),
    ms: { fetchUpdates: t1 - t0, download: t2 - t1, decrypt: t3 - t2, gunzip: t4 - t3, parse: t5 - t4, total: t5 - t0 }
  };
}

module.exports = { encrypt, decrypt, sha256, buildCaption, fileName, fmtSize, listChannels, pickLatestBackup, runOnce, restoreTest, tgSendDocument,
  keyMode, keyInfo, KDF_VERSION, KDF_SALT, KDF_ITERATIONS, KDF_MIN_PASSPHRASE };
