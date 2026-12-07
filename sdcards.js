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

  // SD-карты вместо плиток
  const PLATES = [
    { file: 'Cardreader.glb' },
    { file: 'MicrSD.glb' },
  ];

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

  /* ── Загружаем GLB ── */
  function loadPlate(plate) {
    console.log('[sdcards] Loading plate:', plate.file);
    return new Promise(function(resolve) {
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

          var group = new THREE.Group();
          group.userData.maxDim = 1;
          meshes.forEach(function(item) {
            item.geom.applyMatrix4(final);
            var m = new THREE.Mesh(item.geom, item.mat);
            m.name = item.name;
            group.add(m);
          });

          resolve(group);
        }, null, function(err) {
          console.error('Failed to load:', src, err);
          if (fallbackSrc) tryLoad(fallbackSrc, null);
          else resolve(null);
        });
      }

      tryLoad(BASE + plate.file, './' + plate.file);
    });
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

  /* ── Renderer ── */
  // Качество рендера: повышено для мобилки чтобы убрать мыльность за стеклом
  var MOBILE_PIXEL_RATIO = 2;        // было 1.25
  var MOBILE_ANTIALIAS = true;       // было false
  var DESKTOP_PIXEL_RATIO = 2;
  var DESKTOP_ANTIALIAS = true;
  
  var renderer = new THREE.WebGLRenderer({ 
    canvas: canvas, 
    alpha: true, 
    antialias: IS_MOBILE ? MOBILE_ANTIALIAS : DESKTOP_ANTIALIAS
  });
  renderer.setPixelRatio(IS_MOBILE ? Math.min(window.devicePixelRatio, MOBILE_PIXEL_RATIO) : Math.min(window.devicePixelRatio, DESKTOP_PIXEL_RATIO));
  renderer.shadowMap.enabled = !IS_MOBILE;
  renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
  renderer.setSize(sec.offsetWidth, sec.offsetHeight);

  /* ── Ортокамера ── */
  var W = sec.offsetWidth, H = sec.offsetHeight;
  var cam = new THREE.OrthographicCamera(-W/2, W/2, H/2, -H/2, 1, 1000);
  cam.position.z = 500;

  /* ── Сцена + свет ── */
  var scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  var dir = new THREE.DirectionalLight(0xffffff, 1.5);
  dir.position.set(200, 300, 400);
  dir.castShadow = true;
  dir.shadow.mapSize.set(512, 512);
  scene.add(dir);
  var rim = new THREE.DirectionalLight(0x88ff99, 0.35);
  rim.position.set(-200, -100, 100);
  scene.add(rim);

  function updateLights() {
    rim.intensity = isLight() ? 0 : 0.35;
  }
  updateLights();
  
  function renderOnce() {
    if (renderer && scene && cam) {
      renderer.render(scene, cam);
    }
  }
  
  new MutationObserver(function() { 
    updateLights(); 
    if (typeof recolorAll === 'function') {
      recolorAll();
    }
    // Рендерим сразу после смены темы, если плитки созданы
    if (tiles && tiles.length > 0) {
      renderOnce();
      window.dispatchEvent(new CustomEvent('sdcards:rendered'));
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ── Загружаем GLB ── */
  console.log('[sdcards] Starting to load', PLATES.length, 'plates');
  var plateData = await Promise.all(PLATES.map(loadPlate));
  console.log('[sdcards] All plates loaded:', plateData);

  /* ── Строим плитки ── */
  var tiles = [];

  var flipPool = [];
  function nextFlip() {
    if (!flipPool.length) flipPool = Math.random() < 0.5 ? [true, false] : [false, true];
    return flipPool.pop();
  }

  for (var row = 0; row < (IS_MOBILE ? ACTUAL_ROWS : ROWS); row++) {
    for (var col = 0; col < (IS_MOBILE ? ACTUAL_COLS : COLS); col++) {
      if (!IS_MOBILE && row === 1 && (col === 1 || col === 2)) continue;

      // Случайный выбор модели для разброса
      var idx  = Math.floor(Math.random() * PLATES.length);
      var data = plateData[idx];
      if (!data) {
        for (var fi = 0; fi < plateData.length; fi++) {
          if (plateData[fi]) { data = plateData[fi]; break; }
        }
      }
      if (!data) continue;

      var mesh = data.clone();
      mesh.castShadow = true;
      mesh.traverse(function(c) { if (c.isMesh) c.castShadow = true; });

      var z  = 0.3 + Math.random() * 0.7;
      var ts = 42 + z * 22;
      var md = (mesh.userData && mesh.userData.maxDim) ? mesh.userData.maxDim : 1;
      mesh.scale.set(ts / md, ts / md, ts / md);
      scene.add(mesh);

      var backRotX = PLATES[idx].rotX !== undefined ? PLATES[idx].rotX : Math.PI;
      var showFront = nextFlip();

      tiles.push({
        mesh:       mesh,
        col:        col,
        row:        row,
        z:          z,
        baseRotX:   showFront ? backRotX + Math.PI : backRotX,
        baseRotZ:   PLATES[idx].rotZ !== undefined ? PLATES[idx].rotZ : 0,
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

  console.log('[sdcards] Created', tiles.length, 'tiles');
  console.log('[sdcards] лицом:', tiles.filter(function (t) { return t.showFront; }).length, 'из', tiles.length);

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
  window.addEventListener('resize', function() {
    var w = sec.offsetWidth, h = sec.offsetHeight;
    renderer.setSize(w, h);
    cam.left = -w/2; cam.right  =  w/2;
    cam.top  =  h/2; cam.bottom = -h/2;
    cam.updateProjectionMatrix();
  });

  /* ── Анимація ── */
  var lastTs = null;
  var rafSD = 0;
  var liveSD = false;
  var lastSDRender = 0;
  const SD_FPS = 30;
  const SD_STEP = 1000 / SD_FPS - 1;
  
  console.log('[sdcards] Starting animation loop');
  
  function updatePositions(dt) {
    var W2 = sec.offsetWidth, H2 = sec.offsetHeight;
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
    var MIN_DIST = window.innerWidth < 860 ? 38 : 52;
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
    
    if (lastTs === null) lastTs = ts;
    var dt = Math.min(ts - lastTs, 50);
    lastTs = ts;

    // Ограничение до 30 FPS
    if (ts - lastSDRender >= SD_STEP) {
      lastSDRender = ts;
      updatePositions(dt);
      renderer.render(scene, cam);
      window.dispatchEvent(new CustomEvent('sdcards:rendered'));
    }
    
    rafSD = requestAnimationFrame(animate);
  }
  
  function startSD() {
    if (liveSD) return;
    var casesVisible = window.__vis && window.__vis.cases;
    var tabVisible = document.visibilityState === 'visible';
    if (!casesVisible || !tabVisible) return;
    liveSD = true;
    lastTs = null;
    lastSDRender = performance.now();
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
