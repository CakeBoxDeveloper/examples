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
     ПРОГРЕССИВНЫЙ БЛЮР: внутреннее свечение от контура
     Эффект: у кромки максимальный блюр/подсветка, к центру → 0.
     SVG path для слияния активного таба с панелью.
  ═══════════════════════════════════════════════════════════ */
  
  // Константы визуала
  var BLUR_OUTER = 8;              // px, внешний слой blur
  var BLUR_INNER = 3;              // px, внутренний слой blur
  var BLUR_OUTER_DEPTH = 0.35;     // доля от depth
  var BLUR_INNER_DEPTH = 0.7;      // доля от depth
  var GLOW_DEPTH = 0.35;           // глубина свечения
  var GLOW_DARK = 'rgba(115,255,158,0.16)';    // тёмная тема
  var GLOW_LIGHT_1 = 'rgba(255,255,255,0.85)'; // светлая: белая
  var GLOW_LIGHT_2 = 'rgba(120,130,150,0.12)'; // светлая: серо-голубая кромка
  var TINT_DARK_EDGE = 'rgba(5,15,10,0.35)';   // тонировка у края (тёмная)
  var TINT_DARK_CENTER = 'rgba(5,15,10,0.08)'; // тонировка в центре (тёмная)
  var TINT_LIGHT_EDGE = 'rgba(242,245,250,0.30)';
  var TINT_LIGHT_CENTER = 'rgba(242,245,250,0.08)';
  var RIM_DARK = 'rgba(115,255,158,0.09)';     // кромка 1px (тёмная)
  var RIM_LIGHT = 'rgba(255,255,255,0.135)';   // кромка 1px (светлая)
  var PILL_THRESHOLD = 64;         // min(w,h) < 64 → no backdrop-filter
  var MERGE_NOTCH = 12;            // радиус вогнутых скруглений при слиянии

  /* ── Генератор слоёв «от кромки»: 4 стороны, у верхней — разрез под таб ──
     Каждая сторона умножается на --e-top/--e-bottom/--e-left/--e-right (0 или 1),
     верхняя разбита на два сегмента (--cut-l / --cut-r), чтобы у панели
     с табом не было полосы на шве. Без clip-path: он ломает mask-image
     у элемента с backdrop-filter (Chrome игнорирует маску). */
  function edgeSet(stopsFn) {
    var top = stopsFn('top'), bot = stopsFn('bottom'), lft = stopsFn('left'), rgt = stopsFn('right');
    return [
      { img: 'linear-gradient(to bottom,' + top + ')', size: 'var(--cut-l,100%) 100%',                      pos: '0 0' },
      { img: 'linear-gradient(to bottom,' + top + ')', size: 'calc(100% - var(--cut-r,100%)) 100%',        pos: '100% 0' },
      { img: 'linear-gradient(to top,' + bot + ')',    size: '100% 100%', pos: '0 0' },
      { img: 'linear-gradient(to right,' + lft + ')',  size: '100% 100%', pos: '0 0' },
      { img: 'linear-gradient(to left,' + rgt + ')',   size: '100% 100%', pos: '0 0' }
    ];
  }
  function layersCss(prop, layers, extraProps) {
    var img = layers.map(function (l) { return l.img; }).join(',');
    var size = layers.map(function (l) { return l.size; }).join(',');
    var pos = layers.map(function (l) { return l.pos; }).join(',');
    var rep = layers.map(function () { return 'no-repeat'; }).join(',');
    if (prop === 'mask') {
      return ['-webkit-mask-image:' + img, 'mask-image:' + img,
              '-webkit-mask-size:' + size, 'mask-size:' + size,
              '-webkit-mask-position:' + pos, 'mask-position:' + pos,
              '-webkit-mask-repeat:' + rep, 'mask-repeat:' + rep].join(';') + ';';
    }
    return ['background-image:' + img, 'background-size:' + size,
            'background-position:' + pos, 'background-repeat:' + rep].join(';') + ';';
  }
  function rgbaE(c, a, e, k) { return 'rgba(' + c + ',calc(' + a + '*var(--e-' + e + ',1)))'; }

  function blurMask(depthK) {
    return layersCss('mask', edgeSet(function (e) {
      return rgbaE('0,0,0', 1, e) + ' 0,transparent calc(var(--glow-d) * ' + depthK + ')';
    }));
  }
  function tintCss(edgeRgb, edgeA, centerRgba) {
    var layers = [{ img: 'radial-gradient(ellipse at center,' + centerRgba + ' 30%,transparent 65%)', size: '100% 100%', pos: '0 0' }]
      .concat(edgeSet(function (e) {
        return rgbaE(edgeRgb, edgeA, e) + ' 0,transparent calc(var(--glow-d) * 0.6)';
      }));
    return layersCss('bg', layers);
  }
  // свечение для «кусков» (панель/таб при слиянии): те же градиенты, но по сторонам
  function glowPieceCss(rimRgb, rimA, bands) {
    var layers = edgeSet(function (e) {
      return rgbaE(rimRgb, rimA, e) + ' 0,' + rgbaE(rimRgb, rimA, e) + ' 1px,transparent 1px';
    });
    bands.forEach(function (bd) {
      layers = layers.concat(edgeSet(function (e) {
        return rgbaE(bd.rgb, bd.a, e) + ' 0,transparent calc(var(--glow-d) * ' + bd.reach + ')';
      }));
    });
    return layersCss('bg', layers);
  }

  var CSS = [
    '.pblur{position:absolute;display:block;pointer-events:none;border-radius:inherit;corner-shape:inherit}',
    '.pblur--static{inset:0;z-index:-1}',
    /* слои обязаны сами повторять скругление, иначе углы остаются прямоугольными */
    '.pblur__blur,.pblur__tint,.pblur__glow,.pblur__glow::before{border-radius:inherit;corner-shape:inherit}',

    '.pblur__blur{position:absolute;inset:0;}',
    '.pblur__blur--outer{-webkit-backdrop-filter:blur(' + BLUR_OUTER + 'px);backdrop-filter:blur(' + BLUR_OUTER + 'px);' + blurMask(BLUR_OUTER_DEPTH) + '}',
    '.pblur__blur--inner{-webkit-backdrop-filter:blur(' + BLUR_INNER + 'px);backdrop-filter:blur(' + BLUR_INNER + 'px);' + blurMask(BLUR_INNER_DEPTH) + '}',

    '.pblur__tint{position:absolute;inset:0;' + tintCss('5,15,10', 0.35, TINT_DARK_CENTER) + '}',
    'body.theme-light .pblur__tint{' + tintCss('242,245,250', 0.30, TINT_LIGHT_CENTER) + '}',

    '.pblur__glow{position:absolute;inset:0;box-shadow:inset 0 0 0 1px ' + RIM_DARK + ';}',
    '.pblur__glow::before{content:"";position:absolute;inset:0;',
    '  box-shadow:',
    '    inset 0 0 calc(var(--glow-d) * 0.4) calc(var(--glow-d) * 0.1) ' + GLOW_DARK + ',',
    '    inset 0 0 calc(var(--glow-d) * 0.2) 0 ' + GLOW_DARK + ';',
    '}',
    'body.theme-light .pblur__glow{box-shadow:inset 0 0 0 1px ' + RIM_LIGHT + ';}',
    'body.theme-light .pblur__glow::before{',
    '  box-shadow:',
    '    inset 0 0 calc(var(--glow-d) * 0.5) calc(var(--glow-d) * 0.15) ' + GLOW_LIGHT_1 + ',',
    '    inset 0 0 calc(var(--glow-d) * 0.3) 0 ' + GLOW_LIGHT_2 + ';',
    '}',

    /* куски составной формы: свечение градиентами, чтобы можно было выключить сторону на шве */
    '.pblur--piece .pblur__glow{box-shadow:none;' + glowPieceCss('115,255,158', 0.09, [{ rgb: '115,255,158', a: 0.16, reach: 0.5 }]) + '}',
    '.pblur--piece .pblur__glow::before{display:none}',
    'body.theme-light .pblur--piece .pblur__glow{box-shadow:none;' + glowPieceCss('255,255,255', 0.135, [{ rgb: '255,255,255', a: 0.85, reach: 0.6 }, { rgb: '120,130,150', a: 0.12, reach: 0.3 }]) + '}',

    /* маленькие фигуры (пилюли): без backdrop-filter */
    '.pblur--flat .pblur__blur{display:none}'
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
    
    // Два слоя backdrop-filter
    var blurOuter = document.createElement('div');
    blurOuter.className = 'pblur__blur pblur__blur--outer';
    el.appendChild(blurOuter);
    
    var blurInner = document.createElement('div');
    blurInner.className = 'pblur__blur pblur__blur--inner';
    el.appendChild(blurInner);
    
    // Тонировка
    var tint = document.createElement('div');
    tint.className = 'pblur__tint';
    el.appendChild(tint);
    
    // Свечение + кромка
    var glow = document.createElement('div');
    glow.className = 'pblur__glow';
    el.appendChild(glow);
    
    return el;
  }

  // та же формула глубины, что у шейдера: BZONE = 120·uK, uK = clamp(min(w,h)/360, .12, 1)
  function depthFor(w, h) {
    var m = Math.min(w, h);
    var k = Math.max(0.12, Math.min(1, m / 360));
    return Math.min(120 * k, 0.45 * m);
  }
  
  function glowDepthFor(w, h) {
    return depthFor(w, h) * GLOW_DEPTH;
  }

  window.EdelGlass = {
    glowDepth: function (w, h) { return glowDepthFor(w, h); },
    /* фигура с геометрией от JS (glass.js): set({x,y,w,h,r,cs}) / hide() */
    createShapeStack: function () {
      var el = makeStack();
      el.style.display = 'none';
      var last = '';
      return {
        el: el,
        set: function (g) {
          var key = g.x + '|' + g.y + '|' + g.w + '|' + g.h + '|' + g.r + '|' + (g.cs || '') + '|' +
                    (g.piece ? 1 : 0) + '|' + (g.eb === 0 ? 0 : 1) + '|' + (g.cutL == null ? '' : g.cutL) + '|' +
                    (g.cutR == null ? '' : g.cutR) + '|' + (g.glow || '') + '|' + (g.flat ? 1 : 0);
          if (key === last) return;
          last = key;
          var st = el.style, m = Math.min(g.w, g.h);
          st.display = 'block';
          st.left = g.x + 'px';
          st.top = g.y + 'px';
          st.width = g.w + 'px';
          st.height = g.h + 'px';
          st.borderRadius = g.r;
          st.cornerShape = g.cs || '';
          st.setProperty('--glow-d', (g.glow != null ? g.glow : glowDepthFor(g.w, g.h)) + 'px');
          st.setProperty('--e-bottom', g.eb === 0 ? '0' : '1');
          if (g.cutL != null) { st.setProperty('--cut-l', g.cutL + 'px'); st.setProperty('--cut-r', g.cutR + 'px'); }
          else { st.removeProperty('--cut-l'); st.removeProperty('--cut-r'); }
          el.classList.toggle('pblur--piece', !!g.piece);
          el.classList.toggle('pblur--flat', g.flat != null ? !!g.flat : m < PILL_THRESHOLD);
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
        el.style.setProperty('--glow-d', glowDepthFor(r.width, r.height) + 'px');
        el.classList.toggle('pblur--flat', Math.min(r.width, r.height) < PILL_THRESHOLD);
      }
      var ro = null;
      if (window.ResizeObserver) { ro = new ResizeObserver(size); ro.observe(container); }
      size();
      return { el: el, destroy: function () { if (ro) ro.disconnect(); el.remove(); } };
    }
  };
})();
