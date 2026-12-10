/* ════════════════════════════════════════════════════════════════
   tone.js — переключение гаммы сайта (не CSS-фильтр!)

   Гамма живёт в CSS-переменных (--hs, --ss, --tm в style.css).
   Этот скрипт только вешает на <html> класс:
     tone-red     — hit-анимация (неверный ввод в форме)
     tone-yellow  — пропал интернет
   а CSS сам плавно (300 мс ease-in-out) перекрашивает палитру.

   Приоритет: hit (красный) > offline (жёлтый) > обычная гамма.
   После hit сайт возвращается в жёлтый, если интернета всё ещё нет.

   Для WebGL/canvas, которые не читают CSS, на каждом кадре перехода
   шлётся событие  window 'tone:tick'  { detail: { hs, ss, tm } },
   а текущие значения лежат в window.__tone.

   API:
     siteFX.hit(elements)   красная вспышка + красная рамка у elements
     siteFX.offline(bool)   принудительно включить/выключить жёлтую тему
                            (без аргумента — снова следить за navigator.onLine)
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var root = document.documentElement;
  var cs   = getComputedStyle(root);

  function cssMs(name, fallback) {
    var v = cs.getPropertyValue(name).trim();
    var n = parseFloat(v);
    if (!isFinite(n)) return fallback;
    return /ms$/.test(v) ? n : (/s$/.test(v) ? n * 1000 : n);
  }

  var BASE_DUR = 300;               // обычный переход (offline / возврат), мс
  var HIT_DUR  = 1800;              // hit: плавный вход/выход, мс (вдвое дольше)
  var HIT_HOLD = 1500;              // сколько красная гамма держится на максимуме, мс (было 250)
  var curDur   = BASE_DUR;
  var durT     = 0;
  function setDur(ms) {
    curDur = ms;
    root.style.setProperty('--tone-dur', ms + 'ms');
  }
  var DUR = function () { return curDur; };

  var offline  = typeof navigator.onLine === 'boolean' ? !navigator.onLine : false;
  var forced   = null;              // ручной режим offline (для отладки)
  var hitOn    = false;
  var marked   = [];                // элементы с красной рамкой
  var holdT    = 0;
  var tickRaf  = 0;
  var tickEnd  = 0;

  window.__tone = { hs: 0, ss: 1, tm: 0, p: 0, name: '' };

  /* ── опрос текущих (анимируемых) значений для 3D/canvas ──
     p = 0..1 — прогресс перехода в красную/жёлтую гамму (tm анимируется 0 → 12) */
  function readTone() {
    var st = getComputedStyle(root);
    var t = window.__tone;
    t.hs = parseFloat(st.getPropertyValue('--hs')) || 0;
    t.ss = parseFloat(st.getPropertyValue('--ss')) || 1;
    t.tm = parseFloat(st.getPropertyValue('--tm')) || 0;
    t.p  = Math.max(0, Math.min(1, t.tm / 12));
    return t;
  }

  function tick() {
    var t = readTone();
    window.dispatchEvent(new CustomEvent('tone:tick', { detail: t }));
    if (performance.now() < tickEnd) tickRaf = requestAnimationFrame(tick);
    else tickRaf = 0;
  }

  function startTicks() {
    tickEnd = performance.now() + DUR() + 80;
    if (!tickRaf) tickRaf = requestAnimationFrame(tick);
  }

  /* ── применить итоговую гамму ── */
  function currentName() {
    if (hitOn) return 'red';
    var isOff = forced === null ? offline : forced;
    return isOff ? 'yellow' : '';
  }

  function apply() {
    var name = currentName();
    if (name === window.__tone.name) return;
    window.__tone.name = name;
    root.classList.toggle('tone-red',    name === 'red');
    root.classList.toggle('tone-yellow', name === 'yellow');
    startTicks();
  }

  /* ── рамки полей ── */
  function mark(els) {
    els.forEach(function (el) {
      if (!el) return;
      el.classList.add('is-invalid');
      if (marked.indexOf(el) < 0) marked.push(el);
    });
  }

  function unmark() {
    marked.forEach(function (el) { el.classList.remove('is-invalid'); });
    marked = [];
  }

  /* ── HIT ──
     0 → 300 мс  красная гамма и красная рамка плавно появляются
     … HIT_HOLD  держатся
     → 300 мс    и вместе плавно уходят (рамка исчезает синхронно с темой) */
  function hit(els) {
    if (els && !els.forEach) els = [els];
    mark(els || []);
    clearTimeout(durT);
    setDur(HIT_DUR);
    hitOn = true;
    apply();
    startTicks();
    clearTimeout(holdT);
    holdT = setTimeout(function () {
      hitOn = false;
      unmark();
      apply();
      startTicks();
      // после возврата — снова обычная длительность переходов
      clearTimeout(durT);
      durT = setTimeout(function () { if (!hitOn) setDur(BASE_DUR); }, HIT_DUR + 100);
    }, HIT_DUR + HIT_HOLD);
  }

  /* ── тест: клики по правой части тулбара (модель, mic, стрелка, волны) запускают hit ── */
  function bindToolbarHit() {
    var zone = document.querySelector('.hero__chat-toolbar-right');
    if (!zone) return;
    zone.addEventListener('click', function () { hit([]); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindToolbarHit);
  else bindToolbarHit();

  /* ── offline ── */
  window.addEventListener('offline', function () { offline = true;  apply(); });
  window.addEventListener('online',  function () { offline = false; apply(); });

  window.siteFX = {
    hit: hit,
    offline: function (v) { forced = (v === undefined ? null : !!v); apply(); },
    isOffline: function () { return forced === null ? offline : forced; }
  };

  // стартовое состояние (страница открыта без сети)
  if (currentName()) {
    // без анимации на загрузке: ставим класс сразу
    window.__tone.name = currentName();
    root.classList.add('tone-' + window.__tone.name);
    readTone();
  }

  /* ── утилита для 3D/canvas: сдвиг оттенка RGB(0..1) ── */
  window.toneShiftRGB = function (r, g, b, hsDeg, ss) {
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var l = (max + min) / 2, d = max - min, h = 0, s = 0;
    if (d > 1e-6) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r)      h = ((g - b) / d + (g < b ? 6 : 0));
      else if (max === g) h = (b - r) / d + 2;
      else                h = (r - g) / d + 4;
      h /= 6;
    }
    h = (((h + (hsDeg || 0) / 360) % 1) + 1) % 1;
    s = Math.min(1, s * (ss || 1));
    function f(p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s === 0) return [l, l, l];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)];
  };

  /* ── окраска в текущий тон (работает и в тёмной, и в светлой теме) ──
     Тон-цвет: тот же, что CSS --tone-tint (hsl(137+hs, 90%, 50%)).
     toneTintRGB: сохраняет яркость цвета, тянет оттенок к тону, насыщенность — к 0.8,
     в долю k (0..1). При k=0 возвращает исходный цвет без изменений. */
  function rgb2hsl(r, g, b) {
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var l = (max + min) / 2, d = max - min, h = 0, s = 0;
    if (d > 1e-6) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r)      h = ((g - b) / d + (g < b ? 6 : 0));
      else if (max === g) h = (b - r) / d + 2;
      else                h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    if (s === 0) return [l, l, l];
    function f(p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)];
  }
  window.toneHue = function () {                       // 0..1
    var hs = (window.__tone && window.__tone.hs) || 0;
    return ((((137 + hs) / 360) % 1) + 1) % 1;
  };
  window.toneTintColor = function () {                 // [r,g,b] 0..1
    return hsl2rgb(window.toneHue(), 0.9, 0.5);
  };
  window.toneTintRGB = function (r, g, b, k) {
    if (!k || k <= 0) return [r, g, b];
    k = Math.min(1, k);
    var c = rgb2hsl(r, g, b), th = window.toneHue();
    var dh = th - c[0];
    if (dh > 0.5) dh -= 1; else if (dh < -0.5) dh += 1;
    var h = (((c[0] + dh * k) % 1) + 1) % 1;
    var s = c[1] + (0.8 - c[1]) * k;
    return hsl2rgb(h, Math.max(0, Math.min(1, s)), c[2]);
  };

  /* hex '#rrggbb' → тот же цвет со сдвигом текущей гаммы (для canvas) */
  window.toneShiftHex = function (hex) {
    var n = parseInt(hex.replace('#', ''), 16);
    var tn = window.__tone || { hs: 0, ss: 1 };
    var c = window.toneShiftRGB(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, tn.hs, tn.ss);
    function h(v) { v = Math.max(0, Math.min(255, Math.round(v * 255))); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + h(c[0]) + h(c[1]) + h(c[2]);
  };
})();
