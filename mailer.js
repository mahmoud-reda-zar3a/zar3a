// زرعة — إرسال إيميلات الكود عبر SMTP مباشر (Gmail). صفر مكتبات: net / tls بس.
// الإعدادات من متغيرات البيئة فقط:
//   SMTP_USER (إجباري) SMTP_PASS (كلمة سر التطبيق، إجباري) MAIL_FROM_NAME (إجباري)
//   SMTP_HOST (افتراضي smtp.gmail.com) SMTP_PORT (افتراضي 465) MAIL_FROM_EMAIL (افتراضي SMTP_USER)
//   SMTP_SECURE / SMTP_STARTTLS للتحكم اليدوي (اختياري، للاختبار المحلي بس)
// مفيش أي كلمة سر ولا محتوى رسالة بيظهر في اللوج.
const net = require('net');
const tls = require('tls');
const crypto = require('crypto');

const SMTP_TIMEOUT_MS = 20000;

const env = k => String(process.env[k] || '').trim();
const truthy = v => /^(1|true|yes|on)$/i.test(String(v || '').trim());

// كلمة سر تطبيق جوجل بتتكتب أحيانًا «xxxx xxxx xxxx xxxx» — بنشيل المسافات كلها، ولازم تبقى ١٦ حرف
const appPassword = raw => String(raw || '').replace(/\s+/g, '');

function cfg() {
  const user = env('SMTP_USER');
  const pass = appPassword(env('SMTP_PASS'));
  const host = env('SMTP_HOST') || 'smtp.gmail.com';
  const port = Number(env('SMTP_PORT') || 465);
  const fromEmail = env('MAIL_FROM_EMAIL') || user;
  const fromName = env('MAIL_FROM_NAME') || 'زرعة';
  const secure = env('SMTP_SECURE') ? truthy(env('SMTP_SECURE')) : port === 465;
  const starttls = env('SMTP_STARTTLS') ? truthy(env('SMTP_STARTTLS')) : (!secure && port === 587);
  return { user, pass, host, port, fromEmail, fromName, secure, starttls };
}

function isConfigured() {
  const c = cfg();
  return !!(c.user && c.pass && c.fromEmail && c.fromName);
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
  const msgId = '<' + crypto.randomBytes(12).toString('hex') + '@zar3a.local>';
  return [
    'From: ' + headerText(o.fromName) + ' <' + o.fromEmail + '>',
    'To: <' + o.to + '>',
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

// ---------- عميل SMTP صغير ----------
function makeConn(sock) {
  let buf = '';
  let lines = [];
  const waiters = [];
  let closed = false;
  const failAll = err => { while (waiters.length) { const w = waiters.shift(); w.reject(err); } };
  sock.setEncoding('utf8');
  sock.on('data', d => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\r\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 2);
      lines.push(line);
      // آخر سطر في الرد بيبقى «250 نص» (مسافة بعد الكود)، والباقي «250-نص»
      if (/^\d{3}(?: |$)/.test(line)) {
        const resp = { code: Number(line.slice(0, 3)), text: line.slice(4), all: lines.slice() };
        lines = [];
        const w = waiters.shift();
        if (w) w.resolve(resp);
      }
    }
  });
  sock.on('error', e => { closed = true; failAll(new Error('SMTP: ' + (e.code || 'connection error'))); });
  sock.on('close', () => { closed = true; failAll(new Error('SMTP: connection closed')); });
  return {
    sock,
    read() { if (closed) return Promise.reject(new Error('SMTP: connection closed')); return new Promise((resolve, reject) => waiters.push({ resolve, reject })); },
    async cmd(line, expect) {
      sock.write(line + '\r\n');
      const r = await this.read();
      if (expect && r.code !== expect) throw Object.assign(new Error('SMTP ' + r.code), { smtpCode: r.code });
      return r;
    },
    async data(payload) {
      sock.write(payload + '\r\n.\r\n');
      const r = await this.read();
      if (r.code !== 250) throw Object.assign(new Error('SMTP ' + r.code), { smtpCode: r.code });
      return r;
    },
    close() { try { sock.end(); } catch (e) {} try { sock.destroy(); } catch (e) {} }
  };
}

function connect(c) {
  return new Promise((resolve, reject) => {
    const onErr = e => reject(new Error('SMTP: ' + (e.code || 'connection error')));
    let raw;
    if (c.secure) {
      raw = tls.connect({ host: c.host, port: c.port, servername: c.host }, () => resolve(raw));
      raw.once('error', onErr);
    } else {
      raw = net.connect({ host: c.host, port: c.port }, () => resolve(raw));
      raw.once('error', onErr);
    }
    raw.setTimeout(SMTP_TIMEOUT_MS, () => { try { raw.destroy(new Error('timeout')); } catch (e) {} });
    raw.once('timeout', () => reject(new Error('مزود الإيميل مردّش في الوقت')));
  });
}

