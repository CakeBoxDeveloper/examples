/* ═══════════════════════════════════════════════════════════════
   perf-tier.js — выбор режима «стекла» по мощности устройства

   EdelPerf.glassMode()  → 'full' (WebGL-шейдер с дисперсией) | 'blur' (прогрессивный блюр)
   EdelPerf.info()       → строка для отладки
   EdelPerf.onChange(cb) → cb('blur') при деградации в рантайме
   EdelPerf.degrade(why) → принудительно в 'blur' (запоминается на 14 дней)
   EdelPerf.report(kind, ms) → копит среднее замера (для glass.js)

   EdelGlass.createShapeStack()  → блюр для фигуры с динамической геометрией (glass.js)
   EdelGlass.attachStatic(el)    → блюр внутри CSS-блока, размер по ResizeObserver (hero-чат)

   ТОЛЬКО МОБИЛКИ (ширина ≤ 860px, как в index.html): на десктопе стекло всегда 'full'.
   Подключать СИНХРОННО в <head> до glass.js и inline-скриптов.
   URL-параметры: ?glass=full | ?glass=blur | ?glass=auto  |  ?glassreset (сбросить кэш)
                  ?perfdebug=1 (оверлей диагностики)
═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── КОНСТАНТЫ ── */
  var KEY = 'edelPerf';
  var TTL = 14 * 24 * 3600 * 1000;
  
  // Пороги рантайм-монитора
  var FRAME_WINDOW = 60;
  var MEDIAN_THRESHOLD = 20;      // мс
  var P90_THRESHOLD = 33;         // мс
  var HEAVY_FRAME_MS = 25;        // мс
  var HEAVY_FRAME_RATIO = 0.25;   // 25%
  var BAD_WINDOWS_OF = 3;         // плохих окон из последних N
  var BAD_WINDOWS_MIN = 2;        // минимум плохих
  var LONG_TASK_MS = 80;          // мс
  var LONG_TASK_COUNT = 5;        // за 6 секунд
  var SHADER_RENDER_MS = 10;      // порог среднего времени рендера
  
  // GPU rules: [regex, score, tag]
  var GPU_RULES = [
    [/Adreno \(TM\) ?6[0-2]\d/i, 3, 'adreno-6x0'],
    [/Adreno \(TM\) ?63\d/i, 1, 'adreno-630'],
    [/Adreno \(TM\) ?64\d/i, 1, 'adreno-640'],
    [/Adreno \(TM\) ?[2-5]\d\d/i, 3, 'adreno-old'],
    [/Mali-G(3\d|5\d|6[0-8])/i, 3, 'mali-budget'],
    [/Mali-G7[0-6]/i, 1, 'mali-mid'],
    [/Mali-(4\d\d|T\d+)/i, 3, 'mali-old'],
    [/SwiftShader|llvmpipe|Software|Basic Render|PowerVR/i, 3, 'software']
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
  var debugData = { median: 0, p90: 0, badWindows: 0, renderAvg: 0 };

  /* ── КЭШИРОВАНИЕ ── */
  function readCache() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY));
      if (o && o.mode && Date.now() - o.t < TTL) return o;
    } catch (e) {}
    return null;
  }
  
  function writeCache(m, w) {
    try { localStorage.setItem(KEY, JSON.stringify({ mode: m, why: w, t: Date.now() })); } catch (e) {}
  }

  /* ── GPU РЕНДЕРЕР ── */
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

  /* ── СТАТИЧЕСКАЯ ОЦЕНКА ── */
  function staticScore() {
    var s = 0, tags = [];
    var nav = navigator, conn = nav.connection || {};

    if (nav.deviceMemory && nav.deviceMemory <= 4) {
      s += nav.deviceMemory <= 2 ? 3 : 2;
      tags.push('mem' + nav.deviceMemory);
    }
    
    var hc = nav.hardwareConcurrency || 0;
    if (hc && hc <= 4) {
      s += hc <= 2 ? 3 : 2;
      tags.push('cores' + hc);
    }
    
    if (conn.saveData) { s += 3; tags.push('saveData'); }
    
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s += 3; tags.push('reduced-motion');
    }
    
    var g = gpuRenderer();
    debugData.gpu = g || 'unknown';
    
    if (g === 'nogl') {
      s += 9;
      tags.push('no-webgl');
    } else if (!g && isMobile) {
      // Пустая строка на Android
      s += 1;
      tags.push('gpu-hidden');
    } else {
      // Проверяем правила GPU
      for (var i = 0; i < GPU_RULES.length; i++) {
        var rule = GPU_RULES[i];
        if (rule[0].test(g)) {
          s += rule[1];
          tags.push(rule[2]);
          break;
        }
      }
    }
    
    if ((window.devicePixelRatio || 1) >= 3) {
      s += 1;
      tags.push('dpr3');
    }

    return { score: s, limit: 3, tags: tags.join(',') };
  }

  /* ── ВЫБОР РЕЖИМА ПРИ СТАРТЕ ── */
  (function decide() {
    if (force === 'full') { mode = 'full'; why = 'url'; return; }
    if (force === 'blur') { mode = 'blur'; why = 'url (debug)'; return; }
    if (!isMobile) { mode = 'full'; why = 'desktop: always full'; return; }
    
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
      return;
    }
    
    why = 'static score ' + st.score + (st.tags ? ' [' + st.tags + ']' : '');
  })();

  // Асинхронная проверка модели устройства
  if (isMobile && mode === 'full' && force !== 'full' && navigator.userAgentData) {
    navigator.userAgentData.getHighEntropyValues(['model']).then(function (ua) {
      var model = ua.model || '';
      if (/SM-(A0[0-9]|A1[0-9]|A2[0-9]|A3[0-9]|M0[0-9]|M1[0-9]|M2[0-9]|M3[0-9])/i.test(model)) {
        degrade('model ' + model);
      }
    }).catch(function () {});
  }

  /* ── ДЕГРАДАЦИЯ ── */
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

  /* ── РАНТАЙМ-МОНИТОР ── */
  var monitorOn = false;
  var monitorStopped = false;
  var perfObserver = null;
  var longTaskCount = 0;
  var longTaskStart = 0;
  
  function glassActive() {
    var v = window.__vis;
    return !v || v.hero || v.cases || v.contact;
  }
  
  function stopMonitoring() {
    monitorStopped = true;
    monitorOn = false;
    if (perfObserver) {
      perfObserver.disconnect();
      perfObserver = null;
    }
  }
  
  function startMonitor() {
    if (!isMobile || monitorStopped || monitorOn || mode === 'blur' || force === 'full' || force === 'blur') return;
    monitorOn = true;
    
    var last = 0, deltas = [];
    var badWindowsHistory = [];
    
    function analyzeWindow(frames) {
      if (frames.length < 30) return null; // слишком мало данных
      
      var sorted = frames.slice().sort(function (a, b) { return a - b; });
      var median = sorted[Math.floor(sorted.length / 2)];
      var p90 = sorted[Math.floor(sorted.length * 0.9)];
      var heavy = frames.filter(function (d) { return d > HEAVY_FRAME_MS; }).length;
      var heavyRatio = heavy / frames.length;
      
      debugData.median = median.toFixed(1);
      debugData.p90 = p90.toFixed(1);
      
      var isBad = p90 > P90_THRESHOLD || median > MEDIAN_THRESHOLD || heavyRatio > HEAVY_FRAME_RATIO;
      return { bad: isBad, median: median, p90: p90, heavyRatio: heavyRatio };
    }
    
    function tick(now) {
      if (monitorStopped || mode === 'blur') return;
      
      if (last && document.visibilityState === 'visible') {
        var d = now - last;
        if (d < 250) deltas.push(d);
        
        if (deltas.length >= FRAME_WINDOW) {
          var result = analyzeWindow(deltas);
          deltas.length = 0;
          
          if (result && glassActive()) {
            badWindowsHistory.push(result.bad ? 1 : 0);
            if (badWindowsHistory.length > BAD_WINDOWS_OF) badWindowsHistory.shift();
            
            var badCount = badWindowsHistory.reduce(function (a, b) { return a + b; }, 0);
            debugData.badWindows = badCount;
            
            if (badWindowsHistory.length === BAD_WINDOWS_OF && badCount >= BAD_WINDOWS_MIN) {
              degrade('frames: median ' + result.median.toFixed(1) + 'ms, p90 ' + result.p90.toFixed(1) + 'ms');
              return;
            }
          }
        }
      }
      
      last = now;
      requestAnimationFrame(tick);
    }
    
    requestAnimationFrame(tick);
    
    // Long animation frames / longtasks
    if ('PerformanceObserver' in window) {
      try {
        var entryType = PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')
          ? 'long-animation-frame'
          : 'longtask';
        
        perfObserver = new PerformanceObserver(function (list) {
          if (monitorStopped || mode === 'blur') return;
          
          var entries = list.getEntries();
          var now = performance.now();
          
          if (!longTaskStart) longTaskStart = now;
          
          entries.forEach(function (entry) {
            if (entry.duration > LONG_TASK_MS && glassActive()) {
              longTaskCount++;
            }
          });
          
          if (now - longTaskStart > 6000) {
            if (longTaskCount >= LONG_TASK_COUNT) {
              degrade('long tasks: ' + longTaskCount + ' in 6s');
            }
            longTaskCount = 0;
            longTaskStart = now;
          }
        });
        
        perfObserver.observe({ entryTypes: [entryType] });
      } catch (e) {
        console.warn('[perf] PerformanceObserver failed:', e);
      }
    }
  }
  
  window.addEventListener('load', function () {
    setTimeout(startMonitor, 2000);
  });

  /* ── REPORT API (для glass.js) ── */
  function report(kind, ms) {
    if (!reports[kind]) reports[kind] = { sum: 0, count: 0 };
    reports[kind].sum += ms;
    reports[kind].count++;
    
    var avg = reports[kind].sum / reports[kind].count;
    debugData.renderAvg = avg.toFixed(2);
    
    if (kind === 'glass-render' && reports[kind].count >= 10 && avg > SHADER_RENDER_MS) {
      degrade('shader ' + avg.toFixed(1) + 'ms');
    }
  }

  /* ── DEBUG OVERLAY ── */
  if (debugMode && isMobile) {
    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;top:10px;right:10px;background:rgba(0,0,0,0.85);color:#0f0;' +
      'padding:6px 10px;font:10px/1.4 monospace;z-index:999999;max-width:200px;word-break:break-all;';
    document.body.appendChild(overlay);
    
    function updateOverlay() {
      var lines = [
        'glass: ' + mode + ' (' + why + ')',
        'GPU: ' + (debugData.gpu || 'unknown'),
        'mem: ' + (navigator.deviceMemory || '?') + 'GB, cores: ' + (navigator.hardwareConcurrency || '?'),
        'dpr: ' + (devicePixelRatio || 1).toFixed(1),
        'static: ' + (debugData.staticScore || 0) + ' [' + (debugData.staticTags || '') + ']',
        'frame: med=' + debugData.median + ' p90=' + debugData.p90,
        'render: ' + debugData.renderAvg + 'ms',
        'bad: ' + debugData.badWindows + '/' + BAD_WINDOWS_OF
      ];
      overlay.textContent = lines.join('\n');
    }
    
    updateOverlay();
    setInterval(updateOverlay, 1000);
  }

  /* ── API ── */
  window.EdelPerf = {
    glassMode: function () { return mode; },
    info: function () { return 'glass: ' + mode + ' (' + why + ')'; },
    onChange: function (cb) { listeners.push(cb); },
    degrade: degrade,
    startMonitor: startMonitor,
    report: report
  };

  /* ═══════════════════════════════════════════════════════════
     ПРОГРЕССИВНЫЙ БЛЮР: от контура к центру
     N слоёв backdrop-filter с маской «union четырёх краёв».
     [σ px, доля глубины]: у кромки σ складывается примерно в 9–10px,
     к центру плавно падает до 0. Глубина как у шейдера: 120·k px.
  ═══════════════════════════════════════════════════════════ */
  var LAYERS = [[0.8, 1.00], [1.8, 0.75], [4, 0.50], [8.5, 0.28]];

  var CSS = [
    '.pblur{position:absolute;display:block;overflow:hidden;pointer-events:none;isolation:isolate;border-radius:inherit;corner-shape:inherit}',
    '.pblur--static{inset:0;z-index:-1}',
    '.pblur__l{position:absolute;inset:0;border-radius:inherit;corner-shape:inherit;',
    '  --d:calc(var(--pb-depth,96px) * var(--k,1));',
    '  -webkit-backdrop-filter:blur(var(--b,4px));backdrop-filter:blur(var(--b,4px));',
    '  -webkit-mask-image:',
    '    linear-gradient(to bottom,#000 0,rgba(0,0,0,.45) calc(var(--d) * .45),transparent var(--d)),',
    '    linear-gradient(to top,#000 0,rgba(0,0,0,.45) calc(var(--d) * .45),transparent var(--d)),',
    '    linear-gradient(to right,#000 0,rgba(0,0,0,.45) calc(var(--d) * .45),transparent var(--d)),',
    '    linear-gradient(to left,#000 0,rgba(0,0,0,.45) calc(var(--d) * .45),transparent var(--d));',
    '  mask-image:',
    '    linear-gradient(to bottom,#000 0,rgba(0,0,0,.45) calc(var(--d) * .45),transparent var(--d)),',
    '    linear-gradient(to top,#000 0,rgba(0,0,0,.45) calc(var(--d) * .45),transparent var(--d)),',
    '    linear-gradient(to right,#000 0,rgba(0,0,0,.45) calc(var(--d) * .45),transparent var(--d)),',
    '    linear-gradient(to left,#000 0,rgba(0,0,0,.45) calc(var(--d) * .45),transparent var(--d));',
    '}',
    /* маленькие фигуры (пилюли): один ровный слой без маски */
    '.pblur--flat .pblur__l:not(:first-child){display:none}',
    '.pblur--flat .pblur__l:first-child{--b:6px;-webkit-mask-image:none;mask-image:none}',
    /* тонировка и кромка — те же цвета, что uniform-ы шейдера */
    '.pblur__tint{position:absolute;inset:0;border-radius:inherit;corner-shape:inherit;',
    '  background:rgba(5,15,10,.30);box-shadow:inset 0 0 0 1px rgba(115,255,158,.09)}',
    'body.theme-light .pblur__tint{background:rgba(242,245,250,.22);box-shadow:inset 0 0 0 1px rgba(255,255,255,.135)}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('edel-pblur-css')) return;
    var st = document.createElement('style');
    st.id = 'edel-pblur-css';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function makeStack() {
    injectCss();
    var el = document.createElement('div');
    el.className = 'pblur';
    LAYERS.forEach(function (L) {
      var d = document.createElement('div');
      d.className = 'pblur__l';
      d.style.setProperty('--b', L[0] + 'px');
      d.style.setProperty('--k', L[1]);
      el.appendChild(d);
    });
    var t = document.createElement('div');
    t.className = 'pblur__tint';
    el.appendChild(t);
    return el;
  }

  // та же формула глубины, что у шейдера: BZONE = 120·uK, uK = clamp(min(w,h)/360, .12, 1)
  function depthFor(w, h) {
    var m = Math.min(w, h);
    var k = Math.max(0.12, Math.min(1, m / 360));
    return Math.min(120 * k, 0.45 * m);
  }

  window.EdelGlass = {
    /* фигура с геометрией от JS (glass.js): set({x,y,w,h,r,cs}) / hide() */
    createShapeStack: function () {
      var el = makeStack();
      el.style.display = 'none';
      var last = '';
      return {
        el: el,
        set: function (g) {
          var key = g.x + '|' + g.y + '|' + g.w + '|' + g.h + '|' + g.r + '|' + g.cs;
          if (key === last) return;
          last = key;
          var st = el.style, m = Math.min(g.w, g.h);
          st.display = 'block';
          st.left = g.x + 'px';
          st.top = g.y + 'px';
          st.width = g.w + 'px';
          st.height = g.h + 'px';
          st.borderRadius = g.r;
          if (g.cs) st.cornerShape = g.cs;
          st.setProperty('--pb-depth', depthFor(g.w, g.h) + 'px');
          el.classList.toggle('pblur--flat', m < 64);
        },
        hide: function () { el.style.display = 'none'; last = ''; }
      };
    },

    /* блок, размер которого задаёт CSS (hero-чат): inset:0, радиус наследуется */
    attachStatic: function (container) {
      var el = makeStack();
      el.classList.add('pblur--static');
      container.insertBefore(el, container.firstChild);
      function size() {
        var r = container.getBoundingClientRect();
        el.style.setProperty('--pb-depth', depthFor(r.width, r.height) + 'px');
        el.classList.toggle('pblur--flat', Math.min(r.width, r.height) < 64);
      }
      var ro = null;
      if (window.ResizeObserver) { ro = new ResizeObserver(size); ro.observe(container); }
      size();
      return { el: el, destroy: function () { if (ro) ro.disconnect(); el.remove(); } };
    }
  };
})();
