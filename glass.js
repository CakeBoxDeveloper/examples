/* ═══════════════════════════════════════════════════════════════
   glass.js — единый WebGL-модуль жидкого стекла (Hero + Cases + Contact)

   Два визуально идентичных пути рендера:
   - 'high'     : ПК, iPhone/iOS, флагманы Android (полный 12-tap RGB/канал + zero-pow SDF + пропуск лишних выборок в центре)
   - 'fast-fbo' : слабые/средние мобильные GPU (2-проходная FBO-пирамида размытия 1/2 + 1/4 + полная дисперсия Снелла без зернистой ряби)

   Экспортирует:
   - window.EdelGlassCore  { getTier, isIOS, onTierChange, reportFrameMs }
   - window.createHeroGlass({ canvas, getSource, hero, chat })
   - window.createGlassLayer({ section, getSource, getShapes, onUpdate })
═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const GLASS_TUNE = {
    dark: {
      tint: [0.045, 0.150, 0.085],
      tintA: 0.34,
      grain: 0.012
    },
    light: {
      tint: [0.72, 0.74, 0.78],
      tintA: 0.38,
      grain: 0.010
    },
    heroDark: {
      tint: [0.02, 0.06, 0.04],
      tintA: 0.30,
      rim: 0.09,
      rimCol: [0.45, 1.0, 0.62],
      grain: 0.0
    },
    heroLight: {
      tint: [0.95, 0.96, 0.98],
      tintA: 0.22,
      rim: 0.135,
      rimCol: [1.0, 1.0, 1.0],
      grain: 0.0
    },
    frost: {
      hero: { desktop: 0.0, mobile: 0.0 },
      casesContact: { desktop: 1.0, mobile: 1.5 }
    }
  };

  const params = new URLSearchParams(location.search);
  const FORCE_LITE = params.has('glite') ? params.get('glite') === '1' : null;
  const FORCE_DPR = params.has('gdpr') ? parseFloat(params.get('gdpr')) : null;
  const TUNE_TINT = params.has('gtint') ? parseFloat(params.get('gtint')) : null;
  const TUNE_FROST = params.has('gfrost') ? parseFloat(params.get('gfrost')) : null;
  const TUNE_GRAIN = params.has('ggrain') ? parseFloat(params.get('ggrain')) : null;

  const SQ = !!(window.CSS && CSS.supports && CSS.supports('corner-shape', 'squircle'));

  // ═══════════════════════════════════════════════════════════════
  // DEVICE TIER & RUNTIME ADAPTIVE DEGRADE
  // ═══════════════════════════════════════════════════════════════
  const WEAK_GPU_RE = /Adreno \(TM\) ?([2-5]\d\d|6[0-2]\d)|Mali-G(3\d|5\d|6[0-8]|7[126])|Mali-(4\d\d|T\d+)|PowerVR|SwiftShader|llvmpipe|Software|Basic/i;

  function isIOSDevice() {
    const ua = navigator.userAgent || '';
    const plt = navigator.platform || '';
    if (/iPhone|iPad|iPod/i.test(ua)) return true;
    if (/Macintosh|MacIntel/i.test(plt) && navigator.maxTouchPoints > 1) return true;
    return false;
  }

  function probeGPU(existingGl) {
    try {
      let gl = existingGl;
      let temp = null;
      if (!gl) {
        temp = document.createElement('canvas');
        gl = temp.getContext('webgl') || temp.getContext('experimental-webgl');
      }
      if (!gl) return '';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
      if (temp) {
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
      return r;
    } catch (e) {
      return '';
    }
  }

  let cachedTier = null;
  let cachedGpu = null;
  const tierListeners = [];

  function detectInitialTier(existingGl) {
    if (FORCE_LITE === true) return 'fast-fbo';
    if (FORCE_LITE === false) return 'high';

    const isMobile = window.innerWidth <= 860;
    if (!isMobile) return 'high';

    const nav = navigator;
    const conn = nav.connection || {};
    if (conn.saveData) return 'fast-fbo';

    // iOS (iPhone 16 и др.): по умолчанию high
    if (isIOSDevice()) return 'high';

    if (cachedGpu === null) cachedGpu = probeGPU(existingGl);
    if (cachedGpu && WEAK_GPU_RE.test(cachedGpu)) return 'fast-fbo';

    if (nav.deviceMemory && nav.deviceMemory <= 4) return 'fast-fbo';
    const hc = nav.hardwareConcurrency || 0;
    if (hc && hc <= 4 && (!nav.deviceMemory || nav.deviceMemory <= 6)) return 'fast-fbo';

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'fast-fbo';
    }
    return 'high';
  }

  function getTier(existingGl) {
    if (!cachedTier) cachedTier = detectInitialTier(existingGl);
    return cachedTier;
  }

  function downgradeTier(reason) {
    if (FORCE_LITE === false || window.innerWidth > 860) return;
    if (cachedTier === 'fast-fbo') return;
    cachedTier = 'fast-fbo';
    console.info('[glass] auto-tier -> fast-fbo (' + reason + ')');
    tierListeners.slice().forEach(function (cb) {
      try { cb(cachedTier); } catch (e) {}
    });
    window.dispatchEvent(new CustomEvent('edel:glasstier', { detail: { tier: cachedTier } }));
  }

  let slowRenderCount = 0;
  function reportFrameMs(ms) {
    if (cachedTier !== 'high' || window.innerWidth > 860 || FORCE_LITE === false) return;
    if (ms > 18) {
      slowRenderCount++;
      if (slowRenderCount >= 18) downgradeTier('slow gpu frame ' + ms.toFixed(1) + 'ms');
    } else if (slowRenderCount > 0) {
      slowRenderCount--;
    }
  }

  let rafMonStarted = false;
  function startMobileFrameMonitor() {
    if (rafMonStarted) return;
    if (getTier() !== 'high' || window.innerWidth > 860 || FORCE_LITE === false) return;
    rafMonStarted = true;

    let rafId = 0;
    let prev = 0;
    let winStart = 0;
    let warmup = 5;
    let cleanWindows = 0;
    let badWindows = 0;
    let samples = [];
    const ios = isIOSDevice();

    function stopMon() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      document.removeEventListener('visibilitychange', onVis);
    }

    function onVis() {
      prev = 0;
      winStart = 0;
      warmup = 5;
      samples = [];
      if (document.visibilityState === 'visible' && !rafId && getTier() === 'high' && cleanWindows < 3) {
        rafId = requestAnimationFrame(tick);
      } else if (document.visibilityState !== 'visible' && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function tick(now) {
      rafId = 0;
      if (getTier() !== 'high' || window.innerWidth > 860 || FORCE_LITE === false) {
        stopMon();
        return;
      }
      if (document.visibilityState !== 'visible') return;

      if (warmup > 0) {
        warmup--;
        prev = now;
        winStart = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (prev > 0) {
        const dt = now - prev;
        if (dt > 0 && dt < 250) samples.push(dt);
      }
      prev = now;

      if (now - winStart >= 1000) {
        if (samples.length >= 10) {
          samples.sort(function (a, b) { return a - b; });
          const median = samples[Math.floor(samples.length * 0.5)];
          const p90 = samples[Math.floor(samples.length * 0.9)];
          // Ignore 30Hz Low Power Mode on iOS (~33.3ms interval)
          const isLowPower30Hz = ios && median >= 28 && median <= 37 && p90 <= 42;
          if (!isLowPower30Hz && p90 > 40) {
            badWindows++;
            cleanWindows = 0;
            if (badWindows >= 2) {
              downgradeTier('mobile raf p90 ' + p90.toFixed(1) + 'ms');
              stopMon();
              return;
            }
          } else {
            cleanWindows++;
            if (badWindows > 0) badWindows--;
          }
        } else {
          cleanWindows++;
        }
        samples = [];
        winStart = now;
        if (cleanWindows >= 3) {
          stopMon();
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    document.addEventListener('visibilitychange', onVis);
    if (document.visibilityState === 'visible') {
      rafId = requestAnimationFrame(tick);
    }
  }

  window.EdelGlassCore = {
    getTier: getTier,
    isIOS: isIOSDevice,
    onTierChange: function (cb) { tierListeners.push(cb); },
    reportFrameMs: reportFrameMs,
    downgrade: downgradeTier
  };

  // ═══════════════════════════════════════════════════════════════
  // SHARED GLSL HELPERS (zero-pow superellipse + fast SDF)
  // ═══════════════════════════════════════════════════════════════
  const VS_FULLSCREEN = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const VS_FBO = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.,1.);}';

  // 4-tap tent downsample (uTex -> FBO_H at 1/2 res)
  const FS_DOWNSAMPLE_HALF = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uTexel;
varying vec2 vUv;
void main(){
  vec2 d = uTexel * 0.75;
  vec3 c = texture2D(uTex, vUv + vec2(-d.x, -d.y)).rgb
         + texture2D(uTex, vUv + vec2( d.x, -d.y)).rgb
         + texture2D(uTex, vUv + vec2(-d.x,  d.y)).rgb
         + texture2D(uTex, vUv + vec2( d.x,  d.y)).rgb;
  gl_FragColor = vec4(c * 0.25, 1.0);
}`;

  // Separable 5-tap Gaussian (1/2 -> 1/4 temp -> 1/4 blurred)
  const FS_GAUSS5 = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uDir;
varying vec2 vUv;
void main(){
  vec3 c = texture2D(uTex, vUv).rgb * 0.36;
  c += (texture2D(uTex, vUv + uDir * 1.4).rgb + texture2D(uTex, vUv - uDir * 1.4).rgb) * 0.24;
  c += (texture2D(uTex, vUv + uDir * 3.0).rgb + texture2D(uTex, vUv - uDir * 3.0).rgb) * 0.08;
  gl_FragColor = vec4(c, 1.0);
}`;

  const GLSL_SDF_LIB = `
float pown(float x, float n){
  if (n > 3.5) { float x2 = x * x; return x2 * x2; }
  if (n > 1.5 && n < 2.5) return x * x;
  return pow(x, n);
}
vec2 pownm1(vec2 v, float n){
  if (n > 3.5) return v * v * v;
  if (n > 1.5 && n < 2.5) return v;
  return pow(v, vec2(n - 1.0));
}
float pownm1s(float v, float n){
  if (n > 3.5) return v * v * v;
  if (n > 1.5 && n < 2.5) return v;
  return pow(v, n - 1.0);
}
float rootn(float S, float n){
  if (n > 3.5) return sqrt(sqrt(S));
  if (n > 1.5 && n < 2.5) return sqrt(S);
  return pow(S, 1.0 / n);
}
float hash(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float sdBox(vec2 p, vec2 h, float r, float n){
  vec2 q = abs(p) - h + r;
  vec2 w = max(q, 0.0);
  vec2 wn = vec2(pown(w.x, n), pown(w.y, n));
  float S = wn.x + wn.y;
  if (S < 1e-8) return min(max(q.x, q.y), 0.0) - r;
  float s = rootn(S, n);
  return (s - r) * pownm1s(s, n) / length(pownm1(w, n));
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
vec2 off(vec3 n, float ior, float th){
  vec3 r = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / ior);
  return r.xy / -r.z * th;
}
`;

  function compileShader(gl, type, code, tag) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('[' + tag + '] Shader error:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  function linkProgram(gl, vsSrc, fsSrc, tag) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc, tag);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, tag);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('[' + tag + '] Link error:', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  function createQuadBuffer(gl) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    return buf;
  }

  function createLinearTexture(gl) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // 2-pass blur pyramid builder (shared per GL context when tier === 'fast-fbo')
  function createBlurPyramid(gl, quadBuf) {
    const progHalf = linkProgram(gl, VS_FBO, FS_DOWNSAMPLE_HALF, 'glass-fbo-h');
    const progGauss = linkProgram(gl, VS_FBO, FS_GAUSS5, 'glass-fbo-g');
    if (!progHalf || !progGauss) return null;

    const uHalfTex = gl.getUniformLocation(progHalf, 'uTex');
    const uHalfTexel = gl.getUniformLocation(progHalf, 'uTexel');
    const aHalf = gl.getAttribLocation(progHalf, 'p');

    const uGaussTex = gl.getUniformLocation(progGauss, 'uTex');
    const uGaussDir = gl.getUniformLocation(progGauss, 'uDir');
    const aGauss = gl.getAttribLocation(progGauss, 'p');

    function makeTarget() {
      const tex = createLinearTexture(gl);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex: tex, fb: fb, w: 0, h: 0 };
    }

    const half = makeTarget();
    const qTmp = makeTarget();
    const quarter = makeTarget();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    function ensureSize(t, w, h) {
      if (t.w === w && t.h === h) return;
      t.w = w;
      t.h = h;
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }

    function update(srcTex, srcW, srcH) {
      const hw = Math.max(16, Math.round(srcW * 0.5));
      const hh = Math.max(16, Math.round(srcH * 0.5));
      const qw = Math.max(8, Math.round(srcW * 0.25));
      const qh = Math.max(8, Math.round(srcH * 0.25));

      ensureSize(half, hw, hh);
      ensureSize(qTmp, qw, qh);
      ensureSize(quarter, qw, qh);

      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);

      // Pass 1: srcTex -> half (1/2)
      gl.bindFramebuffer(gl.FRAMEBUFFER, half.fb);
      gl.viewport(0, 0, hw, hh);
      gl.useProgram(progHalf);
      gl.enableVertexAttribArray(aHalf);
      gl.vertexAttribPointer(aHalf, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform1i(uHalfTex, 0);
      gl.uniform2f(uHalfTexel, 1 / hw, 1 / hh);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 2: half -> qTmp (horizontal gauss)
      gl.bindFramebuffer(gl.FRAMEBUFFER, qTmp.fb);
      gl.viewport(0, 0, qw, qh);
      gl.useProgram(progGauss);
      gl.enableVertexAttribArray(aGauss);
      gl.vertexAttribPointer(aGauss, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, half.tex);
      gl.uniform1i(uGaussTex, 0);
      gl.uniform2f(uGaussDir, 1 / hw, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Pass 3: qTmp -> quarter (vertical gauss)
      gl.bindFramebuffer(gl.FRAMEBUFFER, quarter.fb);
      gl.bindTexture(gl.TEXTURE_2D, qTmp.tex);
      gl.uniform2f(uGaussDir, 0, 1 / qh);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    return {
      update: update,
      texHalf: half.tex,
      texQuarter: quarter.tex
    };
  }

  // ═══════════════════════════════════════════════════════════════
  // 1. HERO GLASS (unified shader + tier support + pause offscreen)
  // ═══════════════════════════════════════════════════════════════
  window.createHeroGlass = function ({ canvas, getSource, hero, chat }) {
    if (!canvas || !hero || !chat) return null;

    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { canvas.style.display = 'none'; return null; }

    let tier = getTier(gl);

    function buildHeroFS(useFbo) {
      return `precision highp float;
uniform sampler2D uTex, uTexHalf, uTexQuarter;
uniform vec2 uSize, uOff, uHero;
uniform float uDpr, uRadius, uTintA, uRim, uN, uScale, uFrost, uGrain;
uniform vec3 uTint, uRimCol;
const float BEZEL = 70.0;
const float THICK = 50.0;
const float BMAX = 4.7;
const float BZONE = 120.0;
const float DTHICK = 70.0;
const float IOR = 1.45;
const float DISP = 0.08;
const float DZONE = 340.0;
const float RZONE = 138.0;
${GLSL_SDF_LIB}
float fld(vec2 c, vec2 hs){
  vec2 a = abs(c) - (hs - uRadius);
  float f = uRadius - max(a.x, a.y);
  float rN = pown(uRadius, uN);
  for (int i = 0; i < 4; i++) {
    vec2 X = max(a + f, 0.0);
    float phi = pown(X.x, uN) + pown(X.y, uN) - rN;
    vec2 xm1 = pownm1(X, uN);
    float dphi = uN * (xm1.x + xm1.y);
    f -= phi / max(dphi, 1e-4);
  }
  return f;
}
float gRot;
` + (useFbo ? `
vec3 samplePyramid(vec2 p, float rad){
  vec2 uv = (uOff + p * uScale) / uHero;
  if (rad < 0.2) return texture2D(uTex, uv).rgb;
  if (rad < 2.2) return mix(texture2D(uTex, uv).rgb, texture2D(uTexHalf, uv).rgb, clamp((rad - 0.2) / 2.0, 0.0, 1.0));
  return mix(texture2D(uTexHalf, uv).rgb, texture2D(uTexQuarter, uv).rgb, clamp((rad - 2.2) / 5.5, 0.0, 1.0));
}
` : `
vec3 blurRGB(vec2 p, float rad){
  vec3 s = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float a = fi * 2.39996 + gRot;
    float r = sqrt((fi + 0.5) / 12.0) * rad;
    s += texture2D(uTex, (uOff + (p + vec2(cos(a), sin(a)) * r) * uScale) / uHero).rgb;
  }
  return s / 12.0;
}
float blurCh(vec2 p, float rad, vec3 m){
  float s = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float a = fi * 2.39996 + gRot;
    float r = sqrt((fi + 0.5) / 12.0) * rad;
    s += dot(texture2D(uTex, (uOff + (p + vec2(cos(a), sin(a)) * r) * uScale) / uHero).rgb, m);
  }
  return s / 12.0;
}
`) + `
void main(){
  vec2 q = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  gRot = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec2 hs = uSize * 0.5;
  vec2 c = q - hs;
  float depth = -sdBox(c, hs, uRadius, uN);
  float D = fld(c, hs);
  float lim = min(hs.x, hs.y) - uRadius;
  float fade = 1.0 - smoothstep(0.55 * lim, lim, D);
  float fadeD = 1.0 - smoothstep(0.9 * lim, 1.5 * lim, D);

  float bk = 1.0 - smoothstep(0.0, min(BZONE, lim), D);
  float low = smoothstep(uSize.y * 0.6, uSize.y, q.y);
  float rad = uFrost + BMAX * bk * bk + 8.0 * low * low;

  vec2 oG = vec2(0.0), oR = vec2(0.0), oB = vec2(0.0);
  float spec = 0.0;

  if (D < DZONE && (fade > 0.001 || fadeD > 0.001)) {
    vec2 g = vec2(
      fld(c - vec2(1., 0.), hs) - fld(c + vec2(1., 0.), hs),
      fld(c - vec2(0., 1.), hs) - fld(c + vec2(0., 1.), hs));
    g /= max(length(g), 1e-4);

    float t = D / BEZEL;
    float slope = (t < 1.0 ? 0.9 * dprof(t) : 0.0) * fade;
    vec3 n = normalize(vec3(g * slope, 1.0));

    float tD = D / DZONE;
    vec3 nD = normalize(vec3(g * (tD < 1.0 ? 0.9 * dprof(tD) : 0.0) * fadeD, 1.0));

    float tR = D / RZONE;
    float sR = (tR < 1.0 ? 0.9 * dprof(tR) : 0.0) * fade;

    oG = off(n, IOR, THICK);
    oR = oG + off(nD, IOR - DISP, DTHICK) - off(nD, IOR, DTHICK);
    oB = oG + off(nD, IOR + DISP, DTHICK) - off(nD, IOR, DTHICK);

    vec2 L = normalize(vec2(-0.55, -0.83));
    float rim = 1.0 - 1.0 / sqrt(1.0 + sR * sR);
    spec = rim * (0.3 + 0.7 * max(dot(g, L), 0.0) + 0.35 * max(dot(g, -L), 0.0));
  }

  vec3 col;
  bool noDisp = (abs(oR.x - oB.x) + abs(oR.y - oB.y) + abs(oR.x - oG.x) + abs(oR.y - oG.y)) < 0.15;
` + (useFbo ? `
  if (noDisp) {
    col = samplePyramid(q + oG, rad);
  } else {
    col = vec3(
      samplePyramid(q + oR, rad).r,
      samplePyramid(q + oG, rad).g,
      samplePyramid(q + oB, rad).b
    );
  }
` : `
  if (noDisp) {
    if (rad < 0.25) {
      col = texture2D(uTex, (uOff + (q + oG) * uScale) / uHero).rgb;
    } else {
      col = blurRGB(q + oG, rad);
    }
  } else if (rad < 0.25) {
    col = vec3(
      texture2D(uTex, (uOff + (q + oR) * uScale) / uHero).r,
      texture2D(uTex, (uOff + (q + oG) * uScale) / uHero).g,
      texture2D(uTex, (uOff + (q + oB) * uScale) / uHero).b
    );
  } else {
    col = vec3(
      blurCh(q + oR, rad, vec3(1., 0., 0.)),
      blurCh(q + oG, rad, vec3(0., 1., 0.)),
      blurCh(q + oB, rad, vec3(0., 0., 1.))
    );
  }
`) + `
  float line = 1.0 - smoothstep(0.0, 1.4, depth);
  col = mix(col, uTint, uTintA);
  col += (spec + 0.12 * line) * uRim * uRimCol;
  if (uGrain > 0.0) col += (hash(gl_FragCoord.xy) - 0.5) * uGrain;
  float a = clamp(0.5 + depth * uDpr, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}`;
    }

    const quadBuf = createQuadBuffer(gl);
    const tex = createLinearTexture(gl);
    let pyramid = null;
    let prog = null;
    let aLoc = -1;
    const u = {};

    function compileProgramForTier(t) {
      const useFbo = t === 'fast-fbo';
      if (useFbo && !pyramid) pyramid = createBlurPyramid(gl, quadBuf);
      const p = linkProgram(gl, VS_FULLSCREEN, buildHeroFS(useFbo && !!pyramid), 'hero-glass');
      if (!p) return false;
      prog = p;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      aLoc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(aLoc);
      gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);

      ['uTex', 'uTexHalf', 'uTexQuarter', 'uSize', 'uOff', 'uHero', 'uDpr', 'uRadius', 'uTint', 'uTintA', 'uRim', 'uRimCol', 'uN', 'uScale', 'uFrost', 'uGrain']
        .forEach(function (k) { u[k] = gl.getUniformLocation(prog, k); });

      gl.uniform1i(u.uTex, 0);
      if (u.uTexHalf) gl.uniform1i(u.uTexHalf, 1);
      if (u.uTexQuarter) gl.uniform1i(u.uTexQuarter, 2);
      return true;
    }

    if (!compileProgramForTier(tier)) {
      canvas.style.display = 'none';
      return null;
    }

    let cachedOffX = 0, cachedOffY = 0, cachedHeroW = 1, cachedHeroH = 1;
    let cachedLw = 480, cachedLh = 600, cachedScale = 1, cachedRadius = 40;
    let cachedDpr = 1;
    let uniformsDirty = true;
    let lastDrawTime = 0;

    function layout() {
      const cr = chat.getBoundingClientRect();
      const hr = hero.getBoundingClientRect();
      const lw = chat.offsetWidth || cr.width || 480;
      const lh = chat.offsetHeight || cr.height || 600;
      const s = lw ? cr.width / lw : 1;
      const isMob = window.innerWidth <= 860;
      const maxDpr = isMob ? (FORCE_DPR || (tier === 'fast-fbo' ? 1.15 : 1.5)) : 1.5;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

      const nw = Math.max(1, Math.round(cr.width * dpr));
      const nh = Math.max(1, Math.round(cr.height * dpr));
      if (canvas.width !== nw) canvas.width = nw;
      if (canvas.height !== nh) canvas.height = nh;

      cachedLw = lw;
      cachedLh = lh;
      cachedOffX = cr.left - hr.left;
      cachedOffY = cr.top - hr.top;
      cachedHeroW = Math.max(1, hr.width);
      cachedHeroH = Math.max(1, hr.height);
      cachedScale = s;
      cachedDpr = dpr;
      cachedRadius = parseFloat(getComputedStyle(chat).borderTopLeftRadius) || 40;
      uniformsDirty = true;
    }

    function applyUniforms() {
      gl.useProgram(prog);
      gl.uniform2f(u.uSize, cachedLw, cachedLh);
      gl.uniform2f(u.uOff, cachedOffX, cachedOffY);
      gl.uniform2f(u.uHero, cachedHeroW, cachedHeroH);
      gl.uniform1f(u.uDpr, cachedDpr * cachedScale);
      gl.uniform1f(u.uScale, cachedScale);
      gl.uniform1f(u.uN, SQ ? 4.0 : 2.0);
      gl.uniform1f(u.uRadius, cachedRadius);

      const light = document.body.classList.contains('theme-light');
      const ht = light ? GLASS_TUNE.heroLight : GLASS_TUNE.heroDark;
      gl.uniform3f(u.uTint, ht.tint[0], ht.tint[1], ht.tint[2]);
      gl.uniform1f(u.uTintA, TUNE_TINT !== null ? TUNE_TINT : ht.tintA);
      gl.uniform1f(u.uRim, ht.rim);
      gl.uniform3f(u.uRimCol, ht.rimCol[0], ht.rimCol[1], ht.rimCol[2]);
      gl.uniform1f(u.uFrost, TUNE_FROST !== null ? TUNE_FROST : 0.0);
      gl.uniform1f(u.uGrain, TUNE_GRAIN !== null ? TUNE_GRAIN : ht.grain);
    }

    function drawNow(skipEvent) {
      const bg = getSource ? getSource() : null;
      if (!bg || bg.width === 0 || bg.height === 0) return;

      const tStart = performance.now();
      lastDrawTime = tStart;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bg);

      if (tier === 'fast-fbo' && pyramid) {
        pyramid.update(tex, bg.width, bg.height);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(aLoc);
      gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);

      if (uniformsDirty) {
        applyUniforms();
        uniformsDirty = false;
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (tier === 'fast-fbo' && pyramid) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pyramid.texHalf);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, pyramid.texQuarter);
      }

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (tier === 'high' && window.innerWidth <= 860) {
        reportFrameMs(performance.now() - tStart);
      }
      if (!skipEvent) {
        window.dispatchEvent(new CustomEvent('hero:rendered'));
      }
    }

    layout();
    drawNow(false);

    // Обновление геометрии только при реальных изменениях, а не на каждом кадре
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(function () { layout(); drawNow(false); });
      ro.observe(chat);
      ro.observe(hero);
    }
    window.addEventListener('resize', function () { layout(); drawNow(false); });
    window.addEventListener('orientationchange', function () { layout(); drawNow(false); });
    window.addEventListener('pageshow', function () { layout(); drawNow(false); });
    window.addEventListener('load', function () { layout(); drawNow(false); });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { layout(); drawNow(false); });
    }
    let lastThemeLight = document.body.classList.contains('theme-light');
    new MutationObserver(function () {
      const nextLight = document.body.classList.contains('theme-light');
      if (nextLight === lastThemeLight) return;
      lastThemeLight = nextLight;
      uniformsDirty = true;
      if (performance.now() - lastDrawTime >= 8) {
        drawNow(false);
      } else {
        applyUniforms();
        uniformsDirty = false;
        drawNow(true);
      }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    window.EdelGlassCore.onTierChange(function (newTier) {
      if (newTier === tier) return;
      tier = newTier;
      if (compileProgramForTier(tier)) {
        uniformsDirty = true;
        layout();
        drawNow(false);
      }
    });

    // Синхронизировано с Matrix (matrixCanvas вызывает __heroGlassDraw(true));
    // резервный редкий таймер просыпается ТОЛЬКО если матрица не рисовала >220мс
    let backupTimer = 0;
    function scheduleBackup() {
      if (backupTimer) clearTimeout(backupTimer);
      const visible = (!window.__vis || window.__vis.hero) && document.visibilityState === 'visible';
      if (!visible) return;
      backupTimer = setTimeout(function tickBackup() {
        backupTimer = 0;
        const visNow = (!window.__vis || window.__vis.hero) && document.visibilityState === 'visible';
        if (!visNow) return;
        if (performance.now() - lastDrawTime > 220) {
          drawNow(false);
        }
        backupTimer = setTimeout(tickBackup, 250);
      }, 250);
    }

    function syncVisibility() {
      const visible = (!window.__vis || window.__vis.hero) && document.visibilityState === 'visible';
      if (visible) {
        drawNow(false);
        scheduleBackup();
      } else if (backupTimer) {
        clearTimeout(backupTimer);
        backupTimer = 0;
      }
    }

    window.addEventListener('edel:vis', syncVisibility);
    document.addEventListener('visibilitychange', syncVisibility);
    syncVisibility();
    startMobileFrameMonitor();

    window.__heroGlassLayout = function () { layout(); drawNow(false); };
    window.__heroGlassDraw = function (fromMatrix) { drawNow(!!fromMatrix); };

    return { layout: layout, draw: drawNow };
  };

  // ═══════════════════════════════════════════════════════════════
  // 2. LAYER GLASS (Cases & Contact on mobile)
  // ═══════════════════════════════════════════════════════════════
  const __registry = [];

  window.createGlassLayer = function ({ section, getSource, ensureSource, getShapes, onUpdate }) {
    if (!section) throw new Error('glass.js: section required');

    const isMobile = window.innerWidth <= 860;

    const canvas = document.createElement('canvas');
    canvas.className = 'glass-layer';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;';
    section.style.position = section.style.position || 'relative';
    section.appendChild(canvas);

    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) {
      console.warn('[glass.js] WebGL not supported');
      canvas.style.display = 'none';
      return { render(){}, start(){}, stop(){}, destroy(){}, markDirty(){}, markLayoutDirty(){} };
    }

    __registry.push(gl);
    let tier = getTier(gl);

    function buildLayerFS(useFbo) {
      return `precision highp float;
uniform sampler2D uTex, uTexHalf, uTexQuarter;
uniform vec2 uSize, uOff, uHero, uOrigin, uCanvas;
uniform vec4 uA, uB;
uniform float uDpr, uRadius, uTintA, uRim, uN, uK;
uniform float uRA, uRB, uMerge, uKs, uKB;
uniform float uFrost, uGrain;
uniform vec3 uTint, uRimCol;
${GLSL_SDF_LIB}
float fldRect(vec2 q, vec4 rect, float r){
  vec2 a = abs(q - (rect.xy + rect.zw * 0.5)) - (rect.zw * 0.5 - r);
  float f = r - max(a.x, a.y);
  float rN = pown(r, uN);
  for (int i = 0; i < 4; i++) {
    vec2 X = max(a + f, 0.0);
    float phi = pown(X.x, uN) + pown(X.y, uN) - rN;
    vec2 xm1 = pownm1(X, uN);
    float dphi = uN * (xm1.x + xm1.y);
    f -= phi / max(dphi, 1e-4);
  }
  return f;
}
float fldM(vec2 q){
  float DA = fldRect(q, uA, uRA);
  float DB = -1e4;
  if (uMerge > 0.5 && q.y < uB.y + uB.w + uKs * 2.0 + 2.0) {
    DB = fldRect(q, uB, uRB);
  }
  return smax(DA, DB, uKs);
}
float gRot;
` + (useFbo ? `
vec3 samplePyramid(vec2 p, float rad){
  vec2 uv = (uOff + p) / uHero;
  if (rad < 0.2) return texture2D(uTex, uv).rgb;
  if (rad < 2.2) return mix(texture2D(uTex, uv).rgb, texture2D(uTexHalf, uv).rgb, clamp((rad - 0.2) / 2.0, 0.0, 1.0));
  return mix(texture2D(uTexHalf, uv).rgb, texture2D(uTexQuarter, uv).rgb, clamp((rad - 2.2) / 5.5, 0.0, 1.0));
}
` : `
vec3 blurRGB(vec2 p, float rad){
  vec3 s = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float a = gRot + float(i) * 0.5235988;
    vec2 d = vec2(cos(a), sin(a)) * rad;
    s += texture2D(uTex, (uOff + p + d) / uHero).rgb;
  }
  return s / 12.0;
}
vec3 blurCh(vec2 p, vec2 ofs, float rad){
  vec3 s = vec3(0.0);
  for (int i = 0; i < 12; i++){
    float a = gRot + float(i) * 0.5235988;
    vec2 d = vec2(cos(a), sin(a)) * rad;
    s += texture2D(uTex, (uOff + p + ofs + d) / uHero).rgb;
  }
  return s / 12.0;
}
`) + `
void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 q = vec2(fc.x, uCanvas.y * uDpr - fc.y) / uDpr - uOrigin;
  gRot = 6.2831853 * fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));

  float D = fldM(q);

  vec2 hs = uA.zw * 0.5;
  float depth = smax(-sdBox(q - (uA.xy + uA.zw * 0.5), hs, uRA, uN),
                     (uMerge > 0.5 ? -sdBox(q - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB, uN) : -1e4), uKs);

  float lim = max(min(hs.x, hs.y) - uRA, 0.25 * min(hs.x, hs.y));
  float fade = 1.0 - smoothstep(0.55 * lim, lim, D);
  float fadeD = 1.0 - smoothstep(0.9 * lim, 1.5 * lim, D);

  float uKl = mix(uK, uKB, 0.5);
  float BEZEL = 70.0 * uKl;
  float THICK = 50.0 * uKl;
  float BMAX = 4.7 * uKl;
  float BZONE = 120.0 * uKl;
  float DTHICK = 70.0 * uKl;
  float IOR = 1.45;
  float DISP = 0.08;
  float DZONE = 340.0 * uKl;
  float RZONE = 138.0 * uKl;

  float bk = 1.0 - smoothstep(0.0, min(BZONE, lim), D);
  float low = smoothstep(uSize.y * 0.6, uSize.y, q.y);
  float FROST_k = uFrost * mix(0.5, 1.0, clamp(uKl, 0.0, 1.0));
  float rad = FROST_k + BMAX * bk * bk + 8.0 * low * low;

  vec2 oG = vec2(0.0), oR = vec2(0.0), oB = vec2(0.0);
  float spec = 0.0;

  if (D < DZONE && (fade > 0.001 || fadeD > 0.001)) {
    vec2 g = vec2(
      fldM(q - vec2(1., 0.)) - fldM(q + vec2(1., 0.)),
      fldM(q - vec2(0., 1.)) - fldM(q + vec2(0., 1.))
    );
    g /= max(length(g), 1e-4);

    float t = D / BEZEL;
    float slope = (t < 1.0 ? 0.9 * dprof(t) : 0.0) * fade;
    vec3 n = normalize(vec3(g * slope, 1.0));

    float tD = D / DZONE;
    vec3 nD = normalize(vec3(g * (tD < 1.0 ? 0.9 * dprof(tD) : 0.0) * fadeD, 1.0));

    float tR = D / RZONE;
    float sR = (tR < 1.0 ? 0.9 * dprof(tR) : 0.0) * fade;

    oG = off(n, IOR, THICK);
    oR = oG + off(nD, IOR - DISP, DTHICK) - off(nD, IOR, DTHICK);
    oB = oG + off(nD, IOR + DISP, DTHICK) - off(nD, IOR, DTHICK);

    vec2 L = normalize(vec2(-0.55, -0.83));
    float rim = 1.0 - 1.0 / sqrt(1.0 + sR * sR);
    spec = rim * (0.3 + 0.7 * max(dot(g, L), 0.0) + 0.35 * max(dot(g, -L), 0.0));
  }

  vec3 col;
  bool noDisp = (abs(oR.x - oB.x) + abs(oR.y - oB.y) + abs(oR.x - oG.x) + abs(oR.y - oG.y)) < 0.15;
` + (useFbo ? `
  if (noDisp) {
    col = samplePyramid(q + oG, rad);
  } else {
    col = vec3(
      samplePyramid(q + oR, rad).r,
      samplePyramid(q + oG, rad).g,
      samplePyramid(q + oB, rad).b
    );
  }
` : `
  if (noDisp) {
    if (rad < 0.25) {
      col = texture2D(uTex, (uOff + q + oG) / uHero).rgb;
    } else {
      col = blurRGB(q + oG, rad);
    }
  } else if (rad < 0.25) {
    col = vec3(
      texture2D(uTex, (uOff + q + oR) / uHero).r,
      texture2D(uTex, (uOff + q + oG) / uHero).g,
      texture2D(uTex, (uOff + q + oB) / uHero).b
    );
  } else {
    col = vec3(
      blurCh(q, oR, rad).r,
      blurCh(q, oG, rad).g,
      blurCh(q, oB, rad).b
    );
  }
`) + `
  float line = 1.0 - smoothstep(0.0, 1.4, depth);
  col = mix(col, uTint, uTintA);
  col += (spec + 0.12 * line) * uRim * uRimCol;
  col += (hash(fc) - 0.5) * uGrain;
  float a = clamp(0.5 + depth * uDpr, 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}`;
    }

    const quadBuf = createQuadBuffer(gl);
    const tex = createLinearTexture(gl);
    let pyramid = null;
    let prog = null;
    let aPos = -1;
    const u = {};

    function compileProgramForTier(t) {
      const useFbo = t === 'fast-fbo';
      if (useFbo && !pyramid) pyramid = createBlurPyramid(gl, quadBuf);
      const p = linkProgram(gl, VS_FULLSCREEN, buildLayerFS(useFbo && !!pyramid), 'glass-layer');
      if (!p) return false;
      prog = p;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      aPos = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      ['uTex', 'uTexHalf', 'uTexQuarter', 'uSize', 'uOff', 'uHero', 'uOrigin', 'uCanvas', 'uDpr', 'uRadius', 'uTint', 'uTintA', 'uRim', 'uRimCol', 'uN', 'uK', 'uA', 'uB', 'uRA', 'uRB', 'uMerge', 'uKs', 'uKB', 'uFrost', 'uGrain']
        .forEach(function (k) { u[k] = gl.getUniformLocation(prog, k); });

      gl.uniform1i(u.uTex, 0);
      if (u.uTexHalf) gl.uniform1i(u.uTexHalf, 1);
      if (u.uTexQuarter) gl.uniform1i(u.uTexQuarter, 2);
      return true;
    }

    if (!compileProgramForTier(tier)) {
      canvas.style.display = 'none';
      return { render(){}, start(){}, stop(){}, destroy(){}, markDirty(){}, markLayoutDirty(){} };
    }

    let live = false, dirty = true, layoutDirty = true, sourceDirty = true, texUploaded = false;
    let observer = null;
    let resizeObs = null;
    let shapeObservers = [];
    let lastW = 0, lastH = 0, lastDpr = 0;
    let cachedLayout = null;
    let rafRender = 0;

    function isLight() {
      return document.body.classList.contains('theme-light');
    }

    function measureLayout() {
      const sr = section.getBoundingClientRect();
      const shapes = getShapes ? getShapes() : [];
      const measured = [];

      for (const shape of shapes) {
        if (!shape.el) continue;
        const panelRect = shape.el.getBoundingClientRect();
        let bbox, panelRelative, tabRelative = null, radiusPanel, radiusTab = 0, isMerge = false;

        if (shape.merge && shape.merge.getBoundingClientRect) {
          isMerge = true;
          const tabRect = shape.merge.getBoundingClientRect();
          const panelRadius = parseFloat(getComputedStyle(shape.el).borderTopLeftRadius) || 0;
          const kEst = Math.max(0.12, Math.min(1.0, Math.min(panelRect.width, panelRect.height) / 360));
          const ov = isMobile
            ? Math.min(
                Math.max(panelRadius * 1.5, 160 * kEst),
                Math.max(0, panelRect.bottom - tabRect.bottom)
              )
            : panelRadius * 1.5;

          const tabExt = {
            left: tabRect.left,
            top: tabRect.top,
            width: tabRect.width,
            height: tabRect.height + ov,
            right: tabRect.right,
            bottom: tabRect.bottom + ov
          };
          bbox = {
            left: Math.min(panelRect.left, tabExt.left),
            top: Math.min(panelRect.top, tabExt.top),
            right: Math.max(panelRect.right, tabExt.right),
            bottom: Math.max(panelRect.bottom, tabExt.bottom)
          };
          bbox.width = bbox.right - bbox.left;
          bbox.height = bbox.bottom - bbox.top;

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
          tabRadius = Math.min(tabRadius, 44 / 2, tabRect.width / 2);
          radiusTab = tabRadius;
        } else {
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

        measured.push({
          sx: sx, sy: sy, sw: sw, sh: sh,
          panelRelative: panelRelative,
          tabRelative: tabRelative,
          radiusPanel: radiusPanel,
          radiusTab: radiusTab,
          isMerge: isMerge,
          uKpanel: uKpanel
        });
      }

      cachedLayout = { srW: sr.width, srH: sr.height, shapes: measured };
      layoutDirty = false;
    }

    function render(sourceAlreadyFresh) {
      if (!live || !dirty) return;

      const source = getSource ? getSource() : null;
      if (!source || source.width === 0 || source.height === 0) return;

      dirty = false;
      const tStart = performance.now();
      if (onUpdate) onUpdate();

      if (layoutDirty || !cachedLayout) measureLayout();
      const lay = cachedLayout;
      if (!lay || lay.srW <= 0 || lay.srH <= 0) return;

      const baseDpr = devicePixelRatio || 1;
      const maxDpr = isMobile ? (FORCE_DPR || (tier === 'fast-fbo' ? 1.15 : 1.5)) : 1.5;
      const dpr = Math.min(baseDpr, maxDpr);

      const w = Math.round(lay.srW * dpr);
      const h = Math.round(lay.srH * dpr);
      if (w !== lastW || h !== lastH || dpr !== lastDpr) {
        canvas.width = w;
        canvas.height = h;
        lastW = w;
        lastH = h;
        lastDpr = dpr;
      }

      if (!texUploaded || sourceDirty) {
        if (!sourceAlreadyFresh && ensureSource) ensureSource();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

        if (tier === 'fast-fbo' && pyramid) {
          pyramid.update(tex, source.width, source.height);
        }
        sourceDirty = false;
        texUploaded = true;
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (tier === 'fast-fbo' && pyramid) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pyramid.texHalf);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, pyramid.texQuarter);
      }

      gl.uniform2f(u.uHero, lay.srW, lay.srH);
      gl.uniform2f(u.uCanvas, lay.srW, lay.srH);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform1f(u.uN, SQ ? 4.0 : 2.0);

      const light = isLight();
      const tune = light ? GLASS_TUNE.light : GLASS_TUNE.dark;
      const tintA = TUNE_TINT !== null ? TUNE_TINT : tune.tintA;
      const grain = TUNE_GRAIN !== null ? TUNE_GRAIN : tune.grain;
      const isHero = section.id === 'hero' || section.classList.contains('hero');
      const frostBase = isHero ? GLASS_TUNE.frost.hero : GLASS_TUNE.frost.casesContact;
      const frost = TUNE_FROST !== null ? TUNE_FROST : (isMobile ? frostBase.mobile : frostBase.desktop);

      gl.uniform3f(u.uTint, tune.tint[0], tune.tint[1], tune.tint[2]);
      gl.uniform1f(u.uTintA, tintA);
      gl.uniform1f(u.uFrost, frost);
      gl.uniform1f(u.uGrain, grain);
      gl.uniform1f(u.uRim, light ? 0.135 : 0.09);
      gl.uniform3f(u.uRimCol, light ? 1.0 : 0.45, 1.0, light ? 1.0 : 0.62);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);

      for (const sh of lay.shapes) {
        const vx = Math.round(sh.sx * dpr);
        const vy = Math.round((lay.srH - sh.sy - sh.sh) * dpr);
        const vw = Math.round(sh.sw * dpr);
        const vh = Math.round(sh.sh * dpr);
        if (vw <= 0 || vh <= 0) continue;

        gl.viewport(vx, vy, vw, vh);
        gl.scissor(vx, vy, vw, vh);

        gl.uniform2f(u.uSize, sh.sw, sh.sh);
        gl.uniform2f(u.uOff, sh.sx, sh.sy);
        gl.uniform2f(u.uOrigin, sh.sx, sh.sy);
        gl.uniform1f(u.uK, sh.uKpanel);
        gl.uniform1f(u.uKB, sh.uKpanel);
        gl.uniform1f(u.uKs, 12);

        gl.uniform4f(u.uA, sh.panelRelative.x, sh.panelRelative.y, sh.panelRelative.w, sh.panelRelative.h);
        gl.uniform1f(u.uRA, sh.radiusPanel);

        if (sh.isMerge && sh.tabRelative) {
          gl.uniform1f(u.uMerge, 1.0);
          gl.uniform4f(u.uB, sh.tabRelative.x, sh.tabRelative.y, sh.tabRelative.w, sh.tabRelative.h);
          gl.uniform1f(u.uRB, sh.radiusTab);
        } else {
          gl.uniform1f(u.uMerge, 0.0);
          gl.uniform4f(u.uB, 0, 0, 0, 0);
          gl.uniform1f(u.uRB, 0);
        }

        gl.uniform1f(u.uRadius, sh.radiusPanel);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      gl.disable(gl.SCISSOR_TEST);

      if (tier === 'high' && isMobile) {
        reportFrameMs(performance.now() - tStart);
      }
    }

    function scheduleRender() {
      if (!live || rafRender) return;
      rafRender = requestAnimationFrame(function () {
        rafRender = 0;
        render();
      });
    }

    function start() {
      if (live) return;
      live = true;
      dirty = true;
      layoutDirty = true;

      if ('IntersectionObserver' in window && !observer) {
        observer = new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) {
            dirty = true;
            scheduleRender();
          }
        }, { rootMargin: '20px' });
        observer.observe(section);
      }

      if ('ResizeObserver' in window && !resizeObs) {
        resizeObs = new ResizeObserver(function () {
          layoutDirty = true;
          dirty = true;
          scheduleRender();
        });
        resizeObs.observe(section);
      }

      const shapes = getShapes ? getShapes() : [];
      shapes.forEach(function (shape) {
        if (!shape.el || shapeObservers.some(function (o) { return o.el === shape.el; })) return;
        const obs = new ResizeObserver(function () {
          layoutDirty = true;
          dirty = true;
          scheduleRender();
        });
        obs.observe(shape.el);
        shapeObservers.push({ el: shape.el, obs: obs });

        if (shape.merge && shape.merge.getBoundingClientRect) {
          const obsM = new ResizeObserver(function () {
            layoutDirty = true;
            dirty = true;
            scheduleRender();
          });
          obsM.observe(shape.merge);
          shapeObservers.push({ el: shape.merge, obs: obsM });
        }
      });

      render();
    }

    function stop() {
      live = false;
      if (rafRender) { cancelAnimationFrame(rafRender); rafRender = 0; }
    }

    function markDirty() {
      dirty = true;
      if (live) scheduleRender();
    }

    function markLayoutDirty() {
      layoutDirty = true;
      dirty = true;
      if (live) scheduleRender();
    }

    function syncFromSource() {
      sourceDirty = true;
      dirty = true;
      if (live) {
        if (rafRender) { cancelAnimationFrame(rafRender); rafRender = 0; }
        render(true);
      }
    }

    function destroy() {
      stop();
      if (observer) { observer.disconnect(); observer = null; }
      if (resizeObs) { resizeObs.disconnect(); resizeObs = null; }
      shapeObservers.forEach(function (o) { o.obs.disconnect(); });
      shapeObservers = [];
      const idx = __registry.indexOf(gl);
      if (idx !== -1) __registry.splice(idx, 1);
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    new MutationObserver(function () {
      markDirty();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    window.EdelGlassCore.onTierChange(function (newTier) {
      if (newTier === tier) return;
      tier = newTier;
      if (compileProgramForTier(tier)) {
        layoutDirty = true;
        texUploaded = false;
        sourceDirty = true;
        markDirty();
      }
    });

    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      console.warn('[glass.js] Context lost');
    });

    canvas.addEventListener('webglcontextrestored', function () {
      console.log('[glass.js] Context restored');
      layoutDirty = true;
      texUploaded = false;
      sourceDirty = true;
      markDirty();
    });

    return { render: render, start: start, stop: stop, destroy: destroy, markDirty: markDirty, markLayoutDirty: markLayoutDirty, syncFromSource: syncFromSource };
  };

})();