function startTls(sock, host) {
  return new Promise((resolve, reject) => {
    const t = tls.connect({ socket: sock, servername: host }, () => resolve(t));
    t.once('error', e => reject(new Error('SMTP TLS: ' + (e.code || 'error'))));
  });
}

// بيبعت رسالة واحدة. بيرمي خطأ برسالة عربية قصيرة عند الفشل (من غير أي محتوى أو بيانات دخول).
async function sendMail(opts) {
  const o = opts || {};
  const c = cfg();
  if (!c.user || !c.pass) throw new Error('إرسال الإيميل مش متظبط على السيرفر');
  if (!validEmail(o.to)) throw new Error('إيميل المستلم مش صح');
  if (c.pass.length !== 16) throw new Error('كلمة سر التطبيق لازم ١٦ حرف بعد شيل المسافات');
  const payload = buildMime({
    fromName: c.fromName, fromEmail: normEmail(c.fromEmail), to: normEmail(o.to),
    subject: String(o.subject || 'زرعة'), text: String(o.text || ''), html: String(o.html || '')
  });
  // dot-stuffing: أي سطر بيبدأ بنقطة لازم نقطتين
  const stuffed = payload.split('\r\n').map(l => (l.startsWith('.') ? '.' + l : l)).join('\r\n');

  let conn = null;
  try {
    const sock = await connect(c);
    conn = makeConn(sock);
    let greeting = await conn.read();
    if (greeting.code !== 220) throw Object.assign(new Error('SMTP ' + greeting.code), { smtpCode: greeting.code });
    await conn.cmd('EHLO zar3a.local', 250);
    if (c.starttls) {
      await conn.cmd('STARTTLS', 220);
      conn.close();
      const t = await startTls(sock, c.host);
      conn = makeConn(t);
      await conn.cmd('EHLO zar3a.local', 250);
    }
    // AUTH LOGIN: اسم المستخدم بعدين كلمة السر، كل واحد base64
    await conn.cmd('AUTH LOGIN', 334);
    await conn.cmd(Buffer.from(c.user, 'utf8').toString('base64'), 334);
    const auth = await conn.cmd(Buffer.from(c.pass, 'utf8').toString('base64'), 235).catch(e => {
      if (e.smtpCode === 535 || e.smtpCode === 534) throw new Error('جوجل رفض كلمة سر التطبيق (535)');
      throw e;
    });
    void auth;
    await conn.cmd('MAIL FROM:<' + normEmail(c.fromEmail) + '>', 250);
    await conn.cmd('RCPT TO:<' + normEmail(o.to) + '>', 250);
    await conn.cmd('DATA', 354);
    await conn.data(stuffed);
    try { await conn.cmd('QUIT', 221); } catch (e) {}
    return { ok: true, messageId: (payload.match(/^Message-ID: (.+)$/m) || [])[1] || null };
  } catch (e) {
    const msg = String((e && e.message) || '');
    if (/^جوجل رفض/.test(msg)) throw new Error(msg);
    if (/SMTP 535|SMTP 534/.test(msg)) throw new Error('جوجل رفض كلمة سر التطبيق (535)');
    if (/timeout|مردّش/.test(msg)) throw new Error('مزود الإيميل مردّش في الوقت');
    if (/connection|ECONNREFUSED|ENOTFOUND|closed|EHOSTUNREACH/i.test(msg)) throw new Error('مش قادر أوصل لمزود الإيميل');
    if (/SMTP (\d{3})/.test(msg)) throw new Error('مزود الإيميل رفض الإرسال (' + msg.match(/SMTP (\d{3})/)[1] + ')');
    throw new Error('إرسال الإيميل فشل');
  } finally {
    if (conn) conn.close();
  }
}

async function sendCode(opts) {
  const o = opts || {};
  const minutes = Math.max(1, Number(o.minutes || 15));
  const kind = o.kind === 'recover' ? 'recover' : 'confirm';
  const subject = kind === 'recover' ? 'كود استعادة كلمة السر — زرعة' : 'كود تأكيد الجيميل — زرعة';
  return sendMail({ to: o.to, subject, html: codeHtml(o.code, minutes, kind), text: codeText(o.code, minutes, kind) });
}

module.exports = { isConfigured, maskEmail, normEmail, validEmail, sendMail, sendCode, codeHtml, codeText, buildMime, appPassword, cfg };
