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

  function createBinaryPart(digit) {
    var shape = new THREE.Shape();
    if (digit === '0') {
      var w = 0.62, h = 0.96, r = 0.22;
      shape.moveTo(-w / 2 + r, -h / 2);
      shape.lineTo(w / 2 - r, -h / 2);
      shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      shape.lineTo(w / 2, h / 2 - r);
      shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      shape.lineTo(-w / 2 + r, h / 2);
      shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      shape.lineTo(-w / 2, -h / 2 + r);
      shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

      var hole = new THREE.Path();
      var hw = 0.26, hh = 0.56, hr = 0.1;
      hole.moveTo(-hw / 2 + hr, -hh / 2);
      hole.lineTo(hw / 2 - hr, -hh / 2);
      hole.quadraticCurveTo(hw / 2, -hh / 2, hw / 2, -hh / 2 + hr);
      hole.lineTo(hw / 2, hh / 2 - hr);
      hole.quadraticCurveTo(hw / 2, hh / 2, hw / 2 - hr, hh / 2);
      hole.lineTo(-hw / 2 + hr, hh / 2);
      hole.quadraticCurveTo(-hw / 2, hh / 2, -hw / 2, hh / 2 - hr);
      hole.lineTo(-hw / 2, -hh / 2 + hr);
      hole.quadraticCurveTo(-hw / 2, -hh / 2, -hw / 2 + hr, -hh / 2);
      shape.holes.push(hole);
    } else {
      shape.moveTo(-0.18, -0.48);
      shape.lineTo(0.18, -0.48);
      shape.lineTo(0.18, -0.32);
      shape.lineTo(0.09, -0.32);
      shape.lineTo(0.09, 0.48);
      shape.lineTo(-0.07, 0.48);
      shape.lineTo(-0.24, 0.28);
      shape.lineTo(-0.14, 0.16);
      shape.lineTo(-0.07, 0.24);
      shape.lineTo(-0.07, -0.32);
      shape.lineTo(-0.18, -0.32);
      shape.closePath();
    }
    var geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
      curveSegments: 10
    });
    geom.center();
    var col = new THREE.Color(0x172c16);
    var mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: new THREE.Color(isLight() ? 0x000000 : 0x040d04),
      metalness: 0.15,
      roughness: 0.45,
      side: THREE.DoubleSide
    });
    mat.userData.origColor = col.clone();
    mat.userData.origEmissive = new THREE.Color(0x040d04);
    geom.computeBoundingBox();
    var box = geom.boundingBox;
    var size = new THREE.Vector3();
    box.getSize(size);
    var maxDim = Math.max(size.x, size.y, size.z) || 1;
    geom.scale(1 / maxDim, 1 / maxDim, 1 / maxDim);
    geom.computeVertexNormals();
    var parts = [{ geom: geom, mat: mat, name: 'bin_' + digit }];
    parts.maxDim = 1;
    return parts;
  }

  function buildMixedSlots(total) {
    // На десктопе (total === 10: 5 ячеек слева, 5 справа) балансируем по 3 флешки/кардридера с каждой стороны планшета
    if (total === 10) {
      var tilesRand = shuffleArr(TILE_FILES.slice());
      var leftHalf = shuffleArr([
        { file: 'MicrSD.glb', isCard: true },
        { file: 'Cardreader.glb', isCard: true },
        { file: Math.random() < 0.5 ? 'MicrSD.glb' : 'Cardreader.glb', isCard: true },
        { file: tilesRand[0], isCard: false },
        { file: tilesRand[1], isCard: false }
      ]);
      var rightHalf = shuffleArr([
        { file: 'Cardreader.glb', isCard: true },
        { file: 'MicrSD.glb', isCard: true },
        { file: Math.random() < 0.5 ? 'Cardreader.glb' : 'MicrSD.glb', isCard: true },
        { file: tilesRand[2], isCard: false },
        { file: tilesRand[3], isCard: false }
      ]);
      // Порядок обхода ячеек: (0,0),(0,1),(0,2),(0,3), (1,0),(1,3), (2,0),(2,1),(2,2),(2,3)
      // Левые ячейки (col 0,1): индексы 0, 1, 4, 6, 7; правые ячейки (col 2,3): индексы 2, 3, 5, 8, 9
      return [
        leftHalf[0], leftHalf[1], rightHalf[0], rightHalf[1],
        leftHalf[2], rightHalf[2],
        leftHalf[3], leftHalf[4], rightHalf[3], rightHalf[4]
      ];
    }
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
    if (file === 'BIN_0' || file === 'BIN_1') {
      return Promise.resolve(createBinaryPart(file.slice(-1)));
    }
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
            if (m.userData.origEmissive) c.userData.origEmissive = m.userData.origEmissive.clone();
            return c;
          })
        : (function(m) {
            var c = m.clone();
            if (m.userData.origColor) c.userData.origColor = m.userData.origColor.clone();
            if (m.userData.origEmissive) c.userData.origEmissive = m.userData.origEmissive.clone();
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

  /* ── Передний размытый слой (мизансцена + параллакс как в panacea.html, только ПК) ── */
  var FG_PAD_TOP = 180, FG_PAD_EXTRA = 380;
  var fgCanvas = !IS_MOBILE ? document.getElementById('sdCardsFgCanvas') : null;
  var fgRenderer = null, fgScene = null, fgCam = null, fgRim = null, fgH = secH + FG_PAD_EXTRA;
  if (fgCanvas) {
    fgRenderer = new THREE.WebGLRenderer({
      canvas: fgCanvas,
      alpha: true,
      preserveDrawingBuffer: false,
      antialias: true,
      powerPreference: 'high-performance'
    });
    fgRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    fgRenderer.shadowMap.enabled = false;
    fgRenderer.setSize(secW, fgH, false);

    fgCam = new THREE.OrthographicCamera(-secW / 2, secW / 2, fgH / 2, -fgH / 2, 1, 1200);
    fgCam.position.z = 600;

    fgScene = new THREE.Scene();
    fgScene.add(new THREE.AmbientLight(0xffffff, 0.75));
    var fgDir = new THREE.DirectionalLight(0xffffff, 1.6);
    fgDir.position.set(220, 320, 450);
    fgScene.add(fgDir);
    fgRim = new THREE.DirectionalLight(0x88ff99, 0.38);
    fgRim.position.set(-220, -120, 140);
    fgScene.add(fgRim);
  }

  function updateLights() {
    rim.intensity = isLight() ? 0 : 0.35;
    if (fgRim) fgRim.intensity = isLight() ? 0 : 0.38;
    syncClearColor();
  }
  updateLights();

  function renderOnce() {
    if (renderer && scene && cam) {
      renderer.render(scene, cam);
    }
    if (fgRenderer && fgScene && fgCam) {
      fgRenderer.render(fgScene, fgCam);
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
      var isCardItem = !!slot.isCard;
      var meshes = loadedMap[slot.file];
      if (!meshes && isCardItem) {
        meshes = loadedMap['MicrSD.glb'] || loadedMap['Cardreader.glb'];
      }
      if (!meshes) {
        isCardItem = false;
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
        offsetX:    (Math.random() - 0.5) * 0.44,
        offsetY:    (Math.random() - 0.5) * 0.44,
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
  /* ── Отдельный слой мелких 0 и 1 в перекрестьях между большими плитками + параллакс (только ПК) ── */
  var binTiles = [];
  if (!IS_MOBILE) {
    var binNodes = [];
    var xInter = [0.25, 0.50, 0.75];
    var yInter = [0.06, 0.333, 0.667, 0.94];
    for (var yi = 0; yi < yInter.length; yi++) {
      for (var xi = 0; xi < xInter.length; xi++) {
        if (xi === 1 && (yi === 1 || yi === 2)) continue;
        binNodes.push({ u: xInter[xi], v: yInter[yi] });
      }
    }
    binNodes.push({ u: 0.04, v: 0.333 }, { u: 0.96, v: 0.333 }, { u: 0.04, v: 0.667 }, { u: 0.96, v: 0.667 });
    binNodes.forEach(function(nd, idx) {
      var bParts = createBinaryPart(idx % 2 === 0 ? '0' : '1');
      var bMesh = instantiatePlate(bParts);
      if (!bMesh) return;
      var bScale = 22 / (bParts.maxDim || 1);
      bMesh.scale.set(bScale, bScale, bScale);
      scene.add(bMesh);
      binTiles.push({
        mesh: bMesh,
        u: nd.u,
        v: nd.v,
        depth: Math.random(),
        phase: Math.random() * Math.PI * 2,
        swayPhase: Math.random() * Math.PI * 2,
        tiltXPhase: Math.random() * Math.PI * 2,
        tiltYPhase: Math.random() * Math.PI * 2,
        orbitDir: Math.random() < 0.5 ? 1 : -1
      });
    });
  }

  var fgTiles = [];
  if (fgScene) {
    var fgSpecs = [
      { file: 'Panacea.glb', side: -1, edgeOffset: 10, yFrac: 0.14, scale: 2.08, parallax: 0.48, rotZ:  0.34, tiltBiasX:  0.35, tiltBiasY:  0.42 },
      { file: 'MSE.glb',     side: -1, edgeOffset: 20, yFrac: 0.80, scale: 3.33, parallax: 0.66, rotZ: -0.46, tiltBiasX: -0.28, tiltBiasY:  0.38 },
      { file: 'Prism.glb',   side:  1, edgeOffset: 18, yFrac: 0.22, scale: 3.16, parallax: 0.56, rotZ: -0.32, tiltBiasX:  0.30, tiltBiasY: -0.44 },
      { file: 'Kremua.glb',  side:  1, edgeOffset:  8, yFrac: 0.74, scale: 2.02, parallax: 0.46, rotZ:  0.50, tiltBiasX: -0.34, tiltBiasY: -0.36 }
    ];
    for (var fi = 0; fi < fgSpecs.length; fi++) {
      var fSpec = fgSpecs[fi];
      var fMeshes = loadedMap[fSpec.file];
      if (!fMeshes) {
        for (var ufi = 0; ufi < uniqueFiles.length; ufi++) {
          if (loadedMap[uniqueFiles[ufi]]) { fMeshes = loadedMap[uniqueFiles[ufi]]; break; }
        }
      }
      if (!fMeshes) continue;
      var fGroup = instantiatePlate(fMeshes);
      if (!fGroup) continue;
      var fSize = 72 * fSpec.scale;
      fGroup.scale.set(fSize, fSize, fSize);
      fgScene.add(fGroup);
      fgTiles.push({
        mesh: fGroup,
        side: fSpec.side,
        edgeOffset: fSpec.edgeOffset,
        yFrac: fSpec.yFrac,
        parallax: fSpec.parallax,
        rotZ: fSpec.rotZ,
        tiltBiasX: fSpec.tiltBiasX,
        tiltBiasY: fSpec.tiltBiasY,
        phase: Math.random() * Math.PI * 2,
        swayPhase: Math.random() * Math.PI * 2,
        tiltXPhase: Math.random() * Math.PI * 2,
        tiltYPhase: Math.random() * Math.PI * 2,
        orbitDir: Math.random() < 0.5 ? 1 : -1
      });
    }
  }

  function recolorAll() {
    var light = isLight();
    tiles.concat(binTiles).concat(fgTiles).forEach(function(t) {
      var meshIdx = 0;
      t.mesh.traverse(function(child) {
        if (!child.isMesh) return;
        var mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(function(m) {
          if (!m || !m.color) return;
          var orig = m.userData.origColor;
          if (!orig) return;
          m.color.copy(light ? colorForLight(orig, meshIdx) : orig);
          if (m.emissive && m.userData.origEmissive) {
            m.emissive.copy(light ? new THREE.Color(0x000000) : m.userData.origEmissive);
          }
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
    if (fgRenderer && fgCam) {
      fgH = secH + FG_PAD_EXTRA;
      fgRenderer.setSize(secW, fgH, false);
      fgCam.left = -secW / 2; fgCam.right = secW / 2;
      fgCam.top  = fgH / 2;   fgCam.bottom = -fgH / 2;
      fgCam.updateProjectionMatrix();
    }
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
  let sdFps = IS_MOBILE ? (tier === 'fast-fbo' ? 20 : 24) : 60;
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
  
  var smoothFgScrollY = (window.scrollY || window.pageYOffset || 0) - (sec.offsetTop || 0);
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

      var cx = cellW * t.col + cellW * 0.5 - W2 / 2 + cellW * t.offsetX;
      var cy = H2 / 2 - (cellH * t.row + cellH * 0.5) + cellH * t.offsetY;
      var r  = ORBIT_R * (0.6 + t.z * 0.7);

      var px = cx + Math.cos(t.phase) * r;
      var py = cy + Math.sin(t.phase) * r;

      t.mesh.position.set(px, py, t.z * 20 - 10);
      t.mesh.rotation.z = t.baseRotZ + t.phaseRot + Math.sin(t.swayPhase) * SWAY_AMP;
      t.mesh.rotation.x = t.baseRotX + Math.sin(t.tiltXPhase) * TILT_AMP;
      t.mesh.rotation.y = Math.sin(t.tiltYPhase) * TILT_AMP;
    });

    /* ── Отдельный слой 0 и 1 в промежутках между плитками с плавным параллаксом ── */
    var targetScroll = (window.scrollY || window.pageYOffset || 0) - (sec.offsetTop || 0);
    if (dt > 0) {
      smoothFgScrollY += (targetScroll - smoothFgScrollY) * (1 - Math.exp(-dt * 0.015));
    } else {
      smoothFgScrollY = targetScroll;
    }
    binTiles.forEach(function(b) {
      if (dt > 0) {
        b.phase      += ORBIT_SPD * 0.7 * dt * b.orbitDir;
        b.swayPhase  += SWAY_SPD  * 0.8 * dt;
        b.tiltXPhase += TILT_X_SPD * 0.8 * dt;
        b.tiltYPhase += TILT_Y_SPD * 0.8 * dt;
      }
      var bx = (b.u - 0.5) * W2;
      var by = (0.5 - b.v) * H2;
      var parallaxY = smoothFgScrollY * (0.06 + b.depth * 0.10);
      var px = bx + Math.cos(b.phase) * 10;
      var py = by + Math.sin(b.phase) * 10 + parallaxY;

      var minTileDist = IS_MOBILE ? 48 : 64;
      for (var ti = 0; ti < tiles.length; ti++) {
        var tp = tiles[ti].mesh.position;
        var dx = px - tp.x;
        var dy = py - tp.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < minTileDist && d > 0.001) {
          var push = minTileDist - d;
          px += (dx / d) * push;
          py += (dy / d) * push;
        }
      }

      b.mesh.position.set(px, py, -45 - b.depth * 30);
      b.mesh.rotation.z = Math.sin(b.swayPhase) * SWAY_AMP;
      b.mesh.rotation.x = Math.sin(b.tiltXPhase) * TILT_AMP;
      b.mesh.rotation.y = Math.sin(b.tiltYPhase) * TILT_AMP;
    });

    /* ── Передний размытый слой с двусторонним параллаксом ── */
    if (fgTiles.length) {
      var visH = Math.min(H2, window.innerHeight || H2);
      var secTopInFg = fgH / 2 - FG_PAD_TOP;
      fgTiles.forEach(function(ft) {
        if (dt > 0) {
          ft.phase      += ORBIT_SPD * 0.75 * dt * ft.orbitDir;
          ft.swayPhase  += SWAY_SPD * 0.65 * dt;
          ft.tiltXPhase += TILT_X_SPD * 0.65 * dt;
          ft.tiltYPhase += TILT_Y_SPD * 0.6 * dt;
        }
        var baseX = ft.side === -1 ? (-W2 / 2 + ft.edgeOffset) : (W2 / 2 - ft.edgeOffset);
        var baseY = secTopInFg - visH * ft.yFrac;
        var parallaxY = smoothFgScrollY * ft.parallax;

        ft.mesh.position.set(
          baseX + Math.cos(ft.phase) * 16,
          baseY + parallaxY + Math.sin(ft.phase) * 18,
          40
        );
        ft.mesh.rotation.z = ft.rotZ + Math.sin(ft.swayPhase) * (SWAY_AMP * 0.55);
        ft.mesh.rotation.x = Math.PI + ft.tiltBiasX + Math.sin(ft.tiltXPhase) * (TILT_AMP * 0.55);
        ft.mesh.rotation.y = ft.tiltBiasY + Math.sin(ft.tiltYPhase) * (TILT_AMP * 0.55);
      });
    }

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
    if (fgRenderer && fgScene && fgCam) {
      fgRenderer.render(fgScene, fgCam);
    }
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
  if (fgRenderer && fgScene && fgCam) {
    fgRenderer.render(fgScene, fgCam);
  }
  window.dispatchEvent(new CustomEvent('sdcards:rendered'));
  
  startSD();

})();
