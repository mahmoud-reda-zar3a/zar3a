// زرعة — client app (vanilla JS, no external dependencies)
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let ME = null;
// شارة مؤسس التطبيق جنب اسم محمود في كل مكان
const founderBadge = u => (u && (u.isFounder || u.username === 'mahmoudreda1'))
  ? ' <span class="owner-badge">👑 مؤسس التطبيق</span>' : '';
// اللقب حسب النوع والصفة: بشمهندس/بشمهندسة أو أستاذ/أستاذة
const userTitle = (u = ME) => {
  if (u && u.title) return u.title;
  if (!u || !['male','female'].includes(u.gender) || !['engineer','interested'].includes(u.role)) return 'بشمهندس';
  return u.role === 'engineer' ? (u.gender === 'female' ? 'بشمهندسة' : 'بشمهندس')
    : (u.gender === 'female' ? 'أستاذة' : 'أستاذ');
};
const roleLabel = (u = ME) => {
  if (u && u.roleLabel) return u.roleLabel;
  if (!u || !['male','female'].includes(u.gender) || !['engineer','interested'].includes(u.role)) return '';
  return u.role === 'engineer' ? (u.gender === 'female' ? 'مهندسة زراعية' : 'مهندس زراعي')
    : (u.gender === 'female' ? 'مهتمة بالزراعة' : 'مهتم بالزراعة');
};
const identityLine = u => roleLabel(u) ? `<div class="muted">${esc(userTitle(u))} • ${esc(roleLabel(u))}</div>` : '';
const houkaGreeting = () => ME && ME.role === 'interested' ? 'أهلاً يا ' + userTitle() : 'أهلاً يا هندسة';
const IN_APP = /Zar3aApp/.test(navigator.userAgent);
const permHint = what => IN_APP ? `اسمح لزرعة بـ${what} من إعدادات الموبايل ← التطبيقات ← زرعة ← الأذونات، وجرّب تاني` : `اسمح بالإذن من إعدادات المتصفح وجرّب تاني`;

// ---------- v87: إذن المايك/الكاميرا مرة واحدة للفويس والمكالمات ----------
// Android/WebView remembers a real grant. We also remember it in the web
// layer so our explanatory modal is not shown before every voice note/call.
// The native bridge (when present) is authoritative: if the user revokes the
// permission in phone settings, the saved web flag is cleared and we ask again.
const MEDIA_PERM_KEYS = { microphone:'zar3a_mic_permission_granted', camera:'zar3a_camera_permission_granted' };
function rememberMediaPermission(kind, granted) {
  try {
    if (granted) localStorage.setItem(MEDIA_PERM_KEYS[kind], '1');
    else localStorage.removeItem(MEDIA_PERM_KEYS[kind]);
    if (kind === 'microphone') {
      if (granted) localStorage.setItem('zar3a_houka_mic_primer_done', '1');
      else localStorage.removeItem('zar3a_houka_mic_primer_done');
    }
  } catch(e) {}
}
function nativeMediaPermission(kind) {
  try {
    const bridge = window.Zar3aNative;
    const fn = bridge && (kind === 'microphone' ? bridge.hasMicrophonePermission : bridge.hasCameraPermission);
    if (typeof fn === 'function') return !!fn.call(bridge);
  } catch(e) {}
  return null;
}
async function mediaPermissionGranted(kind) {
  const native = nativeMediaPermission(kind);
  if (native !== null) { rememberMediaPermission(kind, native); return native; }
  if (navigator.permissions && navigator.permissions.query) {
    try {
      const st = await navigator.permissions.query({ name: kind });
      if (st.state === 'granted') { rememberMediaPermission(kind, true); return true; }
      if (st.state === 'denied') { rememberMediaPermission(kind, false); return false; }
      // state === 'prompt': the browser will ask on getUserMedia. If we have
      // a remembered grant from an older WebView/browser, do not add our own
      // modal on top of the system prompt.
    } catch(e) {}
  }
  try { return localStorage.getItem(MEDIA_PERM_KEYS[kind]) === '1' ||
    (kind === 'microphone' && localStorage.getItem('zar3a_houka_mic_primer_done') === '1'); }
  catch(e) { return false; }
}
async function getZar3aUserMedia(constraints, purpose) {
  const kinds = [];
  if (constraints && constraints.audio) kinds.push('microphone');
  if (constraints && constraints.video) kinds.push('camera');
  const missing = [];
  for (const kind of kinds) if (!await mediaPermissionGranted(kind)) missing.push(kind);
  if (missing.length) {
    const names = missing.map(k => k === 'microphone' ? 'المايك' : 'الكاميرا').join(' و');
    const ok = await confirmModal(
      `هنطلب إذن ${names} عشان ${purpose}. دوس «سماح» واختار «أثناء استخدام التطبيق» مش «مرة واحدة فقط»، وبعدها زرعة هتفتكر الإذن ومش هتسألك كل مرة. هنسأل تاني بس لو لغيت الإذن من إعدادات الموبايل.`,
      { title:'إذن ' + names, okLabel:'اسمح', cancelLabel:'إلغاء', iconText: missing.includes('camera') ? '🎥' : '🎤' });
    if (!ok) { const e = new Error('cancelled'); e.name = 'Zar3aPermissionCancelled'; throw e; }
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    kinds.forEach(kind => rememberMediaPermission(kind, true));
    return stream;
  } catch(e) {
    if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'))
      kinds.forEach(kind => rememberMediaPermission(kind, false));
    throw e;
  }
}
const SUPPORT_PHONE = '01112506135';
const SUPPORT_TEXT = 'عند الأعطال تواصل مع ' + SUPPORT_PHONE;

const setText = (sel, val) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (el) el.textContent = val; return el; };
const setHTML = (sel, val) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (el) el.innerHTML = val; return el; };

// ---------- v62: وحدات المساحة المصرية والأصيص/الحوض ----------
const AREA_UNITS = {
  feddan:{label:'فدان', m2:4200.83}, qirat:{label:'قيراط', m2:175.034}, sahm:{label:'سهم', m2:7.293},
  m2:{label:'متر مربع', m2:1}, bed:{label:'حوض صغير (طول × عرض بالمتر)', m2:null},
  pot:{label:'أصيص (قطر × عدد)', m2:null}
};
const fmtNum = (n, d=2) => {
  if (!isFinite(n)) return '—';
  const v = Math.abs(n) >= 100 ? Math.round(n) : Math.abs(n) >= 10 ? +n.toFixed(1) : +n.toFixed(d);
  return v.toLocaleString('ar-EG-u-nu-latn');
};
function areaPickerHTML(prefix, value=1, unit='feddan') {
  return `<div class="area-picker" data-area-picker="${prefix}">
    <div class="flex"><div><label>المساحة</label><input id="${prefix}-area-value" type="number" min="0" step="any" value="${value}"></div>
    <div><label>وحدة المساحة</label><select id="${prefix}-area-unit">
      ${Object.entries(AREA_UNITS).map(([k,u])=>`<option value="${k}" ${k===unit?'selected':''}>${u.label}</option>`).join('')}
    </select></div></div>
    <div class="flex" id="${prefix}-area-dims" style="display:none">
      <div><label id="${prefix}-area-a-label">الطول (متر)</label><input id="${prefix}-area-a" type="number" min="0" step="any" value="2"></div>
      <div><label id="${prefix}-area-b-label">العرض (متر)</label><input id="${prefix}-area-b" type="number" min="0" step="any" value="1"></div>
    </div>
    <p class="muted" id="${prefix}-area-out" style="margin-top:6px"></p>
  </div>`;
}
function readArea(prefix) {
  const value = Math.max(0, parseFloat(document.getElementById(prefix+'-area-value')?.value) || 0);
  const unit = document.getElementById(prefix+'-area-unit')?.value || 'feddan';
  const a = Math.max(0, parseFloat(document.getElementById(prefix+'-area-a')?.value) || 0);
  const b = Math.max(0, parseFloat(document.getElementById(prefix+'-area-b')?.value) || 0);
  let m2 = 0, label = '';
  if (unit === 'bed') { m2 = value * a * b; label = `${fmtNum(value)} حوض (${fmtNum(a)}×${fmtNum(b)} متر)`; }
  else if (unit === 'pot') { const r = (a/100)/2; m2 = value * Math.PI * r * r; label = `${fmtNum(value)} أصيص قطر ${fmtNum(a)} سم`; }
  else { m2 = value * AREA_UNITS[unit].m2; label = `${fmtNum(value)} ${AREA_UNITS[unit].label}`; }
  return { value, unit, a, b, m2, feddan:m2/AREA_UNITS.feddan.m2, qirat:m2/AREA_UNITS.qirat.m2,
    sahm:m2/AREA_UNITS.sahm.m2, label, isPot:unit==='pot', isBed:unit==='bed' };
}
function bindAreaPicker(prefix, onChange) {
  const unitEl = document.getElementById(prefix+'-area-unit'); if (!unitEl) return () => readArea(prefix);
  const update = () => {
    const dims = document.getElementById(prefix+'-area-dims');
    const bed = unitEl.value === 'bed', pot = unitEl.value === 'pot';
    if (dims) dims.style.display = (bed || pot) ? 'flex' : 'none';
    setText('#'+prefix+'-area-a-label', pot ? 'قطر الأصيص (سم)' : 'الطول (متر)');
    setText('#'+prefix+'-area-b-label','العرض (متر)');
    const bEl=document.getElementById(prefix+'-area-b'); if(bEl&&bEl.parentElement)bEl.parentElement.style.display=pot?'none':''; if(pot&&bEl)bEl.value=1;
    const ar = readArea(prefix);
    // للأصيص: العدد هو قيمة المساحة، وقطر الأصيص في خانة A؛ لا نضرب في B
    if (pot) { const r=(ar.a/100)/2; ar.m2=ar.value*Math.PI*r*r; ar.feddan=ar.m2/AREA_UNITS.feddan.m2; ar.qirat=ar.m2/AREA_UNITS.qirat.m2; ar.sahm=ar.m2/AREA_UNITS.sahm.m2; }
    setText('#'+prefix+'-area-out', ar.m2 > 0
      ? `= ${fmtNum(ar.m2)} متر مربع • ${fmtNum(ar.qirat,3)} قيراط • ${fmtNum(ar.sahm,1)} سهم • ${fmtNum(ar.feddan,5)} فدان. الكميات هتتحسب تناسبيًا على المساحة دي.`
      : 'اكتب مساحة أكبر من صفر عشان نحسب الكميات.');
    if (onChange) onChange(ar);
    return ar;
  };
  ['value','unit','a','b'].forEach(k => {
    const el = document.getElementById(prefix+'-area-'+k);
    if (el) { el.oninput = update; el.onchange = update; }
  });
  update();
  return update;
}
const arabicNum = t => String(t||'').replace(/[٠-٩]/g, d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g,'.').replace(/,/g,'');
function scaledSeedText(crop, area) {
  const raw = String(crop?.seed || '');
  const nums = [...arabicNum(raw).matchAll(/\d+(?:\.\d+)?/g)].map(m=>parseFloat(m[0]));
  if (!nums.length || !area?.feddan) return raw;
  const mult = /ألف/.test(raw) ? 1000 : 1;
  const unit = /شت/.test(raw) ? 'شتلة' : /فصوص/.test(raw) ? 'فص ثوم' : 'كجم تقاوي';
  const vals = nums.slice(0,2).map(n=>n*mult*area.feddan);
  const shown = vals.map(v=> unit==='كجم تقاوي' && v<1 ? fmtNum(v*1000,0)+' جم' : fmtNum(v, v<10?2:0)+(unit==='كجم تقاوي'?' كجم':''));
  return `${raw} — لمساحتك (${area.label}) تقريبًا: ${shown.join('–')} ${unit==='كجم تقاوي'?'':unit}`.trim();
}
function irrigationLiters(area, depthMm) { return Math.max(0, area?.m2 || 0) * Math.max(0, depthMm || 0); } // 1mm over 1m2 = 1L

// ---------- v62: أيقونات ديني شيك ومميزة ----------
const DEENI_ICON_PATHS = {
  sunrise:'<path d="M4 18h16"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M12 5V2M5.6 8.6 3.8 6.8M18.4 8.6l1.8-1.8"/><path d="M12 11V8M9.5 9.5 12 7l2.5 2.5"/>',
  sunset:'<path d="M4 18h16"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M12 2v3M5.6 6.8l1.8 1.8M18.4 6.8l-1.8 1.8"/><path d="M12 8v3M9.5 9.5 12 12l2.5-2.5"/>',
  prayerClock:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="M8.5 5.5C9.8 3.8 11 2.8 12 1.8c1 1 2.2 2 3.5 3.7"/><path d="M12 1.8V.8"/>',
  mosque:'<path d="M5 21v-7a7 7 0 0 1 14 0v7"/><path d="M3 21h18"/><path d="M12 7V3M10.5 4.5h3"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/><path d="M17.5 3.5l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5z"/>',
  adhan:'<path d="M6 21v-6a6 6 0 0 1 12 0v6"/><path d="M4 21h16"/><path d="M12 9V5M10.8 6.2h2.4"/><path d="M18.5 5.5a5 5 0 0 1 0 6M5.5 5.5a5 5 0 0 0 0 6"/>',
  fajr:'<path d="M4.5 19h15"/><path d="M7.5 19a4.5 4.5 0 0 1 9 0"/><path d="M12 10.5V7M9.8 9.2 12 7l2.2 2.2"/><path d="M6 4.2l.55 1.35L7.9 6.1l-1.35.55L6 8l-.55-1.35L4.1 6.1l1.35-.55zM18 3.8l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z"/>',
  dhuhr:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M19.2 4.8l-1.8 1.8M6.6 17.4l-1.8 1.8"/>',
  asr:'<path d="M4 19h16"/><circle cx="12" cy="13" r="4"/><path d="M12 4v2M5.2 6.2l1.4 1.4M18.8 6.2l-1.4 1.4M3 13h2M19 13h2"/>',
  pin:'<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
  gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  bell:'<path d="M18 16H6c1.2-1.5 1.8-3 1.8-5.2A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 4.2 4.8c0 2.2.6 3.7 1.8 5.2z"/><path d="M10 19a2.2 2.2 0 0 0 4 0M12 6V4"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'
};
const deeniIcon = (name, cls='') => `<span class="deeni-ic ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${DEENI_ICON_PATHS[name]||''}</svg></span>`;


// ---------- v79: اختيار القارئ — كل قراء mp3quran برواياتهم ----------
const QURAN_DEFAULT_RECITER = { key:'default-alafasy', name:'مشاري راشد العفاسي', label:'مشاري راشد العفاسي', server:'', surahs:null };
let quranReciter = (() => {
  try { const r = JSON.parse(localStorage.getItem('zar3a_quran_reciter') || 'null');
    if (r && r.name && (r.server || r.key === QURAN_DEFAULT_RECITER.key)) return r; } catch (e) {}
  return { ...QURAN_DEFAULT_RECITER };
})();
let quranRecitersCache = null;
function quranReciterUrl(n) {
  if (quranReciter.server) return quranReciter.server.replace(/\/?$/, '/') + String(n).padStart(3, '0') + '.mp3';
  return 'https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/' + n + '.mp3';
}
function quranSurahAvailable(n) { return !quranReciter.surahs || quranReciter.surahs.includes(n); }
function quranNextAvailable(n) {
  for (let i = n + 1; i <= 114; i++) if (quranSurahAvailable(i)) return i;
  return 0;
}
async function loadQuranReciters() {
  if (quranRecitersCache) return quranRecitersCache;
  let res;
  try { res = await fetch('https://www.mp3quran.net/api/v3/reciters?language=ar'); }
  catch (e) {
    try { const saved = await idbGet('meta', 'reciters'); if (saved && saved.list && saved.list.length) { quranRecitersCache = saved.list; return saved.list; } } catch (e2) {}
    throw e;
  }
  if (!res.ok) throw new Error('reciters');
  const data = await res.json();
  const out = [];
  (data.reciters || []).forEach(r => {
    (r.moshaf || []).forEach(m => {
      if (!m.server) return;
      const surahs = String(m.surah_list || '').split(',').map(x => +x).filter(x => x >= 1 && x <= 114);
      out.push({
        key: 'mp3quran-' + r.id + '-' + m.id,
        name: r.name,
        label: r.name + (m.name ? ' — ' + m.name : ''),
        server: m.server,
        surahs: surahs.length ? surahs : null
      });
    });
  });
  if (!out.length) throw new Error('reciters-empty');
  quranRecitersCache = out;
  idbPut('meta', 'reciters', { list: out, at: Date.now() }).catch(() => {});
  return out;
}
function setQuranReciter(rec, restart) {
  quranReciter = rec;
  try { localStorage.setItem('zar3a_quran_reciter', JSON.stringify(rec)); } catch (e) {}
  renderQuranMini();
  if (restart && quranState.n) {
    const n = quranState.n, name = quranState.name, at = quranAudio.currentTime || 0, wasPaused = quranAudio.paused;
    if (!quranSurahAvailable(n)) { toast('السورة دي مش متاحة بصوت ' + rec.name + '، اختار سورة تانية'); stopQuran(); return; }
    quranState = { n: 0, name: '', playing: false };
    playQuranSurah(n, name).then(() => {
      if (at > 3) { const seek = () => { try { quranAudio.currentTime = Math.min(at, (quranAudio.duration || at + 1) - 1); } catch (e) {} };
        if (isFinite(quranAudio.duration) && quranAudio.duration) seek();
        else quranAudio.addEventListener('loadedmetadata', seek, { once: true }); }
      if (wasPaused) quranAudio.pause();
    });
  }
}


// ---------- v95: مفضلة القراء — نجمة جنب كل قارئ، والمفضلة فوق قائمة القراء ----------
// الاختيار بيتحفظ على الجهاز (localStorage) وبيتزامن مع الحساب لو السيرفر بيرجع quranFavs،
// فالمفضلة بتفضل بعد إعادة التثبيت وبتتبع المستخدم على أجهزته.
const QURAN_FAVS_KEY = 'zar3a_quran_favs';
const QURAN_FAVS_MAX = 40;
function quranFavClean(list) {
  const seen = new Set(), out = [];
  (Array.isArray(list) ? list : []).forEach(r => {
    if (!r || typeof r !== 'object') return;
    const key = String(r.key || '').slice(0, 120);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const surahs = Array.isArray(r.surahs) ? r.surahs.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 114) : [];
    out.push({ key, name: String(r.name || key).slice(0, 120), label: String(r.label || r.name || key).slice(0, 200),
      server: String(r.server || '').slice(0, 300), surahs: surahs.length ? surahs : null });
  });
  return out.slice(0, QURAN_FAVS_MAX);
}
let quranFavs = (() => {
  try { return quranFavClean(JSON.parse(localStorage.getItem(QURAN_FAVS_KEY) || '[]')); } catch (e) { return []; }
})();
function quranFavSave(pushToAccount) {
  try { localStorage.setItem(QURAN_FAVS_KEY, JSON.stringify(quranFavs)); } catch (e) {}
  if (!pushToAccount || !ME) return;
  ME.quranFavs = quranFavs.slice();
  api('/api/profile', { method: 'POST', body: { quranFavs } }).catch(() => {});
}
function quranIsFav(key) { return quranFavs.some(r => r.key === key); }
function toggleQuranFav(rec) {
  const i = quranFavs.findIndex(r => r.key === rec.key);
  if (i >= 0) quranFavs.splice(i, 1);
  else {
    const clean = quranFavClean([rec])[0];
    if (!clean) return false;
    quranFavs.unshift(clean);
    if (quranFavs.length > QURAN_FAVS_MAX) quranFavs.length = QURAN_FAVS_MAX;
  }
  quranFavSave(true);
  return i < 0;
}
// بتضيف مفضلة الحساب اللي مش موجودة على الجهاز (اتحاد بالـ key) وترفع الاتحاد للسيرفر
function quranFavsFromAccount() {
  const acct = quranFavClean(ME && ME.quranFavs);
  if (!acct.length) return false;
  const have = new Set(quranFavs.map(r => r.key));
  let changed = false;
  acct.forEach(r => { if (!have.has(r.key)) { quranFavs.push(r); changed = true; } });
  if (!changed) return false;
  quranFavs = quranFavClean(quranFavs);
  quranFavSave(true);
  return true;
}

// ---------- v80: قرآن وأذكار أوفلاين — تنزيل مرة بالنت وبعدين من غير نت ----------
// النص والصوت بيتحفظوا على الجهاز نفسه (IndexedDB) ويفضلوا بعد تحديثات التطبيق.
// الأذكار أصلًا جوه التطبيق (data.js) فتشتغل من غير نت من أول مرة.
const OFFLINE_DB = 'zar3a-offline-v1';
let offlineDbPromise = null;
let offlineIndex = { audio: new Map(), text: new Map(), ready: false };
let offlineJob = null; // {kind, cancelled, controller}
let quranObjectUrl = null;
function offlineDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('no-idb'));
  if (!offlineDbPromise) offlineDbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(OFFLINE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      ['audioMeta', 'audioBlob', 'textMeta', 'textData', 'meta'].forEach(s => {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
      });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('idb'));
  });
  return offlineDbPromise;
}
async function idbOp(store, mode, fn) {
  const db = await offlineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error || new Error('idb-tx'));
    tx.onabort = () => reject(tx.error || new Error('idb-abort'));
  });
}
const idbGet = (store, key) => idbOp(store, 'readonly', s => s.get(key));
const idbPut = (store, key, val) => idbOp(store, 'readwrite', s => s.put(val, key));
const idbDel = (store, key) => idbOp(store, 'readwrite', s => s.delete(key));
const idbAll = store => idbOp(store, 'readonly', s => s.getAll());
const idbClear = store => idbOp(store, 'readwrite', s => s.clear());
async function refreshOfflineIndex() {
  try {
    const [audio, text] = await Promise.all([idbAll('audioMeta'), idbAll('textMeta')]);
    offlineIndex.audio = new Map((audio || []).map(m => [m.url, m]));
    offlineIndex.text = new Map((text || []).map(m => [m.n, m]));
  } catch (e) { offlineIndex.audio = new Map(); offlineIndex.text = new Map(); }
  offlineIndex.ready = true;
  return offlineIndex;
}
const fmtBytes = b => {
  b = +b || 0;
  if (b < 1024) return b + ' بايت';
  if (b < 1024 * 1024) return (b / 1024).toFixed(0) + ' كيلوبايت';
  if (b < 1024 * 1024 * 1024) return (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' ميجا';
  return (b / 1073741824).toFixed(2) + ' جيجا';
};
async function offlineStorageInfo() {
  const audioBytes = [...offlineIndex.audio.values()].reduce((a, m) => a + (+m.bytes || 0), 0);
  const textBytes = [...offlineIndex.text.values()].reduce((a, m) => a + (+m.bytes || 0), 0);
  let usage = null, quota = null;
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      usage = e.usage; quota = e.quota;
    }
  } catch (e) {}
  return { audioBytes, textBytes, total: audioBytes + textBytes, usage, quota };
}
async function requestPersistentStorage() {
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
}
function offlineAudioMetaFor(n) {
  const url = quranReciterUrl(n);
  if (offlineIndex.audio.has(url)) return offlineIndex.audio.get(url);
  for (const m of offlineIndex.audio.values()) {
    if (m.n === n && m.reciterKey === quranReciter.key) return m;
    // العفاسي الافتراضي صوته بينزل من mp3quran، فطابِق بالاسم
    if (m.n === n && quranReciter.key === QURAN_DEFAULT_RECITER.key && /العفاسي/.test(m.reciterName || '')) return m;
  }
  return null;
}
async function getOfflineAudioBlob(n) {
  await refreshOfflineIndex();
  const meta = offlineAudioMetaFor(n);
  if (!meta) return null;
  try {
    const blob = await idbGet('audioBlob', meta.url);
    return blob && blob.size ? { meta, blob } : null;
  } catch (e) { return null; }
}
async function fetchWithProgress(url, signal, onProgress) {
  const res = await fetch(url, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error('http-' + res.status);
  const total = +res.headers.get('content-length') || 0;
  if (!res.body || !res.body.getReader) {
    const blob = await res.blob();
    if (onProgress) onProgress(blob.size, total || blob.size);
    return blob;
  }
  const reader = res.body.getReader();
  const chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    if (onProgress) onProgress(got, total);
  }
  return new Blob(chunks, { type: res.headers.get('content-type') || 'audio/mpeg' });
}
// صوت العفاسي الافتراضي من CDN لا يسمح بالتنزيل المباشر، فنبدّل لنسخته على mp3quran
// v149: أسماء القراء في mp3quran بتتغيّر (بقى «مشاري العفاسي» مش «مشاري راشد العفاسي»)
// فالمطابقة بقت مرنة، ولو API القراء نفسه وقع بننزّل من نسخة mp3quran الثابتة
// بدل ما التنزيل كله يفشل ورسالة «التنزيل وقف قبل ما يكمل» تطلع.
const QURAN_ALAFASY_FALLBACK = { key: 'mp3quran-123-2', name: 'مشاري العفاسي',
  label: 'مشاري العفاسي — حفص عن عاصم - مرتل',
  server: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/', surahs: null };
async function ensureDownloadableReciter() {
  if (quranReciter.server) return quranReciter;
  let list = [];
  try { list = await loadQuranReciters(); } catch (e) { list = []; }
  const isAlafasy = r => /العفاسي/.test(r.name || '');
  const hit = list.find(r => isAlafasy(r) && /حفص/.test(r.label || '')) || list.find(isAlafasy);
  setQuranReciter(hit || { ...QURAN_ALAFASY_FALLBACK }, false);
  return quranReciter;
}
// v149: سورة واحدة بتفشل أحيانًا من الشبكة وحدها — بنعيد المحاولة بدل ما نسيبها
const isQuotaError = e => !!e && /quota/i.test((e.name || '') + ' ' + (e.message || ''));
async function withRetry(fn, tries = 3) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); }
    catch (e) {
      last = e;
      if (isQuotaError(e)) throw e;
      if (i < tries - 1) await new Promise(r => setTimeout(r, 900 * (i + 1)));
    }
  }
  throw last || new Error('failed');
}
async function downloadSurahAudio(n, opts = {}) {
  await refreshOfflineIndex();
  const existing = offlineAudioMetaFor(n);
  if (existing && !opts.force) return existing;
  await ensureDownloadableReciter();
  const url = quranReciterUrl(n);
  const blob = await fetchWithProgress(url, opts.signal, opts.onProgress);
  if (!blob.size) throw new Error('empty-audio');
  const meta = { url, n, name: SURAHS[n - 1], reciterKey: quranReciter.key,
    reciterName: quranReciter.name, reciterLabel: quranReciter.label || quranReciter.name,
    bytes: blob.size, at: Date.now() };
  await idbPut('audioBlob', url, blob);
  await idbPut('audioMeta', url, meta);
  offlineIndex.audio.set(url, meta);
  return meta;
}
async function deleteSurahAudio(n) {
  const meta = offlineAudioMetaFor(n);
  if (!meta) return;
  await idbDel('audioBlob', meta.url).catch(() => {});
  await idbDel('audioMeta', meta.url).catch(() => {});
  offlineIndex.audio.delete(meta.url);
}
const QURAN_TEXT_API = n => 'https://api.alquran.cloud/v1/surah/' + n + '/quran-uthmani';
async function getSurahText(n, opts = {}) {
  await refreshOfflineIndex();
  if (!opts.force) {
    try {
      const cached = await idbGet('textData', n);
      if (cached && cached.ayahs && cached.ayahs.length) return { data: cached, fromCache: true };
    } catch (e) {}
  }
  const res = await fetch(QURAN_TEXT_API(n), { signal: opts.signal, cache: 'no-store' });
  if (!res.ok) throw new Error('http-' + res.status);
  const json = await res.json();
  const d = json && json.data;
  if (!d || !Array.isArray(d.ayahs) || !d.ayahs.length) throw new Error('bad-text');
  const data = { n, name: SURAHS[n - 1], ayahs: d.ayahs.map(a => ({
    t: a.text, num: a.numberInSurah, page: a.page, juz: a.juz })) };
  const bytes = new Blob([JSON.stringify(data)]).size;
  await idbPut('textData', n, data);
  const meta = { n, name: data.name, bytes, at: Date.now() };
  await idbPut('textMeta', n, meta);
  offlineIndex.text.set(n, meta);
  return { data, fromCache: false };
}
const arabicIndic = num => String(num).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

// ---------- v62: مشغل قرآن عالمي يكمل وانت بتتنقل ----------
const quranAudio = new Audio(); quranAudio.preload = 'none';
let quranUserPaused = false; // v144: نفرّق بين إيقاف المستخدم وإيقاف النظام عشان نكمّل الصوت في الخلفية
let quranState = { n:0, name:'', playing:false };
const fmtAudioTime = sec => { sec=Math.max(0,Math.floor(sec||0)); return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'); };
function quranMiniEls(){ return {box:document.getElementById('quran-mini'),title:document.getElementById('qm-title'),sub:document.getElementById('qm-sub'),toggle:document.getElementById('qm-toggle'),seek:document.getElementById('qm-seek'),cur:document.getElementById('qm-cur'),dur:document.getElementById('qm-dur')}; }
function renderQuranMini(status) {
  const e=quranMiniEls(); if(!e.box) return;
  const active=!!quranState.n;
  e.box.hidden=!active; e.box.classList.toggle('paused',quranAudio.paused); document.body.classList.toggle('quran-playing',active);
  if(!active) return;
  setText(e.title,'سورة '+quranState.name);
  setText(e.sub,quranReciter.name+(status?' • '+status:(quranAudio.paused?' • واقف مؤقتًا':'')));
  if(e.toggle){ e.toggle.innerHTML=quranAudio.paused
    ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    e.toggle.setAttribute('aria-label',quranAudio.paused?'تشغيل القرآن':'إيقاف مؤقت'); }
  if(e.seek && isFinite(quranAudio.duration) && quranAudio.duration>0) e.seek.value=Math.round(quranAudio.currentTime/quranAudio.duration*1000);
  setText(e.cur,fmtAudioTime(quranAudio.currentTime)); setText(e.dur,fmtAudioTime(quranAudio.duration));
  document.querySelectorAll('[data-quran-play]').forEach(b=>{
    const on=+b.dataset.quranPlay===quranState.n;
    b.classList.toggle('playing',on && !quranAudio.paused);
    b.textContent=on ? (quranAudio.paused?'كمّل ▶':'واقف مؤقتًا ⏸') : 'اسمع 🎧';
  });
  try{ if('mediaSession' in navigator){ navigator.mediaSession.playbackState=quranAudio.paused?'paused':'playing';
    if(navigator.mediaSession.setPositionState && isFinite(quranAudio.duration) && quranAudio.duration>0)
      navigator.mediaSession.setPositionState({duration:quranAudio.duration,playbackRate:quranAudio.playbackRate||1,position:Math.min(quranAudio.currentTime,quranAudio.duration)}); } }catch(err){}
}
function setQuranMediaSession(){
  try{ if(!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata=new MediaMetadata({title:'سورة '+quranState.name,artist:quranReciter.name,album:'القرآن الكريم — زرعة',artwork:[{src:'/mushaf.svg?v=90',sizes:'512x512',type:'image/svg+xml'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'},{src:'/icon-192.png',sizes:'192x192',type:'image/png'}]});
    const set=(a,fn)=>{try{navigator.mediaSession.setActionHandler(a,fn)}catch(e){}};
    set('play',()=>{ quranUserPaused=false; quranAudio.play().catch(()=>{}); }); set('pause',()=>{ quranUserPaused=true; quranAudio.pause(); }); set('stop',stopQuran);
    set('previoustrack',()=>playQuranSurah(Math.max(1,quranState.n-1)));
    set('nexttrack',()=>{ const nx=quranNextAvailable(quranState.n); if(nx) playQuranSurah(nx); });
    set('seekbackward',d=>{quranAudio.currentTime=Math.max(0,quranAudio.currentTime-(d.seekOffset||10))});
    set('seekforward',d=>{quranAudio.currentTime=Math.min(quranAudio.duration||1e9,quranAudio.currentTime+(d.seekOffset||10))});
    set('seekto',d=>{if(d.seekTime!=null)quranAudio.currentTime=d.seekTime});
  }catch(e){}
}
async function playQuranSurah(n, name) {
  n=Math.min(114,Math.max(1,+n||1));
  name=name || (typeof SURAHS!=='undefined' ? SURAHS[n-1] : '') || '';
  if(quranState.n===n && quranAudio.src){ if(quranAudio.paused) await quranAudio.play().catch(()=>toast('مش قادر أشغّل الصوت دلوقتي، اتأكد من النت')); else quranAudio.pause(); renderQuranMini(); return; }
  if(!quranSurahAvailable(n)){ toast('سورة '+name+' مش متاحة بصوت '+quranReciter.name+'، اختار قارئ أو سورة تانية'); return; }
  quranState={n,name,playing:true}; quranUserPaused=false;
  let offlineHit=null;
  try{ offlineHit=await getOfflineAudioBlob(n); }catch(e){}
  if(quranObjectUrl){ try{URL.revokeObjectURL(quranObjectUrl)}catch(e){} quranObjectUrl=null; }
  if(offlineHit){ quranObjectUrl=URL.createObjectURL(offlineHit.blob); quranAudio.src=quranObjectUrl; }
  else quranAudio.src=quranReciterUrl(n);
  quranAudio.load(); setQuranMediaSession(); renderQuranMini(offlineHit?'من التنزيلات • من غير نت':'بيجهز الصوت…');
  try{ await quranAudio.play(); }catch(e){ renderQuranMini('دوس تشغيل عشان يبدأ'); toast(offlineHit?'مش قادر أشغّل السورة المحفوظة دلوقتي، جرّب تاني':'السورة دي مش متنزلة على الجهاز، فمحتاجة نت — أو نزّلها من خانة القرآن عشان تشتغل من غير نت'); }
  renderQuranMini();
}
function stopQuran(){ quranUserPaused=true; try{ if(mushafReciteHook) mushafReciteHook('clear'); }catch(e){} quranAudio.pause(); try{quranAudio.currentTime=0}catch(e){} quranAudio.removeAttribute('src'); quranAudio.load(); if(quranObjectUrl){try{URL.revokeObjectURL(quranObjectUrl)}catch(e){} quranObjectUrl=null;} quranState={n:0,name:'',playing:false}; renderQuranMini(); }
quranAudio.addEventListener('play',()=>renderQuranMini());
quranAudio.addEventListener('pause',()=>{
  renderQuranMini();
  // v144: لو النظام (قفل الشاشة/الخلفية) هو اللي وقف الصوت، نجرّب نكمّله لوحده
  if(!quranUserPaused && document.hidden && quranState.n) setTimeout(()=>{
    if(quranUserPaused || !quranState.n || !quranAudio.paused || !document.hidden) return;
    quranAudio.play().catch(()=>{});
  }, 900);
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) return;
  if(quranState.n && quranState.playing && quranAudio.paused && !quranUserPaused) quranAudio.play().catch(()=>{});
});
quranAudio.addEventListener('timeupdate',()=>renderQuranMini());
let mushafReciteHook=null; // v113: بيتظبط من شاشة المصحف، وبيحرّك الهايلايت مع الصوت
quranAudio.addEventListener('timeupdate',()=>{ if(mushafReciteHook){ try{mushafReciteHook()}catch(e){} } });
quranAudio.addEventListener('loadedmetadata',()=>renderQuranMini());
quranAudio.addEventListener('ended',()=>{ if(quranState.n) quranDoneAdd(quranState.n); const nx=quranState.n?quranNextAvailable(quranState.n):0; if(nx) playQuranSurah(nx); else renderQuranMini('خلصت السورة'); });
quranAudio.addEventListener('error',()=>{ if(quranState.n) renderQuranMini(quranObjectUrl?'الصوت المحفوظ وقف، دوس تشغيل':'الصوت وقف، السورة مش متنزلة فمحتاجة نت'); });
document.addEventListener('DOMContentLoaded',()=>{
  setTimeout(()=>{ try { navGlideCurrent(false); } catch(e) {} }, 60);
  window.addEventListener('resize', () => { try { navGlideCurrent(false); } catch(e) {} });
  const e=quranMiniEls();
  if(e.toggle)e.toggle.onclick=()=>{ if(quranAudio.paused)quranAudio.play().catch(()=>{}); else quranAudio.pause(); };
  const stop=document.getElementById('qm-stop'); if(stop)stop.onclick=stopQuran;
  const next=document.getElementById('qm-next'); if(next)next.onclick=()=>{ const nx=quranNextAvailable(quranState.n); playQuranSurah(nx||(quranSurahAvailable(1)?1:quranState.n)); };
  if(e.seek)e.seek.oninput=()=>{ if(isFinite(quranAudio.duration))quranAudio.currentTime=+e.seek.value/1000*quranAudio.duration; renderQuranMini(); };
});

// ---------- v62: زر رجوع الموبايل — مكدس شاشات وطبقات ----------
let navStack=[], navCurrent={kind:'home'}, navRestoring=false, navSeq=0, backLayers=[];
function registerBackLayer(label, closeFn){ const layer={label,closeFn,at:Date.now()}; backLayers.push(layer); return ()=>{backLayers=backLayers.filter(x=>x!==layer)}; }
function navLabel(entry){ return entry?.kind==='section' ? entry.name : 'home'; }
function pushNav(entry){
  if(navRestoring || !entry) return;
  if(navLabel(navCurrent)===navLabel(entry) && JSON.stringify(navCurrent.args||[])===JSON.stringify(entry.args||[])) return;
  if(navCurrent) navStack.push(navCurrent);
  navStack=navStack.slice(-40); navCurrent=entry;
  try{ history.pushState({zar3a:entry.kind,name:entry.name||'home'},'',location.href); }catch(e){}
}
function restoreNav(entry){
  navRestoring=true; navSeq++;
  try{
    if(!entry || entry.kind==='home'){ show('home'); navCurrent={kind:'home'}; }
    else if(entry.kind==='section' && SECTIONS[entry.name]){ navCurrent=entry; SECTIONS[entry.name](...(entry.args||[])); }
    else { show('home'); navCurrent={kind:'home'}; }
  } finally { setTimeout(()=>{navRestoring=false},0); }
}
function handleZar3aBack(){
  // الطبقات اللي فوق الشاشة الأول: نوافذ/بروفايل/وسائط/A4
  if(document.getElementById('app-modal')){ closeAppModal(null); return true; }
  const media=document.getElementById('media-viewer'); if(media){ media.remove(); return true; }
  const profile=document.getElementById('profile-overlay'); if(profile){ profile.remove(); document.body.classList.remove('profile-open'); return true; }
  const a4=document.getElementById('a4-overlay'); if(a4){ a4.remove(); document.body.classList.remove('a4-open'); return true; }
  const onboard=document.getElementById('zar3a-onboard'); if(onboard && !onboard.classList.contains('hide')){ if(window.__zar3aOnboardBack) window.__zar3aOnboardBack(); else document.getElementById('ob-skip')?.click(); return true; }
  if(backLayers.length){ const layer=backLayers.pop(); try{layer.closeFn()}catch(e){} return true; }
  const callOv=document.getElementById('call-overlay');
  if(callOv && callOv.style.display==='flex'){ toast('المكالمة شغالة — اقفلها من زرار إنهاء المكالمة'); return true; }
  if(navStack.length){ restoreNav(navStack.pop()); return true; }
  if(navCurrent.kind!=='home'){ restoreNav({kind:'home'}); return true; }
  return false; // الرئيسية بس: الموبايل يخرج
}
window.__zar3aHandleBack=handleZar3aBack;
window.addEventListener('popstate',()=>{ if(!handleZar3aBack()){ try{history.pushState({zar3a:'home'},'',location.href)}catch(e){} } });

// ---------- v58/v59: ثيم فاتح افتراضي + ليلي اختياري من حسابي ----------
const THEME_PREFS = ['light','dark','system'];
const validThemePref = v => THEME_PREFS.includes(v) ? v : 'light';
let themePref = (() => { try { return validThemePref(localStorage.getItem('zar3a_theme')); } catch (e) { return 'light'; } })();
const systemDarkMQ = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function resolvedTheme(pref = themePref) {
  return pref === 'dark' || (pref === 'system' && systemDarkMQ && systemDarkMQ.matches) ? 'dark' : 'light';
}
function applyTheme(pref, { saveDevice = true } = {}) {
  themePref = validThemePref(pref);
  const resolved = resolvedTheme(themePref);
  document.documentElement.dataset.themePreference = themePref;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = resolved === 'dark' ? '#06150d' : '#14532F';
  if (saveDevice) { try { localStorage.setItem('zar3a_theme', themePref); } catch (e) {} }
  document.querySelectorAll('[data-theme-choice]').forEach(b => {
    const on = b.dataset.themeChoice === themePref;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  return resolved;
}
function syncThemeFromAccount() {
  // حساب قديم من غير ثيم محفوظ: سيب اختيار الجهاز زي ما هو، والافتراضي فاتح
  if (ME && THEME_PREFS.includes(ME.theme)) applyTheme(ME.theme);
  else applyTheme(themePref, { saveDevice: false });
}
if (systemDarkMQ) {
  const onSystemTheme = () => { if (themePref === 'system') applyTheme('system', { saveDevice: false }); };
  if (systemDarkMQ.addEventListener) systemDarkMQ.addEventListener('change', onSystemTheme);
  else if (systemDarkMQ.addListener) systemDarkMQ.addListener(onSystemTheme);
}
applyTheme(themePref, { saveDevice: false });
function themeSettingsUI(container) {
  if (!container) return;
  const choices = [
    ['light','☀️','فاتح','الثيم الحالي'],
    ['dark','🌙','ليلي','أخضر غامق وذهبي'],
    ['system','📱','حسب الجهاز','يمشي مع موبايلك'],
  ];
  container.innerHTML = `<h2>🎨 ثيم التطبيق</h2>
    <p class="muted">الافتراضي هو الثيم الفاتح الحالي. فعّل الليلي لو تحب، واختيارك بيتحفظ على حسابك وجهازك.</p>
    <div class="theme-picker" role="group" aria-label="اختيار ثيم التطبيق">
      ${choices.map(([v,ic,label,sub]) => `<button type="button" class="theme-choice" data-theme-choice="${v}" aria-pressed="false"><span class="theme-ic">${ic}</span><span>${label}</span><small>${sub}</small></button>`).join('')}
    </div>
    <div class="ok" id="ac-theme-ok"></div><div class="err" id="ac-theme-err"></div>`;
  applyTheme(themePref, { saveDevice: false });
  container.querySelectorAll('[data-theme-choice]').forEach(btn => btn.onclick = async () => {
    const next = validThemePref(btn.dataset.themeChoice);
    const previous = themePref;
    applyTheme(next);
    const ok = container.querySelector('#ac-theme-ok'), err = container.querySelector('#ac-theme-err');
    ok.style.display = err.style.display = 'none';
    try {
      const d = await api('/api/profile', { method: 'POST', body: { theme: next } });
      ME = d.user; applyTheme(ME.theme || next);
      if(ok) ok.textContent = next === 'dark' ? 'اتفعّل الثيم الليلي 🌙' : next === 'system' ? 'الثيم بقى حسب جهازك 📱' : 'رجعنا للثيم الفاتح ☀️';
      if(ok) ok.style.display = 'block';
    } catch (e) {
      applyTheme(previous);
      if(err){err.textContent = e.message || 'ما قدرناش نحفظ الثيم، جرّب تاني'; err.style.display = 'block';}
    }
  });
}

// ---------- v67: سمة الدردشات غامقة افتراضيًا + فاتحة اختيارية بنفس النقشة ----------
const CHAT_THEME_PREFS = ['dark','light'];
const validChatThemePref = v => CHAT_THEME_PREFS.includes(v) ? v : 'dark';
let chatThemePref = (() => { try { return validChatThemePref(localStorage.getItem('zar3a_chat_theme')); } catch (e) { return 'dark'; } })();
function applyChatTheme(pref, { saveDevice = true } = {}) {
  chatThemePref = validChatThemePref(pref);
  document.documentElement.dataset.chatTheme = chatThemePref;
  if (saveDevice) { try { localStorage.setItem('zar3a_chat_theme', chatThemePref); } catch (e) {} }
  document.querySelectorAll('[data-chat-theme-choice]').forEach(b => {
    const on = b.dataset.chatThemeChoice === chatThemePref;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  return chatThemePref;
}
function syncChatThemeFromAccount() {
  if (ME && CHAT_THEME_PREFS.includes(ME.chatTheme)) applyChatTheme(ME.chatTheme);
  else applyChatTheme(chatThemePref, { saveDevice: false });
}
applyChatTheme(chatThemePref, { saveDevice: false });
function chatThemeSettingsUI(container) {
  if (!container) return;
  container.innerHTML = `<h3>🎨 سمة الدردشات</h3>
    <p class="muted">النقشة الصغيرة نفسها في النسختين. الغامقة هي الأساسية، والفاتحة اختيارية، واختيارك بيتحفظ على حسابك وجهازك.</p>
    <div class="chat-theme-picker" role="group" aria-label="اختيار سمة الدردشات">
      <button type="button" class="chat-theme-choice dark" data-chat-theme-choice="dark" aria-pressed="false"><span class="chat-theme-preview"></span>🌙 غامقة<small>الأساسية</small></button>
      <button type="button" class="chat-theme-choice light" data-chat-theme-choice="light" aria-pressed="false"><span class="chat-theme-preview"></span>☀️ فاتحة<small>نفس النقشة بالظبط</small></button>
    </div>
    <div class="ok" id="msg-chat-theme-ok"></div><div class="err" id="msg-chat-theme-err"></div>`;
  applyChatTheme(chatThemePref, { saveDevice: false });
  container.querySelectorAll('[data-chat-theme-choice]').forEach(btn => btn.onclick = async () => {
    const next = validChatThemePref(btn.dataset.chatThemeChoice);
    const previous = chatThemePref;
    applyChatTheme(next);
    const ok = container.querySelector('#msg-chat-theme-ok'), err = container.querySelector('#msg-chat-theme-err');
    if (ok) ok.style.display = 'none'; if (err) err.style.display = 'none';
    try {
      const d = await api('/api/profile', { method: 'POST', body: { chatTheme: next } });
      ME = d.user; applyChatTheme(ME.chatTheme || next);
      if (ok) { ok.textContent = next === 'light' ? 'اتفعّلت سمة الدردشات الفاتحة ☀️' : 'رجعنا لسمة الدردشات الغامقة 🌙'; ok.style.display = 'block'; }
    } catch (e) {
      applyChatTheme(previous);
      if (err) { err.textContent = e.message || 'ما قدرناش نحفظ سمة الدردشات، جرّب تاني'; err.style.display = 'block'; }
    }
  });
}
const supportCardHTML = () => `<div class="card" style="text-align:center"><h2>🛠️ الدعم عند الأعطال</h2><p>${SUPPORT_TEXT}</p><div class="flex" style="margin-top:10px"><a class="btn small" style="text-decoration:none;text-align:center" href="tel:${SUPPORT_PHONE}">📞 اتصال</a><a class="btn small gold" style="text-decoration:none;text-align:center" href="https://wa.me/201112506135" target="_blank" rel="noopener">💬 واتساب</a></div></div>`;

// ---------- تنبيهات ونوافذ شيك جوه زرعة (بدل alert/confirm بتاعة المتصفح) ----------
let __appModalResolve = null;
// v171: أي رسالة خطأ للمستخدم لازم تكون عربية ومفهومة — لو فيها كود إنجليزي أو تفاصيل تقنية نستبدلها
function friendlyError(err, fallback) {
  const msg = String((err && err.message) || '').trim();
  const ar = (msg.match(/[\u0600-\u06FF]/g) || []).length;
  const latinWords = (msg.match(/[A-Za-z]{3,}/g) || []).length;
  if (!msg || !ar || latinWords > 1 || /null|undefined|Cannot |TypeError|SyntaxError|is not a function/.test(msg))
    return fallback || 'حصلت مشكلة، جرّب تاني';
  return msg;
}
// v171: شبكة أمان — أي خطأ غير متوقع يظهر كرسالة عربية بسيطة، والتفاصيل تروح للكونسول بس
let lastNetToast = 0;
function netToast() {
  const now = Date.now();
  if (now - lastNetToast < 8000) return;
  lastNetToast = now;
  try { toast('حصلت مشكلة بسيطة، جرّب تاني'); } catch (e) {}
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('unhandledrejection', ev => {
    try { console.error('[zar3a]', ev.reason); } catch (e) {}
    try { ev.preventDefault(); } catch (e) {}
    netToast();
  });
  window.addEventListener('error', ev => {
    try { console.error('[zar3a]', ev.error || ev.message); } catch (e) {}
  });
}
function toast(msg, ms = 4500) {
  document.querySelector('.app-toast')?.remove();
  const t = document.createElement('div');
  t.className = 'app-toast'; t.setAttribute('role', 'status');
  t.textContent = String(msg ?? '');
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 250); }, ms);
}
// v83: كارت إشعار أبيض من فوق جوه البرنامج (أيقونة زرعة + نقطة دهبية + شريط تقدم + افتح/تم)
const __notifBannerQueue = [];
let __notifBannerBusy = false;
function queueNotificationBanner(n) {
  if (!n || !n.id || document.body.classList.contains('notifications-open')) return;
  if (__notifBannerQueue.some(x => x.id === n.id)) return;
  __notifBannerQueue.push(n);
  showNextNotificationBanner();
}
function showNextNotificationBanner() {
  if (__notifBannerBusy || !__notifBannerQueue.length) return;
  if (document.body.classList.contains('notifications-open')) { __notifBannerQueue.length = 0; return; }
  const n = __notifBannerQueue.shift();
  __notifBannerBusy = true;
  document.querySelector('.zar3a-notif-banner')?.remove();
  const wrap = document.createElement('div');
  wrap.className = 'zar3a-notif-banner';
  wrap.setAttribute('role', 'status');
  wrap.setAttribute('aria-live', 'polite');
  const isPlan = n.meta && n.meta.kind === 'plan-step';
  wrap.innerHTML = `<div class="zar3a-notif-card">
    <div class="zar3a-notif-top"><span class="zar3a-notif-app"><img src="/icon-192.png" alt="">زرعة</span><span>الآن</span><span class="zar3a-notif-new"><i></i>جديد</span></div>
    <p class="zar3a-notif-title">${esc(n.title || 'إشعار جديد')}</p>
    ${n.body ? `<p class="zar3a-notif-body">${esc(n.body).replace(/\n/g, '<br>')}</p>` : ''}
    <div class="zar3a-notif-actions"><button type="button" class="zar3a-notif-open">افتح</button><button type="button" class="zar3a-notif-done">تم</button></div>
    <span class="zar3a-notif-progress" aria-hidden="true"></span></div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    clearTimeout(timer);
    wrap.classList.remove('show');
    setTimeout(() => { wrap.remove(); __notifBannerBusy = false; showNextNotificationBanner(); }, 280);
  };
  const timer = setTimeout(close, 8000);
  const openBtn = wrap.querySelector('.zar3a-notif-open');
  const doneBtn = wrap.querySelector('.zar3a-notif-done');
  openBtn.onclick = async () => {
    openBtn.disabled = true; doneBtn.disabled = true;
    await api('/api/notifications/read', { method: 'POST', body: { id: n.id } }).catch(() => {});
    close(); refreshBadge();
    if (isPlan) return SECTIONS.plans(null, n.meta);
    const t = n.target || 'home';
    if (t === 'home' || !SECTIONS[t]) show('home'); else SECTIONS[t]();
  };
  doneBtn.onclick = async () => {
    openBtn.disabled = true; doneBtn.disabled = true;
    try {
      if (isPlan) await api('/api/notifications/action', { method: 'POST', body: { id: n.id, action: 'done' } });
      else await api('/api/notifications/read', { method: 'POST', body: { id: n.id } });
      close(); refreshBadge();
    } catch (e) { openBtn.disabled = false; doneBtn.disabled = false; toast(e.message); }
  };
}
function closeAppModal(value) {
  document.getElementById('app-modal')?.remove();
  document.body.classList.remove('app-modal-open');
  const resolve = __appModalResolve; __appModalResolve = null;
  if (resolve) resolve(value);
}
function appModal({ title = 'زرعة', body = '', bodyHTML = '', iconText = '🌱', iconHTML = '', buttons = [{ label: 'حسنًا', value: true, kind: 'primary' }] } = {}) {
  if (__appModalResolve) closeAppModal(null);
  return new Promise(resolve => {
    __appModalResolve = resolve;
    const ov = document.createElement('div');
    ov.id = 'app-modal'; ov.className = 'app-modal-overlay';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', title);
    ov.innerHTML = `<div class="app-modal-card">
      <button type="button" class="app-modal-x" aria-label="إغلاق">✕</button>
      <div class="app-modal-icon">${iconHTML || esc(iconText)}</div>
      <h2>${esc(title)}</h2>
      ${bodyHTML || `<p class="app-modal-body">${esc(body).replace(/\n/g, '<br>')}</p>`}
      <div class="app-modal-actions">${buttons.map((b, i) =>
        `<button type="button" class="btn ${b.kind === 'gold' ? 'gold' : b.kind === 'ghost' ? 'ghost' : b.kind === 'danger' ? 'app-modal-danger' : ''}" data-app-modal-btn="${i}">${esc(b.label)}</button>`).join('')}</div>
    </div>`;
    document.body.appendChild(ov);
    document.body.classList.add('app-modal-open');
    ov.onclick = e => { if (e.target === ov) closeAppModal(null); };
    ov.querySelector('.app-modal-x').onclick = () => closeAppModal(null);
    ov.querySelectorAll('[data-app-modal-btn]').forEach((b, i) => b.onclick = () => closeAppModal(buttons[i].value));
    ov.querySelector('[data-app-modal-btn="0"]')?.focus();
  });
}
async function confirmModal(message, { title = 'متأكد؟', okLabel = 'أيوه، أكمل', cancelLabel = 'إلغاء', iconText = '🌱' } = {}) {
  const danger = /حذف|تحذف|تلغي|إلغاء الصداقة|تقفل/.test(String(message));
  return await appModal({ title, body: message, iconText,
    buttons: [{ label: okLabel, value: true, kind: danger ? 'danger' : 'primary' },
              { label: cancelLabel, value: false, kind: 'ghost' }] }) === true;
}
function noticeModal(message, title = 'زرعة', iconText = '🌱') {
  return appModal({ title, body: message, iconText, buttons: [{ label: 'حسنًا', value: true, kind: 'primary' }] });
}
// نافذة موقع شيك: شرح خطوات + إعادة محاولة + بديل مدينة يدوي (من غير رابط الموقع في وش المستخدم)
function locationModal({ title = 'مش قادر أحدد موقعك', intro = '', primaryLabel = 'جرّب تاني', allowCity = true } = {}) {
  if (__appModalResolve) closeAppModal(null);
  const steps = IN_APP
    ? ['افتح إعدادات الموبايل ← التطبيقات ← زرعة ← الأذونات.', 'فعّل إذن «الموقع» لزرعة، واتأكد إن الـGPS/الموقع شغال في الموبايل.', 'ارجع هنا ودوس «' + primaryLabel + '».']
    : ['دوس على علامة القفل أو إعدادات الموقع جنب شريط العنوان في المتصفح.', 'اسمح لهذا الموقع باستخدام «الموقع»، واتأكد إن الـGPS/الموقع شغال في الموبايل.', 'ارجع هنا ودوس «' + primaryLabel + '».'];
  return new Promise(resolve => {
    __appModalResolve = resolve;
    const ov = document.createElement('div');
    ov.id = 'app-modal'; ov.className = 'app-modal-overlay';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', title);
    ov.innerHTML = `<div class="app-modal-card">
      <button type="button" class="app-modal-x" aria-label="إغلاق">✕</button>
      <div class="app-modal-icon">📍</div>
      <h2>${esc(title)}</h2>
      ${intro ? `<p class="app-modal-body">${esc(intro).replace(/\n/g, '<br>')}</p>` : ''}
      <ol class="app-modal-steps">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${allowCity ? `<div class="app-modal-city">
        <label for="app-modal-city-input">أو اكتب مدينتك يدويًا</label>
        <div class="flex"><input id="app-modal-city-input" placeholder="مثال: أبو حمص، البحيرة" autocomplete="address-level2">
        <button type="button" class="btn gold" id="app-modal-city-go" style="width:auto">استخدم المدينة</button></div>
        <p class="app-modal-city-err" id="app-modal-city-err"></p>
      </div>` : ''}
      <div class="app-modal-actions">
        <button type="button" class="btn" id="app-modal-primary">${esc(primaryLabel)}</button>
        <button type="button" class="btn ghost" id="app-modal-cancel">إلغاء</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    document.body.classList.add('app-modal-open');
    ov.onclick = e => { if (e.target === ov) closeAppModal(null); };
    ov.querySelector('.app-modal-x').onclick = () => closeAppModal(null);
    ov.querySelector('#app-modal-cancel').onclick = () => closeAppModal(null);
    ov.querySelector('#app-modal-primary').onclick = () => closeAppModal({ action: 'primary' });
    const cityGo = ov.querySelector('#app-modal-city-go');
    if (cityGo) {
      const submitCity = () => {
        const city = ov.querySelector('#app-modal-city-input').value.trim();
        if (!city) { ov.querySelector('#app-modal-city-err').textContent = 'اكتب اسم المدينة الأول يا ' + userTitle() + ' 🌱'; return; }
        closeAppModal({ action: 'city', city });
      };
      cityGo.onclick = submitCity;
      ov.querySelector('#app-modal-city-input').onkeydown = e => { if (e.key === 'Enter') submitCity(); };
    }
    ov.querySelector('#app-modal-primary')?.focus();
  });
}

// لو المستخدم منح إذن الموقع من الإعدادات ورجع، «من قريب مني» يشتغل لوحده من غير دوسة زيادة
window.__zar3aNearbyPending = false;
window.__zar3aNearbyAutoShare = null;
let __zar3aNearbyAutoBusy = false;
async function __zar3aTryNearbyAutoShare() {
  if (!window.__zar3aNearbyPending || __zar3aNearbyAutoBusy || !window.__zar3aNearbyAutoShare) return;
  if (document.visibilityState && document.visibilityState !== 'visible') return;
  try {
    if (navigator.permissions && navigator.permissions.query) {
      const st = await navigator.permissions.query({ name: 'geolocation' });
      if (st.state !== 'granted') return;
    } else return;
  } catch (e) { return; }
  __zar3aNearbyAutoBusy = true;
  try { closeAppModal(null); await window.__zar3aNearbyAutoShare(); }
  finally { __zar3aNearbyAutoBusy = false; }
}
document.addEventListener('visibilitychange', __zar3aTryNearbyAutoShare);
window.addEventListener('focus', __zar3aTryNearbyAutoShare);
if (navigator.permissions && navigator.permissions.query) {
  navigator.permissions.query({ name: 'geolocation' }).then(st => {
    st.onchange = () => { if (st.state === 'granted') __zar3aTryNearbyAutoShare(); };
  }).catch(() => {});
}

async function geocodeEgyptCity(city) {
  const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(city) + '&count=1&language=ar&countryCode=EG')).json();
  if (!g.results || !g.results.length) return null;
  return { lat: g.results[0].latitude, lon: g.results[0].longitude, label: g.results[0].name };
}

let chatToken = 0, chatPollTimer = null;
// ---------- أيقونات SVG شيك (بدل الإيموجي في الشات والمكالمات) ----------
const ICON_PATHS = {
  phone: '<path d="M6.8 3.4c.7-.2 1.5.2 1.8.9l1.1 2.5c.3.7.1 1.5-.4 2L7.9 10.2a13.6 13.6 0 0 0 5.9 5.9l1.4-1.4c.5-.5 1.3-.7 2-.4l2.5 1.1c.7.3 1.1 1.1.9 1.8l-.6 2.2c-.2.7-.9 1.2-1.6 1.1C10.5 20 4 13.5 3.5 5.6c-.1-.7.4-1.4 1.1-1.6l2.2-.6z"/><path d="M15.2 3.2a6.2 6.2 0 0 1 5.6 5.6"/><path d="M15.2 6.4a3.1 3.1 0 0 1 2.4 2.4"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="4"/><path d="M15.5 10.4 20 7.6a1.6 1.6 0 0 1 2.4 1.4v6a1.6 1.6 0 0 1-2.4 1.4l-4.5-2.8z"/><circle cx="7" cy="10" r=".7" fill="currentColor" stroke="none"/>',
  mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
  speaker: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  speakerOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
  micOff: '<line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  cameraOff: '<line x1="1" y1="1" x2="23" y2="23"/><path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m4-3h6l2 3h3a2 2 0 0 1 2 2v9.34"/><path d="M9.5 9.5a4 4 0 0 0 5 5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  film: '<rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  chevron: '<polyline points="9 18 15 12 9 6"/>',
  arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  reply: '<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  forward: '<polyline points="15 17 20 12 15 7"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>',
  pause: '<line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/>',
  paperclip: '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="2.5"/><line x1="12" y1="8" x2="12" y2="4.5"/><circle cx="12" cy="3" r="1.2"/><line x1="9" y1="13.5" x2="9.01" y2="13.5"/><line x1="15" y1="13.5" x2="15.01" y2="13.5"/><path d="M9.5 17h5"/>',
  sprout: '<path d="M12 22v-8"/><path d="M12 14c0-5 3.5-8.5 9-9 0 5.5-3.5 9-9 9z"/><path d="M12 11c0-4-2.5-6.5-7.5-6.5 0 4.5 2.5 6.5 7.5 6.5z"/>',
  star: '<polygon points="12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.7 12 17.5 6.1 20.7 7.3 14.1 2.5 9.5 9.1 8.6 12 2.5"/>',
  dots: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>'
};
const houkaIcon = cls => `<img class="houka-icon ${cls || ''}" src="/houka.svg?v=90" alt="" aria-hidden="true">`;
const prayerTimesIcon = cls => `<img class="prayer-times-icon ${cls || ''}" src="/prayer-times.svg?v=90" alt="" aria-hidden="true">`;
const mushafIcon = cls => `<img class="mushaf-icon ${cls || ''}" src="/mushaf.svg?v=90" alt="" aria-hidden="true">`;
const cropCameraIcon = cls => `<img class="crop-camera-icon ${cls || ''}" src="/crop-camera.svg?v=90" alt="" aria-hidden="true">`;
const cropCameraPlainIcon = cls => `<img class="crop-camera-icon ${cls || ''}" src="/crop-camera-plain.svg?v=90" alt="" aria-hidden="true">`;
const azkarIcon = (kind, cls) => `<img class="azkar-icon ${cls || ''}" src="/azkar-${kind}.svg?v=90" alt="" aria-hidden="true">`;
const friendsIcon = cls => `<img class="friends-icon ${cls || ''}" src="/friends.svg?v=90" alt="" aria-hidden="true">`;
const friendsPlainIcon = cls => `<img class="friends-icon ${cls || ''}" src="/friends-plain.svg?v=90" alt="" aria-hidden="true">`;
const deeniMainIcon = cls => `<img class="deeni-main-icon ${cls || ''}" src="/deeni.svg?v=90" alt="" aria-hidden="true">`;
// v155: أيقونة ركن الأحاديث (الصورة اللي بعتها المهندس)
const hadithIcon = cls => `<img class="hadith-icon ${cls || ''}" src="/hadith-icon.jpg?v=155" alt="" aria-hidden="true">`;
const roseSvg = cls => `<svg class="rose-art ${cls || ''}" viewBox="0 0 64 64" aria-hidden="true">`+
  `<defs><radialGradient id="roseBloom" cx="48%" cy="38%" r="64%"><stop offset="0" stop-color="#ffdbe4"/><stop offset=".4" stop-color="#ee456b"/><stop offset="1" stop-color="#8a0c2a"/></radialGradient>`+
  `<linearGradient id="roseStem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#45ad70"/><stop offset="1" stop-color="#1b6a38"/></linearGradient></defs>`+
  `<path d="M32 39v19" stroke="url(#roseStem)" stroke-width="3.4" stroke-linecap="round" fill="none"/>`+
  `<path d="M32 48c-9-1-13-5.4-13.8-11 7.8-1 13 3.4 13.8 11z" fill="url(#roseStem)"/>`+
  `<path d="M32 53c9-1 13-5.4 13.8-11-7.8-1-13 3.4-13.8 11z" fill="url(#roseStem)"/>`+
  `<path d="M32 8.6c8.6 0 15.6 6.6 15.6 14.6S40.6 37.8 32 37.8 16.4 31.2 16.4 23.2 23.4 8.6 32 8.6z" fill="url(#roseBloom)"/>`+
  `<g stroke-linecap="round" fill="none">`+
  `<path d="M32 11.6a11.6 11.6 0 1 0 11.6 11.6" stroke="#b3173f" stroke-width="2.6" opacity=".3"/>`+
  `<path d="M32 15.6a7.6 7.6 0 1 1-7.6 7.6" stroke="#971033" stroke-width="2.2" opacity=".36"/>`+
  `<path d="M32 19.2a4 4 0 1 0 4 4" stroke="#7d0a29" stroke-width="1.9" opacity=".42"/>`+
  `<path d="M32 21.8a1.4 1.4 0 1 1 1.4 1.4" stroke="#56071e" stroke-width="1.6" opacity=".48"/>`+
  `</g></svg>`;
const HOBBY_ICON_PATHS = {
  // الزراعة — شتلة في تربة
  'الزراعة': '<path d="M4.4 20.6h15.2"/><path d="M12 20.6v-6.3"/><path d="M12 14.3c-3.5 0-5.7-2.2-5.7-5.5 3.5 0 5.7 2.2 5.7 5.5z"/><path d="M12 14.3c3.5 0 5.7-2.2 5.7-5.5-3.5 0-5.7 2.2-5.7 5.5z"/><path d="M8.5 20.6c0-1.5 1.6-2.5 3.5-2.5s3.5 1 3.5 2.5"/>',
  // كورة — كورة بخمس بقع وخطوط
  'كورة': '<circle cx="12" cy="12" r="9"/><path d="M12 8.1l3.4 2.5-1.3 4h-4.2l-1.3-4z"/><path d="M12 3v5.1M20.6 9.3l-5.2-1.2M17.3 20l-3.1-5.4M6.7 20l3.1-5.4M3.4 9.3l5.2-1.2"/>',
  // رسم — فرشاة رسم مع قطرة لون
  'رسم': '<path d="M14.7 4.3l5 5-7.7 7.7-5-5z"/><path d="M7 12l-2.4 2.4a3.2 3.2 0 004.5 4.5L11.5 16.5"/><path d="M17.2 2.9l3.9 3.9"/>',
  // أغاني — نوتتين على خط واحد
  'أغاني': '<circle cx="7.1" cy="17.4" r="2.5"/><circle cx="17.2" cy="15.4" r="2.5"/><path d="M9.6 17.4V7.2l10.1-2.3v10.5"/><path d="M9.6 10.1l10.1-2.3"/>',
  // صحة ورياضة — بار وأثقال
  'صحة ورياضة': '<path d="M6.3 9v6M9.4 7.2v9.6M14.6 7.2v9.6M17.7 9v6M9.4 12h5.2"/>',
  // فن — لوحة في برواز بشمس وجبل
  'فن': '<rect x="3.4" y="4.3" width="17.2" height="15.4" rx="2.2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 17.3l4.9-4 3.2 2.7 2.8-2.3 4.3 3.6"/>',
  // تمثيل — كلاكيت تصوير
  'تمثيل': '<path d="M5 5.4h14v6.3c0 3.9-3.1 7-7 7s-7-3.1-7-7z"/><circle cx="9.2" cy="10" r="1.1"/><circle cx="14.8" cy="10" r="1.1"/><path d="M9.1 14.1c.9.8 1.9 1.2 2.9 1.2s2-.4 2.9-1.2"/>',
  // صحافة — جورنال مطوي
  'صحافة': '<path d="M4.2 6.1h11.5v12.3H6.4a2.2 2.2 0 01-2.2-2.2z"/><path d="M15.7 8.6h3.5a1.2 1.2 0 011.2 1.2v6.5a2 2 0 01-2 2h-.4"/><path d="M6.9 9.2h6.2M6.9 12.1h6.2M6.9 15h3.9"/>',
  // أخبار — برج بث بموجات
  'أخبار': '<circle cx="12" cy="4.6" r="1.5"/><path d="M12 6.1l4.4 14.3M12 6.1l-4.4 14.3"/><path d="M9.5 14.7h5M8.7 17.7h6.6"/><path d="M6.5 8.1a7.7 7.7 0 000 5.1M17.5 8.1a7.7 7.7 0 010 5.1"/>',
  // ديني — مسجد بقبة ومأذنتين
  'ديني': '<path d="M7 20.4v-6.1a5 5 0 0110 0v6.1"/><circle cx="12" cy="5.4" r="1"/><path d="M12 6.4v2.4"/><path d="M4.7 20.4v-4.9a1.3 1.3 0 012.6 0v4.9"/><path d="M16.7 20.4v-4.9a1.3 1.3 0 012.6 0v4.9"/><path d="M3 20.4h18"/><path d="M10.5 20.4v-2.2a1.5 1.5 0 013 0v2.2"/>'
};
const hobbyIcon = (key, cls) => `<svg class="ic hobby-svg ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HOBBY_ICON_PATHS[key] || ''}</svg>`;

// v136: الأيقونتين SVG اللي بقت مستخدمة في شاشة الرسايل بس (منيو التلات نقط + أفاتار الصديق).
// باقي الواجهة رجعت إيموجي زي ما كانت قبل v130، وأيقونات الهوايات والمحافظة (v129) زي ما هي.
const UI_ICON_PATHS = {
  'user': '<circle cx="12" cy="8" r="3.6"/><path d="M4.6 20.6c0-4.1 3.4-6.6 7.4-6.6s7.4 2.5 7.4 6.6"/>',
  'dots': '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>'
};
const uiIcon = (k, cls) => `<svg class="ui-ic ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI_ICON_PATHS[k] || ''}</svg>`;

const pinIcon = cls => `<svg class="ic gov-map-svg ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.4 6.4l5.2-2.2 6.9 2.2 5.1-2.2v12.7l-5.1 2.2-6.9-2.2-5.2 2.2z"/><path d="M8.6 4.2v12.7M15.5 6.4v12.7"/><path d="M12 8.4a2.5 2.5 0 00-2.5 2.5c0 1.8 2.5 4.4 2.5 4.4s2.5-2.6 2.5-4.4A2.5 2.5 0 0012 8.4z"/><circle cx="12" cy="10.9" r="0.8"/></svg>`
const icon = (name, cls) => name === 'bot' ? houkaIcon(cls) :
  `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
const saveBtnHTML = (label, attrs) =>
  `<button class="save-btn" ${attrs || ''}>${icon('download', 'sm')}<span>${label || 'حفظ'}</span></button>`;


// ---------- كاميرا التطبيق الأصلية (APK) — بتفتح الكاميرا مباشرة من غير معرض ----------
const __zar3aCameraCallbacks = {};
window.__zar3aCameraResult = (id, dataUrl, error) => {
  const cb = __zar3aCameraCallbacks[id];
  if (!cb) return;
  delete __zar3aCameraCallbacks[id];
  cb(dataUrl || null, error || null);
};
function zar3aNativeCamera() {
  // بترجع Promise بـ {dataUrl} أو {error}، أو null لو مفيش جسر أصلي (متصفح)
  if (!window.Zar3aNative || typeof Zar3aNative.openCamera !== 'function') return null;
  return new Promise(resolve => {
    const id = 'cam' + Date.now() + Math.floor(Math.random() * 1e6);
    const timer = setTimeout(() => { delete __zar3aCameraCallbacks[id]; resolve({ error: 'timeout' }); }, 180000);
    __zar3aCameraCallbacks[id] = (dataUrl, error) => { clearTimeout(timer); resolve({ dataUrl, error }); };
    try { Zar3aNative.openCamera(id); }
    catch (e) { clearTimeout(timer); delete __zar3aCameraCallbacks[id]; resolve({ error: 'error' }); }
  });
}
function dataUrlToFile(dataUrl, name) {
  const [head, b64] = String(dataUrl).split(',');
  const mime = (head.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
  const bin = atob(b64); const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], name || 'zar3a-camera.jpg', { type: mime });
}
// زرار كاميرا: جسر أصلي الأول، ولو مفيش (متصفح) يفتح input الكاميرا، ولو اتلغى التصوير ما يفتحش المعرض
async function zar3aCameraPick(fallbackInput, onFile, onError) {
  const native = zar3aNativeCamera();
  if (!native) { if (fallbackInput) fallbackInput.click(); return; }
  const r = await native;
  if (r.dataUrl) { onFile(dataUrlToFile(r.dataUrl)); return; }
  if (r.error === 'cancelled') return;
  if (r.error === 'denied') { if (onError) onError('اسمح لزرعة باستخدام الكاميرا من إعدادات الموبايل وجرّب تاني 📷'); return; }
  if (fallbackInput) fallbackInput.click();
  else if (onError) onError('مش قادر أفتح الكاميرا دلوقتي، جرّب من المعرض 📷');
}




// ---------- v70: ماسح محصول داخل زرعة — كاميرا حية بإطار أخضر ----------
let __cropScannerClose=null;
async function openCropScanner(onFile, fallbackInput, onError){
  document.getElementById('crop-scanner')?.remove();
  const ov=document.createElement('div'); ov.id='crop-scanner'; ov.className='crop-scanner';
  ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true'); ov.setAttribute('aria-label','امسح الصورة');
  ov.innerHTML=`
    <video id="cs-video" autoplay playsinline muted></video>
    <div class="cs-shade cs-shade-top"></div><div class="cs-shade cs-shade-bottom"></div>
    <div class="cs-head">
      <button type="button" class="cs-icon-btn" id="cs-close" aria-label="إغلاق">✕</button>
      <div class="cs-title"><b>امسح الصورة</b><span>حط الورقة المصابة جوه الإطار الأخضر</span></div>
      <button type="button" class="cs-icon-btn" id="cs-flash" aria-label="الفلاش" aria-pressed="false" disabled>⚡</button>
    </div>
    <div class="cs-frame" id="cs-frame" aria-hidden="true">
      <i class="cs-corner tl"></i><i class="cs-corner tr"></i><i class="cs-corner bl"></i><i class="cs-corner br"></i>
      <i class="cs-scanline"></i>
    </div>
    <div class="cs-status" id="cs-status">بنفتح الكاميرا…</div>
    <div class="cs-controls">
      <label class="cs-side-btn" aria-label="من المعرض"><span>🖼️</span><small>المعرض</small><input id="cs-gallery" type="file" accept="image/*" hidden></label>
      <button type="button" class="cs-capture" id="cs-capture" aria-label="التقط الصورة" disabled><i></i></button>
      <button type="button" class="cs-side-btn" id="cs-native" aria-label="كاميرا الموبايل"><span>${cropCameraPlainIcon('cs-native-cam')}</span><small>كاميرا الموبايل</small></button>
    </div>`;
  document.body.appendChild(ov); document.body.classList.add('crop-scanner-open');
  const video=ov.querySelector('#cs-video'), status=ov.querySelector('#cs-status'),
        captureBtn=ov.querySelector('#cs-capture'), flashBtn=ov.querySelector('#cs-flash');
  let stream=null, track=null, flashOn=false, closed=false;
  const unregister=typeof registerBackLayer==='function' ? registerBackLayer('crop-scanner',()=>close()) : ()=>{};
  function stopStream(){ try{stream?.getTracks().forEach(t=>t.stop())}catch(e){} stream=null; track=null; }
  function close(){ if(closed)return; closed=true; stopStream(); unregister(); ov.remove(); document.body.classList.remove('crop-scanner-open'); if(__cropScannerClose===close)__cropScannerClose=null; }
  __cropScannerClose=close;
  ov.querySelector('#cs-close').onclick=close;
  ov.querySelector('#cs-gallery').onchange=e=>{ const f=e.target.files&&e.target.files[0]; if(f){ close(); onFile(f); } };
  ov.querySelector('#cs-native').onclick=()=>{ close(); zar3aCameraPick(fallbackInput,onFile,onError); };
  flashBtn.onclick=async()=>{
    if(!track)return;
    try{
      flashOn=!flashOn;
      await track.applyConstraints({advanced:[{torch:flashOn}]});
      flashBtn.classList.toggle('on',flashOn); flashBtn.setAttribute('aria-pressed',String(flashOn));
      status.textContent=flashOn?'الفلاش شغال ⚡':'الفلاش مقفول';
    }catch(e){ flashOn=false; flashBtn.disabled=true; status.textContent='الفلاش مش متاح في الكاميرا دي'; }
  };
  captureBtn.onclick=()=>{
    if(!video.videoWidth)return;
    const frame=ov.querySelector('#cs-frame').getBoundingClientRect();
    const vw=video.videoWidth, vh=video.videoHeight, dw=innerWidth, dh=innerHeight;
    const scale=Math.max(dw/vw,dh/vh), renderedW=vw*scale, renderedH=vh*scale;
    const offsetX=(dw-renderedW)/2, offsetY=(dh-renderedH)/2;
    // قصّ نفس منطقة الإطار الأخضر من الصورة الأصلية
    let sx=(frame.left-offsetX)/scale, sy=(frame.top-offsetY)/scale;
    let sw=frame.width/scale, sh=frame.height/scale;
    sx=Math.max(0,Math.min(vw-1,sx)); sy=Math.max(0,Math.min(vh-1,sy));
    sw=Math.min(sw,vw-sx); sh=Math.min(sh,vh-sy);
    const outScale=Math.min(1,1600/Math.max(sw,sh));
    const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(sw*outScale)); c.height=Math.max(1,Math.round(sh*outScale));
    c.getContext('2d').drawImage(video,sx,sy,sw,sh,0,0,c.width,c.height);
    ov.classList.add('cs-flashing');
    c.toBlob(blob=>{
      if(!blob){ status.textContent='مش قادر ألتقط الصورة، جرّب تاني'; ov.classList.remove('cs-flashing'); return; }
      const file=new File([blob],'zar3a-crop-scan.jpg',{type:'image/jpeg'});
      close(); onFile(file);
    },'image/jpeg',0.9);
  };
  try{
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia) throw new Error('unsupported');
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
    if(closed){ stopStream(); return; }
    track=stream.getVideoTracks()[0]||null;
    video.srcObject=stream;
    await video.play();
    captureBtn.disabled=false;
    status.textContent='قرّب من العرض وثبّت إيدك، وبعدين دوس زرار التصوير';
    const caps=track&&track.getCapabilities?track.getCapabilities():{};
    if(caps&&caps.torch) flashBtn.disabled=false;
    else { flashBtn.title='الفلاش مش متاح في الكاميرا دي'; }
  }catch(e){
    status.innerHTML='مش قادر أفتح الكاميرا الحية هنا.<br>اختار من المعرض أو افتح كاميرا الموبايل من تحت.';
    ov.classList.add('cs-error');
    if(onError && e && e.name==='NotAllowedError') onError('اسمح لزرعة باستخدام الكاميرا وجرّب تاني 📷');
  }
}

// ---------- ⬇️ حفظ الصور والفيديو والفويس ----------
function mediaFileName(kind, name, mime) {
  const exts = { 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif',
    'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov',
    'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a','audio/mpeg':'mp3','audio/wav':'wav','application/pdf':'pdf','application/msword':'doc','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'docx','application/vnd.ms-excel':'xls','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'xlsx','text/plain':'txt','application/zip':'zip' };
  let n = String(name || '').replace(/[\\/:*?"<>|\r\n]/g, '').trim();
  if (!n) n = 'zar3a-' + (kind || 'media') + '-' + Date.now();
  if (!/\.[a-z0-9]{1,10}$/i.test(n)) n += '.' + (exts[mime] || (kind === 'video' ? 'mp4' : kind === 'audio' ? 'webm' : kind === 'file' ? 'bin' : 'jpg'));
  return n;
}
async function saveMedia(m) {
  // m: {kind, url, dataUrl, name, mime}
  const fname = mediaFileName(m.kind, m.name, m.mime);
  try {
    // جسر أصلي في الـAPK لو متاح في نسخة جاية
    if (window.Zar3aNative && typeof Zar3aNative.downloadFile === 'function' && m.url) {
      Zar3aNative.downloadFile(new URL(m.url + (m.url.includes('?') ? '&' : '?') + 'download=1', location.href).href, fname);
      return;
    }
    if (m.dataUrl) {
      const blob = await (await fetch(m.dataUrl)).blob();
      const file = new File([blob], fname, { type: blob.type || m.mime || 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fname }); return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return;
    }
    if (!IN_APP && m.url) {
      const r = await fetch(m.url + (m.url.includes('?') ? '&' : '?') + 'download=1',
        { credentials:'same-origin', cache:'no-store' });
      if (!r.ok) throw new Error('download failed');
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return;
    }
    // رابط السيرفر: ?download=1 بيرجع attachment، وفي تطبيق أندرويد بيتلقط بـDownloadManager وينزل في التنزيلات
    const a = document.createElement('a');
    a.href = m.url + (m.url.includes('?') ? '&' : '?') + 'download=1';
    a.download = fname; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) {
    if (e && e.name === 'AbortError') return; // المستخدم لغى المشاركة
    toast('مش قادر أحفظ الملف دلوقتي، اتأكد من النت وجرّب تاني ⬇️');
  }
}
function retryMedia72(el) {
  if (!el || el.dataset.retry72) return;
  el.addEventListener('error', () => {
    const n = +(el.dataset.retry72 || 0);
    if (n >= 2 || !el.src || el.src.startsWith('blob:') || el.src.startsWith('data:')) return;
    el.dataset.retry72 = String(n + 1);
    const base = el.src.split('#')[0];
    setTimeout(() => { el.src = base + (base.includes('?') ? '&' : '?') + '_retry=' + Date.now(); if (el.load) el.load(); }, 700 * (n + 1));
  }, true);
}
function openMediaViewer(m) {
  document.getElementById('media-viewer')?.remove();
  const src = esc(m.url || m.dataUrl || '');
  const body = m.kind === 'video'
    ? `<video src="${src}" controls autoplay playsinline style="max-width:100%;max-height:74vh;border-radius:14px;background:#000"></video>`
    : m.kind === 'audio'
    ? `<div style="display:flex;justify-content:center;color:var(--green)"><span class="incoming-ic ib-pink" style="width:84px;height:84px">${icon('mic')}</span></div><audio src="${src}" controls autoplay style="width:min(92vw,420px)"></audio>`
    : `<img src="${src}" alt="صورة" style="max-width:100%;max-height:74vh;border-radius:14px;object-fit:contain">`;
  const ov = document.createElement('div');
  ov.id = 'media-viewer'; ov.className = 'profile-overlay'; ov.style.zIndex = 90;
  ov.innerHTML = `<div class="profile-card" style="max-width:640px">
    <button class="profile-x" aria-label="إغلاق">✕</button>
    <div style="margin:8px 0">${body}</div>
    ${m.name ? `<div class="muted" dir="auto">${esc(m.name)}</div>` : ''}
    <div class="flex" style="margin-top:12px;justify-content:center">
      <button class="save-btn" id="mv-save" style="padding:10px 22px;font-size:1rem">${icon('download')}<span>حفظ</span></button>
      <button class="btn ghost" id="mv-close" style="margin:0">إغلاق</button>
    </div>
    <p class="muted" style="margin-top:8px">${IN_APP ? 'هيتحفظ في تنزيلات الموبايل 📲' : 'هيتنزل على جهازك على طول ⬇️'}</p>
  </div>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.onclick = e => { if (e.target === ov) close(); };
  ov.querySelector('.profile-x').onclick = close;
  ov.querySelector('#mv-close').onclick = close;
  ov.querySelectorAll('img,video,audio').forEach(retryMedia72);
  ov.querySelector('#mv-save').onclick = () => saveMedia(m);
}

const clientUid72 = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
async function api(path, opts = {}) {
  let r;
  const { timeout = 30000, ...fetchOpts } = opts;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl && timeout ? setTimeout(() => ctl.abort(), timeout) : null;
  try {
    r = await fetch(path, { credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }, ...fetchOpts,
      signal: ctl ? ctl.signal : undefined,
      body: fetchOpts.body ? JSON.stringify(fetchOpts.body) : undefined });
  } catch (e) {
    // v99: الشبكة وقعت — لو الطلب ده من اللي بنغطيه أوفلاين نرجع النسخة المحفوظة
    // أو نحفظ التغيير في الطابور بدل ما نرمي المستخدم برسالة خطأ
    const off = await offlineFallback(path, fetchOpts);
    if (off) return off;
    throw new Error('مش قادر أوصل للسيرفر دلوقتي، اتأكد من النت وجرّب تاني.\n' + SUPPORT_TEXT);
  } finally { if (timer) clearTimeout(timer); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = data.error || 'حصلت مشكلة، جرّب تاني';
    throw new Error(r.status >= 500 || !data.error ? msg + '\n' + SUPPORT_TEXT : msg);
  }
  // v99: الشبكة شغالة — نحفظ نسخة للقراءة من غير نت، ولو فيه تغيير مستني نبعته
  offlineRemember(path, fetchOpts.method, data);
  return data;
}
// ---------- v99: وضع أوفلاين حقيقي ----------
// المهندس في الأرض من غير نت: «معاك خطوة بخطوة» و«تقارير الزيارة» و«نوتة المهندس»
// بتتقرأ من نسخة محفوظة على الجهاز، ومكتوب على الشاشة إنها نسخة محفوظة + وقت آخر
// تحديث — عمرها ما تتعرض كأنها لايف. والشغل اللي بيعمله من غير نت (يعلّم خطوة تم،
// يكتب نوتة، يكتب تقرير) بيتحفظ في طابور على الجهاز ويتبعت لوحده أول ما النت يرجع،
// مرة واحدة بس من غير تكرار: الإنشاء بيتبعت بـ clientId والسيرفر بيحفظه مع العنصر،
// فقبل ما نعيد الإرسال بنبص هل العنصر وصل قبل كده؛ والتعديل PUT أصلاً نفس النتيجة لو
// اتعاد (idempotent). الكود ده ما بيشتغلش غير لما fetch نفسها تفشل — مسار الشبكة
// وقت ما النت شغال ما اتغيرش فيه ولا سطر.
const OFF_STORE = 'zar3a_off_v1_';
const OFF_COLLS = { '/api/plans': 'plans', '/api/reports': 'reports', '/api/notes': 'notes' };
const OFF_LABEL = { plans: 'خططك', reports: 'تقاريرك', notes: 'نوتتك' };
const OFF = { down: false, syncing: false, syncedCount: 0, syncedAt: 0, missing: '', viewing: '' };

function offRead(k, dflt) {
  try { const v = localStorage.getItem(OFF_STORE + k); return v === null ? dflt : JSON.parse(v); } catch (e) { return dflt; }
}
function offWrite(k, v) { try { localStorage.setItem(OFF_STORE + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function offCache(coll) { const c = offRead('cache_' + coll, null); return c && Array.isArray(c.items) ? c : null; }
function offCacheSave(coll, items) { return offWrite('cache_' + coll, { items: items || [], savedAt: Date.now() }); }
function offQueue() { const q = offRead('outbox', []); return Array.isArray(q) ? q : []; }
function offQueueSave(q) { return offWrite('outbox', q); }
function offPending() { return offQueue().length; }
const offTime = ms => {
  try { return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(ms)); }
  catch (e) { return new Date(ms).toLocaleString('ar-EG'); }
};
const offNum = n => { try { return Number(n).toLocaleString('ar-EG'); } catch (e) { return String(n); } };

// شريط الحالة: بيظهر بس لما يكون فيه حاجة تتقال (نسخة محفوظة أو تغييرات مستنية)
function offBar() {
  let el = document.getElementById('zar3a-offline-bar');
  if (!el) {
    el = document.createElement('div');
    el.id = 'zar3a-offline-bar';
    el.className = 'off-bar';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  return el;
}
function offStyle() {
  if (document.getElementById('zar3a-offline-style')) return;
  const st = document.createElement('style');
  st.id = 'zar3a-offline-style';
  st.textContent = '.off-bar{position:fixed;left:8px;right:8px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:60;display:none;background:#22301f;color:#fff;border:1.5px solid var(--gold);border-radius:14px;padding:9px 12px;font-size:.82rem;font-weight:800;line-height:1.6;text-align:center;box-shadow:0 10px 26px rgba(14,61,34,.35)}' +
    '.off-bar.on{display:block}.off-bar b{color:#ffd76a}.off-bar .off-sub{display:block;font-weight:600;font-size:.76rem;opacity:.85}';
  document.head.appendChild(st);
}
function offPaint() {
  const pend = offPending();
  let html = '';
  if (OFF.down) {
    const coll = OFF.viewing || '';
    const c = coll ? offCache(coll) : null;
    let saved = c && c.savedAt ? c.savedAt : 0;
    if (!saved) for (const k of Object.keys(OFF_LABEL)) { const cc = offCache(k); if (cc && cc.savedAt > saved) saved = cc.savedAt; }
    const what = OFF.missing
      ? 'مفيش نسخة محفوظة على الجهاز من ' + (OFF_LABEL[OFF.missing] || 'البيانات دي')
      : 'اللي على الشاشة نسخة محفوظة على جهازك' + (saved ? ' — آخر تحديث ' + offTime(saved) : '');
    html = '📴 مش متصل بالنت<br><span class="off-sub">' + what + '</span>';
    if (pend) html += '<span class="off-sub"><b>' + offNum(pend) + (pend === 1 ? ' تغيير مستني النت' : ' تغييرات مستنية النت') + '</b> — هتتبعت لوحدها أول ما يرجع</span>';
  } else if (OFF.syncing) {
    html = '⏳ بنرفع التغييرات اللي اتحفظت (' + offNum(pend) + ')…';
  } else if (OFF.syncedAt && Date.now() - OFF.syncedAt < 9000) {
    html = '✅ اتزامن ' + offNum(OFF.syncedCount) + (OFF.syncedCount === 1 ? ' تغيير' : ' تغييرات') + ' مع السيرفر';
  }
  const el = offBar();
  offStyle();
  if (!html) { el.classList.remove('on'); el.innerHTML = ''; return; }
  el.innerHTML = html;
  el.classList.add('on');
  if (OFF.syncedAt && Date.now() - OFF.syncedAt < 9000) setTimeout(() => offPaint(), 9300);
}
// ملاحظة صريحة جوه الشاشة نفسها لو مفيش نسخة محفوظة خالص من القسم ده
function offMissingNote(coll) {
  const sel = { plans: '#p-list', reports: '#rp-list', notes: '#n-list' }[coll];
  if (!sel) return;
  setTimeout(() => {
    const box = document.querySelector(sel);
    if (!box || box.querySelector('.off-note')) return;
    const n = document.createElement('div');
    n.className = 'card muted off-note';
    n.textContent = 'مفيش نسخة محفوظة على جهازك من ' + (OFF_LABEL[coll] || 'البيانات دي') + '، والنت واقف دلوقتي — أول ما يرجع هتظهر هنا.';
    box.prepend(n);
  }, 0);
}
// بنحفظ نسخة من كل قراءة ناجحة (خطط/تقارير/نوتة) عشان تفتح من غير نت
function offlineRemember(path, method, data) {
  if (String(method || 'GET').toUpperCase() !== 'GET') return;
  const coll = OFF_COLLS[path];
  if (!coll || !data || !Array.isArray(data.items)) return;
  offCacheSave(coll, data.items);
  if (OFF.down) { OFF.down = false; offPaint(); }
  if (offPending()) offSync();
}
function offEnqueue(op) {
  op.id = 'op' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const q = offQueue(); q.push(op); offQueueSave(q);
  return op;
}
function offReplaceLocal(op, item) {
  const c = offCache(op.coll); if (!c) return;
  const i = c.items.findIndex(x => x && (x.id === op.localId || (op.clientId && x.clientId === op.clientId)));
  if (i >= 0) c.items[i] = Object.assign({}, item); else c.items.unshift(item);
  offWrite('cache_' + op.coll, c);
}
function offDropLocal(op) {
  const c = offCache(op.coll); if (!c) return;
  offWrite('cache_' + op.coll, { items: c.items.filter(x => !x || (x.id !== op.localId && x.clientId !== op.clientId)), savedAt: c.savedAt });
}
// النسخة اللي بترجع لما الشبكة تفشل. بترجع null لو الطلب مش من النوع اللي بنغطيه
// (وقتها الخطأ الأصلي بيظهر زي ما هو).
async function offlineFallback(path, fetchOpts) {
  const method = String((fetchOpts && fetchOpts.method) || 'GET').toUpperCase();
  const body = fetchOpts && fetchOpts.body && typeof fetchOpts.body === 'object' ? fetchOpts.body : null;
  OFF.down = true;
  const coll = OFF_COLLS[path];
  if (coll && method === 'GET') {
    OFF.viewing = coll;
    const c = offCache(coll);
    if (c) { OFF.missing = ''; offPaint(); return { items: c.items, savedAt: c.savedAt, offline: true }; }
    OFF.missing = coll; offPaint(); offMissingNote(coll);
    return { items: [], savedAt: 0, offline: true };
  }
  if (coll && method === 'POST') {
    // خطة جديدة محتاجة حساب خطوات وترقيم على السيرفر — بنقولها صريحة بدل ما تفشل في نص الطريق
    if (coll === 'plans') throw new Error('إنشاء خطة جديدة محتاج نت. اللي شغال من غير نت: تعليم خطوة «تم»، وكتابة نوتة أو تقرير زيارة — دول بيتحفظوا على جهازك وبيتبعتوا لوحدهم أول ما النت يرجع.');
    const clientId = 'off' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    const item = Object.assign({}, body, { id: 'offline-' + clientId, clientId, created: Date.now(), _pending: true });
    const c = offCache(coll) || { items: [], savedAt: 0 };
    offCacheSave(coll, [item].concat(c.items));
    offEnqueue({ kind: 'create', coll, path, method: 'POST', body: Object.assign({}, body, { clientId }), clientId, localId: item.id, at: Date.now() });
    offPaint();
    return { item };
  }
  const m = /^\/api\/(plans|reports|notes)\/([^\/]+)$/.exec(path);
  if (m && (method === 'PUT' || method === 'PATCH')) {
    if (m[1] === 'plans' && body) {
      const c = offCache('plans');
      if (c) {
        const i = c.items.findIndex(x => x && x.id === m[2]);
        if (i >= 0) c.items[i] = Object.assign({}, c.items[i], body, { id: c.items[i].id, owner: c.items[i].owner, created: c.items[i].created });
        offWrite('cache_plans', c);
      }
      offEnqueue({ kind: 'update', coll: 'plans', path, method: 'PUT', body, at: Date.now() });
      OFF.viewing = 'plans'; offPaint();
      const it = (offCache('plans') || { items: [] }).items.find(x => x && x.id === m[2]);
      return { item: it || Object.assign({ id: m[2] }, body) };
    }
    throw new Error('التعديل ده محتاج نت. اللي شغال من غير نت: تعليم خطوة في الخطة «تم»، وكتابة نوتة أو تقرير — بيتحفظوا ويتبعتوا لوحدهم أول ما النت يرجع.');
  }
  if (m && method === 'DELETE') throw new Error('الحذف محتاج نت — جرّب تاني لما النت يرجع.');
  return null;
}
async function offFetchJson(path) {
  const r = await fetch(path, { credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' } });
  if (!r.ok) return null;
  return r.json().catch(() => null);
}
// بنقرا من السيرفر من جديد بعد ما الطابور يخلص، عشان الشاشة ترجع لأحدث نسخة حقيقية
async function offRefresh() {
  for (const path of Object.keys(OFF_COLLS)) {
    try {
      const d = await offFetchJson(path);
      if (d && Array.isArray(d.items)) offCacheSave(OFF_COLLS[path], d.items);
    } catch (e) {}
  }
}
// إرسال الطابور بالترتيب، مرة واحدة، وأول ما الشبكة تقع نقف ونكمل بعدين
async function offSync() {
  if (OFF.syncing) return;
  if (!offPending()) { if (OFF.down) offPaint(); return; }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { offPaint(); return; }
  OFF.syncing = true; offPaint();
  let sent = 0;
  for (const op of offQueue().slice()) {
    try {
      if (op.kind === 'create') {
        // لو العنصر وصل السيرفر قبل كده (الرد نفسه ضاع) ما نعملوش نسخة تانية
        const list = await offFetchJson(op.path);
        if (list && Array.isArray(list.items) && list.items.some(x => x && op.clientId && x.clientId === op.clientId)) {
          offQueueSave(offQueue().filter(x => x.id !== op.id));
          offDropLocal(op); sent++;
          continue;
        }
      }
      const res = await fetch(op.path, {
        credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        method: op.method, body: JSON.stringify(op.body)
      });
      if (res.status === 401) { OFF.syncing = false; OFF.down = true; offPaint(); return; }
      if (res.status >= 500 || res.status === 429) throw new Error('لسه مش وقتها');
      if (!res.ok) { offQueueSave(offQueue().filter(x => x.id !== op.id)); offDropLocal(op); continue; }
      const data = await res.json().catch(() => ({}));
      offQueueSave(offQueue().filter(x => x.id !== op.id));
      if (op.kind === 'create' && data && data.item) offReplaceLocal(op, data.item);
      sent++;
    } catch (e) { break; }
  }
  OFF.syncing = false;
  if (sent) {
    OFF.syncedCount = sent; OFF.syncedAt = Date.now();
    if (!offPending()) await offRefresh();
    toast('✅ التغييرات اللي عملتها من غير نت اترفعت للسيرفر (' + offNum(sent) + ')');
  }
  offPaint();
}
window.addEventListener('online', () => { OFF.down = false; offPaint(); offSync(); });
window.addEventListener('offline', () => { OFF.down = true; offPaint(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && offPending()) offSync(); });
setInterval(() => { if (offPending() && !OFF.syncing) offSync(); }, 30000);

function show(view) {
  if (view === 'home' && !navRestoring) { navCurrent = {kind:'home'}; }
  document.body.classList.remove('chat-open'); document.body.classList.remove('houka-open'); document.body.classList.remove('notifications-open');
  const bk = $('#back'); if (bk) bk.style.display = '';
  const prevView = document.querySelector('.view.on');
  const nextView = $('#view-' + view);
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('on'));
  nextView.classList.add('on');
  // v120: الشاشة الجديدة تيجي من الشمال والقديمة تزحف لليمين شوية (٣٦٠ مللي)
  if (prevView && prevView !== nextView && !reduceMotion) {
    clearTimeout(show.__t);
    prevView.classList.remove('view-in');
    nextView.classList.remove('view-out');
    prevView.classList.add('view-out');
    nextView.classList.add('view-in');
    show.__t = setTimeout(() => { prevView.classList.remove('view-out'); nextView.classList.remove('view-in'); }, 380);
  }
  $('#bottomnav').style.display = ME ? 'grid' : 'none';
  // v122: المؤشر الذهبي لازم يتقاس بعد ما الشريط يظهر (قبل كده الشريط مخفي وعرضه صفر)
  if (ME) requestAnimationFrame(() => { try { navGlideCurrent(false); } catch (e) {} });
  $('#head-actions').style.display = ME ? 'flex' : 'none';
  window.scrollTo(0, 0);
}
function section(html) { $('#section-body').innerHTML = html; show('section'); }

// ---------- بروفايل مستخدم تاني: صفحة كاملة جوه التطبيق ----------
let profileSeq=0;
async function openUserProfile(username) {
  const myProfileSeq=++profileSeq;
  document.getElementById('profile-overlay')?.remove();
  const ov = document.createElement('div');
  ov.id = 'profile-overlay'; ov.className = 'profile-overlay profile-page-overlay';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'بروفايل المستخدم');
  ov.innerHTML = `<div class="profile-page">
    <div class="profile-page-top"><button class="profile-back" aria-label="رجوع">${icon('chevron')}<span>رجوع</span></button><b>البروفايل</b><span></span></div>
    <div class="profile-loading"><div class="profile-ava">👤</div><p class="muted">بنجيب بيانات البروفايل…</p></div>
  </div>`;
  document.body.appendChild(ov);
  document.body.classList.add('profile-open');
  const close = () => { ov.remove(); document.body.classList.remove('profile-open'); };
  ov.querySelector('.profile-back').onclick = close;
  ov.onclick = e => { if (e.target === ov) close(); };
  let u;
  try { u = (await api('/api/users/' + encodeURIComponent(username) + '/profile')).profile; }
  catch (e) {
    if (myProfileSeq !== profileSeq || !ov.isConnected) return;
    ov.querySelector('.profile-page').innerHTML = `<div class="profile-page-top"><button class="profile-back">${icon('chevron')}<span>رجوع</span></button><b>البروفايل</b><span></span></div>
      <div class="profile-loading"><p class="muted">${esc(e.message)}</p><button class="btn ghost" id="pf-retry">حاول تاني</button></div>`;
    ov.querySelector('.profile-back').onclick = close;
    ov.querySelector('#pf-retry').onclick = () => openUserProfile(username);
    return;
  }
  if (myProfileSeq !== profileSeq || !ov.isConnected) return;
  const fmtD = d => d ? new Intl.DateTimeFormat('ar-EG', { day:'numeric', month:'long', year:'numeric' }).format(new Date(d)) : '';
  const fmtDT = d => d ? new Intl.DateTimeFormat('ar-EG', { day:'numeric', month:'long', hour:'numeric', minute:'2-digit' }).format(new Date(d)) : '';
  const genderLabel = u.gender === 'female' ? 'أنثى' : u.gender === 'male' ? 'ذكر' : 'غير محدد';
  const initial = esc(String(u.name || u.username || 'ز').trim().charAt(0));
  const statusText = u.status === 'friend' ? 'صديقك على زرعة'
    : u.status === 'pending_received' ? 'بعتلك طلب صداقة'
    : u.status === 'pending_sent' ? 'طلب الصداقة في الانتظار'
    : u.status === 'self' ? 'ده حسابك' : 'مش في أصدقائك لسه';
  const info = [
    ['اللقب', userTitle(u)], ['النوع', genderLabel], ['الصفة', roleLabel(u) || 'غير محددة'],
    ['التخصص', u.specialisation || 'غير مكتوب'],
    ...(String(u.country || 'EG').toUpperCase() === 'EG'
      ? [['المحافظة', u.governorate || 'غير مكتوبة']]
      : [['الدولة', countryOf(u.country)[1]]]),
    ['حالة الصداقة', statusText],
    ...(u.joined ? [['عضو في زرعة من', fmtD(u.joined)]] : []),
    ...(u.status === 'friend' && u.since ? [['أصدقاء من', fmtD(u.since)]] : []),
  ];
  const actions =
    u.status === 'friend' ? `<button class="btn profile-main-action" id="pf-msg">💬 رسالة</button>
      <div class="profile-action-grid">
        <button class="btn ghost" id="pf-heart"${u.heartByMe ? ' disabled' : ''}>${u.heartByMe ? '💖 اتبعتله قلب' : '❤️ قلب'}</button>
        <button class="btn ghost profile-call-btn voice" id="pf-call"><span class="call-action-ic">${icon('phone','sm')}</span> مكالمة</button>
        <button class="btn ghost profile-call-btn video" id="pf-video"><span class="call-action-ic">${icon('video','sm')}</span> فيديو</button>
        <button class="btn ghost profile-danger" id="pf-unfriend">إلغاء الصداقة</button>
      </div>`
    : u.status === 'pending_received' ? `<button class="btn profile-main-action" id="pf-acc">اقبل طلب الصداقة</button>
      <button class="btn ghost profile-danger" id="pf-rej">ارفض الطلب</button>`
    : u.status === 'pending_sent' ? `<button class="btn ghost profile-main-action" disabled>اتبعت طلب الصداقة ✓ في الانتظار</button>`
    : u.status === 'self' ? `<button class="btn profile-main-action" id="pf-me">👤 افتح حسابي وعدّل بياناتي</button>`
    : `<button class="btn profile-main-action" id="pf-add">➕ ابعت طلب صداقة</button>`;
  const mutual = Array.isArray(u.mutualFriends) ? u.mutualFriends : [];
  ov.querySelector('.profile-page').innerHTML = `
    <div class="profile-page-top"><button class="profile-back" aria-label="رجوع">${icon('chevron')}<span>رجوع</span></button><b>البروفايل</b><span class="profile-top-user" dir="ltr">@${esc(u.username)}</span></div>
    <div class="profile-scroll">
      <section class="profile-hero">
        <div class="profile-ava profile-ava-big">${u.photo ? `<img src="${esc(u.photo)}" alt="صورة ${esc(u.name)}">` : `<span>${initial}</span>`}${u.online ? '<i class="profile-online-dot" title="متصل دلوقتي"></i>' : ''}</div>
        <h2 class="profile-name">${esc(u.name)}${founderBadge(u)}</h2>
        <div class="profile-username" dir="ltr">@${esc(u.username)}</div>
        <div class="profile-chips">
          <span>${esc(userTitle(u))}</span><span>${esc(roleLabel(u) || 'مستخدم زرعة')}</span><span>${esc(genderLabel)}</span>
          ${u.governorate ? `<span>📍 ${esc(u.governorate)}</span>` : ''}
        </div>
        <div class="presence ${u.online ? 'on' : ''}">${u.online ? '🟢 متصل دلوقتي' : u.lastActive ? 'آخر نشاط: ' + fmtDT(u.lastActive) : 'غير متصل دلوقتي'}</div>
        <div class="profile-stats">
          <div><b>${Number(u.friendCount || 0).toLocaleString('ar-EG')}</b><span>صديق</span></div>
          <div><b>${Number(u.mutual || mutual.length || 0).toLocaleString('ar-EG')}</b><span>صديق مشترك</span></div>
          <div><b id="pf-hearts">${Number(u.heartCount || 0).toLocaleString('ar-EG')}</b><span>قلب</span></div>
          <div><b>${u.cv ? 'متاح' : '—'}</b><span>السيرة الذاتية</span></div>
        </div>
      </section>

      <section class="profile-section">
        <h3>بياناته</h3>
        <div class="profile-info-grid">${info.map(([k,v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
      </section>

      <section class="profile-section">
        <h3>نبذة عنه</h3>
        ${u.bio ? `<p class="profile-bio profile-bio-full">${esc(u.bio)}</p>` : '<p class="profile-empty">لسه ما كتبش نبذة عن نفسه.</p>'}
      </section>

      <section class="profile-section">
        <h3>السيرة الذاتية</h3>
        ${u.cv ? `<div class="profile-cv profile-cv-full"><b>📄 ${esc(u.cv.name)}</b>
          <div class="muted">${Math.max(1, Math.round(Number(u.cv.size || 0)/1024))} كيلوبايت${u.cv.at ? ' • اترفعت ' + fmtD(u.cv.at) : ''}</div>
          <div class="flex" style="margin-top:10px">
            <a class="btn small" style="text-decoration:none;text-align:center" target="_blank" rel="noopener" href="/api/users/${encodeURIComponent(u.username)}/cv">👁️ عرض الـCV</a>
            <a class="btn small gold" style="text-decoration:none;text-align:center" href="/api/users/${encodeURIComponent(u.username)}/cv?download=1">⬇️ تحميل الـCV</a>
          </div></div>`
        : '<p class="profile-empty">ما حطش سيرة ذاتية ظاهرة في بروفايله.</p>'}
      </section>

      <section class="profile-section">
        <h3>الأصدقاء المشتركون ${mutual.length ? '(' + mutual.length.toLocaleString('ar-EG') + ')' : ''}</h3>
        ${mutual.length ? `<div class="profile-mutuals">${mutual.map(m => `
          <button type="button" class="profile-mutual" data-mutual="${esc(m.username)}">
            <span class="profile-mutual-ava">${m.photo ? `<img src="${esc(m.photo)}" alt="">` : esc(String(m.name || m.username).charAt(0))}</span>
            <span><b>${esc(m.name)}${founderBadge(m)}</b><small>${esc(userTitle(m))}${m.specialisation ? ' • ' + esc(m.specialisation) : ''}</small><small dir="ltr">@${esc(m.username)}</small></span>
            ${m.online ? '<i class="profile-online-dot static"></i>' : ''}
          </button>`).join('')}</div>`
        : '<p class="profile-empty">مفيش أصدقاء مشتركون بينكم لسه.</p>'}
      </section>
      <div class="profile-bottom-space"></div>
    </div>
    <div class="profile-actions profile-actions-sticky">${actions}</div>`;
  ov.querySelector('.profile-back').onclick = close;
  ov.querySelectorAll('[data-mutual]').forEach(b => b.onclick = () => openUserProfile(b.dataset.mutual));
  const on = (id, fn) => { const b = ov.querySelector('#' + id); if (b) b.onclick = fn; };
  const openProfileBtn = (id, e) => ov.querySelector('#' + id) || (e && e.currentTarget);
  on('pf-msg', () => { close(); SECTIONS.friends({ openUsername: u.username, openName: u.name }); });
  on('pf-call', () => { close(); startCall(u.username, false, u.name, u.photo); });
  on('pf-video', () => { close(); startCall(u.username, true, u.name, u.photo); });
  on('pf-me', () => { close(); SECTIONS.account(); });
  // v171: مانمسكش e.currentTarget بعد await (بيبقى null) — بنمسك الزرار قبلها، والعداد بيتحدّث في مكانه
  on('pf-heart', async e => {
    const btn = openProfileBtn('pf-heart', e);
    if (!btn || btn.disabled) return;
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = '… بنبعت القلب';
    try {
      const d = await api('/api/friends/heart', { method:'POST', body:{ username:u.username } });
      const count = ov.querySelector('#pf-hearts');
      if (count && d && typeof d.hearts === 'number') count.textContent = Number(d.hearts).toLocaleString('ar-EG');
      btn.textContent = '💖 ' + (d && d.already ? 'اتبعتله قلب' : 'اتبعت القلب');
      if (d && !d.already) toast('وصل القلب 💖');
    } catch (err) {
      btn.disabled = false; btn.textContent = label;
      toast(friendlyError(err, 'مش قادر أبعت القلب دلوقتي، جرّب تاني'));
    }
  });
  on('pf-unfriend', async () => {
    if (!await confirmModal('متأكد إنك عايز تلغي صداقتك مع @' + u.username + '؟ الشات بينكم هيتقفل.')) return;
    try { await api('/api/friends/remove', { method:'POST', body:{ username:u.username } });
      close(); SECTIONS.friends(); } catch (err) { toast(friendlyError(err, 'مش قادر ألغي الصداقة دلوقتي، جرّب تاني')); } });
  // v171: نفس الفخ — e.currentTarget بيبقى null بعد await، فبنمسك الزرار قبلها
  on('pf-add', async e => {
    const btn = openProfileBtn('pf-add', e);
    if (!btn || btn.disabled) return;
    const label = btn.textContent;
    btn.disabled = true;
    try { await api('/api/friends/request', { method:'POST', body:{ username:u.username } });
      btn.textContent = 'اتبعت طلب الصداقة ✓ في الانتظار'; }
    catch (err) { btn.disabled = false; btn.textContent = label;
      toast(friendlyError(err, 'مش قادر أبعت طلب الصداقة دلوقتي، جرّب تاني')); } });
  const respond = accept => async () => {
    try { await api('/api/friends/respond', { method:'POST', body:{ username:u.username, accept } });
      if (accept) openUserProfile(u.username); else { close(); SECTIONS.friends(); } } catch (err) { toast(err.message); } };
  on('pf-acc', respond(true)); on('pf-rej', respond(false));
}
// أي عنصر عليه data-profile يفتح بروفايل صاحبه (من غير ما يشغّل اللي حواليه)
function bindProfileLinks(root) {
  (root || document).querySelectorAll('[data-profile]').forEach(el => {
    el.onclick = e => { e.stopPropagation(); e.preventDefault(); openUserProfile(el.dataset.profile); };
  });
}
const profileLink = (u, inner) =>
  `<button type="button" class="profile-link" data-profile="${esc(u.username)}" title="شوف بروفايل ${esc(u.name)}">${inner}</button>`;

$('#back').onclick = () => { if (!handleZar3aBack()) show('home'); };

// ---------- v144: اختيار الدولة وطول رقم الموبايل ----------
const COUNTRIES = [["IS","آيسلندا","354",[7],7,"6111234","",0],["ET","إثيوبيا","251",[9,10],10,"0911234567","0",1],["AZ","أذربيجان","994",[9,10],10,"0401234567","0",1],["AM","أرمينيا","374",[8,9],9,"077123456","0",1],["AW","أروبا","297",[7],7,"5601234","",0],["ER","إريتريا","291",[7,8],8,"07123456","0",1],["ES","إسبانيا","34",[9],9,"612345678","",0],["AU","أستراليا","61",[9,10],10,"0412345678","0",1],["EE","إستونيا","372",[8],8,"51234567","",0],["IL","إسرائيل","972",[9,10],10,"0502345678","0",1],["SZ","إسواتيني","268",[8],8,"76123456","",0],["AF","أفغانستان","93",[9,10],10,"0701234567","0",1],["IO","إقليم المحيط الهندي البريطاني","246",[7],7,"3801234","",0],["AR","الأرجنتين","54",[12,13],13,"0111523456789","0",1],["JO","الأردن","962",[9,10],10,"0790123456","0",1],["EC","الإكوادور","593",[9,10],10,"0991234567","0",1],["AE","الإمارات","971",[9,10],10,"0501234567","0",1],["UY","الأوروغواي","598",[8,9],9,"094231234","0",1],["AL","ألبانيا","355",[9,10],10,"0672123456","0",1],["BH","البحرين","973",[8],8,"36001234","",0],["BR","البرازيل","55",[11],11,"11961234567","0",0],["PT","البرتغال","351",[9],9,"912345678","",0],["BS","البهاما","1",[10],10,"2423591234","1",0],["BA","البوسنة والهرسك","387",[8,9],9,"061123456","0",1],["CZ","التشيك","420",[9],9,"601123456","",0],["ME","الجبل الاسود","382",[8,9],9,"060123456","0",1],["DZ","الجزائر","213",[9,10],10,"0551234567","0",1],["BQ","الجزر الكاريبية الهولندية","599",[7],7,"3181234","",0],["DK","الدنمارك","45",[8],8,"34412345","",0],["SA","السعودية","966",[9,10],10,"0512345678","0",1],["SV","السلفادور","503",[8],8,"70123456","",0],["SN","السنغال","221",[9],9,"701234567","",0],["SD","السودان","249",[9,10],10,"0911231234","0",1],["SE","السويد","46",[9,10],10,"0701234567","0",1],["EH","الصحراء الغربية","212",[9,10],10,"0650123456","0",1],["SO","الصومال","252",[8],8,"71123456","0",0],["CN","الصين","86",[11],11,"13123456789","0",0],["IQ","العراق","964",[10,11],11,"07912345678","0",1],["GA","الغابون","241",[8],8,"06031234","",0],["PH","الفلبين","63",[10,11],11,"09051234567","0",1],["CM","الكاميرون","237",[9],9,"671234567","",0],["CD","الكونغو","243",[9,10],10,"0991234567","0",1],["KW","الكويت","965",[8],8,"50012345","",0],["MV","المالديف","960",[7],7,"7712345","",0],["DE","ألمانيا","49",[11,12],12,"015123456789","0",1],["HU","المجر","36",[9,11],11,"06201234567","06",1],["MX","المسكيك","52",[10],10,"2221234567","",0],["MA","المغرب","212",[9,10],10,"0650123456","0",1],["GB","المملكة المتحدة","44",[10,11],11,"07400123456","0",1],["NO","النرويج","47",[8],8,"40612345","",0],["AT","النمسا","43",[9,10],10,"0664123456","0",1],["NE","النيجر","227",[8],8,"93123456","",0],["IN","الهند","91",[10,11],11,"08123456789","0",1],["US","الولايات المتحدة","1",[10],10,"2015550123","1",0],["JP","اليابان","81",[10,11],11,"09012345678","0",1],["YE","اليمن","967",[9,10],10,"0712345678","0",1],["GR","اليونان","30",[10],10,"6912345678","",0],["AG","أنتيغوا وباربودا","1",[10],10,"2684641234","1",0],["AD","أندورا","376",[6],6,"312345","",0],["ID","إندونيسيا","62",[9,10],10,"0812345678","0",1],["AI","أنغويلا","1",[10],10,"2642351234","1",0],["UZ","أوزباكستان","998",[9],9,"912345678","",0],["UG","أوغندا","256",[9,10],10,"0712345678","0",1],["UA","أوكرانيا","380",[9,10],10,"0501234567","0",1],["IR","إيران","98",[10,11],11,"09123456789","0",1],["IE","أيرلندا","353",[9,10],10,"0850123456","0",1],["IT","إيطاليا","39",[10],10,"3123456789","",0],["PG","بابوا غينيا الجديدة","675",[8],8,"70123456","",0],["PY","باراغواي","595",[9,10],10,"0961456789","0",1],["BB","باربادوس","1",[10],10,"2462501234","1",0],["PK","باكستان","92",[10,11],11,"03012345678","0",1],["PW","بالاو","680",[7],7,"6201234","",0],["BM","برمودا","1",[10],10,"4413701234","1",0],["BN","بروناي","673",[7],7,"7123456","",0],["BE","بلجيكا","32",[9,10],10,"0450001234","0",1],["BG","بلغاريا","359",[8,9],9,"043012345","0",1],["BZ","بليز","501",[7],7,"6221234","",0],["BD","بنغلاديش","880",[10,11],11,"01812345678","0",1],["PA","بنما","507",[8],8,"61234567","",0],["BJ","بنين","229",[10],10,"0195123456","",0],["BT","بوتان","975",[8],8,"17123456","",0],["BW","بوتسوانا","267",[8],8,"71123456","",0],["BF","بوركينا فاسو","226",[8],8,"70123456","",0],["BI","بوروندي","257",[8],8,"79561234","",0],["PL","بولندا","48",[9],9,"512345678","",0],["BO","بوليفيا","591",[8],8,"71234567","0",0],["PF","بولينزيا الفرنسية","689",[8],8,"87123456","",0],["PR","بويرتوريكو","1",[10],10,"7872345678","1",0],["PE","بيرو","51",[9],9,"912345678","0",0],["BY","بيلاروسيا","375",[10,11],11,"80294911911","8",1],["TH","تايلند","66",[9,10],10,"0812345678","0",1],["TW","تايوان","886",[9,10],10,"0912345678","0",1],["TM","تركمانستان","993",[8,9],9,"866123456","8",1],["TR","تركيا","90",[10,11],11,"05012345678","0",1],["TT","ترينيداد وتوباغو","1",[10],10,"8682911234","1",0],["TD","تشاد","235",[8],8,"63012345","",0],["CL","تشيلي","56",[9],9,"221234567","",0],["TZ","تنزانيا","255",[9,10],10,"0621234567","0",1],["TG","توغو","228",[8],8,"90112345","",0],["TV","توفالو","688",[6],6,"901234","",0],["TK","توكيلاو","690",[4],4,"7290","",0],["TN","تونس","216",[8],8,"20123456","",0],["TO","تونغا","676",[7],7,"7715123","",0],["TL","تيمور الشرقية","670",[8],8,"77212345","",0],["JM","جامايكا","1",[10],10,"8762101234","1",0],["GI","جبل طارق","350",[8],8,"57123456","",0],["GL","جرينلاند","299",[6],6,"221234","",0],["VG","جزر العذراء","1",[10],10,"2843001234","1",0],["VI","جزر العذراء الامريكية","1",[10],10,"3406421234","1",0],["KM","جزر القمر","269",[7],7,"3212345","",0],["AX","جزر أولاند","358",[9,10],10,"0412345678","0",1],["TC","جزر توركس وكايكوس","1",[10],10,"6492311234","1",0],["SB","جزر سليمان","677",[7],7,"7421234","",0],["FO","جزر فارو","298",[6],6,"211234","",0],["FK","جزر فوكلاند","500",[5],5,"51234","",0],["KY","جزر كايمان","1",[10],10,"3453231234","1",0],["CK","جزر كوك","682",[5],5,"71234","",0],["CC","جزر كوكوس","61",[9,10],10,"0412345678","0",1],["MH","جزر مارشال","692",[7],7,"2351234","1",0],["MP","جزر ماريانا الشمالية","1",[10],10,"6702345678","1",0],["CX","جزيرة كريسماس","61",[9,10],10,"0412345678","0",1],["IM","جزيرة مان","44",[10,11],11,"07924123456","0",1],["NF","جزيرة نورفولك","672",[6],6,"381234","",0],["CF","جمهورية أفريقيا الوسطى","236",[8],8,"70012345","",0],["DO","جمهورية الدومينيكان","1",[10],10,"8092345678","1",0],["CG","جمهورية الكونغو","242",[9],9,"061234567","",0],["AO","جمهورية أنغولا","244",[9],9,"923123456","",0],["ZA","جنوب أفريقيا","27",[9,10],10,"0711234567","0",1],["SS","جنوب السودان","211",[9,10],10,"0977123456","0",1],["GE","جورجيا","995",[9],9,"555123456","0",0],["DJ","جيبوتي","253",[8],8,"77831001","",0],["JE","جيرزي","44",[10,11],11,"07797712345","0",1],["DM","دومينيكا","1",[10],10,"7672251234","1",0],["RW","رواندا","250",[9,10],10,"0720123456","0",1],["RU","روسيا","7",[10,11],11,"89123456789","8",1],["RO","رومانيا","40",[9,10],10,"0712034567","0",1],["ZM","زامبيا","260",[9,10],10,"0955123456","0",1],["ZW","زيمبابوي","263",[9,10],10,"0712345678","0",1],["CI","ساحل العاج","225",[10],10,"0123456789","",0],["WS","ساموا","685",[7],7,"7212345","",0],["AS","ساموا الأمريكية","1",[10],10,"6847331234","1",0],["BL","سان بارتليمي","590",[9,10],10,"0690001234","0",1],["PM","سان بيير وميكلون","508",[6,7],7,"0551234","0",1],["SM","سان مارينو","378",[8],8,"66661212","",0],["VC","سانت فينسنت والغرينادين","1",[10],10,"7844301234","1",0],["KN","سانت كيتس ونيفيس","1",[10],10,"8697652917","1",0],["LC","سانت لوسيا","1",[10],10,"7582845678","1",0],["MF","سانت مارتن","590",[9,10],10,"0690001234","0",1],["SH","سانت هيلينا وأسينشين وتريستان دا كونا","290",[5],5,"51234","",0],["ST","ساو تومي وبرينسيب","239",[7],7,"9812345","",0],["LK","سريلانكا","94",[9,10],10,"0712345678","0",1],["SJ","سفالبارد ويان ماين","47",[8],8,"41234567","",0],["SK","سلوفاكيا","421",[9,10],10,"0912123456","0",1],["SI","سلوفينيا","386",[8,9],9,"031234567","0",1],["SG","سنغافورة","65",[8],8,"81234567","",0],["SY","سوريا","963",[9,10],10,"0944567890","0",1],["SR","سورينام","597",[7],7,"7412345","",0],["CH","سويسرا","41",[9,10],10,"0781234567","0",1],["SL","سيراليون","232",[8,9],9,"025123456","0",1],["SC","سيشل","248",[7],7,"2510123","",0],["SX","سينت مارتن","1",[10],10,"7215205678","1",0],["MK","شمال مقدونيا","389",[8,9],9,"072345678","0",1],["RS","صيربيا","381",[9,10],10,"0601234567","0",1],["TJ","طاجيكستان","992",[9],9,"917123456","",0],["OM","عمان","968",[8],8,"92123456","",0],["GM","غامبيا","220",[7],7,"3012345","",0],["GH","غانا","233",[9,10],10,"0231234567","0",1],["GD","غرينادا","1",[10],10,"4734031234","1",0],["GT","غواتيمالا","502",[8],8,"51234567","",0],["GP","غوادلوب","590",[9,10],10,"0690001234","0",1],["GU","غوام","1",[10],10,"6713001234","1",0],["GF","غويانا","594",[9,10],10,"0694201234","0",1],["GY","غيانا","592",[7],7,"6091234","",0],["GG","غيرنزي","44",[10,11],11,"07781123456","0",1],["GN","غينيا","224",[9],9,"601123456","",0],["GQ","غينيا الاستوائية","240",[9],9,"222123456","",0],["GW","غينيا بيساو","245",[9],9,"955012345","",0],["VU","فانواتو","678",[7],7,"5912345","",0],["FR","فرنسا","33",[9,10],10,"0612345678","0",1],["PS","فلسطين","970",[9,10],10,"0599123456","0",1],["VE","فنزويلا","58",[10,11],11,"04121234567","0",1],["FI","فنلندا","358",[9,10],10,"0412345678","0",1],["VN","فيتنام","84",[9,10],10,"0912345678","0",1],["FJ","فيجي","679",[7],7,"7012345","",0],["CY","قبرص","357",[8],8,"96123456","",0],["QA","قطر","974",[8],8,"33123456","",0],["KG","قيرغيزستان","996",[9,10],10,"0700123456","0",1],["CV","كابو فيردي","238",[7],7,"9911234","",0],["KZ","كازاخستان","7",[10,11],11,"87710009998","8",1],["NC","كاليدونيا الجديدة","687",[6],6,"751234","",0],["HR","كرواتيا","385",[9,10],10,"0921234567","0",1],["KH","كمبوديا","855",[8,9],9,"091234567","0",1],["CA","كندا","1",[10],10,"5062345678","1",0],["CU","كوبا","53",[8,9],9,"051234567","0",1],["CW","كوراساو","599",[8],8,"95181234","",0],["KR","كوريا الجنوبية","82",[10,11],11,"01020000000","0",1],["KP","كوريا الشمالية","850",[10,11],11,"01921234567","0",1],["CR","كوستاريكا","506",[8],8,"83123456","",0],["XK","كوسوفو","383",[8,9],9,"043201234","0",1],["CO","كولومبيا","57",[10],10,"3211234567","0",0],["KI","كيريباتي","686",[8],8,"72001234","0",0],["KE","كينيا","254",[9,10],10,"0712123456","0",1],["RE","لا ريونيون","262",[9,10],10,"0692123456","0",1],["LV","لاتفيا","371",[8],8,"21234567","",0],["LA","لاوس","856",[10,11],11,"02023123456","0",1],["LB","لبنان","961",[8],8,"71123456","0",0],["LU","لوكسمبورغ","352",[9],9,"628123456","",0],["LY","ليبيا","218",[9,10],10,"0912345678","0",1],["LR","ليبيريا","231",[9,10],10,"0770123456","0",1],["LT","ليتوانيا","370",[8,9],9,"061234567","0",1],["LI","ليختنشتاين","423",[9],9,"660234567","0",0],["LS","ليسوتو","266",[8],8,"50123456","",0],["MQ","مارتينيك","596",[9,10],10,"0696201234","0",1],["MO","ماكاو","853",[8],8,"66123456","",0],["MW","مالاوي","265",[9,10],10,"0991234567","0",1],["MT","مالطا","356",[8],8,"96961234","",0],["ML","مالي","223",[8],8,"65012345","",0],["MY","ماليزيا","60",[9,10],10,"0123456789","0",1],["YT","مايوت","262",[9,10],10,"0639012345","0",1],["MG","مدغشقر","261",[9,10],10,"0321234567","0",1],["VA","مدينة الفاتيكان","39",[10],10,"3123456789","",0],["EG","مصر","20",[10,11],11,"01001234567","0",1],["MN","منغوليا","976",[8],8,"88123456","0",0],["MR","موريتانيا","222",[8],8,"22123456","",0],["MU","موريشيوس","230",[8],8,"52512345","",0],["MZ","موزمبيق","258",[9],9,"821234567","",0],["MD","مولدوڤا","373",[8,9],9,"062112345","0",1],["MC","موناكو","377",[9,10],10,"0612345678","0",1],["MS","مونتسرات","1",[10],10,"6644923456","1",0],["MM","ميانمار","95",[8,9],9,"092123456","0",1],["FM","ميكرونيسيا","691",[7],7,"3501234","",0],["NA","ناميبيا","264",[9,10],10,"0811234567","0",1],["NR","ناورو","674",[7],7,"5551234","",0],["NP","نيبال","977",[10],10,"9841234567","0",0],["NG","نيجيريا","234",[10,11],11,"08021234567","0",1],["NI","نيكاراغوا","505",[8],8,"81234567","",0],["NZ","نيوزيلندا","64",[9,10],10,"0211234567","0",1],["NU","نييوي","683",[7],7,"8884012","",0],["HT","هايتي","509",[8],8,"34101234","",0],["HN","هندوراس","504",[8],8,"91234567","",0],["NL","هولندا","31",[9,10],10,"0612345678","0",1],["HK","هونغ كونغ","852",[8],8,"51234567","",0],["WF","واليس وفوتونا","681",[6],6,"821234","",0]];
const COUNTRY_BY_ISO = {}; COUNTRIES.forEach(c => { COUNTRY_BY_ISO[c[0]] = c; });
const COUNTRY_DEFAULT = 'EG';
function countryOf(iso) { return COUNTRY_BY_ISO[String(iso || COUNTRY_DEFAULT).toUpperCase()] || COUNTRY_BY_ISO[COUNTRY_DEFAULT]; }
// v144: المحافظة للمصريين بس — أي دولة تانية شغالة بالدولة
function isEgyptian() { return !ME || !ME.country || String(ME.country).toUpperCase() === 'EG'; }
function myCountryName() { return countryOf(ME && ME.country)[1]; }
function countryMaxLen(iso) { const c = countryOf(iso); return Math.max.apply(null, c[3]); }
function digitsOnly(v) {
  return String(v == null ? '' : v)
    .replace(/[\u0660-\u0669]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u06F0-\u06F9]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\d]/g, '');
}
function normalizeMobile(iso, raw) {
  const c = countryOf(iso);
  let s = digitsOnly(raw);
  if (s.startsWith('00')) s = s.slice(2);
  if (s.startsWith(c[2]) && s.length > Math.max.apply(null, c[3])) s = s.slice(c[2].length);
  if (c[0] === 'EG') {
    if (s.length === 10 && s.startsWith('1')) s = '0' + s;
    return /^01[0-9]{9}$/.test(s) ? s : null;
  }
  const pref = c[6] || '';
  if (c[7] && pref) return s.startsWith(pref) ? (s.length === c[4] ? s : null) : (s.length === c[4] - pref.length ? s : null);
  return s.length === c[4] ? s : null;
}
function mobileErrorMsg(iso) {
  const c = countryOf(iso);
  return 'رقم الموبايل مش مظبوط — ' + c[1] + ' محتاجة ' + c[4] + ' رقم';
}
function paintMobileHint() {
  const sel = document.getElementById('r-country');
  const inp = document.getElementById('r-mobile');
  const hint = document.getElementById('r-mobile-hint');
  if (!inp || !hint) return;
  const c = countryOf(sel ? sel.value : COUNTRY_DEFAULT);
  const digits = digitsOnly(inp.value);
  const ok = !!normalizeMobile(c[0], digits);
  hint.className = 'phone-hint' + (digits.length === 0 ? '' : ok ? ' ok' : ' bad');
  if (!digits.length) { hint.textContent = 'المطلوب ' + c[4] + ' رقم — ' + c[1] + ' — مثال: ' + c[5]; return; }
  if (ok) { hint.textContent = 'تمام ✓ ' + digits.length + ' رقم'; return; }
  const need = c[4] - digits.length;
  hint.textContent = need > 0 ? ('ناقص ' + need + ' رقم — ' + c[1] + ' محتاجة ' + c[4] + ' رقم')
    : ('الرقم أطول من اللازم — ' + c[1] + ' محتاجة ' + c[4] + ' رقم');
}
function applyCountryToPhone() {
  const sel = document.getElementById('r-country');
  const iso = sel ? sel.value : COUNTRY_DEFAULT;
  const c = countryOf(iso);
  const dial = document.getElementById('r-dial');
  if (dial) dial.textContent = '+' + c[2];
  const inp = document.getElementById('r-mobile');
  if (inp) {
    inp.placeholder = c[5] || '';
    inp.maxLength = countryMaxLen(iso);
    inp.dir = 'ltr';
    inp.style.textAlign = 'left';
  }
  paintMobileHint();
}
function setupCountryPicker() {
  const sel = document.getElementById('r-country');
  if (!sel) return;
  if (!sel.options.length) {
    sel.innerHTML = COUNTRIES.map(c => '<option value="' + c[0] + '">' + c[1] + ' \u2066(+' + c[2] + ')\u2069</option>').join('');
  }
  let saved = COUNTRY_DEFAULT;
  try { saved = localStorage.getItem('zar3a_country') || COUNTRY_DEFAULT; } catch (e) {}
  sel.value = COUNTRY_BY_ISO[saved] ? saved : COUNTRY_DEFAULT;
  sel.onchange = () => {
    try { localStorage.setItem('zar3a_country', sel.value); } catch (e) {}
    const inp = document.getElementById('r-mobile');
    if (inp) { const d = digitsOnly(inp.value).slice(0, countryMaxLen(sel.value)); if (inp.value !== d) inp.value = d; }
    applyCountryToPhone();
  };
  const inp = document.getElementById('r-mobile');
  if (inp) {
    inp.oninput = () => {
      const d = digitsOnly(inp.value).slice(0, countryMaxLen(sel.value));
      if (inp.value !== d) inp.value = d;
      paintMobileHint();
    };
    inp.onblur = paintMobileHint;
  }
  applyCountryToPhone();
}
// ---------- v144: إذن الإشعارات — مرة واحدة ويفضل مفعّل على طول ----------
const NOTIF_ASKED_KEY = 'zr3a_notif_asked';
const NOTIF_GRANTED_KEY = 'zr3a_notif_granted';
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function notifGrantedCached() { return lsGet(NOTIF_GRANTED_KEY) === '1'; }
function notifAsked() { return lsGet(NOTIF_ASKED_KEY) === '1'; }
function notifGrantedNow() {
  if (IN_APP) return notifGrantedCached();
  try { return ('Notification' in window) && Notification.permission === 'granted'; } catch (e) { return notifGrantedCached(); }
}
function markNotifAsked() { lsSet(NOTIF_ASKED_KEY, '1'); }
function markNotifGranted() { lsSet(NOTIF_GRANTED_KEY, '1'); lsSet(NOTIF_ASKED_KEY, '1'); }
async function askNotifPermission() {
  if (IN_APP) {
    const bridge = window.Zar3aNative;
    if (bridge && typeof bridge.requestNotificationPermission === 'function') {
      const id = 'perm_' + Date.now();
      const prev = window.__zar3aNotificationPermissionResult;
      const granted = await new Promise(resolve => {
        let done = false;
        window.__zar3aNotificationPermissionResult = (cb, ok) => {
          try { if (prev) prev(cb, ok); } catch (e) {}
          if (cb === id && !done) { done = true; resolve(!!ok); }
        };
        try { bridge.requestNotificationPermission(id); } catch (e) { done = true; resolve(false); }
        setTimeout(() => { if (!done) { done = true; resolve(notifGrantedCached()); } }, 25000);
      });
      markNotifAsked();
      if (granted) markNotifGranted();
      return granted;
    }
    markNotifAsked();
    return false;
  }
  try {
    if (!('Notification' in window)) { markNotifAsked(); return false; }
    if (Notification.permission === 'granted') { markNotifGranted(); return true; }
    if (Notification.permission === 'denied') { markNotifAsked(); return false; }
    const perm = await Notification.requestPermission();
    markNotifAsked();
    if (perm === 'granted') { markNotifGranted(); return true; }
    return false;
  } catch (e) { markNotifAsked(); return false; }
}
function renderNotifPermCard() {
  const card = document.getElementById('nt-perm');
  if (!card) return;
  const granted = notifGrantedNow();
  card.classList.toggle('granted', granted);
  const t = document.getElementById('nt-perm-title');
  const s = document.getElementById('nt-perm-sub');
  const b = document.getElementById('nt-perm-btn');
  if (granted) {
    if (t) t.textContent = 'الإشعارات مفعّلة ✓';
    if (s) s.textContent = 'سماح واحد بس — هتفضل مفعّلة على طول ومش هنسألك تاني.';
    if (b) b.style.display = 'none';
  } else {
    if (t) t.textContent = 'اسمح بالإشعارات';
    if (s) s.textContent = 'مرة واحدة بس وتفضل مفعّلة على طول — الإشعارات هتوصلك حتى والتطبيق مقفول.';
    if (b) { b.style.display = ''; b.disabled = false; b.textContent = 'اسمح'; }
  }
}

// ---------- auth ----------
let authMode = 'register';
setupCountryPicker();
document.addEventListener('DOMContentLoaded', setupCountryPicker);
$('#auth-toggle').onclick = () => {
  authMode = authMode === 'register' ? 'login' : 'register';
  $('#reg-fields').style.display = authMode === 'register' ? '' : 'none';
  $('#login-fields').style.display = authMode === 'login' ? '' : 'none';
  $('#auth-go').textContent = authMode === 'register' ? 'إنشاء حساب' : 'تسجيل الدخول';
  $('#auth-toggle').textContent = authMode === 'register' ? 'عندي حساب، سجّل دخول' : 'لسه معنديش حساب، إنشاء حساب';
  $('#auth-title').textContent = authMode === 'register' ? 'أهلًا بيك في زرعة 🌱' : 'وحشتنا في زرعة 🌱';
  const fg = $('#auth-forgot'); if (fg) fg.style.display = authMode === 'login' ? '' : 'none';
};
// v166: «نسيت كلمة السر؟» — الكود بيروح للجيميل المؤكد
if ($('#auth-forgot')) $('#auth-forgot').onclick = () => {
  $('#rec-step1').style.display = ''; $('#rec-step2').style.display = 'none';
  $('#rec-err1').style.display = $('#rec-ok1').style.display = 'none';
  $('#rec-mobile').value = ''; $('#rec-code').value = ''; $('#rec-pw').value = '';
  show('recover');
};
if ($('#rec-back')) $('#rec-back').onclick = () => show('auth');

// ---------- v166: استعادة كلمة السر بالجيميل ----------
let recMobile = '';
async function recSendCode(){
  const err = $('#rec-err1'), ok = $('#rec-ok1');
  err.style.display = ok.style.display = 'none';
  const mobile = String($('#rec-mobile').value || '').trim();
  if (!mobile) { err.textContent = 'اكتب رقم الموبايل'; err.style.display = 'block'; return; }
  const btn = $('#rec-send'); btn.disabled = true; const old = btn.textContent; btn.textContent = 'جاري الإرسال…';
  try {
    const d = await api('/api/recover/request', { method: 'POST', body: { mobile } });
    if (d.sent) {
      recMobile = mobile;
      $('#rec-hint').textContent = 'الكود راح لـ ' + d.hint + ' — صالح ' + (d.minutes || 15) + ' دقيقة. لو مش لاقيه شوف السبام.';
      $('#rec-step1').style.display = 'none'; $('#rec-step2').style.display = '';
      $('#rec-err2').style.display = $('#rec-ok2').style.display = 'none';
      $('#rec-code').value = ''; $('#rec-pw').value = '';
    } else if (d.needEmail || d.error) {
      err.textContent = d.error || 'مش قادر أبعت الكود دلوقتي'; err.style.display = 'block';
    } else {
      ok.textContent = 'لو الحساب ده فيه جيميل مؤكد، الكود هيوصله.'; ok.style.display = 'block';
    }
  } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
  finally { btn.disabled = false; btn.textContent = old; }
}
if ($('#rec-send')) $('#rec-send').onclick = recSendCode;
if ($('#rec-resend')) $('#rec-resend').onclick = async () => {
  const ok = $('#rec-ok2'); ok.textContent = 'جاري إرسال كود جديد…'; ok.style.display = 'block';
  try {
    const d = await api('/api/recover/request', { method: 'POST', body: { mobile: recMobile || $('#rec-mobile').value } });
    if (d.sent) { $('#rec-hint').textContent = 'الكود راح لـ ' + d.hint + ' — صالح ' + (d.minutes || 15) + ' دقيقة.'; ok.textContent = 'اتبعت كود جديد ✅'; }
    else { ok.textContent = d.error || 'مش قادر أبعت دلوقتي'; }
  } catch (e) { ok.textContent = e.message; }
};
if ($('#rec-go')) $('#rec-go').onclick = async () => {
  const err = $('#rec-err2'), ok = $('#rec-ok2');
  err.style.display = ok.style.display = 'none';
  const code = String($('#rec-code').value || '').replace(/[^0-9]/g, '');
  const np = String($('#rec-pw').value || '');
  if (code.length !== 6) { err.textContent = 'الكود ٦ أرقام'; err.style.display = 'block'; return; }
  if (np.length < 6) { err.textContent = 'كلمة السر الجديدة ٦ حروف على الأقل'; err.style.display = 'block'; return; }
  const btn = $('#rec-go'); btn.disabled = true; const old = btn.textContent; btn.textContent = 'جاري التغيير…';
  try {
    const d = await api('/api/recover', { method: 'POST', body: { mobile: recMobile || $('#rec-mobile').value, code, newPassword: np } });
    ME = d.user; enterApp(); toast('كلمة السر اتغيرت، وكل الأجهزة القديمة خرجت ✅', 6000);
  } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
  finally { btn.disabled = false; btn.textContent = old; }
};

// ---------- v166: شيت تأكيد الجيميل ----------
function emailConfirmSheet(opts){
  const o = opts || {};
  document.querySelector('.em-confirm-ov')?.remove();
  const ov = document.createElement('div');
  ov.className = 'em-confirm-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:260;background:rgba(10,20,15,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px';
  ov.innerHTML = '<div class="card" style="width:min(520px,100%);margin:0 0 8px">' +
    '<h2 style="margin-top:0">أكّد جيميلك 📧</h2>' +
    '<p class="muted" id="emc-hint">' + (o.hint ? ('بعتنالك كود ٦ أرقام على ' + esc(o.hint)) : 'بنبعت كود ٦ أرقام على جيميلك.') + '</p>' +
    '<label>الكود (٦ أرقام)</label><input id="emc-code" inputmode="numeric" maxlength="6" dir="ltr" style="text-align:left;letter-spacing:6px">' +
    '<div class="err" id="emc-err"></div><div class="ok" id="emc-ok"></div>' +
    '<div style="height:10px"></div><button class="btn" id="emc-go">أكّد</button>' +
    '<div style="height:8px"></div><button class="btn ghost" id="emc-resend">ابعت كود تاني</button>' +
    '<div style="height:8px"></div><button class="btn ghost" id="emc-later">بعدين</button></div>';
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.querySelector('#emc-later').onclick = close;
  ov.querySelector('#emc-resend').onclick = async () => {
    const ok = ov.querySelector('#emc-ok'); ok.textContent = 'جاري الإرسال…'; ok.style.display = 'block';
    try { const d = await api('/api/email/send', { method: 'POST', body: {} }); ok.textContent = 'اتبعت كود جديد على ' + d.hint; }
    catch (e) { ok.textContent = e.message; }
  };
  ov.querySelector('#emc-go').onclick = async () => {
    const err = ov.querySelector('#emc-err'), ok = ov.querySelector('#emc-ok');
    err.style.display = ok.style.display = 'none';
    const code = String(ov.querySelector('#emc-code').value || '').replace(/[^0-9]/g, '');
    if (code.length !== 6) { err.textContent = 'الكود ٦ أرقام'; err.style.display = 'block'; return; }
    try {
      const d = await api('/api/email/confirm', { method: 'POST', body: { code } });
      ME = d.user; close(); toast('جيميلك اتأكد ✅', 5000);
    } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
  };
  setTimeout(() => { const i = ov.querySelector('#emc-code'); if (i) i.focus(); }, 120);
}

$('#auth-go').onclick = async () => {
  const err = $('#auth-err'); err.style.display = 'none';
  try {
    let body;
    if (authMode === 'register') {
      const sel = document.getElementById('r-country');
      const iso = sel ? sel.value : COUNTRY_DEFAULT;
      const mobile = normalizeMobile(iso, $('#r-mobile').value);
      if (!mobile) throw new Error(mobileErrorMsg(iso));
      body = { name: $('#r-name').value, mobile, country: iso, dial: countryOf(iso)[2],
        username: $('#r-username').value, gender: $('#r-gender').value, role: $('#r-role').value, password: $('#auth-pw').value,
        email: ($('#r-email') ? $('#r-email').value : '') };
    } else {
      body = { identifier: $('#l-id').value, password: $('#auth-pw').value };
    }
    const d = await api('/api/' + authMode, { method: 'POST', body });
    ME = d.user; enterApp(); applyPendingOnboarding();
    if (authMode === 'register') {
      const typedEmail = (($('#r-email') && $('#r-email').value) || '').trim();
      if (d.emailSent) emailConfirmSheet({ hint: d.emailHint });
      else if (typedEmail) toast(d.emailError || 'الحساب اتفتح، بس كود تأكيد الجيميل مابعتش. جرّب من «حسابي».', 6000);
      else toast('الحساب اتفتح ✅ — تقدر تضيف جيميلك وتأكده من «حسابي» وقت ما تحب.', 5000);
    }
  } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
};
async function doLogout() { stopRinging(); if (callState) await endCall(true); hideIncoming(); await api('/api/logout', { method: 'POST' }).catch(() => {}); ME = null; try { localStorage.removeItem('zar3a_me_offline'); } catch (e) {} show('auth'); }
function paintAvatar() {
  $('#head-account').innerHTML = ME && ME.photo ? `<img src="${ME.photo}" alt="حسابي">` : '👤';
}
// ---------- v88: أصوات الإشعارات ورنات المكالمات (٥ + ٥، معاينة وحفظ) ----------
let audioCtx = null, lastUnread = null;
const NOTIF_SOUNDS = [
  ['classic','🔔','الكلاسيكي','نغمة زرعة الأصلية'],
  ['sprout','🌱','البرعم','طالعة لفوق بخفة'],
  ['droplet','💧','نقطة المية','نازلة بهدوء زي الري'],
  ['bell','🛎️','الجرس','واضحة ورنانة'],
  ['soft','🌙','الهادي','أهدى حاجة لليل'],
];
const CALL_RINGTONES = [
  ['classic','📞','الكلاسيكية','رنة زرعة الأصلية'],
  ['garden','🌿','الحديقة','ناعمة ومتدرجة'],
  ['sunrise','🌅','الشروق','بتعلى واحدة واحدة'],
  ['breeze','🍃','النسمة','خفيفة ورايحة جاية'],
  ['clear','🔊','الواضحة','أعلى صوت عشان ما تفوتكش'],
];
const soundChoice = (kind, value) => {
  const list = kind === 'ring' ? CALL_RINGTONES : NOTIF_SOUNDS;
  return list.some(x => x[0] === value) ? value : 'classic';
};
function notificationSoundId() {
  const fromAccount = ME && ME.notifPrefs && ME.notifPrefs.notificationSound;
  if (fromAccount) return soundChoice('notif', fromAccount);
  try { return soundChoice('notif', localStorage.getItem('zr3a_notification_sound')); } catch (e) { return 'classic'; }
}
function callRingtoneId() {
  const fromAccount = ME && ME.notifPrefs && ME.notifPrefs.callRingtone;
  if (fromAccount) return soundChoice('ring', fromAccount);
  try { return soundChoice('ring', localStorage.getItem('zr3a_call_ringtone')); } catch (e) { return 'classic'; }
}
function syncSoundSettings() {
  try {
    localStorage.setItem('zr3a_notification_sound', notificationSoundId());
    localStorage.setItem('zr3a_call_ringtone', callRingtoneId());
  } catch (e) {}
  try {
    if (window.Zar3aNative && typeof Zar3aNative.setNotificationSound === 'function')
      Zar3aNative.setNotificationSound(notificationSoundId());
  } catch (e) {}
}
function notifSoundOn() {
  if (ME && ME.notifPrefs && ME.notifPrefs.sound === false) return false;
  try { return localStorage.getItem('zr3a_notif_sound') !== '0'; } catch (e) { return true; }
}
function unlockAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') return audioCtx.resume();
  } catch (e) {}
  return Promise.resolve();
}
let soundPreviewAudio = null, soundPreviewKey = '';
function stopSoundPreview() {
  if (soundPreviewAudio) { try { soundPreviewAudio.pause(); soundPreviewAudio.currentTime = 0; } catch (e) {} }
  soundPreviewAudio = null; soundPreviewKey = '';
  document.querySelectorAll('[data-sound-preview]').forEach(b => {
    b.classList.remove('playing'); b.innerHTML = '▶️ اسمع';
  });
}
function previewSound(kind, id, btn) {
  const key = kind + ':' + id;
  if (soundPreviewKey === key && soundPreviewAudio && !soundPreviewAudio.paused) { stopSoundPreview(); return; }
  stopSoundPreview();
  const a = new Audio('/sounds/' + kind + '-' + soundChoice(kind, id) + '.wav?v=90');
  a.preload = 'auto'; a.volume = 1;
  soundPreviewAudio = a; soundPreviewKey = key;
  if (btn) { btn.classList.add('playing'); btn.innerHTML = '⏹️ وقّف'; }
  a.onended = stopSoundPreview;
  a.onerror = () => { stopSoundPreview(); toast('مش قادر أشغّل الصوت دلوقتي، جرّب تاني 🔊'); };
  a.play().catch(() => { stopSoundPreview(); toast('دوس اسمع تاني عشان الصوت يشتغل 🔊'); });
}
function playChime(kind, force) {
  if (!force && !notifSoundOn()) return;
  stopSoundPreview();
  const a = new Audio('/sounds/notif-' + notificationSoundId() + '.wav?v=90');
  a.preload = 'auto';
  a.volume = kind === 'prayer' ? 0.72 : 1;
  a.play().catch(() => {});
  if (navigator.vibrate) navigator.vibrate(kind === 'plan' ? [160, 70, 160, 70, 220] : kind === 'prayer' ? [120, 80, 120] : [80, 50, 80]);
}
async function refreshBadge() {
  if (!ME) return;
  try {
    const d = await api('/api/notifications');
    const b = $('#bell-badge');
    b.textContent = d.unread > 99 ? '99+' : d.unread;
    b.style.display = d.unread ? 'flex' : 'none';
    if (lastUnread !== null && d.unread > lastUnread) {
      const fresh = (d.items || []).filter(n => !n.read).slice(0, d.unread - lastUnread);
      const plan = fresh.some(n => n.meta && n.meta.kind === 'plan-step');
      const prayer = fresh.some(n => /صلاة|صليت|أذان|الكهف/.test((n.title || '') + (n.body || '')));
      playChime(plan ? 'plan' : prayer ? 'prayer' : 'notif');
      fresh.slice().reverse().forEach(queueNotificationBanner);
    }
    lastUnread = d.unread;
  } catch (e) {}
  try {
    const m = await api('/api/messages');
    const mb = $('#msg-badge');
    if (mb) { mb.textContent = m.totalUnread > 99 ? '99+' : m.totalUnread;
      mb.style.display = m.totalUnread ? 'flex' : 'none'; }
  } catch (e) {}
}
setInterval(refreshBadge, 30000);
document.addEventListener('pointerdown', () => unlockAudio(), { once: true });
$('#bell').onclick = () => SECTIONS.notifications();
const _mb = $('#head-messages'); if (_mb) _mb.onclick = () => SECTIONS.messages();
$('#head-account').onclick = () => SECTIONS.account();
$('#home-notifs').onclick = () => SECTIONS.notifications();

function paintGreeting() {
  if (!ME) return;
  const h = new Date().getHours();
  $('#greet').textContent = (h < 12 ? 'صباح الخير' : 'مساء الخير') + ' يا ' + userTitle() + ' ' + ME.name.split(' ')[0] + ' 🌱';
}
// المستخدمين القدام: نسألهم مرة في الرئيسية، ويقدروا يغيروا بعدين من حسابي
function renderIdentityPrompt() {
  const box = $('#identity-prompt'); if (!box || !ME) return;
  const dismissed = (() => { try { return localStorage.getItem('zr3a_identity_prompt_' + ME.username) === '1'; } catch (e) { return false; } })();
  if (!ME.needsIdentity || dismissed) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="card" style="border-color:var(--gold)">
    <h2>🌱 عرّفنا بنفسك يا ${esc(userTitle())}</h2>
    <p class="muted">اختار ذكر ولا أنثى، ومهندس ولا مهتم بالزراعة، عشان نناديك باللقب الصح.</p>
    <div class="flex">
      <div><label>ذكر ولا أنثى؟</label><select id="id-gender">
        <option value="">اختار…</option>
        <option value="male" ${ME.gender === 'male' ? 'selected' : ''}>ذكر</option>
        <option value="female" ${ME.gender === 'female' ? 'selected' : ''}>أنثى</option>
      </select></div>
      <div><label>مهندس ولا مهتم بالزراعة؟</label><select id="id-role">
        <option value="">اختار…</option>
        <option value="engineer" ${ME.role === 'engineer' ? 'selected' : ''}>مهندس زراعي</option>
        <option value="interested" ${ME.role === 'interested' ? 'selected' : ''}>مهتم بالزراعة</option>
      </select></div>
    </div>
    <div class="err" id="id-err"></div>
    <div class="flex" style="margin-top:12px">
      <button class="btn small" id="id-save">احفظ</button>
      <button class="btn small ghost" id="id-later">بعدين</button>
    </div>
  </div>`;
  $('#id-later').onclick = () => {
    try { localStorage.setItem('zr3a_identity_prompt_' + ME.username, '1'); } catch (e) {}
    box.innerHTML = '';
  };
  $('#id-save').onclick = async () => {
    const err = $('#id-err'); err.style.display = 'none';
    try {
      const d = await api('/api/profile', { method: 'POST', body: {
        gender: $('#id-gender').value, role: $('#id-role').value } });
      ME = d.user; paintGreeting(); renderIdentityPrompt();
    } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
  };
}
function cacheMeOffline() {
  try {
    if (!ME) return;
    const { name, username, gender, role, theme, chatTheme, notifPrefs, isFounder, lat, lon, locLabel } = ME;
    localStorage.setItem('zar3a_me_offline', JSON.stringify({ name, username, gender, role, theme, chatTheme, notifPrefs, isFounder, lat, lon, locLabel }));
  } catch (e) {}
}
// ---------- v126: المحافظة — سؤال مرة واحدة + ناس من نفس محافظتك ----------
const GOVS_EG = ['القاهرة','الجيزة','الإسكندرية','القليوبية','الشرقية','الدقهلية','الغربية','المنوفية','البحيرة','كفر الشيخ','دمياط','بورسعيد','الإسماعيلية','السويس','شمال سيناء','جنوب سيناء','البحر الأحمر','الفيوم','بني سويف','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','الوادي الجديد','مطروح'];
function govPickerHTML(current) {
  return `<div style="text-align:right">
    <label for="gov-pick" style="display:block;margin-bottom:6px">اختار محافظتك</label>
    <select id="gov-pick" style="width:100%">${GOVS_EG.map(g => `<option value="${esc(g)}"${g === current ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select>
    <p class="muted" style="margin-top:8px">هنوريك الناس اللي من نفس محافظتك في قسم الأصدقاء.</p></div>`;
}
let __govAsking = false;
async function askGovernorate(force) {
  if (!ME || __govAsking) return false;
  if (!isEgyptian()) return false; // v144: المحافظة للمصريين بس
  if (!force) {
    if (ME.governorate) return false;
    try { if (localStorage.getItem('zr3a_gov_asked') === '1') return false; } catch (e) {}
  }
  __govAsking = true;
  try { localStorage.setItem('zr3a_gov_asked', '1'); } catch (e) {}
  try {
    const p = appModal({ title: 'انت من محافظة إيه؟', iconHTML: pinIcon(), bodyHTML: govPickerHTML(ME.governorate || ''),
      buttons: [{ label: 'حفظ المحافظة', value: true, kind: 'gold' }, { label: 'بعدين', value: false, kind: 'ghost' }] });
    let picked = ME.governorate || GOVS_EG[0];
    const sel = document.getElementById('gov-pick');
    if (sel) { picked = sel.value || picked; sel.onchange = () => { picked = sel.value; }; }
    const ok = await p;
    if (!ok || !picked) return false;
    const d = await api('/api/profile', { method: 'POST', body: { governorate: picked } });
    if (d && d.user) { ME = d.user; try { cacheMeOffline(); } catch (e) {} }
    else ME.governorate = picked;
    toast('محافظتك اتسجلت: ' + picked);
    if (typeof paintGreeting === 'function') paintGreeting();
    return true;
  } catch (e) { toast(e && e.message ? e.message : 'مش قادر أحفظ المحافظة دلوقتي'); return false; }
  finally { __govAsking = false; }
}

// ---------- v127: الهواية المفضلة — خطوة بعد المحافظة، وبحوكا بيتكلم فيها ----------
const HOBBIES = ['الزراعة','كورة','رسم','أغاني','صحة ورياضة','فن','تمثيل','صحافة','أخبار','ديني'];
function hobbyPickerHTML(current) {
  return `<div style="text-align:right">
    <p class="muted" style="margin:0 0 10px">اختار هوايتك المفضلة، وحوكا هيبقى يعرف يتكلم معاك فيها.</p>
    <div class="hobby-grid" role="radiogroup" aria-label="هوايتك المفضلة">
      ${HOBBIES.map((h, i) => `<button type="button" class="hobby-pick${i === 0 ? ' wide' : ''}${h === current ? ' on' : ''}" role="radio" aria-checked="${h === current}" data-hobby="${esc(h)}">
        <span class="hobby-ic" aria-hidden="true">${hobbyIcon(h)}</span><b>${esc(h)}</b></button>`).join('')}
    </div></div>`;
}
let __hobbyAsking = false;
async function askHobby(force) {
  if (!ME || __hobbyAsking) return false;
  if (!force) {
    if (ME.hobby) return false;
    try { if (localStorage.getItem('zr3a_hobby_asked') === '1') return false; } catch (e) {}
  }
  __hobbyAsking = true;
  try { localStorage.setItem('zr3a_hobby_asked', '1'); } catch (e) {}
  try {
    const p = appModal({ title: 'إيه هوايتك المفضلة؟', iconHTML: hobbyIcon('الزراعة'), bodyHTML: hobbyPickerHTML(ME.hobby || ''),
      buttons: [{ label: 'حفظ الهواية', value: true, kind: 'gold' }, { label: 'بعدين', value: false, kind: 'ghost' }] });
    let picked = ME.hobby || '';
    const grid = document.querySelector('.hobby-grid');
    if (grid) grid.onclick = e => {
      const b = e.target.closest && e.target.closest('[data-hobby]'); if (!b) return;
      picked = b.dataset.hobby;
      grid.querySelectorAll('.hobby-pick').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
    };
    const ok = await p;
    if (!ok || !picked) return false;
    const d = await api('/api/profile', { method: 'POST', body: { hobby: picked } });
    if (d && d.user) { ME = d.user; try { cacheMeOffline(); } catch (e) {} }
    else ME.hobby = picked;
    toast('هوايتك اتسجلت: ' + picked + ' — حوكا بقى عارفها');
    return true;
  } catch (e) { toast(e && e.message ? e.message : 'مش قادر أحفظ الهواية دلوقتي'); return false; }
  finally { __hobbyAsking = false; }
}

function enterApp() {
  if (ME && ME.notifPrefs && ME.notifPrefs.onboardingDone) obMarkSeen();
  cacheMeOffline();
  syncThemeFromAccount(); syncChatThemeFromAccount(); syncSoundSettings();
  paintGreeting(); renderIdentityPrompt();
  paintAvatar(); show('home'); loadWeatherSaved(); refreshBadge(); startCallPolling(); syncSalawatNative();
  setTimeout(() => {
    askGovernorate().catch(() => {}).then(() => { setTimeout(() => { askHobby().catch(() => {}); }, 350); });
  }, 1400);
}

// clock + dates
setInterval(() => {
  const now = new Date();
  $('#clock').textContent = now.toLocaleTimeString('ar-EG');
  try {
    const hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
    const greg = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
    $('#dates').textContent = greg + ' • ' + hijri;
  } catch (e) {}
}, 1000);

// ---------- tiles ----------
const TILES = [
 ['diagnose','','صوّر المحصول','صوّر واحنا نقولك فيه إيه','#e8f5e9','#1d6b3f'],
 ['plans','🌱','معاك خطوة بخطوة','خطة زراعة يوم بيوم','#e7f4ea','#2e7d32'],
 ['guide','📖','دليل المحصول','مواعيد وحصاد وإجراءات','#fff4d6','#b8860b'],
 ['fert','🧪','برنامج تسميدي','برنامج حسب عمر النبات','#e3f0ff','#1565c0'],
 ['reports','📋','تقارير الزيارة','تقرير رسمي PDF','#fdecea','#b3261e'],
 ['notes','🗒️','نوتة المهندس','ملاحظاتك ومزارعك','#f3e8fd','#6a1b9a'],
 ['deeni','','ديني','أذكار وصلاة وقرآن','#e0f2f1','#00695c'],
 ['inherit','⚖️','الميراث الشرعي','قسمة الأرض والتركة','#fff0e0','#e65100'],
 ['pest','🐛','المبيد المناسب','اسم مبيد مناسب على طول','#f1f8e9','#558b2f'],
 ['jobs','💼','توظيف','فرص مهندسين وعمال','#e8eaf6','#283593'],
 ['houka','','حوكا AI','اسأل أي حاجة','#f7f1e5','#d9a62e'],
 ['friends','','الأصدقاء','ابحث واتكلم مع زمايلك','#eef8f1','#1d6b3f'],
 ['today','☀️','مهام النهاردة','كل اللي عليك النهاردة في شاشة','#fff4d6','#b8860b'],
 ['messages','💬','الرسايل','محادثاتك مع أصدقاءك','#e3f2fd','#1565c0'],
 ['notifications','🔔','الإشعارات','طقس وصلاة وتذكيرات','#fff8e1','#f9a825'],
 ['account','👤','حسابي','بروفايلك وإعداداتك','#efebe9','#5d4037'],
];
$('#tiles').innerHTML = TILES.map(t =>
 `<button class="tile" data-sec="${t[0]}"><div class="ic" style="background:${t[4]};border-color:${t[5]}">${t[0]==='diagnose' ? cropCameraIcon('tile-crop-camera') : t[0]==='deeni' ? deeniMainIcon('tile-deeni') : t[0]==='houka' ? houkaIcon('tile-houka') : t[0]==='friends' ? friendsIcon('tile-friends') : t[1]}</div><b>${t[2]}</b><span>${t[3]}</span></button>`).join('');
document.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => SECTIONS[b.dataset.sec]());
document.querySelectorAll('#bottomnav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#bottomnav button').forEach(x => x.classList.remove('on'));
  b.classList.add('on');
  try { navGlideTo(b, true); } catch (e) {}
  if (b.dataset.go === 'home') { navStack = []; backLayers = []; show('home'); } else SECTIONS[b.dataset.go]();
});

// ---------- v120: المؤشر الذهبي بيتزحلق بين تابات الشريط السفلي ----------
function navGlideTo(btn, animate) {
  const nav = document.getElementById('bottomnav'); if (!nav || !btn) return;
  let g = nav.querySelector('#nav-glide');
  if (!g) { g = document.createElement('div'); g.id = 'nav-glide'; nav.appendChild(g); nav.classList.add('has-glide'); }
  const ni = btn.querySelector('.ni') || btn;
  const nr = nav.getBoundingClientRect(), r = ni.getBoundingClientRect();
  if (!nr.width || !r.width) return;
  g.style.transition = animate === false ? 'none' : '';
  g.style.opacity = '1';
  g.style.left = (r.left - nr.left) + 'px';
  g.style.top = (r.top - nr.top) + 'px';
  g.style.width = r.width + 'px';
  g.style.height = r.height + 'px';
}
function navGlideCurrent(animate) {
  const nav = document.getElementById('bottomnav');
  if (!nav) return;
  navGlideTo(nav.querySelector('button.on'), animate);
}

// ---------- weather (Open-Meteo, no key) ----------
const WMO = {0:'صافي ☀️',1:'صافي غالبًا 🌤️',2:'غائم جزئيًا ⛅',3:'غائم ☁️',45:'ضباب 🌫️',48:'ضباب 🌫️',51:'رذاذ 🌦️',53:'رذاذ 🌦️',55:'رذاذ 🌦️',61:'مطر خفيف 🌧️',63:'مطر 🌧️',65:'مطر غزير 🌧️',80:'زخات مطر 🌦️',81:'زخات مطر 🌧️',82:'زخات غزيرة ⛈️',95:'عاصفة رعدية ⛈️'};
function agriAdvice(d) {
  const tips = [];
  const tmin = Math.min(...d.temperature_2m_min.slice(0, 3)), tmax = Math.max(...d.temperature_2m_max.slice(0, 3));
  const rain = d.precipitation_sum.slice(0, 3).reduce((a, b) => a + b, 0);
  const wind = Math.max(...(d.wind_speed_10m_max || [0]).slice(0, 3));
  if (tmin <= 5) tips.push('⚠️ صقيع محتمل: غطِّ الشتلات الحساسة واروِ قبل الفجر إن أمكن.');
  if (tmax >= 38) tips.push('🔥 موجة حر: ري الصبح بدري أو آخر النهار، وتجنب الرش وقت الظهيرة.');
  if (rain >= 5) tips.push('🌧️ مطر متوقع: أجّل الرش والتسميد الورقي لحد ما المطر يخلص.');
  if (wind >= 30) tips.push('💨 رياح قوية: أجّل رش المبيدات عشان ما تنجرفش.');
  if (!tips.length) tips.push('✅ الجو مناسب للري والرش والعمليات الزراعية العادية.');
  return tips;
}
// اسم مكان الطقس لازم يبان دايمًا (مدينة/منطقة + محافظة)، مش «موقعك الحالي» بس
const cleanPlacePart = v => String(v || '').replace(/[📍🌤️]/g, '').replace(/\s+/g, ' ').trim();
const isGenericPlace = v => !cleanPlacePart(v) || /^(موقعك الحالي|موقعي|الموقع الحالي|current location)$/i.test(cleanPlacePart(v));
function formatPlace(parts) {
  const out = [];
  for (const part of parts || []) {
    const v = cleanPlacePart(part);
    if (!v || isGenericPlace(v)) continue;
    const norm = v.replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    if (out.some(x => x.replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي') === norm)) continue;
    // «محافظة البحيرة» و«البحيرة» نفس الحاجة، ما نكررهاش
    if (out.some(x => norm.replace(/^محافظه\s+/, '') === x.replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^محافظه\s+/, ''))) continue;
    out.push(v);
  }
  return out.slice(0, 3).join('، ');
}
async function reverseGeocodePlace(lat, lon, current) {
  const key = 'zr3a_place_' + Number(lat).toFixed(3) + '_' + Number(lon).toFixed(3);
  try { const cached = localStorage.getItem(key); if (cached) return cached; } catch (e) {}
  const timedFetch = async url => {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 4500);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  };
  let place = '';
  // Nominatim/OpenStreetMap بالعربي أولًا، وبيشتغل للموقع الحالي والمحفوظ
  try {
    const d = await timedFetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' +
      encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon) + '&zoom=12&addressdetails=1&accept-language=ar');
    const a = d.address || {};
    place = formatPlace([a.suburb || a.neighbourhood || a.village || a.town || a.city || a.municipality,
      a.city || a.town || a.county || a.state_district, a.state]);
  } catch (e) {}
  // BigDataCloud المجاني بديل للموقع الحالي من جهاز المستخدم نفسه (حسب شروطه)
  if (!place && current) try {
    const d = await timedFetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' +
      encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) + '&localityLanguage=ar');
    place = formatPlace([d.locality, d.city, d.principalSubdivision]);
  } catch (e) {}
  if (place) try { localStorage.setItem(key, place); } catch (e) {}
  return place;
}
async function resolveWeatherLabel(lat, lon, label, current) {
  const clean = cleanPlacePart(label);
  if (clean === 'أبو حمص') return 'أبو حمص، البحيرة';
  // لو الاسم ناقص (عام أو مدينة من غير محافظة) نكمّله من الإحداثيات
  if (isGenericPlace(clean) || !clean.includes('،')) {
    const found = await reverseGeocodePlace(lat, lon, current).catch(() => '');
    if (found) {
      if (isGenericPlace(clean)) return found;
      const first = cleanPlacePart(clean.split('،')[0]);
      const norm = v => v.replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
      if (norm(found).includes(norm(first))) return found;
      const gov = found.split('،').map(cleanPlacePart).filter(Boolean).pop();
      if (gov && norm(gov) !== norm(first)) return formatPlace([clean, gov]);
    }
  }
  return isGenericPlace(clean) ? 'أبو حمص، البحيرة' : clean;
}
// v97: آخر طقس اتجاب بيتحفظ هنا عشان «مهام النهاردة» تعرض نفس البيانات
// من غير ما تطلبها تاني من الشبكة (الكارت في الرئيسية هو اللي بيجيبها).
let lastWeather = null;
async function fetchWeather(lat, lon, label, opts) {
  $('#weather-body').textContent = 'بنجيب الطقس…';
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto&forecast_days=7`;
    const [d, place] = await Promise.all([
      fetch(u).then(r => r.json()),
      resolveWeatherLabel(lat, lon, label, !!(opts && opts.current))
    ]);
    lastWeather = { current: d.current, daily: d.daily, place, at: Date.now() };
    const days = d.daily.time.map((t, i) => {
      const name = new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(new Date(t + 'T12:00'));
      return `<div class="day">${name}<b>${Math.round(d.daily.temperature_2m_max[i])}°/${Math.round(d.daily.temperature_2m_min[i])}°</b>${(WMO[d.daily.weather_code[i]] || '').split(' ').pop()}<br>${d.daily.precipitation_sum[i] > 0 ? d.daily.precipitation_sum[i] + 'مم' : ''}</div>`;
    }).join('');
    // اسم الموقع يظهر مرة واحدة بس في سطر «📍 موقعك»، والتفاصيل تبدأ بالحرارة والرطوبة
    const locEl = $('#weather-location');
    if (locEl) locEl.textContent = '📍 موقعك: ' + place;
    $('#weather-body').innerHTML =
      `<div class="home-weather-now">دلوقتي ${Math.round(d.current.temperature_2m)}° ${WMO[d.current.weather_code] || ''}، رطوبة ${d.current.relative_humidity_2m}%</div>` +
      `<div class="weather-days">${days}</div>` +
      agriAdvice(d.daily).map(t => `<div class="home-weather-advice">${t}</div>`).join('');
    localStorage.setItem('zr3a_loc', JSON.stringify({ lat, lon, label: place }));
    if (ME) { ME.lat = lat; ME.lon = lon; ME.locLabel = place;
      api('/api/profile', { method: 'POST', body: { lat, lon, locLabel: place } }).catch(() => {}); }
  } catch (e) { $('#weather-body').textContent = 'مش قادر أجيب الطقس دلوقتي، اتأكد من النت وجرّب تاني.'; }
}
async function weatherByCity(city) {
  $('#weather-body').textContent = 'بندوّر على المدينة…';
  try {
    const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(city) + '&count=1&language=ar')).json();
    if (!g.results || !g.results.length) { $('#weather-body').textContent = 'مش لاقي المدينة دي، جرّب اسم تاني أو استخدم موقعك.'; return; }
    const r = g.results[0];
    const place = formatPlace([r.name, r.admin1, r.country_code && r.country_code !== 'EG' ? r.country : '']);
    fetchWeather(r.latitude, r.longitude, place || r.name);
  } catch (e) { $('#weather-body').textContent = 'حصلت مشكلة، جرّب تاني.'; }
}
function loadWeatherSaved() {
  try { const l = JSON.parse(localStorage.getItem('zr3a_loc'));
    if (l && typeof l.lat === 'number' && typeof l.lon === 'number') return fetchWeather(l.lat, l.lon, l.label); } catch (e) {}
  if (ME && typeof ME.lat === 'number' && typeof ME.lon === 'number')
    return fetchWeather(ME.lat, ME.lon, ME.locLabel);
  fetchWeather(31.106, 30.309, 'أبو حمص، البحيرة');
}
// v97: طقس النهاردة لشاشة «مهام النهاردة» — نفس مصدر كارت الرئيسية (Open-Meteo)،
// وبيستخدم آخر طقس متجاب لو لسه طازة (أقل من نص ساعة) بدل ما يطلب الشبكة تاني.
// v98: force=true بيجيب الفوركاست تاني مهما كان عمره (تحديث الشاشة المفتوحة).
async function todayWeather(force) {
  if (!force && lastWeather && Date.now() - lastWeather.at < 30 * 60 * 1000) return lastWeather;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('zr3a_loc')); } catch (e) {}
  const lat = (saved && typeof saved.lat === 'number') ? saved.lat : (ME && typeof ME.lat === 'number') ? ME.lat : 31.106;
  const lon = (saved && typeof saved.lon === 'number') ? saved.lon : (ME && typeof ME.lon === 'number') ? ME.lon : 30.309;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto&forecast_days=7`;
    const d = await fetch(u).then(r => r.json());
    if (!d || !d.daily || !d.current) return null;
    lastWeather = { current: d.current, daily: d.daily, place: (saved && saved.label) || (ME && ME.locLabel) || '', at: Date.now() };
    return lastWeather;
  } catch (e) { return null; }
}
// ---------- v98: الطقس بيحرّك الخطة ----------
// خطوة رش أو ري وقعت على يوم الطقس مش مناسب ليه: بتتعلم بسبب واضح من نفس
// حدود تنبيهات كارت الطقس فوق (agriAdvice): مطر ٥ مم أو أكتر، رياح ٣٠ كم/س
// أو أكتر — مفيش رقم جديد ومفيش قاعدة زراعية مخترعة. ومع السبب بنقترح أقرب
// يوم مناسب من نفس الفوركاست السبعة. التحذير بيتحسب وقت العرض من آخر فوركاست
// مش متخزن على الخطوة، فلو الطقس اتغير التحذير بيتغير معاه لوحده.
const WX_RAIN_MM = 5, WX_WIND_KMH = 30;
const WX_STEP_KINDS = ['spray', 'water']; // اللي الطقس بيمنع عمله من خطوات الخطة
const wxIsWxStep = kind => WX_STEP_KINDS.includes(kind);
function wxDayAt(daily, iso) {
  if (!daily || !Array.isArray(daily.time)) return null;
  const i = daily.time.indexOf(iso);
  if (i < 0) return null;
  return { i, date: iso,
    rain: Number((daily.precipitation_sum || [])[i] || 0),
    wind: Number((daily.wind_speed_10m_max || [])[i] || 0) };
}
// أسباب المنع من حدود التطبيق نفسها — مصفوفة فاضية يعني اليوم مناسب للنوع ده
function wxWhy(kind, day) {
  const out = [];
  if (!day || !wxIsWxStep(kind)) return out;
  const rain = Math.round(day.rain * 10) / 10, wind = Math.round(day.wind);
  if (rain >= WX_RAIN_MM) out.push({ t: 'rain', text: 'مطر متوقع ' + rain + ' مم' });
  if (kind === 'spray' && wind >= WX_WIND_KMH) out.push({ t: 'wind', text: 'رياح ' + wind + ' كم/س' });
  return out;
}
// أقرب يوم بعد يوم الخطوة ينفع لنفس النوع، من أيام الفوركاست المتاحة
function wxNextGood(daily, kind, iso) {
  if (!daily || !Array.isArray(daily.time)) return null;
  const at = daily.time.indexOf(iso);
  for (let i = (at < 0 ? 0 : at + 1); i < daily.time.length; i++) {
    const day = wxDayAt(daily, daily.time[i]);
    if (day && !wxWhy(kind, day).length) return day;
  }
  return null;
}
const wxDayParts = (iso, opts) => {
  if (!iso) return [];
  const parts = new Intl.DateTimeFormat('ar-EG', opts).formatToParts(new Date(iso + 'T12:00'));
  return ['weekday', 'day', 'month'].map(t => (parts.find(x => x.type === t) || {}).value).filter(Boolean);
};
const wxDayLabel = iso => wxDayParts(iso, { weekday: 'long', day: 'numeric', month: 'long' }).join(' ');
const wxDayShort = iso => wxDayParts(iso, { weekday: 'long', day: 'numeric' }).join(' ');
// يوم الخطوة بالكلام: النهاردة / بكرة / اسم اليوم
function wxWhenWord(iso) {
  const today = tdDayISO();
  if (iso === today) return 'النهاردة';
  if (iso === addDays(today, 1)) return 'بكرة';
  return wxDayLabel(iso);
}
function wxFlagHTML(kind, iso, opt) {
  const why = wxWhy(kind, wxDayAt(lastWeather && lastWeather.daily, iso));
  if (!why.length) return '';
  const o = opt || {}, hasRain = why.some(w => w.t === 'rain');
  const head = (hasRain ? '🌧️ ' : '💨 ') + wxWhenWord(iso) + ' ' + why.map(w => w.text).join(' + ');
  const hasWind = why.some(w => w.t === 'wind');
  const advice = kind === 'spray'
    ? (hasRain && hasWind ? 'أجّل الرش لحد ما المطر يخلص والرياح تهدى.'
      : hasRain ? 'أجّل الرش لحد ما المطر يخلص.'
      : 'بلاش رش النهاردة عشان المبيد ما ينجرفش.')
    : 'مش محتاج تروي قبل مطر زي ده.';
  const good = wxNextGood(lastWeather && lastWeather.daily, kind, iso);
  const sug = good
    ? '<div class="wx-sugg">أقرب يوم مناسب: <b>' + wxDayLabel(good.date) + '</b> (مطر ' + Math.round(good.rain * 10) / 10 + ' مم، رياح ' + Math.round(good.wind) + ' كم/س)</div>'
    : '<div class="wx-sugg wx-none">مفيش يوم مناسب في توقعات الأسبوع الجاي — شوف الطقس بكرة الصبح.</div>';
  const move = good && o.planId && o.stepIndex != null
    ? `<button type="button" class="wx-move" data-wx-move="${esc(o.planId)}" data-wx-i="${o.stepIndex}" data-wx-to="${good.date}">أجّلها لـ ${wxDayShort(good.date)}</button>`
    : '';
  return `<div class="wx-flag"><div class="wx-head"><b>${head}</b> — ${advice}</div>${sug}${move}</div>`;
}
// بيملا خانات التحذير اللي في الشاشة المفتوحة من آخر فوركاست — بيتنادى بعد كل
// رسم وبعد أي تحديث للطقس، والشاشة بتفضل على أحدث فوركاست مش على يوم الخطة.
function wxPaint(root) {
  root = root || document;
  const filled = [];
  root.querySelectorAll('.wx-slot').forEach(el => {
    const html = el.dataset.wxKind ? wxFlagHTML(el.dataset.wxKind, el.dataset.wxDate,
      { planId: el.dataset.wxPlan, stepIndex: el.dataset.wxI == null || el.dataset.wxI === '' ? null : +el.dataset.wxI }) : '';
    if (el.innerHTML !== html) el.innerHTML = html;
    el.classList.toggle('on', !!html);
    if (html) {
      const card = el.closest('.card');
      if (card && !filled.includes(card)) filled.push(card);
    }
    el.querySelectorAll('[data-wx-move]').forEach(b => b.onclick = () => wxPostpone(b.dataset.wxMove, +b.dataset.wxI, b.dataset.wxTo, b));
  });
  root.querySelectorAll('.wx-note').forEach(n => n.remove());
  if (filled.length) {
    const n = document.createElement('p');
    n.className = 'wx-note';
    n.textContent = '⚠️ التحذير مبني على نفس حدود تنبيهات الطقس في التطبيق: مطر ' + WX_RAIN_MM + ' مم أو أكتر، ورياح ' + WX_WIND_KMH + ' كم/س أو أكتر.';
    filled[0].appendChild(n);
  }
}
// تأجيل الخطوة لليوم المقترح: نفس PUT /api/plans/:id اللي تعليم «تم» بيستخدمه
async function wxPostpone(planId, stepIndex, toISO, btn) {
  if (btn) btn.disabled = true;
  try {
    const { items } = await api('/api/plans');
    const pl = items.find(x => x.id === planId);
    if (!pl) throw new Error('الخطة مش موجودة، حدّث الصفحة وجرّب تاني.');
    const steps = (pl.steps || []).map((s, i) => i === stepIndex ? Object.assign({}, s, { date: toISO }) : s);
    await api('/api/plans/' + planId, { method: 'PUT', body: { steps } });
    toast(`اتأجلت لـ ${wxDayShort(toISO)} ✅ — الطقس هناك مناسب`);
    if (wxRefresh) wxRefresh();
  } catch (e) { if (btn) btn.disabled = false; toast(e.message); }
}
let wxRefresh = null;

$('#city-go').onclick = () => { const c = $('#city').value.trim(); if (c) weatherByCity(c); };
$('#gps-go').onclick = async () => {
  const askCityOrRetry = async (title, intro) => {
    const choice = await locationModal({ title, intro, primaryLabel: 'جرّب تاني' });
    if (choice && choice.action === 'city') { $('#city').value = choice.city; weatherByCity(choice.city); }
    else if (choice && choice.action === 'primary') $('#gps-go').click();
  };
  if (!navigator.geolocation) return askCityOrRetry('تحديد الموقع مش متاح هنا', 'المتصفح ده مش بيدعم تحديد الموقع، بس تقدر تكتب مدينتك يدويًا.');
  $('#weather-body').textContent = 'بنحدد موقعك… اسمح بالموقع لو ظهر طلب الإذن.';
  navigator.geolocation.getCurrentPosition(
    p => fetchWeather(p.coords.latitude, p.coords.longitude, '', { current: true }),
    () => askCityOrRetry('مش قادر أحدد موقعك', 'غالبًا إذن الموقع مقفول عن زرعة. فعّله بالخطوات دي، أو اكتب مدينتك يدويًا.'),
    { timeout: 10000 });
};

// ---------- helpers ----------
const cropImg = (crop, small) => crop && crop.img
  ? `<img class="crop-img${small ? ' small' : ''}" src="${crop.img}" alt="${esc(crop.name)}" loading="lazy" onerror="this.style.display='none'">` : '';
const cropByName = name => CROPS.find(c => c.name === name || name && name.includes(c.name.replace(/ \(.*/, '')));
const cropOptions = sel => CROPS.map(c => `<option ${c.name === sel ? 'selected' : ''}>${c.name}</option>`).join('');
const fmtDate = iso => new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00'));
function addDays(iso, n) { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }

function genSteps(crop, start, irrigation, area) {
  const D = crop.days;
  if (crop.name === 'النعناع') return [[0,'تجهيز الأرض وتنظيف النجيل والسعد والحشائش المعمرة وإضافة السماد العضوي المتحلل'],[0,'زراعة المدادات/الشتلات السليمة على ٢٠–٣٠ سم في وجود الرطوبة — '+scaledSeedText(crop,area)],[2,'ري خفيف للتثبيت وفحص الجور الغائبة دون تغريق'],[10,'ترقيع الجور الغائبة وعزيق سطحي وإزالة الحشائش وهي صغيرة'],[25,'فحص المن والصدأ وظهر الورقة + دفعة أزوت مقسمة حسب التربة وعدد الحشات'],[45,'ضبط الري ('+irrigation+') على رطوبة ثابتة بلا غدق + تنظيف الحشائش والحدود'],[70,'تقييم طول السيقان والرائحة والسوق: طازج أم مجفف أم زيت، وتجهيز الحش والتجفيف/التقطير'],[90,'أول حشة عند الجاهزية غالبًا: صباحًا بعد الندى وترك ٥–١٠ سم فوق الأرض'],[97,'بعد الحشة: تنظيف البقايا المصابة ثم ري وتسميد مقسم لبدء نمو جديد'],[140,'حشة تالية حسب النمو والسوق + فحص الصدأ والمن وفترة أمان أي رش'],[190,'حشة/تقييم إنتاج ورق أو زيت وتسجيل الوزن والجودة والتكلفة'],[240,'تجديد البقع الضعيفة ومراجعة خطة السنة الثانية أو التجديد والدورة بعد ٢–٣ سنوات']].map(([off,text])=>({date:addDays(start,off),text,done:false}));
  if (crop.name === 'الورد') return [[0,'اختيار مكان مشمس ٦ ساعات وتجهيز تربة عميقة جيدة الصرف وكمبوست متحلل'],[0,'زراعة الشتلات بالمسافة حسب النوع وري غزير للتثبيت دون بلل الورق'],[7,'فحص الرطوبة والذبول وتثبيت الدعامة للمتسلق/الشجري وإزالة سرطانات الأصل'],[21,'ملش عضوي بعيد قليلًا عن الساق + فحص المن والبقعة السوداء وظهر الورقة'],[45,'تسميد خفيف متوازن بعد الري في النمو النشط حسب الملصق والتربة'],[75,'تشكيل خفيف وإزالة الميت والمتقاطع والزهر الذابل حتى ورقة خماسية قوية'],[110,'متابعة البراعم والتربس والأكاروس وضبط الري العميق عند القاعدة'],[150,'قطف صباحي عند بدء تفتح البرعم ووضع السيقان فورًا في ماء نظيف'],[210,'تقليم تنظيف بعد موجة إزهار — والرامبلر يُقلم بعد إزهاره لا في الشتاء'],[300,'مراجعة الخريف: كمبوست وفحص أمراض وتجهيز تقليم يناير–فبراير للأنواع المكررة'],[365,'تقييم سنة كاملة: عدد السيقان الصالحة وعمر الفازة وأفضل صنف لمكانك وسوقك']].map(([off,text])=>({date:addDays(start,off),text,done:false}));
  const raw = [
    [0, 'تجهيز الأرض والحرث والتسوية وإضافة السماد العضوي' + (area ? ` — لمساحتك ${area.label}: سماد عضوي متحلل تقريبًا ${fmtNum(10*area.feddan)}–${fmtNum(20*area.feddan)} م³، وسوبر فوسفات عند التجهيز ${fmtNum(150*area.feddan)}–${fmtNum(200*area.feddan)} كجم (إرشادي وحسب تحليل التربة)` : '')],
    [0, 'الزراعة/الشتل — الكمية التقريبية: ' + scaledSeedText(crop, area)],
    [2, 'رية الزراعة والتأكد من الإنبات/تثبيت الشتلات'],
    [Math.round(D * .08), 'ترقيع الجور الغائبة وخربشة أولى ومكافحة حشائش'],
    [Math.round(D * .15), 'خف النباتات الزائدة + دفعة تسميد أزوتي أولى'],
    [Math.round(D * .25), 'عزيق وترديم (حسب المحصول) + فحص آفات وأمراض' + (area ? ` — كل ١٠ مم ري على مساحتك = ${fmtNum(irrigationLiters(area,10))} لتر ماء` : '')],
    [Math.round(D * .35), 'دفعة تسميد ثانية + ري منتظم (' + irrigation + ') بدون تغريق'],
    [Math.round(D * .5), 'فحص شامل: آفات/أمراض/نقص عناصر، ورش وقائي عند الحاجة حسب الملصق'],
    [Math.round(D * .65), 'دفعة تسميد أخيرة (بوتاسيوم لجودة الثمار) وتقليل الأزوت'],
    [Math.round(D * .8), 'متابعة النضج وضبط الري، ووقف الرش قبل الحصاد بفترة الأمان PHI'],
    [Math.round(D * .93), 'تقليل/وقف الري قبل الحصاد حسب المحصول'],
    [D, 'الحصاد: ' + crop.harvest],
  ];
  return raw.map(([off, text]) => ({ date: addDays(start, off), text, done: false }));
}

// ---------- sections ----------
const SECTIONS = {};

// معاك خطوة بخطوة
SECTIONS.plans = async function (prefillCrop, focus) {
  section(`<div class="card"><h2>🌱 معاك خطوة بخطوة</h2>
    <p class="muted">🔔 هنفكرك بصوت قبل كل خطوة بيوم «بكرة عندك كذا» وصباح يومها — تقدر تغيّر المعاد أو تقفلها من إعدادات الإشعارات.</p>
    <div id="p-img"></div>
    <label>هتزرع إيه؟</label><select id="p-crop">${cropOptions(prefillCrop)}</select>
    ${areaPickerHTML('p',1,'feddan')}
    <div class="flex"><div><label>نوع التربة</label><select id="p-soil"><option>طينية</option><option>رملية</option><option>طميية</option><option>صفراء</option></select></div><div></div></div>
    <div class="flex"><div><label>طريقة الري</label><select id="p-irr"><option>غمر</option><option>تنقيط</option><option>رش</option><option>محوري</option></select></div>
    <div><label>تاريخ البدء</label><input id="p-start" type="date" value="${new Date().toISOString().slice(0,10)}"></div></div>
    <div style="height:12px"></div><button class="btn" id="p-create">اعمل الخطة</button>
    <div class="err" id="p-err"></div></div>
    <div id="p-list"></div>
    <details class="phi-opt" id="p-phi"><summary>🧪 سجّل رشّة (اختياري)</summary>
    <div class="phi-body">
    <p class="muted">لو فترة الأمان مكتوبة على ملصق العبوة وعندك الرقم، تقدر تسجّلها هنا والتطبيق يحسب أول يوم يبقى فيه الحصاد آمن ويضيفه خطوة في خطة المحصول (والإشعارات هتفكرك قبل الميعاد بيوم وفي صباح يومه). ولو مش عارف الرقم، سيبها زي ما هي — الخطة شغالة عادي من غيرها ومفيش حاجة ناقصة.</p>
    <label>الخطة/المحصول</label><select id="p-phi-plan"><option value="">اختار من خططك</option></select>
    <div class="flex"><div><label>المبيد/المنتج</label><input id="p-phi-product" placeholder="اسم المنتج"></div>
    <div><label>تاريخ الرش</label><input id="p-phi-date" type="date" value="${new Date().toISOString().slice(0,10)}"></div></div>
    <div class="flex"><div><label>فترة الأمان PHI (بالأيام)</label><input id="p-phi-days" type="number" min="0" max="365" step="1" inputmode="numeric" placeholder="الرقم اللي على الملصق"></div>
    <div><label>مصدر الرقم</label><input id="p-phi-source" placeholder="ملصق العبوة"></div></div>
    <p class="muted">⚠️ فترة الأمان بتتاخد من ملصق العبوة أو من مصدر مكتوب بس. التطبيق مش بيخترع رقم، ولو الرقم مش مكتوب عندك راجع الملصق قبل ما تسجل.</p>
    <div style="height:10px"></div><button class="btn" id="p-phi-save">سجّل الرشّة واحسب يوم الحصاد الآمن</button>
    <div class="err" id="p-phi-err"></div>
    </div></details>`);
  bindAreaPicker('p');
  const updImg = () => { const el=$('#p-img'); if(el) el.innerHTML = cropImg(CROPS.find(c => c.name === $('#p-crop').value), true); };
  $('#p-crop').onchange = updImg; updImg();
  const render = async () => {
    const { items } = await api('/api/plans');
    const phiSel = $('#p-phi-plan');
    if (phiSel) {
      const cur = phiSel.value;
      phiSel.innerHTML = '<option value="">' + (items.length ? 'اختار من خططك' : 'مفيش خطط لسه — اعمل خطة الأول') + '</option>' + items.map(pl =>
        `<option value="${esc(pl.id)}"${pl.id === cur ? ' selected' : ''}>${esc(pl.crop)} — ${esc(pl.areaLabel || (pl.area + ' فدان'))} (بدء ${fmtDate(pl.start)})</option>`).join('');
    }
    $('#p-list').innerHTML = items.map(pl => {
      const done = pl.steps.filter(s => s.done).length;
      const ordered = pl.steps.map((s, i) => ({ s, i }))
        .sort((a, b) => String(a.s.date).localeCompare(String(b.s.date)) || a.i - b.i);
      return `<div class="card">${cropImg(cropByName(pl.crop), true)}<h2>${esc(pl.crop)} — ${esc(pl.areaLabel || (pl.area + ' فدان'))}</h2>
      <div class="muted">تربة ${esc(pl.soil)} • ري ${esc(pl.irrigation)} • بدء ${fmtDate(pl.start)} • أنجزت ${done}/${pl.steps.length}</div>
      ${ordered.map(({ s, i }) => {
        const kind = tdKindOf(s.text).key;
        const wxSlot = !s.done && wxIsWxStep(kind)
          ? `<div class="wx-slot" data-wx-kind="${kind}" data-wx-date="${esc(s.date)}" data-wx-plan="${esc(pl.id)}" data-wx-i="${i}"></div>` : '';
        return `<div class="step ${s.done ? 'done' : ''} ${focus && focus.planId === pl.id && +focus.stepIndex === i ? 'focus-step' : ''}" id="step-${pl.id}-${i}"><input type="checkbox" data-plan="${pl.id}" data-i="${i}" ${s.done ? 'checked' : ''}>
        <div class="st"><b>${fmtDate(s.date)}</b><br>${esc(s.text)}${wxSlot}</div></div>`;
      }).join('')}
      <div style="height:10px"></div><button class="btn ghost small" data-del="${pl.id}">حذف الخطة</button></div>`;
    }).join('') || '<div class="card muted">لسه معملتش خطط، اعمل أول خطة فوق 🌱</div>';
    wxPaint();
    document.querySelectorAll('#p-list input[type=checkbox]').forEach(cb => cb.onchange = async () => {
      const { items } = await api('/api/plans');
      const pl = items.find(x => x.id === cb.dataset.plan);
      pl.steps[+cb.dataset.i].done = cb.checked;
      await api('/api/plans/' + pl.id, { method: 'PUT', body: { steps: pl.steps } });
      render();
    });
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (await confirmModal('تحذف الخطة دي؟')) { await api('/api/plans/' + b.dataset.del, { method: 'DELETE' }); render(); }
    });
  };
  $('#p-create').onclick = async () => {
    try {
      const crop = CROPS.find(c => c.name === $('#p-crop').value);
      const start = $('#p-start').value;
      const area = readArea('p');
      if (!(area.m2 > 0)) throw new Error('اكتب مساحة صحيحة أكبر من صفر');
      await api('/api/plans', { method: 'POST', body: {
        crop: crop.name, area: area.feddan, areaLabel: area.label, areaUnit: area.unit, areaM2: area.m2, soil: $('#p-soil').value,
        irrigation: $('#p-irr').value, start, steps: genSteps(crop, start, $('#p-irr').value, area) } });
      render();
    } catch (e) { const x = $('#p-err'); if(x){x.textContent = e.message; x.style.display = 'block';} }
  };
  // فترة الأمان قبل الحصاد (PHI) — اختياري (v100): مطوي تحت سطر «سجّل رشّة (اختياري)»
  // آخر الشاشة، ومش جزء من مسار «اعمل الخطة». الرقم لازم يكون من ملصق العبوة أو من
  // مصدر مكتوب — مفيش رقم افتراضي في التطبيق، ولو مسجّلش حاجة الخطة بتشتغل زي ما هي. الخطوة بتتضاف آخر الخطة (مش بترتيب التاريخ)
  // عشان ترقيم الخطوات القديمة ما يتغيرش، والعرض بيرتب بالتاريخ في render.
  $('#p-phi-save').onclick = async () => {
    const err = $('#p-phi-err'); err.style.display = 'none';
    const fail = m => { err.textContent = m; err.style.display = 'block'; };
    try {
      const planId = $('#p-phi-plan').value;
      if (!planId) return fail('اختار الخطة اللي اترشت الأول — لو مفيش خطة للمحصول ده، اعملها من فوق.');
      const product = $('#p-phi-product').value.trim();
      if (!product) return fail('اكتب اسم المبيد/المنتج زي ما هو على العبوة.');
      const sprayDate = $('#p-phi-date').value;
      if (!sprayDate) return fail('اختار تاريخ الرش.');
      const rawDays = $('#p-phi-days').value.trim();
      if (rawDays === '') return fail('فترة الأمان لازم تيجي من ملصق العبوة — اكتب عدد الأيام المكتوب على الملصق. التطبيق مش بيحط رقم من عنده.');
      const days = Number(rawDays);
      if (!Number.isFinite(days) || days < 0 || days > 365 || Math.round(days) !== days)
        return fail('فترة الأمان لازم تكون عدد أيام صحيح من ٠ لـ ٣٦٥ — راجع ملصق العبوة.');
      const source = $('#p-phi-source').value.trim();
      if (!source) return fail('اكتب مصدر فترة الأمان — ملصق العبوة أو المصدر المكتوب اللي الرقم منه.');
      const safeDate = addDays(sprayDate, days);
      const dur = days === 0 ? '٠ يوم (يوم الرش نفسه)' : days === 1 ? 'يوم واحد' : days === 2 ? 'يومين' : `${Number(days).toLocaleString('ar-EG')} أيام`;
      const text = `فترة الأمان خلصت — الحصاد آمن بعد رشة «${product}» (فترة أمان ${dur} من ${source}). الرش ${fmtDate(sprayDate)}، والحصاد آمن من ${fmtDate(safeDate)}.`;
      const { items } = await api('/api/plans');
      const pl = items.find(x => x.id === planId);
      if (!pl) return fail('الخطة مش موجودة، حدّث الصفحة وجرّب تاني.');
      const steps = (pl.steps || []).slice();
      if (steps.some(s => s && s.phi && s.phi.product === product && s.phi.sprayDate === sprayDate))
        return fail('الرشة دي متسجلة قبل كده على نفس الخطة.');
      steps.push({ date: safeDate, text, done: false, phi: { product, days, source, sprayDate, safeDate } });
      // الخطوة بتتضاف آخر الخطة (مش بالترتيب) عشان ترقيم الخطوات القديمة ما يتغيرش —
      // الإشعارات بتشاور على رقم الخطوة. وبنسجل harvestDate (لو مش مسجل) على آخر
      // خطوة حقيقية عشان تذكير الحصاد يفضل على ميعاد الحصاد مش على يوم أمان الرش.
      const body = { steps };
      if (!pl.harvestDate) {
        const real = steps.filter(s => s && s.date && !s.phi);
        if (real.length) body.harvestDate = real[real.length - 1].date;
      }
      await api('/api/plans/' + pl.id, { method: 'PUT', body });
      $('#p-phi-product').value = ''; $('#p-phi-days').value = ''; $('#p-phi-source').value = '';
      toast(`اتسجلت ✅ الحصاد آمن من ${fmtDate(safeDate)} — ضفتها خطوة في ${pl.crop}`);
      render();
    } catch (e) { fail(e.message); }
  };
  wxRefresh = () => render();
  await render();
  // v98: نفس طقس الرئيسية — أول ما الفوركاست يوصل، خطوات الرش والري اللي
  // أيامها مش مناسبة بتتعلم لوحدها من غير ما نعيد رسم الشاشة.
  todayWeather().then(w => { if (w && $('#p-list')) wxPaint(); });
  if (focus && focus.planId) {
    const el = document.getElementById(`step-${focus.planId}-${focus.stepIndex}`);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  }
};

// ---------- v97: مهام النهاردة ----------
// شاشة واحدة بتجمع اللي مستحق النهاردة من البيانات الموجودة أصلًا:
// خطوات «معاك خطوة بخطوة» اللي تاريخها النهاردة، مواقيت الصلاة من نفس مصدر
// قسم ديني (adhanTimes)، تنبيهات الطقس من نفس كارت الطقس (lastWeather)،
// تذكيرات المستخدم، وزيارات التقارير. مفيش تخزين جديد ولا إشعارات جديدة:
// الشاشة بتقرأ، وبتعلّم الخطوة «تم» في نفس الخطة.
const tdDayISO = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const tdNum = n => Number(n || 0).toLocaleString('ar-EG');
const TD_KINDS = [
  { key: 'water', icon: '💧', label: 'ري', re: /ري|رية|سقي/ },
  { key: 'fert', icon: '🧪', label: 'تسميد', re: /تسميد|سماد/ },
  { key: 'spray', icon: '🐛', label: 'رش', re: /رش|مبيد/ },
  { key: 'harvest', icon: '🧺', label: 'حصاد', re: /حصاد|جمع/ },
  { key: 'other', icon: '🌱', label: 'مهام تانية', re: null },
];
// التصنيف بأول كلمة مفتاحية في نص الخطوة، مش بترتيب القايمة: «تسميد بعد الري»
// تسميد، و«ري بعد التسميد» ري — عشان الخطوة ما تتنسبش لنوع غلط.
const tdKindOf = text => {
  const s = String(text || '');
  let best = null, bestAt = Infinity;
  for (const k of TD_KINDS) {
    if (!k.re) continue;
    const m = s.match(k.re);
    if (m && m.index < bestAt) { best = k; bestAt = m.index; }
  }
  return best || TD_KINDS[TD_KINDS.length - 1];
};
const tdSteps = n => n === 1 ? 'خطوة واحدة' : n === 2 ? 'خطوتين' : n >= 3 && n <= 10 ? tdNum(n) + ' خطوات' : tdNum(n) + ' خطوة';
const tdWmoText = code => String(WMO[code] || '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '').trim();
const TD_PRAYERS = [['Fajr','الفجر'],['Sunrise','الشروق'],['Dhuhr','الظهر'],['Asr','العصر'],['Maghrib','المغرب'],['Isha','العشاء']];
const TD_FIVE = ['Fajr','Dhuhr','Asr','Maghrib','Isha'];
const tdPrayerTime = k => String((adhanTimes && adhanTimes[k]) || '').slice(0, 5);
const tdPrayerMins = k => { const [h, m] = tdPrayerTime(k).split(':').map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null; };
function tdNextPrayer() {
  const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  for (const k of TD_FIVE) { const v = tdPrayerMins(k); if (v != null && v > cur) return { key: k, left: v - cur }; }
  const fajr = tdPrayerMins('Fajr');
  return { key: 'Fajr', left: (fajr == null ? 0 : fajr) + 1440 - cur };
}
const tdLeftText = min => {
  const h = Math.floor(min / 60), m = min % 60;
  if (h && m) return tdNum(h) + ' ساعة و' + tdNum(m) + ' دقيقة';
  if (h) return tdNum(h) + ' ساعة';
  if (m) return tdNum(m) + ' دقيقة';
  return 'أقل من دقيقة';
};
SECTIONS.today = async function () {
  const myNavSeq = navSeq;
  wxRefresh = () => SECTIONS.today();
  const today = tdDayISO();
  const greg = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  let hijri = '';
  try { hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()) + ' هـ'; } catch (e) {}
  section(`<div class="card today-hero"><h2>☀️ مهام النهاردة</h2>
    <div class="today-date">${esc(greg)}${hijri ? ' • ' + esc(hijri) : ''}</div>
    <div class="today-chips" id="td-chips"><span class="today-chip">بنجمع يومك…</span></div></div>
    <div id="td-tasks"></div><div id="td-prayer"></div><div id="td-weather"></div>
    <div id="td-reminders"></div><div id="td-visits"></div>`);
  let plans = [], reminders = [], reports = [];
  const loaded = await Promise.all([
    api('/api/plans').catch(() => ({ items: [] })),
    api('/api/reminders').catch(() => ({ items: [] })),
    api('/api/reports').catch(() => ({ items: [] })),
  ]);
  if (myNavSeq !== navSeq || !$('#td-tasks')) return;
  plans = loaded[0].items || []; reminders = loaded[1].items || []; reports = loaded[2].items || [];
  const tdRows = () => {
    const out = [];
    for (const pl of plans) (pl.steps || []).forEach((st, i) => { if (st && st.date === today) out.push({ pl, st, i }); });
    return out;
  };
  const renderChips = () => {
    const box = $('#td-chips'); if (!box) return;
    const open = tdRows().filter(r => !r.st.done).length;
    const chips = [open
      ? `<span class="today-chip">🌱 مهام النهاردة: <b>${tdNum(open)}</b></span>`
      : '<span class="today-chip">🌿 مفيش مهام مستحقة النهاردة</span>'];
    // v98: لو الطقس مش مناسب لخطوة رش أو ري النهاردة، العدد يبان في الشرائح
    const wxBad = tdRows().filter(r => !r.st.done &&
      wxWhy(tdKindOf(r.st.text).key, wxDayAt(lastWeather && lastWeather.daily, today)).length).length;
    if (wxBad) chips.push(`<span class="today-chip wx-chip">⚠️ الطقس مش مناسب لـ <b>${tdNum(wxBad)}</b> من مهام النهاردة</span>`);
    if (adhanTimes) {
      const np = tdNextPrayer();
      chips.push(`<span class="today-chip">🕌 ${TD_PRAYERS.find(x => x[0] === np.key)[1]} <b dir="ltr">${tdPrayerTime(np.key)}</b> · باقي ${tdLeftText(np.left)}</span>`);
    }
    if (lastWeather && lastWeather.current) chips.push(`<span class="today-chip">🌤️ <b>${Math.round(lastWeather.current.temperature_2m)}°</b> ${esc(tdWmoText(lastWeather.current.weather_code))}</span>`);
    box.innerHTML = chips.join('');
  };
  const renderTasks = () => {
    const box = $('#td-tasks'); if (!box) return;
    const all = tdRows(), open = all.filter(r => !r.st.done), done = all.filter(r => r.st.done);
    if (!all.length) {
      box.innerHTML = `<div class="card"><h2>🌱 شغل النهاردة</h2>
        <p class="today-empty">مفيش خطوات مستحقة النهاردة في خططك. لو عندك شغل في الأرض لسه مش مسجل، سجّله خطة وهتلاقيه هنا.</p>
        <button class="btn ghost small" id="td-go-plans">افتح «معاك خطوة بخطوة»</button></div>`;
      const b = $('#td-go-plans'); if (b) b.onclick = () => SECTIONS.plans();
      return;
    }
    const groups = TD_KINDS.map(k => ({ k, items: open.filter(r => tdKindOf(r.st.text).key === k.key) })).filter(g => g.items.length);
    box.innerHTML = `<div class="card"><h2>🌱 شغل النهاردة <span class="today-chip">${tdSteps(open.length)}</span></h2>
      ${groups.map(g => `<div class="today-group"><h3>${g.k.icon} ${g.k.label}</h3>
        ${g.items.map(r => {
          const kind = tdKindOf(r.st.text).key;
          const wxSlot = wxIsWxStep(kind)
            ? `<div class="wx-slot" data-wx-kind="${kind}" data-wx-date="${esc(r.st.date)}" data-wx-plan="${esc(r.pl.id)}" data-wx-i="${r.i}"></div>` : '';
          return `<div class="today-task">
          <input type="checkbox" data-td-plan="${esc(r.pl.id)}" data-td-i="${r.i}" aria-label="علّم «${esc(String(r.st.text).slice(0, 40))}» تم">
          <div class="today-task-main">
            <b>${esc(r.pl.crop || 'محصول')}${r.pl.area ? ' — ' + esc(r.pl.areaLabel || (r.pl.area + ' فدان')) : ''}</b>
            <span>${esc(r.st.text)}</span>
            <small>خطوة ${tdNum(r.i + 1)} من ${tdNum((r.pl.steps || []).length)}${r.pl.start ? ' · بدأت ' + esc(fmtDate(r.pl.start)) : ''}</small>
            ${wxSlot}
            <button type="button" class="today-open" data-td-open="${esc(r.pl.id)}" data-td-step="${r.i}">افتح الخطة</button>
          </div></div>`;
        }).join('')}</div>`).join('')}
      ${done.length ? `<p class="today-empty">✅ خلصت النهاردة: ${tdNum(done.length)}</p>` : ''}</div>`;
    wxPaint();
    box.querySelectorAll('[data-td-open]').forEach(b => b.onclick = () => SECTIONS.plans(null, { planId: b.dataset.tdOpen, stepIndex: +b.dataset.tdStep }));
    box.querySelectorAll('[data-td-plan]').forEach(cb => cb.onchange = async () => {
      const planId = cb.dataset.tdPlan, idx = +cb.dataset.tdI;
      cb.disabled = true;
      try {
        const pl = plans.find(x => x.id === planId);
        if (!pl) throw new Error('الخطة مش موجودة، حدّث الصفحة وجرّب تاني.');
        const steps = (pl.steps || []).map((s, i) => i === idx ? Object.assign({}, s, { done: cb.checked, doneAt: cb.checked ? Date.now() : null }) : s);
        await api('/api/plans/' + planId, { method: 'PUT', body: { steps } });
        pl.steps = steps;
        if (cb.checked) toast('تمام ✅ الخطوة اتعلّمت خلصت');
        renderTasks(); renderChips();
      } catch (e) { cb.checked = !cb.checked; cb.disabled = false; toast(e.message); }
    });
  };
  const renderPrayer = () => {
    const box = $('#td-prayer'); if (!box) return;
    if (!adhanTimes) {
      box.innerHTML = '<div class="card"><h2>🕌 مواقيت الصلاة</h2><p class="today-empty">بنجيب المواقيت…</p></div>';
      return;
    }    const np = tdNextPrayer(), place = adhanScreenPlace();
    box.innerHTML = `<div class="card"><h2>🕌 مواقيت الصلاة</h2>
      <div class="today-next"><span>الصلاة القادمة: <b>${TD_PRAYERS.find(x => x[0] === np.key)[1]}</b></span>
        <b dir="ltr">${tdPrayerTime(np.key)}</b><span class="today-countdown">باقي ${tdLeftText(np.left)}</span></div>
      <div class="today-prayers">${TD_PRAYERS.map(([k, name]) => `<div class="today-prayer ${k === np.key ? 'next' : ''}"><span>${name}</span><b dir="ltr">${tdPrayerTime(k) || '—'}</b></div>`).join('')}</div>
      <p class="muted" style="margin-top:8px">الطريقة المصرية${place ? ' · ' + esc(place) : ''}</p></div>`;
  };
  // v98: بكرة كمان — خطوة رش/ري مستحقة بكرة والطقس مش مناسب ليها بتظهر هنا
  // عشان تعرف تأجلها قبل ما تجهز، والصفوف اللي طقسها مناسب مش بتظهر أصلًا.
  const renderTomorrow = () => {
    const box = $('#td-tomorrow'); if (!box) return;
    const tmr = addDays(today, 1), rows = [];
    for (const pl of plans) (pl.steps || []).forEach((st, i) => {
      if (!st || st.done || st.date !== tmr) return;
      const kind = tdKindOf(st.text).key;
      if (!wxIsWxStep(kind)) return;
      rows.push(`<div class="wx-tomorrow" data-wx-row><div class="wx-tomorrow-main"><b>${esc(pl.crop || 'محصول')}</b> · ${esc(st.text)}</div><div class="wx-slot" data-wx-kind="${kind}" data-wx-date="${tmr}" data-wx-plan="${esc(pl.id)}" data-wx-i="${i}"></div></div>`);
    });
    box.innerHTML = rows.length ? '<h3>بكرة في خططك</h3>' + rows.join('') : '';
    if (!rows.length) return;
    wxPaint();
    box.querySelectorAll('[data-wx-row]').forEach(r => { if (!r.querySelector('.wx-slot.on')) r.remove(); });
    if (!box.querySelector('[data-wx-row]')) box.innerHTML = '';
  };
  const renderWeather = async () => {
    const box = $('#td-weather'); if (!box) return;
    box.innerHTML = '<div class="card"><h2>🌤️ الطقس النهاردة</h2><p class="today-empty">بنجيب الطقس…</p></div>';
    const w = await todayWeather();
    if (myNavSeq !== navSeq || !$('#td-weather')) return;
    if (!w) {
      box.innerHTML = '<div class="card"><h2>🌤️ الطقس النهاردة</h2><p class="today-empty">مش قادر أجيب الطقس دلوقتي. افتح الرئيسية ودوس «هات الطقس».</p></div>';
      return;
    }
    const d = w.daily, times = d.time || [], idx = times.indexOf(today) >= 0 ? times.indexOf(today) : 0;
    const mx = Math.round(d.temperature_2m_max[idx]), mn = Math.round(d.temperature_2m_min[idx]);
    const rain = Number(d.precipitation_sum[idx] || 0), wind = Math.round(Number((d.wind_speed_10m_max || [])[idx] || 0));
    const tips = [];
    if (mn <= 5) tips.push('⚠️ صقيع محتمل: غطّي الشتلات الحساسة واروي قبل الفجر إن أمكن.');
    if (mx >= 38) tips.push('🔥 حر شديد: ري الصبح بدري أو آخر النهار، وتجنب الرش وقت الظهيرة.');
    if (rain >= 5) tips.push('🌧️ مطر متوقع: أجّل الرش والتسميد الورقي لحد ما المطر يخلص.');
    if (wind >= 30) tips.push('💨 رياح قوية: أجّل رش المبيدات عشان ما تنجرفش.');
    if (!tips.length) tips.push('✅ الجو مناسب للري والرش والعمليات الزراعية النهاردة.');
    box.innerHTML = `<div class="card"><h2>🌤️ الطقس النهاردة</h2>
      <div class="today-next"><b>${Math.round(w.current.temperature_2m)}°</b><span>${esc(tdWmoText(w.current.weather_code))}</span>
      <span class="muted">من ${mn}° لـ ${mx}°${rain ? ' · مطر ' + rain + ' مم' : ''} · رياح ${wind} كم/س</span></div>
      ${tips.map(t => `<div class="today-alert">${t}</div>`).join('')}
      <div id="td-tomorrow"></div></div>`;
    renderTomorrow();
    wxPaint();
    renderChips();
  };
  const renderReminders = () => {
    const box = $('#td-reminders'); if (!box) return;
    const todays = reminders.filter(r => r && r.at && tdDayISO(new Date(r.at)) === today).sort((a, b) => a.at - b.at);
    if (!todays.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="card"><h2>⏰ تذكيرات النهاردة</h2>${todays.map(r => `<div class="today-task"><div class="today-task-main">
      <span><b>${new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' }).format(new Date(r.at))}</b> · ${esc(r.text)}</span></div></div>`).join('')}</div>`;
  };
  const renderVisits = () => {
    const box = $('#td-visits'); if (!box) return;
    const items = [];
    for (const r of reports) {
      if (r.next === today) items.push('زيارة ' + esc(r.farm || 'مزرعة') + (r.farmOwner ? ' — ' + esc(r.farmOwner) : ''));
      const pd = r.programmeDate || r.programDate;
      if (pd === today) items.push('برنامج تسميدي في ' + esc(r.farm || 'مزرعة'));
    }
    if (!items.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="card"><h2>📋 زيارات ومتابعات النهاردة</h2>
      ${items.map(t => `<div class="today-task"><div class="today-task-main"><span>${t}</span></div></div>`).join('')}
      <button class="btn ghost small" id="td-go-reports">افتح التقارير</button></div>`;
    const b = $('#td-go-reports'); if (b) b.onclick = () => SECTIONS.reports();
  };
  renderTasks(); renderChips(); renderPrayer(); renderReminders(); renderVisits();
  if (!adhanTimes) loadAdhanTimes().then(() => {
    if (myNavSeq !== navSeq || !$('#td-prayer')) return;
    if (!adhanTimes) {
      setHTML('#td-prayer', '<div class="card"><h2>🕌 مواقيت الصلاة</h2><p class="today-empty">مش قادر أجيب المواقيت دلوقتي — افتح «ديني ← مواقيت الصلاة» وجرّب تاني.</p></div>');
      return;
    }
    renderPrayer(); renderChips();
  });
  renderWeather();
  // العد التنازلي بيتحدث كل دقيقة وهو على الشاشة بس
  const tdClock = setInterval(() => {
    if (myNavSeq !== navSeq || !$('#td-prayer')) { clearInterval(tdClock); return; }
    renderPrayer(); renderChips();
  }, 60000);
  // v98: وكل ١٠ دقايق بنجيب الفوركاست تاني والشاشة مفتوحة — لو المطر أو الرياح
  // اتغيروا، التحذير على الخطوة بيتغير معاهم من غير ما حد يعمل حاجة.
  const wxClock = setInterval(async () => {
    if (myNavSeq !== navSeq || !$('#td-tasks')) { clearInterval(wxClock); return; }
    const w = await todayWeather(true);
    if (!w || myNavSeq !== navSeq || !$('#td-tasks')) return;
    renderTomorrow(); wxPaint(); renderChips();
  }, 10 * 60 * 1000);
};

// دليل المحصول — v59: النعناع الشامل + خانة الورود جنب الخضار
SECTIONS.guide = function () {
  section(`<div class="card"><h2>📖 دليل المحصول</h2>
    <input id="g-q" placeholder="ابحث عن محصول… مثال: النعناع أو الورد">
    <div style="margin-top:8px">${['الكل','خضار','الورود','نباتات عطرية','محصول حقلي','فاكهة','علف'].map(t => `<button class="chip guide-type" data-type="${t}">${t === 'الورود' ? '🌹 الورود' : t === 'نباتات عطرية' ? '🌿 نباتات عطرية' : t}</button>`).join('')}</div>
    <h3 style="margin-top:14px;color:var(--green)">حاسبة المساحة والكميات</h3>
    <p class="muted">اختار فدان أو قيراط أو سهم أو متر مربع أو حوض صغير أو أصيص، وكميات التقاوي/الشتلات والتسميد والري في كل محصول هتتحسب تناسبيًا. الفدان المصري ٤٢٠٠٫٨٣ م²، والقيراط ١٧٥٫٠٣ م²، والسهم ٧٫٢٩ م².</p>
    ${areaPickerHTML('g',1,'qirat')}
    <div class="flex"><div><label>عمق رية واحدة (مم)</label><input id="g-depth" type="number" min="0" step="any" value="10"></div>
    <div><label>ماء رش إرشادي (لتر/فدان)</label><input id="g-spray" type="number" min="0" step="any" value="200"></div></div>
    </div><div id="g-list"></div>`);
  let type = 'الكل';
  const norm = s => String(s || '').toLowerCase().replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').trim();
  const detailsHtml = c => !c.details ? '' : `<div class="crop-guide-details" id="guide-details-${esc(c.name)}" hidden>
      ${c.details.map(([title,body]) => `<section><h3>${esc(title)}</h3><p>${esc(body)}</p></section>`).join('')}
      ${c.imgCredit ? `<p class="muted">${esc(c.imgCredit)}</p>` : ''}
      ${c.sources ? `<p class="crop-guide-sources"><b>مصادر للاستزادة:</b> ${c.sources.map(([t,u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' • ')}</p>` : ''}
    </div>`;
  const render = () => {
    const q = norm($('#g-q').value);
    document.querySelectorAll('.guide-type').forEach(b => b.classList.toggle('on', b.dataset.type === type));
    $('#g-list').innerHTML = CROPS.filter(c => {
        const hay = norm([c.name,c.type,c.season,c.plant,c.harvest,c.seed,c.notes,c.aliases || ''].join(' '));
        return (type === 'الكل' || c.type === type) && (!q || hay.includes(q));
      }).map(c => `<div class="card crop-guide-card">${cropImg(c)}<h2>${esc(c.name)} <span class="chip">${esc(c.type)}</span><span class="chip">${esc(c.season)}</span></h2>
        <div><b>ميعاد الزراعة:</b> ${esc(c.plant)}</div><div><b>الحصاد:</b> ${esc(c.harvest)}</div>
        <div><b>كمية التقاوي/الشتلات:</b> ${esc(scaledSeedText(c, readArea('g')))}</div>
        <div class="muted" style="margin-top:6px"><b>لمساحتك:</b> سماد عضوي متحلل ${fmtNum(10*readArea('g').feddan)}–${fmtNum(20*readArea('g').feddan)} م³ • سوبر فوسفات تجهيز ${fmtNum(150*readArea('g').feddan)}–${fmtNum(200*readArea('g').feddan)} كجم • رية ${fmtNum(parseFloat($('#g-depth')?.value)||0)} مم = ${fmtNum(irrigationLiters(readArea('g'),parseFloat($('#g-depth')?.value)||0))} لتر • ماء رش تناسبي ${fmtNum((parseFloat($('#g-spray')?.value)||0)*readArea('g').feddan)} لتر (الجرعة وتركيزها من ملصق المبيد، لا تزود التركيز لمساحة صغيرة).</div>
        <div class="muted" style="margin-top:6px">${esc(c.notes)}</div>
        ${detailsHtml(c)}
        <div class="crop-guide-actions">${c.details ? `<button class="btn gold small" data-guide-open="${esc(c.name)}" aria-expanded="false">افتح دليل ${esc(c.name)} الكامل</button>` : ''}
        <button class="btn small" data-start="${esc(c.name)}">ابدأ ${esc(c.name)} في خطوة بخطوة</button></div></div>`).join('')
      || '<div class="card muted">مفيش محصول بالاسم ده في الدليل لسه.</div>';
    document.querySelectorAll('[data-start]').forEach(b => b.onclick = () => SECTIONS.plans(b.dataset.start));
    document.querySelectorAll('[data-guide-open]').forEach(b => b.onclick = () => {
      const box = document.getElementById('guide-details-' + b.dataset.guideOpen); if (!box) return;
      const opening = box.hidden; box.hidden = !opening;
      if (opening) registerBackLayer('guide-details', () => { box.hidden = true; b.setAttribute('aria-expanded','false'); b.textContent = 'افتح دليل ' + b.dataset.guideOpen + ' الكامل'; });
      b.setAttribute('aria-expanded', opening ? 'true' : 'false');
      b.textContent = opening ? 'اقفل الدليل الكامل' : 'افتح دليل ' + b.dataset.guideOpen + ' الكامل';
      if (opening) setTimeout(() => box.scrollIntoView({behavior:'smooth',block:'start'}), 60);
    });
  };
  bindAreaPicker('g', () => render());
  ['g-depth','g-spray'].forEach(id=>{const el=document.getElementById(id); if(el)el.oninput=render;});
  $('#g-q').oninput = render;
  document.querySelectorAll('[data-type]').forEach(b => b.onclick = () => { type = b.dataset.type; render(); });
  render();
};

// برنامج تسميدي
SECTIONS.fert = function () {
  section(`<div class="card"><h2>🧪 برنامج تسميدي</h2>
    <div id="f-img"></div>
    <label>المحصول</label><select id="f-crop">${cropOptions()}</select>
    <div class="flex"><div><label>عمر النبات (يوم)</label><input id="f-age" type="number" value="20"></div><div></div></div>
    ${areaPickerHTML('f',1,'feddan')}
    <div class="flex"><div><label>نوع التربة</label><select id="f-soil"><option>طينية</option><option>رملية</option><option>طميية</option><option>صفراء</option></select></div>
    <div><label>طريقة الري</label><select id="f-irr"><option>غمر</option><option>تنقيط</option><option>رش</option></select></div></div>
    <div style="height:12px"></div><button class="btn" id="f-go">اعمل البرنامج</button>
    <div id="f-out"></div>
    <p class="muted" style="margin-top:10px">⚠️ الكميات إرشادية عامة للفدان وتتغير حسب تحليل التربة والصنف والملوحة؛ أكّدها مع مهندس المنطقة أو تحليل تربة قبل التطبيق.</p></div>`);
  bindAreaPicker('f');
  const updFertImg = () => { const el=$('#f-img'); if(el) el.innerHTML = cropImg(CROPS.find(c => c.name === $('#f-crop').value), true); };
  $('#f-crop').onchange = updFertImg; updFertImg();
  $('#f-go').onclick = () => {
    const crop = CROPS.find(c => c.name === $('#f-crop').value);
    const age = +$('#f-age').value || 0, areaObj = readArea('f'), area = areaObj.feddan || 0; if(!(area>0)){ $('#f-out').innerHTML='<div class="err" style="display:block">اكتب مساحة صحيحة أكبر من صفر</div>'; return; }
    const sandy = $('#f-soil').value === 'رملية';
    if (crop.name === 'النعناع' || crop.name === 'الورد') {
      const mint = crop.name === 'النعناع';
      const rows = (mint ? [['عند التجهيز','سماد عضوي متحلل','٢٠–٣٠ م³/فدان × '+area,'يُخلط بالتربة قبل الزراعة'],['عند التجهيز/بداية النشاط','فوسفور أساسي + كبريت عند الحاجة','حسب تحليل التربة','لا رقم ثابت لكل أرض'],['بعد التأسيس وبعد كل حشة','أزوت مقسم','إجمالي ٨٠–١٤٠ وحدة/فدان/سنة × '+area,'دفعات صغيرة؛ لا تنثر على ورق مبلل'],['مقسمة على الموسم','سلفات بوتاسيوم','نحو ١٠٠ كجم/فدان/سنة × '+area,'مع الري أو سرًا قرب الخطوط'],['عند الحاجة/نقص مثبت','سلفات مغنسيوم','نحو ٥٠ كجم/فدان/سنة × '+area,'مقسمة وبحسب التحليل']] : [['بعد تقليم نهاية الشتاء','كمبوست/سماد عضوي متحلل','طبقة حول النبات بعيدًا عن الساق','لكل نبات/حوض حسب الحجم'],['كل ٤–٦ أسابيع في النمو النشط','سماد متوازن أو مخصص للورد','جرعة الملصق فقط','بعد ري خفيف، لا على جذور عطشانة'],['قبل/أثناء تكوين البراعم','بوتاسيوم ضمن برنامج متوازن','حسب تحليل التربة والملصق','يدعم جودة الزهرة دون إفراط'],['عند نقص مثبت فقط','حديد/مغنسيوم/كالسيوم','حسب التحليل والملصق','لا تعالج بالتخمين'],['أواخر الموسم/موجة حر','تقليل أو إيقاف الأزوت','—','لمنع نمو غض ضعيف وحرق الجذور']]).map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('');
      $('#f-out').innerHTML = cropImg(crop,true)+`<p class="muted">المساحة: ${esc(areaObj.label)} = ${fmtNum(areaObj.m2)} م² (${fmtNum(area,5)} فدان). للأصيص/الحوض الصغير التسميد بالملصق لكل نبات أهم من التناسب الحسابي وحده.</p><table><tr><th>التوقيت</th><th>السماد</th><th>الكمية الإرشادية</th><th>الطريقة</th></tr>${rows}</table><p class="muted" style="margin-top:8px">${mint?'النعناع شره للتسميد لكن الأزوت الزائد يزيد الصدأ وقد يضعف جودة الزيت؛ قسّم الدفعات بعد كل حشة.':'الورد يحب التغذية المنتظمة الخفيفة؛ الإفراط يحرق الجذور ويزيد المن والبياض الدقيقي.'} أكّد البرنامج بتحليل تربة وماء وملصق السماد.</p>`; return;
    }
    const totalN = sandy ? 120 : 100; // kg N/feddan guidance
    const stages = [
      [.1, 'نمو خضري مبكر', 'نترات نشادر ٣٣٪', totalN * .2 / .33, 'نثر قبل الري'],
      [.3, 'نمو خضري نشط', 'يوريا ٤٦٪', totalN * .35 / .46, 'نثر قبل الري / مع ماء الري بالتنقيط'],
      [.5, 'بداية التزهير/العقد', 'نترات نشادر + سلفات بوتاسيوم', totalN * .25 / .33, 'مع الري'],
      [.7, 'امتلاء الثمار/الحبوب', 'سلفات بوتاسيوم ٤٨٪', 50, 'مع الري'],
      [.85, 'قبل الحصاد', 'نترات كالسيوم (عند الحاجة)', 25, 'مع الري أو رش ورقي حسب الملصق'],
    ];
    const rows = stages.filter(([f]) => crop.days * f >= age - 7)
      .map(([f, stage, fert, kg, how]) => `<tr><td>يوم ${Math.round(crop.days * f)}</td><td>${stage}</td><td>${fert}</td><td>${Math.round(kg * area)} كجم</td><td>${how}</td></tr>`).join('');
    $('#f-out').innerHTML = cropImg(crop, true) + `<table><tr><th>التوقيت</th><th>المرحلة</th><th>السماد</th><th>الكمية لمساحتك</th><th>الطريقة</th></tr>${rows}</table>
      <p class="muted" style="margin-top:8px">سوبر فوسفات ١٥٪ عند تجهيز الأرض لمساحتك (${areaObj.label}): ${fmtNum(150*area)}–${fmtNum(200*area)} كجم، وسماد عضوي متحلل ${fmtNum(10*area)}–${fmtNum(20*area)} م³ إن أمكن. كل ١٠ مم ري = ${fmtNum(irrigationLiters(areaObj,10))} لتر. في التربة الرملية قسّم الدفعات على مرات أكثر.</p>`;
  };
};

// تقارير الزيارة
SECTIONS.reports = async function () {
  section(`<div class="card"><h2>📋 تقرير زيارة جديد</h2>
    <p class="muted">سهلت عليك علشان عارف انك في الشمس، سجل صوت وانا أكتبلك 🎙️</p>
    <div class="flex"><div><label>اسم المزرعة/المكان</label><input id="rp-farm"></div>
    <div><label>صاحب المزرعة</label><input id="rp-owner" placeholder="الحاج/الأستاذ …"></div></div>
    <div class="flex"><div><label>المحصول</label><input id="rp-crop"></div>
    <div><label>تاريخ الزيارة</label><input id="rp-date" type="date" value="${new Date().toISOString().slice(0,10)}"></div></div>
    <label>حالة النبات والتربة والري</label><textarea id="rp-cond" rows="2"></textarea>
    <label>المشاكل/الآفات/الأمراض اللي شفتها</label><textarea id="rp-prob" rows="2"></textarea>
    <label>التوصيات والبرنامج المطلوب تنفيذه</label><textarea id="rp-rec" rows="3" placeholder="لو فيه مبيد اكتب: المنتج + الجرعة للفدان + الجرعة لكل رشاشة 20 لتر + كمية الماء للفدان + PHI بالأيام + التوقيت والطريقة"></textarea><p class="muted">⚠️ التوصية إرشادية، واتأكد إن المبيد مسجل في لجنة المبيدات المصرية واقرأ ملصق العبوة قبل الاستخدام.</p>
    <label>ميعاد الزيارة الجاية</label><input id="rp-next" type="date">
    <div class="flex" style="margin-top:12px">
      <button class="btn gold" id="rp-voice">🎙️ سجل صوت</button>
      <button class="btn" id="rp-save">احفظ التقرير</button>
    </div>
    <div class="err" id="rp-err"></div></div>
    <div id="rp-list"></div>
    ${xlSheetHTML()}`);
  const render = async () => {
    const { items } = await api('/api/reports');
    $('#rp-list').innerHTML = items.map(r => `<div class="card" id="rep-${r.id}">
      <div class="print-head"><b>زرعة 🌱</b><br>مهندس/ ${esc(ME.name)}<br>زيارة مزرعة/ ${esc(r.farm || r.farmName || r.place || r.location || '—')}<br>للحاج أو الأستاذ/ ${esc(r.farmOwner || r.ownerName || '—')}<br>بتاريخ/ ${fmtDate(r.date)}</div>
      <div><b>المحصول:</b> ${esc(r.crop)}</div>
      <div><b>الحالة:</b> ${esc(r.cond)}</div>
      <div><b>المشاكل:</b> ${esc(r.prob)}</div>
      <div><b>التوصيات والبرنامج:</b> ${esc(r.rec)}</div><div class="muted">⚠️ التوصية إرشادية، واتأكد إن المبيد مسجل في لجنة المبيدات المصرية واقرأ ملصق العبوة قبل الاستخدام. أي جرعة أو كمية ماء أو PHI غير مكتوبة: لا تستخدمه قبل تأكيد الجرعة وفترة الأمان من ملصق العبوة المسجلة.</div>
      ${r.next ? `<div><b>الزيارة الجاية:</b> ${fmtDate(r.next)}</div>` : ''}
      ${r._pending ? '<div class="muted">⏳ التقرير ده محفوظ على جهازك لسه — هيتزامن مع السيرفر أول ما النت يرجع.</div>' : ''}
      <div class="flex noprint" style="margin-top:12px">
        <button class="btn small" data-print="${r.id}">🖨️ طباعة / PDF</button>
        <button class="btn ghost small" data-rdel="${r.id}">حذف</button>
      </div></div>`).join('') || '<div class="card muted">لسه مفيش تقارير.</div>';
    document.querySelectorAll('[data-print]').forEach(b => b.onclick = () => {
      // v99: الطباعة بتتعمل على السيرفر — من غير نت بنقولها صريحة بدل صفحة خطأ
      if (OFF.down || navigator.onLine === false) return toast('الطباعة / PDF محتاجة نت — جرّب لما النت يرجع.');
      location.href = '/api/reports/' + b.dataset.print + '/print';
    });
    document.querySelectorAll('[data-rdel]').forEach(b => b.onclick = async () => {
      if (await confirmModal('تحذف التقرير؟')) { await api('/api/reports/' + b.dataset.rdel, { method: 'DELETE' }); render(); }
    });
  };
  $('#rp-save').onclick = async () => {
    try {
      await api('/api/reports', { method: 'POST', body: {
        farm: $('#rp-farm').value, farmOwner: $('#rp-owner').value, crop: $('#rp-crop').value,
        date: $('#rp-date').value, cond: $('#rp-cond').value, prob: $('#rp-prob').value,
        rec: $('#rp-rec').value, next: $('#rp-next').value } });
      render(); window.scrollTo(0, document.body.scrollHeight);
    } catch (e) { const x = $('#rp-err'); x.textContent = e.message; x.style.display = 'block'; }
  };
  $('#rp-voice').onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast('المتصفح ده مش بيدعم التسجيل الصوتي، جرّب كروم على أندرويد.');
    const rec = new SR(); rec.lang = 'ar-EG'; rec.interimResults = false;
    $('#rp-voice').textContent = '🔴 بسمعك… اتكلم';
    rec.onresult = e => { $('#rp-rec').value += ( $('#rp-rec').value ? ' ' : '') + e.results[0][0].transcript; };
    rec.onend = () => { $('#rp-voice').textContent = '🎙️ سجل صوت'; };
    rec.onerror = () => { $('#rp-voice').textContent = '🎙️ سجل صوت'; toast('ما سمعتش كويس، جرّب تاني واسمح بالمايك.'); };
    rec.start();
  };
  render();
  xlInit();
};

// ---------- v46: ركن استخدام شيت إكسيل جوه التقارير ----------
const XL = { cur: null, sel: 'A1', saved: [] };
const xlColName = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const xlColIdx = s => { let n = 0; for (const ch of s) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
const xlRef = (r, c) => xlColName(c) + (r + 1);
const xlParseRef = ref => { const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(ref); return m ? { c: xlColIdx(m[1]), r: +m[2] - 1 } : null; };
const xlNum = v => {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const s = String(v ?? '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/,/g, '.').replace(/٪/g, '%');
  if (s.endsWith('%')) { const n = parseFloat(s); return isNaN(n) ? NaN : n / 100; }
  const n = parseFloat(s); return s !== '' && !isNaN(n) && /^[+-]?[\d.]+$/.test(s) ? n : NaN;
};
function xlCellValue(cells, ref, seen) {
  const raw = cells[ref];
  if (raw === undefined || raw === '') return '';
  const s = String(raw).trim();
  if (!s.startsWith('=')) { const n = xlNum(s); return isNaN(n) ? s : n; }
  if (seen.has(ref)) throw new Error('#دائري!');
  seen.add(ref);
  try { return xlEval(s.slice(1), cells, seen); } finally { seen.delete(ref); }
}
function xlEval(src, cells, seen) {
  const toks = []; let i = 0;
  const S = String(src).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  while (i < S.length) {
    const ch = S[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') { let j = i + 1, t = ''; while (j < S.length && S[j] !== '"') t += S[j++]; toks.push({ t: 'str', v: t }); i = j + 1; continue; }
    const two = S.slice(i, i + 2);
    if (['>=', '<=', '<>', '!='].includes(two)) { toks.push({ t: 'op', v: two === '!=' ? '<>' : two }); i += 2; continue; }
    if ('+-*/%^(),;:=<>'.includes(ch)) { toks.push({ t: 'op', v: ch }); i++; continue; }
    const rest = S.slice(i);
    let m = /^\d+(?:\.\d+)?%?/.exec(rest);
    if (m) { toks.push({ t: 'num', v: m[0].endsWith('%') ? parseFloat(m[0]) / 100 : parseFloat(m[0]) }); i += m[0].length; continue; }
    m = /^\$?[A-Za-z]+\$?\d+/.exec(rest);
    if (m && !/^[A-Za-z]+\(/.test(rest)) { toks.push({ t: 'ref', v: m[0].replace(/\$/g, '').toUpperCase() }); i += m[0].length; continue; }
    m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest);
    if (m) { toks.push({ t: 'name', v: m[0].toUpperCase() }); i += m[0].length; continue; }
    throw new Error('#صيغة!');
  }
  let p = 0;
  const peek = () => toks[p], next = () => toks[p++];
  const isOp = v => peek() && peek().t === 'op' && peek().v === v;
  function rangeVals(a, b) {
    const A = xlParseRef(a), B = xlParseRef(b), out = [];
    for (let r = Math.min(A.r, B.r); r <= Math.max(A.r, B.r); r++)
      for (let c = Math.min(A.c, B.c); c <= Math.max(A.c, B.c); c++) out.push(xlCellValue(cells, xlRef(r, c), seen));
    return out;
  }
  function primary() {
    const tk = next(); if (!tk) throw new Error('#صيغة!');
    if (tk.t === 'num' || tk.t === 'str') return tk.v;
    if (tk.t === 'op' && tk.v === '(') { const v = compare(); if (!isOp(')')) throw new Error('#صيغة!'); next(); return v; }
    if (tk.t === 'op' && tk.v === '-') return -xlNum(primary());
    if (tk.t === 'op' && tk.v === '+') return xlNum(primary());
    if (tk.t === 'ref') {
      if (isOp(':')) { next(); const b = next(); if (!b || b.t !== 'ref') throw new Error('#صيغة!'); return rangeVals(tk.v, b.v); }
      const v = xlCellValue(cells, tk.v, seen); return v === '' ? 0 : v;
    }
    if (tk.t === 'name') {
      if (!isOp('(')) throw new Error('#اسم؟');
      next(); const args = [];
      if (!isOp(')')) { args.push(compare()); while (isOp(';') || isOp(',')) { next(); args.push(compare()); } }
      if (!isOp(')')) throw new Error('#صيغة!'); next();
      const flat = []; args.forEach(a => Array.isArray(a) ? flat.push(...a) : flat.push(a));
      const nums = flat.map(xlNum).filter(n => !isNaN(n));
      switch (tk.v) {
        case 'SUM': return nums.reduce((a, b) => a + b, 0);
        case 'AVERAGE': case 'AVG': return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
        case 'MIN': return nums.length ? Math.min(...nums) : 0;
        case 'MAX': return nums.length ? Math.max(...nums) : 0;
        case 'COUNT': return nums.length;
        case 'COUNTA': return flat.filter(v => v !== '' && v !== undefined).length;
        case 'ROUND': return Math.round(xlNum(args[0]) * 10 ** (xlNum(args[1]) || 0)) / 10 ** (xlNum(args[1]) || 0);
        case 'ABS': return Math.abs(xlNum(args[0]));
        case 'IF': return args[0] ? (args[1] !== undefined ? args[1] : true) : (args[2] !== undefined ? args[2] : false);
        case 'AND': return flat.every(Boolean);
        case 'OR': return flat.some(Boolean);
        case 'NOT': return !args[0];
        default: throw new Error('#اسم؟');
      }
    }
    throw new Error('#صيغة!');
  }
  function power() { let v = primary(); while (isOp('^')) { next(); v = Math.pow(xlNum(v), xlNum(primary())); } return v; }
  function term() { let v = power(); while (isOp('*') || isOp('/') || isOp('%')) { const op = next().v; const b = xlNum(power()); v = op === '*' ? xlNum(v) * b : op === '/' ? (b === 0 ? (() => { throw new Error('#قسمة/٠!'); })() : xlNum(v) / b) : xlNum(v) % b; } return v; }
  function expr() { let v = term(); while (isOp('+') || isOp('-')) { const op = next().v; const b = term(); v = (typeof v === 'string' || typeof b === 'string') && op === '+' ? String(v) + String(b) : op === '+' ? xlNum(v) + xlNum(b) : xlNum(v) - xlNum(b); } return v; }
  function compare() {
    let v = expr();
    while (peek() && peek().t === 'op' && ['>', '<', '>=', '<=', '=', '<>'].includes(peek().v)) {
      const op = next().v, b = expr();
      const x = xlNum(v), y = xlNum(b), bothNum = !isNaN(x) && !isNaN(y);
      const a = bothNum ? x : String(v), c = bothNum ? y : String(b);
      v = op === '>' ? a > c : op === '<' ? a < c : op === '>=' ? a >= c : op === '<=' ? a <= c : op === '=' ? a === c : a !== c;
    }
    return v;
  }
  const out = compare();
  if (p < toks.length) throw new Error('#صيغة!');
  return Array.isArray(out) ? out[0] ?? '' : out;
}
function xlDisplay(cells, ref) {
  const raw = cells[ref]; if (raw === undefined || raw === '') return '';
  try {
    const v = xlCellValue(cells, ref, new Set());
    if (typeof v === 'boolean') return v ? 'صح' : 'غلط';
    if (typeof v === 'number') {
      if (!isFinite(v)) return '#قيمة!';
      const s = String(raw).trim();
      if (!s.startsWith('=') && /[%٪]$/.test(s)) return (Math.round(v * 10000) / 100) + '%';
      return String(Math.round(v * 10000) / 10000);
    }
    return String(v);
  } catch (e) { return e.message || '#خطأ!'; }
}
// ---------- v46: أوامر عربية طبيعية جوه الشيت ----------
// المستخدم يكتب مثلًا: «نسبة الهالك =» ويدوس إنتر، واحنا نبني المعادلة من كميات الشيت.
const xlNorm = s => String(s ?? '').toLowerCase()
  .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[^a-z0-9\u0600-\u06FF%]+/g, ' ').replace(/\s+/g, ' ').trim();
const xlLoose = s => xlNorm(s).split(' ').map(w => w.startsWith('ال') && w.length > 4 ? w.slice(2) : w).join(' ');
const XL_SEMANTIC = [
  ['soundPct', ['نسبه السليم', 'نسبه الصالح', 'نسبه الجيد']],
  ['wastePct', ['نسبه التالف', 'نسبه الهالك', 'نسبه الهدر', 'نسبه الفاقد', 'نسبه المرفوض']],
  ['quality', ['حاله الجوده', 'الجوده']],
  ['totalQty', ['الاجمالي كجم', 'اجمالي الكميه', 'الكميه الاجماليه', 'اجمالي السماد']],
  ['cost', ['اجمالي التكلفه', 'التكلفه', 'المصاريف', 'المصروفات']],
  ['price', ['سعر الكجم', 'سعر الوحده', 'السعر']],
  ['area', ['المساحه فدان', 'المساحه', 'مساحه']],
  ['dose', ['الجرعه كجم فدان', 'الجرعه', 'جرعه']],
  ['received', ['الكميه المستلمه', 'الكميه الوارده', 'المستلمه', 'المستلم', 'الوارد', 'الكميه', 'كميه']],
  ['sound', ['السليم', 'الصالح', 'الجيد']],
  ['waste', ['التالف', 'الهالك', 'الهدر', 'الفاقد', 'المرفوض', 'الخساره']],
  ['fertilizer', ['السماد', 'سماد']],
  ['crop', ['المحصول', 'محصول', 'الصنف', 'صنف', 'المنتج']]
];
function xlHeaderInfo(sh) {
  let best = { row: 0, score: -1, headers: [], cols: {} };
  for (let r = 0; r < Math.min(6, sh.rows); r++) {
    const headers = [], cols = {}; let score = 0;
    for (let c = 0; c < sh.cols; c++) {
      const raw = String(sh.cells[xlRef(r, c)] ?? '').trim();
      headers[c] = raw;
      if (!raw || raw.startsWith('=')) continue;
      const h = xlNorm(raw);
      for (const [key, phrases] of XL_SEMANTIC) {
        if (cols[key] === undefined && phrases.some(p => h === p || h.includes(p))) { cols[key] = c; score += 3; break; }
      }
      if (isNaN(xlNum(raw))) score += 1;
    }
    if (score > best.score) best = { row: r, score, headers, cols };
  }
  return best;
}
function xlNumericAt(sh, r, c) {
  if (c === undefined || c === null) return false;
  try { return typeof xlCellValue(sh.cells, xlRef(r, c), new Set()) === 'number'; } catch (e) { return false; }
}
const xlIsSummaryLabel = s => /^(الاجمالي|اجمالي|المجموع|مجموع|المتوسط|متوسط|النتيجه|نتيجه)$/.test(xlNorm(s));
const xlIsResultLabel = s => xlIsSummaryLabel(s) ||
  /^(نسبه|معدل|حاله الجوده|عدد|اكبر|اصغر|كميه الهالك|كميه التالف|كميه السليم|الكميه المستلمه|اجمالي|متوسط)/.test(xlNorm(s));
function xlDataRows(sh, info, cols, excludeRow = -1) {
  const out = [], labelCol = info.cols.crop ?? 0;
  for (let r = info.row + 1; r < sh.rows; r++) {
    if (r === excludeRow) continue;
    if (xlIsResultLabel(sh.cells[xlRef(r, labelCol)])) continue;
    const wanted = (cols || []).filter(c => c !== undefined && c !== null);
    const hasWanted = wanted.length ? wanted.some(c => xlNumericAt(sh, r, c))
      : Array.from({ length: sh.cols }, (_, c) => c).some(c => xlNumericAt(sh, r, c));
    if (hasWanted) out.push(r);
  }
  return out;
}
function xlAggFormula(fn, rows, col) {
  if (!rows.length || col === undefined || col === null) return null;
  const contiguous = rows.every((r, i) => i === 0 || r === rows[i - 1] + 1);
  return contiguous && rows.length > 1
    ? `=${fn}(${xlRef(rows[0], col)}:${xlRef(rows[rows.length - 1], col)})`
    : `=${fn}(${rows.map(r => xlRef(r, col)).join(';')})`;
}
function xlAggExpr(fn, rows, col) {
  const f = xlAggFormula(fn, rows, col);
  return f ? f.slice(1) : null;
}
function xlColumnFromCommand(sh, info, cmd) {
  const loose = ' ' + xlLoose(cmd) + ' ';
  if (/(^| )سماد( |$)/.test(xlLoose(cmd)) && info.cols.totalQty !== undefined) return info.cols.totalQty;
  for (const [key, phrases] of XL_SEMANTIC) {
    if (key === 'crop') continue;
    if (info.cols[key] !== undefined && phrases.some(p => cmd.includes(p) || loose.includes(' ' + xlLoose(p) + ' '))) return info.cols[key];
  }
  let best = null;
  info.headers.forEach((h, c) => {
    const hn = xlNorm(h), hl = xlLoose(h);
    if (hn.length >= 3 && (cmd.includes(hn) || loose.includes(' ' + hl + ' ')) && (!best || hn.length > best.len)) best = { c, len: hn.length };
  });
  return best ? best.c : null;
}
function xlArabicCommand(sh, ref, raw) {
  const original = String(raw ?? '').trim();
  const trailingEq = /[=＝]\s*$/.test(original);
  const leadingEq = /^=\s*[\u0600-\u06FF]/.test(original);
  if (!trailingEq && !leadingEq) return null;
  const label = original.replace(/[=＝]\s*$/, '').replace(/^=\s*/, '').trim();
  let cmd = xlNorm(label).replace(/^(احسب لي|احسبلي|احسب|هات لي|هات|طلع لي|طلع|عايز|اريد)\s+/, '');
  if (!cmd) return null;
  const pos = xlParseRef(ref) || { r: 0, c: 0 };
  const info = xlHeaderInfo(sh), cols = info.cols;
  const has = (...words) => words.some(w => cmd.includes(w));
  const isWaste = has('هالك', 'تالف', 'هدر', 'فاقد', 'مرفوض', 'خساره');
  const isSound = has('سليم', 'صالح', 'جيد');
  const isAverage = has('متوسط');
  const isPercent = has('نسبه', 'معدل') && (isWaste || isSound) && !isAverage;
  const isQuality = has('جوده');
  const isTotal = has('اجمالي', 'مجموع', 'جمع') && !isAverage;
  const isCount = has('عدد');
  const isMax = has('اكبر', 'اعلي', 'اقصي');
  const isMin = has('اصغر', 'اقل', 'ادني');
  const isDifference = has('فرق');
  const amountKey = isWaste ? 'waste' : isSound ? 'sound' : has('مستلم', 'وارد', 'كميه') ? 'received' : null;
  if (!isPercent && !isQuality && !isAverage && !isTotal && !isCount && !isMax && !isMin && !isDifference && !amountKey && xlColumnFromCommand(sh, info, cmd) === null)
    return { error: 'مش فاهم الأمر ده يا هندسة. جرّب تكتب: نسبة الهالك = أو الإجمالي = أو المتوسط = ودوس إنتر، أو دوس علامة «إزاي أستخدمه؟».' };

  // لو كتب اسم محصول، نحسب من صف المحصول ده نفسه.
  let cropRow = null, cropName = '';
  const labelCols = [...new Set([cols.crop ?? 0, 0])];
  for (let r = info.row + 1; r < sh.rows; r++) {
    if (xlIsResultLabel(sh.cells[xlRef(r, cols.crop ?? 0)])) continue;
    for (const c of labelCols) {
      const name = String(sh.cells[xlRef(r, c)] ?? '').trim();
      const looseName = xlLoose(name);
      if (name && looseName.length >= 3 && (' ' + xlLoose(cmd) + ' ').includes(' ' + looseName + ' ') && looseName.length > xlLoose(cropName).length) {
        cropRow = r; cropName = name;
      }
    }
  }
  const currentLabel = sh.cells[xlRef(pos.r, cols.crop ?? 0)];
  const currentIsData = pos.r > info.row && !xlIsResultLabel(currentLabel) &&
    [cols.received, cols.sound, cols.waste].some(c => xlNumericAt(sh, pos.r, c));
  const row = cropRow !== null ? cropRow : currentIsData ? pos.r : null;
  const dataRows = xlDataRows(sh, info, [cols.received, cols.sound, cols.waste, cols.totalQty, cols.cost], pos.r);
  const needQuantities = () => ({ error: 'مش لاقي كميات أحسب منها. اكتب الكمية المستلمة والسليم الأول، أو افتح «قالب إنتاج يومي»، وبعدين اكتب: نسبة الهالك = ودوس إنتر.' });
  const rowRef = key => cols[key] !== undefined && row !== null ? xlRef(row, cols[key]) : null;
  const agg = (fn, key) => xlAggExpr(fn, dataRows, cols[key]);
  const percentFormula = wasteSide => {
    if (cols.received === undefined) return null;
    if (row !== null) {
      const received = rowRef('received');
      const part = wasteSide
        ? (cols.waste !== undefined ? rowRef('waste') : `(${received}-${rowRef('sound')})`)
        : rowRef('sound');
      if (!part || part.includes('undefined')) return null;
      return `=IF(${received}=0;0;${part}/${received}*100)`;
    }
    if (!dataRows.length) return null;
    const received = agg('SUM', 'received');
    const part = wasteSide
      ? (cols.waste !== undefined ? agg('SUM', 'waste') : `(${received}-${agg('SUM', 'sound')})`)
      : agg('SUM', 'sound');
    if (!received || !part || part.includes('null')) return null;
    return `=IF(${received}=0;0;${part}/${received}*100)`;
  };

  let formula = null, explanation = '';
  if (isQuality) {
    const pct = percentFormula(false);
    if (!pct) return needQuantities();
    formula = `=IF(${pct.slice(1)}>=90;"ممتازة";IF(${pct.slice(1)}>=75;"جيدة";"تحتاج مراجعة"))`;
    explanation = 'حالة الجودة من نسبة السليم';
  } else if (isPercent || (isTotal && has('نسبه') && (isWaste || isSound))) {
    formula = percentFormula(isWaste);
    if (!formula) return needQuantities();
    explanation = (isWaste ? 'نسبة الهالك' : 'نسبة السليم') + (cropName ? ' في ' + cropName : row !== null ? ' في الصف ده' : ' في الشيت كله');
  } else if (isCount) {
    const col = xlColumnFromCommand(sh, info, cmd) ?? cols.crop ?? cols.received;
    const rows = xlDataRows(sh, info, [cols.received, cols.sound, cols.waste, cols.totalQty, cols.cost], pos.r);
    formula = xlAggFormula(has('محصول', 'صنف', 'صف') ? 'COUNTA' : 'COUNT', rows, col);
    if (!formula) return needQuantities();
    explanation = 'عدد الصفوف اللي فيها بيانات';
  } else if (isTotal || isAverage || isMax || isMin) {
    let col = xlColumnFromCommand(sh, info, cmd);
    if (col === null && pos.c > 0 && info.headers[pos.c]) col = pos.c;
    if (col === null) col = cols.received ?? cols.totalQty ?? cols.cost;
    if (col === undefined || col === null) return needQuantities();
    if (cropRow !== null && !isTotal && !isAverage) formula = `=${xlRef(cropRow, col)}`;
    else {
      const rows = xlDataRows(sh, info, [col], pos.r);
      formula = xlAggFormula(isTotal ? 'SUM' : isAverage ? 'AVERAGE' : isMax ? 'MAX' : 'MIN', rows, col);
    }
    if (!formula) return needQuantities();
    explanation = (isTotal ? 'إجمالي ' : isAverage ? 'متوسط ' : isMax ? 'أكبر قيمة في ' : 'أصغر قيمة في ') + (info.headers[col] || 'العمود');
  } else if (isDifference || amountKey) {
    const key = amountKey || 'waste';
    if (row !== null) {
      if (key === 'waste' && cols.waste === undefined && cols.received !== undefined && cols.sound !== undefined)
        formula = `=${rowRef('received')}-${rowRef('sound')}`;
      else if (cols[key] !== undefined) formula = `=${rowRef(key)}`;
    } else if (dataRows.length) {
      if (key === 'waste' && cols.waste === undefined && cols.received !== undefined && cols.sound !== undefined)
        formula = `=${agg('SUM', 'received')}-${agg('SUM', 'sound')}`;
      else if (cols[key] !== undefined) formula = xlAggFormula('SUM', dataRows, cols[key]);
    }
    if (!formula) return needQuantities();
    explanation = (key === 'waste' ? 'كمية الهالك' : key === 'sound' ? 'كمية السليم' : 'الكمية المستلمة') +
      (cropName ? ' في ' + cropName : row !== null ? ' في الصف ده' : ' في الشيت كله');
  }
  if (!formula) return needQuantities();
  return { label, formula, explanation, percent: isPercent || (isTotal && has('نسبه')) };
}
function xlApplyArabicCommand(sh, ref, raw) {
  const parsed = xlArabicCommand(sh, ref, raw);
  if (!parsed || parsed.error) return parsed;
  const pos = xlParseRef(ref) || { r: 0, c: 0 };
  const right = pos.c + 1;
  let targetRef = ref, preserved = false;
  // لو الخلية اللي جنبها فاضية، نسيب اسم الحاجة مكتوب ونحط النتيجة جنبه على طول.
  if (right < 26 && (right >= sh.cols || !String(sh.cells[xlRef(pos.r, right)] ?? '').trim())) {
    if (right >= sh.cols) sh.cols = right + 1;
    sh.cells[ref] = parsed.label;
    targetRef = xlRef(pos.r, right);
    preserved = true;
  }
  sh.cells[targetRef] = parsed.formula;
  return { ...parsed, labelRef: ref, targetRef, preserved };
}

const XL_TEMPLATES = {
  blank: () => ({ name: 'شيت جديد', rows: 12, cols: 6, cells: {} }),
  production: () => ({ name: 'تقرير إنتاج يومي', rows: 9, cols: 7, cells: {
    A1: 'المحصول', B1: 'الكمية المستلمة', C1: 'السليم', D1: 'التالف', E1: 'نسبة السليم %', F1: 'نسبة التالف %', G1: 'حالة الجودة',
    A2: 'بطاطس', B2: '500', C2: '450', D2: '=B2-C2', E2: '=IF(B2=0;0;C2/B2*100)', F2: '=IF(B2=0;0;D2/B2*100)', G2: '=IF(E2>=90;"ممتازة";IF(E2>=75;"جيدة";"تحتاج مراجعة"))',
    A3: 'بصل', B3: '300', C3: '255', D3: '=B3-C3', E3: '=IF(B3=0;0;C3/B3*100)', F3: '=IF(B3=0;0;D3/B3*100)', G3: '=IF(E3>=90;"ممتازة";IF(E3>=75;"جيدة";"تحتاج مراجعة"))',
    A4: 'طماطم', B4: '200', C4: '170', D4: '=B4-C4', E4: '=IF(B4=0;0;C4/B4*100)', F4: '=IF(B4=0;0;D4/B4*100)', G4: '=IF(E4>=90;"ممتازة";IF(E4>=75;"جيدة";"تحتاج مراجعة"))',
    A6: 'الإجمالي', B6: '=SUM(B2:B4)', C6: '=SUM(C2:C4)', D6: '=SUM(D2:D4)', E6: '=IF(B6=0;0;C6/B6*100)', F6: '=IF(B6=0;0;D6/B6*100)',
    A7: 'المتوسط', B7: '=AVERAGE(B2:B4)', C7: '=AVERAGE(C2:C4)', E7: '=AVERAGE(E2:E4)'
  } }),
  fertilizer: () => ({ name: 'حاسبة تسميد', rows: 9, cols: 7, cells: {
    A1: 'المحصول', B1: 'المساحة (فدان)', C1: 'السماد', D1: 'الجرعة (كجم/فدان)', E1: 'الإجمالي (كجم)', F1: 'سعر الكجم (جنيه)', G1: 'التكلفة (جنيه)',
    A2: 'بطاطس', B2: '2', C2: 'يوريا 46%', D2: '100', E2: '=B2*D2', F2: '20', G2: '=E2*F2',
    A3: 'بطاطس', B3: '2', C3: 'سوبر فوسفات 15%', D3: '150', E3: '=B3*D3', F3: '12', G3: '=E3*F3',
    A4: 'قمح', B4: '5', C4: 'نترات نشادر', D4: '75', E4: '=B4*D4', F4: '18', G4: '=E4*F4',
    A6: 'الإجمالي', E6: '=SUM(E2:E4)', G6: '=SUM(G2:G4)', A7: 'متوسط التكلفة', G7: '=AVERAGE(G2:G4)'
  } })
};
function xlDownload(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
// v47: التنزيل من السيرفر — الـWebView في التطبيق المثبت مش بيقبل blob،
// فبنبعت الشيت للسيرفر يبني الملف ويدينا رابط attachment ينزل على طول.
async function xlServerExport(sh, format) {
  const display = {};
  for (let r = 0; r < sh.rows; r++) for (let c = 0; c < sh.cols; c++) {
    const ref = xlRef(r, c); if (sh.cells[ref] !== undefined && sh.cells[ref] !== '') display[ref] = xlDisplay(sh.cells, ref);
  }
  toast('⏳ بنجهز الملف للتنزيل…');
  try {
    const res = await api('/api/sheets/export', { method: 'POST',
      body: { format, name: sh.name || 'zar3a-sheet', rows: sh.rows, cols: sh.cols, cells: sh.cells, display } });
    const url = new URL(res.url, location.href).href;
    if (window.Zar3aNative && typeof Zar3aNative.downloadFile === 'function') {
      Zar3aNative.downloadFile(url, res.filename);
    } else {
      const a = document.createElement('a'); a.href = url; a.download = res.filename;
      document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 800);
    }
    toast(IN_APP ? '⬇️ بدأ التنزيل، هتلاقي الملف في تنزيلات الموبايل' : '⬇️ بدأ تنزيل الملف');
  } catch (e) {
    if (IN_APP) { toast('مش قادر أنزّل الملف دلوقتي، اتأكد من النت وجرّب تاني\n' + SUPPORT_TEXT, 6000); return; }
    // متصفح عادي: نرجع للتنزيل المحلي لو السيرفر مش متاح
    if (format === 'csv') xlExportCSVLocal(sh); else xlExportXLSXLocal(sh);
  }
}
function xlExportCSV(sh) { return xlServerExport(sh, 'csv'); }
function xlExportCSVLocal(sh) {
  const lines = [];
  for (let r = 0; r < sh.rows; r++) {
    const row = [];
    for (let c = 0; c < sh.cols; c++) { const v = xlDisplay(sh.cells, xlRef(r, c)); row.push(/[";,\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v); }
    lines.push(row.join(';'));
  }
  xlDownload(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), (sh.name || 'zar3a-sheet') + '.csv');
}
// --- XLSX writer: zip (stored) + crc32, no dependencies ---
const XL_CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function xlCrc32(bytes) { let c = 0xFFFFFFFF; for (const b of bytes) c = XL_CRC[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function xlZip(files) {
  const enc = new TextEncoder(), chunks = [], central = []; let offset = 0;
  const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = xlCrc32(data);
    const head = new Uint8Array([0x50, 0x4B, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)]);
    chunks.push(head, name, data);
    central.push(new Uint8Array([0x50, 0x4B, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), name);
    offset += head.length + name.length + data.length;
  }
  let cenSize = 0; central.forEach(c => cenSize += c.length);
  const end = new Uint8Array([0x50, 0x4B, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cenSize), ...u32(offset), ...u16(0)]);
  return new Blob([...chunks, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xlExportXLSX(sh) { return xlServerExport(sh, 'xlsx'); }
function xlExportXLSXLocal(sh) {
  const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let rowsXml = '';
  for (let r = 0; r < sh.rows; r++) {
    let cellsXml = '';
    for (let c = 0; c < sh.cols; c++) {
      const ref = xlRef(r, c), raw = sh.cells[ref];
      if (raw === undefined || raw === '') continue;
      const s = String(raw).trim();
      if (s.startsWith('=')) {
        const disp = xlDisplay(sh.cells, ref), n = xlNum(disp);
        cellsXml += isNaN(n)
          ? `<c r="${ref}" t="str"><f>${xe(s.slice(1).replace(/;/g, ','))}</f><v>${xe(disp)}</v></c>`
          : `<c r="${ref}"><f>${xe(s.slice(1).replace(/;/g, ','))}</f><v>${n}</v></c>`;
      } else {
        const n = xlNum(s);
        cellsXml += isNaN(n)
          ? `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xe(s)}</t></is></c>`
          : `<c r="${ref}"><v>${n}</v></c>`;
      }
    }
    if (cellsXml) rowsXml += `<row r="${r + 1}">${cellsXml}</row>`;
  }
  const sheetName = xe((sh.name || 'Sheet1').slice(0, 31).replace(/[\\/?*\[\]:]/g, ' ') || 'Sheet1');
  const blob = xlZip([
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>` },
    { name: 'xl/worksheets/sheet1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews><sheetData>${rowsXml}</sheetData></worksheet>` }
  ]);
  xlDownload(blob, (sh.name || 'zar3a-sheet') + '.xlsx');
}
// --- Import CSV / XLSX ---
function xlParseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  const delim = (text.split('\n')[0].match(/;/g) || []).length >= (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
  return rows;
}
async function xlUnzip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), files = {};
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('ملف إكسيل مش سليم');
  const count = dv.getUint16(eocd + 10, true); let off = dv.getUint32(eocd + 16, true);
  for (let n = 0; n < count; n++) {
    const method = dv.getUint16(off + 10, true), compSize = dv.getUint32(off + 20, true);
    const nameLen = dv.getUint16(off + 28, true), extraLen = dv.getUint16(off + 30, true), commentLen = dv.getUint16(off + 32, true);
    const localOff = dv.getUint32(off + 42, true);
    const name = new TextDecoder().decode(u8.slice(off + 46, off + 46 + nameLen));
    const lNameLen = dv.getUint16(localOff + 26, true), lExtraLen = dv.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const comp = u8.slice(dataStart, dataStart + compSize);
    if (method === 0) files[name] = comp;
    else if (method === 8 && window.DecompressionStream) {
      const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      files[name] = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    off += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}
async function xlImportXLSX(file) {
  const files = await xlUnzip(await file.arrayBuffer());
  const dec = new TextDecoder();
  const shared = [];
  if (files['xl/sharedStrings.xml']) {
    const doc = new DOMParser().parseFromString(dec.decode(files['xl/sharedStrings.xml']), 'text/xml');
    doc.querySelectorAll('si').forEach(si => shared.push([...si.querySelectorAll('t')].map(t => t.textContent).join('')));
  }
  const sheetKey = Object.keys(files).find(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k));
  if (!sheetKey) throw new Error('مش لاقي شيت جوه الملف');
  const doc = new DOMParser().parseFromString(dec.decode(files[sheetKey]), 'text/xml');
  const cells = {}; let maxR = 0, maxC = 0;
  doc.querySelectorAll('c').forEach(cell => {
    const ref = (cell.getAttribute('r') || '').toUpperCase(); const pos = xlParseRef(ref); if (!pos) return;
    const f = cell.querySelector('f'), v = cell.querySelector('v'), is = cell.querySelector('is');
    let val = '';
    if (f) val = '=' + f.textContent;
    else if (cell.getAttribute('t') === 's' && v) val = shared[+v.textContent] ?? '';
    else if (is) val = [...is.querySelectorAll('t')].map(t => t.textContent).join('');
    else if (v) val = v.textContent;
    if (val !== '') { cells[ref] = String(val); maxR = Math.max(maxR, pos.r + 1); maxC = Math.max(maxC, pos.c + 1); }
  });
  return { name: file.name.replace(/\.(xlsx|csv)$/i, ''), rows: Math.max(12, maxR + 2), cols: Math.max(6, maxC), cells };
}
function xlSheetHTML() {
  return `<div class="card" id="xl-card">
    <div class="xl-title-row"><h2>📊 استخدام شيت إكسيل</h2>
      <button type="button" class="xl-help-sign" id="xl-help" aria-label="إزاي أستخدم شيت إكسيل؟">؟ إزاي أستخدمه؟</button></div>
    <div class="xl-guide" role="note">
      <b>✍️ اكتب اللي عايزه ووراه علامة يساوي، ودوس إنتر… واحنا نحسبهولك.</b>
      <span>مثال: اكتب في خلية فاضية <b>نسبة الهالك =</b> ودوس <b>إنتر</b>، هنحسبها من الكميات اللي في الشيت ونحط النتيجة جنبها.</span>
      <div class="xl-examples" aria-label="أمثلة جاهزة للتجربة">
        ${['نسبة الهالك =', 'نسبة السليم =', 'الإجمالي =', 'المتوسط =', 'حالة الجودة ='].map(x =>
          `<button type="button" class="xl-chip" data-xl-example="${esc(x)}">${esc(x)}</button>`).join('')}
      </div>
      <small>دوس على أي مثال وهنكتبهولك في خلية فاضية، وبعدها دوس إنتر وشوف النتيجة.</small>
    </div>
    <p class="muted">افتح شيت وحط محاصيلك وكمياتك براحتك، واحنا نظبطلك الإجمالي والنسب والمتوسط والمعادلات. ولو عايز تكتب معادلة إكسيل بنفسك، اكتب <b dir="ltr">=SUM(B2:B4)</b> أو <b dir="ltr">=AVERAGE(E2:E4)</b> وهتتحسب لوحدها.</p>
    <div class="flex" style="flex-wrap:wrap;margin-top:10px">
      <button class="btn small" data-xl-tpl="production">🌾 قالب إنتاج يومي</button>
      <button class="btn small gold" data-xl-tpl="fertilizer">🧪 قالب تسميد</button>
      <button class="btn small ghost" data-xl-tpl="blank">➕ شيت فاضي</button>
      <label class="btn small ghost" style="text-align:center;cursor:pointer;margin:0">📂 استيراد إكسيل/CSV<input type="file" id="xl-import" accept=".xlsx,.csv" hidden></label>
    </div>
    <div id="xl-saved" style="margin-top:10px"></div>
    <div id="xl-editor"></div></div>`;
}
function xlInsertExample(command) {
  if (!XL.cur) xlOpenSheet(XL_TEMPLATES.production(), false);
  const sh = XL.cur;
  let ref = null;
  for (let r = 1; r < sh.rows && !ref; r++)
    if (!String(sh.cells[xlRef(r, 0)] ?? '').trim()) ref = xlRef(r, 0);
  for (let r = 0; r < sh.rows && !ref; r++)
    for (let c = 0; c < sh.cols; c++)
      if (!String(sh.cells[xlRef(r, c)] ?? '').trim()) { ref = xlRef(r, c); break; }
  if (!ref) { sh.rows = Math.min(200, sh.rows + 1); ref = xlRef(sh.rows - 1, 0); }
  sh.cells[ref] = command;
  XL.sel = ref;
  xlRenderEditor();
  const inp = document.querySelector(`[data-xl-ref="${ref}"]`);
  inp?.focus(); inp?.select();
  inp?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  toast('كتبتهالك في خلية فاضية، دوس إنتر وهتتحسب على طول ✅');
}
async function xlHelpModal() {
  const choice = await appModal({
    title: 'إزاي تستخدم شيت إكسيل؟', iconText: '📊',
    bodyHTML: `<div class="xl-help-body">
      <ol>
        <li>اكتب المحصول والكمية المستلمة والسليم، أو افتح <b>قالب إنتاج يومي</b> الجاهز.</li>
        <li>في خلية فاضية اكتب اللي عايز تحسبه ووراه <b>علامة يساوي =</b>.</li>
        <li>دوس <b>إنتر</b>، واحنا هنبني المعادلة ونحط النتيجة جنب الاسم. لو غيّرت أي كمية بعد كده، النتيجة هتتحدث لوحدها.</li>
      </ol>
      <b class="xl-help-examples-title">جرّب تكتب دول:</b>
      <div class="xl-help-examples">
        <span>نسبة الهالك =</span><span>نسبة السليم =</span><span>الإجمالي =</span>
        <span>المتوسط =</span><span>إجمالي التكلفة =</span><span>حالة الجودة =</span>
        <span>نسبة هالك البطاطس =</span><span>أكبر كمية =</span>
      </div>
      <p>لو كتبت الأمر في صف محصول معين، هنحسبه للصف ده. ولو كتبته تحت البيانات، هنحسبه للشيت كله.</p>
    </div>`,
    buttons: [
      { label: 'جرّب: نسبة الهالك =', value: 'example', kind: 'gold' },
      { label: 'تمام، فهمت', value: true, kind: 'primary' }
    ]
  });
  if (choice === 'example') xlInsertExample('نسبة الهالك =');
}
function xlRenderSaved() {
  const box = $('#xl-saved'); if (!box) return;
  box.innerHTML = XL.saved.length ? '<b style="color:var(--green)">شيتاتي المحفوظة:</b>' + XL.saved.map(s =>
    `<div class="flex" style="align-items:center;margin-top:8px"><button class="btn small ghost" data-xl-open="${s.id}" style="text-align:right">📄 ${esc(s.name || 'شيت')}</button>
     <button class="btn small ghost" data-xl-del="${s.id}" style="flex:0 0 52px">🗑️</button></div>`).join('')
    : '<p class="muted">لسه مفيش شيتات محفوظة على حسابك.</p>';
  box.querySelectorAll('[data-xl-open]').forEach(b => b.onclick = () => {
    const s = XL.saved.find(x => x.id === b.dataset.xlOpen); if (s) xlOpenSheet(JSON.parse(JSON.stringify(s)));
  });
  box.querySelectorAll('[data-xl-del]').forEach(b => b.onclick = async () => {
    if (await confirmModal('تحذف الشيت ده من حسابك؟')) { await api('/api/sheets/' + b.dataset.xlDel, { method: 'DELETE' }); xlLoadSaved(); }
  });
}
async function xlLoadSaved() {
  try { XL.saved = (await api('/api/sheets')).items || []; } catch (e) { XL.saved = []; }
  xlRenderSaved();
}
function xlOpenSheet(sh, scroll = true) {
  XL.cur = { id: sh.id || null, name: sh.name || 'شيت جديد', rows: Math.min(200, sh.rows || 12), cols: Math.min(26, sh.cols || 6), cells: sh.cells || {} };
  XL.sel = 'A1'; xlRenderEditor();
  if (scroll) $('#xl-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function xlRenderEditor() {
  const box = $('#xl-editor'), sh = XL.cur; if (!box || !sh) return;
  let head = '<tr><th class="xl-corner"></th>';
  for (let c = 0; c < sh.cols; c++) head += `<th>${xlColName(c)}</th>`;
  head += '</tr>';
  let body = '';
  for (let r = 0; r < sh.rows; r++) {
    body += `<tr><th class="xl-rownum">${r + 1}</th>`;
    for (let c = 0; c < sh.cols; c++) {
      const ref = xlRef(r, c), raw = sh.cells[ref] ?? '';
      const isFormula = String(raw).trim().startsWith('=');
      body += `<td><input class="xl-cell${r === 0 ? ' xl-head' : ''}${isFormula ? ' xl-formula' : ''}" data-xl-ref="${ref}" value="${esc(xlDisplay(sh.cells, ref))}" autocomplete="off" spellcheck="false"></td>`;
    }
    body += '</tr>';
  }
  box.innerHTML = `
    <div class="flex" style="margin-top:14px;align-items:center">
      <input id="xl-name" value="${esc(sh.name)}" placeholder="اسم الشيت" style="font-weight:800">
      <button class="btn small" id="xl-save" style="flex:0 0 120px">💾 احفظ الشيت</button>
    </div>
    <div class="xl-fbar"><span id="xl-selref" dir="ltr">${XL.sel}</span><input id="xl-finput" dir="auto" value="${esc(sh.cells[XL.sel] ?? '')}" placeholder="اكتب: نسبة الهالك = وبعدين إنتر" autocomplete="off" spellcheck="false"><button type="button" class="xl-fhelp" id="xl-fhelp" aria-label="مساعدة شيت إكسيل">؟</button></div>
    <div class="xl-wrap" dir="ltr"><table class="xl-grid"><thead>${head}</thead><tbody>${body}</tbody></table></div>
    <div class="flex" style="flex-wrap:wrap;margin-top:10px">
      <button class="btn small ghost" id="xl-addrow">➕ صف</button>
      <button class="btn small ghost" id="xl-addcol">➕ عمود</button>
      <button class="btn small gold" id="xl-xlsx">⬇️ تنزيل Excel ‏(.xlsx)</button>
      <button class="btn small ghost" id="xl-csv">⬇️ تنزيل CSV</button>
    </div>
    <p class="muted" style="margin-top:8px">💡 اكتب <b>نسبة الهالك =</b> أو <b>الإجمالي =</b> أو <b>المتوسط =</b> ودوس إنتر، واحنا نحسبها. النتيجة بتفضل معادلة شغالة وتتحدث لو غيّرت الكميات، وكمان لما تنزّل الشيت إكسيل.</p>`;
  const refresh = exceptRef => {
    box.querySelectorAll('.xl-cell').forEach(inp => {
      if (inp.dataset.xlRef !== exceptRef && document.activeElement !== inp) inp.value = xlDisplay(sh.cells, inp.dataset.xlRef);
      inp.classList.toggle('xl-formula', String(sh.cells[inp.dataset.xlRef] ?? '').trim().startsWith('='));
    });
    const fi = $('#xl-finput'); if (fi && document.activeElement !== fi) fi.value = sh.cells[XL.sel] ?? '';
    const sr = $('#xl-selref'); if (sr) sr.textContent = XL.sel;
  };
  const focusCell = ref => {
    const n = box.querySelector(`[data-xl-ref="${ref}"]`);
    if (n) { n.focus(); n.select(); }
    return !!n;
  };
  const commitArabic = (ref, raw) => {
    const colsBefore = sh.cols;
    const applied = xlApplyArabicCommand(sh, ref, raw);
    if (!applied) return false;
    if (applied.error) { toast(applied.error, 6500); return true; }
    XL.sel = applied.targetRef;
    if (sh.cols !== colsBefore) xlRenderEditor();
    else {
      const labelInp = box.querySelector(`[data-xl-ref="${applied.labelRef}"]`);
      const targetInp = box.querySelector(`[data-xl-ref="${applied.targetRef}"]`);
      if (labelInp) labelInp.value = xlDisplay(sh.cells, applied.labelRef);
      if (targetInp) targetInp.value = xlDisplay(sh.cells, applied.targetRef);
      refresh();
    }
    const shown = xlDisplay(sh.cells, applied.targetRef);
    toast(`اتحسبت ${applied.label}: ${shown}${applied.percent && !String(shown).includes('%') ? '%' : ''} ✅`);
    const pos = xlParseRef(ref);
    const below = xlRef(Math.min(sh.rows - 1, pos.r + 1), pos.c);
    if (!focusCell(below)) focusCell(applied.targetRef);
    return true;
  };
  box.querySelectorAll('.xl-cell').forEach(inp => {
    const ref = inp.dataset.xlRef;
    inp.onfocus = () => { XL.sel = ref; inp.value = sh.cells[ref] ?? ''; refresh(ref); inp.select(); };
    inp.oninput = () => { sh.cells[ref] = inp.value; if (inp.value === '') delete sh.cells[ref]; refresh(ref); };
    inp.onblur = () => { inp.value = xlDisplay(sh.cells, ref); refresh(); };
    inp.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (commitArabic(ref, inp.value)) return;
        const pos = xlParseRef(ref);
        focusCell(xlRef(Math.min(sh.rows - 1, pos.r + 1), pos.c));
      }
    };
  });
  $('#xl-finput').oninput = e => { sh.cells[XL.sel] = e.target.value; if (e.target.value === '') delete sh.cells[XL.sel]; refresh(); };
  $('#xl-finput').onkeydown = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (commitArabic(XL.sel, e.target.value)) return;
    const pos = xlParseRef(XL.sel);
    focusCell(xlRef(Math.min(sh.rows - 1, pos.r + 1), pos.c));
  };
  $('#xl-fhelp').onclick = xlHelpModal;
  $('#xl-name').oninput = e => { sh.name = e.target.value; };
  $('#xl-addrow').onclick = () => { sh.rows = Math.min(200, sh.rows + 1); xlRenderEditor(); };
  $('#xl-addcol').onclick = () => { sh.cols = Math.min(26, sh.cols + 1); xlRenderEditor(); };
  $('#xl-csv').onclick = () => xlExportCSV(sh);
  $('#xl-xlsx').onclick = () => xlExportXLSX(sh);
  $('#xl-save').onclick = async () => {
    try {
      const payload = { name: sh.name || 'شيت', rows: sh.rows, cols: sh.cols, cells: sh.cells };
      const res = sh.id ? await api('/api/sheets/' + sh.id, { method: 'PUT', body: payload })
        : await api('/api/sheets', { method: 'POST', body: payload });
      sh.id = res.item.id; toast('اتحفظ الشيت على حسابك ✅'); xlLoadSaved();
    } catch (e) { toast(e.message); }
  };
}
function xlInit() {
  const help = $('#xl-help'); if (help) help.onclick = xlHelpModal;
  document.querySelectorAll('[data-xl-example]').forEach(b => b.onclick = () => xlInsertExample(b.dataset.xlExample));
  document.querySelectorAll('[data-xl-tpl]').forEach(b => b.onclick = () => xlOpenSheet(XL_TEMPLATES[b.dataset.xlTpl]()));
  const imp = $('#xl-import');
  if (imp) imp.onchange = async () => {
    const f = imp.files[0]; if (!f) return;
    try {
      if (/\.csv$/i.test(f.name)) {
        const rowsArr = xlParseCSV(await f.text()), cells = {}; let cols = 6;
        rowsArr.forEach((row, r) => row.forEach((v, c) => { if (v !== '') cells[xlRef(r, c)] = v; cols = Math.max(cols, row.length); }));
        xlOpenSheet({ name: f.name.replace(/\.csv$/i, ''), rows: Math.max(12, rowsArr.length + 2), cols, cells });
      } else xlOpenSheet(await xlImportXLSX(f));
      toast('اتفتح الشيت، عدّل واحفظه على حسابك 📊');
    } catch (e) { toast(e.message || 'مش قادر أفتح الملف ده'); }
    imp.value = '';
  };
  xlLoadSaved();
  xlOpenSheet(XL_TEMPLATES.production(), false);
}

// نوتة المهندس
SECTIONS.notes = async function () {
  section(`<div class="card"><h2>🗒️ نوتة المهندس</h2>
    <label>عنوان</label><input id="n-title" placeholder="مثال: مزرعة الحاج عبد الرحمن">
    <label>الملاحظة</label><textarea id="n-body" rows="3" placeholder="وصلت لحد فين في الشغل؟"></textarea>
    <div style="height:12px"></div><button class="btn" id="n-save">احفظ</button></div>
    <div id="n-list"></div>`);
  const render = async () => {
    const { items } = await api('/api/notes');
    $('#n-list').innerHTML = items.map(n => `<div class="card"><h2>${esc(n.title)}</h2>
      <div class="muted">${new Intl.DateTimeFormat('ar-EG',{day:'numeric',month:'long'}).format(new Date(n.created))}${n._pending ? ' · ⏳ لسه على الجهاز — هتتبعت أول ما النت يرجع' : ''}</div>
      <p style="white-space:pre-wrap;line-height:1.8">${esc(n.body)}</p>
      <div style="height:8px"></div><button class="btn ghost small" data-ndel="${n.id}">حذف</button></div>`).join('')
      || '<div class="card muted">النوتة فاضية، اكتب أول ملاحظة.</div>';
    document.querySelectorAll('[data-ndel]').forEach(b => b.onclick = async () => { await api('/api/notes/' + b.dataset.ndel, { method: 'DELETE' }); render(); });
  };
  $('#n-save').onclick = async () => {
    if (!$('#n-title').value.trim() && !$('#n-body').value.trim()) return;
    await api('/api/notes', { method: 'POST', body: { title: $('#n-title').value, body: $('#n-body').value } });
    $('#n-title').value = ''; $('#n-body').value = ''; render();
  };
  render();
};

// ديني
SECTIONS.deeni = function () {
  section(`<div class="card deeni-card"><h2 class="deeni-title">${deeniMainIcon('head-deeni')} ديني</h2>
    <div class="deeni-tabs" role="tablist" aria-label="أقسام ديني">
      <button class="deeni-tab morning" data-d="azkar-morning">${azkarIcon('morning','tab-azkar')}<span>أذكار الصباح</span></button>
      <button class="deeni-tab evening" data-d="azkar-evening">${azkarIcon('evening','tab-azkar')}<span>أذكار المساء</span></button>
      <button class="deeni-tab salawat" data-d="salawat">${deeniMainIcon('tab-salawat')}<span>صلِّ على محمد</span></button>
      <button class="deeni-tab hadith" data-d="hadith">${hadithIcon('tab-hadith')}<span>الأحاديث</span></button>
      <button class="deeni-tab prayer" data-d="prayer">${prayerTimesIcon('tab-prayer-times')}<span>مواقيت الصلاة</span></button>
      <button class="deeni-tab quran" data-d="quran">${mushafIcon('tab-mushaf')}<span>القرآن الكريم</span></button>
    </div><div id="d-body"></div></div>`);
  const body = $('#d-body');
  async function azkar(kind) {
    const set = AZKAR[kind];
    const today = new Date().toISOString().slice(0, 10);
    let progress = {};
    try { progress = JSON.parse(localStorage.getItem('zar3a_azkar_progress') || '{}'); } catch (e) {}
    try {
      const serverProgress = (await api('/api/azkar')).progress || {};
      if (serverProgress.date === today) {
        ['morning','evening'].forEach(k => {
          progress[k] = progress[k] || {};
          Object.entries(serverProgress[k] || {}).forEach(([i,c]) => { progress[k][i] = Math.max(progress[k][i] || 0, c || 0); });
        });
        progress.date = today;
      }
    } catch (e) {}
    if (progress.date !== today) progress = { date: today };
    progress[kind] = progress[kind] || {};
    const render = () => {
      body.innerHTML = `<h2 class="deeni-head">${azkarIcon(kind,'head-azkar')} ${set.title}</h2><p class="muted">الأذكار محفوظة جوه التطبيق وتشتغل من غير نت، وتقدمك بيتحفظ على موبايلك.</p>` + set.items.map((it, i) => {
        const c = progress[kind][i] || 0;
        return `<div class="azkar-item"><p>${it.t}</p>
          <div class="muted">${it.s} • التكرار ${it.n}</div>
          <button class="countbtn ${c >= it.n ? 'done' : ''}" data-az="${i}">${c >= it.n ? 'تم ✓' : c + ' / ' + it.n}</button></div>`;
      }).join('');
      body.querySelectorAll('[data-az]').forEach(b => b.onclick = async () => {
        const i = +b.dataset.az;
        progress[kind][i] = Math.min((progress[kind][i] || 0) + 1, set.items[i].n);
        try { localStorage.setItem('zar3a_azkar_progress', JSON.stringify(progress)); } catch (e) {}
        render();
        api('/api/azkar', { method: 'POST', body: { progress } }).catch(() => {});
      });
    };
    render();
  }
  function prayer() {
    const CITIES = {
      'ابو حمص':[31.106,30.309],'ابوحمص':[31.106,30.309],'دمنهور':[31.034,30.468],
      'كفر الدوار':[31.133,30.130],'ايتاي البارود':[30.885,30.667],'الاسكندريه':[31.200,29.919],
      'اسكندريه':[31.200,29.919],'القاهره':[30.044,31.236],'الجيزه':[30.013,31.209],
      'طنطا':[30.786,31.000],'المنصوره':[31.037,31.381],'الزقازيق':[30.587,31.502],
      'الاسماعيليه':[30.596,32.271],'بورسعيد':[31.265,32.302],'السويس':[29.966,32.550],
      'الفيوم':[29.308,30.842],'بني سويف':[29.066,31.099],'المنيا':[28.109,30.750],
      'اسيوط':[27.178,31.185],'سوهاج':[26.557,31.694],'قنا':[26.164,32.726],
      'الاقصر':[25.687,32.640],'اسوان':[24.089,32.899],'بنها':[30.466,31.184],
      'شبين الكوم':[30.554,31.010],'كفر الشيخ':[31.110,30.940],'المحله الكبري':[30.970,31.166],
      'دمياط':[31.417,31.814],'العريش':[31.132,33.803],'مطروح':[31.354,27.237]
    };
    const norm = t => String(t||'').trim().replace(/[ً-ٰٟ]/g,'').replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ');
    const names = { Fajr:'الفجر', Sunrise:'الشروق', Dhuhr:'الظهر', Asr:'العصر', Maghrib:'المغرب', Isha:'العشاء' };
    const prayerIcons = { Fajr:'fajr', Sunrise:'sunrise', Dhuhr:'dhuhr', Asr:'asr', Maghrib:'sunset', Isha:'moon' };
    const orderAll = ['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'];
    const orderPrayer = ['Fajr','Dhuhr','Asr','Maghrib','Isha'];
    const dayNames = ['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
    const monthFmt = new Intl.DateTimeFormat('ar-EG', { month:'long', year:'numeric' });
    const gregFmt = new Intl.DateTimeFormat('ar-EG', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
    let hijriDayFmt = null, hijriMonthFmt = null;
    try {
      hijriDayFmt = new Intl.DateTimeFormat('ar-EG-u-ca-islamic', { day:'numeric' });
      hijriMonthFmt = new Intl.DateTimeFormat('ar-EG-u-ca-islamic', { month:'long', year:'numeric' });
    } catch (e) {}
    const startOfDay = d => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
    const addDays = (d, n) => { const x = startOfDay(d); x.setDate(x.getDate() + n); return x; };
    const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();
    const hijriDay = d => {
      if (!hijriDayFmt) return '';
      try { return hijriDayFmt.format(d).replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[^0-9]/g,''); } catch (e) { return ''; }
    };
    const hijriMonth = d => {
      if (!hijriMonthFmt) return '';
      try { return hijriMonthFmt.format(d).replace(/\s*هـ?\s*$/,''); } catch (e) { return ''; }
    };
    const adhanStatus = () => {
      const s = adhanSettings();
      const any = orderPrayer.some(k => !s.enabled || s.enabled[k]);
      return s.enabledAll !== false && any;
    };
    const hourNow = new Date().getHours();
    const greeting = hourNow < 12 ? 'صباح الخير' : 'مساء الخير';
    const azkarHint = hourNow < 15 ? 'لا تنسَ أذكار الصباح' : 'لا تنسَ أذكار المساء';

    body.innerHTML = `<div class="prayer-ui prayer-v66">
      <section class="prayer-hero" aria-label="الصلاة القادمة">
        <svg class="prayer-hero-art" viewBox="0 0 640 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <defs>
            <linearGradient id="prSky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b5a43"/><stop offset=".55" stop-color="#0d6b4f"/><stop offset="1" stop-color="#7fb069"/></linearGradient>
            <linearGradient id="prTower" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f2d492"/><stop offset=".55" stop-color="#d9a228"/><stop offset="1" stop-color="#8a6508"/></linearGradient>
          </defs>
          <rect width="640" height="250" fill="url(#prSky)"/>
          <circle cx="92" cy="52" r="34" fill="#fff3c4" opacity=".22"/><circle cx="92" cy="52" r="19" fill="#ffe9a8" opacity=".8"/>
          <path d="M0 205 C90 178 150 196 235 184 C330 170 390 194 485 182 C555 173 605 188 640 178 L640 250 L0 250Z" fill="#083d2b" opacity=".72"/>
          <path d="M0 226 C110 204 205 224 320 212 C435 200 530 222 640 208 L640 250 L0 250Z" fill="#062f21"/>
          <g opacity=".96">
            <path d="M512 250 L526 72 L552 34 L578 72 L592 250Z" fill="url(#prTower)"/>
            <path d="M526 72 L552 34 L578 72Z" fill="#14532F"/>
            <rect x="540" y="104" width="24" height="58" rx="12" fill="#14532F" opacity=".82"/>
            <rect x="522" y="178" width="60" height="10" rx="5" fill="#14532F" opacity=".75"/>
            <path d="M430 250v-34c0-24 20-42 45-42s45 18 45 42v34Z" fill="#0b4a35"/>
            <path d="M430 216c14-28 76-28 90 0" fill="none" stroke="#d9a228" stroke-width="5"/>
            <path d="M475 174v-18M466 164h18" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round"/>
          </g>
          <g fill="none" stroke="#fff3c4" stroke-width="3" stroke-linecap="round" opacity=".8">
            <path d="M70 226v-34M70 204c-15 0-24-9-25-24 15 0 24 8 25 24zm0-6c2-15 11-22 25-23-1 14-10 22-25 23z"/>
          </g>
        </svg>
        <div class="prayer-hero-copy">
          <div class="prayer-brand">${prayerTimesIcon('hero-prayer-times')}<span>زرعة</span></div>
          <h2>مواقيت الصلاة والأذان</h2>
          <p>${greeting} · ${azkarHint}</p>
        </div>
        <div class="prayer-hero-pills">
          <button type="button" class="prayer-pill" id="pr-location-pill">${deeniIcon('pin')}<span id="pr-location-label">أبو حمص</span></button>
          <button type="button" class="prayer-pill" id="pr-adhan-pill"><span class="prayer-status-dot ${adhanStatus() ? 'on' : 'off'}"></span><span id="pr-adhan-label">${adhanStatus() ? 'الأذان مفعّل' : 'الأذان متوقف'}</span>${deeniIcon('gear')}</button>
        </div>
      </section>

      <div class="prayer-location-tools">
        <input id="pr-city" placeholder="المدينة، مثال: أبو حمص" value="أبو حمص" aria-label="اسم المدينة">
        <button class="btn small" id="pr-go">هات المواقيت</button>
        <button class="btn small gold" id="pr-gps">${deeniIcon('pin')}<span>موقعي</span></button>
      </div>
      <div id="pr-out" class="prayer-out" aria-live="polite"></div>
      <div id="ad-box"></div>
    </div>`;
    adhanUI($('#ad-box'));

    let timer = null;
    let selectedDate = startOfDay(new Date());
    let current = { lat:31.106, lon:30.309, label:'أبو حمص' };
    let todayData = null;

    const mins = (t, k) => { const [h,m] = String(t[k] || '00:00').slice(0,5).split(':').map(Number); return h*60+m; };
    const fmtCountdown = sec => {
      sec = Math.max(0, Math.ceil(sec));
      const h = Math.floor(sec/3600), m = Math.floor((sec%3600)/60), s = sec%60;
      return [h,m,s].map(n => String(n).padStart(2,'0')).join(' : ');
    };
    const nextInfo = t => {
      const now = new Date();
      const cur = now.getHours()*3600 + now.getMinutes()*60 + now.getSeconds();
      let next = orderPrayer.find(k => mins(t,k)*60 > cur);
      let nextSec, prev, prevSec;
      if (next) {
        nextSec = mins(t,next)*60;
        const idx = orderPrayer.indexOf(next);
        if (idx > 0) { prev = orderPrayer[idx-1]; prevSec = mins(t,prev)*60; }
        else { prev = 'Isha'; prevSec = mins(t,'Isha')*60 - 86400; }
      } else {
        next = 'Fajr'; nextSec = mins(t,'Fajr')*60 + 86400;
        prev = 'Isha'; prevSec = mins(t,'Isha')*60;
      }
      const total = Math.max(1, nextSec - prevSec);
      const elapsed = Math.min(100, Math.max(0, ((cur - prevSec) / total) * 100));
      return { next, prev, left: nextSec - cur, elapsed };
    };

    const calendarHTML = () => {
      const sunday = addDays(selectedDate, -selectedDate.getDay());
      const days = Array.from({length:7}, (_,i) => addDays(sunday, i));
      return `<section class="prayer-calendar" aria-label="تقويم الأسبوع">
        <div class="prayer-calendar-head">
          <button type="button" class="prayer-week-arrow" data-week="-1" aria-label="الأسبوع اللي قبله">›</button>
          <div><b>${esc(monthFmt.format(selectedDate))}</b><span>${esc(hijriMonth(selectedDate))} هـ</span></div>
          <button type="button" class="prayer-week-arrow" data-week="1" aria-label="الأسبوع اللي بعده">‹</button>
        </div>
        <div class="prayer-week">
          ${days.map(d => `<button type="button" class="prayer-day ${sameDay(d, selectedDate) ? 'selected' : ''} ${sameDay(d, new Date()) ? 'today' : ''}" data-date="${d.toISOString()}" aria-label="${esc(gregFmt.format(d))}">
            <span>${dayNames[d.getDay()]}</span><b>${d.getDate()}</b><small>${esc(hijriDay(d))}</small>${sameDay(d, new Date()) ? '<i></i>' : ''}
          </button>`).join('')}
        </div>
      </section>`;
    };

    const heroCountdownHTML = (d, label) => {
      const t = d.data.timings;
      const info = nextInfo(t);
      const hijri = d.data.date.hijri;
      return `<section class="prayer-count-card" aria-label="العد التنازلي للصلاة القادمة">
        <div class="prayer-count-ring" id="pr-ring" style="--pct:${info.elapsed.toFixed(2)}">
          <svg viewBox="0 0 220 220" aria-hidden="true">
            <circle class="ring-track" cx="110" cy="110" r="96"></circle>
            <circle class="ring-progress" cx="110" cy="110" r="96"></circle>
            <circle class="ring-dot" r="8"></circle>
          </svg>
          <div class="prayer-count-center">
            <span>الصلاة القادمة</span>
            <b id="pr-next-name">${names[info.next]}</b>
            <strong id="pr-countdown" dir="ltr">${fmtCountdown(info.left)}</strong>
            <button type="button" class="prayer-next-time" id="pr-next-time">${deeniIcon('bell')}<span dir="ltr">${t[info.next].slice(0,5)}</span></button>
          </div>
        </div>
        <p class="prayer-elapsed" id="pr-elapsed">انقضى ${Math.round(info.elapsed)}٪ منذ ${names[info.prev]}</p>
        <div class="prayer-ornament" aria-hidden="true"><span></span><i>✦</i><span></span></div>
        <div class="prayer-hero-date"><b>${hijri.day} ${esc(hijri.month.ar)} ${hijri.year} هـ</b><span>${esc(gregFmt.format(new Date()))} م</span></div>
        <div class="prayer-strip" aria-label="مواقيت اليوم">
          ${orderAll.map(k => `<div class="prayer-strip-item ${k === info.next ? 'next' : ''}" data-strip="${k}">${deeniIcon(prayerIcons[k])}<span>${names[k]}</span><b dir="ltr">${t[k].slice(0,5)}</b>${k === info.next ? '<i></i>' : ''}</div>`).join('')}
        </div>
      </section>`;
    };

    const updateCountdown = () => {
      const ring = $('#pr-ring');
      if (!ring || !todayData) {
        if (timer) { clearInterval(timer); timer = null; }
        return;
      }
      const t = todayData.data.timings;
      const info = nextInfo(t);
      ring.style.setProperty('--pct', info.elapsed.toFixed(2));
      const dot = ring.querySelector('.ring-dot');
      if (dot) {
        const angle = (-90 + info.elapsed * 3.6) * Math.PI / 180;
        dot.setAttribute('cx', (110 + 96 * Math.cos(angle)).toFixed(1));
        dot.setAttribute('cy', (110 + 96 * Math.sin(angle)).toFixed(1));
      }
      setText('#pr-next-name', names[info.next]);
      setText('#pr-countdown', fmtCountdown(info.left));
      setText('#pr-elapsed', `انقضى ${Math.round(info.elapsed)}٪ منذ ${names[info.prev]}`);
      const timeBtn = $('#pr-next-time span:last-child');
      if (timeBtn) timeBtn.textContent = t[info.next].slice(0,5);
      document.querySelectorAll('[data-strip]').forEach(el => {
        const isNext = el.dataset.strip === info.next;
        el.classList.toggle('next', isNext);
        let dotEl = el.querySelector('i');
        if (isNext && !dotEl) { dotEl = document.createElement('i'); el.appendChild(dotEl); }
        if (!isNext && dotEl) dotEl.remove();
      });
      document.querySelectorAll('.prayer-row[data-prayer]').forEach(el => {
        el.classList.toggle('next', sameDay(selectedDate, new Date()) && el.dataset.prayer === info.next);
      });
    };

    const show = (d, label) => {
      const t = d.data.timings;
      const hijri = d.data.date.hijri;
      const isToday = sameDay(selectedDate, new Date());
      if (isToday) todayData = d;
      const info = todayData ? nextInfo(todayData.data.timings) : null;
      setText('#pr-location-label', label);
      setHTML('#pr-out',
        (todayData ? heroCountdownHTML(todayData, label) : '') +
        calendarHTML() +
        `<div class="prayer-ornament prayer-section-ornament" aria-hidden="true"><span></span><i>✦</i><span></span></div>
         <section class="prayer-rows" aria-label="مواقيت الصلاة لليوم المختار">
           ${orderAll.map(k => `<div class="prayer-row ${k.toLowerCase()} ${isToday && info && k === info.next ? 'next' : ''}" data-prayer="${k}">
             <span class="prayer-name">${deeniIcon(prayerIcons[k])}<span>${names[k]}</span>${isToday && info && k === info.next ? '<small>القادمة</small>' : ''}</span>
             <b dir="ltr">${t[k].slice(0,5)}</b>
           </div>`).join('')}
         </section>
         <section class="prayer-date-card" aria-label="التاريخ والموقع">
           <div class="prayer-date-head"><b>التاريخ</b><span>${deeniIcon('pin')}${esc(label)}</span></div>
           <div class="prayer-date-grid">
             <div><span>التقويم الميلادي</span><b>${esc(gregFmt.format(selectedDate))}</b></div>
             <div><span>التقويم الهجري</span><b>${hijri.day} ${esc(hijri.month.ar)} ${hijri.year} هـ</b></div>
           </div>
           <p>${deeniIcon('calendar')}<span>المواقيت بالطريقة المصرية · ${esc(label)}</span></p>
         </section>`);
      document.querySelectorAll('[data-week]').forEach(b => b.onclick = () => {
        selectedDate = addDays(selectedDate, Number(b.dataset.week) * 7);
        byCoords(current.lat, current.lon, current.label, true);
      });
      document.querySelectorAll('[data-date]').forEach(b => b.onclick = () => {
        selectedDate = startOfDay(new Date(b.dataset.date));
        byCoords(current.lat, current.lon, current.label, true);
      });
      updateCountdown();
      clearInterval(timer);
      timer = setInterval(updateCountdown, 1000);
    };

    const byCoords = async (lat, lon, label, keepDate) => {
      current = { lat, lon, label };
      if (!keepDate) selectedDate = startOfDay(new Date());
      const out = $('#pr-out');
      if (out && !out.innerHTML.trim()) out.innerHTML = '<div class="prayer-loading">بنجيب المواقيت…</div>';
      try {
        const selectedNoon = new Date(selectedDate); selectedNoon.setHours(12,0,0,0);
        const ts = Math.floor(selectedNoon.getTime()/1000);
        const requests = [fetch(`https://api.aladhan.com/v1/timings/${ts}?latitude=${lat}&longitude=${lon}&method=5`).then(r => r.json())];
        if (!sameDay(selectedDate, new Date()) && !todayData) {
          requests.push(fetch(`https://api.aladhan.com/v1/timings/${Math.floor(Date.now()/1000)}?latitude=${lat}&longitude=${lon}&method=5`).then(r => r.json()));
        }
        const [d, today] = await Promise.all(requests);
        if (!d.data || !d.data.timings) throw new Error('bad');
        if (today && today.data && today.data.timings) todayData = today;
        if (sameDay(selectedDate, new Date())) todayData = d;
        show(d, label);
        adhanUI($('#ad-box'), lat, lon, label);
        const s = adhanSettings();
        const on = adhanStatus();
        setText('#pr-adhan-label', on ? 'الأذان مفعّل' : 'الأذان متوقف');
        const dot = document.querySelector('.prayer-status-dot');
        if (dot) dot.className = 'prayer-status-dot ' + (on ? 'on' : 'off');
      } catch (e) {
        setHTML('#pr-out', '<div class="prayer-loading">مش قادر أجيب المواقيت دلوقتي، اتأكد من النت وجرّب تاني.</div>');
      }
    };

    $('#pr-location-pill').onclick = () => {
      const input = $('#pr-city');
      input.scrollIntoView({ behavior:'smooth', block:'center' });
      setTimeout(() => input.focus(), 350);
    };
    $('#pr-adhan-pill').onclick = () => {
      const box = $('#ad-box');
      if (box) box.scrollIntoView({ behavior:'smooth', block:'start' });
    };
    $('#pr-go').onclick = async () => {
      const city = $('#pr-city').value.trim();
      const hit = CITIES[norm(city)];
      if (hit) return byCoords(hit[0], hit[1], city);
      setHTML('#pr-out', '<div class="prayer-loading">بندوّر على المدينة…</div>');
      try {
        const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(city) + '&count=1&language=ar&countryCode=EG')).json();
        if (g.results && g.results.length) return byCoords(g.results[0].latitude, g.results[0].longitude, g.results[0].name);
        setHTML('#pr-out', '<div class="prayer-loading">مش لاقي المدينة دي، جرّب اسم مدينة قريبة أو دوس «موقعي».</div>');
      } catch (e) { setHTML('#pr-out', '<div class="prayer-loading">مش قادر أجيب المواقيت دلوقتي، اتأكد من النت وجرّب تاني.</div>'); }
    };
    $('#pr-gps').onclick = async () => {
      const askCityOrRetry = async (title, intro) => {
        const choice = await locationModal({ title, intro, primaryLabel: 'جرّب تاني' });
        if (choice && choice.action === 'city') { $('#pr-city').value = choice.city; $('#pr-go').click(); }
        else if (choice && choice.action === 'primary') $('#pr-gps').click();
        else { setHTML('#pr-out', '<div class="prayer-loading">ما قدرناش نحدد موقعك، هنعرض مواقيت أبو حمص:</div>'); byCoords(31.106, 30.309, 'أبو حمص'); }
      };
      if (!navigator.geolocation) return askCityOrRetry('تحديد الموقع مش متاح هنا', 'المتصفح ده مش بيدعم تحديد الموقع، بس تقدر تكتب مدينتك يدويًا.');
      setHTML('#pr-out', '<div class="prayer-loading">بنحدد موقعك… اسمح بالموقع لو ظهر طلب الإذن.</div>');
      navigator.geolocation.getCurrentPosition(
        pos => byCoords(pos.coords.latitude, pos.coords.longitude, 'موقعك الحالي'),
        () => askCityOrRetry('مش قادر أحدد موقعك', 'غالبًا إذن الموقع مقفول عن زرعة. فعّله بالخطوات دي، أو اكتب مدينتك يدويًا.'),
        { timeout: 10000 });
    };
    byCoords(31.106, 30.309, 'أبو حمص');
  }

  function quran() {
    body.innerHTML = `<div class="quran-ui"><h2 class="deeni-head">${mushafIcon('head-mushaf')} القرآن الكريم</h2>
      <div class="quran-reciter-box" id="q-reciter-box">
        <button type="button" class="qrec-cur" id="q-reciter-toggle" aria-expanded="false" aria-controls="q-reciter-picker">
          <span class="qrec-cur-ic" aria-hidden="true">🎧</span>
          <span class="qrec-cur-main"><small>القارئ</small><b id="q-reciter-now">${esc(quranReciter.label || quranReciter.name)}</b></span>
          <span class="qrec-cur-go" id="q-reciter-go">تغيير القارئ</span>
        </button>
        <div class="qrec-picker" id="q-reciter-picker" hidden>
          <input id="q-reciter-q" placeholder="ابحث عن قارئ…" aria-label="ابحث عن قارئ">
          <div class="qrec-list" id="q-reciters" aria-label="قائمة القراء"></div>
          <div class="muted" id="q-reciter-status">بنجهّز قائمة القراء…</div>
        </div>
      </div>
      <div class="quran-offline-box" id="q-offline">
        <b>📥 القرآن من غير نت</b>
        <p class="muted">نزّل مرة واحدة وانت على النت، وبعدها اقرأ واسمع من غير نت خالص.</p>
        <div class="muted" id="q-offline-status">بنحسب اللي متنزّل على جهازك…</div>
        <div class="q-offline-progress" id="q-offline-progress" hidden><i></i></div>
        <div class="q-offline-actions">
          <button type="button" class="btn small" id="q-dl-text">نزّل نص المصحف كله</button>
          <button type="button" class="btn small gold" id="q-dl-audio">نزّل صوت القارئ كله</button>
          <button type="button" class="btn small ghost" id="q-dl-stop" hidden>إيقاف التنزيل</button>
          <button type="button" class="btn small ghost" id="q-dl-clear">حذف التنزيلات</button>
        </div>
      </div>
      <div id="q-reader"></div>
      <input id="q-q" placeholder="ابحث عن سورة…" style="margin-top:8px"><div id="q-list"></div></div>`;
    const recList = $('#q-reciters'), recQ = $('#q-reciter-q'), recStatus = $('#q-reciter-status');
    // v103: القارئ بقى صف واحد — القايمة الكاملة بتتفتح لما تدوس عليه
    const recPicker = $('#q-reciter-picker'), recToggle = $('#q-reciter-toggle'), recNow = $('#q-reciter-now'), recGo = $('#q-reciter-go');
    const setPickerOpen = open => {
      if (!recPicker || !recToggle) return;
      recPicker.hidden = !open;
      recToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (recGo) recGo.textContent = open ? 'اقفل القايمة' : 'تغيير القارئ';
      if (open && recQ) setTimeout(() => { try { recQ.focus({ preventScroll: true }); } catch (e) {} }, 40);
    };
    if (recToggle) recToggle.onclick = () => setPickerOpen(recPicker ? recPicker.hidden : false);
    let allReciters = [];
    const availableSurahs = () => quranReciter.surahs && quranReciter.surahs.length
      ? quranReciter.surahs : Array.from({ length: 114 }, (_, i) => i + 1);
    // v95: كل قارئ ليه نجمة (مفضلة) والمفضلة بتطلع فوق القائمة
    const recRow = (r, fav) => {
      const cur = r.key === quranReciter.key;
      return `<div class="quran-row qrec-row${cur ? ' cur' : ''}">
        <span class="surah-name qrec-name" data-rec="${esc(r.key)}">${esc(r.label || r.name)}${cur ? ' <small class="quran-saved">شغّال دلوقتي ✓</small>' : ''}</span>
        <span class="quran-actions"><button type="button" class="qrec-star${fav ? ' on' : ''}" data-fav="${esc(r.key)}" aria-pressed="${fav ? 'true' : 'false'}" title="${fav ? 'شيل من المفضلة' : 'ضيف للمفضلة'}" aria-label="${fav ? 'شيل من المفضلة' : 'ضيف للمفضلة'}">${icon('star')}</button></span></div>`;
    };
    const recByKey = key => allReciters.find(r => r.key === key) || quranFavs.find(r => r.key === key)
      || (key === QURAN_DEFAULT_RECITER.key ? { ...QURAN_DEFAULT_RECITER } : (key === quranReciter.key ? { ...quranReciter } : null));
    const fillReciters = () => {
      const q = recQ.value.trim();
      const hit = r => !q || r.label.includes(q) || r.name.includes(q);
      const cur = quranReciter;
      const favs = quranFavs.filter(hit);
      const rest = allReciters.filter(r => hit(r) && !quranIsFav(r.key));
      const curRow = (allReciters.some(r => r.key === cur.key) || quranIsFav(cur.key)) ? '' : recRow(cur, false);
      recList.innerHTML =
        (favs.length ? `<div class="qrec-head">⭐ المفضلة</div>` + favs.map(r => recRow(r, true)).join('') : '')
        + (allReciters.length ? `<div class="qrec-head">${favs.length ? 'كل القراء' : 'القراء'}</div>` : '')
        + curRow + rest.map(r => recRow(r, false)).join('')
        + (allReciters.length && !rest.length && !curRow ? `<div class="muted qrec-empty">مفيش قارئ بالاسم ده.</div>` : '');
      recList.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => {
        const rec = recByKey(b.dataset.fav);
        if (!rec) return;
        const added = toggleQuranFav(rec);
        fillReciters();
        toast(added ? 'ضفنا ' + rec.name + ' للمفضلة ⭐' : 'شيلنا ' + rec.name + ' من المفضلة');
      });
      recList.querySelectorAll('[data-rec]').forEach(el => el.onclick = () => {
        const rec = recByKey(el.dataset.rec);
        if (!rec || rec.key === quranReciter.key) return;
        setQuranReciter(rec, true);
        fillReciters(); render(); paintOfflineStatus();
        setPickerOpen(false); // v103: بعد ما يختار، القايمة تقفل والصف يقول القارئ الجديد
        toast('القارئ بقى ' + rec.name + ' 🎧');
      });
      if (recNow) recNow.textContent = cur.label || cur.name;
      recStatus.textContent = allReciters.length
        ? 'القارئ الحالي: ' + (cur.label || cur.name) + ' • متاح ' + allReciters.length + ' تلاوة من كل القراء' + (quranFavs.length ? ' • في المفضلة ' + quranFavs.length : '')
        : 'القارئ الحالي: ' + (cur.label || cur.name);
    };
    recQ.oninput = fillReciters;
    quranFavsFromAccount();
    fillReciters();
    loadQuranReciters().then(list => { allReciters = list; fillReciters(); })
      .catch(() => { recStatus.textContent = 'مش قادر أجيب قائمة القراء دلوقتي، اتأكد من النت وافتح الخانة تاني. السماع شغال بالقارئ الحالي: ' + quranReciter.name; });

    const statusEl = () => $('#q-offline-status');
    const progressEl = () => $('#q-offline-progress');
    function setOfflineProgress(pct, text) {
      const bar = progressEl(); if (!bar) return;
      bar.hidden = pct == null;
      if (pct != null) bar.querySelector('i').style.width = Math.max(0, Math.min(100, pct)) + '%';
      if (text && statusEl()) statusEl().textContent = text;
      const stop = $('#q-dl-stop'); if (stop) stop.hidden = !offlineJob;
    }
    async function paintOfflineStatus() {
      await refreshOfflineIndex();
      const el = statusEl(); if (!el) return;
      const info = await offlineStorageInfo();
      const mine = availableSurahs().filter(n => offlineAudioMetaFor(n));
      el.textContent = 'نص المصحف: ' + arabicIndic(offlineIndex.text.size) + ' من ' + arabicIndic(114) + ' سورة (' + arabicIndic(fmtBytes(info.textBytes)) + ') • الصوت: '
        + arabicIndic(mine.length) + ' من ' + arabicIndic(availableSurahs().length) + ' سورة.';
      const stop = $('#q-dl-stop'); if (stop) stop.hidden = !offlineJob;
    }
    async function runOfflineJob(kind, work) {
      if (offlineJob) { toast('فيه تنزيل شغال دلوقتي، استنى يخلص أو دوس إيقاف التنزيل'); return; }
      await requestPersistentStorage();
      offlineJob = { kind, cancelled: false, controller: new AbortController() };
      setOfflineProgress(0);
      try { await work(offlineJob); }
      catch (e) {
        if (offlineJob && offlineJob.cancelled) toast('وقفنا التنزيل، واللي نزل خلاص محفوظ على جهازك');
        else if (e && /quota/i.test(e.name + ' ' + e.message)) toast('مساحة الجهاز أو التطبيق مش مكفية، احذف تنزيلات قديمة أو فضّي مساحة وجرّب تاني');
        else toast('التنزيل وقف قبل ما يكمل، اتأكد من النت والمساحة وجرّب تاني — واللي نزل محفوظ');
      } finally {
        offlineJob = null;
        setOfflineProgress(null);
        render(); paintOfflineStatus();
      }
    }
    $('#q-dl-stop').onclick = () => {
      if (!offlineJob) return;
      offlineJob.cancelled = true;
      try { offlineJob.controller.abort(); } catch (e) {}
    };
    $('#q-dl-text').onclick = () => runOfflineJob('text', async job => {
      let done = 0, failed = 0;
      for (let n = 1; n <= 114; n++) {
        if (job.cancelled) break;
        if (!offlineIndex.text.has(n)) {
          try { await getSurahText(n, { signal: job.controller.signal }); }
          catch (e) { if (job.cancelled) break; failed++; }
          await new Promise(r => setTimeout(r, 90));
        }
        done++;
        setOfflineProgress(done / 114 * 100, 'بننزّل نص المصحف… ' + done + ' من 114 سورة' + (failed ? ' • ' + failed + ' ما نزلتش' : ''));
      }
      if (!job.cancelled) toast(failed ? 'نزل أغلب المصحف، و' + failed + ' سورة ما نزلتش — دوس التنزيل تاني عشان تكملها' : 'نص المصحف كله بقى على جهازك، اقرأ من غير نت 📖');
    });
    $('#q-dl-audio').onclick = async () => {
      const ok = await confirmModal('تنزيل صوت ' + quranReciter.name + ' كله ممكن ياخد مئات الميجا أو أكتر حسب جودة التسجيل، وياخد وقت على النت. الأحسن تكون على واي فاي وفيه مساحة فاضية. أكمل؟',
        { title: 'تنزيل صوت القارئ كله', okLabel: 'أيوه، نزّل الكل' });
      if (!ok) return;
      runOfflineJob('audio', async job => {
        await ensureDownloadableReciter();
        fillReciters();
        const list = availableSurahs();
        let done = 0, failed = 0, sessionBytes = 0;
        for (const n of list) {
          if (job.cancelled) break;
          if (!offlineAudioMetaFor(n)) {
            try {
              const meta = await withRetry(() => downloadSurahAudio(n, { signal: job.controller.signal,
                onProgress: (got, total) => setOfflineProgress((done + (total ? got / total : 0)) / list.length * 100,
                  'بننزّل سورة ' + SURAHS[n - 1] + ' بصوت ' + quranReciter.name + '… ' + fmtBytes(got) + (total ? ' من ' + fmtBytes(total) : '') + ' • خلصنا ' + done + ' من ' + list.length) }));
              sessionBytes += meta.bytes || 0;
            } catch (e) {
              if (job.cancelled) break;
              if (e && /quota/i.test(e.name + ' ' + e.message)) throw e;
              failed++;
            }
          }
          done++;
          setOfflineProgress(done / list.length * 100, 'بننزّل صوت ' + quranReciter.name + '… ' + done + ' من ' + list.length + ' سورة • نزل في الجولة دي ' + fmtBytes(sessionBytes) + (failed ? ' • ' + failed + ' ما نزلتش' : ''));
          render();
        }
        if (!job.cancelled) toast(failed ? 'نزل أغلب الصوت، و' + failed + ' سورة ما نزلتش — دوس التنزيل تاني عشان تكملها' : 'صوت ' + quranReciter.name + ' كله بقى على جهازك، اسمع من غير نت 🎧');
      });
    };
    $('#q-dl-clear').onclick = async () => {
      const ok = await confirmModal('هنحذف نص المصحف والصوت المتنزّلين على الجهاز ده بس، وحسابك وبياناتك مش هيتأثروا. بعدها القراءة والسماع هيحتاجوا نت لحد ما تنزّل تاني. أكمل؟',
        { title: 'حذف التنزيلات', okLabel: 'أيوه، احذف' });
      if (!ok) return;
      for (const s of ['audioMeta', 'audioBlob', 'textMeta', 'textData']) await idbClear(s).catch(() => {});
      await refreshOfflineIndex();
      render(); paintOfflineStatus();
      toast('اتحذفت التنزيلات من الجهاز');
    };

    // ---------- v107: المصحف بنظام صفحات كاملة (٦٠٤ صفحة، زي مصحف المدينة) ----------
    const MUSHAF_PAGES = 604;
    const mushafPageMem = new Map();   // صفحة -> آياتها
    let mushafIdx = null, mushafIdxBuilt = false, mushafPage = 0, mushafBusy = false;
    const MUSHAF_API = p => 'https://api.alquran.cloud/v1/page/' + p + '/quran-uthmani';
    async function mushafIndex() {
      if (mushafIdxBuilt) return mushafIdx;
      mushafIdxBuilt = true; mushafIdx = new Map();
      try {
        const all = await idbAll('textData');
        for (const rec of all || []) {
          if (!rec || rec.p || !Array.isArray(rec.ayahs)) continue;
          for (const a of rec.ayahs) {
            if (!a || !a.page) continue;
            if (!mushafIdx.has(a.page)) mushafIdx.set(a.page, []);
            mushafIdx.get(a.page).push({ t: a.t, num: a.num, surah: rec.n, name: rec.name });
          }
        }
      } catch (e) {}
      return mushafIdx;
    }
    async function mushafAyahs(P) {
      if (mushafPageMem.has(P)) return mushafPageMem.get(P);
      const idx = await mushafIndex();
      const fromSurahs = idx.get(P);
      if (fromSurahs && fromSurahs.length) { mushafPageMem.set(P, fromSurahs); return fromSurahs; }
      try { const saved = await idbGet('textData', 'p' + P); if (saved && saved.ayahs && saved.ayahs.length) { mushafPageMem.set(P, saved.ayahs); return saved.ayahs; } } catch (e) {}
      const res = await fetch(MUSHAF_API(P), { cache: 'no-store' });
      if (!res.ok) throw new Error('http-' + res.status);
      const j = await res.json();
      const d = j && j.data;
      if (!d || !Array.isArray(d.ayahs) || !d.ayahs.length) throw new Error('bad-page');
      const ayahs = d.ayahs.map(a => ({ t: a.text, num: a.numberInSurah, surah: a.surah ? a.surah.number : 0, name: a.surah ? a.surah.name : '' }));
      idbPut('textData', 'p' + P, { p: P, ayahs }).catch(() => {});
      mushafPageMem.set(P, ayahs);
      return ayahs;
    }
    function closeMushaf() {
      const ov = document.getElementById('mushaf-overlay');
      if (ov) { ov.hidden = true; if (!document.getElementById('ms-frame')) ov.innerHTML = ''; }
      document.body.classList.remove('mushaf-open');
      mushafPage = 0;
    }
    function fitMushaf(box, text) {
      // v111: المسافة بين السطور ثابتة زي الصفحات الكتيفة، وحجم الخط هو اللي بيكبر في الصفحات الفاضية
      const availH = box.clientHeight - 2;
      const vw = Math.min(window.innerWidth || 412, 560);
      const base = Math.max(0.95, Math.min(1.32, 1.15 * (vw / 412)));
      const MAXS = base * 1.9, MINS = base * 0.8;
      text.style.lineHeight = '1.95';
      let lo = MINS, hi = MAXS, best = MINS;
      for (let i = 0; i < 16; i++) {
        const mid = (lo + hi) / 2;
        text.style.fontSize = mid + 'rem';
        if (text.scrollHeight <= availH) { best = mid; lo = mid; } else hi = mid;
      }
      let size = Math.max(0.7, Math.round(best * 100) / 100);
      text.style.fontSize = size + 'rem';
      let guard = 0;
      while (text.scrollHeight > availH && guard++ < 30 && size > 0.6) {
        size = Math.round((size - 0.02) * 100) / 100;
        text.style.fontSize = size + 'rem';
      }
      // لو الصفحة لسه مش مليانة بأقصى حجم مسموح، النص يتوسّط رأسيًا والفراغ يفضل تحت
      box.style.justifyContent = text.scrollHeight < availH - 10 ? 'center' : 'flex-start';
    }
    // v110: البسملة في سطر لوحدها لما السورة تبدأ في الصفحة (زي المصحف المطبوع)
    function splitBasmala(t) {
      const target = 'بسماللهالرحمنالرحيم';
      const clean = c => (/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/.test(c) ? '' : c);
      const fold = c => (c === 'ٱ' || c === 'أ' || c === 'إ' || c === 'آ' ? 'ا' : c);
      let norm = '';
      for (let i = 0; i < t.length && i < 70; i++) {
        const c = clean(t[i]);
        if (!c || /\s/.test(c)) continue;
        norm += fold(c);
        if (norm === target) return { basmala: t.slice(0, i + 1).trim(), rest: t.slice(i + 1).trim() };
        if (target.indexOf(norm) !== 0) return null;
      }
      return null;
    }
    // ---------- v113: الهايلايت بيمشي مع التلاوة، والصفحة تتقلب لوحدها ----------
    // الصوت في التطبيق سورة كاملة (mp3 واحد)، فمفيش أوقات جاهزة لكل آية: بنوزّع مدة الصوت
    // على الآيات بنسبة طول نص كل آية + وقفة صغيرة بعدها، وبنقرا الموضع الحالي من مشغّل الصوت.
    let mushafTiming = { n: 0, rows: null }, mushafTimingPending = 0;
    let mushafReciteKey = '', mushafReciteSurah = 0;
    const mushafBare = t => String(t || '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\s]/g, '');
    async function mushafTimingRows(n) {
      if (mushafTiming.n === n) return mushafTiming.rows;
      let ayahs = null;
      try { const r = await getSurahText(n); ayahs = (r && r.data && r.data.ayahs) || null; } catch (e) {}
      if (!ayahs || !ayahs.length) {
        // أوفلاين: لو نص السورة مش محفوظ، نجمع آياتها من صفحات المصحف المحفوظة
        try {
          const pages = await idbAll('textData'), out = [];
          (pages || []).forEach(rec => { if (rec && rec.p && Array.isArray(rec.ayahs)) rec.ayahs.forEach(a => { if (a && a.surah === n) out.push(a); }); });
          if (out.length) { out.sort((x, y) => x.num - y.num); ayahs = out; }
        } catch (e) {}
      }
      if (!ayahs || !ayahs.length) { mushafTiming = { n, rows: null }; return null; }
      const weights = ayahs.map(a => Math.max(8, mushafBare(a.t).length) + 16);
      const total = weights.reduce((x, y) => x + y, 0) || 1;
      let acc = 0;
      const rows = ayahs.map((a, i) => {
        const start = acc / total; acc += weights[i];
        return { key: n + ':' + a.num, start, end: acc / total, page: a.page || 0 };
      });
      mushafTiming = { n, rows };
      return rows;
    }
    function mushafMarkRecite(key) {
      if (key === mushafReciteKey) return;
      const ov = document.getElementById('mushaf-overlay');
      if (ov) ov.querySelectorAll('.mushaf-ayah.is-reciting').forEach(el => el.classList.remove('is-reciting'));
      mushafReciteKey = key || '';
      if (!key || !ov) return;
      const el = ov.querySelector('.mushaf-ayah[data-k="' + key + '"]');
      if (el) el.classList.add('is-reciting');
    }
    function mushafReciteTick(mode) {
      const ov = document.getElementById('mushaf-overlay');
      if (!ov || ov.hidden) return;
      if (mode === 'clear') { mushafMarkRecite(''); return; }
      const n = quranState.n, dur = quranAudio.duration;
      if (!n || !isFinite(dur) || dur <= 0) { mushafMarkRecite(''); return; }
      if (n !== mushafReciteSurah) { mushafReciteSurah = n; mushafMarkRecite(''); }
      if (mushafTiming.n !== n || !mushafTiming.rows) {
        if (mushafTimingPending !== n) {
          mushafTimingPending = n;
          mushafTimingRows(n).then(() => { mushafTimingPending = 0; if (quranState.n === n) mushafReciteTick(); }).catch(() => { mushafTimingPending = 0; });
        }
        return;
      }
      const rows = mushafTiming.rows;
      const at = Math.min(Math.max(quranAudio.currentTime || 0, 0), dur) / dur;
      let row = rows[rows.length - 1];
      for (let i = 0; i < rows.length; i++) { if (at < rows[i].end) { row = rows[i]; break; } }
      mushafMarkRecite(row.key);
      // لو إحنا فعلاً على صفحة من نفس السورة، والصوت عدّى آخر آية في الصفحة، نقلب لوحدنا
      const here = mushafPageMem.get(mushafPage) || [];
      const follows = here.some(a => a.surah === n);
      if (!MUSHAF_FLASH && follows && row.page && row.page !== mushafPage) openMushaf(row.page, row.page > mushafPage ? 'next' : 'prev');
    }
    mushafReciteHook = mushafReciteTick;

    // ---------- v117: المصحف من Quran Flash جوه إطار + تحميل الصفحات للأوفلاين ----------
    // MUSHAF_FLASH = true: المصحف بيفتح من موقع Quran Flash (محتاج نت) وجنبه زرار تحميل الصفحات.
    // MUSHAF_FLASH = false: يرجّع عارض المصحف القديم بتاعنا (الرسم العثماني + هايلايت التلاوة) — كوده كله تحت ما اتشالش.
    const MUSHAF_FLASH = true;
    const MUSHAF_FLASH_URL = 'https://app.quranflash.com/book/Medina1?ar';
    const MUSHAF_PAGES_TOTAL = 625;
    const MUSHAF_IMG_BASE = 'https://app.quranflash.com/book/Medina1/epub/EPUB/imgs/';
    const MUSHAF_CACHE = 'zar3a-offline-mushaf-v1';   // الاسم بيبدأ بـ zar3a-offline عشان الـservice worker ما يمسحهوش
    const MUSHAF_META = 'zar3a_mushaf_pages_dl';
    const mushafImgUrl = n => MUSHAF_IMG_BASE + String(n).padStart(4, '0') + '.gif';
    let mushafJob = null, mushafOffPage = 0, mushafOffPaint = 0;
    const mushafOffUrls = new Map();
    const mushafOfflineNow = () => navigator.onLine === false;
    async function mushafCacheOpen() { try { return await caches.open(MUSHAF_CACHE); } catch (e) { return null; } }
    function mushafMetaGet() { try { return JSON.parse(localStorage.getItem(MUSHAF_META) || 'null') || { pages: 0, bytes: 0 }; } catch (e) { return { pages: 0, bytes: 0 }; } }
    function mushafMetaSet(m) { try { localStorage.setItem(MUSHAF_META, JSON.stringify(m)); } catch (e) {} }
    async function mushafSavedSet() {
      const set = new Set();
      const c = await mushafCacheOpen(); if (!c) return set;
      try { (await c.keys()).forEach(r => { const m = /\/imgs\/(\d{4})\.gif$/.exec(r.url); if (m) set.add(+m[1]); }); } catch (e) {}
      return set;
    }
    async function mushafPageBlobUrl(n) {
      if (mushafOffUrls.has(n)) return mushafOffUrls.get(n);
      const c = await mushafCacheOpen(); if (!c) return null;
      let hit = null;
      try { hit = await c.match(mushafImgUrl(n)); } catch (e) {}
      if (!hit) return null;
      const blob = await hit.blob();
      if (!blob || !blob.size) return null;
      const u = URL.createObjectURL(blob);
      mushafOffUrls.set(n, u);
      if (mushafOffUrls.size > 7) {
        for (const [k, v] of mushafOffUrls) {
          if (k !== n && k !== mushafOffPage) { try { URL.revokeObjectURL(v); } catch (e) {} mushafOffUrls.delete(k); }
          if (mushafOffUrls.size <= 6) break;
        }
      }
      return u;
    }
    function mushafOverlayEl() {
      let ov = document.getElementById('mushaf-overlay');
      if (!ov) { ov = document.createElement('div'); ov.id = 'mushaf-overlay'; document.body.appendChild(ov); }
      return ov;
    }
    function mushafShow(ov) { ov.hidden = false; document.body.classList.add('mushaf-open'); }

    // ===== شاشة المصحف من الموقع (iframe) =====
    async function openMushafFlash(P, dir) {
      if (mushafOfflineNow()) {
        const saved = await mushafSavedSet();
        if (saved.size) return openMushafOffline(0);
        return mushafNoNet();
      }
      const ov = mushafOverlayEl();
      mushafShow(ov);
      if (!document.getElementById('ms-frame')) {
        ov.innerHTML = '<div class="mushaf-frame">'
          + '<div class="mushaf-band">'
          + '<button type="button" id="ms-dl" class="mushaf-dl-btn" aria-label="تحميل المصحف للأوفلاين">⬇ تحميل</button>'
          + '<b>المصحف</b>'
          + '<button type="button" id="ms-close" aria-label="إغلاق القراءة">✕</button></div>'
          + '<div class="mushaf-flash-body"><iframe id="ms-frame" src="' + MUSHAF_FLASH_URL + '" title="مصحف المدينة" allow="autoplay; fullscreen"></iframe></div>'
          + '<div class="mushaf-flash-foot">مصحف المدينة — طبعة مجمع الملك فهد لطباعة المصحف الشريف</div>'
          + '<div class="mushaf-dl-sheet" id="ms-sheet" hidden></div></div>';
        document.getElementById('ms-close').onclick = closeMushaf;
        document.getElementById('ms-dl').onclick = () => { mushafDlTap(); };
      }
      await paintMushafDlBtn();
    }
    async function paintMushafDlBtn() {
      const b = document.getElementById('ms-dl'); if (!b) return;
      if (mushafJob) { b.textContent = '⏸ التحميل شغال'; return; }
      const saved = await mushafSavedSet();
      b.textContent = saved.size >= MUSHAF_PAGES_TOTAL ? '✓ متنزّل' : (saved.size ? '⬇ كمّل التحميل' : '⬇ تحميل');
    }
    function mushafNoNet() {
      const ov = mushafOverlayEl();
      mushafShow(ov);
      ov.innerHTML = '<div class="mushaf-frame"><div class="mushaf-band">'
        + '<button type="button" id="ms-dl" class="mushaf-dl-btn" aria-label="تحميل المصحف للأوفلاين">⬇ تحميل</button>'
        + '<b>المصحف</b><button type="button" id="ms-close" aria-label="إغلاق القراءة">✕</button></div>'
        + '<div class="mushaf-body"><p class="mushaf-msg">المصحف من الموقع محتاج نت. حمّل الصفحات مرة واحدة وانت على النت (زرار «تحميل») وبعدها المصحف يفتح من غير نت خالص.</p></div>'
        + '<div class="mushaf-dl-sheet" id="ms-sheet" hidden></div></div>';
      document.getElementById('ms-close').onclick = closeMushaf;
      document.getElementById('ms-dl').onclick = () => { mushafDlTap(); };
      paintMushafDlBtn();
    }

    // ===== شيت التحميل (تقدم / إيقاف / مسح) =====
    function mushafSheetOpen() {
      let s = document.getElementById('ms-sheet');
      if (!s) return null;
      s.hidden = false;
      if (!document.getElementById('ms-sheet-x')) {
        s.innerHTML = '<div class="mushaf-sheet-in">'
          + '<div class="mushaf-sheet-head"><b>تحميل المصحف للأوفلاين</b>'
          + '<button type="button" class="mushaf-sheet-x" id="ms-sheet-x" aria-label="قفل">✕</button></div>'
          + '<div class="mushaf-dl-bar"><i id="ms-dl-fill" style="width:0%"></i></div>'
          + '<div class="mushaf-dl-status" id="ms-dl-status"></div>'
          + '<div class="mushaf-sheet-actions" id="ms-sheet-actions"></div></div>';
        document.getElementById('ms-sheet-x').onclick = () => { s.hidden = true; };
      }
      return s;
    }
    function mushafSheetHide() { const s = document.getElementById('ms-sheet'); if (s) { s.hidden = true; s.innerHTML = ''; } }
    async function mushafDlTap() {
      const saved = await mushafSavedSet();
      const meta = mushafMetaGet();
      if (mushafJob) return mushafSheetRefresh();
      if (saved.size >= MUSHAF_PAGES_TOTAL) {
        mushafSheetOpen();
        document.getElementById('ms-dl-fill').style.width = '100%';
        document.getElementById('ms-dl-status').innerHTML = 'المصحف كله متنزّل على جهازك (' + arabicIndic(saved.size) + ' من ' + arabicIndic(MUSHAF_PAGES_TOTAL) + ' صفحة • ' + fmtBytes(meta.bytes) + ').<br>من غير نت المصحف بيفتح من الصفحات اللي عندك.';
        document.getElementById('ms-sheet-actions').innerHTML = '<button type="button" class="btn small ghost" id="ms-dl-del">امسح التحميل</button>';
        document.getElementById('ms-dl-del').onclick = async () => {
          const ok = await confirmModal('هنمسح ' + arabicIndic(MUSHAF_PAGES_TOTAL) + ' صفحة مصحف متنزّلة (' + fmtBytes(mushafMetaGet().bytes) + ') من الجهاز. بعدها المصحف هيحتاج نت لحد ما تنزّل تاني. أكمل؟',
            { title: 'مسح تحميل المصحف', okLabel: 'أيوه، امسح' });
          if (!ok) return;
          try { await caches.delete(MUSHAF_CACHE); } catch (e) {}
          for (const u of mushafOffUrls.values()) { try { URL.revokeObjectURL(u); } catch (e) {} }
          mushafOffUrls.clear();
          mushafMetaSet({ pages: 0, bytes: 0, at: 0 });
          mushafSheetHide();
          toast('اتمسح تحميل المصحف من الجهاز');
          paintMushafDlBtn();
          if (!document.getElementById('ms-frame')) { await openMushafFlash(0); }
        };
        return;
      }
      mushafSheetOpen();
      const pct = saved.size / MUSHAF_PAGES_TOTAL * 100;
      document.getElementById('ms-dl-fill').style.width = pct.toFixed(1) + '%';
      document.getElementById('ms-dl-status').innerHTML = 'هننزّل ' + arabicIndic(MUSHAF_PAGES_TOTAL) + ' صفحة مصحف المدينة (حوالي ٦٥ ميجا) مرة واحدة، وبعدها المصحف يفتح من غير نت.'
        + (saved.size ? '<br>نزل خلاص ' + arabicIndic(saved.size) + ' صفحة (' + fmtBytes(meta.bytes) + ') — نقدر نكمّل من عندها.' : '')
        + '<br>الأحسن تكون على واي فاي.';
      document.getElementById('ms-sheet-actions').innerHTML = '<button type="button" class="btn small gold" id="ms-dl-go">' + (saved.size ? 'كمّل التحميل' : 'ابدأ التحميل') + '</button>';
      document.getElementById('ms-dl-go').onclick = () => { mushafDownloadStart(); };
    }
    function mushafSheetRefresh() {
      if (!mushafSheetOpen()) return;
      const job = mushafJob;
      document.getElementById('ms-sheet-actions').innerHTML = job
        ? '<button type="button" class="btn small ghost" id="ms-dl-stop">إيقاف التنزيل</button>'
        : '';
      const stop = document.getElementById('ms-dl-stop');
      if (stop) stop.onclick = () => { if (mushafJob) { mushafJob.cancelled = true; try { mushafJob.controller.abort(); } catch (e) {} } };
    }
    function mushafDlPaint(doneCount, bytes, failed, lastN) {
      const fill = document.getElementById('ms-dl-fill'), st = document.getElementById('ms-dl-status');
      const pct = Math.max(0, Math.min(100, doneCount / MUSHAF_PAGES_TOTAL * 100));
      if (fill) fill.style.width = pct.toFixed(1) + '%';
      if (st) st.innerHTML = 'بننزّل صفحة ' + arabicIndic(lastN || 0) + ' من ' + arabicIndic(MUSHAF_PAGES_TOTAL)
        + ' • خلصنا ' + arabicIndic(doneCount) + ' (' + pct.toFixed(0) + '%)'
        + ' • خد ' + fmtBytes(bytes) + (failed ? ' • ' + arabicIndic(failed) + ' ما نزلتش' : '');
    }
    async function mushafDownloadStart() {
      if (mushafJob) return;
      await requestPersistentStorage();
      const cache = await mushafCacheOpen();
      if (!cache) { toast('المتصفح مش مسامح نخزّن الصفحات على الجهاز'); return; }
      const have = await mushafSavedSet();
      const queue = [];
      for (let n = 1; n <= MUSHAF_PAGES_TOTAL; n++) if (!have.has(n)) queue.push(n);
      if (!queue.length) { toast('المصحف كله متنزّل خلاص ✓'); paintMushafDlBtn(); return; }
      const job = { cancelled: false, controller: new AbortController() };
      mushafJob = job;
      let doneCount = have.size, bytes = mushafMetaGet().bytes || 0, failed = 0, lastN = 0, lastPaint = 0;
      mushafSheetOpen(); mushafSheetRefresh(); mushafDlPaint(doneCount, bytes, failed, 0);
      paintMushafDlBtn();
      const tick = () => {
        const now = Date.now();
        if (now - lastPaint < 180) return;
        lastPaint = now;
        mushafDlPaint(doneCount, bytes, failed, lastN);
      };
      const worker = async () => {
        while (queue.length && !job.cancelled) {
          const n = queue.shift();
          if (n == null) return;
          lastN = n;
          try {
            const res = await fetch(mushafImgUrl(n), { signal: job.controller.signal, mode: 'cors' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const buf = await res.arrayBuffer();
            if (!buf.byteLength) throw new Error('صفحة فاضية');
            await cache.put(mushafImgUrl(n), new Response(buf, { headers: { 'Content-Type': 'image/gif', 'Content-Length': String(buf.byteLength) } }));
            bytes += buf.byteLength; doneCount++;
            mushafMetaSet({ pages: doneCount, bytes, at: Date.now() });
          } catch (e) {
            if (job.cancelled) return;
            failed++;
            if (e && /quota/i.test((e.name || '') + ' ' + (e.message || ''))) {
              job.quota = true; job.cancelled = true;
              try { job.controller.abort(); } catch (err) {}
              return;
            }
          }
          tick();
        }
      };
      const workers = [];
      for (let i = 0; i < 6; i++) workers.push(worker());
      try { await Promise.all(workers); } catch (e) {}
      mushafJob = null;
      mushafDlPaint(doneCount, bytes, failed, lastN);
      mushafSheetRefresh();
      paintMushafDlBtn();
      if (job.quota) toast('مساحة الجهاز مش مكفية لتحميل المصحف، فضّي مساحة أو امسح تنزيلات تانية وجرّب تاني — واللي نزل محفوظ');
      else if (job.cancelled) toast('وقفنا التحميل — نزل ' + arabicIndic(doneCount) + ' من ' + arabicIndic(MUSHAF_PAGES_TOTAL) + ' صفحة، واللي نزل محفوظ وتقدر تكمّل بعدين');
      else if (failed) toast('نزل ' + arabicIndic(doneCount - failed) + ' صفحة، و' + arabicIndic(failed) + ' ما نزلتش — دوس «كمّل التحميل» تاني');
      else {
        toast('المصحف كله بقى على جهازك (' + fmtBytes(bytes) + ') — يفتح من غير نت 📖');
        const st = document.getElementById('ms-dl-status');
        if (st) st.innerHTML = 'خلصنا. المصحف كله متنزّل (' + arabicIndic(doneCount) + ' صفحة • ' + fmtBytes(bytes) + ') — من غير نت بيفتح من الصفحات دي.';
        mushafSheetRefresh();
        await mushafDlTap();
      }
    }

    // ===== عارض الصفحات المحفوظة (من غير نت) =====
    async function openMushafOffline(P) {
      const saved = await mushafSavedSet();
      if (!saved.size) return mushafNoNet();
      const all = [...saved].sort((a, b) => a - b);
      let p = P | 0;
      if (!p) { try { p = +(localStorage.getItem('zar3a_mushaf_off_page') || 0) || 0; } catch (e) { p = 0; } }
      if (!p || !saved.has(p)) {
        let q = p || 1;
        while (q > all[0] && !saved.has(q)) q--;
        p = saved.has(q) ? q : all[0];
      }
      mushafOffPage = p;
      const ov = mushafOverlayEl();
      mushafShow(ov);
      ov.innerHTML = '<div class="mushaf-frame">'
        + '<div class="mushaf-band">'
        + '<button type="button" id="ms-dl" class="mushaf-dl-btn" aria-label="تحميل المصحف للأوفلاين">⬇ تحميل</button>'
        + '<b>المصحف — من غير نت</b>'
        + '<button type="button" id="ms-close" aria-label="إغلاق القراءة">✕</button></div>'
        + '<div class="mushaf-off-body">'
        + '<button type="button" class="mushaf-off-nav" id="ms-off-next" aria-label="الصفحة اللي بعدها">‹</button>'
        + '<img id="ms-off-img" alt="صفحة من مصحف المدينة">'
        + '<button type="button" class="mushaf-off-nav" id="ms-off-prev" aria-label="الصفحة اللي قبلها">›</button>'
        + '</div>'
        + '<div class="mushaf-foot"><span class="mushaf-num" id="ms-off-num"></span></div>'
        + '<div class="mushaf-dl-sheet" id="ms-sheet" hidden></div></div>';
      document.getElementById('ms-close').onclick = closeMushaf;
      document.getElementById('ms-dl').onclick = () => { mushafDlTap(); };
      document.getElementById('ms-off-next').onclick = () => mushafOffTurn(1);
      document.getElementById('ms-off-prev').onclick = () => mushafOffTurn(-1);
      const body = ov.querySelector('.mushaf-off-body');
      if (body) mushafBindOffGestures(body);
      await paintMushafOff(0);
      paintMushafDlBtn();
    }
    async function paintMushafOff(dir) {
      const img = document.getElementById('ms-off-img');
      if (!img) return;
      const saved = await mushafSavedSet();
      if (!saved.has(mushafOffPage)) {
        const all = [...saved].sort((a, b) => a - b);
        if (!all.length) return mushafNoNet();
        mushafOffPage = all[0];
      }
      const token = ++mushafOffPaint;
      const url = await mushafPageBlobUrl(mushafOffPage);
      if (token !== mushafOffPaint || !img.isConnected) return;
      if (!url) { toast('الصفحة دي مش محفوظة على الجهاز، نزّل التحميل تكمّل'); return; }
      img.src = url;
      const num = document.getElementById('ms-off-num');
      if (num) num.textContent = arabicIndic(mushafOffPage) + ' من ' + arabicIndic(MUSHAF_PAGES_TOTAL);
      const prev = document.getElementById('ms-off-prev'), next = document.getElementById('ms-off-next');
      if (prev) prev.disabled = !saved.has(mushafOffPage - 1);
      if (next) next.disabled = !saved.has(mushafOffPage + 1);
      try { localStorage.setItem('zar3a_mushaf_off_page', String(mushafOffPage)); } catch (e) {}
      if (dir) { const f = img.parentElement; if (f) { f.classList.remove('mushaf-anim-next', 'mushaf-anim-prev'); void f.offsetWidth; f.classList.add(dir > 0 ? 'mushaf-anim-next' : 'mushaf-anim-prev'); } }
      const ahead = mushafOffPage + (dir < 0 ? -1 : 1);
      mushafPageBlobUrl(ahead).catch(() => {});
    }
    function mushafOffTurn(dir) {
      const next = mushafOffPage + dir;
      if (next < 1 || next > MUSHAF_PAGES_TOTAL) return;
      mushafOffPage = next;
      paintMushafOff(dir);
    }
    function mushafBindOffGestures(el) {
      let sx = 0, sy = 0;
      el.addEventListener('touchstart', e => { const t = e.touches[0]; if (t) { sx = t.clientX; sy = t.clientY; } }, { passive: true });
      el.addEventListener('touchend', e => {
        const t = e.changedTouches[0]; if (!t) return;
        const dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) mushafOffTurn(dx > 0 ? 1 : -1);
      }, { passive: true });
    }

    async function openMushaf(P, dir) {
      if (MUSHAF_FLASH) return openMushafFlash(P, dir);
      return openMushafLocal(P, dir);
    }
    async function openMushafLocal(P, dir) {
      P = Math.max(1, Math.min(MUSHAF_PAGES, P | 0));
      if (mushafBusy) return;
      mushafBusy = true;
      let ov = document.getElementById('mushaf-overlay');
      if (!ov) { ov = document.createElement('div'); ov.id = 'mushaf-overlay'; document.body.appendChild(ov); mushafBindGestures(ov); }
      ov.hidden = false;
      document.body.classList.add('mushaf-open');
      mushafPage = P;
      try { localStorage.setItem('zar3a_mushaf_page', String(P)); } catch (e) {}
      const num = '<span class="mushaf-num">' + arabicIndic(P) + '</span>';
      const paint = (bodyHtml, title, anim) => {
        ov.innerHTML = '<div class="mushaf-frame ' + (anim || '') + '">'
          + '<div class="mushaf-band"><button type="button" id="ms-play" aria-label="اسمع السورة">🎧</button>'
          + '<b>' + title + '</b><button type="button" id="ms-close" aria-label="إغلاق القراءة">✕</button></div>'
          + '<div class="mushaf-body">' + bodyHtml + '</div>'
          + '<div class="mushaf-foot">' + num + '</div></div>';
        const c = document.getElementById('ms-close'); if (c) c.onclick = closeMushaf;
        const pl = document.getElementById('ms-play');
        if (pl) pl.onclick = () => {
          const a = (mushafPageMem.get(mushafPage) || [])[0];
          if (a && a.surah) playQuranSurah(a.surah, SURAHS[a.surah - 1]);
        };
      };
      paint('<p class="mushaf-msg">بنجهّز صفحة ' + arabicIndic(P) + '…</p>', '', dir === 'prev' ? 'mushaf-anim-prev' : 'mushaf-anim-next');
      let ayahs;
      try { ayahs = await mushafAyahs(P); }
      catch (e) {
        paint('<p class="mushaf-msg">الصفحة دي لسه مش متنزّلة على جهازك، فمحتاجة نت أول مرة عشان تتحفظ وبعدها تقراها من غير نت.</p>', '', '');
        mushafBusy = false; return;
      }
      const names = [...new Set(ayahs.map(a => a.name).filter(Boolean))];
      let basmalaLine = '';
      const parts = ayahs.map(a => {
        let t = a.t;
        // أول آية في سورة (غير الفاتحة والتوبة): البسملة تطلع سطر لوحدها
        if (a.num === 1 && a.surah && a.surah !== 1 && a.surah !== 9) {
          const sp = splitBasmala(t);
          if (sp && sp.rest) { basmalaLine = '<div class="mushaf-basmala">' + esc(sp.basmala) + '</div>'; t = sp.rest; }
          else basmalaLine = '<div class="mushaf-basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>';
        }
        return '<span class="mushaf-ayah" data-k="' + (a.surah || 0) + ':' + a.num + '">' + esc(t) + ' <span class="quran-ayah-num">﴿' + arabicIndic(a.num) + '﴾</span></span>';
      });
      const html = basmalaLine + '<div class="mushaf-text">' + parts.join(' ') + '</div>';
      paint(html, names.length ? esc(names.join(' • ')) : '', dir === 'prev' ? 'mushaf-anim-prev' : 'mushaf-anim-next');
      const box = ov.querySelector('.mushaf-body'), text = ov.querySelector('.mushaf-text');
      if (box && text) fitMushaf(box, text);
      // الصفحة اتغيرت، فالهايلايت لازم يترسم من جديد على الآية اللي بتتقرأ دلوقتي
      mushafReciteKey = '';
      try { mushafReciteTick(); } catch (e) {}
      const first = ayahs[0];
      if (first && first.surah) { try { localStorage.setItem('zar3a_quran_last_read', JSON.stringify({ n: first.surah, page: P, at: Date.now() })); } catch (e) {} }
      mushafBusy = false;
    }
    function mushafTap(x) {
      const w = window.innerWidth || 1;
      if (x < w * 0.3) mushafTurn(1);        // الشمال: الصفحة اللي بعدها (اتجاه الورق RTL)
      else if (x > w * 0.7) mushafTurn(-1);  // اليمين: الصفحة اللي قبلها
      else closeMushaf();                    // دوسة في النص: نقفل القراءة والهيدر وشريط التنقل يرجعوا
    }
    function mushafTurn(dir) {
      const next = mushafPage + dir;
      if (next < 1 || next > MUSHAF_PAGES) return;
      openMushaf(next, dir > 0 ? 'next' : 'prev');
    }
    function mushafBindGestures(ov) {
      let sx = 0, sy = 0, touched = 0;
      ov.addEventListener('touchstart', e => { const t = e.touches[0]; if (t) { sx = t.clientX; sy = t.clientY; } }, { passive: true });
      ov.addEventListener('touchend', e => {
        touched = Date.now();
        const t = e.changedTouches[0]; if (!t) return;
        const dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { mushafTurn(dx > 0 ? 1 : -1); return; }
        if (Math.abs(dx) < 14 && Math.abs(dy) < 14) mushafTap(t.clientX);
      }, { passive: true });
      ov.addEventListener('click', e => {
        if (Date.now() - touched < 700) return;
        if (e.target && e.target.closest && e.target.closest('button')) return;
        mushafTap(e.clientX);
      });
    }
    async function openReader(n) {
      // v107: «اقرأ» بيفتح صفحة المصحف اللي السورة بتبدأ فيها
      let result;
      try { result = await getSurahText(n); }
      catch (e) {
        const box = $('#q-reader');
        box.innerHTML = '<div class="quran-reader"><p>سورة ' + esc(SURAHS[n - 1]) + ' لسه مش متنزّلة على جهازك، فمحتاجة نت أول مرة عشان تتحفظ وبعدها تقراها من غير نت.</p>'
          + '<button type="button" class="btn small" id="q-reader-retry">حاول تاني</button></div>';
        const retry = $('#q-reader-retry'); if (retry) retry.onclick = () => openReader(n);
        return;
      }
      const first = (result.data.ayahs || [])[0];
      render(); paintOfflineStatus();
      openMushaf(first && first.page ? first.page : 1);
    }

    const render = () => {
      const q = $('#q-q').value.trim();
      let lastRead = null;
      try { lastRead = JSON.parse(localStorage.getItem('zar3a_quran_last_read') || 'null'); } catch (e) {}
      const resume = lastRead && lastRead.n && !q
        ? `<div class="quran-resume"><span>آخر قراءة: سورة ${esc(SURAHS[lastRead.n - 1])}${lastRead.page ? ' • صفحة ' + arabicIndic(lastRead.page) : ''}</span><button type="button" class="quran-play" data-quran-page="${lastRead.page || 0}" data-quran-read="${lastRead.n}">كمّل قراءة</button></div>` : '';
      $('#q-list').innerHTML = resume + SURAHS.map((s, i) => ({ s, n: i + 1 })).filter(x => x.s.includes(q))
        .map(x => {
          const hasText = offlineIndex.text.has(x.n);
          const hasAudio = !!offlineAudioMetaFor(x.n);
          return `<div class="quran-row"><span class="surah-name">${mushafIcon('row-mushaf')}${x.n}. سورة ${x.s}${hasText ? ' <small class="quran-saved">نصها محفوظ ✓</small>' : ''}</span>
          <span class="quran-actions">
            <button type="button" class="quran-play" data-quran-read="${x.n}">اقرأ</button>
            <button type="button" class="quran-play" data-quran-play="${x.n}" data-quran-name="${esc(x.s)}">اسمع 🎧</button>
            ${hasAudio
              ? `<button type="button" class="quran-play saved" data-quran-undl="${x.n}" title="محفوظة على جهازك، دوس لحذفها">✓ أوفلاين</button>`
              : `<button type="button" class="quran-play" data-quran-dl="${x.n}">نزّل ⬇</button>`}
          </span></div>`;
        }).join('');
      $('#q-list').querySelectorAll('[data-quran-play]').forEach(b => b.onclick = () => playQuranSurah(+b.dataset.quranPlay, b.dataset.quranName));
      // v107: «كمّل قراءة» بيفتح آخر صفحة مصحف وقف عندها، والباقي بيفتح صفحة بداية السورة
      $('#q-list').querySelectorAll('[data-quran-read]').forEach(b => b.onclick = () => {
        const pg = +(b.dataset.quranPage || 0);
        if (pg >= 1 && pg <= MUSHAF_PAGES) openMushaf(pg);
        else openReader(+b.dataset.quranRead);
      });
      $('#q-list').querySelectorAll('[data-quran-dl]').forEach(b => b.onclick = () => {
        const n = +b.dataset.quranDl;
        b.disabled = true; b.textContent = 'بينزّل…';
        runOfflineJob('audio-one', async job => {
          await ensureDownloadableReciter(); fillReciters();
          const meta = await withRetry(() => downloadSurahAudio(n, { signal: job.controller.signal,
            onProgress: (got, total) => setOfflineProgress(total ? got / total * 100 : 0,
              'بننزّل سورة ' + SURAHS[n - 1] + '… ' + fmtBytes(got) + (total ? ' من ' + fmtBytes(total) : '')) }));
          toast('سورة ' + SURAHS[n - 1] + ' بقت على جهازك (' + fmtBytes(meta.bytes) + ')، اسمعها من غير نت 🎧');
        });
      });
      $('#q-list').querySelectorAll('[data-quran-undl]').forEach(b => b.onclick = async () => {
        const n = +b.dataset.quranUndl;
        const ok = await confirmModal('نحذف صوت سورة ' + SURAHS[n - 1] + ' المتنزّل على الجهاز؟', { title: 'حذف سورة متنزّلة', okLabel: 'أيوه، احذف' });
        if (!ok) return;
        await deleteSurahAudio(n);
        render(); paintOfflineStatus();
      });
      renderQuranMini();
    };
    $('#q-q').oninput = render;
    refreshOfflineIndex().then(() => { render(); paintOfflineStatus(); });
    render();
  }
  // v155: ركن الأحاديث — ٥٠ حديثًا صحيحًا من صحيح البخاري وصحيح مسلم
  function hadiths() {
    const FAV = 'zar3a_hadith_favs';
    let favs = [];
    try { favs = JSON.parse(localStorage.getItem(FAV) || '[]'); } catch (e) { favs = []; }
    if (!Array.isArray(favs)) favs = [];
    let q = '', tag = 'الكل';
    const TAGS = ['الكل'].concat([...new Set(HADITHS.map(h => h.k))]);
    const normH = t => String(t || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
    const shareHadith = async i => {
      const h = HADITHS[i]; if (!h) return;
      const txt = h.t + '\n(' + h.s + ')';
      try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(txt); toast('الحديث اتنسخ — الصقه في أي مكان 📋'); }
      catch (e) { toast('مش قادر أنسخ هنا، دوس مطول على نص الحديث وانسخه'); }
    };
    body.innerHTML = `<h2 class="deeni-head">${hadithIcon('head-hadith')} ركن الأحاديث</h2>
      <p class="muted">٥٠ حديثًا صحيحًا من صحيح البخاري وصحيح مسلم، وكل حديث مكتوب معاه رقمه في الكتاب اللي رواه. دوس على أي حديث تبعته أو تنسخه، وعلّم بنجمة اللي تحب ترجع له.</p>
      <div class="hadith-tools">
        <input id="hd-q" placeholder="دوّر بكلمة… مثلًا: الصدقة" autocomplete="off">
        <div class="hadith-chips">${TAGS.map(t => `<button type="button" class="hadith-chip ${t === tag ? 'on' : ''}" data-hd-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>
      <div class="hadith-count" id="hd-count"></div>
      <div class="hadith-list" id="hd-list"></div>`;
    const paintList = () => {
      const nq = normH(q.trim());
      const list = HADITHS.map((h, i) => ({ h, i })).filter(({ h }) =>
        (tag === 'الكل' || h.k === tag) && (!nq || normH(h.t).includes(nq) || normH(h.s).includes(nq) || normH(h.k).includes(nq)));
      const cnt = $('#hd-count');
      if (cnt) cnt.textContent = arabicIndic(list.length) + ' حديث' + (tag === 'الكل' && !nq ? '' : ' في ' + tag);
      const box = $('#hd-list'); if (!box) return;
      box.innerHTML = list.length ? list.map(({ h, i }) => `<article class="hadith-card">
          <div class="hadith-top"><span class="hadith-tag">${esc(h.k)}</span>
            <span class="hadith-acts">
              <button type="button" class="mini-icon-btn ${favs.includes(i) ? 'starred' : ''}" data-hd-fav="${i}" title="${favs.includes(i) ? 'شيل من المحفوظات' : 'احفظ الحديث'}" aria-label="احفظ الحديث">${icon('star')}</button>
              <button type="button" class="mini-icon-btn" data-hd-share="${i}" title="ابعت الحديث" aria-label="ابعت الحديث">${icon('forward')}</button>
              <button type="button" class="mini-icon-btn" data-hd-copy="${i}" title="انسخ الحديث" aria-label="انسخ الحديث">${icon('copy')}</button>
            </span></div>
          <p class="hadith-text">${esc(h.t)}</p>
          <div class="hadith-src">${esc(h.s)}</div>
        </article>`).join('') : '<div class="card muted">مفيش حديث بالبحث ده — جرّب كلمة تانية أو اختار «الكل».</div>';
      box.querySelectorAll('[data-hd-fav]').forEach(b => b.onclick = () => {
        const i = +b.dataset.hdFav, at = favs.indexOf(i);
        if (at >= 0) { favs.splice(at, 1); toast('اتشال من المحفوظات'); } else { favs.push(i); toast('اتحفظ في المحفوظات ⭐'); }
        try { localStorage.setItem(FAV, JSON.stringify(favs)); } catch (e) {}
        paintList();
      });
      box.querySelectorAll('[data-hd-copy]').forEach(b => b.onclick = () => shareHadith(+b.dataset.hdCopy));
      box.querySelectorAll('[data-hd-share]').forEach(b => b.onclick = () => shareHadith(+b.dataset.hdShare));
    };
    const qi = $('#hd-q');
    if (qi) qi.oninput = () => { q = qi.value; paintList(); };
    body.querySelectorAll('[data-hd-tag]').forEach(b => b.onclick = () => {
      tag = b.dataset.hdTag;
      body.querySelectorAll('[data-hd-tag]').forEach(x => x.classList.toggle('on', x.dataset.hdTag === tag));
      paintList();
    });
    paintList();
  }
  function salawat() {
    body.innerHTML = '<div id="salawat-box"></div>';
    salawatUI($('#salawat-box'));
  }
  let currentDeeni = new Date().getHours() < 15 ? 'azkar-morning' : 'azkar-evening';
  const openDeeni = (d, fromBack) => {
    const prev = currentDeeni;
    if (!fromBack && prev !== d) registerBackLayer('deeni-tab', () => openDeeni(prev, true));
    currentDeeni = d;
    body.parentElement.querySelectorAll('[data-d]').forEach(x=>x.classList.toggle('on',x.dataset.d===d));
    if (d === 'azkar-morning') azkar('morning');
    else if (d === 'azkar-evening') azkar('evening');
    else if (d === 'salawat') salawat();
    else if (d === 'hadith') hadiths();
    else if (d === 'prayer') prayer();
    else quran();
  };
  body.parentElement.querySelectorAll('[data-d]').forEach(b => b.onclick = () => openDeeni(b.dataset.d));
  openDeeni(currentDeeni, true);
};

// ---------- ورقة A4 للطباعة / PDF ----------
function openA4(title, inner) {
  let ov = document.getElementById('a4-overlay');
  if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'a4-overlay';
  ov.innerHTML = `<div class="a4-bar noprint">
      <button class="btn small gold" id="a4-print">🖨️ طباعة / حفظ PDF</button>
      <button class="btn small ghost" id="a4-close">إغلاق</button></div>
    <div class="a4-sheet"><div class="a4-head"><div class="a4-logo">🌱 زرعة</div><h1>${title}</h1></div>${inner}</div>`;
  document.body.appendChild(ov);
  document.body.classList.add('a4-open');
  ov.querySelector('#a4-close').onclick = () => { ov.remove(); document.body.classList.remove('a4-open'); };
  ov.querySelector('#a4-print').onclick = () => { if (window.Zar3aNative && Zar3aNative.printPage) Zar3aNative.printPage(); else window.print(); };
  ov.scrollTop = 0;
}

// الميراث الشرعي — كل الورثة
SECTIONS.inherit = function () {
  const num = (id, label) => `<div><label>${label}</label><input id="i-${id}" type="number" value="0" min="0"></div>`;
  const tog = (id, label) => `<div><label>${label}</label><select id="i-${id}"><option value="0">متوفى/غير موجود</option><option value="1">حي/موجود</option></select></div>`;
  section(`<div class="card"><h2>⚖️ الميراث الشرعي</h2>
    <p class="muted">اكتب كل الورثة الموجودين فعلًا (سيب الباقي صفر)، واحنا نحسب القسمة ونبين ليه كل واحد خد نصيبه، ومين اتحجب وليه. قبل القسمة تُسدد الديون وتُنفذ الوصية في حدود الثلث.</p>
    <div class="flex"><div><label>قيمة التركة أو مساحة الأرض</label><input id="i-amount" type="number" value="24"></div>
    <div><label>الوحدة</label><select id="i-unit"><option>قيراط</option><option>فدان</option><option>جنيه</option><option>متر</option></select></div></div>
    <div class="flex"><div><label>الزوج/الزوجة</label><select id="i-spouse"><option value="">لا يوجد</option><option value="wife">زوجة/زوجات</option><option value="husband">زوج</option></select></div>
    ${num('wives','عدد الزوجات (لو زوجات)')}</div>
    <h3 style="color:var(--green);margin-top:14px">الأولاد وأولاد الابن</h3>
    <div class="flex">${num('sons','عدد الأبناء الذكور')}${num('daughters','عدد البنات')}</div>
    <div class="flex">${num('sonSons','عدد أبناء الابن')}${num('sonDaughters','عدد بنات الابن')}</div>
    <h3 style="color:var(--green);margin-top:14px">الأب والأم والجد والجدة</h3>
    <div class="flex">${tog('father','الأب')}${tog('mother','الأم')}</div>
    <div class="flex">${tog('grandfather','الجد (أبو الأب)')}${tog('gmP','الجدة أم الأب')}</div>
    <div class="flex">${tog('gmM','الجدة أم الأم')}<div></div></div>
    <h3 style="color:var(--green);margin-top:14px">الإخوة والأخوات</h3>
    <div class="flex">${num('fullBro','إخوة أشقاء ذكور')}${num('fullSis','أخوات شقيقات')}</div>
    <div class="flex">${num('patBro','إخوة لأب ذكور')}${num('patSis','أخوات لأب')}</div>
    <div class="flex">${num('matBro','إخوة لأم ذكور')}${num('matSis','أخوات لأم')}</div>
    <h3 style="color:var(--green);margin-top:14px">أبناء الإخوة والأعمام وأبناؤهم</h3>
    <div class="flex">${num('fullNephew','ابن أخ شقيق')}${num('patNephew','ابن أخ لأب')}</div>
    <div class="flex">${num('fullUncle','عم شقيق')}${num('patUncle','عم لأب')}</div>
    <div class="flex">${num('fullCousin','ابن عم شقيق')}${num('patCousin','ابن عم لأب')}</div>
    <h3 style="color:var(--green);margin-top:14px">ذوو الأرحام (للعلم — نصيبهم له تفصيل)</h3>
    <div class="flex">${num('dauSon','ابن بنت')}${num('dauDau','بنت بنت')}</div>
    <div class="flex">${num('sisSon','ابن أخت')}${num('sisDau','بنت أخت')}</div>
    <div class="flex">${num('broDau','بنت أخ')}${num('auntP','عمة')}</div>
    <div class="flex">${num('uncleM','خال')}${num('auntM','خالة')}</div>
    <div style="height:12px"></div><button class="btn" id="i-go">احسب القسمة</button>
    <div id="i-out"></div>
    <p class="muted" style="margin-top:10px">قال تعالى: ﴿يُوصِيكُمُ اللَّهُ فِي أَوْلَادِكُمْ ۖ لِلذَّكَرِ مِثْلُ حَظِّ الْأُنثَيَيْنِ﴾ [النساء: ١١]، و﴿وَلِأَبَوَيْهِ لِكُلِّ وَاحِدٍ مِّنْهُمَا السُّدُسُ مِمَّا تَرَكَ إِن كَانَ لَهُ وَلَدٌ﴾ [النساء: ١١]. النتيجة إرشادية وتُراجع شرعيًا وقانونيًا قبل التوثيق، خصوصًا الجد مع الإخوة وذوي الأرحام.</p></div>
    <div class="card" id="i-contract-card" style="display:none"><h2>📜 عقد قسمة التركة</h2>
    <p class="muted">تحب أعملك عقد قسمة؟ اكتب البيانات وهنطلعهولك ورقة A4 جاهزة للطباعة والتوقيع.</p>
    <label>اسم المتوفى</label><input id="c-deceased" placeholder="المرحوم/المرحومة …">
    <label>المنطقة اللي فيها الأرض/التركة</label><input id="c-region" placeholder="مثال: أبو حمص، البحيرة">
    <div class="flex"><div><label>الحد البحري</label><input id="c-n"></div><div><label>الحد القبلي</label><input id="c-s"></div></div>
    <div class="flex"><div><label>الحد الشرقي</label><input id="c-e"></div><div><label>الحد الغربي</label><input id="c-w"></div></div>
    <label>أسماء الورثة والرقم القومي (كل وريث في سطر: الاسم — الرقم القومي)</label>
    <textarea id="c-heirs" rows="4" placeholder="فلان الفلاني — ٢٩٠٠٠٠٠٠٠٠٠٠٠٠"></textarea>
    <div style="height:12px"></div><button class="btn gold" id="c-go">اعمل عقد القسمة A4</button></div>`);
  let last = null;
  $('#i-go').onclick = () => {
    const g = id => Math.max(0, parseInt(($('#i-' + id) || {}).value, 10) || 0);
    const amount = +$('#i-amount').value || 0, unit = $('#i-unit').value;
    const H = { spouse: $('#i-spouse').value, wives: Math.max(1, g('wives')),
      sons: g('sons'), daughters: g('daughters'), sonSons: g('sonSons'), sonDaughters: g('sonDaughters'),
      father: g('father') > 0, mother: g('mother') > 0, grandfather: g('grandfather') > 0,
      gmP: g('gmP') > 0, gmM: g('gmM') > 0,
      fullBro: g('fullBro'), fullSis: g('fullSis'), patBro: g('patBro'), patSis: g('patSis'),
      matBro: g('matBro'), matSis: g('matSis'),
      fullNephew: g('fullNephew'), patNephew: g('patNephew'),
      fullUncle: g('fullUncle'), patUncle: g('patUncle'),
      fullCousin: g('fullCousin'), patCousin: g('patCousin'),
      arham: g('dauSon') + g('dauDau') + g('sisSon') + g('sisDau') + g('broDau') + g('auntP') + g('uncleM') + g('auntM') };
    last = calcFaraid(H);
    const rows = last.shares.map(s => `<tr><td>${s.who}</td><td>${fracLabel(s.frac)}</td><td>${(s.frac * 100).toFixed(2)}%</td><td>${(s.frac * amount).toFixed(3)} ${unit}</td><td class="muted">${s.why}</td></tr>`).join('');
    const blocked = last.blocked.length
      ? `<h3 style="color:var(--green);margin-top:12px">المحجوبون (مش هياخدوا) وليه</h3>` +
        last.blocked.map(b => `<div>• <b>${b.who}</b>: ${b.why}</div>`).join('') : '';
    const notes = last.notes.map(n => `<p class="muted" style="margin-top:6px">⚠️ ${n}</p>`).join('');
    $('#i-out').innerHTML = `<table><tr><th>الوارث</th><th>النصيب</th><th>النسبة</th><th>المقدار</th><th>ليه طلع كده؟</th></tr>${rows}</table>${blocked}${notes}`;
    $('#i-contract-card').style.display = 'block';
    $('#i-contract-card').scrollIntoView({ behavior: 'smooth' });
  };
  $('#c-go').onclick = () => {
    if (!last) return toast('احسب القسمة الأول يا ' + userTitle());
    const amount = +$('#i-amount').value || 0, unit = $('#i-unit').value;
    const heirs = $('#c-heirs').value.split('\n').map(x => x.trim()).filter(Boolean);
    const today = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    const shareRows = last.shares.map(s => `<tr><td>${esc(s.who)}</td><td>${fracLabel(s.frac)}</td><td>${(s.frac * amount).toFixed(3)} ${unit}</td><td>${esc(s.why)}</td></tr>`).join('');
    openA4('عقد قسمة تركة', `
      <p style="font-size:1.1rem;line-height:2">إنه في يوم ${today}، اتفق الورثة الشرعيون للمرحوم/المرحومة <b>${esc($('#c-deceased').value || '………………')}</b>
      على قسمة التركة الكائنة بـ<b>${esc($('#c-region').value || '………………')}</b>، ومساحتها/قيمتها <b>${amount} ${unit}</b>،
      والمحدودة بحدود أربعة: الحد البحري <b>${esc($('#c-n').value || '……')}</b>، والحد القبلي <b>${esc($('#c-s').value || '……')}</b>،
      والحد الشرقي <b>${esc($('#c-e').value || '……')}</b>، والحد الغربي <b>${esc($('#c-w').value || '……')}</b>،
      قسمةً شرعيةً رضائيةً على النحو الآتي:</p>
      <table class="a4-table"><tr><th>الوارث</th><th>النصيب الشرعي</th><th>المقدار</th><th>سبب النصيب</th></tr>${shareRows}</table>
      <h3 style="margin-top:18px">أسماء الورثة وأرقامهم القومية وتوقيعاتهم</h3>
      <table class="a4-table"><tr><th>م</th><th>الاسم — الرقم القومي</th><th>التوقيع</th></tr>
      ${(heirs.length ? heirs : ['………………………………']).map((h, i) => `<tr><td>${i + 1}</td><td>${esc(h)}</td><td style="min-width:130px"></td></tr>`).join('')}</table>
      <p style="margin-top:16px;line-height:2">وقد أقرّ جميع الأطراف بأن هذه القسمة تمت بالتراضي وفق أنصبة الميراث الشرعية،
      وأن كل طرف استلم نصيبه المحدد أعلاه. ويُوصى بمراجعة العقد شرعيًا وقانونيًا وتوثيقه رسميًا قبل التنفيذ.</p>
      <div class="a4-foot"><span>الشاهد الأول: ....................</span><span>الشاهد الثاني: ....................</span></div>`);
  };
};
function fracLabel(f) {
  const known = [[1/2,'النصف'],[1/4,'الربع'],[1/8,'الثمن'],[1/3,'الثلث'],[2/3,'الثلثان'],[1/6,'السدس']];
  for (const [v, n] of known) if (Math.abs(f - v) < 1e-9) return n;
  for (let d = 2; d <= 72; d++) { const n = Math.round(f * d); if (n > 0 && Math.abs(f - n / d) < 1e-9) return n + '/' + d; }
  return 'نصيب محسوب';
}
// محرك الفرائض: فرض + عصبة + حجب + عول + رد
function calcFaraid(H) {
  const shares = [], blocked = [], notes = [];
  const add = (who, frac, why) => { if (frac > 1e-12) shares.push({ who, frac, why }); };
  const block = (who, why) => blocked.push({ who, why });
  const maleDesc = H.sons > 0 || H.sonSons > 0;
  const desc = maleDesc || H.daughters > 0 || H.sonDaughters > 0;
  const sibCount = H.fullBro + H.fullSis + H.patBro + H.patSis + H.matBro + H.matSis;
  // الزوج/الزوجة
  let spouseFrac = 0;
  if (H.spouse === 'wife') { spouseFrac = desc ? 1/8 : 1/4;
    add(H.wives > 1 ? 'الزوجات مجتمعات (تُقسم بينهن بالتساوي)' : 'الزوجة', spouseFrac,
      (desc ? 'الثمن لوجود فرع وارث (أولاد/أولاد ابن)' : 'الربع لعدم وجود فرع وارث') + ' — النساء: ١٢'); }
  if (H.spouse === 'husband') { spouseFrac = desc ? 1/4 : 1/2;
    add('الزوج', spouseFrac, (desc ? 'الربع لوجود فرع وارث' : 'النصف لعدم وجود فرع وارث') + ' — النساء: ١٢'); }
  // الأم (مع العمريتين)
  if (H.mother) {
    if (desc || sibCount >= 2) add('الأم', 1/6, 'السدس لوجود فرع وارث أو جمع من الإخوة — النساء: ١١');
    else if (H.spouse && H.father) add('الأم', (1 - spouseFrac) / 3, 'ثلث الباقي بعد نصيب الزوج/الزوجة (المسألة العمرية) حتى لا تزيد على الأب');
    else add('الأم', 1/3, 'الثلث لعدم وجود فرع وارث ولا جمع إخوة — النساء: ١١');
  }
  // الجدة
  const gms = [];
  if (H.gmM) { if (H.mother) block('الجدة أم الأم', 'محجوبة بالأم، فالأم أقرب منها'); else gms.push('الجدة أم الأم'); }
  if (H.gmP) { if (H.mother) block('الجدة أم الأب', 'محجوبة بالأم'); else if (H.father) block('الجدة أم الأب', 'محجوبة بالأب لأنه واسطتها إلى الميت'); else gms.push('الجدة أم الأب'); }
  if (gms.length) add(gms.join(' و') + (gms.length > 1 ? ' (السدس بينهما)' : ''), 1/6, 'السدس للجدة عند عدم الأم، بالسنة النبوية');
  // البنات وبنات الابن (فرضًا عند عدم الابن)
  let daughtersFixed = 0;
  if (!H.sons && H.daughters) { daughtersFixed = H.daughters === 1 ? 1/2 : 2/3;
    add(H.daughters === 1 ? 'البنت' : 'البنات مجتمعات', daughtersFixed,
      (H.daughters === 1 ? 'النصف لانفرادها وعدم وجود ابن يعصبها' : 'الثلثان لاجتماعهن وعدم وجود ابن') + ' — النساء: ١١'); }
  if (!H.sons && !H.sonSons && H.sonDaughters) {
    if (!H.daughters) add(H.sonDaughters === 1 ? 'بنت الابن' : 'بنات الابن مجتمعات', H.sonDaughters === 1 ? 1/2 : 2/3, 'تقوم مقام البنت عند عدمها: النصف للواحدة والثلثان للجمع');
    else if (H.daughters === 1) add('بنات الابن مجتمعات', 1/6, 'السدس تكملة للثلثين مع البنت الواحدة');
    else block('بنات الابن', 'محجوبات باستكمال البنات للثلثين، ولا ابن ابن يعصبهن');
  }
  if (H.sons && H.sonSons) block('أبناء الابن', 'محجوبون بالابن الأقرب');
  if (H.sons && H.sonDaughters) block('بنات الابن', 'محجوبات بالابن');
  // الإخوة لأم
  const mat = H.matBro + H.matSis;
  if (mat) {
    if (desc || H.father || H.grandfather) block('الإخوة لأم', 'محجوبون بالفرع الوارث أو الأب أو الجد — النساء: ١٢');
    else add(mat === 1 ? 'الأخ/الأخت لأم' : 'الإخوة لأم مجتمعين (الذكر كالأنثى)', mat === 1 ? 1/6 : 1/3,
      (mat === 1 ? 'السدس للواحد' : 'الثلث للجمع يقسم بينهم بالتساوي') + ' — النساء: ١٢');
  }
  // الأب / الجد فرضًا
  const sibsFullPat = H.fullBro + H.fullSis + H.patBro + H.patSis;
  let fatherFixed = 0, gfFixed = 0;
  if (H.father && maleDesc) { fatherFixed = 1/6; add('الأب', 1/6, 'السدس فرضًا لوجود ابن/ابن ابن — النساء: ١١'); }
  if (H.father && H.grandfather) block('الجد', 'محجوب بالأب الأقرب');
  const gfActive = H.grandfather && !H.father;
  if (gfActive && maleDesc) { gfFixed = 1/6; add('الجد', 1/6, 'السدس فرضًا لوجود فرع ذكر، ويقوم مقام الأب عند عدمه'); }
  // الأخوات فرضًا (عند عدم الفرع والأب والجد والأخ المعصب)
  const sisAsabaWithDaughters = !H.sons && !H.sonSons && (H.daughters > 0 || H.sonDaughters > 0) && !H.father && !gfActive;
  let fullSisFixed = 0, patSisFixed = 0;
  if (H.fullSis && !H.fullBro && !desc && !H.father && !gfActive) {
    fullSisFixed = H.fullSis === 1 ? 1/2 : 2/3;
    add(H.fullSis === 1 ? 'الأخت الشقيقة' : 'الأخوات الشقيقات مجتمعات', fullSisFixed,
      (H.fullSis === 1 ? 'النصف لانفرادها' : 'الثلثان لاجتماعهن') + ' لعدم الفرع والأب — النساء: ١٧٦');
  }
  if (H.patSis && !H.patBro && !desc && !H.father && !gfActive) {
    if (!H.fullSis && !H.fullBro) { patSisFixed = H.patSis === 1 ? 1/2 : 2/3;
      add(H.patSis === 1 ? 'الأخت لأب' : 'الأخوات لأب مجتمعات', patSisFixed, 'تقوم مقام الشقيقة عند عدمها — النساء: ١٧٦'); }
    else if (H.fullSis === 1 && !H.fullBro) { patSisFixed = 1/6;
      add('الأخوات لأب مجتمعات', 1/6, 'السدس تكملة للثلثين مع الأخت الشقيقة الواحدة'); }
    else block('الأخوات لأب', 'محجوبات باستكمال الشقيقات للثلثين أو بالأخ الشقيق');
  }
  if ((H.fullBro || H.fullSis || H.patBro || H.patSis) && (maleDesc || H.father))
    block('الإخوة والأخوات (أشقاء ولأب)', 'محجوبون بالابن/ابن الابن أو الأب');
  // العصبة: الباقي
  let fixed = shares.reduce((a, s) => a + s.frac, 0);
  let rest = 1 - fixed;
  const asaba = [];
  if (H.sons) asaba.push({ k: 'sons' });
  else if (H.sonSons) asaba.push({ k: 'sonSons' });
  else if (H.father) asaba.push({ k: 'father' });
  else if (gfActive && sibsFullPat && !desc) asaba.push({ k: 'gfSibs' });
  else if (gfActive) asaba.push({ k: 'grandfather' });
  else if (H.fullBro) asaba.push({ k: 'fullBro' });
  else if (sisAsabaWithDaughters && H.fullSis) asaba.push({ k: 'fullSisDaughters' });
  else if (H.patBro) asaba.push({ k: 'patBro' });
  else if (sisAsabaWithDaughters && H.patSis) asaba.push({ k: 'patSisDaughters' });
  else if (H.fullNephew) asaba.push({ k: 'fullNephew' });
  else if (H.patNephew) asaba.push({ k: 'patNephew' });
  else if (H.fullUncle) asaba.push({ k: 'fullUncle' });
  else if (H.patUncle) asaba.push({ k: 'patUncle' });
  else if (H.fullCousin) asaba.push({ k: 'fullCousin' });
  else if (H.patCousin) asaba.push({ k: 'patCousin' });
  if (rest < -1e-9) { // عول
    const total = fixed;
    shares.forEach(s => { s.frac = s.frac / total; s.why += ' — ثم خُفض بالعول لأن مجموع الفروض زاد على التركة'; });
    notes.push('حصل عول: مجموع الفروض زاد على التركة فخُفضت كل الأنصبة بنفس النسبة.');
    rest = 0;
  } else if (rest > 1e-9 && asaba.length) {
    const k = asaba[0].k;
    const split2to1 = (males, females, mName, fName, why) => {
      const parts = males * 2 + females;
      if (males) add(males === 1 ? mName : 'كل ' + mName, rest * 2 / parts, why);
      if (females) add(females === 1 ? fName : 'كل ' + fName, rest / parts, why);
    };
    if (k === 'sons') split2to1(H.sons, H.daughters, 'ابن', 'بنت', 'عصبة: الباقي بعد الفروض، للذكر مثل حظ الأنثيين — النساء: ١١');
    else if (k === 'sonSons') split2to1(H.sonSons, H.sonDaughters, 'ابن ابن', 'بنت ابن', 'عصبة عند عدم الابن: الباقي للذكر مثل حظ الأنثيين');
    else if (k === 'father') add('الأب', rest, desc ? 'السدس فرضًا والباقي تعصيبًا لوجود بنت/بنت ابن فقط' : 'الباقي كله تعصيبًا لعدم وجود فرع وارث');
    else if (k === 'grandfather') add('الجد', rest, desc ? 'السدس فرضًا والباقي تعصيبًا' : 'الباقي تعصيبًا، يقوم مقام الأب عند عدمه');
    else if (k === 'gfSibs') {
      // الجد مع الإخوة: الأحظ من المقاسمة أو ثلث الباقي أو السدس
      const sibParts = (H.fullBro + H.patBro) * 2 + (H.fullSis + H.patSis);
      const muqasama = rest * 2 / (2 + sibParts);
      const gfShare = Math.max(muqasama, rest / 3, Math.min(1/6, rest));
      add('الجد', gfShare, 'الجد مع الإخوة يأخذ الأحظ له من المقاسمة كأخ أو ثلث الباقي أو السدس — راجع عالمًا للتأكيد');
      const sibRest = rest - gfShare;
      if (sibRest > 1e-9 && sibParts) {
        if (H.fullBro) add('كل أخ شقيق', sibRest * 2 / sibParts, 'باقي المقاسمة مع الجد');
        if (H.patBro) add('كل أخ لأب', sibRest * 2 / sibParts, 'باقي المقاسمة مع الجد (قد يحجبه الشقيق في بعض الصور، راجع عالمًا)');
        if (H.fullSis) add('كل أخت شقيقة', sibRest / sibParts, 'باقي المقاسمة مع الجد');
        if (H.patSis) add('كل أخت لأب', sibRest / sibParts, 'باقي المقاسمة مع الجد');
      }
      notes.push('مسألة الجد مع الإخوة من مسائل الخلاف المشهورة، والحساب هنا على قول جمهور الفقهاء — أكّدها عند عالم قبل التنفيذ.');
    }
    else if (k === 'fullBro') split2to1(H.fullBro, H.fullSis, 'أخ شقيق', 'أخت شقيقة', 'عصبة: الباقي للإخوة الأشقاء، للذكر مثل حظ الأنثيين');
    else if (k === 'patBro') split2to1(H.patBro, H.patSis, 'أخ لأب', 'أخت لأب', 'عصبة عند عدم الأخ الشقيق: الباقي للذكر مثل حظ الأنثيين');
    else if (k === 'fullSisDaughters') add(H.fullSis === 1 ? 'الأخت الشقيقة' : 'الأخوات الشقيقات مجتمعات', rest, 'عصبة مع الغير: الباقي مع البنات، لقوله ﷺ اجعلوا الأخوات مع البنات عصبة');
    else if (k === 'patSisDaughters') add(H.patSis === 1 ? 'الأخت لأب' : 'الأخوات لأب مجتمعات', rest, 'عصبة مع الغير: الباقي مع البنات عند عدم الشقيقة');
    else {
      const names = { fullNephew: 'ابن الأخ الشقيق', patNephew: 'ابن الأخ لأب', fullUncle: 'العم الشقيق',
        patUncle: 'العم لأب', fullCousin: 'ابن العم الشقيق', patCousin: 'ابن العم لأب' };
      const counts = { fullNephew: H.fullNephew, patNephew: H.patNephew, fullUncle: H.fullUncle,
        patUncle: H.patUncle, fullCousin: H.fullCousin, patCousin: H.patCousin };
      add(counts[k] === 1 ? names[k] : 'كل ' + names[k], rest / counts[k],
        'أقرب عصبة ذكر موجود، فيأخذ الباقي بعد الفروض (الأقرب فالأقرب)');
    }
    rest = 0;
  }
  // حجب العصبات الأبعد
  const chain = [['ابن الأخ الشقيق', H.fullNephew], ['ابن الأخ لأب', H.patNephew], ['العم الشقيق', H.fullUncle],
    ['العم لأب', H.patUncle], ['ابن العم الشقيق', H.fullCousin], ['ابن العم لأب', H.patCousin]];
  const takenK = asaba.length ? asaba[0].k : null;
  const chainKeys = ['fullNephew','patNephew','fullUncle','patUncle','fullCousin','patCousin'];
  chain.forEach(([name, c], i) => {
    if (c && takenK !== chainKeys[i] && (maleDesc || H.father || gfActive || H.fullBro || H.patBro ||
        chainKeys.slice(0, i).some(kk => takenK === kk)))
      block(name, 'محجوب بعصبة أقرب منه إلى الميت');
  });
  // الرد
  if (rest > 1e-9) {
    const raddHeirs = shares.filter(s => !/^(الزوج|الزوجة|الزوجات)/.test(s.who));
    if (raddHeirs.length) {
      const base = raddHeirs.reduce((a, s) => a + s.frac, 0);
      raddHeirs.forEach(s => { s.frac += rest * s.frac / base; s.why += ' — وزاد نصيبه بالرد لعدم وجود عصبة'; });
      notes.push('حصل رد: الباقي رُد على أصحاب الفروض غير الزوجين بنسبة فروضهم لعدم وجود عصبة.');
      rest = 0;
    } else if (H.arham) {
      add('ذوو الأرحام الموجودون', rest, 'الباقي لذوي الأرحام عند عدم صاحب فرض أو عصبة على قول كثير من الفقهاء — تحديد كل واحد يحتاج مراجعة عالم');
      rest = 0;
    } else if (shares.length) {
      notes.push('باقي ' + (rest * 100).toFixed(2) + '% لا وارث له في المدخلات (يؤول لبيت المال/الدولة) — راجع عالمًا أو المحكمة.');
    } else if (H.arham) {
      add('ذوو الأرحام الموجودون', 1, 'التركة كلها لذوي الأرحام عند عدم أي وارث آخر على قول كثير من الفقهاء — التوزيع بينهم يحتاج مراجعة عالم');
      rest = 0;
    } else notes.push('ما دخلتش أي وريث، اكتب الورثة الموجودين الأول.');
  }
  if (H.arham && shares.some(s => s.frac > 0) && !shares.some(s => s.who.includes('ذوو الأرحام')))
    block('ذوو الأرحام (ابن/بنت بنت، ابن/بنت أخت، بنت أخ، عمة، خال، خالة)', 'لا يرثون مع وجود صاحب فرض أو عصبة أقرب، إلا في صور خاصة يراجع فيها عالم');
  return { shares, blocked, notes };
}

const PEST_DISCLAIMER = '⚠️ التوصية إرشادية، واتأكد إن المبيد مسجل في لجنة المبيدات المصرية واقرأ ملصق العبوة قبل الاستخدام.';
const PEST_UNKNOWN = 'لا تستخدمه قبل تأكيد الجرعة وفترة الأمان من ملصق العبوة المسجلة.';
// المبيد المناسب
SECTIONS.pest = function () {
  section(`<div class="card"><h2>🐛 المبيد المناسب</h2>
    <label>اكتب اسم المرض أو اوصف الأعراض والمحصول</label>
    <textarea id="pe-q" rows="2" placeholder="مثال: بقع مائية على ورق البطاطس / من على الخيار"></textarea>
    <div style="height:12px"></div><button class="btn" id="pe-go">قولّي اسم المبيد المناسب</button>
    <div id="pe-out"></div>
    <p class="muted" style="margin-top:10px">⚠️ تشخيص مبدئي من الوصف. أي توصية مبيد لازم يكون معاها الجرعة للفدان والجرعة لكل رشاشة 20 لتر وكمية الماء للفدان وفترة ما قبل الحصاد PHI؛ لو خانة ناقصة: ${PEST_UNKNOWN} ${PEST_DISCLAIMER}</p></div>`);
  $('#pe-go').onclick = async () => {
    const q = $('#pe-q').value.trim();
    if (!q) { $('#pe-out').innerHTML = '<div class="card">اكتب المرض أو الأعراض والمحصول الأول يا ' + esc(userTitle()) + '.</div>'; return; }
    const hit = PEST_GUIDE.find(g => g.k.some(k => q.includes(k)));
    const mentioned = cropByName(q);
    const local = hit
      ? `<div class="card">${cropImg(mentioned, true)}<h2>الأقرب: ${hit.d}</h2><div><b>💊 المبيد المناسب:</b> ${hit.p || hit.a}</div>
         <div><b>المادة الفعالة:</b> ${hit.a}</div>
         <div><b>الجرعة للفدان:</b> ${hit.dose || PEST_UNKNOWN}</div><div><b>الجرعة لكل رشاشة 20 لتر:</b> ${hit.dose20 || PEST_UNKNOWN}</div><div><b>كمية الماء للفدان:</b> ${hit.water || PEST_UNKNOWN}</div><div><b>فترة ما قبل الحصاد PHI:</b> ${hit.phi || PEST_UNKNOWN}</div><div><b>معدات الوقاية:</b> جوانتي ونضارة وكمامة وملابس طويلة أثناء الخلط والرش.</div><div class="muted">${PEST_DISCLAIMER}</div><div class="muted" style="margin-top:6px">${hit.tip}</div>
         </div>`
      : '';
    $('#pe-out').innerHTML = local + '<div class="card muted">⏳ بجيبلك اسم المبيد والجرعة بالتفصيل…</div>';
    try {
      const d = await api('/api/pesticide', { method: 'POST', body: { q } });
      $('#pe-out').innerHTML = `<div class="card" style="white-space:pre-wrap">${esc(d.reply)}</div>` + local;
    } catch (e) {
      $('#pe-out').innerHTML = local || `<div class="card">مش قادر أحدد من الوصف ده دلوقتي. اكتب أعراض أوضح (شكل البقع، مكانها، حشرات شايفها؟) أو صوّر النبات من «صوّر المحصول».</div>`;
    }
  };
};

// توظيف
SECTIONS.jobs = function () {
  let filter = 'all';
  section(`<div class="card"><h2>💼 توظيف</h2>
    <p class="muted">كل كارت تحته نبذة وهل هو مناسب لحديثي التخرج ولا خبرة مطلوبة. الإعلانات الحية على موقع المصدر نفسه والتقديم هناك، والتطبيق مش بيقدم باسمك ولا بيخترع وظائف.</p>
    <input id="j-q" placeholder="ابحث: بطاطس، استزراع سمكي، محطة تعبئة…" style="margin-top:8px">
    <div style="margin-top:8px" id="j-filters">
      <button class="fchip on" data-f="all">الكل</button>
      <button class="fchip" data-f="fresh">🎓 حديثي التخرج</button>
      <button class="fchip" data-f="engineer">مهندس</button>
      <button class="fchip" data-f="worker">عامل/فني</button>
    </div></div><div id="j-list"></div>`);
  const render = () => {
    const q = $('#j-q').value.trim();
    const list = JOBS_CARDS.filter(j =>
      (filter === 'all' || (filter === 'fresh' && j.fresh) || j.role === filter || j.role === 'both') &&
      (!q || (j.t + j.org + j.place + j.summary + j.req).includes(q)));
    $('#j-list').innerHTML = list.map(j => `<div class="card">
      <h2>${esc(j.t)}</h2>
      <div>${j.fresh ? '<span class="badge-fresh">🎓 مناسب لحديثي التخرج</span>' : '<span class="badge-exp">خبرة مفضلة/مطلوبة غالبًا</span>'}
      <span class="chip">${j.role === 'worker' ? 'عامل/فني' : j.role === 'both' ? 'مهندس وعامل' : 'مهندس'}</span></div>
      <div class="muted" style="margin-top:6px">🏢 ${esc(j.org)} • 📍 ${esc(j.place)} • 🗓️ ${esc(j.date)} • المصدر: ${esc(j.s)}</div>
      <p style="margin-top:8px"><b>نبذة:</b> ${esc(j.summary)}</p>
      <p class="muted"><b>المتطلبات:</b> ${esc(j.req)}</p>
      <div class="flex" style="margin-top:10px">
        <a class="btn small" style="text-decoration:none;text-align:center" href="${j.u}" target="_blank" rel="noopener">افتح الإعلانات وقدّم</a>
        ${j.freshUrl ? `<a class="btn small gold" style="text-decoration:none;text-align:center" href="${j.freshUrl}" target="_blank" rel="noopener">🎓 بحث حديثي التخرج</a>` : ''}
      </div></div>`).join('')
      || '<div class="card muted">مفيش نتائج للفلتر ده، جرّب «الكل» أو كلمة بحث تانية.</div>';
  };
  document.querySelectorAll('#j-filters .fchip').forEach(b => b.onclick = () => {
    document.querySelectorAll('#j-filters .fchip').forEach(x => x.classList.remove('on'));
    b.classList.add('on'); filter = b.dataset.f; render();
  });
  $('#j-q').oninput = render;
  render();
};

// حوكا AI — صور حقيقية + تصميم + CV + محادثة صوتية (v48)
// v113: ذاكرة حوكا — المحادثة بتتحفظ على الجهاز، وبتفضل بعد قفل التطبيق، والمواضيع القديمة بتسترجع
const HOUKA_LOG_MAX = 600;      // آخر ٦٠٠ رسالة محفوظة (كفاية لشهور من الكلام)
const HOUKA_RENDER_MAX = 40;    // اللي بيترسم على الشاشة عند الفتح
const HOUKA_STOP = new Set(('من في على عن الى إلى مع يا ايه إيه ازاي إزاي ليه ليش هو هي هم انا أنا احنا إحنا كان كانت كانو كانوا يكون تكون ده دي دا كده كدا بس برضو برضه او أو و ثم لكن كل بعض حاجة حاجه حاجات يعني طيب تمام اوكي أوكي ماشي قولي قولى قولتلي قلتلي عايز عاوز محتاج ممكن دلوقتي دلوقتى النهاردة النهارده بكره بكرة امبارح لسه لسا فيه فيها ازاى اية كمان برده اكتر أكتر اقل أقل جدا جدًا خالص اوى أوي اوي ولا مش لا نعم اة آه اه the a an and or of to in on for is are was were i you it we they me my your what how why when').split(/\s+/).filter(Boolean));
const HOUKA_NOISE = new Set('كمل كمّل نكمل كملنا اللي كنا كنت بنتكلم اتكلمنا الكلام كلام موضوع موضوعنا فين وقفنا رجعنا ارجع رجعني استرجع فاكر افتكر حاجه حاجة تاني تانيين قبل كده كدا متابع'.split(' ').filter(Boolean));
const HOUKA_RESUME = /(كمل|كمّل|نكمل|كملنا|فين وقفنا|وقفنا فين|اللي كنا|كنا بنتكلم|استرجع|افتكر|فاكر|نرجع|ارجع|رجعني|موضوع)/;
function houkaLogKey() { try { return 'zar3a_houka_log_' + ((ME && ME.username) || 'guest'); } catch (e) { return 'zar3a_houka_log_guest'; } }
function houkaWhen(at) { try { return new Date(at).toLocaleString('ar-EG', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }); } catch (e) { return ''; } }
// الريكورد لينكه مؤقت (blob) بيموت بعد قفل التطبيق — بنحفظ نصه بس، والصورة/التصميم لينكاتهم ثابتة
function houkaLiteExtra(extra) {
  if (!extra || typeof extra !== 'object') return null;
  const out = {};
  if (extra.audioUrl || extra.voiceOnly) out.voiceOnly = true;
  if (Array.isArray(extra.images) && extra.images.length) out.images = extra.images.slice(0, 3)
    .map(im => ({ url: im.url, fullUrl: im.fullUrl, downloadUrl: im.downloadUrl, title: im.title, sourceUrl: im.sourceUrl }));
  if (extra.voice && extra.voice.url && !/^blob:/.test(String(extra.voice.url))) out.voice = extra.voice;
  if (extra.design && extra.design.previewUrl) out.design = extra.design;
  if (extra.cv && extra.cv.previewUrl) out.cv = extra.cv;
  return Object.keys(out).length ? out : null;
}
function houkaLogRead() {
  try {
    const raw = localStorage.getItem(houkaLogKey());
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr.filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text)
      .slice(-HOUKA_LOG_MAX)
      .map(m => ({ role: m.role, text: m.text, at: Number(m.at) || 0, extra: houkaLiteExtra(m.extra) }));
  } catch (e) { return []; }
}
function houkaLogSave() {
  try {
    let list = houkaHistory.slice(-HOUKA_LOG_MAX)
      .map(m => ({ role: m.role, text: m.text, at: m.at || 0, extra: houkaLiteExtra(m.extra) }));
    let raw = JSON.stringify(list);
    while (raw.length > 900000 && list.length > 20) { list = list.slice(Math.ceil(list.length / 4)); raw = JSON.stringify(list); }
    localStorage.setItem(houkaLogKey(), raw);
  } catch (e) { /* مساحة الجهاز اتملت — المحادثة تفضل في الذاكرة لحد ما يقفل */ }
}
function houkaRemember(role, text, extra) {
  houkaHistory.push({ role, text: String(text || ''), at: Date.now(), extra: extra || null });
  houkaLogSave();
}
function houkaNorm(s) {
  return String(s || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\w\u0600-\u06FF\s]/g, ' ').toLowerCase();
}
function houkaTerms(s) {
  return houkaNorm(s).split(/\s+/)
    .map(t => t.replace(/^(وال|بال|كال|فال|لل|ال)/, ''))
    .filter(t => t.length >= 2 && !HOUKA_STOP.has(t) && !HOUKA_NOISE.has(t));
}
// استرجاع الموضوع: بندور في المحادثة المحفوظة عن اللي اتكلمنا فيه ونبعته لحوكا كسياق
function houkaRecall(text) {
  const past = houkaHistory;
  const q = String(text || '');
  const topicRaw = (q.match(/موضوع\s+(.{2,60})/) || [])[1] || '';
  const terms = [...new Set(houkaTerms(q))];
  const resume = HOUKA_RESUME.test(houkaNorm(q));
  let picked = [];
  if (terms.length && past.length) {
    const df = {};
    past.forEach(m => { const set = new Set(houkaTerms(m.text)); terms.forEach(t => { if (set.has(t)) df[t] = (df[t] || 0) + 1; }); });
    const scored = [];
    past.forEach((m, i) => {
      if (m.role !== 'user') return;
      const set = new Set(houkaTerms(m.text));
      let sc = 0;
      terms.forEach(t => { if (set.has(t)) sc += 1 / Math.max(1, df[t]); });
      if (sc > 0) scored.push({ i, sc });
    });
    scored.sort((a, b) => b.sc - a.sc || b.i - a.i);
    const idx = new Set();
    scored.slice(0, 3).forEach(s => {
      idx.add(s.i);
      if (past[s.i + 1] && past[s.i + 1].role === 'assistant') idx.add(s.i + 1);
    });
    picked = [...idx].sort((a, b) => a - b).map(i => past[i]);
  }
  // «كمل اللي كنا بنتكلم فيه» من غير موضوع: آخر كلام قبل ما يفتح الشات دلوقتي
  if (!picked.length && (resume || !terms.length) && past.length) {
    const cut = Math.max(0, Math.min(houkaSessionStart || 0, past.length));
    const tail = cut > 0 ? past.slice(Math.max(0, cut - 10), cut) : past.slice(-8);
    picked = tail.length ? tail : past.slice(-8);
  }
  const recent = new Set(past.slice(-30).map(m => m.text));
  return {
    items: picked.filter(m => m && m.text && !recent.has(m.text)).slice(-14)
      .map(m => ({ role: m.role, text: m.text, at: m.at || 0 })),
    topic: topicRaw.trim().slice(0, 80)
  };
}
let houkaHistory = [];
let houkaSessionStart = 0;
let houkaLoadedKey = '';
function houkaEnsureLoaded() {
  const k = houkaLogKey();
  if (houkaLoadedKey === k) return;
  houkaHistory = houkaLogRead();
  houkaLoadedKey = k;
  houkaSessionStart = houkaHistory.length;   // كل اللي موجود دلوقتي = محادثة قديمة
}
let houkaVoiceMode = (() => { try { return localStorage.getItem('zar3a_houka_voice') === '1'; } catch(e){ return false; } })();
let houkaRec = null, houkaListening = false, houkaSpeaking = false;
let houkaAudioEl = null;
function houkaStopVoice() {
  try { if (houkaRec) houkaRec.stop(); } catch(e){}
  houkaRec = null; houkaListening = false;
  try { if (houkaAudioEl) { houkaAudioEl.pause(); houkaAudioEl.currentTime = 0; } } catch(e){}
  try { if (window.Zar3aNative && Zar3aNative.stopSpeaking) Zar3aNative.stopSpeaking(); } catch(e){}
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch(e){}
  houkaSpeaking = false;
  const st = document.getElementById('h-voice-status'); if (st) st.textContent = '';
  const mic = document.getElementById('h-mic'); if (mic) { mic.classList.remove('recording'); mic.innerHTML = icon('mic'); }
}
function houkaSpeak(text) {
  const clean = String(text || '').replace(/https?:\/\/\S+/g,'').replace(/[#*_`>]/g,'').replace(/\s+/g,' ').trim().slice(0,900);
  if (!clean) return;
  const st = document.getElementById('h-voice-status');
  // التطبيق المثبت: صوت أندرويد الأصلي (الـWebView غالبًا ما فيهوش speechSynthesis)
  try {
    if (window.Zar3aNative && Zar3aNative.speak) {
      houkaSpeaking = true; if (st) st.textContent = '🔊 حوكا بيتكلم… دوس ⏹️ للمقاطعة';
      Zar3aNative.speak(clean);
      setTimeout(() => { houkaSpeaking = false; if (st && !houkaListening) st.textContent = ''; },
        Math.min(60000, 2500 + clean.length * 95));
      return;
    }
  } catch(e){}
  if (!('speechSynthesis' in window)) { toast('الصوت مش متاح هنا، الرد مكتوب قدامك 🔊'); return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'ar-EG'; u.rate = 0.96; u.pitch = 1;
    const voices = speechSynthesis.getVoices();
    const ar = voices.find(v => /^ar[-_]EG/i.test(v.lang)) || voices.find(v => /^ar/i.test(v.lang));
    if (ar) u.voice = ar;
    u.onstart = () => { houkaSpeaking = true; if (st) st.textContent = '🔊 حوكا بيتكلم… دوس ⏹️ للمقاطعة'; };
    u.onend = u.onerror = () => { houkaSpeaking = false; if (st && !houkaListening) st.textContent = ''; };
    speechSynthesis.speak(u);
  } catch(e) { houkaSpeaking = false; }
}
// v49: فقاعة ريكورد صوت (موجة + تشغيل) للمستخدم وحوكا
function houkaVoiceBubble(url, duration, speakText) {
  const wrap = document.createElement('div'); wrap.className = 'voice-bubble'; wrap.style.whiteSpace = 'normal';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'voice-play';
  btn.innerHTML = icon('play'); btn.setAttribute('aria-label','شغّل الريكورد');
  const wave = document.createElement('span'); wave.className = 'voice-wave';
  const bars = [];
  for (let i = 0; i < 26; i++) {
    const b = document.createElement('i');
    b.style.height = (7 + Math.round(Math.abs(Math.sin(i * 1.7)) * 20)) + 'px';
    wave.appendChild(b); bars.push(b);
  }
  const dur = document.createElement('span'); dur.className = 'voice-dur';
  const fmt = sec => Math.floor(sec/60) + ':' + String(Math.floor(sec%60)).padStart(2,'0');
  dur.textContent = duration ? fmt(duration) : '0:00';
  wrap.appendChild(btn); wrap.appendChild(wave); wrap.appendChild(dur);
  let audio = null;
  if (url) {
    audio = new Audio(url); audio.preload = 'metadata';
    audio.onloadedmetadata = () => { if (isFinite(audio.duration)) dur.textContent = fmt(audio.duration); };
    audio.ontimeupdate = () => {
      const ratio = audio.duration ? audio.currentTime / audio.duration : 0;
      bars.forEach((b,i) => b.classList.toggle('played', i / bars.length <= ratio));
      if (isFinite(audio.duration)) dur.textContent = fmt(Math.max(0, audio.duration - audio.currentTime));
    };
    audio.onended = () => { btn.innerHTML = icon('play'); houkaSpeaking = false;
      bars.forEach(b => b.classList.remove('played'));
      if (isFinite(audio.duration)) dur.textContent = fmt(audio.duration); };
    audio.onpause = () => { if (!audio.ended) btn.innerHTML = icon('play'); };
  }
  btn.onclick = () => {
    if (audio) {
      if (!audio.paused) { audio.pause(); return; }
      houkaStopVoice();
      houkaAudioEl = audio; houkaSpeaking = true;
      btn.innerHTML = icon('pause');
      audio.play().catch(() => { btn.innerHTML = icon('play'); if (speakText) houkaSpeak(speakText); });
    } else if (speakText) {
      houkaSpeak(speakText);
    }
  };
  wrap._play = () => btn.click();
  return wrap;
}
SECTIONS.houka = function () {
  document.body.classList.add('houka-open');
  houkaEnsureLoaded();   // v113: المحادثة المحفوظة ترجع زي ما هي
  section(`<div class="houka-shell">
    <div class="houka-head">
      <button type="button" class="houka-back" id="h-back" title="رجوع للرئيسية" aria-label="رجوع للرئيسية">${icon('chevron')}</button>
      <span class="houka-ava">${icon('bot')}<span class="on"></span></span>
      <span class="houka-head-main">
        <span class="houka-name">حوكا <b>AI</b></span>
        <span class="houka-sub">مساعدك الزراعي والعام • متصل دلوقتي • من تطوير مهندس محمود رضا</span>
      </span>
      <span class="houka-head-tools">
        <button type="button" class="houka-voice-btn ${houkaVoiceMode ? 'on' : ''}" id="h-voice-toggle" aria-pressed="${houkaVoiceMode}">🎙️ الصوت ${houkaVoiceMode ? 'شغال' : 'مقفول'}</button>
        <button type="button" class="houka-stop-btn" id="h-voice-stop">⏹️ وقّف الصوت</button>
      </span>
    </div>
    <div id="h-voice-status" role="status"></div>
    <div class="houka-chips">
      <button type="button" class="fchip" data-hchip="ابعتلي صورة بحر وقت الغروب">🖼️ ابعت صورة أي حاجة</button>
      <button type="button" class="fchip" data-hchip="صمملي بوستر عن زرعة">🎨 صمم بوستر</button>
      <button type="button" class="fchip" data-hchip="اعملّي CV">📄 اعمل CV</button>
      <button type="button" class="fchip" data-hchip="إيه المبيد المناسب للحامول في البرسيم؟">🌱 اسأل عن مبيد</button>
    </div>
    <div id="h-msgs">
      ${houkaHistory.length ? '' : `<div class="houka-welcome" id="h-welcome">
        <div class="hw-ava">${icon('bot')}</div>
        <h3>${esc(houkaGreeting())}</h3>
        <p>أنا حوكا، مساعدك الزراعي والعام. اكتب لي أو دوس المايك وابعت ريكورد بصوتك وأنا أرد عليك بريكورد. اللي اخترعني مهندس محمود رضا، ادعيله بالخير 🤲</p>
        <div class="hw-feats"><span>🖼️ صور أي حاجة</span><span>🎨 تصميم بوستر</span><span>📄 CV</span><span>🎙️ كلام صوت</span><span>🌱 مبيدات وزراعة</span></div>
      </div>`}
    </div>
    <div class="houka-composer">
      <div class="houka-pill">
        <input id="h-in" placeholder="اكتب أو اتكلم يا ${esc(userTitle())}…">
        <button type="button" id="h-attach" title="ابعت ملف أو صورة" aria-label="ابعت ملف أو صورة">📎</button>
        <button type="button" id="h-mic" title="ابعت ريكورد بصوتك" aria-label="ابعت ريكورد بصوتك">${icon('mic')}</button>
      </div>
      <input type="file" id="h-file" accept="image/*,application/pdf,.doc,.docx,.txt,.csv,.xlsx,.pptx,.zip" hidden>
      <button type="button" class="houka-send" id="h-send" title="ابعت" aria-label="ابعت">${icon('arrowLeft')}</button>
    </div>
    <p class="houka-hint">دوس المايك وسجّل ريكورد، وحوكا يرد عليك بريكورد صوت • اطلب صورة أي حاجة وهيبعتها لك نفسها</p>
  </div>`);
  $('#h-back').onclick = () => { houkaStopVoice(); show('home'); };
  const msgs = $('#h-msgs');
  const shareItem = async (title, url) => {
    const full = new URL(url, location.href).href;
    try {
      if (navigator.share) { await navigator.share({ title, url: full }); return; }
      await navigator.clipboard.writeText(full); toast('اتنسخ اللينك 📋');
    } catch(e) { if (!e || e.name !== 'AbortError') toast('مش قادر أشارك دلوقتي، انسخ اللينك من المصدر'); }
  };
  const renderExtra = (d, extra) => {
    if (!extra) return;
    const images = extra.images || [];
    if (images.length) {
      const grid = document.createElement('div'); grid.className = 'houka-images';
      images.slice(0,6).forEach(im => {
        const card = document.createElement('div'); card.className = 'houka-img-card';
        const img = document.createElement('img');
        img.src = im.url; img.alt = im.title || 'صورة من حوكا'; img.loading = 'lazy';
        img.onclick = () => openMediaViewer({ kind:'image', url:im.fullUrl || im.url, name:im.title || '' });
        card.appendChild(img);
        const cap = document.createElement('div'); cap.className = 'houka-img-cap';
        cap.innerHTML = `<b>${esc(im.title || 'صورة')}</b>` +
          (im.sourceName || im.license || im.credit ? `<span class="muted">${esc([im.sourceName, im.license, im.credit].filter(Boolean).join(' • '))}</span>` : '');
        card.appendChild(cap);
        const acts = document.createElement('div'); acts.className = 'houka-actions';
        const save = document.createElement('button'); save.className='save-btn';
        save.innerHTML = icon('download','sm') + '<span>حفظ</span>';
        save.onclick = () => saveMedia({ kind:'image', url:im.downloadUrl || im.fullUrl || im.url, name:(im.title || 'houka-image') + '.jpg' });
        const share = document.createElement('button'); share.className='save-btn'; share.textContent='📤 مشاركة';
        share.onclick = () => shareItem(im.title || 'صورة من حوكا', im.sourceUrl || im.fullUrl || im.url);
        acts.appendChild(save); acts.appendChild(share);
        if (im.sourceUrl) {
          const src = document.createElement('a'); src.className='save-btn'; src.textContent='🔗 المصدر';
          src.href = im.sourceUrl; src.target='_blank'; src.rel='noopener'; src.style.textDecoration='none';
          acts.appendChild(src);
        }
        card.appendChild(acts); grid.appendChild(card);
      });
      d.appendChild(grid);
    }
    if (extra.cv && !extra.cv.needsInfo && extra.cv.previewUrl) {
      const box = document.createElement('div'); box.className='houka-cv';
      box.innerHTML = `<b>📄 معاينة الـCV</b><iframe title="معاينة السيرة الذاتية" src="${esc(extra.cv.previewUrl)}"></iframe>`;
      const acts = document.createElement('div'); acts.className='houka-actions';
      const mk = (label, fn) => { const b=document.createElement('button'); b.className='save-btn'; b.textContent=label; b.onclick=fn; acts.appendChild(b); };
      mk('⬇️ تنزيل Word', () => saveMedia({ kind:'file', url:extra.cv.wordUrl, name:extra.cv.wordFilename || 'CV.doc', mime:'application/msword' }));
      mk('🖨️ حفظ PDF', () => { location.href = extra.cv.pdfUrl; });
      mk('📤 مشاركة', () => shareItem('السيرة الذاتية', extra.cv.previewUrl));
      box.appendChild(acts); d.appendChild(box);
    }
  };
  const add = (text, mine, extra) => {
    const d = document.createElement('div');
    d.className = 'msg ' + (mine ? 'me' : 'them');
    d.style.whiteSpace = 'pre-wrap';
    if (mine && extra && extra.audioUrl) {
      // ريكورد المستخدم يظهر صوت زي ما هو، مش كتابة
      d.appendChild(houkaVoiceBubble(extra.audioUrl, extra.duration || 0, ''));
    } else if (mine && extra && extra.voiceOnly && text) {
      // v113: ريكورد قديم اتقفل التطبيق — اللينك المؤقت بيموت، فبنعرض نصه
      d.textContent = '🎙️ ' + text;
    } else {
      d.textContent = text;
    }
    if (!mine && extra && extra.voice) {
      const vb = houkaVoiceBubble(extra.voice.url || '', extra.voice.duration || 0, extra.voice.text || text);
      vb.style.marginTop = '8px';
      d.appendChild(vb);
      if (extra.autoplayVoice) setTimeout(() => vb._play && vb._play(), 350);
    }
    if (!mine && !extra) {
      (String(text).match(/https?:\/\/[^\s)]+\.(?:png|jpe?g|webp|gif)(?:\?[^\s)]*)?/gi) || []).slice(0,4)
        .forEach(u => renderExtra(d, { images:[{ url:u, fullUrl:u, downloadUrl:u, title:'صورة من حوكا' }] }));
    }
    renderExtra(d, extra);
    const row = document.createElement('div');
    row.className = 'msg-row ' + (mine ? 'me' : 'them');
    if (!mine) {
      const av = document.createElement('span'); av.className = 'msg-avatar';
      av.innerHTML = icon('bot'); row.appendChild(av);
    }
    row.appendChild(d);
    msgs.appendChild(row); row.scrollIntoView({ behavior:'smooth' });
    return d;
  };
  // v113: لو فيه محادثة محفوظة، بنرجّع آخر جزء منها وبنقول إن الذاكرة شغالة
  if (houkaHistory.length) {
    const head = document.createElement('div');
    head.className = 'muted';
    head.style.cssText = 'text-align:center;font-size:11.5px;line-height:1.7;opacity:.8;margin:4px 0 10px';
    head.textContent = '🧠 ذاكرة حوكا — رجعت آخر ' + Math.min(houkaHistory.length, HOUKA_RENDER_MAX) + ' رسالة' +
      (houkaHistory[0].at ? ' من ' + houkaWhen(houkaHistory[0].at) : '') +
      (houkaHistory.length > HOUKA_RENDER_MAX ? ' • فيه كلام أقدم محفوظ، قول «كمل اللي كنا بنتكلم فيه»' : '');
    msgs.appendChild(head);
  }
  houkaHistory.slice(-HOUKA_RENDER_MAX).forEach(m => add(m.text, m.role === 'user', m.extra));
  let sending = false;
  async function send(preset, fromVoice) {
    const text = String(preset || $('#h-in').value || '').trim(); if (!text || sending) return;
    sending = true;
    const hw = $('#h-welcome'); if (hw) hw.remove();
    $('#h-in').value = '';
    const recall = houkaRecall(text);   // v113: بندور في الذاكرة قبل ما نضيف الرسالة الجديدة
    add(text, true); houkaRemember('user', text);
    const wait = add('حوكا بيفكر… 🌱', false);
    try {
      const askedVoice61 = /(بصوتك|بصوت|سمعني صوتك|رد عليا صوت|اتكلم صوت)/.test(text);
      const d = await api('/api/houka', { method:'POST', body:{
        messages: houkaHistory.slice(-30).map(m=>({role:m.role,text:m.text})),
        memory: recall.items, memoryTopic: recall.topic,
        wantVoice: !!(houkaVoiceMode || fromVoice || askedVoice61) } });
      const extra = { images:d.images || [], design:d.design || null, cv:d.cv || null,
        voice:d.voice || null, autoplayVoice: !!(houkaVoiceMode || fromVoice || askedVoice61) };
      wait.textContent = d.reply;
      if (extra.voice) {
        const vb = houkaVoiceBubble(extra.voice.url || '', extra.voice.duration || 0, extra.voice.text || d.reply);
        vb.style.marginTop = '8px'; wait.appendChild(vb);
        if (extra.autoplayVoice) setTimeout(() => vb._play && vb._play(), 350);
      }
      renderExtra(wait, extra);
      houkaRemember('assistant', d.reply, extra);
    } catch(e) { wait.textContent = e.message; if (houkaVoiceMode || fromVoice) houkaSpeak(e.message); }
    finally { sending = false; }
  }
  // ---------- v158: حوكا يبعتله ملف أو صورة ----------
  const hFileInput = $('#h-file');
  const shrinkImage = file => new Promise(resolve => {
    if (!/^image\//.test(file.type) || file.size < 2.2e6) return resolve(null);
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const max = 1600;
          const sc = Math.min(1, max / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          resolve(cv.toDataURL('image/jpeg', 0.85));
        } catch (e) { URL.revokeObjectURL(url); resolve(null); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    } catch (e) { resolve(null); }
  });
  const readFileDataUrl = file => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('مش قادر أقرا الملف، جرّب تاني'));
    r.readAsDataURL(file);
  });
  async function sendHoukaFile(file) {
    if (sending || !file) return;
    const isImg = /^image\//.test(file.type);
    let dataUrl = '';
    if (isImg) { const small = await shrinkImage(file); if (small) dataUrl = small; }
    if (!dataUrl) {
      if (file.size > 3.9e6) return toast('الملف كبير أوي — أقصى حد حوالي ٤ ميجا');
      try { dataUrl = await readFileDataUrl(file); } catch (e) { return toast(e.message); }
    }
    if (dataUrl.length > 5.6e6) return toast('الملف كبير أوي — أقصى حد حوالي ٤ ميجا');
    const hw = $('#h-welcome'); if (hw) hw.remove();
    sending = true;
    const bubble = add('📎 ' + file.name, true, null);
    if (isImg) {
      const im = document.createElement('img');
      im.src = dataUrl; im.className = 'chat-img';
      im.style.cssText = 'max-width:220px;border-radius:12px;margin-top:6px;display:block';
      bubble.appendChild(im);
    }
    const wait = add(isImg ? 'حوكا بيبص على الصورة… 👀' : 'حوكا بيستلم الملف… 📎', false);
    try {
      const up = await api('/api/houka/attach', { method: 'POST', body: { dataUrl, name: file.name, mime: file.type || 'application/octet-stream' } });
      const said = (isImg ? 'بعتلك صورة اسمها ' : 'بعتلك ملف اسمه ') + file.name;
      houkaRemember('user', said);
      const d = await api('/api/houka', { method: 'POST', body: {
        messages: houkaHistory.slice(-30).map(m => ({ role: m.role, text: m.text })),
        attach: { id: up.id, name: up.name, mime: up.mime, kind: up.kind },
        wantVoice: false } });
      wait.textContent = d.reply;
      houkaRemember('assistant', d.reply);
      const link = document.createElement('a');
      link.href = up.url; link.textContent = '⬇ نزّل ' + up.name;
      link.style.cssText = 'display:block;margin-top:8px;font-size:.85rem;color:var(--green);font-weight:800';
      bubble.appendChild(link);
    } catch (e) { wait.textContent = e.message; }
    finally { sending = false; }
  }
  if (hFileInput) {
    const attachBtn = $('#h-attach');
    if (attachBtn) attachBtn.onclick = () => hFileInput.click();
    hFileInput.onchange = async () => {
      const f = hFileInput.files && hFileInput.files[0];
      hFileInput.value = '';
      if (f) await sendHoukaFile(f);
    };
  }
  $('#h-send').onclick = () => send();
  $('#h-in').onkeydown = e => { if (e.key === 'Enter') send(); };
  document.querySelectorAll('[data-hchip]').forEach(b => b.onclick = () => send(b.dataset.hchip));
  const voiceToggle = $('#h-voice-toggle');
  voiceToggle.onclick = () => {
    houkaVoiceMode = !houkaVoiceMode;
    try { localStorage.setItem('zar3a_houka_voice', houkaVoiceMode ? '1' : '0'); } catch(e){}
    voiceToggle.className = 'houka-voice-btn' + (houkaVoiceMode ? ' on' : '');
    voiceToggle.setAttribute('aria-pressed', String(houkaVoiceMode));
    voiceToggle.textContent = '🎙️ الصوت ' + (houkaVoiceMode ? 'شغال' : 'مقفول');
    if (!houkaVoiceMode) houkaStopVoice();
    else toast('الوضع الصوتي شغال 🎙️ دوس المايك واتكلم، وحوكا هيرد صوت وكتابة');
  };
  $('#h-voice-stop').onclick = () => { houkaStopVoice(); toast('وقّفت الصوت ⏹️'); };
  // v49: ريكورد صوت حقيقي — يتبعت لحوكا زي ما هو، وهو يرد بريكورد
  let houkaRecorder = null, houkaRecChunks = [], houkaRecTimer = null, houkaRecSecs = 0, houkaRecStream = null;
  const blobToB64 = async blob => {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
    return btoa(bin);
  };
  async function sendVoiceRecord(blob, duration) {
    if (sending) return;
    sending = true;
    const hw2 = $('#h-welcome'); if (hw2) hw2.remove();
    const audioUrl = URL.createObjectURL(blob);
    add('', true, { audioUrl, duration });
    const wait = add('حوكا بيسمع الريكورد… 🎧', false);
    try {
      const data = await blobToB64(blob);
      const mime = String(blob.type || 'audio/webm').split(';')[0];
      const d = await api('/api/houka', { method:'POST', body:{
        messages: houkaHistory.slice(-30).map(m=>({role:m.role,text:m.text})),
        audio:{ data, mime, duration }, wantVoice:true } });
      // النص المفرّغ للسياق الداخلي بس — اللي ظاهر للمستخدم هو الريكورد
      houkaRemember('user', d.userTranscript || '(ريكورد صوت)',
        { audioUrl, duration, voiceOnly:true });
      const extra = { images:d.images || [], design:d.design || null, cv:d.cv || null,
        voice:d.voice || null, autoplayVoice:true };
      wait.textContent = d.reply;
      if (extra.voice) {
        const vb = houkaVoiceBubble(extra.voice.url || '', extra.voice.duration || 0, extra.voice.text || d.reply);
        vb.style.marginTop = '8px'; wait.appendChild(vb);
        setTimeout(() => vb._play && vb._play(), 350);
      }
      renderExtra(wait, extra);
      houkaRemember('assistant', d.reply, extra);
    } catch(e) {
      wait.textContent = e.message;
      houkaSpeak(e.message);
    } finally { sending = false; }
  }
  $('#h-mic').onclick = async () => {
    const mic = $('#h-mic'), st = $('#h-voice-status');
    if (houkaRecorder && houkaRecorder.state === 'recording') { houkaRecorder.stop(); return; }
    if (houkaSpeaking) { houkaStopVoice(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      await noticeModal('المتصفح أو نسخة التطبيق دي مش بتدعم تسجيل الريكورد. جرّب من Chrome على أندرويد، أو اكتب سؤالك وحوكا هيرد عليك.', 'المايك مش متاح هنا', '🎙️');
      return;
    }
    let stream;
    try { stream = await getZar3aUserMedia({ audio:true }, 'تسجّل ريكورد بصوتك لحوكا'); }
    catch(e) { if (!e || e.name !== 'Zar3aPermissionCancelled') await noticeModal(permHint('المايك'), 'مش قادر أوصل للمايك', '🎙️'); return; }
    houkaRecStream = stream;
    const mime = ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg']
      .find(t => { try { return MediaRecorder.isTypeSupported(t); } catch(e){ return false; } }) || '';
    houkaRecorder = new MediaRecorder(stream, mime ? { mimeType:mime } : undefined);
    houkaRecChunks = []; houkaRecSecs = 0; houkaListening = true;
    houkaRecorder.ondataavailable = e => { if (e.data.size) houkaRecChunks.push(e.data); };
    houkaRecorder.onstop = async () => {
      clearInterval(houkaRecTimer);
      try { houkaRecStream.getTracks().forEach(t => t.stop()); } catch(e){}
      houkaListening = false;
      mic.classList.remove('recording'); mic.innerHTML = icon('mic');
      if (st) st.textContent = '';
      const blob = new Blob(houkaRecChunks, { type: houkaRecorder.mimeType || 'audio/webm' });
      houkaRecorder = null;
      if (blob.size < 800 || houkaRecSecs < 1) { toast('الريكورد قصير أوي، سجّل تاني 🎙️'); return; }
      sendVoiceRecord(blob, houkaRecSecs);
    };
    houkaRecorder.start();
    mic.classList.add('recording');
    mic.innerHTML = icon('stop','sm') + '<span>0:00</span>';
    if (st) st.textContent = '🔴 بسجّل… اتكلم، ودوس المايك تاني عشان تبعت الريكورد';
    houkaRecTimer = setInterval(() => {
      houkaRecSecs++;
      mic.innerHTML = icon('stop','sm') + '<span>' + Math.floor(houkaRecSecs/60) + ':' +
        String(houkaRecSecs%60).padStart(2,'0') + '</span>';
      if (houkaRecSecs >= 120 && houkaRecorder && houkaRecorder.state === 'recording') houkaRecorder.stop();
    }, 1000);
  };
};

// ---------- مكالمات صوت/فيديو مباشرة بين الأصدقاء (WebRTC) ----------
// Signaling via /api/call/* polling. Rings while the app is open; if closed,
// a push notification tells the friend to open زرعة to answer.
let callState = null;      // {id, peer, peerName, video, pc, stream, pendingIce:[], localIce:[], makingOffer, polite, remoteStream, connected, restartTimer}
const pendingCallSignals = new Map(); // callId -> signals that arrived before accept (ICE!) — never drop them
let callPollBusy = false;
let incomingCall = null;   // {id, peer:{username,name}, video, offer}
let callPollSince = 0, callPollTimer = null, ringTimer = null, ringTimeout = null, ringNodes = [], ringKind = null, ringAudio = null;
let callTimer = null, callConnectedAt = 0; // v53: عدّاد مدة المكالمة HH:MM:SS
let callSpeakerOn = false; // v56: الاسبيكر (مكبر الصوت) في مكالمات الصوت والفيديو
const processedSignals = new Set();

function callEls() {
  let ov = document.getElementById('call-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'call-overlay'; ov.className = 'call-overlay'; ov.style.display = 'none';
    ov.innerHTML = `<video id="call-remote" autoplay playsinline webkit-playsinline muted disablepictureinpicture style="display:none"></video><audio id="call-remote-audio" autoplay></audio>
      <div class="call-glow call-glow-a"></div><div class="call-glow call-glow-b"></div>
      <div id="call-avatar-wrap"><span class="call-ring ring-1"></span><span class="call-ring ring-2"></span><span class="call-ring ring-3"></span><div id="call-avatar"></div><span id="call-kind-badge"></span></div>
      <div id="call-tap" style="display:none;position:relative;z-index:3"><button class="btn gold" id="call-tap-btn" style="display:inline-flex;align-items:center;gap:8px">${icon('play','sm')}<span>دوس عشان تشوف وتسمع اللي بيكلمك</span></button></div>
      <video id="call-local" autoplay playsinline webkit-playsinline muted disablepictureinpicture></video>
      <div class="call-info"><b id="call-title"></b><div id="call-status" class="muted"></div></div>
      <div class="call-bottom"><div id="call-timer" class="call-timer" dir="ltr" aria-label="مدة المكالمة" style="display:none">00:00:00</div>
      <div class="call-controls">
        <span class="call-btn-wrap"><button class="icon-btn call-ctl ib-cream" id="call-mute" title="كتم الصوت" aria-label="كتم الصوت">${icon('micOff')}</button><span id="call-mute-label">كتم</span></span>
        <span class="call-btn-wrap"><button class="icon-btn call-ctl ib-speaker" id="call-speaker" title="الاسبيكر" aria-label="تشغيل الاسبيكر" aria-pressed="false">${icon('speakerOff')}</button><span id="call-speaker-label">الاسبيكر</span></span>
        <span class="call-btn-wrap" id="call-cam-wrap"><button class="icon-btn call-ctl ib-blue" id="call-cam" title="الكاميرا" aria-label="الكاميرا">${icon('camera')}</button><span id="call-cam-label">الكاميرا</span></span>
        <span class="call-btn-wrap"><button class="icon-btn call-ctl ib-end" id="call-end" title="إنهاء المكالمة" aria-label="إنهاء المكالمة">${icon('phone')}</button><span>إنهاء</span></span>
      </div></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#call-end').onclick = () => endCall(true);
    ov.querySelector('#call-tap-btn').onclick = () => playRemote(true);
    ov.querySelector('#call-remote').addEventListener('playing', () => {
      if (!callState || !callState.video) return; // الصوت يشتغل من عنصر audio مخفي، مش فيديو
      const tap = document.getElementById('call-tap'); if (tap) tap.style.display = 'none';
      const av = document.getElementById('call-avatar-wrap'); if (av) av.style.display = 'none';
      markCallConnected();
    });
    ov.querySelector('#call-remote-audio').addEventListener('playing', () => {
      if (callState && !callState.video) markCallConnected();
    });
    ov.querySelector('#call-mute').onclick = e => {
      if (!callState || !callState.stream) return;
      const t = callState.stream.getAudioTracks()[0]; if (!t) return;
      t.enabled = !t.enabled; e.currentTarget.innerHTML = icon(t.enabled ? 'micOff' : 'mic'); const lb = document.getElementById('call-mute-label'); if (lb) lb.textContent = t.enabled ? 'كتم' : 'شغّل الصوت';
    };
    ov.querySelector('#call-speaker').onclick = () => toggleCallSpeaker();
    ov.querySelector('#call-cam').onclick = e => {
      if (!callState || !callState.stream) return;
      const t = callState.stream.getVideoTracks()[0]; if (!t) return;
      t.enabled = !t.enabled; e.currentTarget.innerHTML = icon(t.enabled ? 'camera' : 'cameraOff'); const lb = document.getElementById('call-cam-label'); if (lb) lb.textContent = t.enabled ? 'الكاميرا' : 'الكاميرا مقفولة';
    };
  }
  let bn = document.getElementById('call-incoming');
  if (!bn) {
    bn = document.createElement('div');
    bn.id = 'call-incoming'; bn.className = 'call-incoming'; bn.style.display = 'none';
    document.body.appendChild(bn);
  }
  return { ov, bn };
}

function renderCallSpeaker() {
  const btn = document.getElementById('call-speaker');
  const lb = document.getElementById('call-speaker-label');
  if (btn) {
    btn.innerHTML = icon(callSpeakerOn ? 'speaker' : 'speakerOff');
    btn.classList.toggle('on', callSpeakerOn);
    btn.setAttribute('aria-pressed', callSpeakerOn ? 'true' : 'false');
    btn.setAttribute('aria-label', callSpeakerOn ? 'إيقاف الاسبيكر' : 'تشغيل الاسبيكر');
    btn.title = callSpeakerOn ? 'الاسبيكر شغال — دوس عشان تقفله' : 'الاسبيكر';
  }
  if (lb) lb.textContent = callSpeakerOn ? 'اسبيكر شغال' : 'الاسبيكر';
}
// v56: تطبيق اختيار الاسبيكر — جوه التطبيق المثبت بنستخدم AudioManager الأصلي،
// وفي المتصفح بنجرّب setSinkId على عنصر الصوت/الفيديو البعيد لو متاح.
async function applyCallSpeaker(on) {
  const native = window.Zar3aNative;
  if (native && typeof native.setSpeakerphone === 'function') {
    let ok = false;
    try { ok = native.setSpeakerphone(!!on); } catch (e) { ok = false; }
    if (ok === false && on) {
      // إعادة محاولة بعد لحظة: وضع الصوت في أندرويد أحيانًا يحتاج المكالمة تستقر
      await new Promise(r=>setTimeout(r,350));
      try { ok = native.setSpeakerphone(true); } catch (e) {}
    }
    if (ok === false) throw new Error(IN_APP ? 'حدّث تطبيق زرعة من رابط التحميل عشان الاسبيكر يشتغل على موبايلك' : 'مش قادر أشغّل الاسبيكر على الموبايل ده');
    return true;
  }
  if (IN_APP) throw new Error('حدّث تطبيق زرعة من رابط التحميل عشان الاسبيكر يشتغل على موبايلك');
  const el = document.getElementById(callState && callState.video ? 'call-remote' : 'call-remote-audio');
  if (el && typeof el.setSinkId === 'function' && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    const outs = devices.filter(d => d.kind === 'audiooutput');
    const pick = on
      ? outs.find(d => /speaker|loud|مكبر|اسبيكر/i.test(d.label || ''))
      : outs.find(d => /earpiece|receiver|سماعة الأذن/i.test(d.label || '')) || outs.find(d => d.deviceId === 'default');
    if (pick) { await el.setSinkId(pick.deviceId); return true; }
    if (!on && outs.length) { await el.setSinkId(''); return true; }
  }
  if (on) throw new Error('المتصفح ده مش بيدعم تشغيل الاسبيكر من الصفحة، جرّب من تطبيق زرعة المثبت');
  return true;
}
async function toggleCallSpeaker() {
  const next = !callSpeakerOn;
  try {
    await applyCallSpeaker(next);
    callSpeakerOn = next;
    renderCallSpeaker();
    toast(next ? 'الاسبيكر شغال 🔊' : 'الاسبيكر اتقفل');
    if (callState) playRemote(false);
  } catch (e) {
    renderCallSpeaker();
    toast(e.message || 'مش قادر أبدّل الاسبيكر، جرّب تاني');
  }
}
function resetCallSpeaker() {
  callSpeakerOn = false;
  try {
    const native = window.Zar3aNative;
    if (native && typeof native.resetSpeakerphone === 'function') native.resetSpeakerphone();
    else if (native && typeof native.setSpeakerphone === 'function') native.setSpeakerphone(false);
  } catch (e) {}
  renderCallSpeaker();
}
function setCallStatus(t) { const el = document.getElementById('call-status'); if (el) el.textContent = t; }
function formatCallDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
  return [h, m, sec].map(n => String(n).padStart(2, '0')).join(':');
}
function renderCallTimer() {
  const el = document.getElementById('call-timer');
  if (!el || !callConnectedAt) return;
  el.textContent = formatCallDuration(Date.now() - callConnectedAt);
  el.style.display = 'inline-flex';
}
function startCallTimer() {
  if (!callConnectedAt) callConnectedAt = Date.now();
  renderCallTimer();
  if (!callTimer) callTimer = setInterval(renderCallTimer, 250);
}
function stopCallTimer(reset) {
  if (callTimer) { clearInterval(callTimer); callTimer = null; }
  if (reset) {
    callConnectedAt = 0;
    const el = document.getElementById('call-timer');
    if (el) { el.textContent = '00:00:00'; el.style.display = 'none'; }
  }
}
function setCallAvatar(name, photo, video) {
  const av = document.getElementById('call-avatar');
  const badge = document.getElementById('call-kind-badge');
  if (!av) return;
  const initial = esc(String(name || '؟').trim().charAt(0) || '؟');
  av.innerHTML = photo ? `<img src="${esc(photo)}" alt="صورة ${esc(name || '')}">` : `<span class="call-avatar-initial">${initial}</span>`;
  av.classList.toggle('has-photo', !!photo);
  if (badge) badge.innerHTML = icon(video ? 'video' : 'phone', 'sm');
}
function showCallUI(title, status, video, photo) {
  const { ov } = callEls();
  ov.style.display = 'flex';
  stopCallTimer(true);
  ov.classList.toggle('is-video', !!video);
  ov.classList.toggle('is-voice', !video);
  ov.classList.remove('connected');
  ov.classList.add('ringing');
  ov.querySelector('#call-title').textContent = title;
  ov.querySelector('#call-status').textContent = status;
  const wrap = ov.querySelector('#call-avatar-wrap');
  wrap.style.display = 'grid';
  setCallAvatar(title, photo || (callState && callState.peerPhoto) || '', video);
  ov.querySelector('#call-local').style.display = video ? 'block' : 'none';
  ov.querySelector('#call-cam-wrap').style.display = video ? '' : 'none';
  const rv = ov.querySelector('#call-remote');
  rv.removeAttribute('controls'); rv.controls = false; rv.muted = true;
  // v53: مكالمة الصوت مفيهاش عنصر فيديو ظاهر أصلًا (كان بيطلع علامة تشغيل عملاقة)،
  // والصوت بيشتغل من عنصر <audio> مخفي. الفيديو يظهر بس لما صورة الطرف التاني توصل.
  rv.style.display = 'none'; rv.style.visibility = 'hidden'; rv.style.opacity = '0';
  const tap = ov.querySelector('#call-tap'); if (tap) tap.style.display = 'none';
  ov.querySelector('#call-mute').innerHTML = icon('micOff');
  ov.querySelector('#call-cam').innerHTML = icon('camera');
  const ml = ov.querySelector('#call-mute-label'); if (ml) ml.textContent = 'كتم';
  const cl = ov.querySelector('#call-cam-label'); if (cl) cl.textContent = 'الكاميرا';
  // v56: الفيديو يبدأ بالاسبيكر شغال، والصوت يبدأ على سماعة الأذن — والمستخدم يبدّل براحته
  callSpeakerOn = true; // v62: الاسبيكر شغال افتراضيًا صوت وفيديو عشان الطرفين يسمعوا
  renderCallSpeaker();
  applyCallSpeaker(callSpeakerOn).catch(() => { /* سيب الحالة شغالة؛ المستخدم يقدر يبدّل، ومفيش تحذير متصفح جوه التطبيق */ });
}
function markCallConnected() {
  if (!callState) return;
  stopRinging();
  const ov = document.getElementById('call-overlay');
  if (ov) { ov.classList.remove('ringing'); ov.classList.add('connected'); }
  callState.connected = true;
  setCallStatus('متصل ✅');
  startCallTimer();
}
function playRemote(fromTap) {
  if (!callState) return;
  const remoteAudio = document.getElementById('call-remote-audio');
  if (remoteAudio && callState.remoteStream) {
    if (remoteAudio.srcObject !== callState.remoteStream) remoteAudio.srcObject = callState.remoteStream;
    remoteAudio.muted = false; remoteAudio.volume = 1;
    remoteAudio.play().catch(()=>{});
  }
  const v = document.getElementById(callState.video ? 'call-remote' : 'call-remote-audio');
  if (!v || !v.srcObject) return;
  if (callState.video) {
    v.controls = false; v.style.display = 'block'; v.style.visibility = 'visible'; v.style.opacity = '1';
  } else {
    const rv = document.getElementById('call-remote');
    if (rv) { rv.style.display = 'none'; rv.style.visibility = 'hidden'; rv.style.opacity = '0'; }
  }
  const p = v.play();
  const ok = () => { if (!callState.video) v.muted = false; const tap = document.getElementById('call-tap'); if (tap) tap.style.display = 'none'; };
  if (p && p.catch) p.then(ok).catch(() => {
    // autoplay blocked: keep muted picture if possible, show tap-to-play
    v.muted = true;
    const p2 = v.play();
    if (p2 && p2.catch) p2.catch(() => {});
    const tap = document.getElementById('call-tap'); if (tap) tap.style.display = 'block';
    if (fromTap) { v.muted = false; const p3 = v.play(); if (p3 && p3.catch) p3.catch(() => {}); }
  }); else ok();
}
function playRingTone(freq, at, dur, gainPeak, type) {
  if (!audioCtx || audioCtx.state !== 'running') return;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gainPeak, at + 0.035);
  g.gain.setValueAtTime(gainPeak, Math.max(at + 0.04, at + dur - 0.09));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(audioCtx.destination);
  ringNodes.push(o);
  o.onended = () => { ringNodes = ringNodes.filter(x => x !== o); };
  o.start(at); o.stop(at + dur + 0.03);
}
function ringBeep(kind) {
  const mode = kind || ringKind || 'incoming';
  if (navigator.vibrate) navigator.vibrate(mode === 'incoming' ? [220,120,220,120,420,900] : [140,900,140]);
  if (mode === 'incoming') return; // v88: الرنة المختارة شغالة loop في startRinging
  unlockAudio().then(() => {
    if (!audioCtx || audioCtx.state !== 'running' || !ringKind) return;
    const t = audioCtx.currentTime + 0.03;
    // رنة صادر ناعمة قصيرة
    playRingTone(659.25, t, 0.55, 0.055, 'sine');
    playRingTone(523.25, t + 0.62, 0.55, 0.05, 'sine');
  }).catch(() => {});
}
function startRinging(kind, onTimeout) {
  stopRinging();
  stopSoundPreview();
  ringKind = kind;
  if (kind === 'incoming') {
    ringAudio = new Audio('/sounds/ring-' + callRingtoneId() + '.wav?v=90');
    ringAudio.loop = true; ringAudio.preload = 'auto'; ringAudio.volume = 1;
    ringAudio.play().catch(() => {});
  }
  ringBeep(kind);
  ringTimer = setInterval(() => ringBeep(kind), kind === 'incoming' ? 2600 : 2400);
  ringTimeout = setTimeout(() => {
    stopRinging();
    if (onTimeout) onTimeout();
  }, 60000);
}
function stopRinging() {
  if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
  if (ringTimeout) { clearTimeout(ringTimeout); ringTimeout = null; }
  ringKind = null;
  if (ringAudio) { try { ringAudio.pause(); ringAudio.currentTime = 0; } catch (e) {} ringAudio = null; }
  for (const o of ringNodes.splice(0)) { try { o.stop(); } catch (e) {} try { o.disconnect(); } catch (e) {} }
  if (navigator.vibrate) navigator.vibrate(0);
}
function hideIncoming() { stopRinging(); incomingCall = null; const { bn } = callEls(); bn.style.display = 'none'; }
function showIncoming(call) {
  incomingCall = call;
  const { bn } = callEls();
  const peer = call.peer || {};
  const initial = esc(String(peer.name || peer.username || '؟').trim().charAt(0) || '؟');
  bn.className = 'call-incoming ringing ' + (call.video ? 'is-video' : 'is-voice');
  bn.innerHTML = `<div class="incoming-main">
      <span class="incoming-avatar-wrap"><span class="incoming-ring"></span><span class="incoming-avatar">${peer.photo ? `<img src="${esc(peer.photo)}" alt="صورة ${esc(peer.name || '')}">` : `<span>${initial}</span>`}</span><span class="incoming-kind">${icon(call.video ? 'video' : 'phone', 'sm')}</span></span>
      <span class="incoming-copy"><small>${call.video ? 'مكالمة فيديو واردة' : 'مكالمة صوت واردة'}</small><b>${esc(peer.name || peer.username || '')}</b><span dir="ltr">@${esc(peer.username || '')}</span></span>
    </div>
    <div class="incoming-actions">
      <span class="call-btn-wrap"><button class="icon-btn call-ctl ib-reject" id="call-reject" title="ارفض" aria-label="ارفض المكالمة">${icon('phone')}</button><span>ارفض</span></span>
      <span class="call-btn-wrap"><button class="icon-btn call-ctl ib-accept" id="call-accept" title="رد" aria-label="رد على المكالمة">${icon(call.video ? 'video' : 'phone')}</button><span>رد</span></span>
    </div>`;
  bn.style.display = 'block';
  bn.querySelector('#call-accept').onclick = acceptCall;
  bn.querySelector('#call-reject').onclick = async () => {
    const id = incomingCall && incomingCall.id; hideIncoming();
    if (id) api('/api/call/signal', { method: 'POST', body: { callId: id, type: 'reject', signalId: clientUid72('sig') } }).catch(() => {});
  };
  startRinging('incoming', () => { if (incomingCall && incomingCall.id === call.id) hideIncoming(); });
}
async function getCallMedia(video) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    throw new Error('المتصفح ده مش بيدعم المكالمات، جرّب Chrome على الموبايل');
  try {
    return await getZar3aUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: video ? { facingMode: 'user', width: { ideal: 640, max: 640 }, height: { ideal: 480, max: 480 }, frameRate: { ideal: 24, max: 24 } } : false
    }, video ? 'مكالمة الفيديو' : 'المكالمة الصوتية');
  } catch (e) {
    if (e && e.name === 'Zar3aPermissionCancelled') throw new Error('المكالمة اتلغت');
    throw new Error('مش قادر أوصل للمايك' + (video ? '/الكاميرا' : '') + '، ' + permHint(video ? 'الكاميرا والمايك' : 'المايك'));
  }
}
// v72 ICE: authenticated server endpoint returns short-lived TURN credentials
// (Metered account if configured, otherwise Open Relay static-auth). The old
// shared openrelayproject username/password no longer allocates reliably.
let iceCache72 = null, iceCacheAt72 = 0;
async function fallbackIce72() {
  const stun = [{ urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302','stun:stun.cloudflare.com:3478'] }];
  try {
    const username = Math.floor(Date.now()/1000) + 6*3600 + ':zar3a';
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode('openrelayprojectsecret'),
      { name:'HMAC', hash:'SHA-1' }, false, ['sign']);
    const sig = await crypto.subtle.sign('HMAC', key, enc.encode(username));
    const credential = btoa(String.fromCharCode(...new Uint8Array(sig)));
    return [...stun, { urls:[
      'turn:staticauth.openrelay.metered.ca:80?transport=udp',
      'turn:staticauth.openrelay.metered.ca:80?transport=tcp',
      'turn:staticauth.openrelay.metered.ca:443?transport=tcp',
      'turns:staticauth.openrelay.metered.ca:443?transport=tcp'
    ], username, credential }];
  } catch (e) { return stun; }
}
async function getIceServers72() {
  if (iceCache72 && Date.now() - iceCacheAt72 < 30*60e3) return iceCache72;
  try {
    const d = await api('/api/call/ice', { timeout: 8000 });
    if (Array.isArray(d.iceServers) && d.iceServers.length) {
      iceCache72 = d.iceServers; iceCacheAt72 = Date.now(); return iceCache72;
    }
  } catch (e) {}
  iceCache72 = await fallbackIce72(); iceCacheAt72 = Date.now();
  return iceCache72;
}
let callDiagTimer = null;
function startCallDiagnostics() {
  if (callDiagTimer || !callState || !callState.pc) return;
  let lastBytes = 0, silentRounds = 0;
  callDiagTimer = setInterval(async () => {
    if (!callState || !callState.pc) { clearInterval(callDiagTimer); callDiagTimer = null; return; }
    try {
      const stats = await callState.pc.getStats();
      let inbound = 0, outbound = 0, pair = null, localType = '', remoteType = '';
      stats.forEach(r => {
        if (r.type === 'inbound-rtp' && r.kind === 'audio') inbound += r.bytesReceived || 0;
        if (r.type === 'outbound-rtp' && r.kind === 'audio') outbound += r.bytesSent || 0;
        if (r.type === 'candidate-pair' && (r.selected || r.nominated) && r.state === 'succeeded') pair = r;
      });
      if (pair) {
        const l = stats.get(pair.localCandidateId), rem = stats.get(pair.remoteCandidateId);
        localType = l?.candidateType || ''; remoteType = rem?.candidateType || '';
      }
      callState.diag = { ice: callState.pc.iceConnectionState, conn: callState.pc.connectionState,
        localType, remoteType, inbound, outbound, at: Date.now() };
      console.info('[zar3a call]', callState.diag);
      if (callState.connected && inbound <= lastBytes) silentRounds++; else silentRounds = 0;
      lastBytes = inbound;
      if (silentRounds >= 3) {
        silentRounds = 0;
        setCallStatus('الصوت مش واصل… بنحاول نوصل تاني');
        playRemote(false);
        if (callState.isCaller) iceRestart(); else sendCallSignal('restart', null);
      }
    } catch (e) {}
  }, 3000);
}
function makePeer(iceServers) {
  const pc = new RTCPeerConnection({ iceServers: iceServers || [{ urls:'stun:stun.l.google.com:19302' }], iceCandidatePoolSize: 6, bundlePolicy:'max-bundle', rtcpMuxPolicy:'require', iceTransportPolicy:'all' });
  pc.ontrack = e => {
    if (!callState) return;
    if (!callState.remoteStream) callState.remoteStream = new MediaStream();
    const stream = (e.streams && e.streams[0]) || callState.remoteStream;
    if (stream !== callState.remoteStream) callState.remoteStream = stream;
    if (e.track && !callState.remoteStream.getTracks().includes(e.track)) callState.remoteStream.addTrack(e.track);
    if (e.track) { e.track.enabled = true; e.track.onunmute = () => playRemote(false); }
    // الصوت دايمًا من عنصر audio مستقل حتى في الفيديو، عشان ما يضيعش مع كتم الفيديو
    const av = document.getElementById('call-remote-audio');
    if (av && av.srcObject !== callState.remoteStream) av.srcObject = callState.remoteStream;
    if (av) { av.muted = false; av.volume = 1; av.play().catch(()=>{}); }
    const v = document.getElementById(callState.video ? 'call-remote' : 'call-remote-audio');
    if (v) {
      if (v.srcObject !== callState.remoteStream) v.srcObject = callState.remoteStream;
      if (callState.video) { v.controls = false; v.muted = true; }
      playRemote(false);
    }
    startCallDiagnostics();
    if (['connected','completed'].includes(pc.iceConnectionState)) markCallConnected();
    if (callState.video && e.track && e.track.kind === 'video') {
      const av = document.getElementById('call-avatar-wrap'); if (av) av.style.display = 'none';
    } else if (!callState.video) {
      const av = document.getElementById('call-avatar-wrap'); if (av) av.style.display = 'grid';
    }
  };
  pc.onicecandidate = e => {
    if (!e.candidate || !callState) return;
    const cand = e.candidate.toJSON ? e.candidate.toJSON() : e.candidate;
    if (callState.id) sendCallSignal('ice', cand); else callState.localIce.push(cand);
  };
  pc.oniceconnectionstatechange = () => {
    if (!callState || callState.pc !== pc) return;
    if (['connected', 'completed'].includes(pc.iceConnectionState)) {
      markCallConnected(); playRemote(false);
    } else if (pc.iceConnectionState === 'disconnected') {
      setCallStatus('الاتصال بيقطع… بنحاول نوصل تاني');
      clearTimeout(callState.restartTimer);
      callState.restartTimer = setTimeout(() => {
        if (callState && callState.isCaller) iceRestart();
        else if (callState) sendCallSignal('restart', null);
      }, 2500);
    } else if (pc.iceConnectionState === 'failed') {
      setCallStatus('بنحاول نوصل تاني…');
      if (callState.isCaller) iceRestart(); else sendCallSignal('restart', null);
    }
  };
  pc.onconnectionstatechange = () => {
    if (!callState || callState.pc !== pc) return;
    if (pc.connectionState === 'connected') { markCallConnected(); playRemote(false); }
    else if (pc.connectionState === 'connecting' && !callState.connected) setCallStatus('بيتصل…');
    else if (pc.connectionState === 'failed') { setCallStatus('بنحاول نوصل تاني…');
      if (callState.isCaller) iceRestart(); else sendCallSignal('restart', null); }
    else if (pc.connectionState === 'disconnected') setCallStatus('الاتصال بيقطع…');
  };
  return pc;
}
async function iceRestart() {
  if (!callState || !callState.pc || !callState.id || callState.makingOffer) return;
  // Only the caller restarts to avoid both sides offering at once (glare);
  // the callee answers the restart offer in handleCallSignal.
  if (!callState.isCaller) return;
  try {
    callState.makingOffer = true;
    const offer = await callState.pc.createOffer({ iceRestart: true });
    await callState.pc.setLocalDescription(offer);
    await sendCallSignal('offer', { type: 'offer', sdp: offer.sdp });
  } catch (e) {} finally { if (callState) callState.makingOffer = false; }
}
function tuneSenders(pc) {
  try {
    for (const sender of pc.getSenders()) {
      if (!sender.track || sender.track.kind !== 'video') continue;
      const params = sender.getParameters();
      if (!params.encodings || !params.encodings.length) params.encodings = [{}];
      params.encodings[0].maxBitrate = 400000; // weak 3G friendly
      params.encodings[0].maxFramerate = 24;
      sender.setParameters(params).catch(() => {});
    }
  } catch (e) {}
}
async function sendCallSignal(type, data) {
  if (!callState || !callState.id) return false;
  const callId = callState.id, signalId = clientUid72('sig');
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await api('/api/call/signal', { method:'POST', timeout:15000,
        body:{ callId, type, data, signalId } });
      return true;
    } catch (e) { await new Promise(r => setTimeout(r, 700 * (attempt + 1))); }
  }
  return false;
}
async function flushIce() {
  if (!callState) return;
  for (const c of callState.localIce.splice(0)) await sendCallSignal('ice', c);
  if (callState.pc && callState.pc.remoteDescription) {
    for (const c of callState.pendingIce.splice(0)) {
      try { await callState.pc.addIceCandidate(c); } catch (e) {}
    }
  }
}
async function drainPendingSignals(callId) {
  const queued = pendingCallSignals.get(callId) || [];
  pendingCallSignals.delete(callId);
  for (const sig of queued) await handleCallSignal({ id: callId }, sig, true);
}
function cleanupCall(statusMsg) {
  if (callDiagTimer) { clearInterval(callDiagTimer); callDiagTimer = null; }
  stopRinging();
  resetCallSpeaker(); // v56: رجّع صوت الموبايل لطبيعته بعد المكالمة
  stopCallTimer(false); // العدّاد يقف على آخر مدة لحد ما الشاشة تقفل
  if (callState) {
    clearTimeout(callState.restartTimer);
    if (callState.id) pendingCallSignals.delete(callState.id);
    try { callState.pc && callState.pc.close(); } catch (e) {}
    if (callState.stream) callState.stream.getTracks().forEach(t => t.stop());
    callState = null;
  }
  const { ov } = callEls();
  ov.classList.remove('ringing', 'connected');
  const remote = ov.querySelector('#call-remote'), remoteAudio = ov.querySelector('#call-remote-audio'), local = ov.querySelector('#call-local');
  if (remote) { remote.srcObject = null; remote.style.display = 'none'; remote.style.visibility = 'hidden'; remote.style.opacity = '0'; }
  if (remoteAudio) remoteAudio.srcObject = null;
  const tap = ov.querySelector('#call-tap'); if (tap) tap.style.display = 'none';
  if (local) local.srcObject = null;
  if (statusMsg) { setCallStatus(statusMsg); setTimeout(() => { if (!callState) { ov.style.display = 'none'; stopCallTimer(true); } }, 1600); }
  else { ov.style.display = 'none'; stopCallTimer(true); }
}
async function endCall(notifyPeer) {
  const id = callState && callState.id;
  cleanupCall('المكالمة خلصت');
  if (notifyPeer && id) api('/api/call/signal', { method: 'POST', body: { callId: id, type: 'end', signalId: clientUid72('sig') } }).catch(() => {});
}
async function startCall(username, video, peerName, peerPhoto) {
  if (callState) { toast('في مكالمة شغالة أصلًا'); return; }
  let stream;
  try { stream = await getCallMedia(video); } catch (e) { if (e.message !== 'المكالمة اتلغت') toast(e.message); return; }
  callState = { id: null, peer: username, peerName: peerName || username, peerPhoto: peerPhoto || '', video, pc: null, stream, pendingIce: [], localIce: [], isCaller: true, polite: String((ME && ME.username) || '') < String(username), makingOffer: false, remoteStream: null, connected: false };
  showCallUI(callState.peerName, 'بيرن… (المكالمة بترن والتطبيق مفتوح، ولو مقفول هيوصله إشعار يفتح زرعة)', video, callState.peerPhoto);
  startRinging('outgoing', () => { if (callState && callState.isCaller && !callState.connected) cleanupCall('مفيش رد'); });
  if (!callState.peerPhoto) api('/api/users/' + encodeURIComponent(username) + '/profile').then(d => {
    const pr = d.profile || {};
    if (callState && callState.peer === username && pr.photo) { callState.peerPhoto = pr.photo; setCallAvatar(callState.peerName, pr.photo, video); }
  }).catch(() => {});
  const lv1 = document.getElementById('call-local'); lv1.srcObject = stream; lv1.play().catch(() => {});
  try {
    callState.pc = makePeer(await getIceServers72());
    stream.getTracks().forEach(t => { t.enabled = true; callState.pc.addTrack(t, stream); });
    tuneSenders(callState.pc);
    callState.makingOffer = true;
    const offer = await callState.pc.createOffer();
    callState.makingOffer = false;
    await callState.pc.setLocalDescription(offer);
    const clientCallId = clientUid72('call');
    let d = null, startErr = null;
    for (let attempt = 0; attempt < 4 && !d; attempt++) {
      try { d = await api('/api/call/start', { method:'POST', timeout:20000,
        body:{ username, video, clientCallId, offer:{ type:'offer', sdp:offer.sdp } } }); }
      catch (e) { startErr = e; await new Promise(r => setTimeout(r, 800 * (attempt + 1))); }
    }
    if (!d) throw startErr || new Error('المكالمة ما بدأتش، جرّب تاني');
    if (!callState) return; // user ended while starting
    callState.id = d.callId;
    await flushIce();
    await drainPendingSignals(callState.id);
  } catch (e) { cleanupCall(); toast(e.message || 'المكالمة ما بدأتش، جرّب تاني'); }
}
async function acceptCall() {
  if (!incomingCall || callState) return;
  const call = incomingCall; hideIncoming();
  let stream;
  try { stream = await getCallMedia(call.video); }
  catch (e) {
    if (e.message !== 'المكالمة اتلغت') toast(e.message);
    api('/api/call/signal', { method: 'POST', body: { callId: call.id, type: 'reject', signalId: clientUid72('sig') } }).catch(() => {});
    return;
  }
  callState = { id: call.id, peer: call.peer && call.peer.username, peerName: call.peer ? call.peer.name : '', peerPhoto: call.peer ? (call.peer.photo || '') : '', video: call.video, pc: null, stream, pendingIce: [], localIce: [], isCaller: false, polite: String((ME && ME.username) || '') < String(call.peer && call.peer.username || ''), makingOffer: false, remoteStream: null, connected: false };
  showCallUI(callState.peerName, 'بيتصل…', call.video, callState.peerPhoto);
  const lv2 = document.getElementById('call-local'); lv2.srcObject = stream; lv2.play().catch(() => {});
  try {
    callState.pc = makePeer(await getIceServers72());
    stream.getTracks().forEach(t => { t.enabled = true; callState.pc.addTrack(t, stream); });
    tuneSenders(callState.pc);
    await callState.pc.setRemoteDescription(call.offer);
    await flushIce(); // ICE that arrived while ringing, queued in pendingIce
    const answer = await callState.pc.createAnswer();
    await callState.pc.setLocalDescription(answer);
    await sendCallSignal('answer', { type: 'answer', sdp: answer.sdp });
    await flushIce();
    await drainPendingSignals(callState.id);
  } catch (e) { cleanupCall(); toast('مش قادر أرد على المكالمة، جرّب تاني'); }
}
async function handleCallSignal(call, sig, fromQueue) {
  if (processedSignals.has(sig.id)) return;
  // CRITICAL: signals (especially ICE) can arrive while the phone is still
  // ringing, before callState exists. Queue them — marking them processed
  // here used to throw away every ICE candidate and the remote never connected.
  if (!callState || callState.id !== call.id) {
    if (!fromQueue) {
      const q = pendingCallSignals.get(call.id) || [];
      if (!q.some(x => x.id === sig.id)) q.push(sig);
      pendingCallSignals.set(call.id, q.slice(-100));
    }
    return;
  }
  processedSignals.add(sig.id);
  if (processedSignals.size > 500) processedSignals.clear();
  try {
    if (sig.type === 'answer' && sig.data) {
      if (callState.pc.signalingState === 'have-local-offer') {
        await callState.pc.setRemoteDescription(sig.data);
        stopRinging(); document.getElementById('call-overlay')?.classList.remove('ringing');
        setCallStatus('بيتصل…'); await flushIce();
      }
    } else if (sig.type === 'offer' && sig.data) {
      // ICE-restart / renegotiation offer from the peer. Glare: if we also
      // have a local offer out, the polite side rolls back and answers.
      const collision = callState.makingOffer || callState.pc.signalingState !== 'stable';
      if (collision && !callState.polite) return; // impolite side ignores, peer will answer ours
      if (collision) { try { await callState.pc.setLocalDescription({ type: 'rollback' }); } catch (e) {} }
      await callState.pc.setRemoteDescription(sig.data);
      await flushIce();
      const answer = await callState.pc.createAnswer();
      await callState.pc.setLocalDescription(answer);
      await sendCallSignal('answer', { type: 'answer', sdp: answer.sdp });
      await flushIce();
    } else if (sig.type === 'ice' && sig.data) {
      if (callState.pc && callState.pc.remoteDescription) {
        try { await callState.pc.addIceCandidate(sig.data); } catch (e) {}
      } else callState.pendingIce.push(sig.data);
    } else if (sig.type === 'restart') { if (callState.isCaller) await iceRestart(); }
    else if (sig.type === 'reject') cleanupCall('المكالمة اترفضت');
    else if (sig.type === 'end') cleanupCall('المكالمة خلصت');
  } catch (e) {}
}
async function pollCalls() {
  if (!ME || callPollBusy) return;
  callPollBusy = true;
  try {
    const d = await api('/api/call/poll?since=' + callPollSince);
    callPollSince = Math.max(0, (d.serverTime || Date.now()) - 5000); // overlap, deduped by signal id
    for (const call of d.calls || []) {
      // Glare: both called each other at once. Polite side (smaller username)
      // drops its outgoing call and answers the incoming one; impolite keeps
      // its call and rejects the incoming, so exactly one call survives.
      if (call.incoming && call.status === 'ringing' && callState && callState.isCaller &&
          callState.peer === (call.peer && call.peer.username) && callState.id !== call.id) {
        if (callState.polite) {
          const oldId = callState.id;
          if (oldId) api('/api/call/signal', { method: 'POST', body: { callId: oldId, type: 'end', signalId: clientUid72('sig') } }).catch(() => {});
          cleanupCall();
          showIncoming(call);
        } else {
          api('/api/call/signal', { method: 'POST', body: { callId: call.id, type: 'reject', signalId: clientUid72('sig') } }).catch(() => {});
        }
      } else if (call.incoming && call.status === 'ringing' && !callState &&
          (!incomingCall || incomingCall.id !== call.id)) showIncoming(call);
      if (incomingCall && incomingCall.id === call.id && call.status !== 'ringing') hideIncoming();
      for (const sig of call.signals || []) await handleCallSignal(call, sig);
      if (callState && callState.id === call.id && ['rejected', 'ended', 'missed'].includes(call.status))
        cleanupCall(call.status === 'rejected' ? 'المكالمة اترفضت' : call.status === 'missed' ? 'مفيش رد' : 'المكالمة خلصت');
    }
  } catch (e) {} finally { callPollBusy = false; }
}
function startCallPolling() {
  if (callPollTimer) return;
  pollCalls();
  callPollTimer = setInterval(pollCalls, 1000); // 1s: ICE/answer must not wait
}


// الأصدقاء
SECTIONS.friends = async function (opts) {
  const chatOnly = !!(opts && opts.openUsername);
  if (chatOnly) {
    section(`<button class="btn ghost small" id="msg-back">→ رجوع للرسايل</button><div id="fr-chat"></div>`);
    $('#back').style.display = 'none';
    $('#msg-back').onclick = () => SECTIONS.messages();
  } else section(`
    <div class="fr-top">
      <div class="fr-title-row"><h1 class="fr-title">أصدقائي</h1><span class="fr-count" id="fr-count">٠ صديق</span></div>
      <div class="fr-seg" id="fr-seg" role="tablist">
        <button type="button" class="fr-seg-btn on" role="tab" aria-selected="true" data-fr-tab="all">الكل <i data-fr-c="all">0</i></button>
        <button type="button" class="fr-seg-btn" role="tab" aria-selected="false" data-fr-tab="near">قريب مني <i data-fr-c="near">0</i></button>
        <button type="button" class="fr-seg-btn" role="tab" aria-selected="false" data-fr-tab="online">أونلاين <i data-fr-c="online">0</i></button>
      </div>
    </div>
    <div id="fr-nearby"></div>
    <div id="fr-incoming"></div>
    <div id="fr-list"></div>
    <div id="fr-search">
      <div class="fr-sec"><b>ابحث عن صديق</b><span>باليوزر أو الاسم</span></div>
      <div class="fr-search-card">
        <div class="flex"><input id="fr-q" placeholder="ابحث باليوزر أو الاسم" style="flex:2">
        <button class="btn small" id="fr-go">ابحث</button></div>
        <div id="fr-results"></div>
      </div>
    </div>
    <div id="fr-sugg"></div>
    <div id="fr-gov"></div>
    <div id="fr-chat"></div>`);

  // ---------- حالة القسم + الرسم (تصميم التبويبات) ----------
  const frState = { friends: [], incoming: [], outgoing: [], blocked: [], near: { enabled: false, users: [] }, tab: 'all',
    sort: (() => { try { const v = localStorage.getItem('zar3a_friends_sort'); return ['new','old','az'].includes(v) ? v : 'new'; } catch (e) { return 'new'; } })() };
  const arNum = n => Number(n || 0).toLocaleString('ar-EG');
  const frDate = d => { try { return d ? new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d)) : ''; } catch (e) { return ''; } };
  const frDist = km => (km == null ? '' : km < 1 ? 'أقل من ١ كم منك' : 'على بعد ' + arNum(Math.round(km)) + ' كم منك');
  const frAva = (u, cls) => `<span class="fr-ava ${cls || ''}">${u.photo
      ? `<img src="${esc(u.photo)}" alt="">`
      : `<b>${esc(String(u.name || u.username || '؟').trim().charAt(0) || '؟')}</b>`}${u.online ? '<i class="fr-on" aria-hidden="true"></i>' : ''}</span>`;
  const frMeta = u => [roleLabel(u), u.specialisation, u.governorate].filter(Boolean).join(' · ');
  const frBubble = '<svg class="fr-bubble" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.9 3 2.8 6.4 2.8 10.6c0 2.4 1.4 4.5 3.6 5.9-.2 1.3-.8 2.6-1.8 3.6-.2.2 0 .6.3.6 2 0 3.8-.7 5.2-1.7 1.2.3 2.5.5 3.9.5 5.1 0 9.2-3.4 9.2-7.6S17.1 3 12 3z"/></svg>';
  const frChatBtn = u => `<button type="button" class="fr-chat" data-fr-chat="${esc(u.username)}" data-fr-chat-name="${esc(u.name)}">${frBubble} شات</button>`;
  const frRow = (u, act, opts2) => `<div class="fr-row">
      ${profileLink(u, frAva(u))}
      <span class="fr-main">
        ${profileLink(u, `<b class="fr-name">${esc(u.name)}${founderBadge(u)}</b>`)}
        <span class="fr-user" dir="ltr">@${esc(u.username)}</span>
        ${u.distanceKm != null ? `<span class="fr-since">📍 ${esc(frDist(u.distanceKm))}</span>`
          : u.since ? `<span class="fr-since">أصدقاء من ${esc(frDate(u.since))}</span>` : ''}
      </span>
      <span class="fr-acts">${act || ''}${(!opts2 || opts2.dots !== false)
        ? `<button type="button" class="fr-dots" data-fr-more="${esc(u.username)}" aria-label="خيارات ${esc(u.name)}" aria-haspopup="dialog">⋯</button>` : ''}</span>
    </div>`;
  const frNearAct = u => u.status === 'friend' ? frChatBtn(u)
    : u.status === 'pending_sent' ? '<button type="button" class="fr-chat" disabled>اتبعت ✓</button>'
    : u.status === 'pending_received'
      ? `<button type="button" class="fr-chat" data-near-acc="${esc(u.username)}">اقبل</button>
         <button type="button" class="fr-dots" data-near-rej="${esc(u.username)}" aria-label="ارفض">✕</button>`
      : `<button type="button" class="fr-chat" data-near-add="${esc(u.username)}">➕ طلب صداقة</button>`;

  // ورقة خيارات الصديق (⋯)
  let frSheet = null, frSheetUnreg = null;
  const closeFriendSheet = () => {
    if (frSheetUnreg) { frSheetUnreg(); frSheetUnreg = null; }
    if (!frSheet) return;
    frSheet.remove(); frSheet = null;
    document.body.classList.remove('fr-sheet-open');
  };
  const openFriendSheet = u => {
    closeFriendSheet();
    const ov = document.createElement('div');
    ov.className = 'fr-sheet-ov';
    ov.innerHTML = `<div class="fr-sheet" role="dialog" aria-modal="true" aria-label="خيارات الصديق">
      <span class="fr-sheet-grip" aria-hidden="true"></span>
      <div class="fr-sheet-hint">خيارات الصديق</div>
      <div class="fr-sheet-head">${frAva(u, 'fr-sheet-ava')}
        <span class="fr-sheet-main"><b>${esc(u.name)}${founderBadge(u)}</b>
        <span dir="ltr">@${esc(u.username)}${u.since ? ' · أصدقاء من ' + esc(frDate(u.since)) : ''}</span></span></div>
      <div class="fr-sheet-rows">
        <button type="button" class="fr-sheet-row" data-sheet="chat"><span class="fr-sheet-ic">${frBubble}</span><b>شات</b></button>
        <button type="button" class="fr-sheet-row" data-sheet="heart"><span class="fr-sheet-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.3s-7.4-4.6-7.4-9.9A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.4 3.1c0 5.3-7.4 9.9-7.4 9.9z"/></svg></span><b>ابعت قلب</b></button>
        <button type="button" class="fr-sheet-row danger" data-sheet="remove"><span class="fr-sheet-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 19.5v-1.4a4 4 0 0 0-4-4H6.2a4 4 0 0 0-4 4v1.4"/><circle cx="8.3" cy="7.4" r="3.6"/><path d="M17.6 8.6l4 4m0-4l-4 4"/></svg></span><b>إلغاء الصداقة</b></button>
        <button type="button" class="fr-sheet-row danger" data-sheet="block"><span class="fr-sheet-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><path d="M6.3 17.7 17.7 6.3"/></svg></span><b>بلوك</b></button>
      </div>
      <button type="button" class="fr-sheet-close" data-sheet="close">إغلاق</button>
    </div>`;
    document.body.appendChild(ov);
    document.body.classList.add('fr-sheet-open');
    frSheet = ov;
    frSheetUnreg = registerBackLayer('friendSheet', closeFriendSheet);
    ov.onclick = e => { if (e.target === ov) closeFriendSheet(); };
    ov.querySelectorAll('[data-sheet]').forEach(b => b.onclick = async () => {
      const k = b.dataset.sheet;
      if (k === 'close') return closeFriendSheet();
      if (k === 'chat') { closeFriendSheet(); return openChat(u.username, u.name); }
      if (k === 'heart') {
        const lbl = b.querySelector('b');
        const before = lbl ? lbl.textContent : 'ابعت قلب';
        b.disabled = true;
        if (lbl) lbl.textContent = '… بنبعت القلب';
        try {
          const d = await api('/api/friends/heart', { method: 'POST', body: { username: u.username } });
          if (lbl) lbl.textContent = d && d.already ? 'اتبعتله قلب قبل كده 💖' : 'اتبعت القلب 💖';
        } catch (e) {
          b.disabled = false; if (lbl) lbl.textContent = before;
          toast(friendlyError(e, 'مش قادر أبعت القلب دلوقتي، جرّب تاني'));
        }
        return;
      }
      if (k === 'block') {
        closeFriendSheet();
        if (!await confirmModal('تحظر @' + u.username + '؟ مش هيقدر يبعتلك رسايل ولا يبعتلك طلب صداقة، ومش هتشوفه في الأصدقاء ولا في الشات — وتقدر تلغي الحظر في أي وقت من «المحظورين» تحت في قايمة الأصدقاء.',
          { title: 'حظر الصديق؟', okLabel: 'أيوه، احظره', iconText: '🚫' })) return;
        try {
          await api('/api/friends/block', { method: 'POST', body: { username: u.username } });
          const ch = $('#fr-chat'); if (ch) ch.innerHTML = '';
          toast('اتحظر @' + u.username);
          refresh();
        } catch (e) { toast(e.message); }
        return;
      }
      if (k === 'remove') {
        closeFriendSheet();
        if (!await confirmModal('متأكد إنك عايز تلغي صداقتك مع @' + u.username + '؟ الشات بينكم هيتقفل.')) return;
        try { await api('/api/friends/remove', { method: 'POST', body: { username: u.username } });
          const ch = $('#fr-chat'); if (ch) ch.innerHTML = '';
          refresh(); if (suggLoaded) loadSugg(true); }
        catch (e) { toast(e.message); }
      }
    });
  };

  const frNearCta = () => `<div class="fr-near-cta">
      <b>📍 من قريب مني</b>
      <p>فعّل مشاركة موقعك التقريبي وهنرتبلك مستخدمي زرعة من الأقرب ليك. محدش هيشوف مكانك بالظبط ولا رقمك، بس المسافة بالكيلومتر، وتقدر تقفلها وتمسح موقعك في أي وقت.</p>
      <button type="button" class="fr-hero-chat" id="near-share">📍 فعّل «من قريب مني»</button>
    </div>`;
  const frHeroAct = u => u.status === 'friend'
      ? `<button type="button" class="fr-hero-chat" data-fr-chat="${esc(u.username)}" data-fr-chat-name="${esc(u.name)}">${frBubble} شات</button>
         <button type="button" class="fr-hero-upd" id="near-update">📍 حدّث موقعي</button>`
    : u.status === 'pending_sent'
      ? `<button type="button" class="fr-hero-chat" disabled>اتبعت ✓ في الانتظار</button>
         <button type="button" class="fr-hero-upd" id="near-update">📍 حدّث موقعي</button>`
    : u.status === 'pending_received'
      ? `<button type="button" class="fr-hero-chat" data-near-acc="${esc(u.username)}">اقبل الصداقة</button>
         <button type="button" class="fr-hero-upd" data-near-rej="${esc(u.username)}">ارفض</button>`
    : `<button type="button" class="fr-hero-chat" data-near-add="${esc(u.username)}">➕ ابعت طلب صداقة</button>
       <button type="button" class="fr-hero-upd" id="near-update">📍 حدّث موقعي</button>`;
  const frHero = u => `<div class="fr-hero">
      <span class="fr-hero-badge">📍 قريب مني</span>
      <div class="fr-hero-top">${profileLink(u, frAva(u, 'fr-hero-ava'))}
        <span class="fr-hero-main"><b>${esc(u.name)}${founderBadge(u)}</b><span dir="ltr">@${esc(u.username)}</span></span></div>
      <div class="fr-hero-meta">${esc(frDist(u.distanceKm))}${frMeta(u) ? ' · ' + esc(frMeta(u)) : ''}</div>
      <div class="fr-hero-acts">${frHeroAct(u)}</div>
    </div>`;
  const frIncoming = () => `<div class="fr-sec"><b>طلبات جايالك</b><span>${arNum(frState.incoming.length)}</span></div>
    <div class="fr-list-card">${frState.incoming.map(u => `<div class="fr-row">
      ${profileLink(u, frAva(u))}
      <span class="fr-main">${profileLink(u, `<b class="fr-name">${esc(u.name)}${founderBadge(u)}</b>`)}
        <span class="fr-user" dir="ltr">@${esc(u.username)}</span>
        <span class="fr-since">بعتلك طلب صداقة</span></span>
      <span class="fr-acts"><button type="button" class="fr-chat" data-fr-acc="${esc(u.username)}">اقبل</button>
        <button type="button" class="fr-dots" data-fr-rej="${esc(u.username)}" aria-label="ارفض">✕</button></span>
    </div>`).join('')}</div>`;

  const paint = () => {
    if (!$('#fr-list')) return;
    const online = frState.friends.filter(u => u.online);
    const nearCount = frState.near.enabled ? frState.near.users.length : 0;
    const counts = { all: frState.friends.length, near: nearCount, online: online.length };
    $('#fr-count').textContent = arNum(frState.friends.length) + ' صديق';
    document.querySelectorAll('[data-fr-c]').forEach(el => { el.textContent = arNum(counts[el.dataset.frC] || 0); });
    document.querySelectorAll('[data-fr-tab]').forEach(b => {
      const on = b.dataset.frTab === frState.tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const showAll = frState.tab === 'all';
    $('#fr-search').style.display = showAll ? '' : 'none';
    $('#fr-sugg').style.display = showAll ? '' : 'none';
    const nearBox = $('#fr-nearby'), listBox = $('#fr-list'), incBox = $('#fr-incoming');
    nearBox.innerHTML = ''; incBox.innerHTML = '';

    if (frState.tab === 'all') {
      if (frState.near.enabled && frState.near.users.length) nearBox.innerHTML = frHero(frState.near.users[0]);
      if (frState.incoming.length) incBox.innerHTML = frIncoming();
      // v108: ترتيب الأصدقاء — الأحدث / الأقدم / أبجدي (ترتيب عربي)
      const sortMode = frState.sort || 'new';
      const byName = (a, b) => String(a.name || a.username || '').localeCompare(String(b.name || b.username || ''), 'ar');
      const sorted = frState.friends.slice().sort((a, b) =>
        sortMode === 'old' ? (a.since || 0) - (b.since || 0)
        : sortMode === 'az' ? byName(a, b)
        : (b.since || 0) - (a.since || 0));
      const sortLabel = sortMode === 'old' ? 'مرتّبين بالأقدم' : sortMode === 'az' ? 'مرتّبين أبجديًا' : 'مرتّبين بالأحدث';
      const sortHead = `<div class="fr-sec"><b>كل الأصدقاء</b>
          <span class="fr-sortwrap">
            <span>${sortLabel}</span>
            <button type="button" class="fr-dots fr-sort-btn" id="fr-sort-btn" aria-haspopup="menu" aria-expanded="false" aria-label="ترتيب الأصدقاء">⋯</button>
            <div class="fr-sort-menu" id="fr-sort-menu" role="menu" hidden>
              <button type="button" role="menuitem" data-fr-sort="new" class="${sortMode === 'new' ? 'on' : ''}">الأحدث الأول</button>
              <button type="button" role="menuitem" data-fr-sort="old" class="${sortMode === 'old' ? 'on' : ''}">الأقدم الأول</button>
              <button type="button" role="menuitem" data-fr-sort="az" class="${sortMode === 'az' ? 'on' : ''}">أبجدي (أ ب ت)</button>
            </div>
          </span></div>`;
      listBox.innerHTML = sorted.length
        ? `${sortHead}
           <div class="fr-list-card">${sorted.map(u => frRow(u, frChatBtn(u))).join('')}</div>
           <div class="fr-foot">… لكل صديق: من «⋯» — شات · ابعت قلب · إلغاء الصداقة · بلوك</div>`
        : `${sortHead}
           <div class="fr-empty">لسه معندكش أصدقاء — ابحث تحت أو ابعت طلب صداقة لأي حد في زرعة 🌱</div>`;
      const sortBtn = $('#fr-sort-btn'), sortMenu = $('#fr-sort-menu');
      if (sortBtn && sortMenu) sortBtn.onclick = e => {
        e.stopPropagation();
        sortMenu.hidden = !sortMenu.hidden;
        sortBtn.setAttribute('aria-expanded', sortMenu.hidden ? 'false' : 'true');
      };
      document.querySelectorAll('[data-fr-sort]').forEach(b => b.onclick = () => {
        frState.sort = b.dataset.frSort;
        try { localStorage.setItem('zar3a_friends_sort', frState.sort); } catch (e) {}
        paint();
      });
      if (frState.blocked.length) listBox.innerHTML +=
        `<div class="fr-sec"><b>المحظورون</b><span>${arNum(frState.blocked.length)}</span></div>
         <div class="fr-list-card">${frState.blocked.map(u => `<div class="fr-row">
           ${frAva(u)}
           <span class="fr-main"><b class="fr-name">${esc(u.name)}</b>
             <span class="fr-user" dir="ltr">@${esc(u.username)}</span>
             <span class="fr-since">محظور — مش بيشوفك ومش شايفه</span></span>
           <span class="fr-acts"><button type="button" class="fr-chat" data-fr-unblock="${esc(u.username)}">إلغاء الحظر</button></span>
         </div>`).join('')}</div>`;
      return;
    }
    if (frState.tab === 'near') {
      if (!frState.near.enabled) { nearBox.innerHTML = frNearCta(); return; }
      const users = frState.near.users;
      listBox.innerHTML = `<div class="fr-sec"><b>قريب منك</b><span>${arNum(users.length)} حد</span></div>` +
        (users.length
          ? `<div class="fr-list-card">${users.map(u => frRow(u, frNearAct(u), { dots: u.status === 'friend' })).join('')}</div>`
          : `<div class="fr-empty">لسه مفيش حد مفعّل «من قريب مني» غيرك، ادعي زمايلك يفعّلوها 🌱</div>`) +
        `<div class="fr-near-actions"><button type="button" class="fr-ghost-btn" id="near-update">حدّث موقعي</button>
          <button type="button" class="fr-ghost-btn danger" id="near-off">اقفل وامسح موقعي</button></div>`;
      return;
    }
    listBox.innerHTML = `<div class="fr-sec"><b>أصدقاء أونلاين</b><span>دلوقتي</span></div>` +
      (online.length
        ? `<div class="fr-list-card">${online.map(u => frRow(u, frChatBtn(u))).join('')}</div>`
        : `<div class="fr-empty">مفيش حد من أصدقائك أونلاين دلوقتي — أول ما حد يفتح زرعة هيظهر هنا.</div>`);
  };

  const refresh = async () => {
    const [fd, nd, bd] = await Promise.all([
      api('/api/friends').catch(() => ({ friends: [], incoming: [], outgoing: [] })),
      api('/api/friends/nearby').catch(() => ({ enabled: false, users: [] })),
      api('/api/friends/blocked').catch(() => ({ blocked: [] }))
    ]);
    frState.friends = fd.friends || [];
    frState.incoming = fd.incoming || [];
    frState.outgoing = fd.outgoing || [];
    frState.blocked = (bd && bd.blocked) || [];
    frState.near = { enabled: !!nd.enabled, users: nd.users || [] };
    paint();
  };

  // من قريب مني: موقع تقريبي اختياري، مسافة بالكيلومتر بس
  const saveNearbyCoords = async (lat, lon) => {
    await api('/api/friends/nearby/location', { method: 'POST', body: { lat, lon } });
    window.__zar3aNearbyPending = false;
    toast('اتفعّل «من قريب مني» 📍');
    refresh();
  };
  const shareByCity = async city => {
    try {
      const hit = await geocodeEgyptCity(city);
      if (!hit) {
        const choice = await locationModal({ title: 'مش لاقي المدينة دي',
          intro: 'جرّب تكتب المدينة والمحافظة، أو فعّل الموقع من موبايلك وجرّب تاني.',
          primaryLabel: 'جرّب بالموقع' });
        if (choice && choice.action === 'city') return shareByCity(choice.city);
        if (choice && choice.action === 'primary') return shareNearby();
        refresh(); return;
      }
      await saveNearbyCoords(hit.lat, hit.lon);
    } catch (e) { toast(e.message); refresh(); }
  };
  const shareNearby = async () => {
    window.__zar3aNearbyPending = true;
    window.__zar3aNearbyAutoShare = shareNearby;
    if (!navigator.geolocation) {
      const choice = await locationModal({ title: 'تحديد الموقع مش متاح هنا',
        intro: 'المتصفح ده مش بيدعم تحديد الموقع، بس تقدر تكتب مدينتك يدويًا وهنرتبلك القريبين على أساسها.',
        primaryLabel: 'جرّب تاني' });
      if (choice && choice.action === 'city') return shareByCity(choice.city);
      if (choice && choice.action === 'primary') return shareNearby();
      refresh(); return;
    }
    const btn = $('#near-share') || $('#near-update');
    if (btn) { btn.disabled = true; btn.dataset.oldText = btn.textContent; btn.textContent = 'بيحدد موقعك…'; }
    navigator.geolocation.getCurrentPosition(async pos => {
      try { await saveNearbyCoords(pos.coords.latitude, pos.coords.longitude); }
      catch (e) { window.__zar3aNearbyPending = false; toast(e.message); refresh(); }
    }, async () => {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.oldText || '📍 فعّل «من قريب مني»'; }
      const choice = await locationModal({ title: 'مش قادر أحدد موقعك',
        intro: 'غالبًا إذن الموقع مقفول عن زرعة. فعّله بالخطوات دي، أو اكتب مدينتك يدويًا.',
        primaryLabel: 'جرّب تاني' });
      if (choice && choice.action === 'city') return shareByCity(choice.city);
      if (choice && choice.action === 'primary') return shareNearby();
      refresh();
    }, { timeout: 15000, maximumAge: 300000 });
  };
  const askShare = async () => {
    const choice = await locationModal({ title: 'تفعيل «من قريب مني»',
      intro: 'هنشارك موقعك التقريبي (حوالي كيلومتر) عشان نجيبلك أقرب مستخدمي زرعة ليك.\nمحدش هيشوف مكانك بالظبط ولا رقم موبايلك، بس المسافة بالكيلومتر.\nوتقدر تقفلها وتمسح موقعك في أي وقت.\n\nلو طلب الإذن ما ظهرش أو اترفض، اتبع الخطوات دي:',
      primaryLabel: 'فعّل وشارك موقعي' });
    if (choice && choice.action === 'city') return shareByCity(choice.city);
    if (choice && choice.action === 'primary') return shareNearby();
    refresh();
  };

  // كل أحداث القسم بتتفوّض على الحاويات، فمش محتاجين نعيد الربط بعد كل رسم
  const onFrClick = async e => {
    const hit = sel => e.target.closest(sel);
    const pf = hit('[data-profile]');
    if (pf) { e.preventDefault(); e.stopPropagation(); return openUserProfile(pf.dataset.profile); }
    const tabBtn = hit('[data-fr-tab]');
    if (tabBtn) { frState.tab = tabBtn.dataset.frTab; paint(); return; }
    if (hit('#near-share')) return askShare();
    if (hit('#near-update')) return shareNearby();
    if (hit('#near-off')) {
      if (!await confirmModal('تقفل «من قريب مني» وتمسح موقعك التقريبي من عندنا؟')) return;
      window.__zar3aNearbyPending = false;
      try { await api('/api/friends/nearby/off', { method: 'POST', body: {} }); refresh(); }
      catch (err) { toast(err.message); }
      return;
    }
    const chat = hit('[data-fr-chat]');
    if (chat) return openChat(chat.dataset.frChat, chat.dataset.frChatName);
    const more = hit('[data-fr-more]');
    if (more) {
      const u = frState.friends.find(x => x.username === more.dataset.frMore) ||
        frState.near.users.find(x => x.username === more.dataset.frMore);
      if (u) openFriendSheet(u);
      return;
    }
    const unblock = hit('[data-fr-unblock]');
    if (unblock) {
      unblock.disabled = true;
      try { await api('/api/friends/unblock', { method: 'POST', body: { username: unblock.dataset.frUnblock } });
        toast('اتشال الحظر عن @' + unblock.dataset.frUnblock);
        refresh(); if (suggLoaded) loadSugg(true); }
      catch (err) { unblock.disabled = false; toast(err.message); }
      return;
    }
    const acc = hit('[data-fr-acc]'), rej = hit('[data-fr-rej]');
    if (acc || rej) {
      try { await api('/api/friends/respond', { method: 'POST', body: { username: (acc || rej).dataset.frAcc || (acc || rej).dataset.frRej, accept: !!acc } });
        refresh(); if (suggLoaded) loadSugg(true); }
      catch (err) { toast(err.message); }
      return;
    }
    const nearAcc = hit('[data-near-acc]'), nearRej = hit('[data-near-rej]');
    if (nearAcc || nearRej) {
      try { await api('/api/friends/respond', { method: 'POST', body: { username: (nearAcc || nearRej).dataset.nearAcc || (nearAcc || nearRej).dataset.nearRej, accept: !!nearAcc } });
        refresh(); }
      catch (err) { toast(err.message); }
      return;
    }
    const nearAdd = hit('[data-near-add]');
    if (nearAdd) {
      nearAdd.disabled = true;
      try { await api('/api/friends/request', { method: 'POST', body: { username: nearAdd.dataset.nearAdd } });
        toast('اتبعت طلب الصداقة ✓'); refresh(); }
      catch (err) { nearAdd.disabled = false; toast(err.message); }
      return;
    }
  };
  ['fr-seg', 'fr-nearby', 'fr-list', 'fr-incoming'].forEach(id => { const el = $('#' + id); if (el) el.onclick = onFrClick; });
  // اقتراحات أصدقاء: كل المستخدمين، ابعت طلب لأي حد
  let suggQ = '', suggOffset = 0, suggTotal = 0, suggLoaded = false;
  const suggCard = u => {
    const meta = [roleLabel(u), u.specialisation, u.governorate].filter(Boolean).join(' • ');
    const btn = u.status === 'pending_sent'
      ? '<button class="btn ghost small" disabled>اتبعت ✓ في الانتظار</button>'
      : u.status === 'pending_received'
        ? `<span><button class="btn small" data-sugg-acc="${esc(u.username)}">اقبل</button>
           <button class="btn ghost small" data-sugg-rej="${esc(u.username)}">ارفض</button></span>`
        : `<button class="btn small" data-sugg-add="${esc(u.username)}">➕ ابعت طلب صداقة</button>`;
    return `<div class="conv" style="cursor:default">
      ${profileLink(u, `<span class="conv-ava">${u.photo ? `<img src="${esc(u.photo)}" alt="">` : '👤'}</span>`)}
      <span class="conv-main">
        <span class="conv-top">${profileLink(u, `<b>${esc(u.name)}${founderBadge(u)}</b>`)}<span class="muted">@${esc(u.username)}</span></span>
        ${meta ? `<span class="conv-prev">${esc(meta)}</span>` : ''}
        ${u.bio ? `<span class="conv-prev">${esc(u.bio)}</span>` : ''}
        ${u.mutual ? `<span class="conv-prev">${friendsPlainIcon('inline-friends')} ${u.mutual} صديق مشترك</span>` : ''}
        ${u.status === 'pending_received' ? '<span class="conv-prev">بعتلك طلب صداقة</span>' : ''}
      </span>${btn}</div>`;
  };
  const bindSugg = () => {
    document.querySelectorAll('[data-sugg-add]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await api('/api/friends/request', { method: 'POST', body: { username: b.dataset.suggAdd } });
        b.textContent = 'اتبعت ✓ في الانتظار'; b.className = 'btn ghost small'; }
      catch (e) { b.disabled = false; toast(e.message); }
    });
    const respond = accept => async b => {
      try { await api('/api/friends/respond', { method: 'POST', body: { username: b.dataset.suggAcc || b.dataset.suggRej, accept } });
        refresh(); loadSugg(true); }
      catch (e) { toast(e.message); }
    };
    document.querySelectorAll('[data-sugg-acc]').forEach(b => b.onclick = () => respond(true)(b));
    document.querySelectorAll('[data-sugg-rej]').forEach(b => b.onclick = () => respond(false)(b));
  };
  // v126: ناس من نفس محافظتك — وv144: ناس من نفس دولتك لغير المصريين
  const loadGovPeople = async () => {
    const box = $('#fr-gov'); if (!box) return;
    if (!isEgyptian()) {
      const cname = myCountryName();
      box.innerHTML = `<div class="card"><h2>${pinIcon('head-pin')} ناس من نفس دولتك — ${esc(cname)}</h2><p class="muted">بنجيب…</p></div>`;
      try {
        const d = await api('/api/friends/suggestions?sameCountry=1&limit=50');
        const items = (d.suggestions || []);
        box.innerHTML = `<div class="card"><h2>${pinIcon('head-pin')} ناس من نفس دولتك — ${esc(cname)}${items.length ? ' (' + items.length + ')' : ''}</h2>
          <p class="muted">كل مستخدمي زرعة اللي من ${esc(cname)} — ابعت طلب صداقة لأي حد.</p>
          ${items.length ? items.map(suggCard).join('') : '<p class="muted" style="margin-top:10px">مفيش حد من دولتك لسه على زرعة</p>'}</div>`;
        bindSugg(); bindProfileLinks(box);
      } catch (e) {
        box.innerHTML = `<div class="card"><h2>${pinIcon('head-pin')} ناس من نفس دولتك</h2><p class="muted">${esc(e.message || 'مش قادر أجيب القايمة دلوقتي')}</p></div>`;
      }
      return;
    }
    if (!ME || !ME.governorate) {
      box.innerHTML = `<div class="card"><h2>${pinIcon('head-pin')} ناس من نفس محافظتك</h2>
        <p class="muted">حدّد محافظتك الأول، وبعدها هنوريك كل الناس اللي من نفس المحافظة.</p>
        <button class="btn small gold" id="fr-gov-set">اختار محافظتك</button></div>`;
      const b = $('#fr-gov-set'); if (b) b.onclick = async () => { await askGovernorate(true); loadGovPeople(); };
      return;
    }
    box.innerHTML = `<div class="card"><h2>${pinIcon('head-pin')} ناس من نفس محافظتك — ${esc(ME.governorate)}</h2><p class="muted">بنجيب…</p></div>`;
    try {
      const d = await api('/api/friends/suggestions?sameGov=1&limit=50');
      const items = (d.suggestions || []);
      box.innerHTML = `<div class="card"><h2>${pinIcon('head-pin')} ناس من نفس محافظتك — ${esc(ME.governorate)}${items.length ? ' (' + items.length + ')' : ''}</h2>
        <p class="muted">كل مستخدمي زرعة اللي من محافظة ${esc(ME.governorate)} — ابعت طلب صداقة لأي حد.</p>
        ${items.length ? items.map(suggCard).join('') : '<p class="muted" style="margin-top:10px">مفيش حد من محافظتك لسه على زرعة</p>'}</div>`;
      bindSugg(); bindProfileLinks(box);
    } catch (e) {
      box.innerHTML = `<div class="card"><h2>${pinIcon('head-pin')} ناس من نفس محافظتك</h2><p class="muted">${esc(e.message || 'مش قادر أجيب القايمة دلوقتي')}</p></div>`;
    }
  };
  loadGovPeople();
  const loadSugg = async reset => {
    const box = $('#fr-sugg'); if (!box) return;
    if (reset) suggOffset = 0;
    try {
      const d = await api('/api/friends/suggestions?limit=20&offset=' + suggOffset +
        (suggQ ? '&q=' + encodeURIComponent(suggQ) : ''));
      suggTotal = d.total; suggOffset = d.nextOffset; suggLoaded = true;
      const items = d.suggestions.map(suggCard).join('');
      const more = d.hasMore
        ? `<button class="btn ghost" id="fr-sugg-more" style="width:100%;margin-top:10px">عرض المزيد (${d.total - d.nextOffset} باقي)</button>` : '';
      if (reset || !$('#fr-sugg-items')) {
        box.innerHTML = `<div class="card"><h2>✨ اقتراحات أصدقاء${d.total ? ' (' + d.total + ')' : ''}</h2>
          <p class="muted">كل مستخدمي زرعة — ابعت طلب صداقة لأي حد يعجبك.</p>
          <div class="flex"><input id="fr-sugg-q" placeholder="${isEgyptian() ? 'ابحث بالاسم أو اليوزر أو المحافظة أو التخصص' : 'ابحث بالاسم أو اليوزر أو الدولة أو التخصص'}" style="flex:2" value="${esc(suggQ)}">
          <button class="btn small" id="fr-sugg-go">ابحث</button></div>
          <div id="fr-sugg-items">${items || '<p class="muted" style="margin-top:10px">' +
            (suggQ ? 'مفيش حد بالبحث ده.' : 'مفيش مستخدمين تانيين لسه، ادعي زمايلك يحملوا زرعة 🌱') + '</p>'}</div>
          <div id="fr-sugg-more-wrap">${more}</div></div>`;
        const go = () => { suggQ = $('#fr-sugg-q').value.trim(); loadSugg(true); };
        $('#fr-sugg-go').onclick = go;
        $('#fr-sugg-q').onkeydown = e => { if (e.key === 'Enter') go(); };
      } else {
        $('#fr-sugg-items').insertAdjacentHTML('beforeend', items);
        $('#fr-sugg-more-wrap').innerHTML = more;
      }
      const mb = $('#fr-sugg-more');
      if (mb) mb.onclick = () => { mb.disabled = true; mb.textContent = 'بيجيب…'; loadSugg(false); };
      bindSugg(); bindProfileLinks(box);
    } catch (e) {
      if (reset || !suggLoaded) box.innerHTML =
        `<div class="card"><h2>✨ اقتراحات أصدقاء</h2><p class="muted">مش قادر أجيب الاقتراحات دلوقتي، جرّب تاني.</p></div>`;
    }
  };

  async function openChat(username, peerName) {
    const token = ++chatToken;
    registerBackLayer('chat', () => { document.body.classList.remove('chat-open'); SECTIONS.messages(); });
    if (chatPollTimer) { clearInterval(chatPollTimer); chatPollTimer = null; }
    let pendingAtt = null;
    let replyTo = null;   // {kind, blob, name, size, url} — أي حجم، بيترفع بأجزاء
    let lastSig = '';
    let recorder = null, recChunks = [], recTimer = null, recSecs = 0;
    document.body.classList.add('chat-open');
    const peerInitial = esc((peerName || username || '؟').trim().charAt(0) || '؟');
    let peerPhoto = '';
    $('#fr-chat').innerHTML = `<div class="card chat-card">
      <div class="chat-head">
        <button class="chat-plain-btn" id="ch-back" title="رجوع" aria-label="رجوع">${icon('chevron')}</button>
        ${profileLink({ username, name: peerName || username }, `<span class="chat-peer-ava" id="ch-ava">${peerInitial}</span><span class="chat-peer-main"><span class="chat-peer-name" id="ch-peer-name">${esc(peerName || username)}${founderBadge({ username })}</span><span class="chat-peer-sub" id="ch-peer-sub"><span class="online-dot" id="ch-online-dot" style="display:none"></span><span id="ch-peer-spec">مهندس زراعي</span></span></span>`)}
        <span class="chat-tools">
          <button class="chat-plain-btn call-head-btn voice" id="ch-call-audio" title="مكالمة صوت" aria-label="مكالمة صوت">${icon('phone')}</button>
          <button class="chat-plain-btn call-head-btn video" id="ch-call-video" title="مكالمة فيديو" aria-label="مكالمة فيديو">${icon('video')}</button>
          <button class="chat-plain-btn" id="ch-more" title="خيارات" aria-label="خيارات">${icon('dots')}</button>
        </span></div>
      <div id="ch-msgs"></div><div id="ch-del-sheet"></div>
      <div id="ch-pending"></div>
      <div class="err" id="ch-err"></div>
      <div id="ch-reply-bar"></div>
      <div class="attach-menu" id="ch-attach-menu" hidden>
        <button class="attach-item cam" id="ch-cam"><span>${icon('camera')}</span><b>كاميرا</b></button>
        <button class="attach-item img" id="ch-img"><span>${icon('image')}</span><b>صورة</b></button>
        <button class="attach-item vid" id="ch-vid"><span>${icon('film')}</span><b>فيديو</b></button>
        <button class="attach-item file" id="ch-attach"><span>${icon('file')}</span><b>ملف</b></button>
        <button class="attach-item loc" id="ch-quick-loc"><span>${icon('pin')}</span><b>موقعي</b></button>
        <button class="attach-item rose" id="ch-quick-rose"><span>${roseSvg('rose-menu')}</span><b>وردة</b></button>
        <button class="attach-item voice" id="ch-quick-voice"><span>${icon('mic')}</span><b>فويس</b></button>
      </div>
      <div class="chat-composer">
        <div class="composer-pill">
          <button class="composer-ic attach-toggle" id="ch-attach-toggle" title="المرفقات" aria-label="المرفقات" aria-expanded="false">${icon('paperclip')}</button>
          <input id="ch-in" placeholder="اكتب رسالتك...">
          <button class="composer-ic" id="ch-mic" title="سجّل فويس" aria-label="سجّل فويس">${icon('mic')}</button>
        </div>
        <button class="chat-send" id="ch-send" title="ابعت" aria-label="ابعت">${icon('arrowLeft')}</button>
      </div>
      <input type="file" id="ch-file-cam" accept="image/*" capture="environment" hidden>
      <input type="file" id="ch-file-img" accept="image/*" hidden>
      <input type="file" id="ch-file-vid" accept="video/*" hidden>
      <input type="file" id="ch-file-attach" accept="*/*" hidden>
      <p class="chat-hint">ابعت صورة أو فيديو أو فويس أو أي ملف (PDF/Word/Excel) لحد ٥٠٠ ميجا — دوس مطولًا على الرسالة للحفظ أو الحذف</p>
      </div>`;
    bindProfileLinks($('#fr-chat'));
    api('/api/users/' + encodeURIComponent(username) + '/profile').then(d => {
      const pr = d.profile || {};
      if (pr.photo) { peerPhoto = pr.photo;
        const a = $('#ch-ava'); if (a) a.innerHTML = `<img src="${esc(pr.photo)}" alt="">`;
        document.querySelectorAll('.msg-avatar').forEach(el => { el.innerHTML = `<img src="${esc(pr.photo)}" alt="">`; });
      }
      const nm = $('#ch-peer-name');
      if (nm && pr.name) nm.innerHTML = esc(pr.name) + founderBadge(pr);
      const sp = $('#ch-peer-spec');
      if (sp) sp.textContent = pr.specialisation || roleLabel(pr) || 'مهندس زراعي';
      const dot = $('#ch-online-dot');
      if (dot) dot.style.display = pr.online ? 'inline-block' : 'none';
    }).catch(() => {});
    const err = msg => { const e = $('#ch-err'); if (e) { e.textContent = msg || ''; e.style.display = msg ? 'block' : 'none'; } };
    const fmtTime = at => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' }).format(new Date(at));
    const locCard = m => {
      const { lat, lon } = m.location;
      const dir = 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lon;
      return `<a class="loc-card" href="${dir}" target="_blank" rel="noopener" title="افتح الاتجاهات في جوجل مابس">
        <span class="loc-map"><span class="loc-road r1"></span><span class="loc-road r2"></span><span class="loc-road r3"></span><span class="loc-pin">${icon('pin')}</span></span>
        <span class="loc-body"><b>📍 موقعي</b><span dir="ltr">${Number(lat).toFixed(5)}, ${Number(lon).toFixed(5)}</span><span class="loc-dir">دوس للاتجاهات في جوجل مابس ←</span></span></a>`;
    };
    const waveBars = seed => {
      let h = 0; const str = String(seed || 'zar3a');
      for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
      let out = '';
      for (let i = 0; i < 26; i++) { h = (h * 1103515245 + 12345) >>> 0;
        out += `<i style="height:${6 + (h % 19)}px"></i>`; }
      return out;
    };
    const recCard = m => {
      const t = String(m.text || '');
      if (m.deleted || m.attachment || !/(مبيد|جرعة|فترة ما قبل الحصاد|PHI|رشاشة)/.test(t)) return '';
      const prodM = t.match(/(راوند آب[^\n،]*|ريدوميل[^\n،]*|توباس[^\n،]*|موسبيلان[^\n،]*|فيرتيميك[^\n،]*|بروكليم[^\n،]*|أميستار[^\n،]*|توبسين[^\n،]*|كوراجن[^\n،]*|بازجران[^\n،]*|جرانستار[^\n،]*|توبيك[^\n،]*)/);
      const doseM = t.match(/الجرعة[^\n]*/);
      const phiM = t.match(/(?:فترة ما قبل الحصاد|PHI)[^\n]*/);
      const waterM = t.match(/(?:كمية الماء|الماء)[^\n]*/);
      if (!prodM || (!doseM && !phiM)) return '';
      const cell = (label, val) => val ? `<div class="rec-cell"><span>${label}</span><b>${esc(val)}</b></div>` : '';
      const dose = doseM ? doseM[0].replace(/^الجرعة\s*[:：]?\s*/, '').split('(')[0].trim() : '';
      const phi = phiM ? phiM[0].replace(/^(?:فترة ما قبل الحصاد|PHI)\s*[:：]?\s*/, '') : '';
      const water = waterM ? waterM[0].replace(/^(?:كمية الماء|الماء)\s*[:：]?\s*/, '') : '';
      return `<div class="rec-card">
        <div class="rec-top"><span class="rec-tag">● توصية زراعية</span><span class="rec-time">${fmtTime(m.at)}</span></div>
        <div class="rec-prod">${esc(prodM[1].trim())}</div>
        <div class="rec-grid">${cell('الجرعة', dose)}${cell('كمية الماء', water)}${cell('قبل الحصاد', phi)}</div>
        <details class="rec-details"><summary>التفاصيل الكاملة والتحذيرات</summary><div>${esc(t)}</div></details>
        <div class="rec-warn">ⓘ راجع المهندس قبل الرش والتزم بالجرعة — التوصية إرشادية، واتأكد إن المبيد مسجل في لجنة المبيدات المصرية واقرأ ملصق العبوة قبل الاستخدام.</div>
      </div>`;
    };
    const fmtAttSize = n => n >= 1e6 ? (n / 1e6).toFixed(1) + ' ميجا' : n >= 1000 ? Math.round(n / 1000) + ' كيلوبايت' : Math.max(1, n || 1) + ' بايت';
    const fileCard = (a, id) => {
      const ext = ((a.name || '').split('.').pop() || 'FILE').toUpperCase().slice(0, 5);
      return `<button class="file-card" data-file-save="${esc(id)}" title="حفظ الملف">
        <span class="file-ic">${icon('file')}<b>${esc(ext)}</b></span>
        <span class="file-main"><b dir="auto">${esc(a.name || 'ملف مرفق')}</b><span>${fmtAttSize(a.size)} — دوس للحفظ ⬇️</span></span></button>`;
    };
    // ---------- v158: رياكتات الرسايل (٦ إيموجي) ----------
    const REACT_EMOJIS = ['😂', '❤️', '☘️', '🥰', '😭', '🫣'];
    const reactChips = m => {
      const list = Array.isArray(m.reactions) ? m.reactions : [];
      if (!list.length) return '';
      return '<div class="react-chips">' + list.map(r =>
        '<span class="react-chip' + (r.mine ? ' mine' : '') + '" title="ريأكت">' + esc(r.e) + (r.n > 1 ? '<b>' + r.n + '</b>' : '') + '</span>').join('') + '</div>';
    };
    const msgHtml = m => {
      const a = m.attachment;
      const att = !a ? '' : a.kind === 'file' ? fileCard(a, m.id) : a.kind === 'image' ? `<img class="chat-img" data-media="${esc(m.id)}" src="${esc(a.url || a.dataUrl)}" alt="صورة — دوس للتكبير والحفظ" title="دوس للتكبير والحفظ" loading="lazy" style="cursor:pointer">`
        : a.kind === 'video' ? `<video class="chat-video" data-media="${esc(m.id)}" src="${esc(a.url || a.dataUrl)}" controls preload="metadata" playsinline></video>`
        : `<div class="voice-bubble"><button class="voice-play" data-voice="${esc(m.id)}" title="شغّل الفويس" aria-label="شغّل الفويس">${icon('play')}</button><span class="voice-wave" data-wave="${esc(m.id)}">${waveBars(m.id)}</span><span class="voice-dur" data-dur="${esc(m.id)}">0:00</span><audio class="chat-audio-el" data-audio="${esc(m.id)}" src="${esc(a.url || a.dataUrl)}" preload="metadata" hidden></audio></div>`;
      const tickSvg = double => `<svg viewBox="0 0 20 12" aria-hidden="true"><path d="M1 7l3.2 3.2L10.5 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>${double?'<path d="M8 10.2L15.5 3M12.2 10.2L19.5 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" transform="translate(-3.5 0)"/>':''}</svg>`;
      const receipt = m.mine
        ? (m.seenAt ? ` <span class="ticks seen" title="اتشافت ${fmtTime(m.seenAt)}" aria-label="اتشافت">${tickSvg(true)}</span>`
          : m.deliveredAt ? ` <span class="ticks delivered" title="وصلت ${fmtTime(m.deliveredAt)}" aria-label="وصلت">${tickSvg(true)}</span>`
          : ` <span class="ticks sent" title="اتبعتت ولسه ما وصلتش" aria-label="اتبعتت">${tickSvg(false)}</span>`) : '';
      const meta = reactChips(m) + `<div class="msg-meta"><span class="msg-time">${m.starredByMe ? '<span class="msg-starred" title="رسالة مميزة">⭐</span> ' : ''}${fmtTime(m.at)}${receipt}</span><span class="msg-actions">
          <button class="mini-icon-btn ${m.starredByMe ? 'starred' : ''}" data-star="${esc(m.id)}" title="${m.starredByMe ? 'شيل النجمة' : 'ميّز بنجمة'}" aria-label="${m.starredByMe ? 'شيل النجمة' : 'ميّز بنجمة'}">${icon('star')}</button>
          <button class="mini-icon-btn ${m.lovedByMe ? 'loved' : ''}" data-react="${esc(m.id)}" title="لاف" aria-label="لاف">${icon('heart')}${m.loveCount ? '<span>' + m.loveCount + '</span>' : ''}</button>
          ${a ? saveBtnHTML('حفظ', `data-save="${esc(m.id)}" title="حفظ ${a.kind === 'video' ? 'الفيديو' : a.kind === 'audio' ? 'الفويس' : a.kind === 'file' ? 'الملف' : 'الصورة'}"`) : ''}
          <button class="mini-icon-btn" data-del="${esc(m.id)}" title="حذف الرسالة" aria-label="حذف الرسالة">${icon('trash')}</button>
        </span></div>`;
      const avatar = m.mine ? '' : `<span class="msg-avatar">${peerPhoto ? `<img src="${esc(peerPhoto)}" alt="">` : peerInitial}</span>`;
      if (m.deleted) return `<div class="msg-row ${m.mine ? 'me' : 'them'}">${avatar}<div class="msg ${m.mine ? 'me' : 'them'} deleted" data-msg="${esc(m.id)}" data-mine="${m.mine ? 1 : 0}">
        <div>🚫 <i>تم حذف هذه الرسالة</i></div>${meta}</div></div>`;
      // v155: وردة متوهجة — رسالة نصها 🌹 بس بتتعرض كارت وردة متوهج
      if (!m.attachment && String(m.text || '').trim() === '🌹') return `<div class="msg-row ${m.mine ? 'me' : 'them'}">${avatar}<div class="msg rose-msg ${m.mine ? 'me' : 'them'}" data-msg="${esc(m.id)}" data-mine="${m.mine ? 1 : 0}">`+
        `<div class="rose-card"><span class="rose-glow" aria-hidden="true"></span>`+
        `<i class="spark" style="left:16%;top:22%"></i><i class="spark" style="right:14%;top:34%;animation-delay:.9s"></i><i class="spark" style="left:28%;bottom:18%;animation-delay:1.7s"></i>`+
        roseSvg() + `<span class="rose-cap">وردة متوهجة</span></div>${meta}</div></div>`;
      const rec = recCard(m);
      if (rec) return `<div class="msg-row ${m.mine ? 'me' : 'them'}">${avatar}<div class="msg rec-wrap ${m.mine ? 'me' : 'them'}" data-msg="${esc(m.id)}" data-mine="${m.mine ? 1 : 0}">${rec}${meta}</div></div>`;
      return `<div class="msg-row ${m.mine ? 'me' : 'them'}">${avatar}<div class="msg ${m.mine ? 'me' : 'them'}" data-msg="${esc(m.id)}" data-mine="${m.mine ? 1 : 0}">${m.forwarded ? '<div class="fwd-label">↪ مُوجّهة</div>' : ''}${m.replyTo ? `<div class="quote"><b>${esc(m.replyTo.author || '')}</b><span>${esc(m.replyTo.text || ({image:'📷 صورة',video:'🎥 فيديو',audio:'🎤 فويس',file:'📎 ملف'})[m.replyTo.kind] || '')}</span></div>` : ''}${m.location ? locCard(m) : ''}${att}${m.text ? `<div class="msg-text">${esc(m.text)}</div>` : ''}${meta}</div></div>`;
    };
    const dayPill = at => {
      const d = new Date(at), now = new Date();
      const yest = new Date(now); yest.setDate(now.getDate() - 1);
      const label = d.toDateString() === now.toDateString() ? 'اليوم'
        : d.toDateString() === yest.toDateString() ? 'امبارح' : '';
      const date = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(d);
      return `<div class="day-pill"><span>${label ? label + '، ' + date : date}</span></div>`;
    };
    // ورقة خيارات المحادثة (⋯) — نفس ستايل ورقة خيارات الصديق
    const openChatMoreSheet = () => {
      document.getElementById('chat-more-sheet')?.remove();
      const ov = document.createElement('div');
      ov.id = 'chat-more-sheet'; ov.className = 'fr-sheet-ov';
      ov.innerHTML = `<div class="fr-sheet" role="dialog" aria-modal="true" aria-label="خيارات المحادثة">
        <span class="fr-sheet-grip" aria-hidden="true"></span>
        <div class="fr-sheet-hint">خيارات المحادثة</div>
        <div class="fr-sheet-head">
          <span class="fr-ava fr-sheet-ava">${peerPhoto ? `<img src="${esc(peerPhoto)}" alt="">` : `<b>${peerInitial}</b>`}</span>
          <span class="fr-sheet-main"><b>${esc(peerName || username)}${founderBadge({ username })}</b><span dir="ltr">@${esc(username)}</span></span>
        </div>
        <div class="fr-sheet-rows">
          <button type="button" class="fr-sheet-row" data-chm="media"><span class="fr-sheet-ic">🖼️</span><b>الوسائط والملفات</b></button>
          <button type="button" class="fr-sheet-row" data-chm="starred"><span class="fr-sheet-ic">⭐</span><b>الرسائل المميزة</b></button>
        </div>
        <button type="button" class="fr-sheet-close" data-chm="close">إغلاق</button>
      </div>`;
      document.body.appendChild(ov);
      document.body.classList.add('fr-sheet-open');
      const unreg = registerBackLayer('chat-more-sheet', close);
      function close() { unreg(); ov.remove(); document.body.classList.remove('fr-sheet-open'); }
      ov.onclick = e => { if (e.target === ov) close(); };
      ov.querySelectorAll('[data-chm]').forEach(b => b.onclick = () => {
        const k = b.dataset.chm;
        if (k === 'close') return close();
        close();
        openChatGallery(k === 'starred' ? 'starred' : 'all');
      });
    };

    const openChatGallery = async (initialTab = 'all') => {
      document.getElementById('chat-gallery-overlay')?.remove();
      const peerLabel = ($('#ch-peer-name')?.textContent || peerName || username).trim();
      const ov = document.createElement('div');
      ov.id = 'chat-gallery-overlay'; ov.className = 'profile-overlay chat-gallery-overlay';
      ov.innerHTML = `<div class="profile-card chat-gallery-card" role="dialog" aria-modal="true" aria-label="وسائط المحادثة والرسائل المميزة">
        <button class="profile-x" id="cg-close" aria-label="إغلاق">✕</button>
        <h2 class="chat-gallery-title">🖼️ وسائط المحادثة</h2>
        <p class="muted chat-gallery-sub">كل الصور والفيديوهات والفويس والملفات بينك وبين ${esc(peerLabel)}، ومعاها الرسائل اللي ميّزتها بنجمة ⭐</p>
        <div class="chat-gallery-tabs" role="tablist"></div>
        <div class="chat-gallery-body"><p class="muted" style="text-align:center;padding:24px">بنجيب الوسائط…</p></div>
        <button class="btn ghost small chat-gallery-more" hidden>عرض المزيد</button>
      </div>`;
      document.body.appendChild(ov);
      let unregister = () => {};
      const close = () => {
        ov.querySelectorAll('audio,video').forEach(el => { try { el.pause(); } catch (e) {} });
        unregister(); ov.remove();
      };
      unregister = registerBackLayer('chat-gallery', close);
      ov.onclick = e => { if (e.target === ov) close(); };
      ov.querySelector('#cg-close').onclick = close;
      const tabsEl = ov.querySelector('.chat-gallery-tabs');
      const bodyEl = ov.querySelector('.chat-gallery-body');
      const moreBtn = ov.querySelector('.chat-gallery-more');
      const TABS = [
        ['all','الكل'], ['image','🖼️ صور'], ['video','🎥 فيديو'],
        ['audio','🎤 فويس'], ['file','📎 ملفات'], ['starred','⭐ المميزة']
      ];
      let tab = initialTab, counts = null, starredTotal = null;
      let items = [], nextOffset = null, loading = false;
      const fmtDate = at => new Intl.DateTimeFormat('ar-EG-u-nu-latn',
        { day:'numeric', month:'short', hour:'numeric', minute:'2-digit' }).format(new Date(at));
      const sender = m => m.mine ? 'أنت' : peerLabel;
      const kindLabel = k => ({ image:'صورة', video:'فيديو', audio:'فويس', file:'ملف' })[k] || 'وسائط';
      const renderTabs = () => {
        tabsEl.innerHTML = TABS.map(([k,label]) => {
          const n = k === 'starred' ? starredTotal : counts ? counts[k] : null;
          return `<button type="button" role="tab" aria-selected="${tab === k}" class="chat-gallery-tab ${tab === k ? 'on' : ''}" data-cg-tab="${k}">${label}${n === null || n === undefined ? '' : ` <span>${n}</span>`}</button>`;
        }).join('');
        tabsEl.querySelectorAll('[data-cg-tab]').forEach(b => b.onclick = () => loadTab(b.dataset.cgTab));
      };
      const actionBtns = m => `<span class="chat-gallery-actions">
          ${m.attachment ? `<button type="button" class="mini-icon-btn" data-cg-save="${esc(m.id)}" title="حفظ" aria-label="حفظ">${icon('download')}</button>` : ''}
          <button type="button" class="mini-icon-btn ${m.starredByMe ? 'starred' : ''}" data-cg-star="${esc(m.id)}" title="${m.starredByMe ? 'شيل النجمة' : 'ميّز بنجمة'}" aria-label="${m.starredByMe ? 'شيل النجمة' : 'ميّز بنجمة'}">${icon('star')}</button>
          <button type="button" class="mini-icon-btn" data-cg-jump="${esc(m.id)}" title="روح للرسالة" aria-label="روح للرسالة">${icon('reply')}</button>
        </span>`;
      const itemHtml = m => {
        const a = m.attachment;
        const meta = `<span class="chat-gallery-meta"><span>${esc(sender(m))} • ${fmtDate(m.at)}</span>${actionBtns(m)}</span>`;
        if (tab === 'starred' && !a) {
          return `<article class="chat-gallery-row starred-text">
            <span class="chat-gallery-row-ic">⭐</span>
            <span class="chat-gallery-row-main"><b>${esc(m.location ? '📍 موقع' : (m.text || 'رسالة مميزة'))}</b>
            <small>${esc(sender(m))} • ${fmtDate(m.at)}</small></span>${actionBtns(m)}</article>`;
        }
        if (!a) return '';
        if (a.kind === 'image') return `<article class="chat-gallery-tile">
          <button type="button" class="chat-gallery-thumb" data-cg-open="${esc(m.id)}" aria-label="افتح الصورة">
            <img src="${esc(a.url)}" alt="صورة من ${esc(sender(m))}" loading="lazy"></button>${meta}
          ${m.text ? `<span class="chat-gallery-caption">${esc(m.text)}</span>` : ''}</article>`;
        if (a.kind === 'video') return `<article class="chat-gallery-tile">
          <button type="button" class="chat-gallery-thumb video" data-cg-open="${esc(m.id)}" aria-label="شغّل الفيديو">
            <video src="${esc(a.url)}" preload="metadata" muted playsinline></video>
            <span class="chat-gallery-play">${icon('play')}</span></button>${meta}
          ${m.text ? `<span class="chat-gallery-caption">${esc(m.text)}</span>` : ''}</article>`;
        if (a.kind === 'audio') return `<article class="chat-gallery-row">
          <span class="chat-gallery-row-ic">🎤</span>
          <span class="chat-gallery-row-main"><b>فويس من ${esc(sender(m))}</b>
            <small>${fmtDate(m.at)}${m.text ? ' • ' + esc(m.text) : ''}</small>
            <audio src="${esc(a.url)}" controls preload="metadata"></audio></span>${actionBtns(m)}</article>`;
        return `<article class="chat-gallery-row">
          <span class="chat-gallery-row-ic">📎</span>
          <span class="chat-gallery-row-main"><b dir="auto">${esc(a.name || 'ملف مرفق')}</b>
            <small>${fmtAttSize(a.size)} • ${esc(sender(m))} • ${fmtDate(m.at)}</small>
            ${m.text ? `<small>${esc(m.text)}</small>` : ''}</span>${actionBtns(m)}</article>`;
      };
      const bindItems = () => {
        const byId = {}; items.forEach(m => { byId[m.id] = m; });
        bodyEl.querySelectorAll('img,video,audio').forEach(retryMedia72);
        bodyEl.querySelectorAll('[data-cg-open]').forEach(b => b.onclick = () => {
          const m = byId[b.dataset.cgOpen]; if (m && m.attachment) openMediaViewer(m.attachment);
        });
        bodyEl.querySelectorAll('[data-cg-save]').forEach(b => b.onclick = () => {
          const m = byId[b.dataset.cgSave]; if (m && m.attachment) saveMedia(m.attachment);
        });
        bodyEl.querySelectorAll('[data-cg-star]').forEach(b => b.onclick = async () => {
          b.disabled = true;
          try {
            const d = await api('/api/chat/star', { method:'POST', body:{ username, msgId:b.dataset.cgStar } });
            const m = byId[b.dataset.cgStar]; if (m) m.starredByMe = d.starredByMe;
            if (starredTotal !== null) starredTotal = Math.max(0, starredTotal + (d.starredByMe ? 1 : -1));
            toast(d.starredByMe ? 'اتميزت بنجمة ⭐' : 'اتشالت النجمة');
            load(true);
            if (tab === 'starred' && !d.starredByMe) await loadTab('starred');
            else { renderTabs(); renderItems(); }
          } catch (e) { b.disabled = false; err(e.message); }
        });
        bodyEl.querySelectorAll('[data-cg-jump]').forEach(b => b.onclick = () => {
          const id = b.dataset.cgJump; close();
          setTimeout(() => {
            const el = document.querySelector(`[data-msg="${CSS.escape(id)}"]`);
            if (!el) { toast('الرسالة مش ظاهرة في الشات دلوقتي'); return; }
            el.scrollIntoView({ behavior:'smooth', block:'center' });
            el.classList.add('msg-highlight');
            setTimeout(() => el.classList.remove('msg-highlight'), 2200);
          }, 60);
        });
        bodyEl.querySelectorAll('audio').forEach(a => a.addEventListener('play', () =>
          bodyEl.querySelectorAll('audio').forEach(x => { if (x !== a) x.pause(); })));
      };
      const renderItems = () => {
        if (!items.length) {
          bodyEl.innerHTML = `<div class="chat-gallery-empty">${tab === 'starred'
            ? '⭐ لسه ما ميّزتش أي رسالة هنا.<br><span class="muted">دوس نجمة على أي رسالة وهتلاقيها هنا.</span>'
            : 'لسه مفيش ' + (tab === 'all' ? 'وسائط' : kindLabel(tab)) + ' في المحادثة دي.'}</div>`;
        } else {
          const grid = tab !== 'starred' && items.every(m => m.attachment && ['image','video'].includes(m.attachment.kind));
          bodyEl.innerHTML = `<div class="${grid ? 'chat-gallery-grid' : 'chat-gallery-list'}">${items.map(itemHtml).join('')}</div>`;
        }
        moreBtn.hidden = nextOffset === null;
        bindItems();
      };
      async function loadTab(nextTab, append = false) {
        if (loading) return;
        loading = true; tab = nextTab; renderTabs();
        if (!append) { items = []; nextOffset = null;
          bodyEl.innerHTML = '<p class="muted" style="text-align:center;padding:24px">بنجيب الوسائط…</p>'; moreBtn.hidden = true; }
        try {
          if (tab === 'starred') {
            const d = await api('/api/chat/' + encodeURIComponent(username) + '/starred');
            items = d.items || []; starredTotal = d.total ?? items.length; nextOffset = null;
          } else {
            const offset = append && nextOffset !== null ? nextOffset : 0;
            const d = await api('/api/chat/' + encodeURIComponent(username) + '/media?kind=' +
              encodeURIComponent(tab) + '&offset=' + offset + '&limit=36');
            counts = d.counts || counts;
            items = append ? items.concat(d.items || []) : (d.items || []);
            nextOffset = d.nextOffset;
            if (starredTotal === null) {
              api('/api/chat/' + encodeURIComponent(username) + '/starred')
                .then(sd => { starredTotal = sd.total ?? (sd.items || []).length; if (ov.isConnected) renderTabs(); })
                .catch(() => {});
            }
          }
          if (!ov.isConnected) return;
          renderTabs(); renderItems();
        } catch (e) {
          if (ov.isConnected) bodyEl.innerHTML = `<div class="chat-gallery-empty">مش قادر أجيب الوسائط دلوقتي.<br><button class="btn ghost small" id="cg-retry" style="margin-top:10px">جرّب تاني</button></div>`;
          const retry = ov.querySelector('#cg-retry');
          if (retry) retry.onclick = () => loadTab(tab);
        } finally { loading = false; }
      }
      moreBtn.onclick = () => loadTab(tab, true);
      renderTabs();
      loadTab(tab);
    };
    const load = async force => {
      if (token !== chatToken || !$('#ch-msgs')) return;
      try {
        const d = await api('/api/chat/' + username);
        const dot = $('#ch-online-dot'); if (dot) dot.style.display = d.peer?.online ? 'inline-block' : 'none';
        const spec = $('#ch-peer-spec');
        if (spec && d.peer) spec.dataset.presence = d.peer.online ? 'متصل دلوقتي' : '';
        const sig = (d.peer?.online ? 'on' : 'off') + '|' + d.messages.map(m => m.id + ':' + (m.seenAt || 0) + ':' + (m.deliveredAt || 0) + ':' + m.loveCount + ':' + (m.lovedByMe ? 1 : 0) + ':' + JSON.stringify(m.reactions || []) + ':' + (m.starredByMe ? 1 : 0) + ':' + (m.deleted ? 1 : 0)).join('|');
        if (!force && sig === lastSig) return; // don't restart playing media
        const box = $('#ch-msgs');
        const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
        lastSig = sig;
        let lastDay = '';
        box.innerHTML = d.messages.map(m => {
          const day = new Date(m.at).toDateString();
          const pill = day !== lastDay ? dayPill(m.at) : '';
          lastDay = day;
          return pill + msgHtml(m);
        }).join('') || '<div class="muted" style="text-align:center;margin-top:18px">ابدأ الكلام 👋</div>';
        const attById = {};
        d.messages.forEach(m => { if (m.attachment) attById[m.id] = m.attachment; });
        box.querySelectorAll('[data-save]').forEach(b => b.onclick = e => {
          e.stopPropagation(); const a = attById[b.dataset.save]; if (a) saveMedia(a);
        });
        box.querySelectorAll('[data-file-save]').forEach(b => b.onclick = e => {
          e.stopPropagation(); const a = attById[b.dataset.fileSave]; if (a) saveMedia(a);
        });
        box.querySelectorAll('img[data-media],video[data-media],audio[data-audio]').forEach(retryMedia72);
        box.querySelectorAll('img[data-media]').forEach(el => el.onclick = () => {
          const a = attById[el.dataset.media]; if (a) openMediaViewer(a);
        });
        box.querySelectorAll('[data-react]').forEach(b => b.onclick = async () => {
          try { await api('/api/chat/react', { method: 'POST', body: { username, msgId: b.dataset.react } }); load(true); }
          catch (e) { err(e.message); }
        });
        box.querySelectorAll('[data-star]').forEach(b => b.onclick = async e => {
          e.stopPropagation();
          try {
            const d = await api('/api/chat/star', { method: 'POST', body: { username, msgId: b.dataset.star } });
            toast(d.starredByMe ? 'اتميزت بنجمة ⭐' : 'اتشالت النجمة');
            load(true);
          } catch (e2) { err(e2.message); }
        });
        const doDelete = async (msgId, mode) => {
          const q = mode === 'everyone'
            ? 'تحذف الرسالة لدى الجميع؟ هتختفي من عندك وعند صاحبك ويظهر مكانها «تم حذف هذه الرسالة».'
            : 'تحذف الرسالة لديك بس؟ هتختفي من عندك وهتفضل موجودة عند صاحبك.';
          if (!await confirmModal(q)) return;
          try { await api('/api/chat/delete', { method: 'POST', body: { username, msgId, mode } });
            const sh = $('#ch-del-sheet'); if (sh) sh.innerHTML = ''; load(true); }
          catch (e) { err(e.message); }
        };
        const msgById = {};
        d.messages.forEach(m => { msgById[m.id] = m; });
        const toast = txt => {
          document.querySelector('.chat-toast')?.remove();
          const t = document.createElement('div'); t.className = 'chat-toast'; t.textContent = txt;
          document.querySelector('.chat-card')?.appendChild(t);
          setTimeout(() => t.remove(), 2200);
        };
        const closeMenu = () => document.querySelector('.msg-menu-wrap')?.remove();
        const showReplyBar = () => {
          const bar = $('#ch-reply-bar'); if (!bar) return;
          if (!replyTo) { bar.innerHTML = ''; return; }
          bar.innerHTML = `<div class="reply-bar"><span class="reply-bar-main"><b>رد على ${esc(replyTo.author)}</b><span>${esc(replyTo.text || ({image:'📷 صورة',video:'🎥 فيديو',audio:'🎤 فويس',file:'📎 ملف',location:'📍 موقع'})[replyTo.kind] || '')}</span></span><button class="chat-plain-btn" id="ch-reply-x" aria-label="إلغاء الرد">✕</button></div>`;
          $('#ch-reply-x').onclick = () => { replyTo = null; showReplyBar(); };
        };
        const copyText = async txt => {
          try { await navigator.clipboard.writeText(txt); }
          catch (e) {
            const ta = document.createElement('textarea'); ta.value = txt;
            document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); } catch (e2) {}
            ta.remove();
          }
          toast('اتنسخت ✓');
        };
        const showForwardPicker = m => {
          closeMenu();
          const wrap = document.createElement('div'); wrap.className = 'msg-menu-wrap';
          wrap.innerHTML = `<div class="fwd-sheet"><b>↪ توجيه الرسالة إلى…</b><div class="fwd-list"><p class="muted">بنجيب أصدقائك…</p></div><button class="btn ghost small" data-fwd-cancel>إلغاء</button></div>`;
          document.querySelector('.chat-card')?.appendChild(wrap);
          wrap.onclick = e => { if (e.target === wrap) closeMenu(); };
          wrap.querySelector('[data-fwd-cancel]').onclick = closeMenu;
          api('/api/friends').then(fd => {
            const list = wrap.querySelector('.fwd-list');
            list.innerHTML = fd.friends.length ? fd.friends.map(u =>
              `<button class="fwd-item" data-fwd-to="${esc(u.username)}">${u.photo ? `<img class="mini-ava" src="${esc(u.photo)}" alt="">` : '<span class="msg-avatar">' + esc((u.name || '؟').charAt(0)) + '</span>'}<span><b>${esc(u.name)}</b><span class="muted">@${esc(u.username)}</span></span></button>`).join('')
              : '<p class="muted">لسه معندكش أصدقاء تانيين توجهلهم.</p>';
            list.querySelectorAll('[data-fwd-to]').forEach(b => b.onclick = async () => {
              b.disabled = true;
              try { await api('/api/chat/forward', { method: 'POST', body: { username, msgId: m.id, toUsername: b.dataset.fwdTo } });
                closeMenu(); toast('اتوجّهت ✓'); if (b.dataset.fwdTo === username) load(true); }
              catch (e) { err(e.message); closeMenu(); }
            });
          }).catch(e => { err(e.message); closeMenu(); });
        };
        const showMsgMenu = (m, el) => {
          closeMenu();
          const wrap = document.createElement('div'); wrap.className = 'msg-menu-wrap';
          const att = attById[m.id];
          const item = (act, ic, label, cls) =>
            `<button class="msg-menu-item ${cls || ''}" data-menu="${act}">${icon(ic)}<span>${label}</span></button>`;
          const mineNow = Array.isArray(m.reactions) ? m.reactions.filter(r => r.mine).map(r => r.e) : [];
          wrap.innerHTML = `<div class="msg-menu">
            <div class="react-bar" role="group" aria-label="ريأكت على الرسالة">${REACT_EMOJIS.map(e =>
              `<button type="button" class="react-emoji${mineNow.includes(e) ? ' on' : ''}" data-emoji="${e}" aria-label="ريأكت ${e}">${e}</button>`).join('')}</div>
            ${item('reply', 'reply', 'رد')}
            ${item('star', 'star', m.starredByMe ? 'شيل النجمة' : 'ميّز بنجمة')}
            ${m.text ? item('copy', 'copy', 'نسخ') : ''}
            ${item('forward', 'forward', 'توجيه')}
            ${att ? item('save', 'download', 'حفظ') : ''}
            ${item('delete', 'trash', 'حذف', 'danger')}
          </div>`;
          document.querySelector('.chat-card')?.appendChild(wrap);
          const menu = wrap.querySelector('.msg-menu');
          const r = el.getBoundingClientRect();
          menu.style.top = Math.max(70, Math.min(innerHeight - 300, r.bottom + 6)) + 'px';
          if (m.mine) menu.style.left = Math.max(12, r.left) + 'px';
          else menu.style.right = Math.max(12, innerWidth - r.right) + 'px';
          wrap.onclick = e => { if (e.target === wrap) closeMenu(); };
          menu.querySelectorAll('[data-emoji]').forEach(b => b.onclick = async e2 => {
            e2.stopPropagation();
            const em = b.dataset.emoji;
            closeMenu();
            try { await api('/api/chat/react', { method: 'POST', body: { username, msgId: m.id, emoji: em } }); load(true); }
            catch (e3) { err(e3.message); }
          });
          menu.querySelectorAll('[data-menu]').forEach(b => b.onclick = () => {
            const act = b.dataset.menu;
            if (act === 'reply') {
              replyTo = { id: m.id, author: m.mine ? 'نفسك' : (peerName || username),
                text: m.text || '', kind: m.location ? 'location' : att ? att.kind : 'text' };
              closeMenu(); showReplyBar(); $('#ch-in')?.focus();
            } else if (act === 'star') {
              closeMenu();
              api('/api/chat/star', { method: 'POST', body: { username, msgId: m.id } })
                .then(d => { toast(d.starredByMe ? 'اتميزت بنجمة ⭐' : 'اتشالت النجمة'); load(true); })
                .catch(e => err(e.message));
            } else if (act === 'copy') { closeMenu(); copyText(m.text || ''); }
            else if (act === 'forward') showForwardPicker(m);
            else if (act === 'save') { closeMenu(); if (att) saveMedia(att); }
            else if (act === 'delete') {
              menu.innerHTML = `<div class="msg-menu-title">حذف الرسالة</div>
                ${item('del-me', 'trash', 'حذف لديّ')}
                ${m.mine ? item('del-all', 'trash', 'حذف لدى الجميع', 'danger') : ''}
                ${item('cancel', 'chevron', 'إلغاء')}`;
              menu.querySelectorAll('[data-menu]').forEach(b2 => b2.onclick = () => {
                if (b2.dataset.menu === 'del-me') { closeMenu(); doDelete(m.id, 'me'); }
                else if (b2.dataset.menu === 'del-all') { closeMenu(); doDelete(m.id, 'everyone'); }
                else closeMenu();
              });
            }
          });
        };
        box.querySelectorAll('[data-del]').forEach(b => b.onclick = e => {
          e.stopPropagation();
          const wrapEl = b.closest('[data-msg]');
          const m = msgById[b.dataset.del];
          if (m && wrapEl) showMsgMenu(m, wrapEl);
        });
        box.querySelectorAll('[data-msg]').forEach(el => {
          let pressTimer = null, longPressed = false;
          el.addEventListener('pointerdown', e => {
            if (e.target.closest('button,a,video,audio')) return;
            longPressed = false;
            pressTimer = setTimeout(() => { longPressed = true;
              const m = msgById[el.dataset.msg]; if (m) showMsgMenu(m, el); }, 500);
          });
          ['pointerup','pointerleave','pointercancel'].forEach(ev =>
            el.addEventListener(ev, () => { if (pressTimer) clearTimeout(pressTimer); }));
          el.addEventListener('click', e => {
            if (longPressed || e.target.closest('button,a,video,audio,summary')) return;
            const m = msgById[el.dataset.msg]; if (m) showMsgMenu(m, el);
          });
          el.addEventListener('contextmenu', e => {
            e.preventDefault();
            const m = msgById[el.dataset.msg]; if (m) showMsgMenu(m, el);
          });
        });
        // فويس: تشغيل/إيقاف + مدة + تقدم الموجة
        box.querySelectorAll('[data-voice]').forEach(btn => {
          const audio = box.querySelector(`[data-audio="${btn.dataset.voice}"]`);
          const dur = box.querySelector(`[data-dur="${btn.dataset.voice}"]`);
          const bars = box.querySelectorAll(`[data-wave="${btn.dataset.voice}"] i`);
          if (!audio) return;
          const fmt = sec => isFinite(sec) ? Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0') : '0:00';
          audio.addEventListener('loadedmetadata', () => { if (dur) dur.textContent = fmt(audio.duration); });
          audio.addEventListener('timeupdate', () => {
            if (dur && audio.duration) dur.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
            const frac = audio.duration ? audio.currentTime / audio.duration : 0;
            bars.forEach((bar, i) => bar.classList.toggle('played', i / bars.length <= frac));
          });
          audio.addEventListener('ended', () => { btn.innerHTML = icon('play');
            bars.forEach(bar => bar.classList.remove('played'));
            if (dur) dur.textContent = fmt(audio.duration); });
          btn.onclick = e => {
            e.stopPropagation();
            box.querySelectorAll('audio').forEach(a2 => { if (a2 !== audio) a2.pause(); });
            box.querySelectorAll('[data-voice]').forEach(b2 => { if (b2 !== btn) b2.innerHTML = icon('play'); });
            if (audio.paused) {
              btn.innerHTML = icon('pause');
              audio.play().catch(async () => {
                try { audio.load(); await audio.play(); }
                catch (e) { btn.innerHTML = icon('play'); err('مش قادر أشغّل الفويس دلوقتي، اتأكد من النت وجرّب تاني'); }
              });
            }
            else { audio.pause(); btn.innerHTML = icon('play'); }
          };
        });
        if (force || nearBottom) box.scrollTop = box.scrollHeight;
      } catch (e) { err(e.message); }
    };
    const fmtSize = n => n >= 1e6 ? (n / 1e6).toFixed(1) + ' ميجا' : Math.max(1, Math.round(n / 1000)) + ' كيلوبايت';
    const clearPending = () => { if (pendingAtt && pendingAtt.url) URL.revokeObjectURL(pendingAtt.url); pendingAtt = null; };
    const showPending = () => {
      const box = $('#ch-pending'); if (!box) return;
      if (!pendingAtt) { box.innerHTML = ''; return; }
      const a = pendingAtt;
      const prev = a.kind === 'file' ? fileCard(a, 'pending')
        : a.kind === 'image' ? `<img class="chat-img" src="${esc(a.url)}" alt="صورة هتتبعت">`
        : a.kind === 'video' ? `<video class="chat-video" src="${esc(a.url)}" controls preload="metadata" playsinline></video>`
        : `<audio class="chat-audio" src="${esc(a.url)}" controls></audio>`;
      box.innerHTML = `<div class="pending-att">${prev}
        <div class="muted" style="display:flex;align-items:center;gap:7px"><span class="incoming-ic ${{ image: 'ib-purple', video: 'ib-blue', audio: 'ib-pink', file: 'ib-gold' }[a.kind]}" style="width:34px;height:34px;margin:0">${icon({ image: 'image', video: 'film', audio: 'mic', file: 'paperclip' }[a.kind], 'sm')}</span><span>${({ image: 'صورة', video: 'فيديو', audio: 'فويس', file: 'ملف ' + (a.name || '') })[a.kind]} (${fmtSize(a.size)}) جاهز يتبعت بجودته الأصلية — اكتب كلمة معاه لو عايز ودوس «ابعت»</span></div>
        <div id="ch-upload-progress"></div>
        <button class="btn ghost small" id="ch-pending-del">شيل المرفق</button></div>`;
      $('#ch-pending-del').onclick = () => { clearPending(); showPending(); };
    };
    const pickFile = async (file, kind) => {
      if (!file) return;
      err('');
      try {
        if (file.size > 500e6) throw new Error('الملف أكبر من حد الأمان ٥٠٠ ميجا، جرّب ملف أصغر من كده');
        if (file.size < (kind === 'file' ? 1 : 100)) throw new Error('الملف فاضي أو ناقص، جرّب ملف تاني');
        clearPending();
        let blob = file, name = file.name || '';
        const type = String(file.type || '').toLowerCase();
        if (kind === 'image' && (/heic|heif/.test(type) || /\.(heic|heif)$/i.test(name) || file.size > 12e6)) {
          try {
            const bmp = await createImageBitmap(file);
            const scale = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(bmp.width * scale));
            c.height = Math.max(1, Math.round(bmp.height * scale));
            c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
            const jpg = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
            if (jpg && jpg.size >= 100) { blob = jpg; name = (name.replace(/\.[^.]+$/, '') || 'zar3a-image') + '.jpg'; }
          } catch (e) { /* keep original if this phone cannot decode it */ }
        }
        pendingAtt = { kind, blob, name, size: blob.size, url: URL.createObjectURL(blob) };
        showPending();
      } catch (e) { err(e.message || 'مش قادر أجهز الملف'); }
    };
    $('#ch-cam').onclick = () => zar3aCameraPick($('#ch-file-cam'), f => pickFile(f, 'image'), err);
    $('#ch-img').onclick = () => $('#ch-file-img').click();
    $('#ch-vid').onclick = () => $('#ch-file-vid').click();
    $('#ch-attach').onclick = () => $('#ch-file-attach').click();
    $('#ch-file-cam').onchange = e => pickFile(e.target.files[0], 'image');
    $('#ch-file-img').onchange = e => pickFile(e.target.files[0], 'image');
    $('#ch-file-vid').onchange = e => pickFile(e.target.files[0], 'video');
    $('#ch-file-attach').onchange = e => { pickFile(e.target.files[0], 'file'); e.target.value = ''; };
    // voice note recording
    $('#ch-mic').onclick = async () => {
      if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { err('المتصفح ده مش بيدعم تسجيل الفويس، جرّب Chrome'); return; }
      let stream;
      try { stream = await getZar3aUserMedia({ audio: true }, 'تسجل فويس'); }
      catch (e) { if (!e || e.name !== 'Zar3aPermissionCancelled') err('مش قادر أوصل للمايك، ' + permHint('المايك')); return; }
      const mime = ['audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']
        .find(t => MediaRecorder.isTypeSupported(t)) || '';
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recChunks = []; recSecs = 0;
      recorder.ondataavailable = e => { if (e.data.size) recChunks.push(e.data); };
      recorder.onstop = async () => {
        clearInterval(recTimer);
        stream.getTracks().forEach(t => t.stop());
        const mic = $('#ch-mic'); if (mic) { mic.classList.remove('recording'); mic.innerHTML = icon('mic'); mic.title = 'سجّل فويس'; }
        const blob = new Blob(recChunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 500) { err('الفويس قصير أوي، سجّل تاني'); return; }
        clearPending();
        pendingAtt = { kind: 'audio', blob, name: 'voice.' + ((blob.type||'').includes('mp4')?'m4a':(blob.type||'').includes('ogg')?'ogg':(blob.type||'').includes('aac')?'aac':'webm'), size: blob.size, url: URL.createObjectURL(blob) };
        showPending();
      };
      recorder.start();
      { const mic = $('#ch-mic'); mic.classList.add('recording'); mic.title = 'دوس عشان توقف التسجيل'; mic.innerHTML = icon('stop','sm') + '<span>0:00</span>'; }
      recTimer = setInterval(() => {
        recSecs++;
        const mic = $('#ch-mic');
        if (mic) mic.innerHTML = icon('stop','sm') + '<span>' + Math.floor(recSecs / 60) + ':' + String(recSecs % 60).padStart(2, '0') + '</span>';
      }, 1000);
    };
    const blobChunkB64 = async (blob, start, end) => {
      const buf = new Uint8Array(await blob.slice(start, end).arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
      return btoa(bin);
    };
    const attMime = a => {
      const mt = String(a.blob.type || '').split(';')[0].toLowerCase();
      if (mt) return mt;
      const ext = (a.name.split('.').pop() || '').toLowerCase();
      return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic',
        mp4: 'video/mp4', mov: 'video/quicktime', webm: a.kind === 'audio' ? 'audio/webm' : 'video/webm', mkv: 'video/x-matroska',
        mp3: 'audio/mpeg', m4a: 'audio/x-m4a', ogg: 'audio/ogg', wav: 'audio/wav',
        pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        txt: 'text/plain', csv: 'text/csv', zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed', gz: 'application/gzip' }[ext]
        || ({ image: 'image/jpeg', video: 'video/mp4', audio: 'audio/webm', file: 'application/octet-stream' })[a.kind];
    };
    const send = async () => {
      const t = $('#ch-in').value.trim();
      if (!t && !pendingAtt) return;
      const btn = $('#ch-send'); btn.disabled = true; err('');
      try {
        let attachment = null;
        if (pendingAtt) {
          const mime = attMime(pendingAtt);
          attachment = { kind: pendingAtt.kind, name: pendingAtt.name, size: pendingAtt.blob.size, mime };
          // v90: الملفات الصغيرة (الفويس والصور) بتتبعت في نفس الطلب — الرسالة تطلع
          // على طول أول ما تدوس إرسال من غير دورة رفع منفصلة. الكبيرة بتتقسم أجزاء.
          const RAW = 300000, size = pendingAtt.blob.size, total = Math.max(1, Math.ceil(size / RAW));
          const head = 'data:' + mime + ';base64,';
          const prog = $('#ch-upload-progress');
          if (size <= 600000) {
            attachment.dataUrl = head + await blobChunkB64(pendingAtt.blob, 0, size);
            if (prog) prog.innerHTML = '<div class="muted">بيتبعت…</div>';
          } else {
            const uploadId = clientUid72('up');
            let done = 0;
            const setProg = () => {
              const pct = Math.round(done / total * 100);
              btn.innerHTML = '<span style="font-size:.72rem;font-weight:900">' + pct + '%</span>';
              if (prog) prog.innerHTML = `<div class="upload-progress"><div style="width:${pct}%"></div></div><div class="muted">بيترفع ${pct}% — الملفات الكبيرة بتاخد وقت على قد النت، ما تقفلش الشات</div>`;
            };
            setProg();
            const pushChunk = async i => {
              const chunk = (i === 0 ? head : '') + await blobChunkB64(pendingAtt.blob, i * RAW, Math.min(size, (i + 1) * RAW));
              let d = null, lastErr = null;
              for (let attempt = 0; attempt < 5 && !d; attempt++) {
                try { d = await api('/api/chat/upload-chunk', { method: 'POST', timeout: 60000, body: {
                  kind: pendingAtt.kind, uploadId, index: i, total, chunk,
                  size, mime, name: pendingAtt.name, rawChunkBytes: RAW } }); }
                catch (e) { lastErr = e; await new Promise(r => setTimeout(r, Math.min(6000, 900 * (attempt + 1)))); }
              }
              if (!d) throw lastErr || new Error('الرفع وقف، اتأكد من النت وجرّب تبعت تاني');
              done++; setProg();
            };
            const queue = Array.from({ length: total }, (_, i) => i);
            await Promise.all(Array.from({ length: Math.min(3, total) }, async () => {
              while (queue.length) await pushChunk(queue.shift());
            }));
            if (prog) prog.innerHTML = `<div class="upload-progress"><div style="width:100%"></div></div><div class="muted">اترفع ١٠٠٪ ✅ بيتبعت دلوقتي…</div>`;
            attachment.uploadId = uploadId; attachment.rawChunkBytes = RAW;
          }
        }
        const clientId = clientUid72('c');
        let sent = null, sendErr = null;
        for (let attempt = 0; attempt < 5 && !sent; attempt++) {
          try { sent = await api('/api/chat/' + username, { method: 'POST', timeout: 60000, body: { text: t, attachment, clientId, replyToId: replyTo ? replyTo.id : undefined } }); }
          catch (e) { sendErr = e; await new Promise(r => setTimeout(r, 1200 * (attempt + 1))); }
        }
        if (!sent) throw sendErr || new Error('الرسالة ما اتبعتتش، جرّب تاني');
        replyTo = null; const rb = $('#ch-reply-bar'); if (rb) rb.innerHTML = '';
        $('#ch-in').value = ''; clearPending(); showPending();
        await load(true);
      } catch (e) { err(e.message); }
      btn.disabled = false; btn.innerHTML = icon('send');
    };
    $('#ch-send').onclick = send;
    $('#ch-in').onkeydown = e => { if (e.key === 'Enter') send(); };
    $('#ch-call-audio').onclick = () => startCall(username, false, peerName, peerPhoto);
    $('#ch-call-video').onclick = () => startCall(username, true, peerName, peerPhoto);
    $('#ch-back').onclick = () => { document.body.classList.remove('chat-open'); SECTIONS.messages(); };
    $('#ch-more').onclick = () => openChatMoreSheet();
    const attachMenu = $('#ch-attach-menu'), attachToggle = $('#ch-attach-toggle');
    const closeAttachMenu = () => { if (attachMenu) attachMenu.hidden = true; if (attachToggle) attachToggle.setAttribute('aria-expanded','false'); };
    if (attachToggle) attachToggle.onclick = () => {
      const open = attachMenu.hidden; attachMenu.hidden = !open;
      attachToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) registerBackLayer('attach-menu', closeAttachMenu);
    };
    attachMenu?.querySelectorAll('button').forEach(b => b.addEventListener('click', closeAttachMenu));
    $('#ch-quick-voice').onclick = () => $('#ch-mic').click();
    // v155: وردة متوهجة لصاحبك — جنب الدبوس في المرفقات
    $('#ch-quick-rose').onclick = async () => {
      const btn = $('#ch-quick-rose'); if (btn) btn.disabled = true;
      err('');
      try {
        await api('/api/chat/' + username, { method: 'POST', body: { text: '🌹', clientId: clientUid72('c') } });
        await load(true);
        try { if (navigator.vibrate) navigator.vibrate(18); } catch (e) {}
      } catch (e) { err(e.message); }
      if (btn) btn.disabled = false;
    };
    $('#ch-quick-loc').onclick = async () => {
      const sendLocation = () => {
        err('');
        navigator.geolocation.getCurrentPosition(async pos => {
          try { await api('/api/chat/' + username, { method: 'POST', body: { location: { lat: pos.coords.latitude, lon: pos.coords.longitude } } }); load(true); }
          catch (e) { err(e.message); }
        }, async () => {
          const choice = await locationModal({ title: 'مش قادر أحدد موقعك',
            intro: 'غالبًا إذن الموقع مقفول عن زرعة. فعّله بالخطوات دي وبعدين جرّب تاني.',
            primaryLabel: 'جرّب تاني', allowCity: false });
          if (choice && choice.action === 'primary') sendLocation();
        }, { timeout: 15000, maximumAge: 60000 });
      };
      if (!navigator.geolocation) {
        await locationModal({ title: 'تحديد الموقع مش متاح هنا',
          intro: 'المتصفح ده مش بيدعم تحديد الموقع، جرّب من تطبيق زرعة أو Chrome.',
          primaryLabel: 'جرّب تاني', allowCity: false });
        return;
      }
      const choice = await locationModal({ title: 'إرسال موقعك الحالي',
        intro: 'هنطلب إذن الموقع من موبايلك عشان تبعت موقعك الحالي لصاحبك في الشات. دوس «سماح» لما يسألك، وموقعك هيوصل لصاحبك بس.\n\nلو الإذن مقفول، اتبع الخطوات دي:',
        primaryLabel: 'ابعت موقعي', allowCity: false });
      if (choice && choice.action === 'primary') sendLocation();
    };
    load(true);
    chatPollTimer = setInterval(() => {
      if (token !== chatToken || !document.getElementById('ch-msgs')) {
        clearInterval(chatPollTimer); chatPollTimer = null; return;
      }
      load(false);
    }, 3000);
    $('#fr-chat').scrollIntoView({ behavior: 'smooth' });
  }
  if (!chatOnly) $('#fr-go').onclick = async () => {
    const d = await api('/api/users?q=' + encodeURIComponent($('#fr-q').value.trim()));
    $('#fr-results').innerHTML = d.users.map(u => `<div class="surah"><span>${profileLink(u, `${u.photo ? `<img class="mini-ava" src="${esc(u.photo)}" alt="">` : '👤'} ${esc(u.name)}${founderBadge(u)}`)} <span class="muted">@${esc(u.username)}</span></span>
      <button class="btn small" data-add="${esc(u.username)}">ابعت طلب صداقة</button></div>`).join('')
      || '<div class="muted" style="margin-top:8px">مفيش نتائج.</div>';
    bindProfileLinks($('#fr-results'));
    document.querySelectorAll('[data-add]').forEach(b => b.onclick = async () => {
      try { await api('/api/friends/request', { method: 'POST', body: { username: b.dataset.add } }); b.textContent = 'اتبعت ✓'; b.disabled = true; }
      catch (e) { toast(e.message); }
    });
  };
  if (chatOnly) openChat(opts.openUsername, opts.openName || '');
  else { refresh(); loadSugg(true); }
};

// الرسايل — Messenger-style inbox
SECTIONS.messages = async function () {
  section(`<div class="card"><div class="chat-head"><h2 id="msg-title" style="margin:0">💬 الرسايل</h2>
    <button type="button" class="msg-more" id="msg-more" aria-label="إعدادات الرسايل" aria-expanded="false" title="إعدادات الرسايل">${uiIcon('dots')}</button></div>
    <div style="height:10px"></div>
    <input id="msg-q" placeholder="ابحث في المحادثات بالاسم أو اليوزر…">
    <div id="msg-settings-panel"></div>
    <div id="msg-list"><p class="muted" style="margin-top:10px">بنجيب محادثاتك…</p></div></div>`);
  let convs = [];
  // v132: البحث في الرسايل بيدوّر كمان في الأصدقاء نفسهم، مش في المحادثات الموجودة بس —
  // صديق لسه مفيش بينكم كلام (أو محادثته اتمسحت من عندك) كان مش بيظهر في البحث خالص.
  let friendList = null;
  const loadFriends = async () => {
    if (friendList) return friendList;
    try { const d = await api('/api/friends'); friendList = d.friends || []; } catch (e) { friendList = []; }
    return friendList;
  };
  const when = at => {
    if (!at) return '';
    const d = new Date(at), now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const yest = new Date(now); yest.setDate(now.getDate() - 1);
    if (sameDay) return new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' }).format(d);
    if (d.toDateString() === yest.toDateString()) return 'امبارح';
    return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' }).format(d);
  };
  const presence = c => c.online ? '<span class="presence on">🟢 متصل دلوقتي</span>'
    : c.lastActive ? `<span class="presence">آخر نشاط ${when(c.lastActive)}</span>` : '';
  const avatar = c => c.photo
    ? `<span class="conv-ava"><img src="${c.photo}" alt="">${c.online ? '<i class="dot"></i>' : ''}</span>`
    : `<span class="conv-ava">👤${c.online ? '<i class="dot"></i>' : ''}</span>`;
  const open = c => SECTIONS.friends({ openUsername: c.username, openName: c.name });
  const render = () => {
    const q = ($('#msg-q').value || '').trim().toLowerCase();
    const list = convs.filter(c => !q || c.name.toLowerCase().includes(q) || c.username.includes(q));
    // أصدقاء مطابقين للبحث ولسه مش في قايمة المحادثات (مفيش كلام بينكم أو المحادثة اتمسحت)
    const inConvs = new Set(convs.map(c => c.username));
    const newFriends = q ? (friendList || []).filter(f =>
      !inConvs.has(f.username) && ((f.name || '').toLowerCase().includes(q) || (f.username || '').toLowerCase().includes(q))) : [];
    $('#msg-list').innerHTML = (q ? '' : `<div class="conv houka-conv" data-houka-conv role="button" tabindex="0"><span class="conv-ava houka-conv-ava">${houkaIcon('conv-houka')}<i class="dot"></i></span><span class="conv-main"><span class="conv-top"><b>حوكا AI</b></span><span class="presence on">🟢 متصل دلوقتي</span><span class="conv-prev">اسأل أي حاجة 🌱</span></span></div>`) + list.map((c, i) => `
      <div class="conv${c.unread ? ' unread' : ''}" data-conv="${esc(c.username)}" role="button" tabindex="0">
        ${profileLink(c, avatar(c))}
        <span class="conv-main">
          <span class="conv-top">${profileLink(c, `<b>${esc(c.name)}${founderBadge(c)}</b>`)}<span class="conv-time">${c.last ? when(c.last.at) : ''}</span></span>
          <span class="muted" dir="ltr">@${esc(c.username)}</span> ${presence(c)}
          <span class="conv-prev">${c.last ? esc((c.last.mine ? 'أنت: ' : '') + c.last.preview) : 'ابدأ الكلام 💬'}</span>
        </span>
        ${c.unread ? `<span class="conv-badge">${c.unread > 99 ? '99+' : c.unread}</span>` : ''}
        <button type="button" class="conv-del" data-delconv="${esc(c.username)}" aria-label="حذف المحادثة مع ${esc(c.name)}" title="حذف المحادثة">⋯</button>
      </div>`).join('')
      + newFriends.map(f => `
      <div class="conv friend-new" data-friendnew="${esc(f.username)}" role="button" tabindex="0">
        <span class="conv-ava">${f.photo ? `<img src="${esc(f.photo)}" alt="">` : uiIcon('user')}</span>
        <span class="conv-main">
          <span class="conv-top"><b>${esc(f.name)}${founderBadge(f)}</b></span>
          <span class="muted" dir="ltr">@${esc(f.username)}</span>
          <span class="conv-prev">صديق — ابدأ محادثة جديدة مع ${esc(f.name.split(' ')[0])}</span>
        </span>
      </div>`).join('')
      || `<p class="muted" style="margin-top:10px">${convs.length ? 'مفيش محادثة بالاسم ده.' : 'لسه معندكش أصدقاء، ضيف زمايلك من خانة الأصدقاء وابدأوا كلام 💬'}</p>`;
    const delConv = async c => {
      if (!await confirmModal('تحذف محادثتك مع ' + c.name + '؟\nالمحادثة هتختفي من عندك بس، و' + c.name + ' مش هيتأثر. ولو جت رسالة جديدة هترجع تظهر.')) return;
      try {
        await api('/api/chat/delete-conversation', { method: 'POST', body: { username: c.username } });
        convs = convs.filter(x => x.username !== c.username);
        render(); refreshBadge();
      } catch (e) { toast(e.message || 'مش قادر أحذف المحادثة دلوقتي'); }
    };
    document.querySelectorAll('[data-delconv]').forEach(b => b.onclick = e => {
      e.stopPropagation(); e.preventDefault();
      const c = convs.find(x => x.username === b.dataset.delconv); if (c) delConv(c);
    });
    document.querySelectorAll('[data-conv]').forEach(b => {
      let timer = null, sx = 0, sy = 0, suppress = false;
      const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
      b.onpointerdown = e => {
        if (e.target.closest('[data-delconv],[data-profile]')) return;
        sx = e.clientX; sy = e.clientY; cancel();
        timer = setTimeout(() => { suppress = true;
          const c = convs.find(x => x.username === b.dataset.conv); if (c) delConv(c); }, 550);
      };
      b.onpointermove = e => { if (Math.abs(e.clientX - sx) > 12 || Math.abs(e.clientY - sy) > 12) cancel(); };
      b.onpointerup = e => {
        cancel();
        if (Math.abs(e.clientX - sx) > 70 && Math.abs(e.clientX - sx) > Math.abs(e.clientY - sy) * 1.5) {
          suppress = true;
          const c = convs.find(x => x.username === b.dataset.conv); if (c) delConv(c);
        }
      };
      b.onpointercancel = cancel; b.onpointerleave = cancel;
      b.oncontextmenu = e => { e.preventDefault(); };
      b.onclick = () => {
        if (suppress) { suppress = false; return; }
        const c = convs.find(x => x.username === b.dataset.conv); if (c) open(c);
      };
    });
    bindProfileLinks($('#msg-list'));
    document.querySelectorAll('[data-friendnew]').forEach(b => {
      b.onclick = () => {
        const f = (friendList || []).find(x => x.username === b.dataset.friendnew);
        if (f) open(f);
      };
    });
    const hc = document.querySelector('[data-houka-conv]'); if (hc) hc.onclick = () => SECTIONS.houka();
  };
  // v133: إعدادات الرسايل بقت منيو تلات نقط في الهيدر (زي واتساب) بدل زرار مكتوب
  // v134: منيو الرسايل — سمة فاتحة/غامقة صغيرة + الرسائل المميزة بالنجمة من كل المحادثات
  const msgMenu = async (panel) => {
    panel.innerHTML = `<div class="msg-menu">
      <div class="msg-menu-row">
        <span class="msg-menu-label">سمة الرسايل</span>
        <span class="msg-seg" role="group" aria-label="سمة الرسايل">
          <button type="button" data-msgtheme="light" aria-pressed="false">فاتحة</button>
          <button type="button" data-msgtheme="dark" aria-pressed="false">غامقة</button>
        </span>
      </div>
      <div class="msg-menu-row msg-menu-row-btn">
        <span class="msg-menu-label">إعدادات الإشعارات</span>
        <button type="button" class="msg-menu-open" id="msg-sound-open" aria-expanded="false">الأصوات</button>
      </div>
      <div id="msg-sound-box" hidden></div>
      <div class="msg-menu-head">الرسائل المميزة بالنجمة</div>
      <div id="msg-star-list" class="msg-star-list"><p class="muted">بنجيب…</p></div>
    </div>`;
    const seg = panel.querySelectorAll('[data-msgtheme]');
    const mark = () => seg.forEach(b => b.setAttribute('aria-pressed', b.dataset.msgtheme === chatThemePref ? 'true' : 'false'));
    mark();
    seg.forEach(b => b.onclick = async () => {
      const next = validChatThemePref(b.dataset.msgtheme), prev = chatThemePref;
      applyChatTheme(next); mark();
      try { const d = await api('/api/profile', { method: 'POST', body: { chatTheme: next } }); ME = d.user; applyChatTheme(ME.chatTheme || next); mark(); }
      catch (e) { applyChatTheme(prev); mark(); toast(e.message || 'ما قدرناش نحفظ السمة'); }
    });
    const soundBtn = panel.querySelector('#msg-sound-open'), soundBox = panel.querySelector('#msg-sound-box');
    soundBtn.onclick = () => {
      const open = soundBox.hidden;
      soundBox.hidden = !open;
      soundBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      soundBtn.textContent = open ? 'اقفل' : 'الأصوات';
      if (open) { soundBox.innerHTML = '<div id="msg-sound-ui"></div>'; soundSettingsUI(soundBox.querySelector('#msg-sound-ui')); }
      else soundBox.innerHTML = '';
    };
    const list = panel.querySelector('#msg-star-list');
    try {
      const d = await api('/api/chat/starred-all');
      const items = d.items || [];
      list.innerHTML = items.length ? items.map(m => {
        const t = m.deletedAll ? 'رسالة محذوفة' : (m.attachment && !m.text ? ({ image:'صورة', video:'فيديو', audio:'فويس', file:'ملف' })[m.attachment.kind] || 'مرفق' : (m.text || ''));
        return `<button type="button" class="msg-star-row" data-star-open="${esc(m.peer.username)}" data-star-msg="${esc(m.id)}">
          <span class="msg-star-main"><b>${esc(m.peer.name)}</b><span class="muted">${esc(String(t).slice(0, 70))}</span></span>
          <span class="msg-star-time">${when(m.at)}</span></button>`;
      }).join('') : `<p class="muted">لسه مفيش رسايل مميزة. دوس نجمة على أي رسالة وهتلاقيها هنا.</p>`;
      list.querySelectorAll('[data-star-open]').forEach(b => b.onclick = () => {
        const c = convs.find(x => x.username === b.dataset.starOpen) || { username: b.dataset.starOpen, name: b.dataset.starOpen };
        open(c);
      });
    } catch (e) {
      list.innerHTML = `<p class="muted">${esc(e.message || 'مش قادر أجيب الرسايل المميزة دلوقتي')}</p>`;
    }
  };
  $('#msg-more').onclick = e => {
    e.stopPropagation();
    const panel = $('#msg-settings-panel');
    const opening = !panel.innerHTML;
    panel.setAttribute('style', 'flex:1 1 100%;width:100%;max-width:none;align-self:stretch;display:block');
    panel.innerHTML = opening ? '<div class="msg-settings-panel" id="msg-menu-box" style="flex:1 1 100%;width:100%;max-width:none;align-self:stretch;display:block"></div>' : '';
    $('#msg-more').setAttribute('aria-expanded', opening ? 'true' : 'false');
    $('#msg-more').classList.toggle('on', opening);
    if (opening) msgMenu($('#msg-menu-box'));
  };
  $('#msg-q').oninput = render;
  try {
    const d = await api('/api/messages');
    convs = d.conversations || [];
    render();
    loadFriends().then(() => { const el = $('#msg-q'); if (el && el.value.trim()) render(); });
    const mb = $('#msg-badge');
    if (mb) { mb.textContent = d.totalUnread > 99 ? '99+' : d.totalUnread;
      mb.style.display = d.totalUnread ? 'flex' : 'none'; }
  } catch (e) { $('#msg-list').innerHTML = `<p class="muted" style="margin-top:10px">${esc(e.message || 'مش قادر أجيب الرسايل دلوقتي')}</p>`; }
};

// الإشعارات
SECTIONS.notifications = async function () {
  section(`<div class="notifications-shell" aria-labelledby="notifications-title">
    <div class="notifications-topbar"><button type="button" class="notifications-home" id="nt-home"><span>رجوع للرئيسية</span><span aria-hidden="true">←</span></button></div>
    <div class="notif-perm-card" id="nt-perm"><span class="np-ic">🔔</span><div><b id="nt-perm-title">اسمح بالإشعارات</b><span class="np-sub" id="nt-perm-sub">مرة واحدة بس وتفضل مفعّلة على طول.</span></div><button type="button" class="btn small" id="nt-perm-btn">اسمح</button></div>
    <div class="notifications-head"><h2 id="notifications-title">الإشعارات</h2><span class="notifications-new-badge" id="nt-new-badge">بنجيب الجديد…</span><span class="notifications-head-actions"><button type="button" class="notifications-mark-all" id="nt-all" disabled>تحديد الكل كمقروء</button><button type="button" class="notifications-delete-all" id="nt-delete-all" disabled>🗑 مسح الكل</button></span></div>
    <p class="notifications-intro">الصلاة والأذكار والطقس والزراعة والوظائف والأصدقاء وتذكيراتك — وفعّل «إشعارات الشاشة» من الزرار اللي فوق عشان توصلك من فوق حتى والتطبيق مقفول.</p>
    <div class="notifications-list" id="nt-list"><div class="notif-empty">بنجيب إشعاراتك…</div></div></div>
    <div class="card"><h2>⏰ تذكير جديد</h2>
    <label>فكرني بإيه؟</label><input id="rm-text" placeholder="مثال: ري البطاطس / رش المبيد">
    <label>إمتى؟</label><input id="rm-at" type="datetime-local">
    <div style="height:10px"></div><button class="btn" id="rm-add">ضيف التذكير</button>
    <div class="err" id="rm-err"></div><div id="rm-list"></div></div>
    <div class="card" id="np-box"></div>`);
  document.body.classList.add('notifications-open');
  // v144: إذن الإشعارات بقى أول حاجة مثبتة فوق في شاشة الإشعارات، وسماح مرة واحدة بيفضل على طول
  renderNotifPermCard();
  const ntPermBtn = $('#nt-perm-btn');
  if (ntPermBtn) ntPermBtn.onclick = async () => {
    ntPermBtn.disabled = true; ntPermBtn.textContent = '…';
    const ok = await askNotifPermission();
    if (ok && !IN_APP) { try { await enableScreenPush(null, { sendTest: false }); } catch (e) {} }
    renderNotifPermCard();
    if (!ok) toast('الإشعارات لسه مرفوضة — تقدر تسمح بيها من إعدادات الموبايل');
  };
  if (!notifGrantedNow() && !notifAsked()) {
    setTimeout(() => {
      if (!document.getElementById('nt-perm')) return;
      if (notifGrantedNow() || notifAsked()) return;
      askNotifPermission().then(ok => { renderNotifPermCard(); if (ok && !IN_APP) enableScreenPush(null, { sendTest: false }).catch(() => {}); });
    }, 1200);
  }
  $('#nt-home').onclick = () => show('home');
  notifPrefsUI($('#np-box'));
  const when = at => new Intl.DateTimeFormat('ar-EG', { day:'numeric', month:'long', hour:'numeric', minute:'2-digit' }).format(new Date(at));
  const notifWhen = at => {
    const d = new Date(at), now = new Date();
    const dayKey = x => x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (dayKey(d) === dayKey(now)) return new Intl.DateTimeFormat('ar-EG', { hour:'numeric', minute:'2-digit' }).format(d);
    if (dayKey(d) === dayKey(yesterday)) return 'امبارح';
    return new Intl.DateTimeFormat('ar-EG', { day:'numeric', month:'short' }).format(d);
  };
  const renderReminders = async () => {
    try {
      const { items } = await api('/api/reminders');
      const upcoming = items.filter(r => !r.notified);
      $('#rm-list').innerHTML = upcoming.map(r =>
        `<div class="surah"><span>⏰ ${esc(r.text)}<br><span class="muted">${when(r.at)}</span></span>
         <button class="btn ghost small" data-rmdel="${r.id}">حذف</button></div>`).join('')
        || '<p class="muted" style="margin-top:8px">مفيش تذكيرات جاية. تقدر كمان تقول لحوكا: «فكرني بكرة الساعة ٦ أروي البطاطس»</p>';
      document.querySelectorAll('[data-rmdel]').forEach(b => b.onclick = async () => {
        await api('/api/reminders/' + b.dataset.rmdel, { method: 'DELETE' }); renderReminders();
      });
    } catch (e) {}
  };
  const render = async () => {
    try {
      const d = await api('/api/notifications');
      const list = $('#nt-list'); if (!list) return;
      const unread = Number(d.unread || 0);
      const badge = $('#nt-new-badge'), markAll = $('#nt-all'), deleteAll = $('#nt-delete-all');
      if (badge) badge.textContent = unread ? unread + ' جديدة' : 'مفيش جديد';
      if (markAll) markAll.disabled = !unread;
      if (deleteAll) deleteAll.disabled = !d.items.length;
      const byId = Object.fromEntries(d.items.map(n => [n.id, n]));
      list.innerHTML = d.items.map(n => {
        const isPlan = n.meta && n.meta.kind === 'plan-step';
        const iconHtml = (n.target === 'houka' || n.icon === '🤖') ? houkaIcon('notif-houka') : (n.icon === '👥' || n.icon === '🤝' || /طلب صداقة|طلب الصداقة/.test(n.title || '')) ? friendsIcon('notif-friends-box') : (n.icon === '🌅' || /أذكار الصباح/.test((n.title||'')+(n.body||''))) ? azkarIcon('morning','notif-azkar') : (n.icon === '🌇' || /أذكار المساء/.test((n.title||'')+(n.body||''))) ? azkarIcon('evening','notif-azkar') : (n.icon === '📖' || /سورة الكهف|المصحف|القرآن الكريم/.test((n.title||'')+(n.body||''))) ? mushafIcon('notif-mushaf') : (n.icon === '🌙' || /صلِّ على محمد|صلي على محمد|ركن ديني/.test((n.title||'')+(n.body||''))) ? deeniMainIcon('notif-deeni') : (n.icon === '🕌' || /صلاة|أذان/.test((n.title||'')+(n.body||''))) ? prayerTimesIcon('notif-prayer-times') : esc(n.icon || '🔔');
        return `<article class="notif ${n.read ? 'read' : 'unread'}" aria-label="${n.read ? 'إشعار مقروء' : 'إشعار جديد'}: ${esc(n.title || 'إشعار')}">
           <span class="ic" aria-hidden="true">${iconHtml}</span>
           <span class="notif-main"><b class="notif-title">${esc(n.title || 'إشعار')}</b>
           <span class="notif-body">${esc(n.body || '').replace(/\n/g, '<br>')}</span>
           <span class="notif-actions">
             <button class="btn ghost small" data-nt="${n.id}">${isPlan ? '🌱 افتح الخطوة' : 'افتح'}</button>
             ${isPlan ? `<button class="btn small" data-ntdone="${n.id}">✅ تم، خلصتها</button>` : ''}
             <button class="btn ghost small notif-delete" data-ntdel="${n.id}" aria-label="حذف إشعار ${esc(n.title || 'الإشعار')}">🗑 حذف</button>
           </span></span>
           <time class="when" datetime="${new Date(n.at).toISOString()}" title="${esc(when(n.at))}">${esc(notifWhen(n.at))}</time></article>`;
      }).join('')
        || '<div class="notif-empty">مفيش إشعارات لسه 🌱</div>';
      document.querySelectorAll('[data-nt]').forEach(b => b.onclick = async () => {
        const n = byId[b.dataset.nt] || {};
        await api('/api/notifications/read', { method: 'POST', body: { id: b.dataset.nt } }).catch(() => {});
        refreshBadge();
        if (n.meta && n.meta.kind === 'plan-step') return SECTIONS.plans(null, n.meta);
        const t = n.target || 'home';
        if (t === 'home' || !SECTIONS[t]) show('home'); else SECTIONS[t]();
      });
      document.querySelectorAll('[data-ntdel]').forEach(b => b.onclick = async () => {
        const n = byId[b.dataset.ntdel] || {};
        if (!await confirmModal('تحذف إشعار «' + (n.title || 'الإشعار') + '»؟', { title: 'حذف إشعار', okLabel: 'أيوه، احذف', iconText: '🗑' })) return;
        b.disabled = true;
        try {
          await api('/api/notifications/delete', { method: 'POST', body: { id: b.dataset.ntdel } });
          toast('اتحذف الإشعار 🗑');
          await render();
        } catch (e) { b.disabled = false; toast(e.message); }
      });
      document.querySelectorAll('[data-ntdone]').forEach(b => b.onclick = async () => {
        b.disabled = true;
        try {
          await api('/api/notifications/action', { method: 'POST', body: { id: b.dataset.ntdone, action: 'done' } });
          b.textContent = '✅ اتعلّمت تم';
          refreshBadge(); render();
        } catch (e) { b.disabled = false; toast(e.message); }
      });
      refreshBadge();
    } catch (e) { const list = $('#nt-list'); if (list) list.innerHTML = `<div class="notif-empty">${esc(e.message)}</div>`; }
  };
  $('#nt-all').onclick = async () => { const b = $('#nt-all'); b.disabled = true; try { await api('/api/notifications/read', { method: 'POST', body: { all: true } }); await render(); } catch (e) { b.disabled = false; toast(e.message); } };
  $('#nt-delete-all').onclick = async () => {
    const b = $('#nt-delete-all');
    if (!await confirmModal('تمسح كل الإشعارات الحالية؟ التذكيرات الجاية وإعدادات الإشعارات مش هتتأثر.', { title: 'مسح كل الإشعارات', okLabel: 'أيوه، امسح الكل', iconText: '🗑' })) return;
    b.disabled = true;
    try {
      const r = await api('/api/notifications/delete', { method: 'POST', body: { all: true } });
      toast(r.deleted ? 'اتمسحت كل الإشعارات 🗑' : 'مفيش إشعارات تتمسح');
      await render();
    } catch (e) { b.disabled = false; toast(e.message); }
  };
  $('#rm-add').onclick = async () => {
    const err = $('#rm-err'); err.style.display = 'none';
    try {
      const at = new Date($('#rm-at').value).getTime();
      await api('/api/reminders', { method: 'POST', body: { text: $('#rm-text').value, at } });
      $('#rm-text').value = ''; renderReminders();
    } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
  };
  render(); renderReminders();
};

// حسابي
// ---------- v119: كارت الإنجاز — أرقام من بيانات المستخدم الحقيقية ----------
function achDaysWith() {
  const at = ME && ME.created ? Date.parse(ME.created) : 0;
  if (!at || !isFinite(at)) return 1;
  return Math.max(1, Math.floor((Date.now() - at) / 86400000) + 1);
}
function quranDoneList() {
  try { const a = JSON.parse(localStorage.getItem('zar3a_quran_done') || '[]'); return Array.isArray(a) ? a.filter(n => n >= 1 && n <= 114) : []; } catch (e) { return []; }
}
function quranDoneAdd(n) {
  n = +n; if (!(n >= 1 && n <= 114)) return;
  const list = quranDoneList();
  if (list.includes(n)) return;
  list.push(n);
  try { localStorage.setItem('zar3a_quran_done', JSON.stringify(list)); } catch (e) {}
}
// v138: عرض رقم الموبايل في الفورم بالصيغة المحلية 11 رقم (01xxxxxxxxx) حتى لو متخزن 20xxxxxxxxx
const localMobile = v => {
  let s = String(v == null ? '' : v).replace(/[\u0660-\u0669]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^\d]/g, '');
  if (s.startsWith('00')) s = s.slice(2);
  if (s.startsWith('20') && s.length > 10) s = '0' + s.slice(2);
  else if (s.length === 10 && s.startsWith('1')) s = '0' + s;
  return s;
};
SECTIONS.account = async function () {
  const myNavSeq = navSeq;
  section(`<div class="card"><h2>👤 حسابي</h2><p class="muted">بنجيب بياناتك…</p></div>`);
  let counts = { plans: 0, reports: 0, notes: 0, friends: 0 }, photos = 0;
  try { const d = await api('/api/me'); ME = d.user; counts = d.counts || counts; syncThemeFromAccount(); syncChatThemeFromAccount(); paintAvatar(); } catch (e) {}
  try { const dg = await api('/api/diagnose'); photos = Number(dg.total != null ? dg.total : (dg.items || []).length) || 0; } catch (e) {}
  if (myNavSeq !== navSeq || !ME) return; // المستخدم اتنقل لشاشة تانية قبل ما البيانات توصل
  section(`<div class="card" style="text-align:center">
    ${ME.photo ? `<img class="avatar-big" id="ac-photo" src="${ME.photo}" alt="صورتي">`
               : `<div class="avatar-big" id="ac-photo" style="display:flex;align-items:center;justify-content:center;font-size:3rem">👤</div>`}
    <h2 style="margin-top:10px">${esc(ME.name)}</h2>
    ${identityLine(ME)}
    <div class="muted" dir="ltr">@${esc(ME.username)}</div>
    ${ME.isOwner ? '<div style="margin-top:6px"><span class="owner-badge">👑 مؤسس التطبيق — مهندس محمود رضا</span></div>' : ''}
    <div class="stat-grid">
      <div><b>${counts.plans}</b><span>خطة</span></div>
      <div><b>${counts.reports}</b><span>تقرير زيارة</span></div>
      <div><b>${counts.notes}</b><span>ملاحظة</span></div>
      <div><b>${counts.friends}</b><span>صديق</span></div>
    </div>
    <div style="height:12px"></div><button class="btn gold" id="ac-friends" style="width:100%;font-size:1.15rem">${friendsPlainIcon('btn-friends')} أصدقائي${counts.friends ? ' (' + counts.friends + ')' : ''}</button>
    <p class="muted" style="margin-top:6px">شوف أصدقاءك واتكلم معاهم في الشات، وتقدر تلغي أي صداقة في أي وقت.</p>
    <div style="height:10px"></div><button class="btn" id="ac-messages" style="width:100%;font-size:1.15rem">💬 الرسايل</button>
    <p class="muted" style="margin-top:6px">محادثاتك مع أصدقاءك والرسايل اللي لسه ما قريتهاش.</p>
    ${ME.isOwner ? '<div id="ac-admin" style="text-align:right;margin-top:14px"></div>' : ''}
    <label style="text-align:right">صورة البروفايل</label>
    <input id="ac-file" type="file" accept="image/*">
    <div class="flex" style="text-align:right"><div><label>الاسم</label><input id="ac-name" value="${esc(ME.name)}"></div>
    <div><label>رقم الموبايل</label><input id="ac-mobile" inputmode="tel" value="${esc(localMobile(ME.mobile))}"></div></div>
    <div class="flex" style="text-align:right">
      <div><label>ذكر ولا أنثى؟</label><select id="ac-gender">
        <option value="">اختار…</option>
        <option value="male" ${ME.gender === 'male' ? 'selected' : ''}>ذكر</option>
        <option value="female" ${ME.gender === 'female' ? 'selected' : ''}>أنثى</option>
      </select></div>
      <div><label>مهندس ولا مهتم بالزراعة؟</label><select id="ac-role">
        <option value="">اختار…</option>
        <option value="engineer" ${ME.role === 'engineer' ? 'selected' : ''}>مهندس زراعي</option>
        <option value="interested" ${ME.role === 'interested' ? 'selected' : ''}>مهتم بالزراعة</option>
      </select></div>
    </div>
    <div class="flex" style="text-align:right"><div><label>التخصص</label><input id="ac-spec" placeholder="إنتاج نباتي / استزراع سمكي…" value="${esc(ME.specialisation || '')}"></div>
    ${isEgyptian() ? `<div><label>المحافظة</label><input id="ac-gov" placeholder="البحيرة" value="${esc(ME.governorate || '')}"></div>` : ''}</div>
    <label style="text-align:right">نبذة عنك (Bio)</label>
    <textarea id="ac-bio" rows="3" placeholder="مهندس زراعي من…">${esc(ME.bio || '')}</textarea>
    <div class="err" id="ac-err"></div><div class="ok" id="ac-ok"></div>
    <div style="height:12px"></div><button class="btn" id="ac-save">احفظ بياناتي</button></div>
    <div class="card ach-c">
      <div class="ach-c-top"><div class="ach-c-title">إنجازك</div><div class="seal">زرعة</div></div>
      <div class="ach-c-big"><b>${achDaysWith()}</b><span>يوم مع زرعة</span></div>
      <div class="ach-c-line"></div>
      <div class="ach-c-rows">
        <div><span class="ctick">✓</span>${arabicIndic(quranDoneList().length)} سورة خلّصتها</div>
        <div><span class="ctick">✓</span>${arabicIndic(photos)} صورة حلّلتها</div>
      </div>
    </div>
    <div class="card" style="text-align:right"><h2>📄 السيرة الذاتية (CV)</h2>
      <div id="ac-cv-info" class="muted">${ME.cv ? `${esc(ME.cv.name)} • ${(ME.cv.size/1024).toFixed(0)} كيلوبايت • اترفعت ${new Date(ME.cv.at).toLocaleDateString('ar-EG')}` : 'لسه ما رفعتش سيرتك الذاتية.'}</div>
      <label>ارفع CV (PDF أو Word، لحد ٥ ميجا)</label>
      <input id="ac-cv-file" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document">
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px">
        <input id="ac-cv-public" type="checkbox" style="width:auto" ${!ME.cv || ME.cv.public ? 'checked' : ''}>
        اظهر سيرتي الذاتية في بروفايلي لباقي المستخدمين</label>
      <div class="err" id="ac-cv-err"></div><div class="ok" id="ac-cv-ok"></div>
      <div class="flex" style="margin-top:10px">
        <button class="btn small" id="ac-cv-up">${ME.cv ? 'استبدل السيرة الذاتية' : 'ارفع السيرة الذاتية'}</button>
        ${ME.cv ? `<a class="btn small gold" style="text-decoration:none;text-align:center" target="_blank" rel="noopener" href="/api/users/${encodeURIComponent(ME.username)}/cv">👁️ عرض</a>
        <button class="btn ghost small" id="ac-cv-del">حذف</button>` : ''}
      </div></div>
    <div class="card"><h2>🔑 كلمة السر</h2>
      <label>كلمة السر الحالية</label><input id="ac-pw-cur" type="password" autocomplete="current-password">
      <label>كلمة السر الجديدة</label><input id="ac-pw-new" type="password" autocomplete="new-password">
      <div class="err" id="ac-pw-err"></div><div class="ok" id="ac-pw-ok"></div>
      <div style="height:10px"></div><button class="btn ghost" id="ac-pw-go">غيّر كلمة السر</button></div>
    <div class="card"><h2>📧 الجيميل</h2>
      <p class="muted" id="ac-email-state">${ME.email ? (ME.emailOk ? ('متأكد ✅ — ' + esc(ME.email)) : ('غير مؤكد — ' + esc(ME.email) + '. أكّده عشان تقدر ترجّع كلمة السر.')) : 'مفيش جيميل على الحساب (اختياري). ضيفه وأكّده لو عايز ترجّع كلمة السر بكود على الإيميل.'}</p>
      <label>${ME.emailOk ? 'غيّر الجيميل' : 'الجيميل'}</label>
      <input id="ac-email-in" type="email" inputmode="email" autocomplete="email" dir="ltr" style="text-align:left" value="${esc(ME.email || '')}" placeholder="name@gmail.com">
      <div class="err" id="ac-email-err"></div><div class="ok" id="ac-email-ok"></div>
      <div class="flex" style="margin-top:10px">
        <button class="btn small" id="ac-email-send">${ME.emailOk ? 'غيّر وابعت كود' : 'ابعت كود التأكيد'}</button>
        <button class="btn ghost small" id="ac-email-open">عندي كود</button>
      </div>
      <p class="muted" style="margin-top:8px">الجيميل اختياري ومش شرط لاستخدام التطبيق. استعادة كلمة السر بالإيميل بتشتغل بس بعد التأكيد، وكود الاستعادة اللي تحت بيفضل شغال في كل الحالات.</p></div>
    <div class="card"><h2>🆘 كود الاستعادة</h2>
      <p class="muted">كود ٦ أرقام ترجع بيه حسابك لو نسيت كلمة السر. ${ME.hasRecovery ? 'عندك كود متولد قبل كده؛ توليد كود جديد بيلغي القديم.' : 'لسه معملتش كود.'} احفظه في مكان أمان وما تبعتهوش لحد.</p>
      <div id="ac-rec-out" style="text-align:center;font-size:1.8rem;font-weight:900;color:var(--green);direction:ltr"></div>
      <div style="height:8px"></div><button class="btn gold" id="ac-rec-go">ولّد كود استعادة</button></div>
    <div class="card" id="ac-theme"></div>
    <div class="card" id="ac-sounds"></div>
    <div class="card" id="ac-np"></div>
    <div class="card" id="ac-adhan"></div>
    ${supportCardHTML()}
    <div class="card"><button class="btn ghost" id="ac-logout">تسجيل الخروج</button></div>`);
  $('#ac-friends').onclick = () => SECTIONS.friends();
  $('#ac-messages').onclick = () => SECTIONS.messages();
  if (ME.isOwner) (async () => {
    const box = $('#ac-admin'); if (!box) return;
    try {
      const s = await api('/api/admin/stats');
      box.innerHTML = `<div style="background:var(--cream,#f7f3ea);border:2px solid var(--gold);border-radius:14px;padding:14px">
        <h3 style="margin:0 0 8px">👑 لوحة صاحب زرعة</h3>
        <div style="text-align:center"><div style="font-size:2.6rem;font-weight:900;color:var(--green);line-height:1">${s.users}</div>
        <div class="muted">مستخدم مسجل في زرعة</div></div>
        <div class="stat-grid">
          <div><b>${s.plans}</b><span>خطة زراعة</span></div>
          <div><b>${s.reports}</b><span>تقرير زيارة</span></div>
          <div><b>${s.friends}</b><span>صداقة</span></div>
          <div><b>${s.chats}</b><span>رسالة شات</span></div>
        </div>
        <h4 style="margin:12px 0 6px">المستخدمين</h4>
        ${s.list.map(u => `<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #e5ddc8">
          <span><b>${esc(u.name)}</b>${u.isOwner ? ' 👑' : ''} <span class="muted" dir="ltr">@${esc(u.username)}</span></span>
          <span class="muted">${u.joined ? new Date(u.joined).toLocaleDateString('ar-EG') : ''}</span></div>`).join('')}
      </div>`;
    } catch (e) { box.innerHTML = ''; }
  })();
  themeSettingsUI($('#ac-theme'));
  soundSettingsUI($('#ac-sounds'));
  notifPrefsUI($('#ac-np'));
  adhanUI($('#ac-adhan'));
  let photoData = ME.photo || '';
  $('#ac-file').onchange = () => {
    const f = $('#ac-file').files[0]; if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const side = Math.min(img.width, img.height);
      c.width = c.height = 256;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
      photoData = c.toDataURL('image/jpeg', 0.82);
      const el = $('#ac-photo');
      if (el.tagName === 'IMG') el.src = photoData;
      else el.outerHTML = `<img class="avatar-big" id="ac-photo" src="${photoData}" alt="صورتي">`;
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  };
  $('#ac-save').onclick = async () => {
    const err = $('#ac-err'), ok = $('#ac-ok');
    err.style.display = ok.style.display = 'none';
    try {
      const d = await api('/api/profile', { method: 'POST', body: {
        name: $('#ac-name').value, mobile: $('#ac-mobile').value,
        gender: $('#ac-gender').value, role: $('#ac-role').value,
        specialisation: $('#ac-spec').value, ...($('#ac-gov') ? { governorate: $('#ac-gov').value } : {}),
        bio: $('#ac-bio').value, photo: photoData } });
      ME = d.user; paintAvatar(); paintGreeting(); renderIdentityPrompt();
      const okNow=$('#ac-ok'); if(okNow){okNow.textContent='اتحفظت بياناتك يا '+userTitle()+' ✅'; okNow.style.display='block';}
    } catch (e) { const errNow=$('#ac-err'); if(errNow){errNow.textContent=e.message; errNow.style.display='block';} }
  };
  $('#ac-cv-public').onchange = async e => {
    if (!ME.cv) return;
    try { const d = await api('/api/profile/cv/visibility', { method:'POST', body:{ public: e.target.checked } });
      ME.cv = d.cv; const ok = $('#ac-cv-ok');
      ok.textContent = d.cv.public ? 'سيرتك الذاتية ظاهرة في بروفايلك ✅' : 'سيرتك الذاتية مخفية عن الباقيين 🔒';
      ok.style.display = 'block'; }
    catch (err) { e.target.checked = !e.target.checked; toast(err.message); }
  };
  $('#ac-cv-up').onclick = async () => {
    const f = $('#ac-cv-file').files[0];
    const err = $('#ac-cv-err'), ok = $('#ac-cv-ok');
    err.style.display = ok.style.display = 'none';
    if (!f) { err.textContent = 'اختار ملف CV الأول (PDF أو Word)'; err.style.display = 'block'; return; }
    if (f.size > 5e6) { err.textContent = 'الملف كبير أوي، الحد ٥ ميجا'; err.style.display = 'block'; return; }
    if (!/\.(pdf|doc|docx)$/i.test(f.name)) { err.textContent = 'السيرة الذاتية لازم تبقى PDF أو Word'; err.style.display = 'block'; return; }
    const btn = $('#ac-cv-up'); btn.disabled = true; btn.textContent = 'بيرفع…';
    try {
      const dataUrl = await new Promise((res, rej) => { const r = new FileReader();
        r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      const CH = 700000, total = Math.ceil(dataUrl.length / CH);
      let uploadId = null;
      for (let i = 0; i < total; i++) {
        const d = await api('/api/profile/cv/chunk', { method:'POST',
          body:{ uploadId, index:i, total, chunk: dataUrl.slice(i*CH, (i+1)*CH) } });
        uploadId = d.uploadId;
        btn.textContent = `بيرفع… ${i+1}/${total}`;
      }
      const d = await api('/api/profile/cv', { method:'POST',
        body:{ name: f.name, uploadId, public: $('#ac-cv-public').checked } });
      ME.cv = d.cv;
      ok.textContent = 'اترفعت سيرتك الذاتية ✅'; ok.style.display = 'block';
      setTimeout(() => SECTIONS.account(), 700);
    } catch (e) { err.textContent = e.message; err.style.display = 'block';
      btn.disabled = false; btn.textContent = ME.cv ? 'استبدل السيرة الذاتية' : 'ارفع السيرة الذاتية'; }
  };
  const cvDel = $('#ac-cv-del');
  if (cvDel) cvDel.onclick = async () => {
    if (!await confirmModal('متأكد إنك عايز تحذف سيرتك الذاتية؟')) return;
    try { await api('/api/profile/cv', { method:'DELETE' }); ME.cv = null; SECTIONS.account(); }
    catch (e) { toast(e.message); }
  };
  $('#ac-pw-go').onclick = async () => {
    const err = $('#ac-pw-err'), ok = $('#ac-pw-ok');
    err.style.display = ok.style.display = 'none';
    try {
      await api('/api/profile/password', { method: 'POST', body: { current: $('#ac-pw-cur').value, newPassword: $('#ac-pw-new').value } });
      $('#ac-pw-cur').value = $('#ac-pw-new').value = '';
      ok.textContent = 'اتغيرت كلمة السر ✅'; ok.style.display = 'block';
    } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
  };
  $('#ac-rec-go').onclick = async () => {
    if (!await confirmModal('توليد كود جديد هيلغي أي كود قديم. أكمل؟')) return;
    try {
      const d = await api('/api/profile/recovery', { method: 'POST' });
      setText('#ac-rec-out', d.code);
      await noticeModal('كود الاستعادة بتاعك: ' + d.code + '\nاحفظه في مكان أمان، مش هيظهر تاني.', 'كود الاستعادة 🔐', '🔐');
    } catch (e) { toast(e.message); }
  };
  $('#ac-email-send').onclick = async () => {
    const err = $('#ac-email-err'), ok = $('#ac-email-ok');
    err.style.display = ok.style.display = 'none';
    const val = String($('#ac-email-in').value || '').trim();
    if (!val) { err.textContent = 'اكتب جيميلك'; err.style.display = 'block'; return; }
    const btn = $('#ac-email-send'); btn.disabled = true; const old = btn.textContent; btn.textContent = 'جاري الإرسال…';
    try {
      const d = await api('/api/email/send', { method: 'POST', body: { email: val } });
      const me = await api('/api/me').catch(() => null);
      if (me && me.user) ME = me.user;
      emailConfirmSheet({ hint: d.hint });
    } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
    finally { btn.disabled = false; btn.textContent = old; }
  };
  $('#ac-email-open').onclick = () => emailConfirmSheet({});
  $('#ac-logout').onclick = doLogout;
};


// صوّر المحصول — camera diagnosis
SECTIONS.diagnose = async function () {
  section(`<div class="card"><h2>${cropCameraIcon('head-crop-camera')} صوّر المحصول</h2>
    <p class="muted">صوّر النبات أو الورقة المصابة صورة واضحة قريبة، وجاوب على الأسئلة، واحنا نقولك المحصول إيه والأعراض والتشخيص الأقرب والعلاج بالمادة الفعالة. التشخيص مبدئي من الصورة ولا يغني عن فحص ميداني.</p>
    <div class="flex" style="margin-top:10px">
      <button type="button" class="btn gold" id="dg-cam-btn" style="margin:0">${cropCameraPlainIcon('btn-crop-camera')} صوّر بالكاميرا</button><input id="dg-cam" type="file" accept="image/*" capture="environment" hidden>
      <label class="btn ghost" style="text-align:center;margin:0">🖼️ من المعرض<input id="dg-gal" type="file" accept="image/*" hidden></label>
    </div>
    <img id="dg-img" class="diag-img" style="display:none;cursor:pointer" alt="صورة المحصول" title="دوس للتكبير والحفظ">
    <button type="button" class="save-btn" id="dg-save" style="display:none;margin-top:8px;padding:8px 18px">${icon('download','sm')}<span>حفظ الصورة</span></button>
    <div id="dg-quality" class="card" style="display:none;margin-top:10px;border:2px solid #d9a228;background:#fff8e6"></div>
    <label>المحصول (لو عارفه)</label><input id="dg-crop" placeholder="مثال: بطاطس">
    <label>نوع التربة</label>
    <select id="dg-soil"><option value="">اختر…</option><option>رملية</option><option>طينية</option><option>طميية</option><option>مش عارف</option></select>
    <label>طريقة الري وآخر رية</label>
    <div class="flex"><select id="dg-irr"><option value="">طريقة الري…</option><option>غمر</option><option>تنقيط</option><option>رش</option><option>مطر</option></select>
    <input id="dg-lastirr" placeholder="آخر رية: امبارح/من ٣ أيام"></div>
    <label>عمر النبات / مرحلته</label><input id="dg-age" placeholder="مثال: ٤٥ يوم، مرحلة التزهير">
    <label>آخر رش مبيد (إيه وامتى؟)</label><input id="dg-spray" placeholder="مثال: رشيت مانكوزيب من أسبوع / ما رشيتش">
    <label>الأعراض منتشرة إزاي وبدأت امتى؟</label><input id="dg-spread" placeholder="مثال: بقع على الورق القديم من ٣ أيام وبتزيد">
    <label>ملاحظات تانية</label><textarea id="dg-notes" rows="2"></textarea>
    <div class="err" id="dg-err"></div>
    <div style="height:12px"></div><button class="btn" id="dg-go">شخّص الصورة 🌱</button>
    <div id="dg-out"></div></div>
    <div id="dg-history"></div>`);
  let imageData = '', imageQuality = null, qualityAck = false;
  // فحص جودة الصورة قبل الإرسال: وضوح/إضاءة/أبعاد (v31)
  const checkQuality = img => {
    const w = 320, h = Math.max(1, Math.round(320 * img.height / img.width));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
    let px; try { px = ctx.getImageData(0, 0, w, h).data; } catch (e) { return null; }
    const gray = new Float32Array(w * h); let sum = 0;
    for (let i = 0; i < w * h; i++) { gray[i] = 0.299 * px[i*4] + 0.587 * px[i*4+1] + 0.114 * px[i*4+2]; sum += gray[i]; }
    const brightness = sum / (w * h);
    let lapSum = 0, lapSq = 0, n = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, lap = 4 * gray[i] - gray[i-1] - gray[i+1] - gray[i-w] - gray[i+w];
      lapSum += lap; lapSq += lap * lap; n++;
    }
    const blur = n ? (lapSq / n - (lapSum / n) * (lapSum / n)) : 0;
    const reasons = [];
    if (Math.max(img.width, img.height) < 500 || Math.min(img.width, img.height) < 300) reasons.push('أبعاد الصورة صغيرة، قرّب من العرض المصاب');
    if (brightness < 45) reasons.push('الصورة مظلمة، صوّر في نور النهار');
    if (brightness > 235) reasons.push('النور حارق الصورة، ابعد عن الشمس المباشرة والفلاش');
    if (blur < 80) reasons.push('الصورة مهزوزة/مش مركّزة، ثبّت إيدك ودوس على الورقة للفوكس');
    return { width: img.width, height: img.height, brightness: Math.round(brightness), blur: Math.round(blur), reasons };
  };
  const showQuality = () => {
    const box = $('#dg-quality'); if (!box) return;
    if (!imageQuality || !imageQuality.reasons.length || qualityAck) { box.style.display = 'none'; return; }
    box.innerHTML = `<b>${cropCameraPlainIcon('inline-crop-camera')} الصورة مش واضحة، صوّرها كويس</b>
      <p style="margin:6px 0;line-height:1.8">${imageQuality.reasons.map(esc).join(' • ')}.<br>
      الأحسن: قرّب من العرض، نور نهار، فوكس على الورقة، صوّرها من قدام ومن ورا، وصورة للنبات كله.</p>
      <div class="flex"><button type="button" class="btn gold" id="dg-retake" style="margin:0">صوّر تاني</button>
      <button type="button" class="btn ghost" id="dg-continue" style="margin:0">كمّل كده</button></div>`;
    box.style.display = 'block';
    $('#dg-retake').onclick = () => openCropScanner(onFile, $('#dg-cam'), msg => toast(msg));
    $('#dg-continue').onclick = () => { qualityAck = true; box.style.display = 'none'; };
  };
  const onFile = f => {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      imageQuality = checkQuality(img); qualityAck = false;
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      imageData = c.toDataURL('image/jpeg', 0.75);
      const el = $('#dg-img'); el.src = imageData; el.style.display = 'block';
      const sv = $('#dg-save'); if (sv) sv.style.display = 'inline-flex';
      showQuality();
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => toast('مش قادر أقرأ الصورة دي، جرّب صورة تانية');
    img.src = URL.createObjectURL(f);
  };
  $('#dg-img').onclick = () => { if (imageData) openMediaViewer({ kind: 'image', dataUrl: imageData, name: 'zar3a-diagnosis.jpg', mime: 'image/jpeg' }); };
  $('#dg-save').onclick = () => { if (imageData) saveMedia({ kind: 'image', dataUrl: imageData, name: 'zar3a-diagnosis.jpg', mime: 'image/jpeg' }); };
  $('#dg-cam').onchange = e => onFile(e.target.files[0]);
  $('#dg-cam-btn').onclick = () => openCropScanner(onFile, $('#dg-cam'), msg => toast(msg));
  $('#dg-gal').onchange = e => onFile(e.target.files[0]);
  const renderHistory = async () => {
    try {
      const { items } = await api('/api/diagnose');
      $('#dg-history').innerHTML = items.length ? '<div class="card"><h2>🗂️ تشخيصاتي اللي فاتت</h2></div>' + items.map(x =>
        `<div class="card"><div class="muted">${new Intl.DateTimeFormat('ar-EG',{day:'numeric',month:'long',hour:'numeric',minute:'2-digit'}).format(new Date(x.created))}${x.answers && x.answers.crop ? ' • ' + esc(x.answers.crop) : ''}</div>
         <p style="white-space:pre-wrap;line-height:1.8">${esc(x.result)}</p></div>`).join('') : '';
    } catch (e) {}
  };
  $('#dg-go').onclick = async () => {
    const err = $('#dg-err'); err.style.display = 'none';
    if (!imageData) { err.textContent = 'صوّر المحصول أو اختار صورة الأول يا ' + userTitle() + ' 📸'; err.style.display = 'block'; return; }
    if (imageQuality && imageQuality.reasons.length && !qualityAck) { showQuality(); $('#dg-quality').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const btn = $('#dg-go'); btn.disabled = true; btn.textContent = 'بنحلّل الصورة… 🌱';
    try {
      const d = await api('/api/diagnose', { method: 'POST', body: { image: imageData, quality: imageQuality, answers: {
        crop: $('#dg-crop').value, soil: $('#dg-soil').value, irrigation: $('#dg-irr').value,
        lastIrrigation: $('#dg-lastirr').value, age: $('#dg-age').value, lastSpray: $('#dg-spray').value,
        spread: $('#dg-spread').value, notes: $('#dg-notes').value } } });
      if (d.quality === 'unclear') {
        $('#dg-out').innerHTML = `<div class="card" style="border:2px solid #d9a228;background:#fff8e6"><h2>${cropCameraPlainIcon('inline-crop-camera')} الصورة مش واضحة، صوّرها كويس</h2>
          <p style="white-space:pre-wrap;line-height:1.9">${esc(d.result)}</p>
          <button type="button" class="btn gold" id="dg-retake2">صوّر تاني</button></div>`;
        $('#dg-retake2').onclick = () => openCropScanner(onFile, $('#dg-cam'), msg => toast(msg));
      } else {
        $('#dg-out').innerHTML = `<div class="card"><h2>🔍 نتيجة التشخيص المبدئي</h2>
          <p style="white-space:pre-wrap;line-height:1.9">${esc(d.result)}</p>
          <p class="muted" style="margin-top:8px">${PEST_DISCLAIMER} لو الجرعة أو كمية الماء أو PHI مش مكتوبة فوق: ${PEST_UNKNOWN} اتحفظت في تشخيصاتك تحت.</p></div>`;
        renderHistory();
      }
    } catch (e) { err.textContent = e.message; err.style.display = 'block'; }
    btn.disabled = false; btn.textContent = 'شخّص الصورة 🌱';
  };
  renderHistory();
};

// ---------- الأذان ----------
const ADHAN_VOICES = [
 ['alafasy','مشاري راشد العفاسي','https://raw.githubusercontent.com/Kiwifu/adhan-mp3/main/Mishary_Al_Afasy_-_HQ_%28%D9%85%D8%B4%D8%A7%D8%B1%D9%8A_%D8%A7%D9%84%D8%B9%D9%81%D8%A7%D8%B3%D9%8A%29.mp3'],
 ['minshawy','محمد صديق المنشاوي','https://raw.githubusercontent.com/Kiwifu/adhan-mp3/main/Mohamed_Siddiq_El-Minshawi_-_Egypt_1_%28%D9%85%D8%AD%D9%85%D8%AF_%D8%B5%D8%AF%D9%8A%D9%82_%D8%A7%D9%84%D9%85%D9%86%D8%B4%D8%A7%D9%88%D9%8A_-_%D9%85%D8%B5%D8%B1%29.mp3'],
 ['abdulbasit','عبد الباسط عبد الصمد','https://raw.githubusercontent.com/Kiwifu/adhan-mp3/main/Abdulbasit_Abdusamad_1_-_Egypt_%28%D8%B9%D8%A8%D8%AF_%D8%A7%D9%84%D8%A8%D8%A7%D8%B3%D8%B7_%D8%B9%D8%A8%D8%AF_%D8%A7%D9%84%D8%B5%D9%85%D8%AF_-_%D9%85%D8%B5%D8%B1%29.mp3'],
 ['qatami','ناصر القطامي','https://raw.githubusercontent.com/Kiwifu/adhan-mp3/main/Nasser_Al_Qatami_-_HQ_%28%D9%86%D8%A7%D8%B5%D8%B1_%D8%A7%D9%84%D9%82%D8%B7%D8%A7%D9%85%D9%8A%29.mp3'],
 ['alimulla','علي أحمد ملا','https://raw.githubusercontent.com/Kiwifu/adhan-mp3/main/Ali_Ibn_Ahmad_Mala_-_HQ_%28%D8%B9%D9%84%D9%8A_%D8%A8%D9%86_%D8%A3%D8%AD%D9%85%D8%AF_%D9%85%D9%84%D8%A7%29.mp3'],
];
const PRAYER_NAMES = { Fajr:'الفجر', Dhuhr:'الظهر', Asr:'العصر', Maghrib:'المغرب', Isha:'العشاء' };
function adhanSettings() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem('zr3a_adhan') || 'null'); } catch (e) {}
  if (!s && ME && ME.adhan) s = ME.adhan;
  if (!s) s = { voice:'alafasy', enabledAll:true, enabled:{Fajr:true,Dhuhr:true,Asr:true,Maghrib:true,Isha:true}, lat:31.106, lon:30.309, label:'أبو حمص' };
  return s;
}
let adhanAudio = null, adhanTimes = null, adhanPlayed = {};
async function loadAdhanTimes() {
  const s = adhanSettings();
  try { syncAdhanNative(); } catch (e) {}
  const today = new Date().toDateString();
  // v114: مواقيت اليوم محفوظة على الجهاز، فالأذان يشتغل حتى من غير نت
  try {
    const c = JSON.parse(localStorage.getItem('zr3a_adhan_times') || 'null');
    if (c && c.date === today && c.timings) adhanTimes = c.timings;
  } catch (e) {}
  try {
    const ts = Math.floor(Date.now()/1000);
    const d = await (await fetch(`https://api.aladhan.com/v1/timings/${ts}?latitude=${s.lat}&longitude=${s.lon}&method=5`)).json();
    if (d.data && d.data.timings) {
      adhanTimes = d.data.timings;
      try { localStorage.setItem('zr3a_adhan_times', JSON.stringify({ date: today, timings: adhanTimes })); } catch (e) {}
    }
  } catch (e) {}
}
function playAdhan(voiceId) {
  if (!quranAudio.paused) quranAudio.pause();
  const v = ADHAN_VOICES.find(x => x[0] === voiceId) || ADHAN_VOICES[0];
  if (adhanAudio) { adhanAudio.pause(); }
  adhanAudio = new Audio(v[2]);
  return adhanAudio.play();
}
// v114: الأذان بقى بيتحسب بنافذة سماح بدل الدقيقة بالظبط، عشان لو التطبيق كان في الخلفية
// والموبايل بطّأ المؤقت ميفوتش الأذان، ولو رجع للتطبيق بعد الأذان بدقيقتين يلاقي الشاشة ظاهرة.
const ADHAN_GRACE_MIN = 3;
function adhanPlayedToday() {
  try { const d = JSON.parse(localStorage.getItem('zr3a_adhan_played') || 'null');
    if (d && d.date === new Date().toDateString()) return Array.isArray(d.keys) ? d.keys : []; } catch (e) {}
  return [];
}
function adhanMarkPlayed(k) {
  try { const keys = adhanPlayedToday(); if (!keys.includes(k)) keys.push(k);
    localStorage.setItem('zr3a_adhan_played', JSON.stringify({ date: new Date().toDateString(), keys })); } catch (e) {}
}
function checkAdhan() {
  if (!ME || !adhanTimes) return;
  const s = adhanSettings(), now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  const done = adhanPlayedToday();
  for (const k of Object.keys(PRAYER_NAMES)) {
    if (s.enabledAll === false || !s.enabled || !s.enabled[k]) continue;
    const [h, m] = String(adhanTimes[k] || '').slice(0,5).split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) continue;
    const diff = cur - (h * 60 + m);
    if (diff < 0 || diff > ADHAN_GRACE_MIN) continue;
    if (done.includes(k)) continue;
    adhanMarkPlayed(k);
    adhanPlayed[now.toDateString() + k] = true;
    playAdhan(s.voice).catch(() => {});
    showAdhanScreen(k);
    if ('Notification' in window && Notification.permission === 'granted')
      new Notification('حان وقت صلاة ' + PRAYER_NAMES[k], { body: s.label || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: 'zar3a-prayer-' + k, dir: 'rtl', lang: 'ar' });
    return;
  }
}
setInterval(() => { if (!adhanTimes) loadAdhanTimes().then(checkAdhan); else checkAdhan(); }, 20000);
// أول ما التطبيق يرجع للمقدمة (من الخلفية أو من قايمة التطبيقات) نفحص فورًا
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (!adhanTimes) loadAdhanTimes().then(checkAdhan); else checkAdhan();
});
setTimeout(() => { if (!adhanTimes) loadAdhanTimes().then(checkAdhan); else checkAdhan(); }, 3000);
// ---------- v92: شاشة الأذان (تصميم ب) — بتظهر لحظة الأذان والأذان شغال، والزر بيقفله ----------
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arDigits = t => String(t).replace(/[0-9]/g, d => AR_DIGITS[+d]);
function fmtAdhanClock(hhmm) {
  const [h, m] = String(hhmm || '').slice(0, 5).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
  return arDigits(h % 12 || 12) + ':' + arDigits(String(m).padStart(2, '0')) + ' ' + (h >= 12 ? 'م' : 'ص');
}
function adhanScreenPlace() {
  const s = adhanSettings();
  const parts = [];
  if (s.label) parts.push(s.label);
  const gov = ME && ME.governorate;
  if (gov && !String(s.label || '').includes(gov)) parts.push(gov);
  return parts.join('، ');
}
function adhanScreenDate() {
  let day = '';
  try { day = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()); } catch (e) {}
  const place = adhanScreenPlace();
  return [day, place].filter(Boolean).join(' · ');
}
function closeAdhanScreen() {
  const ov = document.getElementById('adhan-screen-ov');
  if (!ov) return;
  if (ov._unreg) ov._unreg();
  ov.remove();
  document.body.classList.remove('adhan-screen-open');
}
function showAdhanScreen(prayerKey) {
  closeAdhanScreen();
  const name = PRAYER_NAMES[prayerKey] || 'الصلاة';
  const time = fmtAdhanClock(adhanTimes && adhanTimes[prayerKey]);
  const ov = document.createElement('div');
  ov.id = 'adhan-screen-ov'; ov.className = 'adhan-screen-ov';
  ov.innerHTML = `<div class="adhan-screen" role="dialog" aria-modal="true" aria-label="الأذان">
    <span class="adhan-screen-grip" aria-hidden="true"></span>
    <div class="adhan-screen-top">
      <span class="adhan-now-pill"><i aria-hidden="true"></i>الأذان الآن</span>
      <span class="adhan-brand">زرعة · مواقيت الصلاة <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.6l4.6 4.6L19.5 6.8"/></svg></span>
    </div>
    <div class="adhan-screen-main">
      <div class="adhan-name-row"><h2 class="adhan-name">${esc(name)}</h2><div class="adhan-clock">${esc(time)}</div></div>
      <p class="adhan-date">${esc(adhanScreenDate())}</p>
    </div>
    <div class="adhan-screen-divider"></div>
    <div class="adhan-screen-actions">
      <button type="button" class="adhan-done" id="adhan-screen-done">تم</button>
      <button type="button" class="adhan-stop" id="adhan-screen-stop">${icon('speakerOff')}<span>إغلاق الأذان</span></button>
    </div>
    <p class="adhan-screen-note">مفيش صوت لو الموبايل صامت · الإشعار بيفضل في البرنامج</p>
  </div>`;
  document.body.appendChild(ov);
  document.body.classList.add('adhan-screen-open');
  ov._unreg = registerBackLayer('adhan-screen', closeAdhanScreen);
  // v114: الشاشة تفضل مفتوحة لحد ما يدوس «تم»، وتقفل لوحدها بعد ١٥ دقيقة عشان ما تبقاش معلقة
  setTimeout(() => { if (document.getElementById('adhan-screen-ov') === ov) closeAdhanScreen(); }, 15 * 60 * 1000);
  ov.querySelector('#adhan-screen-done').onclick = closeAdhanScreen;
  ov.querySelector('#adhan-screen-stop').onclick = () => {
    if (adhanAudio) { try { adhanAudio.pause(); } catch (e) {} }
    closeAdhanScreen();
  };
}

// v161: الأذان النيتيف جوه الـAPK — الصوت بيشتغل والتطبيق مقفول والشاشة مقفولة والموبايل صامت.
// بيتبعت نفس إعدادات الويب للغلاف النيتيف (Zar3aNative.setAdhan) عشان يجدول منبه دقيق لكل صلاة.
function syncAdhanNative() {
  try {
    const bridge = window.Zar3aNative;
    if (!bridge || typeof bridge.setAdhan !== 'function') return false;
    const s = adhanSettings();
    const prayers = Object.keys(PRAYER_NAMES).filter(k => s.enabledAll !== false && s.enabled && s.enabled[k]);
    const on = s.enabledAll !== false && prayers.length > 0;
    bridge.setAdhan(on, prayers.join(','), Number(s.lat) || 0, Number(s.lon) || 0, s.voice || 'alafasy');
    return true;
  } catch (e) { return false; }
}
// لو إذن المنبهات الدقيق مقفول في أندرويد ١٢+، بنطلب من المستخدم يفعّله وقت ما بيفعّل الأذان
function ensureExactAlarmPermission() {
  try {
    const bridge = window.Zar3aNative;
    if (!bridge || typeof bridge.canScheduleExactAlarms !== 'function') return;
    if (bridge.canScheduleExactAlarms()) return;
    if (typeof bridge.requestExactAlarmPermission === 'function') bridge.requestExactAlarmPermission();
  } catch (e) {}
}

function adhanUI(container, lat, lon, label) {
  if (!container) return;
  const s = adhanSettings();
  if (typeof lat === 'number') { s.lat = lat; s.lon = lon; s.label = label || s.label; }
  if (s.enabledAll === undefined) s.enabledAll = true;
  const anyOn = Object.keys(PRAYER_NAMES).some(k => !s.enabled || s.enabled[k]);
  const masterOn = s.enabledAll !== false && anyOn;
  const prayerIcons = { Fajr:'fajr', Dhuhr:'dhuhr', Asr:'asr', Maghrib:'sunset', Isha:'moon' };
  container.classList.add('adhan-ui');
  container.innerHTML = `<section class="adhan-settings" aria-label="إعدادات الأذان">
    <div class="adhan-settings-head">
      <div><h2 class="deeni-head">${prayerTimesIcon('head-prayer-times')} إعدادات الأذان</h2>
      <p class="muted">${deeniIcon('pin')}<span>${esc(s.label || 'أبو حمص')} · الطريقة المصرية</span></p></div>
      <label class="adhan-master" aria-label="تشغيل أو إيقاف الأذان">
        <span id="ad-master-label">${masterOn ? 'الأذان مفعّل' : 'الأذان متوقف'}</span>
        <input type="checkbox" id="ad-master" ${masterOn ? 'checked' : ''}>
        <i aria-hidden="true"></i>
      </label>
    </div>
    <p class="muted adhan-note">الأذان بيشتغل والتطبيق مفتوح على موبايلك. ولو عندك نسخة الـAPK 2.9 أو أحدث، صوت المؤذن نفسه بيشتغل والتطبيق مقفول والشاشة مقفولة والموبايل صامت.</p>
    <label for="ad-voice">صوت المؤذن</label>
    <div class="adhan-voice-row"><select id="ad-voice">${ADHAN_VOICES.map(v =>
      `<option value="${v[0]}" ${s.voice === v[0] ? 'selected' : ''}>${v[1]}</option>`).join('')}</select>
    <button class="btn small gold" id="ad-preview">▶️ اسمع</button>
    <button class="btn small ghost" id="ad-stop">⏹️ وقف</button></div>
    <div class="adhan-prayer-toggles">
    ${Object.keys(PRAYER_NAMES).map(k => `<label class="adhan-toggle-row">
      <span class="adhan-toggle-name">${deeniIcon(prayerIcons[k])}<span>أذان ${PRAYER_NAMES[k]}</span></span>
      <span class="adhan-switch"><input type="checkbox" data-ad-prayer="${k}" ${s.enabled && s.enabled[k] ? 'checked' : ''}><i aria-hidden="true"></i></span>
    </label>`).join('')}
    </div>
    <div class="ok" id="ad-ok">اتحفظت إعدادات الأذان ✓</div>
  </section>`;
  const save = async () => {
    s.voice = container.querySelector('#ad-voice').value;
    s.enabledAll = container.querySelector('#ad-master').checked;
    s.enabled = {};
    container.querySelectorAll('[data-ad-prayer]').forEach(c => s.enabled[c.dataset.adPrayer] = c.checked);
    if (s.enabledAll && !Object.values(s.enabled).some(Boolean)) {
      Object.keys(PRAYER_NAMES).forEach(k => s.enabled[k] = true);
      container.querySelectorAll('[data-ad-prayer]').forEach(c => c.checked = true);
    }
    const on = s.enabledAll && Object.values(s.enabled).some(Boolean);
    setText('#ad-master-label', on ? 'الأذان مفعّل' : 'الأذان متوقف');
    setText('#pr-adhan-label', on ? 'الأذان مفعّل' : 'الأذان متوقف');
    const dot = document.querySelector('.prayer-status-dot');
    if (dot) dot.className = 'prayer-status-dot ' + (on ? 'on' : 'off');
    localStorage.setItem('zr3a_adhan', JSON.stringify(s));
    syncAdhanNative();
    if (on) ensureExactAlarmPermission();
    if (ME) { ME.adhan = s; api('/api/profile', { method: 'POST', body: { adhan: s } }).catch(() => {}); }
    loadAdhanTimes();
    const ok = container.querySelector('#ad-ok'); ok.style.display = 'block';
    setTimeout(() => ok.style.display = 'none', 2000);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  };
  container.querySelector('#ad-voice').onchange = save;
  container.querySelector('#ad-master').onchange = save;
  container.querySelectorAll('[data-ad-prayer]').forEach(c => c.onchange = save);
  container.querySelector('#ad-preview').onclick = () =>
    playAdhan(container.querySelector('#ad-voice').value).catch(() => toast('مش قادر أشغّل الصوت دلوقتي، اتأكد من النت وجرّب تاني'));
  container.querySelector('#ad-stop').onclick = () => { if (adhanAudio) adhanAudio.pause(); };
}

// ---------- صَلِّ على محمد كل ربع ساعة (مقفولة افتراضيًا، المستخدم يفعّلها بنفسه من ديني) ----------
function salawatEnabled() {
  try {
    const v = localStorage.getItem('zr3a_salawat');
    if (v === '1') return true;
    if (v === '0') return false;
  } catch (e) {}
  return !!(ME && ME.notifPrefs && ME.notifPrefs.salawat === true);
}
function salawatMinutes() {
  let m = 15;
  try { m = parseInt(localStorage.getItem('zr3a_salawat_min') || '', 10); } catch (e) {}
  if (![15, 30, 60].includes(m))
    m = (ME && ME.notifPrefs && ME.notifPrefs.salawatMinutes) || 15;
  return [15, 30, 60].includes(m) ? m : 15;
}
const salawatEveryLabel = m => m === 60 ? 'كل ساعة' : m === 30 ? 'كل نص ساعة' : 'كل ربع ساعة';
function syncSalawatNative() {
  try {
    if (window.Zar3aNative && typeof Zar3aNative.setSalawat === 'function')
      Zar3aNative.setSalawat(salawatEnabled(), salawatMinutes());
  } catch (e) {}
}
// v156: «صلِّ على محمد» — تلات أصوات ثابتة: صوت ست، صوت راجل، وصوت راجل ٢ (تسجيل المهندس)
const SALAWAT_VOICES = {
  f: { label: 'صوت ست', src: '/sounds/salawat-f.mp3?v=156', pitch: 1.12, rate: 0.92 },
  m: { label: 'صوت راجل', src: '/sounds/salawat-m.mp3?v=156', pitch: 0.78, rate: 0.9 },
  mine: { label: 'صوت راجل ٢', src: '/sounds/salawat-own.mp3?v=156', pitch: 1, rate: 0.95 }
};
function salawatVoiceKey() {
  try { const v = localStorage.getItem('zr3a_salawat_voice'); if (v === 'f' || v === 'm' || v === 'mine') return v; } catch (e) {}
  return 'f';
}
let salawatAudio = null;
function playSalawatSrc(src, onFail) {
  try {
    if (!salawatAudio) salawatAudio = new Audio();
    try { salawatAudio.pause(); } catch (e) {}
    salawatAudio.src = src;
    try { salawatAudio.currentTime = 0; } catch (e) {}
    const p = salawatAudio.play();
    if (p && p.catch) p.catch(() => { if (onFail) onFail(); });
    return true;
  } catch (e) { if (onFail) onFail(); return false; }
}
function playSalawatVoice(key, onFail) {
  const v = SALAWAT_VOICES[key] || SALAWAT_VOICES.f;
  return playSalawatSrc(v.src, onFail);
}
// لو الملف الصوتي ما اشتغلش (autoplay مقفول مثلًا) نرجع لصوت الموبايل بنفس النبرة
function speakSalawatFallback(key) {
  const v = SALAWAT_VOICES[key] || SALAWAT_VOICES.f;
  try {
    if (window.Zar3aNative && typeof Zar3aNative.speakSalawat === 'function') { Zar3aNative.speakSalawat(); return; }
  } catch (e) {}
  try {
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance('صَلِّ على محمد');
      u.lang = 'ar-EG'; u.rate = v.rate; u.pitch = v.pitch;
      const ar = speechSynthesis.getVoices().find(x => /^ar/i.test(x.lang));
      if (ar) u.voice = ar;
      speechSynthesis.cancel(); speechSynthesis.speak(u); return;
    }
  } catch (e) {}
  toast('ﷺ صَلِّ على محمد');
}
function speakSalawatNow() {
  const key = salawatVoiceKey();
  playSalawatVoice(key, () => speakSalawatFallback(key));
}

// v156: التذكير بيشتغل وزرعة مفتوحة بس — وزرعة مقفولة محتاج نسخة جديدة من التطبيق (مش موعود بيه)
let salawatLast = Date.now();
setInterval(() => {
  if (IN_APP || !salawatEnabled()) return;
  if (Date.now() - salawatLast >= salawatMinutes() * 60 * 1000) { salawatLast = Date.now(); speakSalawatNow(); }
}, 30000);
function salawatUI(container) {
  if (!container) return;
  const on = salawatEnabled(), mins = salawatMinutes(), voice = salawatVoiceKey();
  container.classList.add('salawat-ui');
  container.innerHTML = `<h2 class="deeni-head">${deeniMainIcon('head-deeni')} صَلِّ على محمد</h2>
    <p class="muted">لو فعّلتها، موبايلك هيقول «صَلِّ على محمد» ${salawatEveryLabel(mins)} بالصوت اللي تختاره من تحت. هي مقفولة وانت اللي بتفعّلها بنفسك من هنا، وتقدر تقفلها في أي وقت.
    بتشتغل وانت فاتح زرعة. التذكير وزرعة مقفولة محتاج نسخة جديدة من التطبيق، ولسه مش شغال، فمش هنوعدك بحاجة مش مضمونة.</p>
    <div class="switch-row"><span>صَلِّ على محمد ${salawatEveryLabel(mins)}<br><span class="muted">${on ? 'مفعّلة دلوقتي ✅' : 'مقفولة دلوقتي'}</span></span>
      <input type="checkbox" id="salawat-toggle" ${on ? 'checked' : ''}></div>
    <label>كل قد إيه؟</label>
    <select id="salawat-mins">
      <option value="15" ${mins === 15 ? 'selected' : ''}>كل ربع ساعة</option>
      <option value="30" ${mins === 30 ? 'selected' : ''}>كل نص ساعة</option>
      <option value="60" ${mins === 60 ? 'selected' : ''}>كل ساعة</option>
    </select>
    <div class="salawat-voice">
      <div class="salawat-voice-head">الصوت</div>
      <div class="salawat-voice-opts">
        <button type="button" class="salawat-voice-btn ${voice === 'f' ? 'on' : ''}" data-sv="f" aria-pressed="${voice === 'f'}">${icon('speaker', 'sm')}<span>صوت ست</span></button>
        <button type="button" class="salawat-voice-btn ${voice === 'm' ? 'on' : ''}" data-sv="m" aria-pressed="${voice === 'm'}">${icon('speaker', 'sm')}<span>صوت راجل</span></button>
        <button type="button" class="salawat-voice-btn ${voice === 'mine' ? 'on' : ''}" data-sv="mine" aria-pressed="${voice === 'mine'}">${icon('speaker', 'sm')}<span>صوت راجل ٢</span></button>
      </div>
      <div class="muted salawat-voice-hint">دوس على أي صوت تسمعه وتختاره — اختيارك بيتحفظ على موبايلك.</div>
    </div>
    <button class="btn ghost small" id="salawat-test" style="margin-top:8px">🔊 جرّب الصوت المختار</button>
    <div class="ok" id="salawat-ok">اتحفظ ✓</div>`;
  container.querySelector('#salawat-test').onclick = () => speakSalawatNow();
  container.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => {
    const k = ['f', 'm', 'mine'].includes(b.dataset.sv) ? b.dataset.sv : 'f';
    try { localStorage.setItem('zr3a_salawat_voice', k); } catch (e) {}
    salawatUI(container);
    playSalawatVoice(k, () => speakSalawatFallback(k));
  });
  const save = async () => {
    const enabled = container.querySelector('#salawat-toggle').checked;
    const minutes = parseInt(container.querySelector('#salawat-mins').value, 10) || 15;
    try {
      localStorage.setItem('zr3a_salawat', enabled ? '1' : '0');
      localStorage.setItem('zr3a_salawat_min', String(minutes));
    } catch (err) {}
    salawatLast = Date.now();
    syncSalawatNative();
    if (ME) {
      ME.notifPrefs = Object.assign({}, ME.notifPrefs || {}, { salawat: enabled, salawatMinutes: minutes });
      try { await api('/api/profile', { method: 'POST', body: { notifPrefs: ME.notifPrefs } }); } catch (err) {}
    }
    salawatUI(container);
    const ok = container.querySelector('#salawat-ok');
    if (ok) { ok.style.display = 'block'; setTimeout(() => ok.style.display = 'none', 2000); }
  };
  container.querySelector('#salawat-toggle').onchange = save;
  container.querySelector('#salawat-mins').onchange = save;
}



// ---------- إشعارات الشاشة (Web Push، حتى والتطبيق مقفول) ----------
function urlB64ToUint8(base64) {
  const pad = '='.repeat((4 - base64.length % 4) % 4);
  const b64 = (base64 + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64); const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    return { supported: false };
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  return { supported: true, permission: Notification.permission, subscribed: !!sub, reg, sub };
}
async function enableScreenPush(statusEl, opts) {
  const say = t => { if (statusEl) statusEl.textContent = t; };
  if (IN_APP) { say('إشعارات الشاشة شغالة من التطبيق ✅ هتوصلك من فوق حتى والتطبيق مقفول، بس اسمح بإشعارات زرعة من إعدادات الموبايل.'); return true; }
  try {
    const st = await pushState();
    if (!st.supported) { say('المتصفح ده مش بيدعم إشعارات الشاشة، جرّب Chrome وثبّت زرعة على الشاشة الرئيسية.'); return false; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { say('لازم تسمح بالإشعارات عشان توصلك على الشاشة. فعّلها من إعدادات المتصفح/الموبايل وجرّب تاني.'); return false; }
    const key = await api('/api/push/key');
    if (!key.configured || !key.publicKey) { say('إشعارات الشاشة لسه بتتجهز على السيرفر، جرّب كمان شوية.'); return false; }
    const wantKey = urlB64ToUint8(key.publicKey);
    let sub = st.sub;
    if (sub) {
      // v125: لو السيرفر بقى بمفاتيح VAPID تانية، الاشتراك القديم مايبقاش شغال — نشيله ونعمل واحد جديد
      let sameKey = false;
      try {
        const cur = sub.options && sub.options.applicationServerKey;
        if (cur) { const a = new Uint8Array(cur); sameKey = a.length === wantKey.length && a.every((v, i) => v === wantKey[i]); }
      } catch (err) { sameKey = false; }
      if (!sameKey) { try { await sub.unsubscribe(); } catch (err) {} sub = null; }
    }
    if (!sub) sub = await st.reg.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: wantKey });
    await api('/api/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
    if (opts && opts.sendTest === false) { say('تمام ✅ إشعارات الشاشة اتفعّلت.'); return true; }
    const t = await api('/api/push/test', { method: 'POST', body: {} }).catch(() => null);
    say(t && t.sent ? 'تمام ✅ إشعارات الشاشة اتفعّلت وبعتنا إشعار تجريبي، هيوصلك من فوق حتى والتطبيق مقفول.'
      : 'اتسجل جهازك ✅ لو الإشعار التجريبي ما ظهرش، ثبّت زرعة على الشاشة الرئيسية واتأكد إن إشعارات Chrome مسموحة.');
    return true;
  } catch (e) { say('مش قادر أفعّل إشعارات الشاشة دلوقتي، اتأكد من النت واسمح بالإشعارات وجرّب تاني.'); return false; }
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'zar3a-open') return;
  const t = e.data.target;
  if (t === 'call' || (e.data.meta && e.data.meta.kind === 'call')) { try { pollCalls(); } catch (err) {} return; }
  if (e.data.meta && e.data.meta.kind === 'plan-step') return SECTIONS.plans(null, e.data.meta);
  if (t && SECTIONS[t]) SECTIONS[t]();
});

// ---------- إعدادات الإشعارات ----------
const NOTIF_CATS = [
 ['prayer','الصلاة','هل صليت؟ وتذكير بوقت الصلاة'],
 ['azkar','الأذكار','أذكار الصباح والمساء وسورة الكهف الجمعة'],
 ['weather','🌤️ الطقس','طقس بكرة وتنبيهات الصقيع والحر والمطر والرياح'],
 ['agriculture','🌱 الزراعة','ري وتسميد ورش وخطوات الخطة وزيارات التقارير والحصاد'],
 ['jobs','💼 الوظائف','تنبيه يومي بأحدث وظائف المهندسين وحديثي التخرج'],
 ['friends','الأصدقاء','طلبات الصداقة والقلوب والرسائل'],
 ['reminders','⏰ تذكيراتي','أي حاجة تطلب من حوكا يفكرك بيها أو تكتبها بنفسك'],
];
function soundSettingsUI(container) {
  if (!container) return;
  const group = (kind, title, hint, list, selected) => `
    <h3 class="sound-group-title">${title}</h3>
    <p class="muted">${hint}</p>
    <div class="sound-options" role="radiogroup" aria-label="${title}">
      ${list.map(x => `<div class="sound-option ${x[0] === selected ? 'selected' : ''}" data-sound-option="${kind}:${x[0]}">
        <button type="button" class="sound-pick" data-sound-pick="${kind}:${x[0]}" role="radio" aria-checked="${x[0] === selected}">
          <span class="sound-ic">${x[1]}</span>
          <span class="sound-copy"><b>${x[2]}</b><small>${x[3]}</small></span>
          <span class="sound-check">${x[0] === selected ? '✓' : ''}</span>
        </button>
        <button type="button" class="btn ghost small sound-preview" data-sound-preview="${kind}:${x[0]}">▶️ اسمع</button>
      </div>`).join('')}
    </div>`;
  container.innerHTML = `<h2>🎵 إعدادات الأصوات</h2>
    <p class="muted">اختار الصوت اللي يعجبك واسمعه قبل ما تختاره. الاختيار بيتحفظ في حسابك وعلى موبايلك على طول.</p>
    ${group('notif', '🔔 صوت الإشعارات', 'ده صوت الإشعارات جوه زرعة، وفي التطبيق المثبّت هيبقى صوت إشعارات الشاشة وشاشة القفل كمان. في المتصفح صوت إشعارات الشاشة بيتحكم فيه الموبايل نفسه.', NOTIF_SOUNDS, notificationSoundId())}
    ${group('ring', '📞 رنة المكالمات', 'دي الرنة اللي هتسمعها لما حد يكلمك مكالمة صوت أو فيديو في زرعة.', CALL_RINGTONES, callRingtoneId())}
    <div class="ok" id="sound-ok">اتحفظ اختيارك ✓</div>`;
  const save = async (kind, id) => {
    id = soundChoice(kind, id);
    const prefs = Object.assign({}, ME && ME.notifPrefs || {});
    if (kind === 'ring') prefs.callRingtone = id; else prefs.notificationSound = id;
    if (ME) ME.notifPrefs = prefs;
    try {
      localStorage.setItem(kind === 'ring' ? 'zr3a_call_ringtone' : 'zr3a_notification_sound', id);
    } catch (e) {}
    syncSoundSettings(); cacheMeOffline();
    container.querySelectorAll(`[data-sound-option^="${kind}:"]`).forEach(el => {
      const on = el.dataset.soundOption === kind + ':' + id;
      el.classList.toggle('selected', on);
      const pick = el.querySelector('[data-sound-pick]');
      if (pick) pick.setAttribute('aria-checked', String(on));
      const check = el.querySelector('.sound-check');
      if (check) check.textContent = on ? '✓' : '';
    });
    try { await api('/api/profile', { method: 'POST', body: { notifPrefs: prefs } }); }
    catch (e) { toast('اتحفظ على موبايلك، وهيتزامن مع حسابك لما النت يرجع 🎵'); }
    const ok = container.querySelector('#sound-ok');
    if (ok) { ok.style.display = 'block'; setTimeout(() => { if (ok.isConnected) ok.style.display = 'none'; }, 2000); }
  };
  container.querySelectorAll('[data-sound-preview]').forEach(btn => {
    btn.onclick = () => {
      const [kind, id] = btn.dataset.soundPreview.split(':');
      previewSound(kind, id, btn);
    };
  });
  container.querySelectorAll('[data-sound-pick]').forEach(btn => {
    btn.onclick = async () => {
      const [kind, id] = btn.dataset.soundPick.split(':');
      await save(kind, id);
      const previewBtn = container.querySelector(`[data-sound-preview="${kind}:${id}"]`);
      previewSound(kind, id, previewBtn);
    };
  });
}
function notifPrefsUI(container) {
  const prefs = (ME && ME.notifPrefs) || {};
  container.innerHTML = `<h2 style="margin-top:18px">🔔 إعدادات الإشعارات</h2>
    <p class="muted">الإشعارات بتوصلك جوه التطبيق وعددها بيظهر على الجرس. فعّل «إشعارات الشاشة» تحت عشان توصلك من فوق حتى والتطبيق مقفول.</p>` +
    NOTIF_CATS.map(c => `<div class="switch-row"><span>${c[0]==='prayer' ? prayerTimesIcon('notif-prayer-times')+' ' : c[0]==='azkar' ? azkarIcon('morning','notif-azkar')+' '+azkarIcon('evening','notif-azkar')+' ' : c[0]==='friends' ? friendsPlainIcon('notif-friends')+' ' : ''}${c[1]}<br><span class="muted">${c[2]}</span></span>
      <input type="checkbox" data-np="${c[0]}" ${prefs[c[0]] !== false ? 'checked' : ''}></div>`).join('') +
    `<div class="switch-row"><span>🔊 صوت الإشعارات<br><span class="muted">صوت مسموع واهتزاز لما يوصلك إشعار جديد والتطبيق مفتوح، ونغمة أهدى للصلاة. وإشعارات الشاشة تحت بتوصلك والتطبيق مقفول بعد ما تفعّلها وتسمح بالإشعارات.</span></span>
      <input type="checkbox" data-np="sound" ${prefs.sound !== false ? 'checked' : ''}></div>
     <button class="btn ghost small" id="np-test" style="margin-top:8px">🔊 جرّب صوت الإشعار</button>
     <div class="switch-row" style="margin-top:10px"><span>🌱 تذكيرات «معاك خطوة بخطوة»<br><span class="muted">إشعار بصوت قبل كل خطوة بيوم: «بكرة عندك كذا»، ودوس عليه يفتح الخطوة وتقدر تعلّمها تم.</span></span>
      <input type="checkbox" data-np="planReminders" ${prefs.planReminders !== false ? 'checked' : ''}></div>
     <div class="flex" style="align-items:end;margin:6px 0">
       <div><label>معاد تنبيه قبلها بيوم</label><input type="time" id="np-plan-time" value="${esc(prefs.planReminderTime || '19:00')}"></div>
       <div><label>معاد تذكير الصبح</label><input type="time" id="np-plan-morning-time" value="${esc(prefs.planMorningTime || '07:00')}"></div>
     </div>
     <div class="switch-row"><span>🌅 تذكير صباح يوم الخطوة كمان<br><span class="muted">«النهاردة عندك كذا» في المعاد اللي فوق.</span></span>
      <input type="checkbox" data-np="planMorning" ${prefs.planMorning !== false ? 'checked' : ''}></div>
     <div style="margin:6px 0"><label>💧 وقت الري المعتاد</label><input type="time" id="np-irrigation-time" value="${esc(prefs.irrigationTime || '06:00')}"></div>
     <p class="muted">على التطبيق المثبّت الإشعار بيوصلك بصوت الموبايل حتى والتطبيق مقفول (الفحص كل ربع ساعة تقريبًا).</p>
     <p class="muted" style="margin-top:10px">📲 إذن الإشعارات بقى أول حاجة فوق في شاشة الإشعارات — اسمح بيه مرة واحدة من هناك وهيفضل مفعّل على طول.</p>` +
    '<div class="ok" id="np-ok">اتحفظت إعدادات الإشعارات ✓</div>';
  container.querySelector('#np-test').onclick = () => playChime('notif', true);
  // v144: زرار إشعارات الشاشة اتنقل لشاشة الإشعارات (أول حاجة فوق) — مفيش زرار هنا خلاص

  const savePrefs = async () => {
    const next = { salawat: salawatEnabled(), salawatMinutes: salawatMinutes(),
      planReminderTime: (container.querySelector('#np-plan-time') || {}).value || '19:00',
      planMorningTime: (container.querySelector('#np-plan-morning-time') || {}).value || '07:00',
      irrigationTime: (container.querySelector('#np-irrigation-time') || {}).value || '06:00',
      notificationSound: notificationSoundId(), callRingtone: callRingtoneId(),
      onboardingDone: !!(ME && ME.notifPrefs && ME.notifPrefs.onboardingDone) };
    container.querySelectorAll('[data-np]').forEach(x => next[x.dataset.np] = x.checked);
    if (ME) ME.notifPrefs = next;
    try { localStorage.setItem('zr3a_notif_sound', next.sound === false ? '0' : '1'); } catch (e) {}
    try { await api('/api/profile', { method: 'POST', body: { notifPrefs: next } }); } catch (e) {}
    const ok = container.querySelector('#np-ok'); if(ok) ok.style.display = 'block';
    setTimeout(() => ok.style.display = 'none', 2000);
    refreshBadge();
  };
  container.querySelectorAll('[data-np]').forEach(c => c.onchange = savePrefs);
  container.querySelectorAll('#np-plan-time,#np-plan-morning-time,#np-irrigation-time').forEach(c => c.onchange = savePrefs);
}


// ---------- v85: أول دخول — ترحيب ← تنبيهات وري ← إذن موقع ← إذن إشعارات ----------
// (خطوة «ب» متشالة بطلب محمود، ومحتوى التعريف القديم مدمج في شاشة الترحيب)
const OB85_DRAFT = 'zar3a_onboarding_v85_draft';
const OB85_PENDING = 'zar3a_onboarding_v85_pending';
const OB85_TOGGLES = [
  ['agriculture', '💧', 'تنبيه الري والزراعة', 'ري وتسميد ورش وخطوات الخطة والحصاد'],
  ['weather', '🌤️', 'تحذير الطقس', 'طقس بكرة وصقيع وحر ومطر ورياح'],
  ['reminders', '✨', 'حوكا والتذكيرات', 'رد حوكا وأي حاجة تطلب منه يفكرك بيها'],
  ['prayer', '🕌', 'مواقيت الصلاة', 'تذكير بوقت الصلاة والأذان'],
];
function obSeen() { try { return localStorage.getItem('zar3a_onboarding_done') === '1'; } catch (e) { return true; } }
function obMarkSeen() { try { localStorage.setItem('zar3a_onboarding_done', '1'); } catch (e) {} }
function ob85Read(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
function ob85Write(key, value) { try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch (e) {} }
function ob85DefaultState() {
  const prefs = (ME && ME.notifPrefs) || {};
  return {
    step: 0,
    toggles: { agriculture: prefs.agriculture !== false, weather: prefs.weather !== false,
      reminders: prefs.reminders !== false, prayer: prefs.prayer === true },
    irrigationTime: prefs.irrigationTime || '06:00',
    location: null, locationState: '', notificationsState: ''
  };
}
async function applyPendingOnboarding() {
  const pending = ob85Read(OB85_PENDING);
  if (!pending || !ME) return false;
  const prefs = Object.assign({}, ME.notifPrefs || {}, pending.prefs || {}, { onboardingDone: true });
  const body = { notifPrefs: prefs };
  if (pending.location && typeof pending.location.lat === 'number' && typeof pending.location.lon === 'number') {
    body.lat = pending.location.lat; body.lon = pending.location.lon;
    body.locLabel = pending.location.label || '';
  }
  try {
    const d = await api('/api/profile', { method: 'POST', body });
    if (d && d.user) ME = d.user;
    ob85Write(OB85_PENDING, null); obMarkSeen(); cacheMeOffline();
    if (body.lat !== undefined) loadWeatherSaved();
    if (pending.notificationsState === 'granted' && !IN_APP)
      enableScreenPush(null, { sendTest: false }).catch(() => {});
    return true;
  } catch (e) { return false; } // تفضل محفوظة وتتطبق أول ما النت/الحساب يظبط
}
function runOnboarding() {
  const box = document.getElementById('zar3a-onboard');
  if (!box) return;
  const body = document.getElementById('ob-body');
  const dots = [...document.querySelectorAll('#ob-dots i')];
  const nextBtn = document.getElementById('ob-next');
  const skipBtn = document.getElementById('ob-skip');
  const backBtn = document.getElementById('ob-back');
  const progress = document.getElementById('ob-progress-fill');
  const stepLabel = document.getElementById('ob-step-label');
  let state = Object.assign(ob85DefaultState(), ob85Read(OB85_DRAFT) || {});
  state.step = Math.min(3, Math.max(0, state.step | 0));
  let busy = false;
  const saveDraft = () => ob85Write(OB85_DRAFT, state);
  const finish = (apply) => {
    if (apply) {
      const prefs = Object.assign({}, (ME && ME.notifPrefs) || {}, state.toggles, {
        irrigationTime: state.irrigationTime || '06:00',
        planMorningTime: state.irrigationTime || '06:00', onboardingDone: true });
      ob85Write(OB85_PENDING, { prefs, location: state.location,
        notificationsState: state.notificationsState, completedAt: Date.now() });
    }
    ob85Write(OB85_DRAFT, null); obMarkSeen();
    window.__zar3aOnboardBack = null;
    box.classList.add('hide');
    setTimeout(() => { box.remove(); runOpeningAnimation(); if (apply) applyPendingOnboarding(); }, 450);
  };
  const setStatus = text => { const el = document.getElementById('ob-status'); if (el) el.textContent = text || ''; };
  const bellSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg>';
  const pinSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>';
  const sproutSvg = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 84V48" stroke="#14532F" stroke-width="6" stroke-linecap="round"/><path d="M50 52C50 34 62 22 82 20c0 20-12 32-32 32z" fill="#1d6b3e"/><path d="M50 62c0-14-10-24-25-24 0 14 10 24 25 24z" fill="#D9A228"/></svg>';
  const alertsSummary = () => `<div class="ob-dim-card" aria-hidden="true"><div class="ob-dim-icon">${bellSvg}</div>
    <b>خلي زرعة ينبهك في وقته</b><span>التنبيهات اللي اخترتها ووقت الري ${esc(state.irrigationTime || '06:00')}</span></div>`;
  function render() {
    saveDraft();
    dots.forEach((d, j) => d.classList.toggle('on', j === state.step));
    if (progress) progress.style.width = ((state.step + 1) * 25) + '%';
    if (stepLabel) stepLabel.textContent = 'خطوة ' + (state.step + 1) + ' من ٤';
    backBtn.style.visibility = state.step > 0 && !busy ? 'visible' : 'hidden';
    skipBtn.style.visibility = state.step < 2 && !busy ? 'visible' : 'hidden';
    nextBtn.disabled = busy;
    if (state.step === 0) {
      nextBtn.textContent = 'يلا بينا 🌱';
      body.innerHTML = `<div class="ob-hero">${sproutSvg}</div>
        <div class="ob-title" tabindex="-1">أهلاً بيك في زرعة</div>
        <p class="ob-text">رفيقك في الحقل من أول البذرة لحد الحصاد، في سطر واحد و٣ مزايا:</p>
        <div class="ob-features">
          <div><img src="/crop-camera.svg?v=90" alt=""><span><b>صوّر المحصول واعرف علاجه</b><small>تشخيص والمبيد المناسب بجرعته وكمية المية وفترة ما قبل الحصاد.</small></span></div>
          <div><span class="ob-feature-ic">🌱</span><span><b>معاك خطوة بخطوة</b><small>خطة زراعة وتسميد يوم بيوم، وطقس موقعك وتنبيه لبكرة.</small></span></div>
          <div>${houkaIcon('ob-houka')}<span><b>حوكا AI وأصحابك وركن ديني</b><small>اسأل أي حاجة، وكلّم زمايلك، وأذكار ومواقيت صلاة وأذان.</small></span></div>
        </div>
        <div class="ob-credit">🌱 من تطوير مهندس محمود رضا</div>`;
    } else if (state.step === 1) {
      nextBtn.textContent = 'حفظ وكمّل';
      body.innerHTML = `<div class="ob-ic c2">${bellSvg}</div>
        <div class="ob-title" tabindex="-1">خلي زرعة ينبهك في وقته</div>
        <p class="ob-text">المفاتيح جاهزة، شغّل واقفل اللي يناسبك. تقدر تغيّرها بعدين من إعدادات الإشعارات.</p>
        <div class="ob-toggles">${OB85_TOGGLES.map(t => `
          <label class="ob-toggle"><span class="ob-toggle-ic">${t[1]}</span>
            <span class="ob-toggle-text"><b>${t[2]}</b><small>${t[3]}</small></span>
            <input type="checkbox" data-ob-toggle="${t[0]}" ${state.toggles[t[0]] ? 'checked' : ''} aria-label="${t[2]}">
            <i aria-hidden="true"></i></label>`).join('')}
          <label class="ob-time"><span><b>💧 وقت الري المعتاد</b><small>هنظبط تذكير صباح خطوات الزراعة عليه.</small></span>
            <input type="time" id="ob-irrigation-time" value="${esc(state.irrigationTime || '06:00')}"></label>
        </div>`;
      body.querySelectorAll('[data-ob-toggle]').forEach(el => el.onchange = () => {
        state.toggles[el.dataset.obToggle] = el.checked; saveDraft();
      });
      body.querySelector('#ob-irrigation-time').onchange = e => {
        state.irrigationTime = e.target.value || '06:00'; saveDraft();
      };
    } else if (state.step === 2) {
      nextBtn.textContent = state.locationState === 'granted' ? 'تمام، كمّل' : 'اسمح بالموقع';
      body.innerHTML = `${alertsSummary()}
        <div class="ob-sheet" role="group" aria-labelledby="ob-sheet-title">
          <div class="ob-sheet-icon">${pinSvg}</div>
          <div class="ob-sheet-title" id="ob-sheet-title" tabindex="-1">زرعة محتاج يعرف مكانك</div>
          <p>عشان الطقس والتنبيه الزراعي ومواقيت الصلاة يبقوا على مكان أرضك بالظبط.</p>
          <p class="ob-privacy">موقعك بيتحفظ في حسابك للطقس والصلاة، ومش بيظهر للأصدقاء من نفسه؛ «من قريب مني» اختيار لوحده بعدين.</p>
          <div class="ob-status" id="ob-status" aria-live="polite">${state.locationState === 'granted' ? 'اتحدد موقعك ✓' : ''}</div>
          <button type="button" class="ob-sheet-skip" id="ob-sheet-skip">سيب دلوقتي</button>
        </div>`;
      body.querySelector('#ob-sheet-skip').onclick = () => {
        if (busy) return; state.locationState = state.locationState || 'skipped'; state.step = 3; render();
      };
    } else {
      const granted = state.notificationsState === 'granted' ||
        (!IN_APP && 'Notification' in window && Notification.permission === 'granted');
      if (granted) state.notificationsState = 'granted';
      nextBtn.textContent = granted ? 'تمام، ابدأ استخدام زرعة 🌱' : 'اسمح بالإشعارات';
      body.innerHTML = `${alertsSummary()}
        <div class="ob-sheet" role="group" aria-labelledby="ob-sheet-title">
          <div class="ob-sheet-icon">${bellSvg}</div>
          <div class="ob-sheet-title" id="ob-sheet-title" tabindex="-1">خلينا ننبهك في وقته</div>
          <p>الإشعارات هتوصلك من فوق حتى والتطبيق مقفول، على قد ما نظام الموبايل يسمح.</p>
          <div class="ob-notif-preview" aria-label="معاينة إشعار">
            <div class="ob-notif-head"><img src="/icon-192.png" alt=""><b>زرعة</b><span>الآن</span><i></i><em>جديد</em></div>
            <b>وقت ري الطماطم</b>
            <span>الشبكة التانية محتاجة ري النهاردة ٦ الصبح، والجو صافي والرطوبة ٩١٪</span>
            <div class="ob-notif-actions"><span>افتح</span><span>تم</span></div>
          </div>
          <div class="ob-status" id="ob-status" aria-live="polite">${granted ? 'الإشعارات مفعّلة ✓' : ''}</div>
          <button type="button" class="ob-sheet-skip" id="ob-sheet-skip">سيب دلوقتي</button>
        </div>`;
      body.querySelector('#ob-sheet-skip').onclick = () => {
        if (busy) return; state.notificationsState = state.notificationsState || 'skipped'; finish(true);
      };
    }
    const focusTarget = body.querySelector('.ob-title,.ob-sheet-title');
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }
  async function askLocation() {
    if (state.locationState === 'granted') { state.step = 3; render(); return; }
    if (!navigator.geolocation) {
      state.locationState = 'unsupported';
      setStatus('تحديد الموقع مش متاح هنا، تقدر تكتب مدينتك يدويًا من الرئيسية بعد الدخول.');
      nextBtn.textContent = 'كمّل من غير موقع'; return;
    }
    busy = true; render(); setStatus('بنحدد موقعك… اسمح بالموقع لو ظهر طلب الإذن.');
    navigator.geolocation.getCurrentPosition(async pos => {
      const lat = pos.coords.latitude, lon = pos.coords.longitude;
      let label = '';
      try { label = await resolveWeatherLabel(lat, lon, '', true); } catch (e) {}
      state.location = { lat, lon, label: label || '' };
      state.locationState = 'granted'; busy = false;
      try { localStorage.setItem('zr3a_loc', JSON.stringify(state.location)); } catch (e) {}
      state.step = 3; render();
    }, () => {
      busy = false; state.locationState = 'denied'; render();
      setStatus('الإذن ما اتفعّلش. تقدر تفعّله بعدين من إعدادات الموبايل، أو تكتب مدينتك يدويًا من الرئيسية.');
      nextBtn.textContent = 'جرّب تاني';
    }, { timeout: 12000, maximumAge: 300000 });
  }
  function askNotifications() {
    if (state.notificationsState === 'granted') { finish(true); return; }
    if (IN_APP) {
      const bridge = window.Zar3aNative;
      if (bridge && typeof bridge.requestNotificationPermission === 'function') {
        busy = true; render(); setStatus('اسمح بالإشعارات لو ظهر طلب الإذن من الموبايل.');
        const id = 'ob85_' + Date.now();
        window.__zar3aNotificationPermissionResult = (cbId, granted) => {
          if (cbId !== id) return;
          busy = false; state.notificationsState = granted ? 'granted' : 'denied'; render();
          if (!granted) setStatus('الإذن ما اتفعّلش. تقدر تفعّله بعدين من إعدادات الموبايل ← التطبيقات ← زرعة ← الإشعارات.');
        };
        try { bridge.requestNotificationPermission(id); return; }
        catch (e) { busy = false; }
      }
      state.notificationsState = 'unsupported'; render();
      setStatus('لو ظهر طلب الإشعارات من الموبايل اسمح بيه، ولو ما ظهرش فعّل إشعارات زرعة من إعدادات التطبيق.');
      nextBtn.textContent = 'تمام، ابدأ استخدام زرعة 🌱';
      state.notificationsState = 'skipped';
      return;
    }
    if (!('Notification' in window)) {
      state.notificationsState = 'unsupported'; render();
      setStatus('المتصفح ده مش بيدعم إشعارات الشاشة، بس إشعارات جوه زرعة هتوصلك عادي.');
      nextBtn.textContent = 'تمام، ابدأ استخدام زرعة 🌱';
      state.notificationsState = 'skipped';
      return;
    }
    busy = true; render(); setStatus('اسمح بالإشعارات لو ظهر طلب الإذن.');
    Notification.requestPermission().then(perm => {
      busy = false; state.notificationsState = perm === 'granted' ? 'granted' : 'denied'; render();
      if (perm !== 'granted') setStatus('الإذن ما اتفعّلش. تقدر تفعّله بعدين من إعدادات المتصفح أو الموبايل.');
    }).catch(() => {
      busy = false; state.notificationsState = 'denied'; render();
      setStatus('مش قادر أطلب إذن الإشعارات دلوقتي، تقدر تفعّله بعدين من الإعدادات.');
    });
  }
  nextBtn.onclick = () => {
    if (busy) return;
    if (state.step < 2) { state.step++; render(); }
    else if (state.step === 2) {
      if (state.locationState === 'unsupported') { state.step = 3; render(); }
      else askLocation();
    } else if (state.notificationsState === 'skipped' || state.notificationsState === 'granted') finish(true);
    else askNotifications();
  };
  backBtn.onclick = () => { if (!busy && state.step > 0) { state.step--; render(); } };
  skipBtn.onclick = () => { if (!busy) finish(false); };
  window.__zar3aOnboardBack = () => {
    if (busy) return;
    if (state.step > 0) { state.step--; render(); } else finish(false);
  };
  render();
  box.classList.add('show');
}

// v102: شاشة الفتح مرة واحدة بس في الفتحة.
// v152: علامة zar3a_splash_done بتتكتب في مكان واحد بس: قبل أي reload التطبيق بيعمله لنفسه
// (تحديث نسخة/سيرفس وركر)، وصلاحيتها ٢٠ ثانية. الفتحة العادية ما بتكتبش العلامة خالص،
// عشان إغلاق التطبيق وفتحه تاني (حتى لو التبويب رجع بحالته) يعرض شاشة الفتح من جديد.
// وأي reload التطبيق بيعمله بنفسه بيستنى لحد ما الشاشة تخلص بدل ما يقطعها ويعيدها.
let __zar3aOpeningPlayed = false;
let __zar3aIntroWaiters = [];
let __zar3aIntroCapSet = false;
function zar3aIntroFinished() {
  if (window.__zar3aIntroFinished) return;
  window.__zar3aIntroFinished = true;
  const waiters = __zar3aIntroWaiters; __zar3aIntroWaiters = [];
  waiters.forEach(fn => { try { fn(); } catch (e) {} });
}
function zar3aAfterIntro(fn) {
  // v152: العلامة بتتكتب هنا بس — قبل ما التطبيق يعمل reload لنفسه، عشان الصفحة الجديدة
  // ما تعرضش شاشة الفتح تاني في نفس الفتحة.
  const reload = () => {
    try { sessionStorage.setItem('zar3a_splash_done', String(Date.now())); } catch (e) {}
    fn();
  };
  if (window.__zar3aIntroFinished) return reload();
  __zar3aIntroWaiters.push(reload);
  if (!__zar3aIntroCapSet) {
    __zar3aIntroCapSet = true;
    // سقف: لو الشاشة ما خلصتش لأي سبب (إعداد أول دخول طويل، خطأ في السكربت) ما نعلّقش التحديث
    setTimeout(() => zar3aIntroFinished(), 9000);
  }
}
// v131: العلامة ما بتتمسحش لما التطبيق يروح لتطبيق تاني أو يتوقف (pagehide كان بيمسحها،
// فكانت شاشة الفتح بترجع تظهر عند الرجوع). دلوقتي بتفضل طول الفتحة: سبلاش واحد لكل فتحة.
// رجوع من الخلفية أو من bfcache: نقفل شاشة الفتح فورًا لو لسه ظاهرة، وما نعملش أي حاجة تانية.
addEventListener('pageshow', (e) => {
  if (!e.persisted && !window.__zar3aSplashSkip) return;
  const sp = document.getElementById('zar3a-splash');
  if (sp) sp.remove();
  const op = document.getElementById('zar3a-opening');
  if (op) op.hidden = true;
  document.documentElement.removeAttribute('data-reloading');
  document.documentElement.setAttribute('data-no-splash', '1');
  window.__zar3aIntroDone = true;
});
// v104: صوت ماية هادي مع ظهور شعار زرعة في شاشة الفتح — محاولة واحدة بس،
// ولو المتصفح منع التشغيل قبل لمسة من المستخدم بنسكت (من غير أي retry أو تعليق الصوت على ضغطة تانية).
let splashWaterAudio = null;
function playSplashWaterSound() {
  try {
    if (!notifSoundOn()) return; // احترام إعداد الصوت الموجود في التطبيق
    if (splashWaterAudio) return;
    const a = new Audio('/sounds/splash-water.wav?v=104');
    a.preload = 'auto';
    a.volume = 0.35; // واطي
    splashWaterAudio = a;
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
function runOpeningAnimation() {
  if (__zar3aOpeningPlayed) return;
  __zar3aOpeningPlayed = true;
  const box = document.getElementById('zar3a-opening');
  if (!box) { zar3aIntroFinished(); return; }
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.hidden = false;
  // إعادة تشغيل الأنيميشن من أوله كل فتح للتطبيق
  box.querySelectorAll('.op-stage > *').forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
  setTimeout(() => { box.hidden = true; zar3aIntroFinished(); }, reduced ? 950 : 3000);
}
async function zar3aIntro(loggedIn) {
  // v94: لو دي إعادة تحميل عملها التطبيق بنفسه (تحديث نسخة/سيرفس وركر) السبلاش اتعرض خلاص
  // في نفس الفتحة، فما نعرضهوش تاني — الفتحة الواحدة = سبلاش واحد.
  const resumed = !!window.__zar3aSplashSkip;
  const splash = document.getElementById('zar3a-splash');
  if (resumed) {
    // نفس الفتحة: العلامة بتفضل موجودة (لو حصل reload تاني في نفس الفتحة ما تتكررش)،
    // وصلاحيتها ٢٠ ثانية — بعدها أي فتحة جديدة بتعرض شاشة الفتح من جديد
    window.__zar3aIntroDone = true;
    if (splash) splash.remove();
    document.documentElement.removeAttribute('data-no-splash');
    document.documentElement.removeAttribute('data-reloading');
  } else {
    playSplashWaterSound(); // v104: الماية بتتصب مع ظهور الشعار
    // السبلاش يقعد ثانية ونص على الأقل من لحظة فتح التطبيق، وبعدين يختفي لوحده
    const shownAt = window.__zar3aSplashShownAt || Date.now();
    const wait = Math.max(0, 1600 - (Date.now() - shownAt));
    await new Promise(r => setTimeout(r, wait));
    window.__zar3aIntroDone = true;
    if (splash) { splash.classList.add('hide'); setTimeout(() => splash.remove(), 500); }
  }
  // أول دخول بس قبل الرئيسية/الدخول؛ اللي داخل بحسابه أصلًا ما نزعجوش،
  // واختيارات أول دخول المحفوظة تتطبق على حسابه أول ما يدخل
  if (!obSeen() && !loggedIn) {
    setTimeout(runOnboarding, 350); // بعد ما يخلص الإعداد يشتغل أنيميشن الفتح
    if (resumed) zar3aIntroFinished();
  } else {
    if (!obSeen()) obMarkSeen();
    if (loggedIn) applyPendingOnboarding();
    document.getElementById('zar3a-onboard')?.remove();
    if (resumed) zar3aIntroFinished();
    else setTimeout(runOpeningAnimation, 180); // الرئيسية/الدخول ظهرت: البرعم يطلع ويتروي
  }
}

// ---------- v62: لف كل الأقسام في مكدس الرجوع ----------
for (const name of Object.keys(SECTIONS)) {
  const orig = SECTIONS[name];
  SECTIONS[name] = function (...args) {
    navSeq++;
    if (!navRestoring) pushNav({ kind:'section', name, args });
    else navCurrent = { kind:'section', name, args };
    document.querySelectorAll('#bottomnav button').forEach(b=>b.classList.toggle('on', b.dataset.go===name)); try { navGlideCurrent(true); } catch(e) {}
    return orig.apply(this, args);
  };
}

// ---------- boot ----------
(async () => {
  // v118: صوت الماية يبدأ مع أول فريم من نمو الزرعة (نفس لحظة ظهور السبلاش)
  if (!window.__zar3aSplashSkip) playSplashWaterSound();
  let __loggedIn = false;
  try { ME = (await api('/api/me')).user; __loggedIn = !!ME; enterApp();
    // v125: لو الإشعارات مسموحة من قبل، نعيد تسجيل الجهاز على مفاتيح السيرفر الحالية من غير ما نسأل تاني
    if ('Notification' in window && Notification.permission === 'granted')
      enableScreenPush(null, { sendTest: false }).catch(() => {});
    const q = new URLSearchParams(location.search);
    if (q.get('open') === 'plans' && q.get('plan')) SECTIONS.plans(null, { planId: q.get('plan'), stepIndex: +q.get('step') || 0 });
    else if (q.get('open') === 'call') { try { pollCalls(); } catch (e) {} }
    else if (q.get('open') && SECTIONS[q.get('open')]) SECTIONS[q.get('open')]();
  } catch (e) {
    // من غير نت: ادخل بالحساب المحفوظ على الجهاز عشان القرآن والأذكار يشتغلوا
    let cachedMe = null;
    try { cachedMe = JSON.parse(localStorage.getItem('zar3a_me_offline') || 'null'); } catch (e2) {}
    if (cachedMe && cachedMe.username && /مش قادر أوصل/.test(e.message || '')) {
      ME = cachedMe; __loggedIn = true; enterApp();
      toast('انت من غير نت دلوقتي، دخلنا بحسابك المحفوظ على الجهاز — القرآن المتنزّل والأذكار شغالين');
    } else show('auth');
  }
  zar3aIntro(__loggedIn);
  try {
    const vr = await fetch('/api/version', { cache: 'no-store' }).then(r => r.json()).catch(() => null);
    const sv = vr && vr.version ? String(vr.version) : '';
    // v94: مقارنة بنسخة السيرفر مرة واحدة لكل نسخة (localStorage) — sessionStorage بتتصفّر
    // مع كل فتحة للتطبيق على الموبايل، فالـ reload كان بيتكرر كل فتحة ويعيد السبلاش.
    if (sv && sv !== '88' && localStorage.getItem('zar3a_server_version') !== sv) {
      localStorage.setItem('zar3a_server_version', sv);
      if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.filter(k => !k.startsWith('zar3a-offline')).map(k => caches.delete(k))); }
      const u = new URL(location.href); u.searchParams.set('v', sv); u.searchParams.set('_r', Date.now());
      // v102: الـ reload بيستنى شاشة الفتح تخلص — عشان ما يقطعهاش ويعيدها تاني
      zar3aAfterIntro(() => { window.__zar3aSelfReload = true; location.replace(u.toString()); });
      return;
    }
  } catch (e) {}
  if ('serviceWorker' in navigator) {
    let reloaded = false;
    // v94: أول تثبيت للسيرفس وركر ما يعملش reload (كان بيعيد السبلاش)،
    // ولو ده تحديث لنسخة جديدة نعمل reload مرة واحدة من غير ما نعرض السبلاش تاني.
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded || !hadController) return;
      reloaded = true;
      // v102: نفس الحكاية — بعد شاشة الفتح مش قبلها
      zar3aAfterIntro(() => { window.__zar3aSelfReload = true; location.reload(); });
    });
    navigator.serviceWorker.register('/sw.js?v=96', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  }
  loadAdhanTimes();
})();
