// زرعة — إرسال إيميلات الكود عبر Gmail API (OAuth 2.0). صفر مكتبات: fetch بس.
// الإعدادات من متغيرات البيئة فقط:
//   GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET / GMAIL_REFRESH_TOKEN (إجباري)
//   MAIL_FROM_EMAIL (إجباري) / MAIL_FROM_NAME (إجباري)
//   GOOGLE_TOKEN_URL و GMAIL_API_BASE اختياريان (للاختبار المحلي بس).
// مفيش أي توكن ولا محتوى رسالة بيظهر في اللوج.
const crypto = require('crypto');

const TIMEOUT_MS = 20000;
const env = k => String(process.env[k] || '').trim();
const tokenUrl = () => env('GOOGLE_TOKEN_URL') || 'https://oauth2.googleapis.com/token';
const apiBase = () => (env('GMAIL_API_BASE') || 'https://gmail.googleapis.com').replace(/\/+$/, '');

function cfg() {
  return {
    clientId: env('GMAIL_CLIENT_ID'),
    clientSecret: env('GMAIL_CLIENT_SECRET'),
    refreshToken: env('GMAIL_REFRESH_TOKEN'),
    fromEmail: env('MAIL_FROM_EMAIL'),
    fromName: env('MAIL_FROM_NAME') || 'زرعة'
  };
}

function isConfigured() {
  const c = cfg();
  return !!(c.clientId && c.clientSecret && c.refreshToken && validEmail(c.fromEmail));
}

// تلميح الإيميل: أول حرفين وبعدها نقط مخفية، والدومين زي ما هو — mrda•••@gmail.com
function maskEmail(raw) {
  const s = String(raw || '').trim();
  const at = s.lastIndexOf('@');
  if (at < 1) return '';
  const local = s.slice(0, at), domain = s.slice(at + 1);
  const keep = local.length <= 2 ? 1 : 2;
  return local.slice(0, keep) + '•••@' + domain;
}

function normEmail(raw) { return String(raw == null ? '' : raw).trim().toLowerCase(); }
function validEmail(raw) {
  const s = normEmail(raw);
  if (!s || s.length > 120) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s);
}

function codeText(code, minutes, kind) {
  const title = kind === 'recover' ? 'استعادة كلمة السر' : 'تأكيد الجيميل';
  return 'زرعة\n' + title + '\n\nكودك: ' + code + '\n\nالكود صالح ' + minutes + ' دقيقة، وبيتستخدم مرة واحدة.\nلو ما طلبتوش، اتجاهل الرسالة دي وخلاص.\n';
}

function codeHtml(code, minutes, kind) {
  const title = kind === 'recover' ? 'استعادة كلمة السر' : 'تأكيد الجيميل';
  const safeCode = String(code).replace(/[^0-9]/g, '');
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;background:#f4f7f4;font-family:Tahoma,Arial,sans-serif;color:#12261c">' +
    '<div style="max-width:420px;margin:0 auto;padding:24px 18px">' +
    '<div style="background:#1e7a4d;color:#fff;border-radius:16px;padding:18px 20px">' +
    '<div style="font-size:20px;font-weight:700">زرعة 🌱</div>' +
    '<div style="opacity:.9;font-size:14px;margin-top:4px">' + title + '</div></div>' +
    '<div style="background:#fff;border-radius:16px;padding:20px;margin-top:12px;text-align:center">' +
    '<div style="font-size:14px;color:#5b6b62">كودك</div>' +
    '<div style="font-size:34px;font-weight:800;letter-spacing:8px;direction:ltr;margin:10px 0 6px">' + safeCode + '</div>' +
    '<div style="font-size:13px;color:#5b6b62;line-height:1.8">الكود صالح ' + minutes + ' دقيقة، وبيتستخدم مرة واحدة.<br>' +
    'لو ما طلبتوش، اتجاهل الرسالة دي وخلاص.</div></div>' +
    '<div style="text-align:center;font-size:12px;color:#7d8c84;margin-top:14px">زرعة — تطبيق المهندس الزراعي</div>' +
    '</div></body></html>';
}

