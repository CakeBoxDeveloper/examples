/* tablet.js — 3D планшет для окна "Мои проекты" */
(function () {
  'use strict';

  // Мобильные устройства — не инициализировать планшет
  if (window.innerWidth <= 860) return;

  // Только десктоп с WebGL
  if (!window.WebGLRenderingContext) return;
  
  // Ждём загрузки THREE и CSS3DRenderer
  if (typeof THREE === 'undefined' || typeof THREE.CSS3DRenderer === 'undefined') {
    console.warn('[tablet.js] THREE or CSS3DRenderer not loaded');
    return;
  }

  // Находим контейнер
  var folderEl = document.getElementById('casesFolder');
  if (!folderEl) {
    console.warn('[tablet.js] casesFolder not found');
    return;
  }

  // Измеряем размеры folder (это будет размер экрана планшета)
  var folderRect = folderEl.getBoundingClientRect();
  var SCREEN_W = Math.round(folderRect.width);
  var SCREEN_H = Math.round(folderRect.height);

  console.log('[tablet.js] Screen size:', SCREEN_W, '×', SCREEN_H);

  function runAfterHero(cb) {
    var loaderEl = document.getElementById('loader');
    if (window.scrollY > 120 || window.__loaderDone || !loaderEl || loaderEl.classList.contains('is-hidden')) {
      cb();
      return;
    }
    var prevVis = folderEl.style.visibility;
    folderEl.style.visibility = 'hidden';
    var done = false;
    var io = null;
    function fire(immediate) {
      if (done) return;
      done = true;
      if (io) { io.disconnect(); io = null; }
      document.removeEventListener('loaderDone', onLoader);
      if (immediate) {
        cb();
        folderEl.style.visibility = prevVis;
      } else {
        setTimeout(function () {
          cb();
          folderEl.style.visibility = prevVis;
        }, 20);
      }
    }
    function onLoader() { fire(false); }
    document.addEventListener('loaderDone', onLoader);
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (entries) {
        if (entries[0] && entries[0].isIntersecting) fire(true);
      }, { rootMargin: '650px 0px' });
      io.observe(folderEl);
    }
    setTimeout(function () { fire(false); }, 4500);
  }

  runAfterHero(function initTablet() {

  /* ── Параметры планшета ── */
  var BEZEL_SIDE = 32, BEZEL_TOP = 36, BEZEL_BOTTOM = 40;
  SCREEN_H += 40; // слева экран уходит вниз, в бывший «подбородок»
  var BODY_R = 32, DEPTH = 28, BEVEL = 6;

  // Вырезы корпуса ВНУТРЬ экрана (ретрофутуризм):
  // слева сверху — площадка с логотипом, справа снизу — площадка с кнопкой
  var NOTCH_TL_W = Math.round(SCREEN_W * 0.34), NOTCH_TL_H = 50;
  var NOTCH_BR_W = 150, NOTCH_BR_H = 62;

  // Контур экрана с вырезами. r — внешние углы, fc — вогнутые, fv — выпуклые углы ступеньки
  function notchedPath(pen, w, h, r, fc, fv) {
    var a = NOTCH_TL_W, b = NOTCH_TL_H, c = NOTCH_BR_W, d = NOTCH_BR_H;
    var x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
    pen.m(x0 + a + fv, y1);
    pen.l(x1 - r, y1);            pen.q(x1, y1, x1, y1 - r);
    pen.l(x1, y0 + d + r);        pen.q(x1, y0 + d, x1 - r, y0 + d);
    pen.l(x1 - c + fc, y0 + d);   pen.q(x1 - c, y0 + d, x1 - c, y0 + d - fc);
    pen.l(x1 - c, y0 + fv);       pen.q(x1 - c, y0, x1 - c - fv, y0);
    pen.l(x0 + r, y0);            pen.q(x0, y0, x0, y0 + r);
    pen.l(x0, y1 - b - r);        pen.q(x0, y1 - b, x0 + r, y1 - b);
    pen.l(x0 + a - fc, y1 - b);   pen.q(x0 + a, y1 - b, x0 + a, y1 - b + fc);
    pen.l(x0 + a, y1 - fv);       pen.q(x0 + a, y1, x0 + a + fv, y1);
  }
  function notchedShape(w, h, r, fc, fv) {
    var s = new THREE.Shape();
    notchedPath({
      m: function (x, y) { s.moveTo(x, y); },
      l: function (x, y) { s.lineTo(x, y); },
      q: function (cx, cy, x, y) { s.quadraticCurveTo(cx, cy, x, y); }
    }, w, h, r, fc, fv);
    return s;
  }
  // Тот же контур строкой SVG (начало координат — левый верхний угол) для clip-path и canvas
  function notchedSvg(w, h, r, fc, fv) {
    var out = [];
    function X(x) { return (x + w / 2).toFixed(1); }
    function Y(y) { return (h / 2 - y).toFixed(1); }
    notchedPath({
      m: function (x, y) { out.push('M' + X(x) + ' ' + Y(y)); },
      l: function (x, y) { out.push('L' + X(x) + ' ' + Y(y)); },
      q: function (cx, cy, x, y) { out.push('Q' + X(cx) + ' ' + Y(cy) + ' ' + X(x) + ' ' + Y(y)); }
    }, w, h, r, fc, fv);
    return out.join(' ') + ' Z';
  }
  var BODY_W = SCREEN_W + BEZEL_SIDE * 2;
  var BODY_H = SCREEN_H + BEZEL_TOP + BEZEL_BOTTOM;
  var BODY_OFFY = (BEZEL_TOP - BEZEL_BOTTOM) / 2;

  // Цвет корпуса — будет меняться в зависимости от темы
  var PLASTIC_DARK = 0x06110a;   // тёмно-зелёный
  var PLASTIC_LIGHT = 0x9fa5a8;  // светло-серый

  var TILT = { x: 3.5, y: 3.5, z: 0.7 };
  var PERIOD = { x: 7.0, y: 9.0, z: 11.0 };
  var FLOAT_AMP = 3;
  var FOV = 20;

  // Переменные для глоу (нужны в updateTheme)
  var glowMesh, glowEdgeMesh;

  // Проверяем prefers-reduced-motion
  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) {
    TILT.x = 0.5;
    TILT.y = 0.5;
    TILT.z = 0.1;
    FLOAT_AMP = 0.5;
  }

  /* ── Создаём stage ── */
  var stage = document.createElement('div');
  stage.id = 'tabletStage';
  stage.style.cssText = 'position:relative;width:100%;height:100%;';

  // Создаём экран-контейнер
  var screenEl = document.createElement('div');
  screenEl.id = 'tabletScreen';
  screenEl.style.cssText = 
    'width:' + SCREEN_W + 'px;height:' + SCREEN_H + 'px;' +
    'overflow:hidden;' +
    'background:var(--bg-card);' +
    'padding:20px;box-sizing:border-box;' +
    'backface-visibility:hidden;pointer-events:auto;';
  var SCREEN_CLIP = "path('" + notchedSvg(SCREEN_W, SCREEN_H, 14, 12, 12) + "')";
  screenEl.style.clipPath = SCREEN_CLIP;
  screenEl.style.webkitClipPath = SCREEN_CLIP;
  screenEl.style.setProperty('--ntl-w', NOTCH_TL_W + 'px');
  screenEl.style.setProperty('--ntl-h', NOTCH_TL_H + 'px');
  screenEl.style.setProperty('--nbr-w', NOTCH_BR_W + 'px');
  screenEl.style.setProperty('--nbr-h', NOTCH_BR_H + 'px');

  // Переносим ВЕСЬ folder внутрь screenEl (включая табы и панель)
  console.log('[tablet.js] Moving entire folder into screen');
  
  // Сохраняем родителя folder
  var casesSection = folderEl.parentElement;
  
  // Клонируем содержимое folder
  var folderContent = folderEl.innerHTML;
  
  // Очищаем folder и заменяем на stage
  folderEl.innerHTML = '';
  folderEl.appendChild(stage);
  
  // Вставляем содержимое в screenEl
  screenEl.innerHTML = folderContent;
  
  console.log('[tablet.js] Folder content moved to screen');

  // ── Логика переключения табов ──
  var tabs = screenEl.querySelectorAll('.cases-folder__tab');
  var pages = screenEl.querySelectorAll('.cases-folder__page');

  function switchTab(idx) {
    if (isNaN(idx) || idx < 0 || idx >= tabs.length) return;
    tabs.forEach(function(t) { t.classList.remove('is-active'); });
    pages.forEach(function(p) { p.classList.remove('is-active'); });
    tabs[idx].classList.add('is-active');
    if (pages[idx]) {
      pages[idx].classList.add('is-active');
    }
    console.log('[tablet.js] Tab switched to:', idx);
  }
  
  tabs.forEach(function(tab) {
    tab.addEventListener('click', function() {
      var idx = parseInt(tab.getAttribute('data-idx'), 10);
      switchTab(idx);
    });
  });

  // ── Обработчик wheel для вертикального скролла списка проектов ──
  var WHEEL_CAPTURE_ALWAYS = false; // true: над планшетом колесо никогда не скроллит страницу, даже если список короткий
  screenEl.addEventListener('wheel', function (e) {
    var list = e.target.closest ? e.target.closest('.cases__list') : null;
    if (!list) {
      var all = screenEl.querySelectorAll('.cases-folder__page.is-active .cases__list');
      list = all.length ? all[0] : null;
    }
    if (!list) return;

    var max = list.scrollHeight - list.clientHeight;
    if (max <= 1 && !WHEEL_CAPTURE_ALWAYS) return; // нечего скроллить внутри: страница скроллится как обычно

    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    e.preventDefault();
    e.stopPropagation();
    if (max > 1) list.scrollTop = Math.max(0, Math.min(max, list.scrollTop + dy));
  }, { passive: false });

  // ── Обработчики для кнопок "СМОТРЕТЬ" ──
  var caseButtons = screenEl.querySelectorAll('.case-item__btn');
  caseButtons.forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      var onclick = btn.getAttribute('onclick');
      if (onclick) {
        // Извлекаем URL из onclick="window.location.href='...'"
        var match = onclick.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/);
        if (match && match[1]) {
          window.location.href = match[1];
          console.log('[tablet.js] Navigating to:', match[1]);
        }
      }
    });
  });

  // ── Убираем градиент фейдаута для ПК ──
  var fadeTop = screenEl.querySelectorAll('.cases__fade-top');
  var fadeBot = screenEl.querySelectorAll('.cases__fade-bot');
  fadeTop.forEach(function(el) { el.style.display = 'none'; });
  fadeBot.forEach(function(el) { el.style.display = 'none'; });

  /* ── Рендереры ── */
  var gl = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  gl.setClearColor(0x000000, 0);
  gl.domElement.style.cssText = 'position:absolute;inset:0;z-index:2;pointer-events:none;';
  stage.appendChild(gl.domElement);

  var css = new THREE.CSS3DRenderer();
  css.domElement.className = 'tabletCss3d';
  css.domElement.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none;';
  stage.appendChild(css.domElement);

  var scene = new THREE.Scene();
  var cssScene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(FOV, 1, 1, 5000);

  /* ── Окружение ── */
  function makeEnv() {
    var c = document.createElement('canvas'); 
    c.width = 1024; 
    c.height = 512;
    var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#ffffff'); 
    gr.addColorStop(0.5, '#9fb4c0'); 
    gr.addColorStop(1, '#161b1e');
    g.fillStyle = gr; 
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#ffffff';
    g.fillRect(120, 90, 170, 120);
    g.fillRect(560, 70, 280, 40);
    g.fillRect(380, 300, 130, 60);
    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    var pm = new THREE.PMREMGenerator(gl);
    var rt = pm.fromEquirectangular(tex);
    tex.dispose(); 
    pm.dispose();
    return rt.texture;
  }
  scene.environment = makeEnv();

  /* ── Свет ── */
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  var key = new THREE.DirectionalLight(0xffffff, 0.9); 
  key.position.set(-400, 600, 700); 
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xbfe9ff, 0.3); 
  fill.position.set(500, -300, 300); 
  scene.add(fill);

  /* ── Скруглённый прямоугольник ── */
  function rrect(w, h, r) {
    var s = new THREE.Shape(), x = -w / 2, y = -h / 2, P = Math.PI;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.absarc(x + w - r, y + r, r, -P / 2, 0, false);
    s.lineTo(x + w, y + h - r);
    s.absarc(x + w - r, y + h - r, r, 0, P / 2, false);
    s.lineTo(x + r, y + h);
    s.absarc(x + r, y + h - r, r, P / 2, P, false);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, P, P * 1.5, false);
    return s;
  }

  var tablet = new THREE.Group();
  var cssTablet = new THREE.Group();
  scene.add(tablet);
  cssScene.add(cssTablet);

  /* ── Определяем тему ── */
  function isLight() {
    return document.body.classList.contains('theme-light');
  }

  // Функция десатурации и осветления для светлой темы
  function desaturateAndLighten(color) {
    var c = new THREE.Color(color);
    var hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    // Убираем насыщенность и повышаем яркость
    var newL = Math.min(hsl.l * 1.5 + 0.3, 0.85); // +30% яркости, макс 85%
    c.setHSL(hsl.h, 0, newL);
    return c.getHex();
  }

  /* ── Материалы ── */
  var plastic = new THREE.MeshPhysicalMaterial({
    color: isLight() ? desaturateAndLighten(PLASTIC_DARK) : PLASTIC_DARK,
    roughness: 0.3,
    metalness: 0.0,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.55
  });

  var chrome = new THREE.MeshStandardMaterial({ 
    color: isLight() ? desaturateAndLighten(0xe8eef2) : 0xe8eef2,
    metalness: 1, 
    roughness: 0.15 
  });

  var darkGloss = new THREE.MeshStandardMaterial({ 
    color: isLight() ? desaturateAndLighten(0x07090b) : 0x07090b,
    roughness: 0.2, 
    metalness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });

  var frameMat = new THREE.MeshStandardMaterial({
    color: isLight() ? desaturateAndLighten(0x010201) : 0x010201,
    roughness: 0.4,
    metalness: 0,
    envMapIntensity: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });

  var lensMat = new THREE.MeshStandardMaterial({ 
    color: isLight() ? desaturateAndLighten(0x030805) : 0x030805,
    roughness: 0.1, 
    metalness: 0.9 
  });

  var ledMat = new THREE.MeshBasicMaterial({ 
    color: isLight() ? desaturateAndLighten(0x41b355) : 0x41b355
  });

  var glowColor = isLight() ? desaturateAndLighten(0x2fe068) : 0x2fe068;

  /* ── Корпус ── */
  var shell = new THREE.Group();
  shell.position.y = BODY_OFFY;
  tablet.add(shell);

  var bodyGeo = new THREE.ExtrudeGeometry(
    rrect(BODY_W - BEVEL * 2, BODY_H - BEVEL * 2, BODY_R - BEVEL),
    {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 10,
      curveSegments: 40
    }
  );
  bodyGeo.translate(0, 0, -DEPTH / 2);
  bodyGeo.computeVertexNormals();
  shell.add(new THREE.Mesh(bodyGeo, plastic));

  var FRONT = DEPTH / 2 + BEVEL;

  /* ── Рамка вокруг экрана ── */
  var frameShape = notchedShape(SCREEN_W + 14, SCREEN_H + 14, 20, 6, 18);
  frameShape.holes.push(notchedShape(SCREEN_W, SCREEN_H, 14, 12, 12));
  var frame3d = new THREE.Mesh(new THREE.ShapeGeometry(frameShape, 32), frameMat);
  frame3d.position.z = FRONT + 1.5;
  tablet.add(frame3d);

  /* ── Глоу экрана ── */
  var GLOW_COLOR = '33,157,73';
  var GLOW_PAD = 56;
  
  (function () {
    var k = 0.5;
    var cw = Math.round((SCREEN_W + GLOW_PAD * 2) * k);
    var ch = Math.round((SCREEN_H + GLOW_PAD * 2) * k);
    var c = document.createElement('canvas'); 
    c.width = cw; 
    c.height = ch;
    var g = c.getContext('2d');
    g.filter = 'blur(' + Math.round(GLOW_PAD * k * 0.55) + 'px)';
    g.fillStyle = 'rgba(' + GLOW_COLOR + ',0.5)';
    g.save();
    g.translate(GLOW_PAD * k, GLOW_PAD * k);
    g.scale(k, k);
    g.fill(new Path2D(notchedSvg(SCREEN_W, SCREEN_H, 14, 12, 12)));
    g.restore();
    
    var glowMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      opacity: isLight() ? 0 : 1 // В светлой теме отключаем
    });
    glowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN_W + GLOW_PAD * 2, SCREEN_H + GLOW_PAD * 2),
      glowMat
    );
    glowMesh.position.z = FRONT + 1.8;
    glowMesh.renderOrder = 5;
    tablet.add(glowMesh);

    var edgeShape = notchedShape(SCREEN_W + 6, SCREEN_H + 6, 17, 10, 15);
    edgeShape.holes.push(notchedShape(SCREEN_W, SCREEN_H, 14, 12, 12));
    var edgeMat = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: isLight() ? 0 : 0.28, // В светлой теме отключаем
      depthTest: false,
      depthWrite: false
    });
    glowEdgeMesh = new THREE.Mesh(new THREE.ShapeGeometry(edgeShape, 32), edgeMat);
    glowEdgeMesh.position.z = FRONT + 1.9;
    glowEdgeMesh.renderOrder = 6;
    tablet.add(glowEdgeMesh);
  })();

  /* ── Экран-дырка ── */
  var holeMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    opacity: 0,
    transparent: true,
    blending: THREE.NoBlending,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false
  });
  var hole = new THREE.Mesh(
    new THREE.ShapeGeometry(notchedShape(SCREEN_W, SCREEN_H, 14, 12, 12), 24),
    holeMat
  );
  hole.position.z = FRONT + 2;
  hole.renderOrder = 10;
  tablet.add(hole);

  /* ── Верхний вырез: логотип Edelweiss + камера + LED ── */
  var SX0 = -SCREEN_W / 2, SX1 = SCREEN_W / 2, SY0 = -SCREEN_H / 2, SY1 = SCREEN_H / 2;
  var tlCY = SY1 - NOTCH_TL_H / 2 + 8;
  var camX = SX0 + NOTCH_TL_W / 2 - 14;

  var embossMat = new THREE.MeshPhysicalMaterial({
    color: isLight() ? 0xaab0b6 : 0x0a1c10,
    roughness: 0.35,
    metalness: 0.15,
    clearcoat: 0.6,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.65
  });

  var camFrame = new THREE.Mesh(new THREE.ShapeGeometry(rrect(122, 38, 7), 16), plastic);
  camFrame.position.set(camX, tlCY, FRONT + 1.2);
  var camGlassMat = new THREE.MeshPhysicalMaterial({
    color: isLight() ? 0x6f767a : 0x051008,
    roughness: 0.03,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    envMapIntensity: 2.0
  });
  var lens = new THREE.Mesh(new THREE.ShapeGeometry(rrect(116, 32, 5), 12), camGlassMat);
  lens.position.set(camX, tlCY, FRONT + 1.5);
  var lensInner = new THREE.Mesh(new THREE.ShapeGeometry(rrect(64, 18, 3), 8), new THREE.MeshBasicMaterial({ color: 0x020603 }));
  lensInner.position.set(camX, tlCY, FRONT + 1.7);

  var glintCanvas = document.createElement('canvas');
  glintCanvas.width = 128; glintCanvas.height = 64;
  var gctx = glintCanvas.getContext('2d');
  var gGrad = gctx.createLinearGradient(0, 0, 128, 64);
  gGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  gGrad.addColorStop(0.42, 'rgba(255,255,255,0)');
  gGrad.addColorStop(0.50, 'rgba(255,255,255,0.16)');
  gGrad.addColorStop(0.58, 'rgba(255,255,255,0)');
  gGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  gctx.fillStyle = gGrad;
  gctx.fillRect(0, 0, 128, 64);
  var camGlintTex = new THREE.CanvasTexture(glintCanvas);
  camGlintTex.wrapS = THREE.RepeatWrapping;
  camGlintTex.wrapT = THREE.ClampToEdgeWrapping;
  var camGlint = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 28),
    new THREE.MeshBasicMaterial({ map: camGlintTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  camGlint.position.set(camX, tlCY, FRONT + 2.0);

  tablet.add(camFrame, lens, lensInner, camGlint);

  /* ── Нижний вырез: квадратная кнопка действия + квадратный датчик отпечатка пальца ── */
  var brCX = SX1 + (BEZEL_SIDE - NOTCH_BR_W + 12) / 2;
  var brCY = SY0 + NOTCH_BR_H / 2 - 10;

  // Квадратная кнопка действия (слегка скруглённая)
  var btnBase = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rrect(46, 46, 8), { depth: 2, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 2 }),
    darkGloss
  );
  btnBase.position.set(brCX + 26, brCY, FRONT + 0.5);
  var btnCap = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rrect(38, 38, 6), { depth: 2.5, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelSegments: 2 }),
    plastic
  );
  btnCap.position.set(brCX + 26, brCY, FRONT + 1.5);
  tablet.add(btnBase, btnCap);

  // Квадратный датчик отпечатка пальца такого же размера (46×46) с нарисованным отпечатком поверх корпуса
  var fpBase = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rrect(46, 46, 8), { depth: 1.5, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 2 }),
    darkGloss
  );
  fpBase.position.set(brCX - 30, brCY, FRONT + 0.5);
  tablet.add(fpBase);

  var fpCanvas = document.createElement('canvas');
  fpCanvas.width = 128; fpCanvas.height = 128;
  var fctx = fpCanvas.getContext('2d');
  var fpTex = new THREE.CanvasTexture(fpCanvas);
  function drawFingerprint(light) {
    fctx.clearRect(0, 0, 128, 128);
    fctx.strokeStyle = light ? 'rgba(42, 48, 58, 0.78)' : 'rgba(150, 235, 175, 0.75)';
    fctx.lineWidth = 4.2;
    fctx.lineCap = 'round';
    // Центральная капля
    fctx.beginPath();
    fctx.ellipse(64, 64, 5, 9, 0, 0.2, Math.PI * 1.85);
    fctx.stroke();
    // Концентрические овальные дуги отпечатка с характерными разрывами
    var rings = [
      { rx: 13, ry: 18, a1: -2.4, a2: 0.7, b1: 1.2, b2: 2.8 },
      { rx: 21, ry: 27, a1: -2.8, a2: 0.2, b1: 0.8, b2: 2.5 },
      { rx: 29, ry: 36, a1: -2.2, a2: 0.9, b1: 1.5, b2: 3.1 },
      { rx: 37, ry: 44, a1: -2.7, a2: -0.1, b1: 0.5, b2: 2.4 },
      { rx: 45, ry: 52, a1: -2.1, a2: 0.6, b1: 1.3, b2: 2.7 }
    ];
    rings.forEach(function (rg) {
      fctx.beginPath();
      fctx.ellipse(64, 64, rg.rx, rg.ry, 0, rg.a1, rg.a2);
      fctx.stroke();
      fctx.beginPath();
      fctx.ellipse(64, 64, rg.rx, rg.ry, 0, rg.b1, rg.b2);
      fctx.stroke();
    });
    fpTex.needsUpdate = true;
  }
  drawFingerprint(isLight());
  var fpOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshBasicMaterial({ map: fpTex, transparent: true, depthWrite: false })
  );
  fpOverlay.position.set(brCX - 30, brCY, FRONT + 3.4);
  tablet.add(fpOverlay);

  /* ── Боковые кнопки ── */
  function sideButton(y, h) {
    var b = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, h, 20), plastic);
    b.position.set(BODY_W / 2 + 1, y, 0);
    shell.add(b);
  }
  sideButton(BODY_H / 2 - 170, 80);
  sideButton(BODY_H / 2 - 270, 80);

  /* ── HTML-экран ── */
  var screenObj = new THREE.CSS3DObject(screenEl);
  screenObj.position.z = FRONT + 2;
  cssTablet.add(screenObj);
  
  /* ── Обработчик кнопки "ОТКРЫТЬ ПРОЕКТЫ" (после добавления в DOM) ── */
  setTimeout(function() {
    var dismissBtn = screenEl.querySelector('#casesFolderIntroDismiss');
    var introEl = screenEl.querySelector('#casesFolderIntro');
    var panel = screenEl.querySelector('.cases-folder__panel');

    function dismissIntro() {
      if (!introEl || introEl.classList.contains('is-hidden')) return;
      introEl.classList.add('is-hidden');
      setTimeout(function() {
        introEl.style.display = 'none';
        if (panel) panel.style.display = 'flex';
        window.dispatchEvent(new CustomEvent('tablet:rendered'));
        console.log('[tablet.js] Intro hidden, panel shown');
      }, 300);
    }
    
    if (dismissBtn && introEl) {
      console.log('[tablet.js] Dismiss button found after render');
      dismissBtn.addEventListener('click', function(e) {
        console.log('[tablet.js] Dismiss button clicked');
        e.preventDefault();
        e.stopPropagation();
        dismissIntro();
      });
    }
  }, 100);

  /* ── Смена темы ── */
  var lastThemeLight = null;
  function updateTheme() {
    var light = isLight();
    if (light === lastThemeLight) return;
    lastThemeLight = light;
    
    // Обновляем все цвета
    plastic.color.setHex(light ? desaturateAndLighten(PLASTIC_DARK) : PLASTIC_DARK);
    chrome.color.setHex(light ? desaturateAndLighten(0xe8eef2) : 0xe8eef2);
    darkGloss.color.setHex(light ? desaturateAndLighten(0x07090b) : 0x07090b);
    frameMat.color.setHex(light ? desaturateAndLighten(0x010201) : 0x010201);
    lensMat.color.setHex(light ? desaturateAndLighten(0x030805) : 0x030805);
    ledMat.color.setHex(light ? desaturateAndLighten(0x41b355) : 0x41b355);
    camGlassMat.color.setHex(light ? 0x6f767a : 0x051008);
    if (window.__tabletLogoMat) window.__tabletLogoMat.color.setHex(light ? 0xb2b8be : 0x143821);
    drawFingerprint(light);
    
    // Глоу: в светлой теме полностью отключаем
    if (glowMesh) {
      glowMesh.material.opacity = light ? 0 : 1;
    }
    if (glowEdgeMesh) {
      glowEdgeMesh.material.opacity = light ? 0 : 0.28;
    }
    
    // Оффскрин-планшет не рендерим при переключении темы (отрендерится при входе в экран)
    if (inView && typeof renderOnce === 'function') {
      renderOnce();
    }
  }
  
  new MutationObserver(updateTheme).observe(document.body, {
    attributes: true,
    attributeFilter: ['class']
  });

  /* ── Resize ── */
  function resize() {
    var W = stage.clientWidth;
    var H = stage.clientHeight;
    gl.setSize(W, H);
    css.setSize(W, H);
    camera.aspect = W / H;
    var dist = (H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.position.z = dist + FRONT;
    camera.near = dist * 0.5;
    camera.far = dist * 2;
    camera.updateProjectionMatrix();

    var s = Math.min(1, H / (BODY_H * 1.12), W / (BODY_W * 1.12));
    tablet.scale.setScalar(s);
    cssTablet.scale.setScalar(s);
  }
  window.addEventListener('resize', resize);
  resize();

  /* ── Анимация (с реальной остановкой rAF вне экрана) ── */
  var D2R = Math.PI / 180;
  var TAU = Math.PI * 2;
  var inView = false;
  var rafId = 0;
  var t0 = performance.now();
  var lastRender = 0;
  var TABLET_FPS = 24;
  var TABLET_STEP = 1000 / TABLET_FPS - 1;

  function renderOnce() {
    if (camGlintTex) {
      camGlintTex.offset.x = (((performance.now() - t0) / 1000) * 0.28) % 1;
    }
    gl.render(scene, camera);
    css.render(cssScene, camera);
    lastRender = performance.now();
    if (inView) window.dispatchEvent(new CustomEvent('tablet:rendered'));
  }

  function frame(now) {
    if (!inView || document.hidden) {
      rafId = 0;
      return;
    }

    rafId = requestAnimationFrame(frame);

    if (now - lastRender < TABLET_STEP) return;

    var t = (now - t0) / 1000;
    var rx = Math.sin(TAU * t / PERIOD.x) * TILT.x * D2R;
    var ry = Math.sin(TAU * t / PERIOD.y + 1.3) * TILT.y * D2R;
    var rz = Math.sin(TAU * t / PERIOD.z + 2.6) * TILT.z * D2R;
    var py = Math.sin(TAU * t / 8) * FLOAT_AMP;

    tablet.rotation.set(rx, ry, rz);
    tablet.position.y = py;
    cssTablet.rotation.set(rx, ry, rz);
    cssTablet.position.y = py;

    renderOnce();
  }

  function syncTabletLoop() {
    var shouldRun = inView && !document.hidden;
    if (shouldRun && !rafId) {
      lastRender = 0;
      rafId = requestAnimationFrame(frame);
    } else if (!shouldRun && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  document.addEventListener('visibilitychange', syncTabletLoop);

  /* ── Пауза вне экрана ── */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      inView = e[0].isIntersecting;
      if (inView) renderOnce();
      syncTabletLoop();
    }, { rootMargin: '20px 0px' }).observe(stage);
  } else {
    inView = true;
    syncTabletLoop();
  }

  // Первый статичный кадр для корректного вида до скролла
  renderOnce();

  console.log('[tablet.js] Initialized successfully');
  }); // end initTablet
})();
