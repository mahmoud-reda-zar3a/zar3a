// slack-events.js — Slack Events API endpoint for the zar3a server.
// Isolation contract:
//   * Zero dependencies (Node built-ins + global fetch only).
//   * Touches nothing outside the /slack/* paths; every other URL returns false
//     so the existing router keeps handling it exactly as before.
//   * Completely INERT unless SLACK_SIGNING_SECRET is set: handle() returns
//     false immediately and the server behaves as if this file did not exist.
//   * Never throws out of handle(): all errors are caught and logged.
const crypto = require('crypto');

const SIGNING_SECRET = process.env.SLACK_SIGNING_SECRET || '';
const BOT_TOKEN = process.env.SLACK_BOT_TOKEN || '';
const QUEUE_TOKEN = process.env.SLACK_QUEUE_TOKEN || '';
const ACK_TEXT = process.env.SLACK_ACK_TEXT || 'وصلت ✅ بارد عليك حالًا.';
const ACK_ON = process.env.SLACK_ACK !== '0';
const MAX_QUEUE = 200;
const MAX_SEEN = 500;
const MAX_BODY = 1024 * 1024;

const queue = [];           // pending inbound messages for the agent
const seen = new Set();     // event_id dedupe
let seq = 0;

function send(res, code, obj) {
  try {
    const body = JSON.stringify(obj);
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch (e) { try { res.end(); } catch (_) {} }
}

function readRaw(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('too big')); try { req.destroy(); } catch (_) {} }
      else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ba.length !== bb.length) return false;
  try { return crypto.timingSafeEqual(ba, bb); } catch (e) { return false; }
}

function verifySlack(req, raw) {
  const ts = req.headers['x-slack-request-timestamp'];
  const sig = req.headers['x-slack-signature'];
  if (!ts || !sig) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(ts)) > 60 * 5) return false;
  const base = 'v0:' + ts + ':' + raw;
  const mine = 'v0=' + crypto.createHmac('sha256', SIGNING_SECRET).update(base).digest('hex');
  return safeEqual(mine, sig);
}

async function postAck(msg) {
  if (!ACK_ON || !BOT_TOKEN) return;
  try {
    const body = new URLSearchParams({ channel: msg.channel, text: ACK_TEXT });
    if (msg.thread_ts || msg.ts) body.set('thread_ts', msg.thread_ts || msg.ts);
    await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + BOT_TOKEN, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
  } catch (e) { console.error('slack ack failed', e && e.message); }
}

function enqueue(ev) {
  seq += 1;
  const item = {
    id: 'q' + seq,
    event_id: ev.event_id || '',
    channel: ev.channel || '',
    channel_type: ev.channel_type || '',
    user: ev.user || '',
    text: ev.text || '',
    ts: ev.ts || '',
    thread_ts: ev.thread_ts || '',
    addressed: !!ev._addressed,
    received_at: Date.now()
  };
  queue.push(item);
  while (queue.length > MAX_QUEUE) queue.shift();
  return item;
}

async function handle(req, res) {
  try {
    if (!SIGNING_SECRET) return false;             // inert
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    if (!p.startsWith('/slack/')) return false;

    if (p === '/slack/health' && req.method === 'GET') {
      send(res, 200, { ok: true, queue: queue.length, ack: ACK_ON && !!BOT_TOKEN });
      return true;
    }

    if (p === '/slack/pending' && req.method === 'GET') {
      if (!QUEUE_TOKEN || !safeEqual(req.headers['x-slack-queue-token'], QUEUE_TOKEN)) {
        send(res, 401, { ok: false, error: 'unauthorized' });
        return true;
      }
      send(res, 200, { ok: true, count: queue.length, messages: queue });
      return true;
    }

    if (p === '/slack/ack' && req.method === 'POST') {
      if (!QUEUE_TOKEN || !safeEqual(req.headers['x-slack-queue-token'], QUEUE_TOKEN)) {
        send(res, 401, { ok: false, error: 'unauthorized' });
        return true;
      }
      const raw = await readRaw(req).catch(() => '');
      let ids = [];
      try { const b = JSON.parse(raw || '{}'); ids = Array.isArray(b.ids) ? b.ids : (b.id ? [b.id] : []); } catch (e) {}
      let removed = 0;
      for (const id of ids) {
        const i = queue.findIndex(m => m.id === id);
        if (i >= 0) { queue.splice(i, 1); removed += 1; }
      }
      send(res, 200, { ok: true, removed, left: queue.length });
      return true;
    }

    if (p === '/slack/events' && req.method === 'POST') {
      const raw = await readRaw(req).catch(() => '');
      if (!verifySlack(req, raw)) { send(res, 401, { ok: false, error: 'bad signature' }); return true; }
      let body = {};
      try { body = JSON.parse(raw || '{}'); } catch (e) { send(res, 400, { ok: false, error: 'bad json' }); return true; }

      if (body.type === 'url_verification') { send(res, 200, { challenge: body.challenge }); return true; }

      send(res, 200, { ok: true });   // answer Slack inside 3s, work after

      const ev = body.event || {};
      const id = body.event_id || ev.event_ts || '';
      if (id) {
        if (seen.has(id)) return true;
        seen.add(id);
        if (seen.size > MAX_SEEN) seen.delete(seen.values().next().value);
      }
      if (!ev.type) return true;
      if (ev.bot_id || ev.subtype === 'bot_message') return true;
      if (ev.subtype && ev.subtype !== 'thread_broadcast' && ev.subtype !== 'file_share') return true;
      const wanted = ev.type === 'app_mention' || ev.type === 'message';
      if (!wanted) return true;

      const BOT_ID = process.env.SLACK_BOT_USER_ID || 'U0D01MD68JE';
      const addressed = ev.channel_type === 'im' || ev.type === 'app_mention' || String(ev.text || '').includes('<@' + BOT_ID + '>');
      ev._addressed = addressed;
      enqueue(ev);
      if (addressed) postAck(ev).catch(() => {});
      return true;
    }

    send(res, 404, { ok: false, error: 'not found' });
    return true;
  } catch (e) {
    console.error('slack-events error', e && e.message);
    try { if (!res.headersSent) send(res, 500, { ok: false }); } catch (_) {}
    return true;
  }
}

module.exports = { handle };
