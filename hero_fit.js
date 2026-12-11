/* ════════════════════════════════════════════════════════════════
   hero_fit.js v4 — масштабирование hero-стекла целиком.

   Стекло имеет фиксированный дизайн-размер (--hero-w × --hero-h в
   style.css), внутри него вёрстка не меняется ни на каких экранах.
   Скрипт считает единственное число --hero-scale = «во сколько раз
   надо уменьшить блок, чтобы он влез в hero», и всё.

   Высота берётся из hero.clientHeight (это 100svh — «малый» viewport,
   он НЕ меняется, когда на iOS сворачивается адресная строка), поэтому
   на скролле ничего не прыгает. window.innerHeight/visualViewport
   намеренно не используются.
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var MAX_SCALE = 1;      // выше 1 не растягиваем
  var MIN_SCALE = 0.3;

  var root   = document.documentElement;
  var hero   = document.getElementById('hero');
  var center = hero && hero.querySelector('.hero__center');
  if (!hero || !center) return;

  var lastScale = -1;
  var raf = 0;

  function cssNum(cs, name) {
    return parseFloat(cs.getPropertyValue(name)) || 0;
  }

  function fit() {
    var cs = getComputedStyle(center);
    var W  = cssNum(cs, '--hero-w');
    var H  = cssNum(cs, '--hero-h');
    var rx = cssNum(cs, '--hero-reserve-x');
    var ry = cssNum(cs, '--hero-reserve-y');
    if (!W || !H) return;

    var availW = hero.clientWidth  - rx;
    var availH = hero.clientHeight - ry;
    var s = Math.min(MAX_SCALE, availW / W, availH / H);
    s = Math.max(MIN_SCALE, Math.round(s * 1000) / 1000);

    if (Math.abs(s - lastScale) < 0.0005) return;
    lastScale = s;
    root.style.setProperty('--hero-scale', String(s));

    // стеклу нужно пересчитать canvas после смены масштаба
    if (typeof window.__heroGlassLayout === 'function') window.__heroGlassLayout();
    if (typeof window.__positionLoader === 'function') window.__positionLoader();
    else window.dispatchEvent(new CustomEvent('hero:fit'));
  }

  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; fit(); });
  }

  fit();

  if (window.ResizeObserver) new ResizeObserver(schedule).observe(hero);
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('load', schedule);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  // MQ ≤860px переключает дизайн-размер (360×560 ↔ 480×600)
  if (window.matchMedia) {
    var mq = window.matchMedia('(max-width: 860px)');
    if (mq.addEventListener) mq.addEventListener('change', schedule);
    else if (mq.addListener) mq.addListener(schedule);
  }
})();
