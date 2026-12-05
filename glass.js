/* ═══════════════════════════════════════════════════════════════
   glass.js — универсальный WebGL-модуль жидкого стекла
   
   Тот же шейдер, что в hero-чате: SDF → нормаль фаски → refract
   по Снеллу для R/G/B с дисперсией, бликом и тонировкой.
   
   Использование:
   const glass = createGlassLayer({
     container: element,
     source: canvas,
     shapes: [{ x, y, w, h, radius }]
   });
   glass.render(); // один кадр
   glass.destroy(); // очистка
═══════════════════════════════════════════════════════════════ */

const __glassRegistry = {
  contexts: [],
  maxContexts: 3,
  register(gl) {
    this.contexts.push(gl);
    if (this.contexts.length > this.maxContexts) {
      const oldest = this.contexts.shift();
      const ext = oldest.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
  },
  unregister(gl) {
    const idx = this.contexts.indexOf(gl);
    if (idx !== -1) this.contexts.splice(idx, 1);
  }
};

export function createGlassLayer({ container, source, shapes = [] }) {
  if (!container) throw new Error('glass.js: container required');
  
  const canvas = document.createElement('canvas');
  canvas.className = 'glass-gl';
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:10;';
  container.appendChild(canvas);
  
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) {
    console.warn('glass.js: WebGL not supported');
    canvas.style.display = 'none';
    return { render: () => {}, destroy: () => {} };
  }
  
  __glassRegistry.register(gl);
  
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = [
    'precision highp float;',
    'uniform sampler2D uTex;',
    'uniform vec2 uSize, uOff, uHero;',
    'uniform float uDpr, uRadius, uTintA, uRim, uN;',
    'uniform vec3 uTint, uRimCol;',
    'const float BEZEL = 70.0;',
    'const float THICK  = 50.0;',
    'const float BMAX = 4.7;',
    'const float BZONE = 120.0;',
    'const float DTHICK = 70.0;',
    'const float IOR   = 1.45;',
    'const float DISP  = 0.08;',
    'const float DZONE = 340.0;',
    'const float RZONE = 138.0;',
    'float sdBox(vec2 p, vec2 h, float r){',
    '  vec2 q = abs(p) - h + r;',
    '  vec2 w = max(q, 0.0);',
    '  float S = pow(w.x, uN) + pow(w.y, uN);',
    '  if (S < 1e-8) return min(max(q.x, q.y), 0.0) - r;',
    '  float s = pow(S, 1.0 / uN);',
    '  return (s - r) * pow(s, uN - 1.0) / length(pow(w, vec2(uN - 1.0)));',
    '}',
    'float fld(vec2 c, vec2 hs){',
    '  vec2 a = abs(c) - (hs - uRadius);',
    '  float f = uRadius - max(a.x, a.y);',
    '  for (int i = 0; i < 4; i++) {',
    '    vec2 X = max(a + f, 0.0);',
    '    float phi = pow(X.x, uN) + pow(X.y, uN) - pow(uRadius, uN);',
    '    float dphi = uN * (pow(X.x, uN - 1.0) + pow(X.y, uN - 1.0));',
    '    f -= phi / max(dphi, 1e-4);',
    '  }',
    '  return f;',
    '}',
    'float dprof(float t){',
    '  float a = 1.0 - clamp(t, 0.004, 1.0);',
    '  float a3 = a * a * a;',
    '  return pow(1.0 - a3 * a, -0.75) * a3;',
    '}',
    'float gRot;',
    'float blurCh(vec2 p, float rad, vec3 m){',
    '  float s = 0.0;',
    '  for (int i = 0; i < 12; i++) {',
    '    float fi = float(i);',
    '    float a = fi * 2.39996 + gRot;',
    '    float r = sqrt((fi + 0.5) / 12.0) * rad;',
    '    s += dot(texture2D(uTex, (uOff + p + vec2(cos(a), sin(a)) * r) / uHero).rgb, m);',
    '  }',
    '  return s / 12.0;',
    '}',
    'vec2 off(vec3 n, float ior, float th){',
    '  vec3 r = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / ior);',
    '  return r.xy / -r.z * th;',
    '}',
    'void main(){',
    '  vec2 q = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;',
    '  gRot = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));',
    '  vec2 c = q - uSize * 0.5;',
    '  vec2 hs = uSize * 0.5;',
    '  float depth = -sdBox(c, hs, uRadius);',
    '  float D = fld(c, hs);',
    '  vec2 g = vec2(',
    '    fld(c - vec2(1., 0.), hs) - fld(c + vec2(1., 0.), hs),',
    '    fld(c - vec2(0., 1.), hs) - fld(c + vec2(0., 1.), hs));',
    '  g /= max(length(g), 1e-4);',
    '  float lim = min(hs.x, hs.y) - uRadius;',
    '  float fade = 1.0 - smoothstep(0.55 * lim, lim, D);',
    '  float fadeD = 1.0 - smoothstep(0.9 * lim, 1.5 * lim, D);',
    '  float t = D / BEZEL;',
    '  float slope = (t < 1.0 ? 0.9 * dprof(t) : 0.0) * fade;',
    '  vec3 n = normalize(vec3(g * slope, 1.0));',
    '  float tD = D / DZONE;',
    '  vec3 nD = normalize(vec3(g * (tD < 1.0 ? 0.9 * dprof(tD) : 0.0) * fadeD, 1.0));',
    '  float tR = D / RZONE;',
    '  float sR = (tR < 1.0 ? 0.9 * dprof(tR) : 0.0) * fade;',
    '  float bk = 1.0 - smoothstep(0.0, min(BZONE, lim), D);',
    '  float low = smoothstep(uSize.y * 0.6, uSize.y, q.y);',
    '  float rad = BMAX * bk * bk + 8.0 * low * low;',
    '  vec2 oG = off(n, IOR, THICK);',
    '  vec2 oR = oG + off(nD, IOR - DISP, DTHICK) - off(nD, IOR, DTHICK);',
    '  vec2 oB = oG + off(nD, IOR + DISP, DTHICK) - off(nD, IOR, DTHICK);',
    '  vec3 col = vec3(',
    '    blurCh(q + oR, rad, vec3(1., 0., 0.)),',
    '    blurCh(q + oG, rad, vec3(0., 1., 0.)),',
    '    blurCh(q + oB, rad, vec3(0., 0., 1.)));',
    '  vec2 L = normalize(vec2(-0.55, -0.83));',
    '  float rim = 1.0 - 1.0 / sqrt(1.0 + sR * sR);',
    '  float spec = rim * (0.3 + 0.7 * max(dot(g, L), 0.0) + 0.35 * max(dot(g, -L), 0.0));',
    '  float line = 1.0 - smoothstep(0.0, 1.4, depth);',
    '  col = mix(col, uTint, uTintA);',
    '  col += (spec + 0.12 * line) * uRim * uRimCol;',
    '  float a = clamp(0.5 + depth * uDpr, 0.0, 1.0);',
    '  gl_FragColor = vec4(col * a, a);',
    '}'
  ].join('\n');
  
  function sh(type, code) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('glass.js shader error:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  
  const vs = sh(gl.VERTEX_SHADER, VS);
  const fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) {
    canvas.style.display = 'none';
    return { render: () => {}, destroy: () => {} };
  }
  
  const pr = gl.createProgram();
  gl.attachShader(pr, vs);
  gl.attachShader(pr, fs);
  gl.linkProgram(pr);
  gl.useProgram(pr);
  
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  
  const u = {};
  ['uTex', 'uSize', 'uOff', 'uHero', 'uDpr', 'uRadius', 'uTint', 'uTintA', 'uRim', 'uRimCol', 'uN'].forEach(k => {
    u[k] = gl.getUniformLocation(pr, k);
  });
  
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(u.uTex, 0);
  
  const SQ = !!(window.CSS && CSS.supports && CSS.supports('corner-shape', 'squircle'));
  
  function getHeroRect() {
    const hero = document.getElementById('hero');
    if (hero) return hero.getBoundingClientRect();
    return { width: window.innerWidth, height: window.innerHeight, left: 0, top: 0 };
  }
  
  function render() {
    if (!source) return;
    
    const cr = container.getBoundingClientRect();
    const hr = getHeroRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    
    canvas.width = Math.max(1, Math.round(cr.width * dpr));
    canvas.height = Math.max(1, Math.round(cr.height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    
    gl.uniform2f(u.uSize, cr.width, cr.height);
    gl.uniform2f(u.uOff, cr.left - hr.left, cr.top - hr.top);
    gl.uniform2f(u.uHero, hr.width, hr.height);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uN, SQ ? 4.0 : 2.0);
    
    const radius = parseFloat(getComputedStyle(container).borderTopLeftRadius) || 40;
    gl.uniform1f(u.uRadius, radius);
    
    const light = document.body.classList.contains('theme-light');
    gl.uniform3f(u.uTint, light ? 0.95 : 0.02, light ? 0.96 : 0.06, light ? 0.98 : 0.04);
    gl.uniform1f(u.uTintA, light ? 0.22 : 0.30);
    gl.uniform1f(u.uRim, light ? 0.135 : 0.09);
    gl.uniform3f(u.uRimCol, light ? 1.0 : 0.45, 1.0, light ? 1.0 : 0.62);
    
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  
  function destroy() {
    __glassRegistry.unregister(gl);
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }
  
  return { render, destroy, gl, canvas };
}
