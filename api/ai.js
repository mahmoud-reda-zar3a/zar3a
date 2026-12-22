// v148: بروكسي الذكاء الاصطناعي لحوكا — المفتاح ساكن في إعدادات Vercel بس
// السيرفر على Railway بينده المسار ده بدل ما ينده OpenRouter مباشرة.
// محمي بسِر مشترك (AI_PROXY_SECRET) عشان محدش يستخدمه كمزوّد مجاني مفتوح.
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

// موديلات مجانية متاحة على OpenRouter دلوقتي (اتراجعوا من /api/v1/models)
const CHAT_MODELS = [
  'z-ai/glm-5.3:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'google/gemma-4-31b-it:free'
];
const VISION_MODELS = [
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-31b-it:free',
  'particle-ai/particle-1:free'
];

function json(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method not allowed' });

  const secret = process.env.AI_PROXY_SECRET || '';
  if (!secret || String(req.headers['x-zar3a-ai'] || '') !== secret)
    return json(res, 403, { error: 'forbidden' });

  const key = process.env.OPENROUTER_API_KEY || '';
  if (!key) return json(res, 503, { error: 'NO_KEY' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || !Array.isArray(body.messages) || !body.messages.length)
    return json(res, 400, { error: 'bad request' });

  const vision = !!body.vision;
  const maxTokens = Math.min(Math.max(Number(body.maxTokens) || 1200, 16), 4000);
  const models = [...new Set((vision ? VISION_MODELS : CHAT_MODELS).filter(Boolean))];
  const errors = [];

  for (const model of models) {
    try {
      const r = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + key,
          'HTTP-Referer': 'https://zar3a-beige.vercel.app',
          'X-Title': 'Zar3a'
        },
        body: JSON.stringify({ model, messages: body.messages, temperature: 0.6, max_tokens: maxTokens })
      });
      if (!r.ok) {
        const t = await r.text().catch(() => '');
        errors.push({ model, status: r.status, error: t.slice(0, 300) });
        continue;
      }
      const d = await r.json().catch(() => ({}));
      const msg = (d.choices && d.choices[0] && d.choices[0].message) || {};
      const text = String(msg.content || '').trim();
      if (text) return json(res, 200, { reply: text, model });
      errors.push({ model, status: r.status, error: 'empty reply' });
    } catch (e) {
      errors.push({ model, status: 0, error: String((e && e.message) || e).slice(0, 300) });
    }
  }

  return json(res, 502, { error: 'all models failed', errors });
};
