/* ═══════════════════════════════════════════════════════════════
   perf-tier.js v7 — выбор режима «стекла» и прогрессивный блюр

   EdelPerf.glassMode()  → 'full' | 'blur'
   EdelPerf.info()       → диагностика
   EdelPerf.onChange(cb) → cb('blur') при рантайм-деградации
   EdelPerf.degrade(why) → принудительная деградация
   EdelPerf.report(kind, ms) → замер производительности

   EdelGlass.createShapeStack() → блюр для динамической фигуры
   EdelGlass.attachStatic(el)   → блюр для hero-чата

   ТОЛЬКО мобилки ≤860px; десктоп всегда 'full'.
   ?glass=full|blur|auto  ?glassreset  ?perfdebug=1
═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ══════════════════════════════════════════════════════════════
     КОНСТАНТЫ
  ══════════════════════════════════════════════════════════════ */
  var KEY = 'edelPerf2';
  var TTL = 3 * 24 * 3600 * 1000; // 3 суток
  
  // Рантайм-монитор
  var FRAME_WINDOW = 60;
  var MEDIAN_THRESHOLD = 20;      // мс
  var P90_THRESHOLD = 33;         // мс абсолютный, если V < 28
  var HEAVY_FRAME_MS = 25;
  var HEAVY_FRAME_RATIO = 0.25;
  var BAD_WINDOWS_OF = 3;
  var BAD_WINDOWS_MIN = 2;
  var SHADER_RENDER_MS = 10;
  var REFRESH_CAP_MS = 28;        // Low Power Mode / 30Hz
  
  // Визуал blur-режима: ПРОГРЕССИВНЫЙ блюр по расстоянию d до края фигуры.
  // Каждый слой = backdrop-filter + мягкая маска с alpha = (1 - smoothstep(0, zone, d))^pow.
  // Закон тот же, что у шейдера на ПК (bk² на зоне BZONE): сильнее всего у кромки,
  // плавно спадает к центру, без ступенек. Слоёв по-прежнему два (память/заливка как раньше).
  // floor — доля блюра, остающаяся в центре (0 = чисто; 0.1 ≈ едва заметное смягчение)
  
  // ВАРИАНТ ПО УМОЛЧАНИЮ (hero): прежние параметры, бит-в-бит совместимость
  var BLUR_LAYERS_DEFAULT = [
    { blur: 9,   zone: 26, pow: 1.6, floor: 0 },
    { blur: 3.5, zone: 46, pow: 1.6, floor: 0 }
  ];
  
  // ВАРИАНТ 'panel' (cases/contact): оптимизация для тёмной темы
  var BLUR_LAYERS_PANEL_DARK = [
    { blur: 7,   zone: 20, pow: 2.0, floor: 0, saturate: 1.3, contrast: 1.08 },
    { blur: 2.5, zone: 36, pow: 2.0, floor: 0, saturate: 1.25, contrast: 1.05 }
  ];
  
  var BLUR_LAYERS_PANEL_LIGHT = [
    { blur: 8,   zone: 24, pow: 1.8, floor: 0 },
    { blur: 3,   zone: 42, pow: 1.8, floor: 0 }
  ];
  
  var PILL_THRESHOLD = 64;        // min(w,h) < 64 → no blur
  var MERGE_NOTCH = 12;           // радиус вогнутых скруглений
  var MASK_MAX_PX = 45000;        // потолок разрешения карты расстояний (пикселей маски)
  var MASK_DEBOUNCE = 120;        // мс: пересчёт масок при анимации размеров

  // GPU правила: [regex, score, tag]
  var GPU_RULES = [
    [/Adreno \(TM\) ?6[01]\d/i, 3, 'adreno-6x0'],
    [/Adreno \(TM\) ?62\d/i, 2, 'adreno-620'],
    [/Adreno \(TM\) ?[2-5]\d\d/i, 3, 'adreno-old'],
    [/Mali-G(3\d|5\d|6[0-8])/i, 3, 'mali-budget'],
    [/Mali-(4\d\d|T\d+)/i, 3, 'mali-old'],
    [/SwiftShader|llvmpipe|Software|Basic/i, 3, 'software']
  ];

  var params = new URLSearchParams(location.search);
  var force = params.get('glass');
  var isMobile = window.innerWidth <= 860;
  var debugMode = params.has('perfdebug');
  if (params.has('glassreset')) { try { localStorage.removeItem(KEY); } catch (e) {} }

  var mode = 'full';
  var why = 'default';
  var listeners = [];
  var reports = {};
  var platform = detectPlatform();
  var debugData = { platform: platform, V: 16.67, staticScore: 0, staticTags: '', gpu: '', frames: 0 };

  /* ══════════════════════════════════════════════════════════════
     ПЛАТФОРМА
  ══════════════════════════════════════════════════════════════ */
  function detectPlatform() {
    var ua = navigator.userAgent || '';
    var vd = navigator.vendor || '';
    var plt = navigator.platform || '';
    
    // iOS: iPhone/iPad/iPod ИЛИ Mac + touch
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    if (/Macintosh|MacIntel/i.test(plt) && navigator.maxTouchPoints > 1) return 'ios';
    
    // Android
    if (/Android/i.test(ua)) return 'android';
    
    return 'other';
  }

  /* ══════════════════════════════════════════════════════════════
     КЭШ
  ══════════════════════════════════════════════════════════════ */
  function readCache() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY));
      if (o && o.mode && o.runtime && Date.now() - o.t < TTL) return o;
    } catch (e) {}
    return null;
  }
  
  function writeCache(m, w) {
    try { localStorage.setItem(KEY, JSON.stringify({ mode: m, why: w, runtime: true, t: Date.now() })); } catch (e) {}
  }

  /* ══════════════════════════════════════════════════════════════
     GPU
  ══════════════════════════════════════════════════════════════ */
  function gpuRenderer() {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return 'nogl';
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return String(r || '');
    } catch (e) { return ''; }
  }

  /* ══════════════════════════════════════════════════════════════
     СТАТИЧЕСКАЯ ОЦЕНКА
  ══════════════════════════════════════════════════════════════ */
  function staticScore() {
    var s = 0, tags = [];
    var nav = navigator, conn = nav.connection || {};

    // iOS: только критичные признаки
    if (platform === 'ios') {
      if (conn.saveData) { s += 3; tags.push('saveData'); }
      var g = gpuRenderer();
      debugData.gpu = g || 'unknown';
      if (g === 'nogl') { s += 9; tags.push('no-webgl'); }
      // Всё остальное (cores, dpr, memory) не используем на iOS
      
    } else if (platform === 'android') {
      // Android: memory + cores + GPU
      if (nav.deviceMemory) {
        if (nav.deviceMemory <= 2) { s += 3; tags.push('mem2'); }
        else if (nav.deviceMemory <= 4) { s += 2; tags.push('mem4'); }
      }
      
      var hc = nav.hardwareConcurrency || 0;
      if (hc && hc <= 4) {
        // Только в сочетании с памятью
        if (nav.deviceMemory && nav.deviceMemory <= 4) {
          s += (hc <= 2) ? 2 : 1;
          tags.push('cores' + hc);
        }
      }
      
      if (conn.saveData) { s += 3; tags.push('saveData'); }
      
      var g = gpuRenderer();
      debugData.gpu = g || 'unknown';
      
      if (g === 'nogl') {
        s += 9;
        tags.push('no-webgl');
      } else if (g) {
        for (var i = 0; i < GPU_RULES.length; i++) {
          var rule = GPU_RULES[i];
          if (rule[0].test(g)) {
            s += rule[1];
            tags.push(rule[2]);
            break;
          }
        }
      }
      
      // Бюджет заливки: площадь панелей × dpr²
      // Примерно: 2 панели ~400×200 + hero ~300×250 ≈ 0.24M
      // × dpr=3² = 2.16M → превышает порог
      var dpr = window.devicePixelRatio || 1;
      var fillBudget = 240000 * Math.min(dpr, 2) * Math.min(dpr, 2);
      if (fillBudget > 1200000) {
        // Только если GPU слабый
        var hasWeakGPU = tags.indexOf('adreno-6x0') >= 0 || tags.indexOf('mali-budget') >= 0 || tags.indexOf('adreno-old') >= 0 || tags.indexOf('mali-old') >= 0;
        if (hasWeakGPU) {
          s += 1;
          tags.push('fill-budget');
        }
      }
      
    } else {
      // other: консервативно
      if (conn.saveData) { s += 3; tags.push('saveData'); }
      var g = gpuRenderer();
      debugData.gpu = g || 'unknown';
      if (g === 'nogl') { s += 9; tags.push('no-webgl'); }
    }
    
    // reduced-motion: лёгкий вес
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s += 1; tags.push('reduced-motion');
    }

    // limit: iOS и другие = 3, Android = 4 (сильнее разброс)
    var limit = 3;
    return { score: s, limit: limit, tags: tags.join(',') };
  }

  /* ══════════════════════════════════════════════════════════════
     ВЫБОР РЕЖИМА ПРИ СТАРТЕ
  ══════════════════════════════════════════════════════════════ */
  (function decide() {
    if (force === 'full') { mode = 'full'; why = 'url'; return; }
    if (force === 'blur') { mode = 'blur'; why = 'url (debug)'; return; }
    if (!isMobile) { mode = 'full'; why = 'desktop: always full'; return; }
    
    // Только рантайм-деградация кэшируется
    var cached = readCache();
    if (cached && cached.mode === 'blur') {
      mode = 'blur';
      why = 'cached: ' + cached.why;
      return;
    }
    
    var st = staticScore();
    debugData.staticScore = st.score;
    debugData.staticTags = st.tags;
    
    if (st.score >= st.limit) {
      mode = 'blur';
      why = 'static score ' + st.score + ' [' + st.tags + ']';
      // Статический вердикт не кэшируется
      return;
    }
    
    why = 'static score ' + st.score + (st.tags ? ' [' + st.tags + ']' : '');
  })();

  /* ══════════════════════════════════════════════════════════════
     ДЕГРАДАЦИЯ
  ══════════════════════════════════════════════════════════════ */
  function degrade(reason) {
    if (!isMobile || mode === 'blur' || force === 'full') return;
    mode = 'blur';
    why = 'runtime: ' + reason;
    writeCache('blur', reason);
    document.documentElement.classList.add('glass-blur');
    console.info('[perf] glass → blur (' + reason + ')');
    
    listeners.slice().forEach(function (cb) {
      try { cb(mode); } catch (e) { console.error(e); }
    });
    
    window.dispatchEvent(new CustomEvent('edel:perf', { detail: { mode: mode } }));
    stopMonitoring();
  }

  /* ══════════════════════════════════════════════════════════════
     РАНТАЙМ-МОНИТОР
  ══════════════════════════════════════════════════════════════ */
  var monitorOn = false;
  var monitorStopped = false;
  var frameLog = [];
  var windowResults = [];
  var warmupUntil = 0;
  var ignoreUntil = 0;
  
  function startMonitor() {
    if (monitorOn || monitorStopped || !isMobile || mode === 'blur' || force === 'full') return;
    monitorOn = true;
    warmupUntil = performance.now() + 1500; // игнорируем первые 1.5с
    
    var prev = performance.now();
    function tick() {
      if (!monitorOn) return;
      var now = performance.now();
      var dt = now - prev;
      prev = now;
      
      // вкладка была в фоне / браузер заморозил кадры — это не нагрузка страницы
      if (document.hidden || dt > 250) {
        frameLog = [];
        ignoreUntil = now + 800;
        requestAnimationFrame(tick);
        return;
      }
      
      if (now < warmupUntil || now < ignoreUntil) {
        requestAnimationFrame(tick);
        return;
      }
      
      frameLog.push(dt);
      debugData.frames++;
      
      if (frameLog.length >= FRAME_WINDOW) {
        analyzeWindow();
        frameLog = [];
      }
      
      requestAnimationFrame(tick);
    }
    
    requestAnimationFrame(tick);
  }
  
  function analyzeWindow() {
    var sorted = frameLog.slice().sort(function (a, b) { return a - b; });
    var n = sorted.length;
    var median = sorted[Math.floor(n * 0.5)];
    var p90 = sorted[Math.floor(n * 0.9)];
    
    // Оцениваем период обновления V
    var fast = sorted.slice(0, Math.floor(n * 0.4));
    var V = fast.reduce(function (s, x) { return s + x; }, 0) / fast.length;
    debugData.V = V.toFixed(1);
    
    // «Ограничение частоты» (Low Power Mode, 30 Гц) даёт ровный период ~33 мс.
    // Любой другой медленный период (45–60+ мс = 15–22 fps) — это не лимит частоты, а перегруз.
    var capped = (V >= REFRESH_CAP_MS && V <= 37);
    var heavyThresh = capped ? (1.6 * V) : HEAVY_FRAME_MS;
    var heavyCount = frameLog.filter(function (dt) { return dt > heavyThresh; }).length;
    var heavyRatio = heavyCount / n;
    
    var p90Thresh = capped ? Math.max(P90_THRESHOLD, 1.8 * V) : P90_THRESHOLD;
    
    var isBad = (p90 > p90Thresh) || (heavyRatio > HEAVY_FRAME_RATIO);
    
    debugData.median = median.toFixed(1);
    debugData.p90 = p90.toFixed(1);
    
    windowResults.push(isBad);
    if (windowResults.length > BAD_WINDOWS_OF) windowResults.shift();
    
    var badCount = windowResults.filter(Boolean).length;
    debugData.badWindows = badCount + '/' + windowResults.length;
    
    if (badCount >= BAD_WINDOWS_MIN) {
      var info = capped ? ' refresh-capped=' + V.toFixed(0) : '';
      degrade('p90=' + p90.toFixed(0) + 'ms' + info);
    }
  }
  
  function stopMonitoring() {
    monitorOn = false;
    monitorStopped = true;
  }
  
  // Прогрев после смены темы/таба
  // perf-tier.js грузится синхронно в <head>: document.body ещё нет, поэтому ждём body
  function whenBody(fn) {
    if (document.body) fn();
    else document.addEventListener('DOMContentLoaded', fn, { once: true });
  }
  if (typeof MutationObserver !== 'undefined') {
    whenBody(function () {
      new MutationObserver(function () {
        if (monitorOn) ignoreUntil = performance.now() + 800;
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    });
  }

  /* ══════════════════════════════════════════════════════════════
     АВТОЗАПУСК МОНИТОРА + ПОТЕРЯ WEBGL-КОНТЕКСТА + ДЕТЕКТОР ПАДЕНИЙ
  ══════════════════════════════════════════════════════════════ */
  // монитор стартует сам: после load и паузы, когда отработала тяжёлая инициализация
  window.addEventListener('load', function () {
    setTimeout(startMonitor, 2500);
  });

  // потеря контекста у ЛЮБОГО canvas страницы (hero, orbit, sdcards, glass) = нехватка памяти GPU
  // событие не всплывает, поэтому слушаем в фазе capture
  document.addEventListener('webglcontextlost', function (e) {
    // слои glass.js сами различают намеренную потерю (destroy / лимит контекстов)
    if (e.target && e.target.classList && e.target.classList.contains('glass-layer')) return;
    degrade('webgl context lost');
  }, true);

  // падение/убийство вкладки на переднем плане (OOM): флаг 'running' не сняли при уходе в фон
  (function crashFlag() {
    // sessionStorage: флаг живёт в пределах вкладки, поэтому вторая открытая вкладка
    // не принимается за «падение» (а после краша и перезагрузки вкладки флаг сохраняется)
    var FK = 'edelPerfAlive';
    function set(v) { try { sessionStorage.setItem(FK, v); } catch (e) {} }
    var prev = null;
    try { prev = sessionStorage.getItem(FK); } catch (e) {}
    if (isMobile && prev === 'running' && !force) {
      mode = 'blur';
      why = 'previous session crashed';
      writeCache('blur', why);
    }
    set('running');
    document.addEventListener('visibilitychange', function () {
      set(document.hidden ? 'ok' : 'running');
    });
    window.addEventListener('pagehide', function () { set('ok'); });
  })();

  /* ══════════════════════════════════════════════════════════════
     ЗАМЕР ПРОИЗВОДИТЕЛЬНОСТИ
  ══════════════════════════════════════════════════════════════ */
  function report(kind, ms) {
    if (!reports[kind]) reports[kind] = { sum: 0, count: 0 };
    reports[kind].sum += ms;
    reports[kind].count++;
    
    if (kind === 'glass-render' && reports[kind].count >= 20) {
      var avg = reports[kind].sum / reports[kind].count;
      debugData.renderAvg = avg.toFixed(2);
      if (avg > SHADER_RENDER_MS && mode === 'full') {
        degrade('glass-render avg=' + avg.toFixed(1) + 'ms');
      }
    }
  }

  /* ══════════════════════════════════════════════════════════════
     API
  ══════════════════════════════════════════════════════════════ */
  window.EdelPerf = {
    glassMode: function () { return mode; },
    info: function () {
      var r = 'platform=' + debugData.platform + ' mode=' + mode + ' (' + why + ')';
      r += ' V=' + debugData.V + 'ms';
      if (debugData.staticScore) r += ' static=' + debugData.staticScore + '[' + debugData.staticTags + ']';
      if (debugData.gpu) r += ' gpu=' + debugData.gpu;
      r += ' frames=' + debugData.frames;
      if (debugData.badWindows) r += ' bad=' + debugData.badWindows;
      if (debugData.median) r += ' med=' + debugData.median + 'ms p90=' + debugData.p90 + 'ms';
      if (debugData.renderAvg) r += ' render=' + debugData.renderAvg + 'ms';
      return r;
    },
    onChange: function (cb) { listeners.push(cb); },
    degrade: degrade,
    report: report,
    startMonitor: startMonitor
  };

  if (mode === 'blur') document.documentElement.classList.add('glass-blur');

  /* ══════════════════════════════════════════════════════════════
     ДИАГНОСТИКА ?perfdebug=1
  ══════════════════════════════════════════════════════════════ */
  if (debugMode) {
    whenBody(function () {
      var dbg = document.createElement('div');
      dbg.style.cssText = 'position:fixed;top:10px;right:10px;background:rgba(0,0,0,0.9);color:#0f0;padding:8px;font:10px monospace;z-index:999999;max-width:300px;line-height:1.3;';
      document.body.appendChild(dbg);
      setInterval(function () {
        dbg.textContent = window.EdelPerf.info();
      }, 500);
    });
  }

  /* ══════════════════════════════════════════════════════════════
     ПРОГРЕССИВНЫЙ БЛЮР: backdrop-filter + мягкие маски по расстоянию до края
  ══════════════════════════════════════════════════════════════ */
  
  var CSS = [
    ':root{--pblur-tint-dark:rgba(77,175,106,0.12);--pblur-tint-light:rgba(200,210,220,0.12);}',
    '.pblur{position:absolute;display:block;pointer-events:none;}',
    '.pblur--static{inset:0;z-index:-1}',
    '.pblur__ring,.pblur__tint,.pblur__glow{position:absolute;inset:0;}',
    '.pblur__ring,.pblur__glow{-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;}',
    '.pblur--flat .pblur__ring{display:none}',
    'body:not(.theme-light) .pblur__glow{background:rgb(115,255,158);}',
    'body.theme-light .pblur__glow{background:#fff;}',
    // Подложка: hero (по умолчанию) — едва видимая, panel — заметная
    'body:not(.theme-light) .pblur__tint{background:rgba(5,15,10,0.08);}',
    'body.theme-light .pblur__tint{background:rgba(242,245,250,0.08);}',
    'body:not(.theme-light) .pblur--panel .pblur__tint{background:var(--pblur-tint-dark);}',
    'body.theme-light .pblur--panel .pblur__tint{background:var(--pblur-tint-light);}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('edel-pblur-css')) return;
    var st = document.createElement('style');
    st.id = 'edel-pblur-css';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ══════════════════════════════════════════════════════════════
     ГЕНЕРАЦИЯ КОНТУРОВ
  ══════════════════════════════════════════════════════════════ */
  
  // Скруглённый прямоугольник (радиус r, клампить по w/h)
  function rectPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    if (r < 0.5) {
      return 'M' + x + ',' + y + 'h' + w + 'v' + h + 'h-' + w + 'Z';
    }
    var d = 'M' + (x + r) + ',' + y;
    d += 'L' + (x + w - r) + ',' + y;
    d += 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r);
    d += 'L' + (x + w) + ',' + (y + h - r);
    d += 'Q' + (x + w) + ',' + (y + h) + ' ' + (x + w - r) + ',' + (y + h);
    d += 'L' + (x + r) + ',' + (y + h);
    d += 'Q' + x + ',' + (y + h) + ' ' + x + ',' + (y + h - r);
    d += 'L' + x + ',' + (y + r);
    d += 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y;
    d += 'Z';
    return d;
  }
  
  // Суперэллипс (для hero squircle)
  function squirclePath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    if (r < 1) return rectPath(x, y, w, h, r);
    
    // 16 точек на угол, |x|^4 + |y|^4 = r^4
    var pts = [];
    for (var i = 0; i <= 16; i++) {
      var t = (i / 16) * Math.PI / 2;
      var px = Math.pow(Math.cos(t), 0.5) * r;
      var py = Math.pow(Math.sin(t), 0.5) * r;
      pts.push([px, py]);
    }
    
    var d = 'M' + (x + r) + ',' + y;
    // Верх
    d += 'L' + (x + w - r) + ',' + y;
    // Правый верхний угол
    for (var i = 1; i < pts.length; i++) {
      d += 'L' + (x + w - r + pts[i][0]) + ',' + (y + r - pts[i][1]);
    }
    // Правая сторона
    d += 'L' + (x + w) + ',' + (y + h - r);
    // Правый нижний
    for (var i = 1; i < pts.length; i++) {
      d += 'L' + (x + w - r + pts[pts.length - 1 - i][0]) + ',' + (y + h - r + pts[i][1]);
    }
    // Низ
    d += 'L' + (x + r) + ',' + (y + h);
    // Левый нижний
    for (var i = 1; i < pts.length; i++) {
      d += 'L' + (x + r - pts[i][0]) + ',' + (y + h - r + pts[pts.length - 1 - i][1]);
    }
    // Левая сторона
    d += 'L' + x + ',' + (y + r);
    // Левый верхний
    for (var i = 1; i < pts.length; i++) {
      d += 'L' + (x + r - pts[pts.length - 1 - i][0]) + ',' + (y + r - pts[i][1]);
    }
    d += 'Z';
    return d;
  }
  
  // Вдавить контур внутрь на d пикселей
  function insetPath(x, y, w, h, r, d) {
    return rectPath(x + d, y + d, w - 2 * d, h - 2 * d, Math.max(r - d, 0));
  }
  
  // Слияние панели + таба
  function mergePath(panel, tab) {
    var X0 = panel.x, X1 = panel.x + panel.w;
    var Y0 = panel.y, Y1 = panel.y + panel.h;
    var R = Math.min(panel.r, panel.w / 2, panel.h / 2);
    
    var T0 = tab.x, T1 = tab.x + tab.w;
    var TT = tab.y;
    var rt = Math.min(tab.r, tab.origH / 2, tab.w / 2);
    var leftEdge = Math.abs(T0 - X0) < 1;
    var rightEdge = Math.abs(X1 - T1) < 1;

    // Вогнутые скругления слева и справа считаем НЕЗАВИСИМО: раньше общий f обнулялся,
    // если таб прижат к одному краю панели, и скругление терялось и на противоположной стороне
    var fL = leftEdge ? 0 : Math.max(Math.min(MERGE_NOTCH, T0 - X0 - R), 0);
    var fR = rightEdge ? 0 : Math.max(Math.min(MERGE_NOTCH, X1 - T1 - R), 0);
    
    var d = '';
    
    // Начало: левый нижний угол панели
    d += 'M' + X0 + ',' + (Y1 - R);
    d += 'Q' + X0 + ',' + Y1 + ' ' + (X0 + R) + ',' + Y1;
    d += 'L' + (X1 - R) + ',' + Y1;
    d += 'Q' + X1 + ',' + Y1 + ' ' + X1 + ',' + (Y1 - R);
    d += 'L' + X1 + ',' + (Y0 + R);
    
    if (rightEdge) {
      // Крайний правый таб: прямо вверх
      d += 'L' + X1 + ',' + (TT + rt);
    } else {
      // Правый верхний угол панели
      d += 'Q' + X1 + ',' + Y0 + ' ' + (X1 - R) + ',' + Y0;
      d += 'L' + (T1 + fR) + ',' + Y0;
      // Вогнутое скругление
      if (fR > 0) {
        d += 'Q' + T1 + ',' + Y0 + ' ' + T1 + ',' + (Y0 - fR);
      }
      d += 'L' + T1 + ',' + (TT + rt);
    }
    
    // Правый верхний угол таба
    d += 'Q' + T1 + ',' + TT + ' ' + (T1 - rt) + ',' + TT;
    d += 'L' + (T0 + rt) + ',' + TT;
    d += 'Q' + T0 + ',' + TT + ' ' + T0 + ',' + (TT + rt);
    
    if (leftEdge) {
      // Крайний левый таб: прямо вниз
      d += 'L' + X0 + ',' + (Y1 - R);
    } else {
      d += 'L' + T0 + ',' + (Y0 - fL);
      if (fL > 0) {
        d += 'Q' + T0 + ',' + Y0 + ' ' + (T0 - fL) + ',' + Y0;
      }
      d += 'L' + (X0 + R) + ',' + Y0;
      d += 'Q' + X0 + ',' + Y0 + ' ' + X0 + ',' + (Y0 + R);
      d += 'L' + X0 + ',' + (Y1 - R);
    }
    
    d += 'Z';
    return d;
  }

  /* ══════════════════════════════════════════════════════════════
     РЕНДЕРЕР ФИГУРЫ
  ══════════════════════════════════════════════════════════════ */
  /* ── Карта расстояний до края (chamfer 3-4) → мягкие маски ─────────────── */
  function smooth01(e0, e1, x) {
    var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }
  function blurAlpha(d, layer) { return Math.max(layer.floor || 0, Math.pow(1 - smooth01(0, layer.zone, d), layer.pow)); }
  
  // Свечение у кромки: гладкая замена прежним 4 обводкам
  // DEFAULT (hero): широкое мягкое гало (0.5 → 0.34 → 0.20 → 0.08 → 0.03)
  function glowAlphaDefault(d) { return 0.5 * (0.7 * Math.exp(-d / 8) + 0.3 * Math.exp(-d / 22)); }
  
  // PANEL (cases/contact): короткая чёткая кромка с тонким хвостом (0.4 → 0.15 → 0.05 → 0.02)
  function glowAlphaPanel(d) { return 0.4 * (0.8 * Math.exp(-d / 2.5) + 0.2 * Math.exp(-d / 18)); }

  // alpha — RGBA-данные растеризованной фигуры (cw×ch). Возвращает Float32Array с рамкой нулей (W=cw+2).
  function chamferDT(rgba, cw, ch) {
    var W = cw + 2, H = ch + 2, INF = 1e9, x, y, i, v;
    var dt = new Float32Array(W * H);
    for (y = 0; y < ch; y++) {
      for (x = 0; x < cw; x++) {
        dt[(y + 1) * W + (x + 1)] = rgba[(y * cw + x) * 4 + 3] > 127 ? INF : 0;
      }
    }
    for (y = 1; y <= ch; y++) {
      for (x = 1; x <= cw; x++) {
        i = y * W + x; v = dt[i];
        if (v === 0) continue;
        v = Math.min(v, dt[i - 1] + 3, dt[i - W] + 3, dt[i - W - 1] + 4, dt[i - W + 1] + 4);
        dt[i] = v;
      }
    }
    for (y = ch; y >= 1; y--) {
      for (x = cw; x >= 1; x--) {
        i = y * W + x; v = dt[i];
        if (v === 0) continue;
        v = Math.min(v, dt[i + 1] + 3, dt[i + W] + 3, dt[i + W + 1] + 4, dt[i + W - 1] + 4);
        dt[i] = v;
      }
    }
    return dt;
  }

  // Таблица alpha по значению chamfer (целые v): индекс v → alpha 0..255
  function makeLut(profile, cssPerPx, n) {
    var lut = new Uint8ClampedArray(n);
    for (var v = 0; v < n; v++) {
      var d = Math.max(0, v / 3 - 0.5) * cssPerPx;   // расстояние от края в CSS-px
      lut[v] = Math.round(255 * profile(d));
    }
    return lut;
  }

  // Возвращает массив data-URL: [маска слоя 1, ..., маска слоя N, маска свечения] либо null
  function buildMaskUrls(outer, w, h, variant, isLight) {
    if (typeof Path2D === 'undefined' || w < 2 || h < 2) return null;
    var S = Math.min(0.6, Math.max(0.15, Math.sqrt(MASK_MAX_PX / (w * h))));
    var cw = Math.max(4, Math.round(w * S)), ch = Math.max(4, Math.round(h * S));
    var cssPerPx = (w / cw + h / ch) / 2;

    var c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    var ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.setTransform(cw / w, 0, 0, ch / h, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fill(new Path2D(outer));
    var cov = ctx.getImageData(0, 0, cw, ch).data;
    var dt = chamferDT(cov, cw, ch);

    var maxZone = 110;
    var n = Math.ceil(3 * maxZone / cssPerPx) + 8;
    
    // Выбор профилей в зависимости от варианта и темы
    var layers, glowFn;
    if (variant === 'panel') {
      layers = isLight ? BLUR_LAYERS_PANEL_LIGHT : BLUR_LAYERS_PANEL_DARK;
      glowFn = glowAlphaPanel;
    } else {
      layers = BLUR_LAYERS_DEFAULT;
      glowFn = glowAlphaDefault;
    }
    
    var profiles = layers.map(function (layer) {
      return function (d) { return blurAlpha(d, layer); };
    });
    profiles.push(glowFn);
    var luts = profiles.map(function (p) { return makeLut(p, cssPerPx, n); });

    var W = cw + 2, urls = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var img = ctx.createImageData(cw, ch), data = img.data;
    for (var k = 0; k < luts.length; k++) {
      var lut = luts[k];
      for (var y = 0; y < ch; y++) {
        for (var x = 0; x < cw; x++) {
          var v = dt[(y + 1) * W + (x + 1)];
          var o = (y * cw + x) * 4;
          data[o] = 255; data[o + 1] = 255; data[o + 2] = 255;
          // alpha = профиль(расстояние до края) × покрытие: снаружи фигуры 0, на границе — сглаженно
          data[o + 3] = Math.round(lut[v >= n ? n - 1 : v] * cov[o + 3] / 255);
        }
      }
      ctx.putImageData(img, 0, 0);
      urls.push(c.toDataURL('image/png'));
    }
    return urls;
  }

  function setMask(el, url) {
    var v = 'url("' + url + '")';
    el.style.webkitMaskImage = v;
    el.style.maskImage = v;
  }

  function applyMasks(stack, outer, w, h, variant, isLight) {
    var urls = buildMaskUrls(outer, w, h, variant, isLight);
    stack.maskKey = outer + '|' + (variant || '') + '|' + (isLight ? 'L' : 'D');
    if (!urls) return;
    
    // Выбор слоёв для применения
    var layers = (variant === 'panel') 
      ? (isLight ? BLUR_LAYERS_PANEL_LIGHT : BLUR_LAYERS_PANEL_DARK)
      : BLUR_LAYERS_DEFAULT;
    
    for (var i = 0; i < stack.rings.length; i++) {
      var ring = stack.rings[i];
      setMask(ring, urls[i]);
      
      // Применяем backdrop-filter с saturate/contrast для panel в тёмной теме
      var layer = layers[i];
      var filters = ['blur(' + layer.blur + 'px)'];
      if (variant === 'panel' && !isLight && layer.saturate) {
        filters.push('saturate(' + layer.saturate + ')');
      }
      if (variant === 'panel' && !isLight && layer.contrast) {
        filters.push('contrast(' + layer.contrast + ')');
      }
      var filterStr = filters.join(' ');
      ring.style.backdropFilter = filterStr;
      ring.style.webkitBackdropFilter = filterStr;
    }
    
    setMask(stack.glow, urls[urls.length - 1]);
    stack.hasMasks = true;
  }

  function scheduleMasks(stack, outer, w, h, variant, isLight) {
    var newKey = outer + '|' + (variant || '') + '|' + (isLight ? 'L' : 'D');
    if (stack.maskKey === newKey) return;
    clearTimeout(stack.maskTimer);
    if (!stack.hasMasks) { applyMasks(stack, outer, w, h, variant, isLight); return; }
    stack.maskTimer = setTimeout(function () { applyMasks(stack, outer, w, h, variant, isLight); }, MASK_DEBOUNCE);
  }

  /* ══════════════════════════════════════════════════════════════
     РЕНДЕРЕР ФИГУРЫ
  ══════════════════════════════════════════════════════════════ */
  function makeStack() {
    injectCss();
    var el = document.createElement('div');
    el.className = 'pblur';

    // Создаём максимальное количество колец (для любого варианта)
    var maxRings = Math.max(BLUR_LAYERS_DEFAULT.length, BLUR_LAYERS_PANEL_DARK.length, BLUR_LAYERS_PANEL_LIGHT.length);
    var rings = [];
    for (var i = 0; i < maxRings; i++) {
      var ring = document.createElement('div');
      ring.className = 'pblur__ring';
      el.appendChild(ring);
      rings.push(ring);
    }

    var tint = document.createElement('div');
    tint.className = 'pblur__tint';
    el.appendChild(tint);

    var glow = document.createElement('div');
    glow.className = 'pblur__glow';
    el.appendChild(glow);

    return { el: el, rings: rings, tint: tint, glow: glow, maskKey: '', maskTimer: 0, hasMasks: false };
  }

  function updateStack(stack, geom) {
    var el = stack.el;
    var variant = geom.variant || null;
    var isLight = document.body.classList.contains('theme-light');

    el.style.left = geom.x + 'px';
    el.style.top = geom.y + 'px';
    el.style.width = geom.w + 'px';
    el.style.height = geom.h + 'px';
    el.style.display = 'block';

    var isPill = Math.min(geom.w, geom.h) < PILL_THRESHOLD;
    el.classList.toggle('pblur--flat', isPill);
    el.classList.toggle('pblur--panel', variant === 'panel');
    
    // Для panel-варианта добавляем border-radius на кольца для чёткого внешнего края
    if (variant === 'panel' && !isPill) {
      var borderRadius = geom.squircle ? geom.r + 'px' : geom.r + 'px';
      var cornerShape = geom.squircle ? 'squircle' : '';
      for (var i = 0; i < stack.rings.length; i++) {
        stack.rings[i].style.borderRadius = borderRadius;
        if (cornerShape) stack.rings[i].style.cornerShape = cornerShape;
      }
    } else {
      for (var i = 0; i < stack.rings.length; i++) {
        stack.rings[i].style.borderRadius = '';
        stack.rings[i].style.cornerShape = '';
      }
    }

    var outer;
    if (geom.merge) {
      outer = mergePath(geom.panel, geom.tab);
    } else if (geom.squircle) {
      outer = squirclePath(0, 0, geom.w, geom.h, geom.r);
    } else {
      outer = rectPath(0, 0, geom.w, geom.h, geom.r);
    }

    // Внешний край (clip-path на потомках, а не на .pblur)
    var clip = "path('" + outer + "')";
    var layers = [stack.tint, stack.glow];
    for (var i = 0; i < layers.length; i++) {
      layers[i].style.clipPath = clip;
      layers[i].style.webkitClipPath = clip;
    }

    scheduleMasks(stack, outer, geom.w, geom.h, variant, isLight);
  }


  /* ══════════════════════════════════════════════════════════════
     API для glass.js
  ══════════════════════════════════════════════════════════════ */
  window.EdelGlass = {
    createShapeStack: function () {
      var stack = makeStack();
      var last = '';
      
      return {
        el: stack.el,
        set: function (geom) {
          var key = JSON.stringify(geom);
          if (key === last) return;
          last = key;
          updateStack(stack, geom);
        },
        hide: function () { stack.el.style.display = 'none'; last = ''; }
      };
    },
    
    attachStatic: function (container) {
      var stack = makeStack();
      stack.el.classList.add('pblur--static');
      container.insertBefore(stack.el, container.firstChild);
      
      function update() {
        var r = container.getBoundingClientRect();
        var cs = getComputedStyle(container);
        var rad = parseFloat(cs.borderTopLeftRadius) || 0;
        var squircle = cs.cornerShape === 'squircle';
        
        updateStack(stack, {
          x: 0, y: 0, w: r.width, h: r.height, r: rad, squircle: squircle
        });
      }
      
      var ro = null;
      if (window.ResizeObserver) {
        ro = new ResizeObserver(update);
        ro.observe(container);
      }
      
      update();
      
      return {
        el: stack.el,
        destroy: function () {
          if (ro) ro.disconnect();
          stack.el.remove();
        }
      };
    }
  };

})();
