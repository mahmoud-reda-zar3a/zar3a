# زرعة 🌱 — تطبيق المهندس الزراعي

نسخة مستقلة قابلة للنشر من تطبيق «زرعة» (من تطوير مهندس محمود رضا).
Node.js بلا أي مكتبات خارجية: `node server.js` ويشتغل على طول.

## التشغيل محليًا
```bash
node server.js          # http://localhost:3000
PORT=8080 node server.js
```

## النشر على Vercel (Hobby — مجاني ومن غير كارت) ⭐ الطريق الحالي
Render بقى بيطلب كارت حتى للخطة المجانية، فالنشر الأساسي دلوقتي على Vercel:
1. ادخل [vercel.com](https://vercel.com) واعمل حساب (Continue with GitHub بنفس
   حساب `mahmoud-reda-zar3a` أسهل).
2. **Add New → Project** واختر ريبو `mahmoud-reda-zar3a/zar3a` ودوس **Import**.
3. الإعدادات: **Framework Preset: Other**، وسيب Build Command وOutput Directory
   فاضيين (مفيش بناء — `vercel.json` بيوجّه كل المسارات لدالة `api/index.js`،
   والملفات الثابتة في `public/` بتتقدم من جذر الموقع: `/manifest.json`
   و`/sw.js` والأيقونات زي ما الـPWA متوقعها).
4. قبل **Deploy** (أو بعده من **Settings → Environment Variables**) ضيف:
   - `OPENROUTER_API_KEY` أو `GEMINI_API_KEY` أو `GROQ_API_KEY` (لحوكا — شوف تحت)
   - `VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY` + `VAPID_SUBJECT` (إشعارات الشاشة Web Push — شوف تحت)
   - `SESSION_SECRET` (أي نص سري طويل — **مهم على Vercel** عشان الجلسات
     ما تبوظش لما البيانات المؤقتة تتصفر)
   - `DATABASE_URL` (**قاعدة البيانات الدائمة** — رابط اتصال Neon Postgres
     المجاني، شكله `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/dbname?sslmode=require`).
     أول ما يتحط، الكود بيخزن كل البيانات في جدول `zar3a_store` عبر Neon
     HTTP SQL API (من غير أي مكتبات) وبتنجو من إعادة النشر والبدايات الباردة.
     من غيره البيانات ملف مؤقت للتجربة بس. بعد إضافة المتغير اعمل Redeploy،
     واتأكد من `/api/health` إنه راجع `"storage":"postgres"`.
5. دوس **Deploy** واستنى، هيطلعلك رابط `https://….vercel.app` يفتح من أي
   متصفح، ومنه «إضافة إلى الشاشة الرئيسية» كتطبيق (PWA).
6. أي تحديث بعد كده: ادفع الكود على GitHub وVercel هينشر لوحده.

### حدود Vercel المجاني (بصراحة)
- **البيانات:** مع `DATABASE_URL` (Neon Postgres مجاني) البيانات دائمة في
  جدول `zar3a_store` وبتنجو من إعادة النشر. من غيره البيانات مؤقتة جدًا في
  `/tmp` وبتضيع مع كل إعادة نشر أو بداية باردة — للتجربة بس، مش للاعتماد.
- **بداية باردة:** أول طلب بعد خمول ممكن يتأخر ثواني بسيطة (أسرع من نوم Render).
- حدود Hobby المجانية (نطاق ترددي وعدد طلبات) كافية جدًا للبداية.

## النشر على Render (بديل — بيطلب كارت دلوقتي حتى للمجاني)
1. ارفع المجلد ده على GitHub (أو استخدم Render Blueprint من `render.yaml`).
2. في Render: **New → Web Service** واختر الريبو.
3. الإعدادات:
   - **Runtime:** Node
   - **Build Command:** اتركه فاضي (أو `echo ok`) — مفيش تثبيت مكتبات.
   - **Start Command:** `node server.js`
   - **Plan:** Free
4. من **Environment** ضيف متغيرات البيئة (اختياري بس مهم لحوكا — شوف تحت):
   - `GEMINI_API_KEY` أو `GROQ_API_KEY`
   - `SESSION_SECRET` (أي نص سري طويل من عندك)
5. دوس **Create Web Service** واستنى النشر، هيطلعلك رابط `https://….onrender.com`
   يفتح من أي متصفح، ومنه «إضافة إلى الشاشة الرئيسية» كتطبيق (PWA).

