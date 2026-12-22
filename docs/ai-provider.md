# ذكاء حوكا — إزاي متظبط دلوقتي

آخر تحديث: ٢٢ ديسمبر ٢٠٢٦

## المزوّد الحالي

- **Google Gemini** عبر `GEMINI_API_KEY`، والمفتاح متسجل في إعدادات Railway للخدمة `zar3a`.
- الموديلات اللي السيرفر بيجربها بالترتيب (`GEMINI_MODELS` في `server.js`):
  `gemini-3.5-flash-lite` ثم `gemini-flash-lite-latest` ثم `gemini-3.5-flash` ثم `gemini-flash-latest`.
- أول موديل شغال بيرد. تقدر تغيّر الترتيب من متغير `GEMINI_MODEL` على Railway من غير كود.
- نفس المفتاح بيخدم حوكا في الشات وفي تشخيص صورة المحصول (`/api/diagnose`).

## ترتيب المحاولات في `callAI` و`callVision`

1. OpenRouter لو `OPENROUTER_API_KEY` موجود.
2. بروكسي Vercel لو `AI_PROXY_URL` موجود (دالة `api/ai.js`).
3. Groq لو `GROQ_API_KEY` موجود.
4. Gemini لو `GEMINI_API_KEY` موجود.

آخر واحد بيرد، ولو كلهم فشلوا المستخدم بيشوف رسالة ودودة فيها رقم الدعم بدل أي كود خطأ.

## عن دالة `api/ai.js`

دالة Vercel بتشتغل كبروكسي لـOpenRouter عشان المفتاح يفضل في إعدادات Vercel مش على Railway.
محمية بهيدر `x-zar3a-ai` اللي لازم يساوي `AI_PROXY_SECRET`، فمحدش يقدر يستخدمها كمزوّد مجاني مفتوح.

**حالة استخدامها دلوقتي: متوقفة.** مفتاح OpenRouter القديم رجع `401 User not found`، وموديلاته المجانية القديمة اتشالت من OpenRouter، فالتشغيل بقى على Gemini مباشرة. الدالة سايبة في الريبو عشان لو رجع مفتاح OpenRouter شغال، ومعاها `OPENROUTER_CHAT_MODELS` و`OPENROUTER_VISION_MODELS` محدّثين بموديلات مجانية موجودة فعلًا.

## ملاحظة صوت

ردود حوكا الصوتية بتحتاج مفتاح Gemini (`makeVoice49`). لو المفتاح مش موجود بترجع للصوت الأصلي في الموبايل.
