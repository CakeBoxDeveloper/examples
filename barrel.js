/*
 * barrel.js — лёгкий barrel/fisheye-эффект на весь вьюпорт.
 * Фиксированный оверлей с backdrop-filter: url(#svg) + feDisplacementMap.
 * Искажает всё под собой (HTML, видео, canvas, three.js), клики не перехватывает.
 * Работает только в Chromium; в остальных браузерах тихо ничего не делает.
 *
 * Подключение: <script src="barrel.js" defer></script>
 * Управление из консоли: EdelBarrel.set(0.08), EdelBarrel.off(), EdelBarrel.on()
 * Тест силы через URL: ?barrel=0.1
 */
(function () {
  'use strict';

  // Сила эффекта (0.03 едва заметно, 0.06 лёгкий, 0.12 заметный)
  var DEFAULT_K = 0.09;

  // Только Chromium: там backdrop-filter принимает url(#filter)
  var brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  var isChromium = brands.some(function (b) { return /Chromium/.test(b.brand); });
  if (!isChromium) return;

  var MIN_WIDTH = 900;       // минимальная ширина окна
  var MAP_W = 256;           // ширина карты смещения (растягивается на экран)
  var NS = 'http://www.w3.org/2000/svg';
  var ID = 'edel-barrel-filter';

  var param = parseFloat(new URLSearchParams(location.search).get('barrel'));
  var k = isNaN(param) ? DEFAULT_K : param;
  var enabled = true;
  var permanentlyDisabled = false; // флаг для блокировки после низкого FPS
  var animationProgress = 0; // 0 = эффект выключен, 1 = полная сила

  // ── FPS-трекер ──────────────────────────────────────────
  var fpsSamples = [];
  var fpsStartTime = 0;
  var lastFrameTime = 0;

  function checkFPS() {
    if (permanentlyDisabled || document.visibilityState !== 'visible') return;

    var now = performance.now();
    if (lastFrameTime) {
      var delta = now - lastFrameTime;
      var fps = 1000 / delta;
      fpsSamples.push(fps);

      // Начинаем отсчёт 3 секунд
      if (fpsStartTime === 0) {
        fpsStartTime = now;
      }

      // Если прошло 3 секунды
      if (now - fpsStartTime >= 3000) {
        var avgFps = fpsSamples.reduce(function (a, b) { return a + b; }, 0) / fpsSamples.length;
        
        if (avgFps < 40) {
          // Низкий FPS - отключаем навсегда
          permanentlyDisabled = true;
          EdelBarrel.off();
          return;
        }

        // Сбрасываем для следующего замера
        fpsSamples = [];
        fpsStartTime = 0;
      }
    }
    lastFrameTime = now;
    requestAnimationFrame(checkFPS);
  }

  // ── Проверка устройства (только ПК) ─────────────────────
  function isDesktop() {
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
           window.innerWidth >= MIN_WIDTH;
  }

  // ── SVG-фильтр ──────────────────────────────────────────
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';

  var filter = document.createElementNS(NS, 'filter');
  filter.setAttribute('id', ID);
  filter.setAttribute('filterUnits', 'userSpaceOnUse');
  filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
  // sRGB обязателен, иначе карта смещения исказится гаммой
  filter.setAttribute('color-interpolation-filters', 'sRGB');

  var feImg = document.createElementNS(NS, 'feImage');
  feImg.setAttribute('preserveAspectRatio', 'none');
  feImg.setAttribute('result', 'map');

  var feDisp = document.createElementNS(NS, 'feDisplacementMap');
  feDisp.setAttribute('in', 'SourceGraphic');
  feDisp.setAttribute('in2', 'map');
  feDisp.setAttribute('xChannelSelector', 'R');
  feDisp.setAttribute('yChannelSelector', 'G');

  filter.appendChild(feImg);
  filter.appendChild(feDisp);
  svg.appendChild(filter);

  // ── Оверлей ─────────────────────────────────────────────
  var overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:8999;pointer-events:none;' +
    'backdrop-filter:url(#' + ID + ');-webkit-backdrop-filter:url(#' + ID + ');';

  // ── Карта смещения ──────────────────────────────────────
  // Центр слегка «раздувается», на границе экрана смещение = 0,
  // поэтому фильтр никогда не берёт пиксели из-за края вьюпорта.
  function build() {
    var W = document.documentElement.clientWidth;
    var H = window.innerHeight;

    var off = !enabled || permanentlyDisabled || k === 0 || !isDesktop();
    overlay.style.display = off ? 'none' : '';
    if (off) return;

    var mw = MAP_W;
    var mh = Math.max(2, Math.round(MAP_W * H / W));
    var halfW = W / 2, halfH = H / 2;

    // Применяем прогресс анимации к силе эффекта
    var currentK = k * animationProgress;

    // проход 1: максимальное смещение в px → масштаб фильтра
    var maxPx = 0, x, y, r2, f, i, j;
    for (j = 0; j < mh; j++) {
      y = (j + 0.5) / mh * 2 - 1;
      for (i = 0; i < mw; i++) {
        x = (i + 0.5) / mw * 2 - 1;
        r2 = (x * x + y * y) / 2;
        f = -currentK * (1 - r2);
        maxPx = Math.max(maxPx, Math.abs(x * f * halfW), Math.abs(y * f * halfH));
      }
    }
    var scale = Math.max(1, maxPx * 2);

    // проход 2: кодируем смещение в R (x) и G (y)
    var cv = document.createElement('canvas');
    cv.width = mw; cv.height = mh;
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(mw, mh);
    var d = img.data, p = 0;
    for (j = 0; j < mh; j++) {
      y = (j + 0.5) / mh * 2 - 1;
      for (i = 0; i < mw; i++) {
        x = (i + 0.5) / mw * 2 - 1;
        r2 = (x * x + y * y) / 2;
        f = -currentK * (1 - r2);
        d[p++] = Math.round((0.5 + (x * f * halfW) / scale) * 255);
        d[p++] = Math.round((0.5 + (y * f * halfH) / scale) * 255);
        d[p++] = 128;
        d[p++] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    cv.width = mw; cv.height = mh;
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(mw, mh);
    var d = img.data, p = 0;
    for (j = 0; j < mh; j++) {
      y = (j + 0.5) / mh * 2 - 1;
      for (i = 0; i < mw; i++) {
        x = (i + 0.5) / mw * 2 - 1;
        r2 = (x * x + y * y) / 2;
        f = -k * (1 - r2);
        d[p++] = Math.round((0.5 + (x * f * halfW) / scale) * 255);
        d[p++] = Math.round((0.5 + (y * f * halfH) / scale) * 255);
        d[p++] = 128;
        d[p++] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    filter.setAttribute('x', 0);
    filter.setAttribute('y', 0);
    filter.setAttribute('width', W);
    filter.setAttribute('height', H);
    feImg.setAttribute('x', 0);
    feImg.setAttribute('y', 0);
    feImg.setAttribute('width', W);
    feImg.setAttribute('height', H);
    feImg.setAttribute('href', cv.toDataURL('image/png'));
    feDisp.setAttribute('scale', scale.toFixed(3));
  }

  var t;
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(build, 150);
  });

  // ── Анимация появления эффекта ──────────────────────────
  var animationStartTime = 0;
  var animationDuration = 1800; // 1.8 секунды плавной анимации
  var animating = false;

  function animateIn() {
    if (!enabled || !isDesktop() || permanentlyDisabled) return;
    
    console.log('[BARREL.JS] animateIn() called at', performance.now().toFixed(2), 'ms');
    
    animating = true;
    animationStartTime = performance.now();
    
    function step() {
      if (!animating) return;
      
      var elapsed = performance.now() - animationStartTime;
      animationProgress = Math.min(1, elapsed / animationDuration);
      
      // Easing: ease-out cubic для плавности
      animationProgress = 1 - Math.pow(1 - animationProgress, 3);
      
      build();
      
      if (animationProgress < 1) {
        requestAnimationFrame(step);
      } else {
        animating = false;
        console.log('[BARREL.JS] Barrel animation completed at', performance.now().toFixed(2), 'ms');
      }
    }
    
    requestAnimationFrame(step);
  }

  // ── Слушаем исчезновение прелоадера ─────────────────────
  function watchLoader() {
    // Слушаем кастомное событие от app.js когда начинается увеличение лотти
    var eventFired = false;
    document.addEventListener('loaderGrowing', function () {
      console.log('[BARREL.JS] loaderGrowing received at', performance.now().toFixed(2), 'ms');
      if (!eventFired && !animating && animationProgress === 0) {
        eventFired = true;
        console.log('[BARREL.JS] Starting barrel animation at', performance.now().toFixed(2), 'ms');
        animateIn();
      }
    });

    // Фоллбэк: если событие не пришло за 5 секунд, запускаем принудительно
    setTimeout(function () {
      if (animationProgress === 0) {
        console.log('[BARREL.JS] Fallback: forcing barrel animation at', performance.now().toFixed(2), 'ms');
        animateIn();
      }
    }, 5000);
  }

  // Отслеживание видимости вкладки
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && !permanentlyDisabled) {
      fpsSamples = [];
      fpsStartTime = 0;
      lastFrameTime = 0;
    }
  });

  function mount() {
    document.body.appendChild(svg);
    document.body.appendChild(overlay);
    build();
    
    // Запускаем наблюдение за прелоадером
    watchLoader();
    
    // Запускаем FPS-трекер только если эффект включен и мы на десктопе
    if (enabled && isDesktop() && !permanentlyDisabled) {
      requestAnimationFrame(checkFPS);
    }
  }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  window.EdelBarrel = {
    set: function (v) { k = +v || 0; build(); },
    on: function () { 
      if (!permanentlyDisabled) {
        enabled = true;
        build();
        if (isDesktop()) {
          fpsSamples = [];
          fpsStartTime = 0;
          lastFrameTime = 0;
          requestAnimationFrame(checkFPS);
        }
      }
    },
    off: function () { enabled = false; build(); }
  };
})();
