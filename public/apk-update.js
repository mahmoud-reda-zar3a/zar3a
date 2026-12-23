/* زرعة — تنبيه تحديث الـAPK (نسخة مستقلة، مش بتلمس app.js)
   ينزل مع الموقع في نفس لحظة ما /zar3a.apk بيبقى النسخة الجديدة. */
(function () {
  'use strict';
  var BAR_ID = 'zr3a-apk-update-bar';
  var CARD_ID = 'ac-appver';
  var tapped = false;

  function bridge() {
    try { return window.Zar3aNative || null; } catch (e) { return null; }
  }

  // رقم النسخة اللي على الجهاز: من الجسر لو موجود، وإلا أي نسخة أقدم من 2.9 = 19
  function currentCode() {
    var b = bridge();
    if (!b) return null; // متصفح
    try {
      if (typeof b.getVersionCode === 'function') {
        var c = Number(b.getVersionCode());
        if (c > 0) return c;
      }
    } catch (e) {}
    return 19;
  }

  function absolute(url) {
    try { return new URL(url, location.href).href; } catch (e) { return url; }
  }

  function install(latest) {
    var b = bridge();
    if (!b || tapped) return;
    tapped = true;
    var btn = document.getElementById(BAR_ID + '-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'بينزّل…'; }
    var url = absolute(latest.url || '/zar3a.apk');
    try {
      if (typeof b.installApk === 'function') {
        b.installApk(url);
        if (btn) btn.textContent = 'افتكر تكمّل التثبيت';
      } else if (typeof b.downloadFile === 'function') {
        b.downloadFile(url, 'zar3a.apk');
        if (btn) btn.textContent = 'افتح الإشعار وكمّل التثبيت';
      } else {
        window.open(url, '_blank');
      }
    } catch (e) {
      tapped = false;
      if (btn) { btn.disabled = false; btn.textContent = 'حدّث دلوقتي'; }
    }
    setTimeout(function () {
      tapped = false;
      if (btn) { btn.disabled = false; btn.textContent = 'حدّث دلوقتي'; }
    }, 30000);
  }

  function showBar(latest, current) {
    if (document.getElementById(BAR_ID)) return;
    var bar = document.createElement('div');
    bar.id = BAR_ID;
    bar.dir = 'rtl';
    bar.setAttribute('role', 'status');
    bar.style.cssText = [
      'position:fixed', 'inset:0 0 auto 0', 'z-index:2147483000',
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:10px 14px', 'background:#1f7a44', 'color:#fff',
      'font:600 14px/1.4 system-ui,-apple-system,Segoe UI,Tahoma,sans-serif',
      'box-shadow:0 2px 10px rgba(0,0,0,.25)'
    ].join(';');
    var txt = document.createElement('span');
    txt.style.cssText = 'flex:1;min-width:0';
    txt.textContent = 'فيه تحديث جديد لزرعة' + (latest.versionName ? ' (' + latest.versionName + ')' : '') + ' — نزّله وثبّته فوق القديم وبياناتك تفضل زي ما هي.';
    var btn = document.createElement('button');
    btn.id = BAR_ID + '-btn';
    btn.type = 'button';
    btn.textContent = 'حدّث دلوقتي';
    btn.style.cssText = 'flex:0 0 auto;border:0;border-radius:10px;padding:8px 14px;background:#f7f3ea;color:#14532d;font-weight:800;font-size:14px';
    btn.onclick = function () { install(latest); };
    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'إخفاء');
    close.textContent = '×';
    close.style.cssText = 'flex:0 0 auto;border:0;background:transparent;color:#fff;font-size:22px;line-height:1;padding:0 2px';
    close.onclick = function () { bar.remove(); };
    bar.appendChild(txt);
    bar.appendChild(btn);
    bar.appendChild(close);
    document.body.appendChild(bar);
    // الشريط ثابت فوق، فبنبعد أول عنصر في الصفحة شوية عشان ما يغطّيش حاجة
    try { document.body.style.paddingTop = (parseInt(document.body.style.paddingTop || '0', 10) || 0) + 46 + 'px'; } catch (e) {}
  }

  function accountCard(current, latest) {
    var host = document.getElementById('ac-adhan');
    if (!host || document.getElementById(CARD_ID)) return;
    var card = document.createElement('div');
    card.className = 'card';
    card.id = CARD_ID;
    card.dir = 'rtl';
    card.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">'
      + '<span>نسخة التطبيق</span>'
      + '<span style="font-weight:800" dir="ltr">' + (latest.versionName || '') + '</span></div>'
      + '<p class="muted" style="margin:6px 0 0">' + (current < latest.versionCode ? 'فيه تحديث جديد جاهز.' : 'التطبيق محدّث.') + '</p>';
    host.parentNode.insertBefore(card, host.nextSibling);
  }

  function check() {
    var current = currentCode();
    if (current === null) return; // متصفح — مفيش تنبيه
    fetch('/apk.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (latest) {
        if (!latest || !latest.versionCode) return;
        if (Number(latest.versionCode) <= current) return;
        showBar(latest, current);
        accountCard(current, latest);
      })
      .catch(function () {});
  }

  // «حسابي» بتترسم بعد كده، فبنراقب ظهور كارت الأذان ونحط جنبه سطر النسخة
  try {
    var mo = new MutationObserver(function () {
      if (document.getElementById('ac-adhan')) { mo.disconnect(); check(); }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check);
  else check();
  window.addEventListener('focus', function () { if (!document.getElementById(BAR_ID)) check(); });
})();
