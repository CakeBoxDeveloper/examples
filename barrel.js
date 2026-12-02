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

  var DEFAULT_K = 0.12;   // 0.03 едва заметно, 0.09 лёгкий, 0.15 заметный, 0.20 сильный
  var DEFAULT_BLUR = 0;      // размытие краёв в физ. пикселях; 0 = выкл. Для теста: ?blur=0.6
  var DEFAULT_GRAIN = 0.05;   // непрозрачность зерна, 0 = выключено

  // Только Chromium: там backdrop-filter принимает url(#filter)
  var brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  var isChromium = brands.some(function (b) { return /Chromium/.test(b.brand); });
  if (!isChromium) return;

  var MIN_WIDTH = 900;       // минимальная ширина окна
  var MAP_W = 1024;          // ширина карты смещения (растягивается на экран)
  var NS = 'http://www.w3.org/2000/svg';
  var ID = 'edel-barrel-filter';

  var param = parseFloat(new URLSearchParams(location.search).get('barrel'));
  var k = isNaN(param) ? DEFAULT_K : param;
  var blurParam = parseFloat(new URLSearchParams(location.search).get('blur'));
  var blur = isNaN(blurParam) ? DEFAULT_BLUR : blurParam;
  var grainParam = parseFloat(new URLSearchParams(location.search).get('grain'));
  var grain = isNaN(grainParam) ? DEFAULT_GRAIN : grainParam;
  var enabled = true;
  var permanentlyDisabled = false; // флаг для блокировки после низкого FPS
  var animationProgress = 0; // 0 = эффект выключен, 1 = полная сила
  var fullScale = 1; // полная сила масштаба фильтра
  var fpsStarted = false; // флаг для запуска FPS-трекера только после анимации
  var fpsGuardOn = new URLSearchParams(location.search).get('fpsguard') === '1'; // защита FPS по умолчанию ВЫКЛЮЧЕНА, ?fpsguard=1 включает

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
        
        if (avgFps < 30) {
          if (blur > 0) {
            blur = 0;
            applyBlur();
          } else {
            permanentlyDisabled = true;
            EdelBarrel.off();
            return;
          }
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

  // ── Применение размытия с учётом DPR ────────────────────
  function applyBlur() {
    var stdDev = (blur / (window.devicePixelRatio || 1)).toFixed(3);
    feBlur.setAttribute('stdDeviation', stdDev);
    feOuter.setAttribute('in', blur > 0 ? 'blurred' : 'disp');
  }

  // ── Генератор тайла шума ────────────────────────────────
  function makeNoiseTile() {
    var size = 64;
    var cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(size, size);
    var d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var gray = Math.floor(Math.random() * 256);
      d[i] = gray;
      d[i + 1] = gray;
      d[i + 2] = gray;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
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
  feDisp.setAttribute('result', 'disp');

  var feBlur = document.createElementNS(NS, 'feGaussianBlur');
  feBlur.setAttribute('in', 'disp');
  feBlur.setAttribute('edgeMode', 'duplicate');
  feBlur.setAttribute('result', 'blurred');

  var feMask = document.createElementNS(NS, 'feImage');
  feMask.setAttribute('preserveAspectRatio', 'none');
  feMask.setAttribute('result', 'mask');

  var feOuter = document.createElementNS(NS, 'feComposite');
  feOuter.setAttribute('in2', 'mask');
  feOuter.setAttribute('operator', 'in');
  feOuter.setAttribute('result', 'outer');

  var feInner = document.createElementNS(NS, 'feComposite');
  feInner.setAttribute('in', 'SourceGraphic');
  feInner.setAttribute('in2', 'mask');
  feInner.setAttribute('operator', 'out');
  feInner.setAttribute('result', 'inner');

  var feMix = document.createElementNS(NS, 'feComposite');
  feMix.setAttribute('in', 'inner');
  feMix.setAttribute('in2', 'outer');
  feMix.setAttribute('operator', 'arithmetic');
  feMix.setAttribute('k1', '0');
  feMix.setAttribute('k2', '1');
  feMix.setAttribute('k3', '1');
  feMix.setAttribute('k4', '0');

  filter.appendChild(feImg);
  filter.appendChild(feDisp);
  filter.appendChild(feBlur);
  filter.appendChild(feMask);
  filter.appendChild(feOuter);
  filter.appendChild(feInner);
  filter.appendChild(feMix);
  svg.appendChild(filter);

  // ── Оверлей ─────────────────────────────────────────────
  var overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:9500;pointer-events:none;' +
    'backdrop-filter:url(#' + ID + ');-webkit-backdrop-filter:url(#' + ID + ');';

  // ── Слой компенсации кликов ─────────────────────────────
  var clickLayer = document.createElement('div');
  clickLayer.setAttribute('aria-hidden', 'true');
  clickLayer.style.cssText =
    'position:fixed;inset:0;z-index:9501;pointer-events:auto;';

  // ── Слой анимированного зерна ───────────────────────────
  var noiseTile = makeNoiseTile();
  var grainLayer = document.createElement('div');
  grainLayer.setAttribute('aria-hidden', 'true');
  grainLayer.style.cssText =
    'position:fixed;inset:-32px;z-index:9502;pointer-events:none;' +
    'background-image:url(' + noiseTile + ');background-size:64px 64px;' +
    'mix-blend-mode:overlay;opacity:' + grain + ';';

  // Анимация покадрового «дрожания» шума
  var grainInterval = null;
  function startGrainAnimation() {
    if (grainInterval) return;
    grainInterval = setInterval(function() {
      if (document.visibilityState !== 'visible') return;
      var rx = Math.floor(Math.random() * 33);  // 0..32
      var ry = Math.floor(Math.random() * 33);
      grainLayer.style.transform = 'translate(' + (-rx) + 'px, ' + (-ry) + 'px)';
    }, 80); // ~12 FPS
  }
  function stopGrainAnimation() {
    if (grainInterval) {
      clearInterval(grainInterval);
      grainInterval = null;
    }
  }

  var CLEAR_W   = 0.12;
  var CLEAR_H   = 0.10;
  var FEATHER_X = 0.65;
  var FEATHER_Y = 0.90;
  function ramp(a, c, width) {
    var t = Math.min(1, Math.max(0, (a - c) / width));
    return t * t * (3 - 2 * t);
  }
  function weightX(x) { return ramp(Math.abs(x), CLEAR_W, FEATHER_X); }
  function weightY(y) { return ramp(Math.abs(y), CLEAR_H, FEATHER_Y); }
  var MASK_EDGE = 0.01;
  function centerMaskAlpha(x, y) {
    var dist = Math.max(Math.abs(x) - CLEAR_W, Math.abs(y) - CLEAR_H);
    var t = Math.min(1, Math.max(0, dist / MASK_EDGE));
    return t * t * (3 - 2 * t);
  }

  function undistort(screenX, screenY) {
    if (!enabled || permanentlyDisabled || k === 0 || !isDesktop()) {
      return { x: screenX, y: screenY };
    }
    var W = document.documentElement.clientWidth;
    var H = window.innerHeight;
    var currentK = k * animationProgress;
    var x = (screenX / W) * 2 - 1;
    var y = (screenY / H) * 2 - 1;
    var r2 = (x * x + y * y) / 2;
    var f = -currentK * (1 - r2);
    return {
      x: (x + x * f * weightX(x) + 1) / 2 * W,
      y: (y + y * f * weightY(y) + 1) / 2 * H
    };
  }

  clickLayer.addEventListener('mousedown', function(e) {
    var c = undistort(e.clientX, e.clientY);
    clickLayer.style.pointerEvents = 'none';
    var realTarget = document.elementFromPoint(c.x, c.y);
    clickLayer.style.pointerEvents = 'auto';
    if (realTarget) {
      var focusable = realTarget.closest('input, textarea, select, [contenteditable="true"]');
      if (focusable && !focusable.disabled && !focusable.readOnly) {
        e.preventDefault();
        focusable.focus({preventScroll: true});
        if ((focusable.tagName === 'INPUT' && (focusable.type === 'text' || focusable.type === 'email' || focusable.type === 'tel')) || focusable.tagName === 'TEXTAREA') {
          if (document.activeElement !== focusable) {
            var len = focusable.value.length;
            focusable.setSelectionRange(len, len);
          }
        }
      }
    }
  }, true);

  clickLayer.addEventListener('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    
    var c = undistort(e.clientX, e.clientY);
    
    clickLayer.style.pointerEvents = 'none';
    var realTarget = document.elementFromPoint(c.x, c.y);
    clickLayer.style.pointerEvents = 'auto';
    
    if (realTarget) {
      var syntheticEvent = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: c.x,
        clientY: c.y,
        screenX: e.screenX,
        screenY: e.screenY
      });
      realTarget.dispatchEvent(syntheticEvent);
    }
  }, true);

  var lastHoverTarget = null;
  clickLayer.addEventListener('mousemove', function(e) {
    var c = undistort(e.clientX, e.clientY);
    
    clickLayer.style.pointerEvents = 'none';
    var realTarget = document.elementFromPoint(c.x, c.y);
    clickLayer.style.pointerEvents = 'auto';
    
    if (realTarget) {
      clickLayer.style.cursor = getComputedStyle(realTarget).cursor;
    }
    
    if (realTarget !== lastHoverTarget) {
      if (lastHoverTarget) {
        lastHoverTarget.dispatchEvent(new MouseEvent('mouseout', {
          bubbles: true,
          view: window
        }));
      }
      if (realTarget) {
        realTarget.dispatchEvent(new MouseEvent('mouseover', {
          bubbles: true,
          view: window
        }));
      }
      lastHoverTarget = realTarget;
    }
  });

  clickLayer.addEventListener('wheel', function(e) {
    var c = undistort(e.clientX, e.clientY);
    clickLayer.style.pointerEvents = 'none';
    var realTarget = document.elementFromPoint(c.x, c.y);
    clickLayer.style.pointerEvents = 'auto';
    if (realTarget) {
      var scrollable = realTarget;
      while (scrollable && scrollable !== document.body) {
        var style = getComputedStyle(scrollable);
        var overflowY = style.overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && scrollable.scrollHeight > scrollable.clientHeight) {
          scrollable.scrollTop += e.deltaY;
          e.preventDefault();
          return;
        }
        scrollable = scrollable.parentElement;
      }
    }
  }, {passive: false});

  // ── Применение прогресса анимации ───────────────────────
  function applyProgress() {
    var eff = animationProgress;
    var vis = eff > 0 && enabled && !permanentlyDisabled && k !== 0 && isDesktop();
    overlay.style.display = vis ? '' : 'none';
    clickLayer.style.display = vis ? '' : 'none';
    grainLayer.style.display = (vis && grain > 0) ? '' : 'none';
    feDisp.setAttribute('scale', (fullScale * eff).toFixed(3));
  }

  // ── Запуск FPS-трекера один раз после анимации ──────────
  function startFpsOnce() {
    if (fpsStarted || permanentlyDisabled || !enabled || !fpsGuardOn || !isDesktop()) return;
    fpsStarted = true;
    fpsSamples = [];
    fpsStartTime = 0;
    lastFrameTime = 0;
    requestAnimationFrame(checkFPS);
  }

  // ── Карта смещения ──────────────────────────────────────
  // Центр слегка «раздувается», на границе экрана смещение = 0,
  // поэтому фильтр никогда не берёт пиксели из-за края вьюпорта.
  function build() {
    var W = document.documentElement.clientWidth;
    var H = window.innerHeight;

    var off = !enabled || permanentlyDisabled || k === 0 || !isDesktop();
    overlay.style.display = off ? 'none' : '';
    clickLayer.style.display = off ? 'none' : '';
    grainLayer.style.display = (off || grain === 0) ? 'none' : '';
    if (off) {
      stopGrainAnimation();
      return;
    }
    if (grain > 0) startGrainAnimation();
    else stopGrainAnimation();

    var mw = MAP_W;
    var mh = Math.max(2, Math.round(MAP_W * H / W));
    var halfW = W / 2, halfH = H / 2;

    // Строим карту на полной силе
    var currentK = k;

    // проход 1: максимальное смещение в px → масштаб фильтра
    var maxPx = 0, x, y, r2, f, i, j;
    for (j = 0; j < mh; j++) {
      y = (j + 0.5) / mh * 2 - 1;
      for (i = 0; i < mw; i++) {
        x = (i + 0.5) / mw * 2 - 1;
        r2 = (x * x + y * y) / 2;
        f = -currentK * (1 - r2);
        maxPx = Math.max(maxPx, Math.abs(x * f * weightX(x) * halfW), Math.abs(y * f * weightY(y) * halfH));
      }
    }
    fullScale = Math.max(1, maxPx * 2);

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
        d[p++] = Math.round((0.5 + (x * f * weightX(x) * halfW) / fullScale) * 255);
        d[p++] = Math.round((0.5 + (y * f * weightY(y) * halfH) / fullScale) * 255);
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
    
    // Генерация маски для композитинга
    var mc = document.createElement('canvas');
    mc.width = mw; mc.height = mh;
    var mctx = mc.getContext('2d');
    var mimg = mctx.createImageData(mw, mh);
    var md = mimg.data, q = 0;
    for (j = 0; j < mh; j++) {
      y = (j + 0.5) / mh * 2 - 1;
      for (i = 0; i < mw; i++) {
        x = (i + 0.5) / mw * 2 - 1;
        md[q++] = 0; md[q++] = 0; md[q++] = 0;
        md[q++] = Math.round(centerMaskAlpha(x, y) * 255);
      }
    }
    mctx.putImageData(mimg, 0, 0);
    feMask.setAttribute('x', 0);
    feMask.setAttribute('y', 0);
    feMask.setAttribute('width', W);
    feMask.setAttribute('height', H);
    feMask.setAttribute('href', mc.toDataURL('image/png'));
    
    applyBlur();
    applyProgress();
  }

  var t;
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(build, 150);
  });

  // Отслеживание видимости вкладки
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && !permanentlyDisabled) {
      fpsSamples = [];
      fpsStartTime = 0;
      lastFrameTime = 0;
      if (enabled && isDesktop() && grain > 0) startGrainAnimation();
    } else {
      stopGrainAnimation();
    }
  });

  function mount() {
    document.body.appendChild(svg);
    document.body.appendChild(overlay);
    document.body.appendChild(clickLayer);
    document.body.appendChild(grainLayer);
    build();
    
    // Страховка: если анимация не запустилась за 10 секунд, включаем принудительно
    setTimeout(function () {
      if (animationProgress === 0) window.EdelBarrel.setProgress(1);
    }, 10000);
  }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  window.EdelBarrel = {
    set: function (v) { k = +v || 0; build(); },
    blur: function (v) { blur = Math.max(0, +v || 0); applyBlur(); },
    grain: function (v) { grain = Math.max(0, +v || 0); grainLayer.style.opacity = grain; build(); },
    setProgress: function (p) {
      animationProgress = Math.max(0, Math.min(1, +p || 0));
      applyProgress();
      if (animationProgress >= 1) setTimeout(startFpsOnce, 1000);
    },
    on: function () { 
      if (!permanentlyDisabled) {
        enabled = true;
        build();
        if (fpsGuardOn && isDesktop()) {
          fpsSamples = [];
          fpsStartTime = 0;
          lastFrameTime = 0;
          requestAnimationFrame(checkFPS);
        }
      }
    },
    off: function () { enabled = false; build(); },
    info: function () {
      var o = {
        dpr: window.devicePixelRatio,
        w: innerWidth,
        h: innerHeight,
        k: k,
        blurDevicePx: blur,
        stdDeviationCss: blur / (window.devicePixelRatio || 1),
        mapW: MAP_W,
        fullScale: fullScale,
        enabled: enabled,
        progress: animationProgress,
        permanentlyDisabled: permanentlyDisabled,
        fpsGuard: fpsGuardOn
      };
      console.log(o);
      return o;
    }
  };
})();
