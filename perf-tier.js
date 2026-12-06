/* ═══════════════════════════════════════════════════════════════
   perf-tier.js v6 — выбор режима «стекла» и кольцевой блюр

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
  
  // Визуал blur-режима
  var RING1_D = 16;               // px, внутренний отступ кольца 1
  var RING1_BLUR = 9;             // px
  var RING2_D = 40;               // px
  var RING2_BLUR = 3.5;           // px
  var PILL_THRESHOLD = 64;        // min(w,h) < 64 → no blur
  var MERGE_NOTCH = 12;           // радиус вогнутых скруглений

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
     КОЛЬЦЕВОЙ БЛЮР через clip-path: path(evenodd)
  ══════════════════════════════════════════════════════════════ */
  
  var CSS = [
    '.pblur{position:absolute;display:block;pointer-events:none;}',
    '.pblur--static{inset:0;z-index:-1}',
    '.pblur__ring{position:absolute;inset:0;}',
    '.pblur__ring--1{-webkit-backdrop-filter:blur(' + RING1_BLUR + 'px);backdrop-filter:blur(' + RING1_BLUR + 'px);}',
    '.pblur__ring--2{-webkit-backdrop-filter:blur(' + RING2_BLUR + 'px);backdrop-filter:blur(' + RING2_BLUR + 'px);}',
    '.pblur__svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;}',
    '.pblur--flat .pblur__ring{display:none}',
    '.pblur__glow-path{fill:none;vector-effect:non-scaling-stroke;}',
    '.pblur__tint-path{vector-effect:non-scaling-stroke;}',
    'body:not(.theme-light) .pblur__glow-path{stroke:rgba(115,255,158,var(--a,1));}',
    'body.theme-light .pblur__glow-path{stroke:rgba(255,255,255,var(--a,1));}',
    'body:not(.theme-light) .pblur__tint-path{fill:rgba(5,15,10,0.08);}',
    'body.theme-light .pblur__tint-path{fill:rgba(242,245,250,0.08);}'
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
    var f = MERGE_NOTCH;
    
    // Ограничить f расстоянием до угла
    var distL = T0 - X0 - R;
    var distR = X1 - T1 - R;
    if (distL < f) f = Math.max(distL, 0);
    if (distR < f) f = Math.max(Math.min(f, distR), 0);
    
    var leftEdge = Math.abs(T0 - X0) < 1;
    var rightEdge = Math.abs(X1 - T1) < 1;
    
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
      d += 'L' + (T1 + f) + ',' + Y0;
      // Вогнутое скругление
      if (f > 0) {
        d += 'Q' + T1 + ',' + Y0 + ' ' + T1 + ',' + (Y0 - f);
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
      d += 'L' + T0 + ',' + (Y0 - f);
      if (f > 0) {
        d += 'Q' + T0 + ',' + Y0 + ' ' + (T0 - f) + ',' + Y0;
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
  function makeStack() {
    injectCss();
    var el = document.createElement('div');
    el.className = 'pblur';
    
    // Два кольца backdrop-filter
    var ring1 = document.createElement('div');
    ring1.className = 'pblur__ring pblur__ring--1';
    el.appendChild(ring1);
    
    var ring2 = document.createElement('div');
    ring2.className = 'pblur__ring pblur__ring--2';
    el.appendChild(ring2);
    
    // SVG свечение
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'pblur__svg');
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    el.appendChild(svg);
    
    var defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    svg.appendChild(defs);
    
    var clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
    clipPath.setAttribute('id', 'clip-' + Math.random().toString(36).slice(2));
    defs.appendChild(clipPath);
    
    var clipPathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    clipPath.appendChild(clipPathEl);
    
    var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('clip-path', 'url(#' + clipPath.getAttribute('id') + ')');
    svg.appendChild(g);
    
    // Тонировка (очень лёгкая)
    var tintPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tintPath.setAttribute('class', 'pblur__tint-path');
    g.appendChild(tintPath);
    
    // 4 обводки свечения
    var glowBands = [
      { w: 8, a: 0.30 },
      { w: 20, a: 0.16 },
      { w: 44, a: 0.08 },
      { w: 80, a: 0.04 }
    ];
    
    glowBands.forEach(function (band) {
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', 'pblur__glow-path');
      path.setAttribute('stroke-width', band.w);
      path.style.setProperty('--a', band.a);
      g.appendChild(path);
    });
    
    // Кромка 1px
    var rimPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    rimPath.setAttribute('class', 'pblur__glow-path');
    rimPath.setAttribute('stroke-width', 1);
    rimPath.style.setProperty('--a', 0.09);
    g.appendChild(rimPath);
    
    return { el: el, ring1: ring1, ring2: ring2, svg: svg, clipPathEl: clipPathEl, tintPath: tintPath, glowPaths: g.querySelectorAll('.pblur__glow-path') };
  }

  function updateStack(stack, geom) {
    var el = stack.el, ring1 = stack.ring1, ring2 = stack.ring2;
    var svg = stack.svg, clipPathEl = stack.clipPathEl, tintPath = stack.tintPath, glowPaths = stack.glowPaths;
    
    el.style.left = geom.x + 'px';
    el.style.top = geom.y + 'px';
    el.style.width = geom.w + 'px';
    el.style.height = geom.h + 'px';
    el.style.display = 'block';
    
    var isPill = Math.min(geom.w, geom.h) < PILL_THRESHOLD;
    el.classList.toggle('pblur--flat', isPill);
    
    svg.setAttribute('viewBox', '0 0 ' + geom.w + ' ' + geom.h);
    
    var outer, inner;
    
    if (geom.merge) {
      // Слияние: один контур для панели+таба
      outer = mergePath(geom.panel, geom.tab);
      // Внутренний контур: только панель
      inner = insetPath(geom.panel.x - geom.x, geom.panel.y - geom.y, geom.panel.w, geom.panel.h, geom.panel.r, RING1_D);
    } else if (geom.squircle) {
      outer = squirclePath(0, 0, geom.w, geom.h, geom.r);
      inner = squirclePath(RING1_D, RING1_D, geom.w - 2 * RING1_D, geom.h - 2 * RING1_D, Math.max(geom.r - RING1_D, 0));
    } else {
      outer = rectPath(0, 0, geom.w, geom.h, geom.r);
      inner = insetPath(0, 0, geom.w, geom.h, geom.r, RING1_D);
    }
    
    var inner2 = geom.merge
      ? insetPath(geom.panel.x - geom.x, geom.panel.y - geom.y, geom.panel.w, geom.panel.h, geom.panel.r, RING2_D)
      : (geom.squircle
         ? squirclePath(RING2_D, RING2_D, geom.w - 2 * RING2_D, geom.h - 2 * RING2_D, Math.max(geom.r - RING2_D, 0))
         : insetPath(0, 0, geom.w, geom.h, geom.r, RING2_D));
    
    // clip-path evenodd для колец
    ring1.style.clipPath = "path(evenodd, '" + outer + " " + inner + "')";
    ring1.style.webkitClipPath = "path(evenodd, '" + outer + " " + inner + "')";
    
    ring2.style.clipPath = "path(evenodd, '" + outer + " " + inner2 + "')";
    ring2.style.webkitClipPath = "path(evenodd, '" + outer + " " + inner2 + "')";
    
    // SVG пути
    clipPathEl.setAttribute('d', outer);
    tintPath.setAttribute('d', outer);
    
    for (var i = 0; i < glowPaths.length; i++) {
      glowPaths[i].setAttribute('d', outer);
    }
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
