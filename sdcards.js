/* sdcards.js — SD-карты в блоке cases (копия orbit3d.js с заменой моделей) */
(async function () {
  console.log('[sdcards] Script started');
  if (typeof THREE === 'undefined') { console.warn('THREE not loaded'); return; }
  console.log('[sdcards] THREE loaded');

  const BASE = 'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/';

  function isLight() {
    return document.body.classList.contains('theme-light');
  }

  function desaturate(color) {
    var c = color.clone();
    var hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, 0, Math.min(hsl.l * 0.85 + 0.1, 0.75));
    return c;
  }

  function colorForLight(color, meshIndex) {
    // В светлой теме — серые оттенки (как у плиток)
    var c = color.clone();
    if (meshIndex === 0) {
      c.setHSL(0, 0, 0.68);
    } else {
      c.setHSL(0, 0, 0.32);
    }
    return c;
  }

  // SD-карты + плитки проектов вперемешку
  const TILE_FILES = [
    'MSE.glb',
    'LC.glb',
    'TTM.glb',
    'Panacea.glb',
    'Prism.glb',
    'Glitch.glb',
    'Kremua.glb',
  ];
  const CARD_FILES = [
    'Cardreader.glb',
    'MicrSD.glb',
  ];

  function shuffleArr(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function buildMixedSlots(total) {
    var cardCount = Math.floor(total / 2);
    var tileCount = total - cardCount;
    var cardsShuffled = shuffleArr(CARD_FILES.slice());
    var tilesShuffled = shuffleArr(TILE_FILES.slice());
    var slots = [];
    for (var i = 0; i < cardCount; i++) {
      slots.push({ file: cardsShuffled[i % cardsShuffled.length], isCard: true });
    }
    for (var j = 0; j < tileCount; j++) {
      slots.push({ file: tilesShuffled[j % tilesShuffled.length], isCard: false });
    }
    return shuffleArr(slots);
  }

  const COLS = 4, ROWS = 3;
  const IS_MOBILE = window.innerWidth < 860;
  const ORBIT_R    = IS_MOBILE ? 22 : 40;
  const ACTUAL_COLS = IS_MOBILE ? 3 : COLS;
  const ACTUAL_ROWS = IS_MOBILE ? 4 : ROWS;
  const ORBIT_SPD  = 0.00035;
  const SWAY_AMP   = 38 * Math.PI / 180;
  const SWAY_SPD   = 0.0006;
  const TILT_AMP   = 48  * Math.PI / 180;
  const TILT_X_SPD = 0.00045;
  const TILT_Y_SPD = 0.00038;

  /* ── Загружаем GLB (с общим кэшем между секциями) ── */
  if (!window.__edelGlbCache) window.__edelGlbCache = {};

  function loadPlateParts(file) {
    if (window.__edelGlbCache[file]) return window.__edelGlbCache[file];
    console.log('[sdcards] Loading plate:', file);
    window.__edelGlbCache[file] = new Promise(function(resolve) {
      if (typeof THREE.GLTFLoader === 'undefined') {
        console.warn('[sdcards] GLTFLoader not found');
        resolve(null);
        return;
      }
      var loader = new THREE.GLTFLoader();

      function tryLoad(src, fallbackSrc) {
        console.log('[sdcards] Trying to load from:', src);
        loader.load(src, function(gltf) {
          console.log('[sdcards] Successfully loaded:', src);
          var meshes = [];
          gltf.scene.updateMatrixWorld(true);
          gltf.scene.traverse(function(child) {
            if (!child.isMesh) return;
            var geom = child.geometry.clone();
            geom.applyMatrix4(child.matrixWorld);
            var mat = Array.isArray(child.material)
              ? child.material.map(function(m) { return m.clone(); })
              : child.material.clone();
            var mats = Array.isArray(mat) ? mat : [mat];
            mats.forEach(function(m) {
              m.userData.origColor = m.color.clone();
            });
            meshes.push({ geom: geom, mat: mat, name: child.name });
          });

          if (meshes.length === 0) { resolve(null); return; }

          var box = new THREE.Box3();
          meshes.forEach(function(item) {
            item.geom.computeBoundingBox();
            box.union(item.geom.boundingBox);
          });
          var center = new THREE.Vector3();
          box.getCenter(center);
          var size = new THREE.Vector3();
          box.getSize(size);
          var maxDim = Math.max(size.x, size.y, size.z) || 1;

          var tCenter = new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z);
          var tScale  = new THREE.Matrix4().makeScale(1/maxDim, 1/maxDim, 1/maxDim);
          var final   = new THREE.Matrix4().multiplyMatrices(tScale, tCenter);

          meshes.forEach(function(item) {
            item.geom.applyMatrix4(final);
          });

          resolve(meshes);
        }, null, function(err) {
          console.error('Failed to load:', src, err);
          if (fallbackSrc) tryLoad(fallbackSrc, null);
          else resolve(null);
        });
      }

      tryLoad(BASE + file, './' + file);
    });
    return window.__edelGlbCache[file];
  }

  function instantiatePlate(meshes) {
    if (!meshes || !meshes.length) return null;
    var group = new THREE.Group();
    group.userData.maxDim = 1;
    meshes.forEach(function(item) {
      var mat = Array.isArray(item.mat)
        ? item.mat.map(function(m) {
            var c = m.clone();
            if (m.userData.origColor) c.userData.origColor = m.userData.origColor.clone();
            return c;
          })
        : (function(m) {
            var c = m.clone();
            if (m.userData.origColor) c.userData.origColor = m.userData.origColor.clone();
            return c;
          })(item.mat);
      var mesh = new THREE.Mesh(item.geom.clone(), mat);
      mesh.name = item.name;
      group.add(mesh);
    });
    return group;
  }

  /* ── Ждём DOM ── */
  if (document.readyState === 'loading') {
    await new Promise(r => document.addEventListener('DOMContentLoaded', r));
  }

  console.log('[sdcards] DOM ready');

  var canvas = document.getElementById('sdCardsCanvas');
  if (!canvas) {
    console.error('[sdcards] Canvas not found!');
    return;
  }
  console.log('[sdcards] Canvas found:', canvas);
  var sec = canvas.parentElement;

  // На ПК откладываем тяжёлый WebGL/GLB старт за пределы критического пути (после лоадера или при подходе к секции)
  if (!IS_MOBILE) {
    await new Promise(function (resolve) {
      var loaderEl = document.getElementById('loader');
      if (window.scrollY > 120 || window.__loaderDone || !loaderEl || loaderEl.classList.contains('is-hidden')) {
        resolve();
        return;
      }
      var done = false;
      var io = null;
      function fire(immediate) {
        if (done) return;
        done = true;
        if (io) { io.disconnect(); io = null; }
        document.removeEventListener('loaderDone', onLoader);
        if (immediate) resolve();
        else setTimeout(resolve, 110);
      }
      function onLoader() { fire(false); }
      document.addEventListener('loaderDone', onLoader);
      if ('IntersectionObserver' in window && sec) {
        io = new IntersectionObserver(function (entries) {
          if (entries[0] && entries[0].isIntersecting) fire(true);
        }, { rootMargin: '650px 0px' });
        io.observe(sec);
      }
      setTimeout(function () { fire(false); }, 4500);
    });
  }

  /* ── Renderer ── */
  const params = new URLSearchParams(location.search);
  const FORCE_3D = params.has('g3d') ? params.get('g3d') === '1' : null;
  let tier = window.EdelGlassCore ? window.EdelGlassCore.getTier() : (IS_MOBILE ? 'fast-fbo' : 'high');
  if (FORCE_3D === true) tier = 'high';

  var renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: !IS_MOBILE,
    preserveDrawingBuffer: false,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(IS_MOBILE ? Math.min(window.devicePixelRatio || 1, tier === 'fast-fbo' ? 1.15 : 1.5) : Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.shadowMap.enabled = false;
  var secW = sec.offsetWidth || window.innerWidth;
  var secH = sec.offsetHeight || window.innerHeight;
  renderer.setSize(secW, secH);

  function syncClearColor() {
    if (IS_MOBILE) {
      renderer.setClearColor(isLight() ? 0xf2f3f7 : 0x0a0a0a, 1);
    }
  }
  syncClearColor();

  /* ── Ортокамера ── */
  var cam = new THREE.OrthographicCamera(-secW/2, secW/2, secH/2, -secH/2, 1, 1000);
  cam.position.z = 500;

  /* ── Сцена + свет ── */
  var scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  var dir = new THREE.DirectionalLight(0xffffff, 1.5);
  dir.position.set(200, 300, 400);
  scene.add(dir);
  var rim = new THREE.DirectionalLight(0x88ff99, 0.35);
  rim.position.set(-200, -100, 100);
  scene.add(rim);

  function updateLights() {
    rim.intensity = isLight() ? 0 : 0.35;
    syncClearColor();
  }
  updateLights();

  function renderOnce() {
    if (renderer && scene && cam) {
      renderer.render(scene, cam);
    }
  }
  window.__sdRenderNow = renderOnce;

  // Первый пустой кадр сразу, чтобы мобильное стекло стартовало мгновенно
  renderOnce();
  window.dispatchEvent(new CustomEvent('sdcards:rendered'));

  var lastThemeLight = isLight();
  new MutationObserver(function() {
    var light = isLight();
    if (light === lastThemeLight) return;
    lastThemeLight = light;
    updateLights();
    if (typeof recolorAll === 'function') {
      recolorAll();
    }
    if (IS_MOBILE || (window.__vis && window.__vis.cases)) {
      renderOnce();
      window.dispatchEvent(new CustomEvent('sdcards:rendered'));
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ── Загружаем GLB (карточки + плитки вперемешку) ── */
  var activeCols = IS_MOBILE ? ACTUAL_COLS : COLS;
  var activeRows = IS_MOBILE ? ACTUAL_ROWS : ROWS;
  var slots = buildMixedSlots(IS_MOBILE ? activeCols * activeRows : activeCols * activeRows - 2);
  var uniqueFiles = [];
  slots.forEach(function(s) {
    if (uniqueFiles.indexOf(s.file) === -1) uniqueFiles.push(s.file);
  });
  var loadedMap = {};
  await Promise.all(uniqueFiles.map(function(f) {
    return loadPlateParts(f).then(function(m) { loadedMap[f] = m; });
  }));

  /* ── Строим плитки и карточки ── */
  var tiles = [];
  var slotIdx = 0;

  var flipPool = [];
  function nextFlip() {
    if (!flipPool.length) flipPool = Math.random() < 0.5 ? [true, false] : [false, true];
    return flipPool.pop();
  }

  for (var row = 0; row < activeRows; row++) {
    for (var col = 0; col < activeCols; col++) {
      if (!IS_MOBILE && row === 1 && (col === 1 || col === 2)) continue;

      var slot = slots[slotIdx++] || slots[0];
      var meshes = loadedMap[slot.file];
      if (!meshes) {
        for (var fi = 0; fi < uniqueFiles.length; fi++) {
          if (loadedMap[uniqueFiles[fi]]) { meshes = loadedMap[uniqueFiles[fi]]; break; }
        }
      }
      var mesh = instantiatePlate(meshes);
      if (!mesh) continue;

      var z  = 0.3 + Math.random() * 0.7;
      var ts = 42 + z * 22;
      var md = (mesh.userData && mesh.userData.maxDim) ? mesh.userData.maxDim : 1;
      mesh.scale.set(ts / md, ts / md, ts / md);
      scene.add(mesh);

      var backRotX = Math.PI;
      var showFront = slot.isCard ? nextFlip() : false;

      tiles.push({
        mesh:       mesh,
        col:        col,
        row:        row,
        z:          z,
        baseRotX:   showFront ? backRotX + Math.PI : backRotX,
        baseRotZ:   0,
        phase:      Math.random() * Math.PI * 2,
        phaseRot:   (Math.random() - 0.5) * Math.PI / 18,
        swayPhase:  Math.random() * Math.PI * 2,
        tiltXPhase: Math.random() * Math.PI * 2,
        tiltYPhase: Math.random() * Math.PI * 2,
        orbitDir:   Math.random() < 0.5 ? 1 : -1,
        showFront:  showFront,
      });
    }
  }

  /* ── Перекраска при смене темы (как у плиток) ── */
  function recolorAll() {
    var light = isLight();
    tiles.forEach(function(t) {
      var meshIdx = 0;
      t.mesh.traverse(function(child) {
        if (!child.isMesh) return;
        var mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(function(m) {
          if (!m || !m.color) return;
          var orig = m.userData.origColor;
          if (!orig) return;
          m.color.copy(light ? colorForLight(orig, meshIdx) : orig);
        });
        meshIdx++;
      });
    });
  }

  recolorAll();

  /* ── Resize ── */
  function handleResize() {
    secW = sec.offsetWidth || window.innerWidth;
    secH = sec.offsetHeight || window.innerHeight;
    renderer.setSize(secW, secH);
    cam.left = -secW/2; cam.right  =  secW/2;
    cam.top  =  secH/2; cam.bottom = -secH/2;
    cam.updateProjectionMatrix();
  }
  window.addEventListener('resize', handleResize);
  if (window.ResizeObserver) {
    new ResizeObserver(handleResize).observe(sec);
  }

  /* ── Анимация ── */
  var lastTs = null;
  var rafSD = 0;
  var liveSD = false;
  var lastSDRender = 0;
  let sdFps = IS_MOBILE ? (tier === 'fast-fbo' ? 20 : 24) : 24;
  let sdStep = 1000 / sdFps - 1;

  window.addEventListener('edel:glasstier', function (e) {
    if (e.detail && e.detail.tier === 'fast-fbo' && IS_MOBILE) {
      tier = 'fast-fbo';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15));
      handleResize();
      sdFps = 20;
      sdStep = 1000 / sdFps - 1;
    }
  });
  
  function updatePositions(dt) {
    var W2 = secW, H2 = secH;
    var activeCols = IS_MOBILE ? ACTUAL_COLS : COLS;
    var activeRows = IS_MOBILE ? ACTUAL_ROWS : ROWS;
    var cellW = W2 / activeCols, cellH = H2 / activeRows;

    tiles.forEach(function(t) {
      if (dt > 0) {
        t.phase      += ORBIT_SPD  * dt * t.orbitDir;
        t.swayPhase  += SWAY_SPD   * dt;
        t.tiltXPhase += TILT_X_SPD * dt;
        t.tiltYPhase += TILT_Y_SPD * dt;
      }

      var cx = cellW * t.col + cellW * 0.5 - W2 / 2;
      var cy = H2 / 2 - (cellH * t.row + cellH * 0.5);
      var r  = ORBIT_R * (0.6 + t.z * 0.7);

      var px = cx + Math.cos(t.phase) * r;
      var py = cy + Math.sin(t.phase) * r;

      t.mesh.position.set(px, py, t.z * 20 - 10);
      t.mesh.rotation.z = t.baseRotZ + t.phaseRot + Math.sin(t.swayPhase) * SWAY_AMP;
      t.mesh.rotation.x = t.baseRotX + Math.sin(t.tiltXPhase) * TILT_AMP;
      t.mesh.rotation.y = Math.sin(t.tiltYPhase) * TILT_AMP;
    });

    /* ── Коллижн ── */
    var MIN_DIST = IS_MOBILE ? 38 : 52;
    for (var i = 0; i < tiles.length; i++) {
      for (var j = i + 1; j < tiles.length; j++) {
        var a = tiles[i].mesh.position;
        var b = tiles[j].mesh.position;
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < MIN_DIST && dist > 0.001) {
          var overlap = (MIN_DIST - dist) * 0.5;
          var nx = dx / dist;
          var ny = dy / dist;
          a.x += nx * overlap;
          a.y += ny * overlap;
          b.x -= nx * overlap;
          b.y -= ny * overlap;
        }
      }
    }
  }
  
  function animate(ts) {
    if (!liveSD) return;

    rafSD = requestAnimationFrame(animate);

    if (ts - lastSDRender < sdStep) return;
    lastSDRender = ts;

    if (lastTs === null) lastTs = ts;
    var dt = Math.min(ts - lastTs, 50);
    lastTs = ts;

    updatePositions(dt);
    renderer.render(scene, cam);
    window.dispatchEvent(new CustomEvent('sdcards:rendered'));
  }
  
  function startSD() {
    if (liveSD) return;
    var casesVisible = window.__vis && window.__vis.cases;
    var tabVisible = document.visibilityState === 'visible';
    if (!casesVisible || !tabVisible) return;
    liveSD = true;
    lastTs = null;
    lastSDRender = 0;
    renderOnce();
    rafSD = requestAnimationFrame(animate);
  }
  
  function stopSD() {
    if (!liveSD) return;
    liveSD = false;
    cancelAnimationFrame(rafSD);
  }
  
  window.addEventListener('edel:vis', function() {
    if (window.__vis && window.__vis.cases) startSD();
    else stopSD();
  });
  
  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible') startSD();
    else stopSD();
  });
  
  // Первый кадр сразу
  updatePositions(0);
  renderer.render(scene, cam);
  window.dispatchEvent(new CustomEvent('sdcards:rendered'));
  
  startSD();

})();