## تفعيل حوكا AI وتشخيص الصورة مجانًا (OpenRouter ثم Groq ثم Gemini)
حوكا وتشخيص الصورة بيشتغلوا بـ **OpenRouter** الأول لو `OPENROUTER_API_KEY` موجود (شات `google/gemini-2.0-flash-exp:free` ثم `meta-llama/llama-3.3-70b-instruct:free`، رؤية `qwen/qwen2.5-vl-72b-instruct:free`؛ مفتاح مجاني من openrouter.ai/keys)، وبعده **Groq** لو `GROQ_API_KEY` موجود (شات `llama-3.3-70b-versatile`، رؤية `meta-llama/llama-4-scout-17b-16e-instruct`)، ولو فشل بيقعوا على **Gemini** (`gemini-2.5-flash-lite` ثم `gemini-2.0-flash-lite` ثم `gemini-2.5-flash`). المفاتيح بتتحط في إعدادات الاستضافة بس — **ما تبعتهاش في الشات أبدًا**. مفتاح Groq المجاني من [console.groq.com/keys](https://console.groq.com/keys) ويتحط باسم `GROQ_API_KEY` (اختياري `GROQ_MODEL`/`GROQ_VISION_MODEL`).

مفتاح Gemini المجاني من جوجل:
1. ادخل [Google AI Studio](https://aistudio.google.com/apikey) بحساب جوجل.
2. دوس **Create API key** وانسخ المفتاح.
3. في Vercel: المشروع → **Settings → Environment Variables** → **Add**
   (وفي Render: خدمة زرعة → **Environment** → **Add Environment Variable**)
   - Key: `GEMINI_API_KEY`
   - Value: المفتاح اللي نسخته
4. احفظ واعمل إعادة نشر (Redeploy) — وحوكا هيرد على طول.
   (الموديلات الافتراضية `gemini-2.5-flash-lite`/`gemini-2.0-flash-lite`/`gemini-2.5-flash`، تقدر تغيّر الأول بمتغير `GEMINI_MODEL`.)

ترتيب المزودين: OpenRouter ثم Groq ثم Gemini احتياطي عند فشل اللي قبله. تشخيص مؤقت لحالة Gemini من `/api/ai-status` (من غير أي أسرار). لو مفيش ولا مفتاح، حوكا بيقول بصراحة
إنه لسه بيجهز — مفيش ردود وهمية. عند الوصول لحد الاستخدام المجاني (429) بيظهر
رسالة عربية ودودة.

## اللي شغال في النسخة دي
- حسابات: اسم/موبايل/يوزر فريد/كلمة سر (مشفرة scrypt) + جلسة بكوكي موقعة.
- الرئيسية: تحية صباح/مساء يا بشمهندس، تاريخ هجري وميلادي، ساعة حية،
  طقس ٧ أيام من Open-Meteo (GPS أو مدينة) مع تنبيهات زراعية.
- معاك خطوة بخطوة: خطة محصول بخطوات مؤرخة وتعليم إنجاز.
- دليل المحصول المصري: ٢٠ محصول بحث وفلترة وزر بدء خطة.
- برنامج تسميدي إرشادي بجدول وكميات حسب المساحة (مع تنبيه تحليل التربة).
- تقارير الزيارة: نموذج بالترويسة الرسمية، حفظ، طباعة/PDF من المتصفح،
  وإملاء صوتي («سهلت عليك علشان عارف انك في الشمس، سجل صوت وانا أكتبلك»).
- نوتة المهندس، ديني (أذكار بعدّادات محفوظة، مواقيت صلاة بالطريقة المصرية
  من Aladhan، قائمة سور بروابط قراءة Quran.com وسماع العفاسي — النص القرآني
  مش مدمج ولا معدَّل)، الميراث الشرعي للحالات الشائعة، المبيد المناسب
  (تشخيص مبدئي ومادة فعالة وPHI — الجرعة من الملصق فقط)، توظيف بروابط
  بحث حقيقية، الأصدقاء (بحث/طلبات/قبول/شات)، حوكا AI بمفتاح مجاني.
- PWA: manifest + service worker، يتثبت على الشاشة الرئيسية.

## حدود معروفة (بصراحة)
- **القرص المؤقت:** البيانات بتتحفظ في `data.json`، وعلى Render المجاني
  القرص بيتمسح مع كل إعادة نشر/إعادة تشغيل — يعني الحسابات والخطط
  والتقارير ممكن تتصفر. وعلى Vercel البيانات في `/tmp` وبتضيع أسرع
  (بداية باردة/نسخة دالة جديدة). الحل الدائم: قاعدة Postgres
  (Neon أو Supabase مجانًا) عبر `DATABASE_URL`؛ الكود مهيأ إن طبقة الحفظ
  تتبدل من مكان واحد (`load()`/`save()` في `server.js`).
- **النوم/البداية الباردة:** Render المجاني بينام بعد خمول وأول فتح بياخد
  حوالي دقيقة؛ Vercel بدايته الباردة ثواني بسيطة.
- **مؤجل للنشر الرسمي:** كود SMS، إشعارات Push والأذان والتطبيق مقفول،
  تشخيص بالصورة، تجميع إعلانات التوظيف تلقائيًا داخل التطبيق،
  المصحف صفحات كاملة أوفلاين، وملف APK (بيتبني من رابط النشر بعد ما يشتغل).

## الملفات
- `server.js` — السيرفر والـAPI وحوكا (Node built-ins فقط)؛ بيصدّر الـhandler
  وبيسمع على بورت بس لما يشتغل مباشرة (`node server.js`)
- `api/index.js` + `vercel.json` — نقطة دخول Vercel serverless وتوجيه كل
  المسارات ليها (مع تضمين `public/**` في الدالة)
- `public/index.html` + `public/app.js` + `public/data.js` — الواجهة والبيانات المرجعية
- `public/manifest.json` + `public/sw.js` + أيقونات — PWA
- `render.yaml` — إعداد نشر جاهز لـRender (بديل)

## الإشعارات وحسابي
- جرس إشعارات في الهيدر بعدد غير المقروء + شاشة إشعارات: طقس بكرة حسب موقع المستخدم، هل صليت، أذكار صباح/مساء، سورة الكهف الجمعة، خطوات خطة بكرة/النهاردة، زيارة/برنامج تقرير، طلبات صداقة وقلوب ورسائل، وتذكيرات (من الشاشة أو بقول «فكرني…» لحوكا). تتولد عند فتح الإشعارات/الجرس وتتخزن في قاعدة البيانات بدون تكرار (key+date)؛ لا توجد Push والمتصفح مقفول.
- خانة «حسابي» في التنقل السفلي والهيدر: صورة بروفايل (تتصغر 256px)، الاسم/الموبايل/التخصص/المحافظة/Bio، عدّادات خطط/تقارير/ملاحظات/أصدقاء، شارة صاحب التطبيق لأول حساب، تغيير كلمة السر، كود استعادة ٦ أرقام (يُخزن مشفرًا، يُستخدم مرة واحدة عبر /api/recover)، وتسجيل خروج.

## v4 update (2026-12-21)
- Hard cache-bust: `?v=4` assets, service worker `zar3a-v4` (skipWaiting + clients.claim + old-cache purge, network-first HTML/JS), no-cache headers for html/js/json. Bell + حسابي in header/bottom-nav/home tiles.
- Houka: Gemini model fallback `gemini-2.5-flash` → `gemini-2.0-flash` → `gemini-1.5-flash`, Arabic errors with status hint, key never exposed.
- «صوّر المحصول» (`/api/diagnose`): camera/gallery, client resize ≤1024px JPEG, soil/irrigation/last-irrigation/age/last-spray/spread questions, Gemini vision `inline_data`, crop/diagnosis/confidence/active-ingredients/PHI, dose from label only, preliminary disclaimer, saved history per user.
- Jobs: cards with نبذة + fresh-graduate/experience badge + requirements + place/date/source, filters الكل/حديثي التخرج/مهندس/عامل + search, live filtered source searches (Forasna/Wuzzuf/LinkedIn/Morgan/Yalla Shaghl). No invented listings.
- Adhan in ديني/مواقيت الصلاة + حسابي: 5 voices (Alafasy/Minshawy/Abdul Basit/Qatami/Ali Mulla, verified audio/mpeg 206), preview/stop, per-prayer toggles, saved in profile + localStorage, plays at prayer time while app open (20s check, Aladhan method=5 by coordinates). Closed-app adhan needs installed APK — stated in UI.
- Notifications for everything with per-category toggles (prayer/azkar/weather/agriculture/jobs/friends/reminders) in الإشعارات + حسابي: هل صليت, azkar morning/evening + Friday Kahf, tomorrow weather + frost/heat/rain/wind, irrigation/fertilization/spray plan steps, report visits/programme, harvest, daily jobs, friend requests/hearts/chat, custom reminders + Houka «فكرني…». Badge refresh 30s. Closed-app push needs installed version — stated in UI.

## إشعارات الشاشة (Web Push — حتى والتطبيق مقفول)
- محتاجة مكتبة `web-push` (موجودة في `package.json`، Vercel بيُثبّتها وقت النشر)
  ومتغيرات `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` في الاستضافة.
  توليد مفاتيح جديدة: `npx web-push generate-vapid-keys`.
- المستخدم يدوس «📲 فعّل إشعارات الشاشة» في الإشعارات/حسابي ويسمح بالإشعارات؛
  الاشتراك بيتحفظ لكل مستخدم، والسيرفر بيبعت Push مع أي إشعار جديد/تذكير مستحق
  (عند جلب الإشعارات) وطلبات الصداقة والقلوب والرسائل، و`/api/push/test` للتجربة.
- بصراحة: لازم إذن الإشعارات، وتثبيت زرعة على الشاشة الرئيسية بيساعد على
  أندرويد؛ والإشعارات المجدولة والتطبيق مقفول من زمان بتوصل أول ما السيرفر
  يولّدها (جلب الإشعارات/أي نشاط)، مفيش Cron مجاني مضمون على Hobby.
