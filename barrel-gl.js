/*
 * barrel-gl.js — WebGL barrel/fisheye через HTML-in-Canvas API (Chrome 157+)
 * 
 * Перестраивает DOM: оборачивает контент в <canvas content="drawable">,
 * рисует через texElementSubImage2D + шейдер. Гладкие линии, нет ступенек.
 * 
 * Если API недоступен — эффект полностью отключается (страница остаётся обычной).
 * 
 * URL-параметры:
 *   ?barrel=gl   — форсировать GL-режим (если поддержка есть, иначе off)
 *   ?barrel=off  — отключить эффект
 *   ?barrel=0.15 — сила искажения (GL-режим с custom strength)
 *   БЕЗ параметра — GL по умолчанию
 * 
 * API: window.EdelBarrel { set, blur, grain, setProgress, on, off, scrollTo, info }
 */
(function () {
  'use strict';

  // ═══════════════════════════════════════════════════════════
  // ОТКЛЮЧЕНИЕ ЭФФЕКТА
  // ═══════════════════════════════════════════════════════════

  function disableBarrel(reason) {
    if (reason) console.info('[barrel-gl] отключён: ' + reason);

    // Smooth scroll для fallback режима (без blur, только анимация)
    var fallbackScrollAnim = null;

    function easeInOutCubic(t) { return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; }

    function cancelFallbackScroll() {
      if (fallbackScrollAnim) {
        cancelAnimationFrame(fallbackScrollAnim);
        fallbackScrollAnim = null;
      }
    }

    function fallbackSmoothScrollTo(target, opts) {
      opts = opts || {};
      var el = typeof target === 'string' ? document.querySelector(target) : target;
      if (!el) return;

      var startY = window.pageYOffset;
      var maxY = document.documentElement.scrollHeight - window.innerHeight;
      var endY = Math.max(0, Math.min(maxY, el.getBoundingClientRect().top + startY));

      var dist = endY - startY;
      if (Math.abs(dist) < 2) return;

      var dur = opts.duration || Math.max(900, Math.min(1800, 600 + Math.abs(dist) * 0.5));
      var t0 = performance.now();

      cancelFallbackScroll();

      function step(now) {
        var p = Math.min(1, (now - t0) / dur);
        var y = startY + dist * easeInOutCubic(p);

        window.scrollTo({ top: y, behavior: 'instant' });

        if (p < 1) fallbackScrollAnim = requestAnimationFrame(step);
        else fallbackScrollAnim = null;
      }

      fallbackScrollAnim = requestAnimationFrame(step);
    }

    // Прерывание при вмешательстве пользователя
    ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, cancelFallbackScroll, { passive: true });
    });

    window.EdelBarrel = {
      set: function () {},
      blur: function () {},
      grain: function () {},
      setProgress: function () {},
      on: function () {},
      off: function () {},
      scrollTo: fallbackSmoothScrollTo,
      info: function () { return 'mode: off' + (reason ? ' (' + reason + ')' : ''); }
    };
  }

  // ═══════════════════════════════════════════════════════════
  // ДЕТЕКТ И РАННИЙ ВЫХОД
  // ═══════════════════════════════════════════════════════════

  // Мобильные не трогаем
  if (window.innerWidth < 860) {
    disableBarrel('mobile');
    return;
  }

  var params = new URLSearchParams(location.search);
  var barrelParam = params.get('barrel');
  
  var kFromUrl = null;
  
  // Определяем режим
  if (barrelParam === 'off') {
    disableBarrel('off by url');
    return;
  } else if (barrelParam === 'svg') {
    disableBarrel('svg mode removed');
    return;
  } else if (barrelParam && barrelParam !== 'gl') {
    // Числовое значение — сила эффекта
    var num = parseFloat(barrelParam);
    if (!isNaN(num)) {
      kFromUrl = num;
    }
  }
  // barrelParam === 'gl' или null → продолжаем GL-режим

  var startOffByHardware = false;
  if (barrelParam !== 'gl' && ((navigator.hardwareConcurrency || 8) < 12 || (navigator.deviceMemory || 8) <= 4)) {
    startOffByHardware = true;
  }
  if (!startOffByHardware && barrelParam !== 'gl') {
    try {
      var probeC = document.createElement('canvas');
      var probeGl = probeC.getContext('webgl2') || probeC.getContext('webgl');
      var dbg = probeGl && probeGl.getExtension('WEBGL_debug_renderer_info');
      var ren = dbg ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      if (/Intel|Iris|UHD|HD Graphics|Vega|Radeon\(TM\) Graphics|SwiftShader|Basic Render/i.test(ren)) {
        startOffByHardware = true;
      }
    } catch (e) {}
  }

  // Только desktop
  function isDesktop() {
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
           window.innerWidth >= 900;
  }

  if (!isDesktop()) {
    disableBarrel('not desktop');
    return;
  }
  
  // Детект HTML-in-Canvas API
  var probe = document.createElement('canvas');
  probe.setAttribute('content', 'drawable');
  var supported = probe.content === 'drawable';

  if (!supported) {
    disableBarrel('HTML-in-Canvas unsupported (non-Chromium or Chrome < 157)');
    return;
  }
  
  // Проверка WebGL2 и texElementSubImage2D
  var testCanvas = document.createElement('canvas');
  var testGL = testCanvas.getContext('webgl2');
  if (!testGL || typeof testGL.texElementSubImage2D !== 'function') {
    disableBarrel('WebGL2/texElementSubImage2D unavailable');
    return;
  }

  // ═══════════════════════════════════════════════════════════
  // ПАРАМЕТРЫ И СОСТОЯНИЕ
  // ═══════════════════════════════════════════════════════════

  var DEFAULT_K = 0.085;  // Уточнено по запросу (между 0.075 и 0.10)
  var CLEAR_W = 0.0;   // Маска центра отключена — искажение по всему экрану
  var CLEAR_H = 0.0;   // Маска центра отключена — искажение по всему экрану
  var FEATHER_X = 0.0; // Маска центра отключена — искажение по всему экрану
  var FEATHER_Y = 0.0; // Маска центра отключена — искажение по всему экрану

  var k = kFromUrl !== null ? kFromUrl : DEFAULT_K;

  var enabled = !startOffByHardware;
  var initialized = false;
  // Начальный progress = 0 если на странице есть активный loader
  var loaderEl = document.getElementById('loader');
  var hasActiveLoader = loaderEl && !loaderEl.classList.contains('is-hidden');
  var animationProgress = hasActiveLoader ? 0 : 1; // 0..1, для плавного включения через setProgress
  var dirty = true;          // флаг перерисовки

  var stage, root, contentWrap, fixedLayer, spacer;
  var gl, texture, program;
  var texW = 0, texH = 0;

  var paintCount = 0;
  var paintStartTime = performance.now();
  var paintErrors = 0;
  
  var rafId = 0;
  var scrollPending = false;
  var lastScrollY = -1;
  var pulseUntil = 0;
  var originalBodyChildren = []; // для отката DOM

  var blurPx = 0; // motion blur при скролле
  var scrollAnim = null;
  var IDENTITY_MATRIX = typeof DOMMatrix !== 'undefined' ? new DOMMatrix() : null;

  // ═══════════════════════════════════════════════════════════
  // ИНЛАЙН ВНЕШНИХ ИЗОБРАЖЕНИЙ (для Canvas API)
  // ═══════════════════════════════════════════════════════════

  var imgCache = {};

  function toDataUrl(url) {
    if (imgCache[url]) return imgCache[url];

    imgCache[url] = fetch(url, { mode: 'cors' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(function (b) {
        if (/\.svg(\?|$)/i.test(url)) b = new Blob([b], { type: 'image/svg+xml' });
        return new Promise(function (res, rej) {
          var fr = new FileReader();
          fr.onload = function () { res(fr.result); };
          fr.onerror = rej;
          fr.readAsDataURL(b);
        });
      });

    return imgCache[url];
  }

  function inlineExternalImages() {
    Array.prototype.forEach.call(contentWrap.querySelectorAll('img'), function (img) {
      var src = img.getAttribute('src');
      if (!src || src.indexOf('data:') === 0 || img._edelInlinedSrc === src) return;

      var u = new URL(src, location.href);
      if (u.origin === location.origin && location.protocol !== 'file:') return;

      img._edelInlinedSrc = src;

      var animOffset = parseInt(img.getAttribute('data-anim-offset'), 10) || 0;
      var t0 = performance.now();

      toDataUrl(u.href).then(function (d) {
        var apply = function () {
          if (!img.isConnected) return;
          img.src = d;
          img._edelInlinedSrc = d;
          dirty = true;
        };
        var wait = animOffset - (performance.now() - t0);
        if (wait > 16) {
          var pre = new Image();
          pre.src = d;
          setTimeout(apply, wait);
        } else {
          apply();
        }
      })
        .catch(function (e) { console.warn('[barrel-gl] img inline failed', u.href, e); });
    });
  }

  // ═══════════════════════════════════════════════════════════
  // ПЕРЕСТРОЙКА DOM
  // ═══════════════════════════════════════════════════════════

  function rebuildDOM() {
    // Сохраняем оригинальных детей body для возможного отката
    originalBodyChildren = Array.prototype.slice.call(document.body.children);
    
    // Создаём stage canvas
    stage = document.createElement('canvas');
    stage.id = 'edelStage';
    stage.setAttribute('content', 'drawable');
    stage.style.cssText = 
      'position:fixed;inset:0;width:100%;height:100%;z-index:9500;pointer-events:auto;display:block;';

    // Корневой контейнер (drawable)
    root = document.createElement('div');
    root.id = 'edelRoot';
    root.setAttribute('drawable', '');
    root.style.cssText =
      'position:relative;width:100%;height:100%;overflow:hidden;';

    // Обёртка контента (будет трансформироваться при скролле)
    contentWrap = document.createElement('div');
    contentWrap.id = 'edelContentWrap';
    contentWrap.style.cssText =
      'position:absolute;top:0;left:0;width:100%;will-change:transform;';

    // Слой для fixed-элементов
    fixedLayer = document.createElement('div');
    fixedLayer.id = 'edelFixedLayer';
    fixedLayer.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:10000;';

    // Переносим всё из body в contentWrap (кроме скриптов)
    var bodyChildren = Array.prototype.slice.call(document.body.children);
    bodyChildren.forEach(function (node) {
      if (node.tagName === 'SCRIPT') return; // скрипты не трогаем
      contentWrap.appendChild(node);
    });

    // Собираем структуру
    root.appendChild(contentWrap);
    root.appendChild(fixedLayer);
    stage.appendChild(root);

    // Распорка для нативного скролла
    spacer = document.createElement('div');
    spacer.id = 'edelSpacer';
    spacer.style.cssText = 'pointer-events:none;';

    // Добавляем в body
    document.body.appendChild(stage);
    document.body.appendChild(spacer);

    // Переносим fixed-элементы
    moveFixedElements();

    // Помечаем все canvas как drawable
    markCanvasDrawable();

    // Синхронизация высоты распорки
    syncSpacerHeight();
  }
  
  // Откат DOM при ошибке
  function rollbackDOM() {
    try {
      // Возвращаем узлы из contentWrap в body
      if (contentWrap) {
        var nodes = Array.prototype.slice.call(contentWrap.children);
        nodes.forEach(function (node) {
          document.body.appendChild(node);
        });
      }
      
      // Возвращаем узлы из fixedLayer в body
      if (fixedLayer) {
        var fixedNodes = Array.prototype.slice.call(fixedLayer.children);
        fixedNodes.forEach(function (node) {
          node.classList.remove('edel-fixed');
          document.body.appendChild(node);
        });
      }
      
      // Удаляем созданные элементы
      if (noiseOverlayEl) noiseOverlayEl.style.zIndex = '';
      if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
      if (spacer && spacer.parentNode) spacer.parentNode.removeChild(spacer);
      
      console.warn('[barrel-gl] DOM откачен к исходному состоянию');
    } catch (err) {
      console.error('[barrel-gl] Ошибка отката DOM:', err);
    }
  }

  // Переносим position:fixed элементы в fixedLayer (кроме .noise: SVG-фильтр оставляем вне texElementSubImage2D)
  var noiseOverlayEl = null;
  function moveFixedElements() {
    // Добавляем CSS-класс для fixed-элементов
    var style = document.createElement('style');
    style.textContent = '.edel-fixed { position: absolute !important; }';
    document.head.appendChild(style);
    
    // Находим все fixed-элементы по ID/классу
    var fixedSelectors = [
      '#loader',
      '.theme-toggle',
      '.copy-toast'
    ];
    
    fixedSelectors.forEach(function (selector) {
      var el = document.querySelector(selector);
      if (el && contentWrap.contains(el)) {
        // Переносим в fixedLayer и меняем position
        el.classList.add('edel-fixed');
        
        // Для интерактивных элементов восстанавливаем pointer-events
        if (selector === '.theme-toggle') {
          el.style.pointerEvents = 'auto';
        }
        
        fixedLayer.appendChild(el);
      }
    });

    noiseOverlayEl = document.querySelector('.noise');
    if (noiseOverlayEl) {
      if (contentWrap.contains(noiseOverlayEl)) {
        document.body.appendChild(noiseOverlayEl);
      }
      noiseOverlayEl.style.zIndex = '9600';
    }
  }

  // Помечаем все canvas как drawable
  function markCanvasDrawable() {
    var canvasList = [
      'wireCanvas',
      'matrixCanvas',
      'glassGL',
      'orbitCanvas',
      'sdCardsCanvas'
    ];

    canvasList.forEach(function (id) {
      var cv = document.getElementById(id);
      if (cv && cv.tagName === 'CANVAS') {
        cv.setAttribute('content', 'drawable');
      }
    });

    // Также ищем все canvas в документе (включая fixedLayer)
    var allCanvas = root.querySelectorAll('canvas');
    for (var i = 0; i < allCanvas.length; i++) {
      allCanvas[i].setAttribute('content', 'drawable');
    }

    // MutationObserver для поздних canvas (lottie preloader, qrcode.js) и клонированных img (tablet.js)
    var observer = new MutationObserver(function (mutations) {
      var hasNewImg = false;
      mutations.forEach(function (mut) {
        mut.addedNodes.forEach(function (node) {
          if (!node || node.nodeType !== 1) return;
          if (node.tagName === 'CANVAS') {
            node.setAttribute('content', 'drawable');
          }
          if (node.tagName === 'IMG') {
            hasNewImg = true;
          }
          if (node.querySelectorAll) {
            var nested = node.querySelectorAll('canvas');
            for (var j = 0; j < nested.length; j++) {
              nested[j].setAttribute('content', 'drawable');
            }
            if (!hasNewImg && node.querySelector('img')) {
              hasNewImg = true;
            }
          }
        });
      });
      if (hasNewImg) inlineExternalImages();
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  // Синхронизация высоты распорки с contentWrap
  function syncSpacerHeight() {
    function update() {
      var h = contentWrap.scrollHeight;
      spacer.style.height = h + 'px';
    }

    var ro = new ResizeObserver(update);
    ro.observe(contentWrap);
    update();
  }

  // ═══════════════════════════════════════════════════════════
  // СКРОЛЛ И ПЛАНИРОВЩИК ПЕРЕРИСОВКИ
  // ═══════════════════════════════════════════════════════════

  function applyScrollTransform() {
    var scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (scrollY !== lastScrollY) {
      lastScrollY = scrollY;
      contentWrap.style.transform = 'translate3d(0, ' + (-scrollY) + 'px, 0)';
    }
  }

  function paintTick(now) {
    rafId = 0;
    if (document.visibilityState === 'hidden') return;

    if (scrollPending) {
      scrollPending = false;
      applyScrollTransform();
    }

    if (dirty || now < pulseUntil) {
      dirty = false;
      stage.requestPaint();
      if (now < pulseUntil) {
        rafId = requestAnimationFrame(paintTick);
      }
    }
  }

  function markDirty(fromScroll) {
    if (fromScroll) scrollPending = true;
    dirty = true;
    if (!rafId && document.visibilityState !== 'hidden') {
      rafId = requestAnimationFrame(paintTick);
    }
  }

  function pulsePaint(durationMs) {
    var target = performance.now() + (durationMs || 420);
    if (target > pulseUntil) pulseUntil = target;
    markDirty(false);
  }

  function syncScroll() {
    markDirty(true);
  }

  // ═══════════════════════════════════════════════════════════
  // WEBGL ИНИЦИАЛИЗАЦИЯ
  // ═══════════════════════════════════════════════════════════

  function initWebGL() {
    gl = stage.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl || !gl.texElementSubImage2D) {
      console.error('[barrel-gl] WebGL2 или texElementSubImage2D недоступен');
      return false;
    }

    // Шейдеры (из barrel-gl-test.html)
    var vs = '#version 300 es\n' +
      'in vec2 a; out vec2 v;\n' +
      'void main(){ v = vec2(a.x*0.5+0.5, 0.5-a.y*0.5); gl_Position = vec4(a,0.,1.); }';

    var fs = '#version 300 es\nprecision highp float;\n' +
      'in vec2 v; out vec4 o; uniform sampler2D t;\n' +
      'uniform float k, cw, ch, fx, fy, on, mb;\n' +
      'void main(){\n' +
      '  vec2 uv = v;\n' +
      '  if (on > .5) {\n' +
      '    vec2 p = v*2.-1.;\n' +
      '    float r2 = (p.x*p.x + p.y*p.y)*.5;\n' +
      '    float f = -k*(1.-r2);\n' +
      '    float wx = fx > .0001 ? smoothstep(cw, cw+fx, abs(p.x)) : 1.0;\n' +
      '    float wy = fy > .0001 ? smoothstep(ch, ch+fy, abs(p.y)) : 1.0;\n' +
      '    vec2 s = p + p*f*vec2(wx, wy);\n' +
      '    uv = s*.5+.5;\n' +
      '  }\n' +
      '  vec3 c;\n' +
      '  if (mb > .0001) {\n' +
      '    c = vec3(0.);\n' +
      '    for (int i = 0; i < 8; i++) {\n' +
      '      float f = (float(i) + .5) / 8. - .5;\n' +
      '      c += texture(t, vec2(uv.x, clamp(uv.y + f*mb, 0., 1.))).rgb;\n' +
      '    }\n' +
      '    c /= 8.;\n' +
      '  } else c = texture(t, uv).rgb;\n' +
      '  o = vec4(c, 1.);\n' +
      '}';

    function compileShader(type, src) {
      var shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('[barrel-gl] Shader error:', gl.getShaderInfoLog(shader));
        return null;
      }
      return shader;
    }

    var vsh = compileShader(gl.VERTEX_SHADER, vs);
    var fsh = compileShader(gl.FRAGMENT_SHADER, fs);
    if (!vsh || !fsh) return false;

    program = gl.createProgram();
    gl.attachShader(program, vsh);
    gl.attachShader(program, fsh);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('[barrel-gl] Program link error:', gl.getProgramInfoLog(program));
      return false;
    }

    gl.useProgram(program);

    // Вершинный буфер (полноэкранный quad)
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1,  1, -1,  -1, 1,  1, 1
    ]), gl.STATIC_DRAW);

    var aLoc = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(aLoc);
    gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);

    // Uniforms
    program.uK = gl.getUniformLocation(program, 'k');
    program.uCW = gl.getUniformLocation(program, 'cw');
    program.uCH = gl.getUniformLocation(program, 'ch');
    program.uFX = gl.getUniformLocation(program, 'fx');
    program.uFY = gl.getUniformLocation(program, 'fy');
    program.uOn = gl.getUniformLocation(program, 'on');
    program.uMB = gl.getUniformLocation(program, 'mb');
    program.uTex = gl.getUniformLocation(program, 't');

    // Текстура
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return true;
  }

  // ═══════════════════════════════════════════════════════════
  // RESIZE
  // ═══════════════════════════════════════════════════════════

  function setupResize() {
    var MAX_PX = 3100000;
    var ro = new ResizeObserver(function (entries) {
      var e = entries[0];
      var d = e.devicePixelContentBoxSize;
      var rw = d ? d[0].inlineSize : Math.round(e.contentRect.width * devicePixelRatio);
      var rh = d ? d[0].blockSize : Math.round(e.contentRect.height * devicePixelRatio);
      var total = rw * rh;
      if (total > MAX_PX) {
        var s = Math.sqrt(MAX_PX / total);
        rw = Math.max(1, Math.round(rw * s));
        rh = Math.max(1, Math.round(rh * s));
      }
      stage.width = rw;
      stage.height = rh;
      markDirty(false);
    });

    var opts = ('devicePixelContentBoxSize' in ResizeObserverEntry.prototype) 
      ? { box: 'device-pixel-content-box' } 
      : {};
    
    ro.observe(stage, opts);
  }

  // ═══════════════════════════════════════════════════════════
  // PAINT EVENT
  // ═══════════════════════════════════════════════════════════

  function setupPaint() {
    stage.addEventListener('paint', function () {
      if (!gl || !program) return;

      try {
        // Получаем размер root в физических пикселях
        var sz = stage.getElementImageDefaultSize(root);
        var w = Math.ceil(sz.width);
        var h = Math.ceil(sz.height);

        // Пересоздаём текстуру если размер изменился
        gl.bindTexture(gl.TEXTURE_2D, texture);
        if (w !== texW || h !== texH) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          texW = w;
          texH = h;
        }

        // Загружаем DOM в текстуру
        gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, root);

        // Рисуем шейдер
        gl.viewport(0, 0, stage.width, stage.height);
        gl.uniform1i(program.uTex, 0);
        gl.uniform1f(program.uK, k * animationProgress);
        gl.uniform1f(program.uCW, CLEAR_W);
        gl.uniform1f(program.uCH, CLEAR_H);
        gl.uniform1f(program.uFX, FEATHER_X);
        gl.uniform1f(program.uFY, FEATHER_Y);
        gl.uniform1f(program.uOn, enabled ? 1 : 0);
        gl.uniform1f(program.uMB, blurPx / Math.max(1, stage.clientHeight));
        
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // Геометрия для hit-test (identity)
        stage.updateElementGeometry(root, { canvasTransform: IDENTITY_MATRIX || new DOMMatrix() });

        paintCount++;
        paintErrors = 0; // успешная отрисовка
      } catch (err) {
        console.error('[barrel-gl] Paint error:', err);
        paintErrors++;
        if (paintErrors >= 3) {
          teardown('paint errors');
        }
      }
    });
  }

  // ═══════════════════════════════════════════════════════════
  // ON-DEMAND RAF (только при изменениях, без холостого цикла)
  // ═══════════════════════════════════════════════════════════

  function startRAF() {
    markDirty(true);
  }
  
  function stopRAF() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }
  
  // Обработчик visibilitychange
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      markDirty(false);
    } else {
      stopRAF();
    }
  });

  // ═══════════════════════════════════════════════════════════
  // UNDISTORT И СОБЫТИЯ
  // ═══════════════════════════════════════════════════════════

  function ramp(a, c, width) {
    var t = Math.min(1, Math.max(0, (a - c) / width));
    return t * t * (3 - 2 * t);
  }

  function undistort(clientX, clientY) {
    if (!enabled || k === 0) {
      return { x: clientX, y: clientY };
    }

    var kEff = k * animationProgress;
    var W = stage.clientWidth;
    var H = stage.clientHeight;
    var x = (clientX / W) * 2 - 1;
    var y = (clientY / H) * 2 - 1;
    var r2 = (x * x + y * y) / 2;
    var f = -kEff * (1 - r2);
    // Маска отключена — искажение равномерное по всему экрану

    return {
      x: (x + x * f + 1) / 2 * W,
      y: (y + y * f + 1) / 2 * H
    };
  }

  function realTargetAt(x, y) {
    var list = document.elementsFromPoint(x, y);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el === stage || el === root || el === spacer) continue;
      if (root.contains(el)) return el;
    }
    return null;
  }
  
  // Debug-режим
  var debugMode = new URLSearchParams(location.search).get('debug') === '1';
  var debugDot, debugHUD;
  
  if (debugMode) {
    debugDot = document.createElement('div');
    debugDot.style.cssText = 
      'position:fixed;width:8px;height:8px;border-radius:50%;' +
      'background:red;margin:-4px 0 0 -4px;pointer-events:none;z-index:2147483647;';
    document.body.appendChild(debugDot);
    
    debugHUD = document.createElement('div');
    debugHUD.style.cssText =
      'position:fixed;bottom:10px;left:10px;background:rgba(0,0,0,0.85);' +
      'color:#0f0;font:12px monospace;padding:8px;border-radius:6px;' +
      'pointer-events:none;z-index:2147483647;white-space:pre;';
    document.body.appendChild(debugHUD);
  }

  function setupEvents() {
    // Click
    stage.addEventListener('click', function (e) {
      // Пропускаем синтетические события (чтобы избежать бесконечного цикла)
      if (!e.isTrusted) return;
      
      e.preventDefault();
      e.stopPropagation();

      var p = undistort(e.clientX, e.clientY);
      var target = realTargetAt(p.x, p.y);

      if (target) {
        var synth = new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: p.x,
          clientY: p.y,
          screenX: e.screenX,
          screenY: e.screenY
        });
        target.dispatchEvent(synth);
        if (target.closest('#chatModeDay, #chatModeNight, #themeToggle, #barrelToggleBtn')) {
          markDirty(false);
        } else {
          pulsePaint(420);
        }
      }
    }, true);

    // Mousedown (фокус инпутов)
    stage.addEventListener('mousedown', function (e) {
      var p = undistort(e.clientX, e.clientY);
      var target = realTargetAt(p.x, p.y);

      if (target) {
        var focusable = target.closest('input, textarea, select, [contenteditable="true"]');
        if (focusable && !focusable.disabled && !focusable.readOnly) {
          e.preventDefault();
          focusable.focus({ preventScroll: true });

          // Перемещаем каретку в конец
          if ((focusable.tagName === 'INPUT' || focusable.tagName === 'TEXTAREA') &&
              typeof focusable.setSelectionRange === 'function') {
            var len = focusable.value.length;
            focusable.setSelectionRange(len, len);
          }
          markDirty(false);
        }
      }
    }, true);

    // Mousemove (курсор + hover + ленивый поиск вложенного скроллера, throttled через RAF)
    var lastHoverTarget = null;
    var hoverScheduled = false;
    var lastMouseX = -1, lastMouseY = -1;
    var lastCheckedX = -999, lastCheckedY = -999;
    var cachedScrollTarget = null;
    var wheelBound = false;

    function findScrollable(el) {
      var cur = el;
      while (cur && cur !== contentWrap) {
        var style = getComputedStyle(cur);
        var ov = style.overflowY;
        if ((ov === 'auto' || ov === 'scroll') && cur.scrollHeight > cur.clientHeight) {
          return cur;
        }
        cur = cur.parentElement;
      }
      return null;
    }

    function onStageWheel(e) {
      var sc = cachedScrollTarget;
      if (sc && sc.scrollHeight > sc.clientHeight) {
        var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        sc.scrollTop += dy;
        e.preventDefault();
        markDirty(false);
      }
    }

    function syncWheelBinding(target) {
      cachedScrollTarget = target ? findScrollable(target) : null;
      if (cachedScrollTarget && !wheelBound) {
        stage.addEventListener('wheel', onStageWheel, { passive: false });
        wheelBound = true;
      } else if (!cachedScrollTarget && wheelBound) {
        stage.removeEventListener('wheel', onStageWheel, { passive: false });
        wheelBound = false;
      }
    }

    function updateHoverAt(cx, cy) {
      var p = undistort(cx, cy);
      var target = realTargetAt(p.x, p.y);

      if (debugMode && debugDot && debugHUD) {
        debugDot.style.left = p.x + 'px';
        debugDot.style.top = p.y + 'px';

        if (target) {
          var tag = target.tagName.toLowerCase();
          var id = target.id ? '#' + target.id : '';
          var cls = target.className && typeof target.className === 'string'
            ? '.' + target.className.split(' ').join('.')
            : '';
          debugHUD.textContent =
            'x: ' + Math.round(p.x) + '\n' +
            'y: ' + Math.round(p.y) + '\n' +
            'target: ' + tag + id + cls;
        } else {
          debugHUD.textContent = 'x: ' + Math.round(p.x) + '\ny: ' + Math.round(p.y) + '\ntarget: null';
        }
      }

      if (target !== lastHoverTarget) {
        if (lastHoverTarget) {
          lastHoverTarget.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
          lastHoverTarget.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
        }
        if (target) {
          target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
          stage.style.cursor = getComputedStyle(target).cursor;
        } else {
          stage.style.cursor = '';
        }
        syncWheelBinding(target);
        lastHoverTarget = target;
      }
    }

    stage.addEventListener('mousemove', function (e) {
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      if (hoverScheduled) return;
      if (Math.abs(lastMouseX - lastCheckedX) + Math.abs(lastMouseY - lastCheckedY) < 4) return;
      hoverScheduled = true;

      requestAnimationFrame(function () {
        hoverScheduled = false;
        lastCheckedX = lastMouseX;
        lastCheckedY = lastMouseY;
        updateHoverAt(lastMouseX, lastMouseY);
      });
    }, { passive: true });

    // После остановки скролла страницы обновляем hover/scrollable под курсором
    var scrollHoverTimer = 0;
    function refreshHoverAfterScroll() {
      if (lastMouseX >= 0 && lastMouseY >= 0) {
        updateHoverAt(lastMouseX, lastMouseY);
      }
    }
    if ('onscrollend' in window) {
      window.addEventListener('scrollend', refreshHoverAfterScroll, { passive: true });
    } else {
      window.addEventListener('scroll', function () {
        clearTimeout(scrollHoverTimer);
        scrollHoverTimer = setTimeout(refreshHoverAfterScroll, 140);
      }, { passive: true });
    }

    setupEvents._unbindWheel = function () {
      if (wheelBound) {
        stage.removeEventListener('wheel', onStageWheel, { passive: false });
        wheelBound = false;
      }
    };
  }

  // ═══════════════════════════════════════════════════════════
  // SMOOTH SCROLL С MOTION BLUR
  // ═══════════════════════════════════════════════════════════

  function easeInOutCubic(t) { return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; }

  function cancelScrollAnim() {
    if (scrollAnim) { cancelAnimationFrame(scrollAnim); scrollAnim = null; }
    blurPx = 0; markDirty(false);
  }

  function smoothScrollTo(target, opts) {
    opts = opts || {};
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;

    var startY = window.pageYOffset;
    var maxY = document.documentElement.scrollHeight - window.innerHeight;
    var endY = Math.max(0, Math.min(maxY, el.getBoundingClientRect().top + startY));

    var dist = endY - startY;
    if (Math.abs(dist) < 2) return;

    var dur = opts.duration || Math.max(900, Math.min(1800, 600 + Math.abs(dist) * 0.5));
    var maxBlur = opts.maxBlur != null ? opts.maxBlur : 80;

    var t0 = performance.now(), prevY = startY, prevT = t0, smoothV = 0;

    cancelScrollAnim();

    function step(now) {
      var p = Math.min(1, (now - t0) / dur);
      var y = startY + dist * easeInOutCubic(p);

      window.scrollTo({ top: y, behavior: 'instant' });   // html{scroll-behavior:smooth} в CSS, поэтому instant обязателен

      var v = Math.abs(y - prevY) / Math.max(1, now - prevT);   // px/ms
      smoothV += (v - smoothV) * 0.35;
      blurPx = Math.min(maxBlur, smoothV * 25);

      prevY = y; prevT = now;

      markDirty(true);

      if (p < 1) scrollAnim = requestAnimationFrame(step);
      else { scrollAnim = null; blurPx = 0; markDirty(true); }
    }

    scrollAnim = requestAnimationFrame(step);
  }

  // пользователь вмешался — прервать анимацию
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { if (scrollAnim) cancelScrollAnim(); }, { passive: true });
  });

  // ═══════════════════════════════════════════════════════════
  // ПУБЛИЧНЫЙ API
  // ═══════════════════════════════════════════════════════════

  var animToggleRaf = 0;
  function animateBarrelProgress(targetVal, durationMs, onDone) {
    if (animToggleRaf) cancelAnimationFrame(animToggleRaf);
    var startVal = animationProgress;
    var startTs = performance.now();
    var dur = durationMs || 480;
    function step(now) {
      var t = Math.min(1, (now - startTs) / dur);
      // Cubic ease-in-out
      var ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      animationProgress = startVal + (targetVal - startVal) * ease;
      markDirty(false);
      if (t < 1) {
        animToggleRaf = requestAnimationFrame(step);
      } else {
        animToggleRaf = 0;
        animationProgress = targetVal;
        markDirty(false);
        if (onDone) onDone();
      }
    }
    animToggleRaf = requestAnimationFrame(step);
  }

  window.EdelBarrel = {
    set: function (newK) {
      k = newK;
      markDirty(false);
    },

    blur: function (val) {
      console.warn('[barrel-gl] blur() not implemented yet');
    },

    grain: function (val) {
      console.warn('[barrel-gl] grain() not implemented yet');
    },

    setProgress: function (val) {
      animationProgress = Math.max(0, Math.min(1, val));
      markDirty(false);
    },

    on: function () {
      if (!isDesktop() || window.innerWidth < 860) return;
      enabled = true;
      if (!initialized) {
        animationProgress = 0;
        init();
      }
      animateBarrelProgress(1, 480);
    },

    off: function () {
      if (!initialized || !stage) {
        enabled = false;
        return;
      }
      animateBarrelProgress(0, 480, function () {
        enabled = false;
        markDirty(false);
      });
    },

    info: function () {
      if (!initialized || !stage) {
        return 'mode: standby (hardware threshold)\nenabled: ' + enabled;
      }
      var elapsed = (performance.now() - paintStartTime) / 1000;
      var fps = elapsed > 0 ? (paintCount / elapsed).toFixed(1) : 0;

      return 'mode: gl' +
        '\ncanvas: ' + stage.width + '×' + stage.height +
        '\ntexture: ' + texW + '×' + texH +
        '\npaint/s: ' + fps +
        '\nk: ' + k.toFixed(3) +
        '\nprogress: ' + animationProgress.toFixed(2) +
        '\nenabled: ' + enabled;
    },

    scrollTo: smoothScrollTo
  };

  // ═══════════════════════════════════════════════════════════
  // TEARDOWN (аварийное выключение)
  // ═══════════════════════════════════════════════════════════

  var onScrollHandler = function () { syncScroll(); };
  var onResizeHandler = function () { syncScroll(); };

  function teardown(reason) {
    stopRAF();
    if (setupEvents._unbindWheel) setupEvents._unbindWheel();
    window.removeEventListener('scroll', onScrollHandler);
    window.removeEventListener('resize', onResizeHandler);
    rollbackDOM();
    disableBarrel(reason);
  }

  // ═══════════════════════════════════════════════════════════
  // ИНИЦИАЛИЗАЦИЯ
  // ═══════════════════════════════════════════════════════════

  function init() {
    if (initialized) return;
    initialized = true;
    try {
      rebuildDOM();
      inlineExternalImages();

      if (!initWebGL()) {
        throw new Error('WebGL initialization failed');
      }

      setupResize();
      setupPaint();
      syncScroll();
      setupEvents();
      startRAF();

      // WebGL context lost
      stage.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        teardown('webgl context lost');
      });

      // Перерисовка при подгрузке изображений и вводе в формы
      contentWrap.addEventListener('load', function () { markDirty(false); }, true);
      contentWrap.addEventListener('input', function () { markDirty(false); }, true);
      contentWrap.addEventListener('change', function () { markDirty(false); }, true);

      // Синхронизация скролла
      window.addEventListener('scroll', onScrollHandler, { passive: true });
      window.addEventListener('resize', onResizeHandler, { passive: true });

      // Перерисовка при смене темы/эффектов на body (1 синхронный кадр)
      new MutationObserver(function () {
        markDirty(false);
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

      // Слушаем события рендера только видимых секций (и не тратим кадры, пока лоадер полностью перекрывает экран)
      function isLoaderCovering() {
        return hasActiveLoader && animationProgress === 0 && paintCount >= 1;
      }
      window.addEventListener('hero:rendered', function () {
        if (isLoaderCovering()) return;
        if (window.__vis && !window.__vis.hero) return;
        markDirty(false);
      });
      window.addEventListener('tablet:rendered', function () {
        if (isLoaderCovering()) return;
        if (window.__vis && !window.__vis.cases) return;
        markDirty(false);
      });
      window.addEventListener('orbit:rendered', function () {
        if (isLoaderCovering()) return;
        if (window.__vis && !window.__vis.contact) return;
        markDirty(false);
      });
      window.addEventListener('sdcards:rendered', function () {
        if (isLoaderCovering()) return;
        if (window.__vis && !window.__vis.cases) return;
        markDirty(false);
      });

      // Страховка: если loader не доходит до setProgress, включаем barrel
      if (hasActiveLoader) {
        // Подписка на loaderDone
        document.addEventListener('loaderDone', function () {
          if (animationProgress === 0) {
            animationProgress = 1;
            markDirty(false);
            console.log('[barrel-gl] Включён через loaderDone (страховка)');
          }
        });

        // Таймаут ~10с после window.load
        window.addEventListener('load', function () {
          setTimeout(function () {
            if (animationProgress === 0) {
              animationProgress = 1;
              markDirty(false);
              console.log('[barrel-gl] Включён через таймаут 10с (страховка)');
            }
          }, 10000);
        });
      }

      console.log('[barrel-gl] Initialized. Use EdelBarrel.info() for stats.');
    } catch (err) {
      console.error('[barrel-gl] Ошибка инициализации:', err);
      rollbackDOM();
      disableBarrel('init failed: ' + err.message);
    }
  }

  // Запуск после разбора DOM (на слабом железе — только по кнопке +)
  if (!startOffByHardware) {
    init();
  } else {
    console.log('[barrel-gl] Standby (hardware threshold). Use + button or EdelBarrel.on() to enable.');
  }

})();
