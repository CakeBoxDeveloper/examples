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

  /* ── Параметры планшета (тонкие рамки, без вырезов и без физических кнопок) ── */
  var BEZEL_SIDE = 13, BEZEL_TOP = 13, BEZEL_BOTTOM = 13;
  var SCREEN_R = 14;
  var BODY_R = 23, DEPTH = 20, BEVEL = 4;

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
    'border-radius:' + SCREEN_R + 'px;' +
    'background:var(--bg-card);' +
    'padding:16px;box-sizing:border-box;' +
    'backface-visibility:hidden;pointer-events:auto;';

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

  // Инициализируем Lottie-анимацию Edelweiss в блоке копирайта
  var copyLottieEl = screenEl.querySelector('#introCopyrightLottie');
  if (copyLottieEl && typeof lottie !== 'undefined') {
    lottie.loadAnimation({
      container: copyLottieEl,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      path: 'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/Edelweiss.json'
    });
  }
  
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
  var GL_PAD = 80;
  var gl = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  gl.setClearColor(0x000000, 0);
  gl.domElement.style.cssText = 'position:absolute;left:-' + GL_PAD + 'px;top:-' + GL_PAD + 'px;z-index:2;pointer-events:none;';
  stage.appendChild(gl.domElement);

  var css = new THREE.CSS3DRenderer();
  css.domElement.className = 'tabletCss3d';
  css.domElement.style.cssText = 'position:absolute;left:-' + GL_PAD + 'px;top:-' + GL_PAD + 'px;z-index:1;pointer-events:none;';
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

  /* ── Тонкая рамка вокруг экрана ── */
  var frameShape = rrect(SCREEN_W + 6, SCREEN_H + 6, SCREEN_R + 3);
  frameShape.holes.push(rrect(SCREEN_W, SCREEN_H, SCREEN_R));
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
    g.beginPath();
    var rr = SCREEN_R;
    g.moveTo(rr, 0);
    g.lineTo(SCREEN_W - rr, 0);
    g.quadraticCurveTo(SCREEN_W, 0, SCREEN_W, rr);
    g.lineTo(SCREEN_W, SCREEN_H - rr);
    g.quadraticCurveTo(SCREEN_W, SCREEN_H, SCREEN_W - rr, SCREEN_H);
    g.lineTo(rr, SCREEN_H);
    g.quadraticCurveTo(0, SCREEN_H, 0, SCREEN_H - rr);
    g.lineTo(0, rr);
    g.quadraticCurveTo(0, 0, rr, 0);
    g.closePath();
    g.fill();
    g.restore();
    
    var glowMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      opacity: 0
    });
    glowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN_W + GLOW_PAD * 2, SCREEN_H + GLOW_PAD * 2),
      glowMat
    );
    glowMesh.position.z = FRONT + 1.8;
    glowMesh.renderOrder = 5;
    tablet.add(glowMesh);

    var edgeShape = rrect(SCREEN_W + 4, SCREEN_H + 4, SCREEN_R + 2);
    edgeShape.holes.push(rrect(SCREEN_W, SCREEN_H, SCREEN_R));
    var edgeMat = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: 0,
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
    new THREE.ShapeGeometry(rrect(SCREEN_W, SCREEN_H, SCREEN_R), 24),
    holeMat
  );
  hole.position.z = FRONT + 2;
  hole.renderOrder = 10;
  tablet.add(hole);

  /* ── Боковые физические кнопки: блокировка экрана (слева) и громкость +/- (справа) ── */
  function addSideButton(side, yPos, btnH) {
    var btnGeo = new THREE.ExtrudeGeometry(
      rrect(8, btnH, 3.2),
      {
        depth: 7,
        bevelEnabled: true,
        bevelThickness: 1.1,
        bevelSize: 1.1,
        bevelSegments: 4,
        curveSegments: 16
      }
    );
    btnGeo.translate(0, 0, -3.5);
    btnGeo.computeVertexNormals();
    var m = new THREE.Mesh(btnGeo, plastic);
    m.position.set(side * (BODY_W / 2 + 1.4), yPos, 0);
    shell.add(m);
  }
  // Блокировка экрана — на левой грани в верхней трети
  addSideButton(-1, BODY_H / 2 - 96, 46);
  // Качелька громкости (+ и −) — на правой грани
  addSideButton(1, BODY_H / 2 - 92, 50);
  addSideButton(1, BODY_H / 2 - 156, 50);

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
    
    // Глоу отключён в обеих темах
    if (glowMesh) {
      glowMesh.material.opacity = 0;
    }
    if (glowEdgeMesh) {
      glowEdgeMesh.material.opacity = 0;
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
    var GW = W + GL_PAD * 2;
    var GH = H + GL_PAD * 2;
    gl.setSize(GW, GH);
    css.setSize(GW, GH);
    camera.aspect = GW / GH;
    var dist = (GH / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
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
