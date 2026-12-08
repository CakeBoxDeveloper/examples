/* ═══════════════════════════════════════════════════════════════
   glass.js — универсальный WebGL-модуль жидкого стекла
   
   ТОТ ЖЕ шейдер, что в hero-чате: SDF → нормаль фаски → refract
   по Снеллю для R/G/B с дисперсией, бликом и тонировкой.
   
   Использование:
   const glass = createGlassLayer({
     section, getSource, getShapes, onUpdate
   });
   glass.start(); glass.stop(); glass.destroy();
═══════════════════════════════════════════════════════════════ */

(function() {
  'use strict';
  
  // ═══════════════════════════════════════════════════════════════
  // GLASS TUNING — единая точка настройки для всех стеклянных блоков
  // ═══════════════════════════════════════════════════════════════
  const GLASS_TUNE = {
    dark: {
      tint: [0.045, 0.150, 0.085],  // Зеленоватый, затемняющий
      tintA: 0.34,                    // Увеличено с 0.30
      grain: 0.012                    // Статичное зерно для дизеринга
    },
    light: {
      tint: [0.72, 0.74, 0.78],      // Более серый (было 0.80, 0.82, 0.85)
      tintA: 0.32,                    // Увеличено с 0.24 для заметности
      grain: 0.010                    // Чуть меньше зерна на светлом
    },
    frost: {
      hero: { desktop: 1.5, mobile: 2.0 },        // px, уменьшено вдвое (было 3.0/4.0)
      casesContact: { desktop: 1.0, mobile: 1.5 } // px, уменьшено вдвое (было 2.0/3.0)
    }
  };
  
  // URL-флаги для A/B тестирования (только ≤860px)
  const params = new URLSearchParams(location.search);
  const FORCE_LITE = params.has('glite') ? params.get('glite') === '1' : null;
  const FORCE_DPR = params.has('gdpr') ? parseFloat(params.get('gdpr')) : null;
  const FORCE_3D = params.has('g3d') ? params.get('g3d') === '1' : null;
  
  // URL-флаги для подбора параметров на устройстве
  const TUNE_TINT = params.has('gtint') ? parseFloat(params.get('gtint')) : null;
  const TUNE_FROST = params.has('gfrost') ? parseFloat(params.get('gfrost')) : null;
  const TUNE_GRAIN = params.has('ggrain') ? parseFloat(params.get('ggrain')) : null;
  
  const __registry = [];
  const MAX_CONTEXTS = 5; // Поднято с 2 до 5 (hero + cases + contact + 2 запаса)
  
  function regContext(gl) {
    __registry.push(gl);
    // Убрали loseContext — пусть браузер сам управляет лимитами
  }
  
  function unregContext(gl) {
    const idx = __registry.indexOf(gl);
    if (idx !== -1) __registry.splice(idx, 1);
  }
  
  window.createGlassLayer = function({ section, getSource, getShapes, onUpdate }) {
    if (!section) throw new Error('glass.js: section required');
    
    const isMobile = window.innerWidth <= 860;
    const useLite = isMobile && (FORCE_LITE === null ? true : FORCE_LITE);
    
    // Логируем URL-флаги если они активны
    if (TUNE_TINT !== null || TUNE_FROST !== null || TUNE_GRAIN !== null) {
      console.log('[glass] URL tuning:', { 
        gtint: TUNE_TINT, 
        gfrost: TUNE_FROST, 
        ggrain: TUNE_GRAIN 
      });
    }
    
    console.log('[glass] createGlassLayer', { section: section.className, isMobile, useLite });
    
    const canvas = document.createElement('canvas');
    canvas.className = 'glass-layer';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;';
    section.style.position = section.style.position || 'relative';
    section.appendChild(canvas);
    
    let gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) {
      console.warn('[glass.js] WebGL not supported');
      canvas.style.display = 'none';
      return { render(){}, start(){}, stop(){}, destroy(){}, markDirty(){} };
    }
    
    regContext(gl);
    
    // ═══ ШЕЙДЕРЫ ═══
    const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    
    // Общая часть шейдера (вычисляется с актуальным useLite)
    const FS_COMMON = `precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize, uOff, uHero, uOrigin, uCanvas;
uniform vec4 uA, uB;
uniform float uDpr, uRadius, uTintA, uRim, uN, uK;
uniform float uRA, uRB, uMerge, uKs, uKB;
uniform float uFrost, uGrain; // Frost-blur и grain для дизеринга
uniform vec3 uTint, uRimCol;

// Hash для статичного зерна (без анимации по времени)
float hash(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float sdBox(vec2 p, vec2 h, float r){
  vec2 q = abs(p) - h + r;
  vec2 w = max(q, 0.0);
  float S = pow(w.x, uN) + pow(w.y, uN);
  if (S < 1e-8) return min(max(q.x, q.y), 0.0) - r;
  float s = pow(S, 1.0 / uN);
  return (s - r) * pow(s, uN - 1.0) / length(pow(w, vec2(uN - 1.0)));
}

float smax(float a, float b, float k){
  float h = max(k - abs(a - b), 0.0) / k;
  return max(a, b) + h * h * k * 0.25;
}

float dprof(float t){
  float a = 1.0 - clamp(t, 0.004, 1.0);
  float a3 = a * a * a;
  return pow(1.0 - a3 * a, -0.75) * a3;
}

// Вынесенная функция merged SDF
float fldM(vec2 q){
  vec2 a = abs(q - (uA.xy + uA.zw * 0.5)) - (uA.zw * 0.5 - uRA);
  float f = uRA - max(a.x, a.y);
  for (int i = 0; i < ${useLite ? 3 : 4}; i++) {
    vec2 X = max(a + f, 0.0);
    float phi = pow(X.x, uN) + pow(X.y, uN) - pow(uRA, uN);
    float dphi = uN * (pow(X.x, uN - 1.0) + pow(X.y, uN - 1.0));
    f -= phi / max(dphi, 1e-4);
  }
  float DA = f;
  
  float DB = -1e4;
  if (uMerge > 0.5 && q.y < uB.y + uB.w + uKs * 2.0) {
    vec2 b = abs(q - (uB.xy + uB.zw * 0.5)) - (uB.zw * 0.5 - uRB);
    float fb = uRB - max(b.x, b.y);
    for (int j = 0; j < ${useLite ? 3 : 4}; j++) {
      vec2 Y = max(b + fb, 0.0);
      float phi = pow(Y.x, uN) + pow(Y.y, uN) - pow(uRB, uN);
      float dphi = uN * (pow(Y.x, uN - 1.0) + pow(Y.y, uN - 1.0));
      fb -= phi / max(dphi, 1e-4);
    }
    DB = fb;
  }
  
  return smax(DA, DB, uKs);
}

float gRot;
`;

    // LITE: спектральный цикл (5 тапов) для мобилок
    const FS_LITE = FS_COMMON + `
vec2 off(vec3 n, float ior, float th){
  vec3 r = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / ior);
  return r.xy / -r.z * th;
}

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 q = vec2(fc.x, uCanvas.y * uDpr - fc.y) / uDpr - uOrigin;
  gRot = 6.2831853 * fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));
  
  float D = fldM(q);
  
  // Градиент через разность (2 вызова вместо 4)
  vec2 g = vec2(fldM(q + vec2(1., 0.)) - D, fldM(q + vec2(0., 1.)) - D);
  g /= max(length(g), 1e-4);
  
  vec2 hs = uA.zw * 0.5;
  float depth = smax(-sdBox(q - (uA.xy + uA.zw * 0.5), uA.zw * 0.5, uRA),
                     (uMerge > 0.5 ? -sdBox(q - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB) : -1e4), uKs);
  
  float lim = max(min(hs.x, hs.y) - uRA, 0.25 * min(hs.x, hs.y));
  float fade = 1.0 - smoothstep(0.55 * lim, lim, D);
  float fadeD = 1.0 - smoothstep(0.9 * lim, 1.5 * lim, D);
  
  float uKl = mix(uK, uKB, smoothstep(-uKs, uKs, 0.0));
  float BEZEL = 70.0 * uKl;
  float THICK = 50.0 * uKl;
  float BMAX = 4.7 * uKl;
  float BZONE = 120.0 * uKl;
  float DTHICK = 70.0 * uKl;
  float IOR = 1.45;
  float DISP = 0.08;
  float DZONE = 340.0 * uKl;
  float RZONE = 138.0 * uKl;
  
  float t = D / BEZEL;
  float slope = (t < 1.0 ? 0.9 * dprof(t) : 0.0) * fade;
  vec3 n = normalize(vec3(g * slope, 1.0));
  
  float tD = D / DZONE;
  vec3 nD = normalize(vec3(g * (tD < 1.0 ? 0.9 * dprof(tD) : 0.0) * fadeD, 1.0));
  
  float tR = D / RZONE;
  float sR = (tR < 1.0 ? 0.9 * dprof(tR) : 0.0) * fade;
  
  float bk = 1.0 - smoothstep(0.0, min(BZONE, lim), D);
  float low = smoothstep(uSize.y * 0.6, uSize.y, q.y);
  
  // FROST: базовый блюр по всему стеклу (масштабируется для малых фигур)
  float FROST_k = uFrost * mix(0.5, 1.0, clamp(uKl, 0.0, 1.0));
  float rad = FROST_k + BMAX * bk * bk + 8.0 * low * low;
  
  vec2 oG = off(n, IOR, THICK);
  vec2 oR = oG + off(nD, IOR - DISP, DTHICK) - off(nD, IOR, DTHICK);
  vec2 oB = oG + off(nD, IOR + DISP, DTHICK) - off(nD, IOR, DTHICK);
  
  // Ранний выход: если нет искажения, одна выборка
  vec3 col;
  if (slope < 1e-3 && rad < 0.3) {
    col = texture2D(uTex, (uOff + q) / uHero).rgb;
  } else {
    // Спектральный цикл: 5 тапов вместо 36
    const int N = 5;
    vec3 acc = vec3(0.0);
    vec3 ws = vec3(0.0);
    
    for (int i = 0; i < N; i++) {
      float tt = float(i) / float(N - 1);
      vec3 wt = clamp(vec3(1.0 - 2.0 * tt, 1.0 - abs(2.0 * tt - 1.0), 2.0 * tt - 1.0), 0.0, 1.0);
      vec2 ofs = mix(oR, oB, tt);
      
      // Jitter для мягкости кромки + frost дизеринг
      float a = gRot + float(i) * 2.39996;
      vec2 jitter = vec2(cos(a), sin(a)) * rad * 0.5;
      
      acc += wt * texture2D(uTex, (uOff + q + ofs + jitter) / uHero).rgb;
      ws += wt;
    }
    col = acc / ws;
  }
  
  vec2 L = normalize(vec2(-0.55, -0.83));
  float rim = 1.0 - 1.0 / sqrt(1.0 + sR * sR);
  float spec = rim * (0.3 + 0.7 * max(dot(g, L), 0.0) + 0.35 * max(dot(g, -L), 0.0));
  float line = 1.0 - smoothstep(0.0, 1.4, depth);
  
  col = mix(col, uTint, uTintA);
  col += (spec + 0.12 * line) * uRim * uRimCol;
  
  // Grain для дизеринга (до premultiplied alpha)
  col += (hash(gl_FragCoord.xy) - 0.5) * uGrain;
  
  float a = clamp(0.5 + depth * uDpr, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}
`;

    // FULL: оригинальный blur (36 texture2D) для desktop
    const FS_FULL = FS_COMMON + `
vec2 off(vec3 n, float ior, float th){
  vec3 r = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / ior);
  return r.xy / -r.z * th;
}

float fld(vec2 q){
  vec2 a = abs(q - (uA.xy + uA.zw * 0.5)) - (uA.zw * 0.5 - uRA);
  float f = uRA - max(a.x, a.y);
  for (int i = 0; i < 4; i++) {
    vec2 X = max(a + f, 0.0);
    float phi = pow(X.x, uN) + pow(X.y, uN) - pow(uRA, uN);
    float dphi = uN * (pow(X.x, uN - 1.0) + pow(X.y, uN - 1.0));
    f -= phi / max(dphi, 1e-4);
  }
  return f;
}

float fldTab(vec2 q){
  vec2 b = abs(q - (uB.xy + uB.zw * 0.5)) - (uB.zw * 0.5 - uRB);
  float fb = uRB - max(b.x, b.y);
  for (int j = 0; j < 4; j++) {
    vec2 Y = max(b + fb, 0.0);
    float phi = pow(Y.x, uN) + pow(Y.y, uN) - pow(uRB, uN);
    float dphi = uN * (pow(Y.x, uN - 1.0) + pow(Y.y, uN - 1.0));
    fb -= phi / max(dphi, 1e-4);
  }
  return fb;
}

vec3 blurCh(vec2 p, vec2 ofs, float rad){
  const int N = 12;
  vec3 s = vec3(0.0);
  for (int i = 0; i < N; i++){
    float a = gRot + float(i) * 0.52359;
    vec2 d = vec2(cos(a), sin(a)) * rad;
    s += texture2D(uTex, (uOff + p + ofs + d) / uHero).rgb;
  }
  return s / float(N);
}

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 q = vec2(fc.x, uCanvas.y * uDpr - fc.y) / uDpr - uOrigin;
  gRot = 6.2831853 * fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));
  
  float DA = fld(q);
  float DB = -1e4;
  if (uMerge > 0.5 && q.y < uB.y + uB.w + uKs * 2.0) {
    DB = fldTab(q);
  }
  
  float D = smax(DA, DB, uKs);
  
  // Градиент классический (4 вызова)
  vec2 g = vec2(fld(q + vec2(1., 0.)) - fld(q - vec2(1., 0.)),
                fld(q + vec2(0., 1.)) - fld(q - vec2(0., 1.))) * 0.5;
  g /= max(length(g), 1e-4);
  
  vec2 hs = uA.zw * 0.5;
  float depth = smax(-sdBox(q - (uA.xy + uA.zw * 0.5), uA.zw * 0.5, uRA),
                     (uMerge > 0.5 ? -sdBox(q - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB) : -1e4), uKs);
  
  float lim = max(min(hs.x, hs.y) - uRA, 0.25 * min(hs.x, hs.y));
  float fade = 1.0 - smoothstep(0.55 * lim, lim, D);
  float fadeD = 1.0 - smoothstep(0.9 * lim, 1.5 * lim, D);
  
  float uKl = mix(uK, uKB, smoothstep(-uKs, uKs, 0.0));
  float BEZEL = 70.0 * uKl;
  float THICK = 50.0 * uKl;
  float BMAX = 4.7 * uKl;
  float BZONE = 120.0 * uKl;
  float DTHICK = 70.0 * uKl;
  float IOR = 1.45;
  float DISP = 0.08;
  float DZONE = 340.0 * uKl;
  float RZONE = 138.0 * uKl;
  
  float t = D / BEZEL;
  float slope = (t < 1.0 ? 0.9 * dprof(t) : 0.0) * fade;
  vec3 n = normalize(vec3(g * slope, 1.0));
  
  float tD = D / DZONE;
  vec3 nD = normalize(vec3(g * (tD < 1.0 ? 0.9 * dprof(tD) : 0.0) * fadeD, 1.0));
  
  float tR = D / RZONE;
  float sR = (tR < 1.0 ? 0.9 * dprof(tR) : 0.0) * fade;
  
  float bk = 1.0 - smoothstep(0.0, min(BZONE, lim), D);
  float low = smoothstep(uSize.y * 0.6, uSize.y, q.y);
  
  // FROST: базовый блюр по всему стеклу (масштабируется для малых фигур)
  float FROST_k = uFrost * mix(0.5, 1.0, clamp(uKl, 0.0, 1.0));
  float rad = FROST_k + BMAX * bk * bk + 8.0 * low * low;
  
  vec2 oG = off(n, IOR, THICK);
  vec2 oR = oG + off(nD, IOR - DISP, DTHICK) - off(nD, IOR, DTHICK);
  vec2 oB = oG + off(nD, IOR + DISP, DTHICK) - off(nD, IOR, DTHICK);
  
  // Desktop: 3 канала × 12 сэмплов = 36 texture2D
  vec3 col = vec3(
    blurCh(q, oR, rad).r,
    blurCh(q, oG, rad).g,
    blurCh(q, oB, rad).b
  );
  
  vec2 L = normalize(vec2(-0.55, -0.83));
  float rim = 1.0 - 1.0 / sqrt(1.0 + sR * sR);
  float spec = rim * (0.3 + 0.7 * max(dot(g, L), 0.0) + 0.35 * max(dot(g, -L), 0.0));
  float line = 1.0 - smoothstep(0.0, 1.4, depth);
  
  col = mix(col, uTint, uTintA);
  col += (spec + 0.12 * line) * uRim * uRimCol;
  
  // Grain для дизеринга (до premultiplied alpha)
  col += (hash(gl_FragCoord.xy) - 0.5) * uGrain;
  
  float a = clamp(0.5 + depth * uDpr, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}
`;

    // ═══ КОМПИЛЯЦИЯ ШЕЙДЕРОВ ═══
    function compileShader(type, code) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('[glass.js] Shader error:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    }
    
    const vs = compileShader(gl.VERTEX_SHADER, VS);
    const fs = compileShader(gl.FRAGMENT_SHADER, useLite ? FS_LITE : FS_FULL);
    
    if (!vs || !fs) {
      console.error('[glass.js] Shader compilation failed');
      canvas.style.display = 'none';
      return { render(){}, start(){}, stop(){}, destroy(){}, markDirty(){} };
    }
    
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[glass.js] Link error:', gl.getProgramInfoLog(prog));
      canvas.style.display = 'none';
      return { render(){}, start(){}, stop(){}, destroy(){}, markDirty(){} };
    }
    
    console.log('[glass.js] Shader compiled & linked', { useLite });
    
    gl.useProgram(prog);
    
    // Quad buffer
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    
    // Uniforms
    const u = {};
    ['uTex','uSize','uOff','uHero','uOrigin','uCanvas','uDpr','uRadius','uTint','uTintA','uRim','uRimCol','uN','uK','uA','uB','uRA','uRB','uMerge','uKs','uKB','uFrost','uGrain'].forEach(k => {
      u[k] = gl.getUniformLocation(prog, k);
    });
    
    // Texture
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u.uTex, 0);
    
    const SQ = !!(window.CSS && CSS.supports && CSS.supports('corner-shape', 'squircle'));
    
    let raf = 0, live = false, dirty = true;
    let observer = null;
    let resizeObs = null;
    let shapeObservers = [];
    let lastW = 0, lastH = 0, lastDpr = 0;
    
    function isLight() {
      return document.body.classList.contains('theme-light');
    }
    
    function render() {
      if (!live || !dirty) return;
      
      const source = getSource ? getSource() : null;
      if (!source) return;
      
      dirty = false;
      
      if (onUpdate) onUpdate();
      
      const sr = section.getBoundingClientRect();
      const baseDpr = devicePixelRatio || 1;
      const maxDpr = isMobile ? (FORCE_DPR || 1.5) : 2;
      const dpr = Math.min(baseDpr, maxDpr);
      
      const w = Math.round(sr.width * dpr);
      const h = Math.round(sr.height * dpr);
      
      // Изменяем размер только при реальном изменении
      if (w !== lastW || h !== lastH || dpr !== lastDpr) {
        canvas.width = w;
        canvas.height = h;
        lastW = w;
        lastH = h;
        lastDpr = dpr;
      }
      
      gl.viewport(0, 0, w, h);
      
      gl.uniform2f(u.uHero, sr.width, sr.height);
      gl.uniform2f(u.uCanvas, sr.width, sr.height);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform1f(u.uN, SQ ? 4.0 : 2.0);
      
      const light = isLight();
      
      // Применяем GLASS_TUNE с поддержкой URL-флагов
      const tune = light ? GLASS_TUNE.light : GLASS_TUNE.dark;
      const tint = tune.tint;
      const tintA = TUNE_TINT !== null ? TUNE_TINT : tune.tintA;
      const grain = TUNE_GRAIN !== null ? TUNE_GRAIN : tune.grain;
      
      // Определяем frost: hero или casesContact (нужно передать извне через опции)
      const isHero = section.id === 'hero' || section.classList.contains('hero');
      const frostBase = isHero ? GLASS_TUNE.frost.hero : GLASS_TUNE.frost.casesContact;
      const frost = TUNE_FROST !== null ? TUNE_FROST : (isMobile ? frostBase.mobile : frostBase.desktop);
      
      gl.uniform3f(u.uTint, tint[0], tint[1], tint[2]);
      gl.uniform1f(u.uTintA, tintA);
      gl.uniform1f(u.uFrost, frost);
      gl.uniform1f(u.uGrain, grain);
      
      gl.uniform1f(u.uRim, light ? 0.135 : 0.09);
      gl.uniform3f(u.uRimCol, light ? 1.0 : 0.45, 1.0, light ? 1.0 : 0.62);
      
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      
      const shapes = getShapes ? getShapes() : [];
      
      for (const shape of shapes) {
        if (!shape.el) continue;
        
        const panelRect = shape.el.getBoundingClientRect();
        let bbox, panelRelative, tabRelative = null, radiusPanel, radiusTab = 0, isMerge = false;
        
        if (shape.merge && shape.merge.getBoundingClientRect) {
          // Объединённая фигура: панель + активный таб
          isMerge = true;
          
          const tabRect = shape.merge.getBoundingClientRect();
          const panelRadius = parseFloat(getComputedStyle(shape.el).borderTopLeftRadius) || 0;
          
          // Local estimate of uK for ov calculation (before const uKpanel below)
          const kEst = Math.max(0.12, Math.min(1.0, Math.min(panelRect.width, panelRect.height) / 360));
          
          // Desktop: simple overlap; Mobile: extended overlap beyond refraction zone
          const isMobile = window.matchMedia('(max-width: 860px)').matches;
          const ov = isMobile 
            ? Math.min(
                Math.max(panelRadius * 1.5, 160 * kEst),
                Math.max(0, panelRect.bottom - tabRect.bottom)
              )
            : panelRadius * 1.5;
          
          // Продлеваем таб вниз
          const tabExt = {
            left: tabRect.left,
            top: tabRect.top,
            width: tabRect.width,
            height: tabRect.height + ov,
            right: tabRect.right,
            bottom: tabRect.bottom + ov
          };
          
          // bbox = объединение panelRect и tabExt
          bbox = {
            left: Math.min(panelRect.left, tabExt.left),
            top: Math.min(panelRect.top, tabExt.top),
            right: Math.max(panelRect.right, tabExt.right),
            bottom: Math.max(panelRect.bottom, tabExt.bottom)
          };
          bbox.width = bbox.right - bbox.left;
          bbox.height = bbox.bottom - bbox.top;
          
          // Позиции внутри bbox
          panelRelative = {
            x: panelRect.left - bbox.left,
            y: panelRect.top - bbox.top,
            w: panelRect.width,
            h: panelRect.height
          };
          
          tabRelative = {
            x: tabExt.left - bbox.left,
            y: tabExt.top - bbox.top,
            w: tabExt.width,
            h: tabExt.height
          };
          
          radiusPanel = Math.min(panelRadius, Math.min(panelRect.width, panelRect.height) / 2);
          
          const tabStyle = getComputedStyle(shape.merge);
          let tabRadius = parseFloat(tabStyle.borderTopLeftRadius) || 0;
          // Ограничиваем по исходной высоте 44px (до продления)
          tabRadius = Math.min(tabRadius, 44 / 2, tabRect.width / 2);
          radiusTab = tabRadius;
          
        } else {
          // Одиночная фигура (без merge) — работает как раньше
          bbox = panelRect;
          panelRelative = { x: 0, y: 0, w: panelRect.width, h: panelRect.height };
          const r = parseFloat(getComputedStyle(shape.el).borderTopLeftRadius) || 0;
          radiusPanel = Math.min(r, Math.min(panelRect.width, panelRect.height) / 2);
        }
        
        const sx = bbox.left - sr.left;
        const sy = bbox.top - sr.top;
        const sw = bbox.width;
        const sh = bbox.height;
        
        if (sw <= 0 || sh <= 0) continue;
        
        const REF = 360;
        const uKpanel = Math.max(0.12, Math.min(1.0, Math.min(panelRect.width, panelRect.height) / REF));
        const uKtab = uKpanel; // Таб использует ту же оптику, что и панель
        const uKs = 12; // Базовое сглаживание
        
        gl.viewport(
          Math.round(sx * dpr), 
          Math.round((sr.height - sy - sh) * dpr), 
          Math.round(sw * dpr), 
          Math.round(sh * dpr)
        );
        
        gl.scissor(
          Math.round(sx * dpr), 
          Math.round((sr.height - sy - sh) * dpr), 
          Math.round(sw * dpr), 
          Math.round(sh * dpr)
        );
        gl.enable(gl.SCISSOR_TEST);
        
        gl.uniform2f(u.uSize, sw, sh);
        gl.uniform2f(u.uOff, sx, sy);
        gl.uniform2f(u.uOrigin, sx, sy);
        gl.uniform1f(u.uK, uKpanel);
        gl.uniform1f(u.uKB, uKtab);
        gl.uniform1f(u.uKs, uKs);
        
        // uA = панель внутри bbox
        gl.uniform4f(u.uA, panelRelative.x, panelRelative.y, panelRelative.w, panelRelative.h);
        gl.uniform1f(u.uRA, radiusPanel);
        
        if (isMerge && tabRelative) {
          gl.uniform1f(u.uMerge, 1.0);
          gl.uniform4f(u.uB, tabRelative.x, tabRelative.y, tabRelative.w, tabRelative.h);
          gl.uniform1f(u.uRB, radiusTab);
        } else {
          gl.uniform1f(u.uMerge, 0.0);
          gl.uniform4f(u.uB, 0, 0, 0, 0);
          gl.uniform1f(u.uRB, 0);
        }
        
        // Обратная совместимость: старые uniform для фигур без merge
        gl.uniform1f(u.uRadius, radiusPanel);
        
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        
        gl.disable(gl.SCISSOR_TEST);
      }
    }
    
    function start() {
      if (live) return;
      live = true;
      dirty = true;
      
      // IntersectionObserver
      if ('IntersectionObserver' in window && !observer) {
        observer = new IntersectionObserver(entries => {
          if (entries[0].isIntersecting) {
            dirty = true;
            render();
          }
        }, { rootMargin: '100px' });
        observer.observe(section);
      }
      
      // ResizeObserver для секции
      if ('ResizeObserver' in window && !resizeObs) {
        resizeObs = new ResizeObserver(() => {
          dirty = true;
          render();
        });
        resizeObs.observe(section);
      }
      
      // ResizeObserver для каждой формы и merge
      const shapes = getShapes ? getShapes() : [];
      shapes.forEach(shape => {
        if (!shape.el || shapeObservers.some(o => o.el === shape.el)) return;
        
        const obs = new ResizeObserver(() => {
          dirty = true;
          render();
        });
        obs.observe(shape.el);
        shapeObservers.push({ el: shape.el, obs });
        
        // Наблюдаем за merge, если есть
        if (shape.merge && shape.merge.getBoundingClientRect) {
          const obsM = new ResizeObserver(() => {
            dirty = true;
            render();
          });
          obsM.observe(shape.merge);
          shapeObservers.push({ el: shape.merge, obs: obsM });
        }
      });
      
      render();
    }
    
    function stop() {
      live = false;
    }
    
    function markDirty() {
      dirty = true;
      if (live) render();
    }
    
    function destroy() {
      stop();
      
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      
      if (resizeObs) {
        resizeObs.disconnect();
        resizeObs = null;
      }
      
      shapeObservers.forEach(o => o.obs.disconnect());
      shapeObservers = [];
      
      unregContext(gl);
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
    
    // Theme observer
    new MutationObserver(() => {
      markDirty();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    
    // Context lost/restored
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      console.warn('[glass.js] Context lost');
    });
    
    canvas.addEventListener('webglcontextrestored', () => {
      console.log('[glass.js] Context restored');
      markDirty();
    });
    
    return { render, start, stop, destroy, markDirty };
  };
  
  // Debug overlay
  if (window.location.search.includes('glassdebug=1')) {
    const dbg = document.createElement('div');
    dbg.style.cssText = 'position:fixed;top:10px;right:10px;background:rgba(0,0,0,0.8);color:#0f0;padding:8px;font:10px monospace;z-index:999999;';
    document.body.appendChild(dbg);
    
    setInterval(() => {
      dbg.textContent = `Glass contexts: ${__registry.length}/${MAX_CONTEXTS}`;
    }, 100);
  }
  
})();