// ---------- بناء الرسالة (MIME) ----------
const asciiOnly = s => /^[\x20-\x7e]*$/.test(s);
const headerText = s => asciiOnly(s) ? s : '=?UTF-8?B?' + Buffer.from(String(s), 'utf8').toString('base64') + '?=';
const b64lines = s => Buffer.from(String(s), 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n');

function buildMime(o) {
  const boundary = 'zr3a-' + crypto.randomBytes(12).toString('hex');
  const msgId = '<' + crypto.randomBytes(12).toString('hex') + '@' + (normEmail(o.fromEmail).split('@')[1] || 'zar3a.app') + '>';
  return [
    'From: ' + headerText(o.fromName) + ' <' + normEmail(o.fromEmail) + '>',
    'To: <' + normEmail(o.to) + '>',
    'Subject: ' + headerText(o.subject),
    'Date: ' + new Date().toUTCString(),
    'Message-ID: ' + msgId,
    'MIME-Version: 1.0',
    'Content-Type: multipart/alternative; boundary="' + boundary + '"',
    '',
    '--' + boundary,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64lines(o.text),
    '--' + boundary,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64lines(o.html),
    '--' + boundary + '--',
    ''
  ].join('\r\n');
}

const b64url = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// ---------- التوكن ----------
let tokenCache = { value: null, exp: 0 };
function resetTokenCache() { tokenCache = { value: null, exp: 0 }; }

async function accessToken(force) {
  if (!force && tokenCache.value && Date.now() < tokenCache.exp) return tokenCache.value;
  const c = cfg();
  if (!c.clientId || !c.clientSecret || !c.refreshToken) throw new Error('إرسال الإيميل مش متظبط على السيرفر');
  let r;
  try {
    r = await fetch(tokenUrl(), {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: c.clientId, client_secret: c.clientSecret,
        refresh_token: c.refreshToken, grant_type: 'refresh_token'
      }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch (e) {
    throw new Error(e && e.name === 'TimeoutError' ? 'جوجل مردّش في الوقت' : 'مش قادر أوصل لجوجل');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    resetTokenCache();
    if (j && j.error === 'invalid_grant') throw new Error('صلاحية إرسال الإيميل اتلغت، محتاج refresh token جديد');
    if (j && j.error === 'invalid_client') throw new Error('بيانات OAuth مش مقبولة عند جوجل (invalid_client)');
    throw new Error('مش قادر أجيب توكن الإرسال من جوجل (' + (j && j.error ? j.error : r.status) + ')');
  }
  const ttl = Math.max(30, Number(j.expires_in || 3600) - 60);
  tokenCache = { value: j.access_token, exp: Date.now() + ttl * 1000 };
  return tokenCache.value;
}

// ---------- الإرسال ----------
async function postSend(token, rawB64) {
  let r;
  try {
    r = await fetch(apiBase() + '/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ raw: rawB64 }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch (e) {
    throw new Error(e && e.name === 'TimeoutError' ? 'جوجل مردّش في الوقت' : 'مش قادر أوصل لجوجل');
  }
  const body = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok, body };
}

async function sendMail(opts) {
  const o = opts || {};
  if (!isConfigured()) throw new Error('إرسال الإيميل مش متظبط على السيرفر');
  if (!validEmail(o.to)) throw new Error('إيميل المستلم مش صح');
  const c = cfg();
  const mime = buildMime({
    fromName: c.fromName, fromEmail: c.fromEmail, to: normEmail(o.to),
    subject: String(o.subject || 'زرعة'), text: String(o.text || ''), html: String(o.html || '')
  });
  const raw = b64url(Buffer.from(mime, 'utf8'));
  const messageId = (mime.match(/^Message-ID: (.+)$/m) || [])[1] || null;

  let res = await postSend(await accessToken(false), raw);
  // توكن منتهي أو مرفوض: نجيب واحد جديد ونحاول مرة واحدة بس
  if (res.status === 401) res = await postSend(await accessToken(true), raw);
  if (res.ok) return { ok: true, messageId: (res.body && res.body.id) || messageId, gmailId: res.body && res.body.id || null };

  const gErr = res.body && res.body.error;
  const reason = (gErr && gErr.status) || '';
  if (res.status === 429) throw new Error('جوجل رفض الإرسال مؤقتًا (429)');
  if (res.status === 403) throw new Error('جوجل رفض الإرسال (403) — راجع صلاحية gmail.send');
  if (res.status >= 500) throw new Error('جوجل عنده مشكلة مؤقتة (' + res.status + ')');
  throw new Error('جوجل رفض الرسالة (' + (reason || res.status) + ')');
}

async function sendCode(opts) {
  const o = opts || {};
  const minutes = Math.max(1, Number(o.minutes || 15));
  const kind = o.kind === 'recover' ? 'recover' : 'confirm';
  const subject = kind === 'recover' ? 'كود استعادة كلمة السر — زرعة' : 'كود تأكيد الجيميل — زرعة';
  return sendMail({ to: o.to, subject, html: codeHtml(o.code, minutes, kind), text: codeText(o.code, minutes, kind) });
}

module.exports = {
  isConfigured, maskEmail, normEmail, validEmail, sendMail, sendCode, codeHtml, codeText,
  buildMime, accessToken, resetTokenCache, cfg, b64url
};
