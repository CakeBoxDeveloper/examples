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
  
  const __registry = [];
  const MAX_CONTEXTS = 2;
  
  function regContext(gl) {
    __registry.push(gl);
    if (__registry.length > MAX_CONTEXTS) {
      const old = __registry.shift();
      old.__intentional = true;
      const ext = old.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      console.warn('[glass.js] Context limit reached, losing oldest');
    }
  }
  
  function unregContext(gl) {
    const idx = __registry.indexOf(gl);
    if (idx !== -1) __registry.splice(idx, 1);
  }
  
  window.createGlassLayer = function({ section, getSource, getShapes, onUpdate }) {
    if (!section) throw new Error('glass.js: section required');
    
    const canvas = document.createElement('canvas');
    canvas.className = 'glass-layer';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;';
    section.style.position = section.style.position || 'relative';
    section.appendChild(canvas);
    
    let gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) {
      console.warn('[glass.js] WebGL not supported');
      canvas.remove();
      return null;
    }
    
    regContext(gl);
    
    // ═══ ШЕЙДЕРЫ HERO ═══
    const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    
    const FS = [
      'precision highp float;',
      'uniform sampler2D uTex;',
      'uniform vec2 uSize, uOff, uHero, uOrigin, uCanvas;',
      'uniform vec4 uA, uB;',
      'uniform float uDpr, uRadius, uTintA, uRim, uN, uK;',
      'uniform float uRA, uRB, uMerge, uKs, uKB;',
      'uniform vec3 uTint, uRimCol;',
      
      'float sdBox(vec2 p, vec2 h, float r){',
      '  vec2 q = abs(p) - h + r;',
      '  vec2 w = max(q, 0.0);',
      '  float S = pow(w.x, uN) + pow(w.y, uN);',
      '  if (S < 1e-8) return min(max(q.x, q.y), 0.0) - r;',
      '  float s = pow(S, 1.0 / uN);',
      '  return (s - r) * pow(s, uN - 1.0) / length(pow(w, vec2(uN - 1.0)));',
      '}',
      
      'float fld(vec2 c, vec2 hs, float r){',
      '  vec2 a = abs(c) - (hs - r);',
      '  float f = r - max(a.x, a.y);',
      '  for (int i = 0; i < 4; i++) {',
      '    vec2 X = max(a + f, 0.0);',
      '    float phi = pow(X.x, uN) + pow(X.y, uN) - pow(r, uN);',
      '    float dphi = uN * (pow(X.x, uN - 1.0) + pow(X.y, uN - 1.0));',
      '    f -= phi / max(dphi, 1e-4);',
      '  }',
      '  return f;',
      '}',
      
      'float smax(float a, float b, float k){',
      '  float h = max(k - abs(a - b), 0.0) / k;',
      '  return max(a, b) + h * h * k * 0.25;',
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
      '  vec2 fc = gl_FragCoord.xy;',
      '  vec2 q = vec2(fc.x, uCanvas.y * uDpr - fc.y) / uDpr - uOrigin;',
      '  gRot = 6.2831853 * fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));',
      
      '  float DA = fld(q - (uA.xy + uA.zw * 0.5), uA.zw * 0.5, uRA);',
      '  float DB = -1e4;',
      '  if (uMerge > 0.5 && q.y < uB.y + uB.w + uKs * 2.0) {',
      '    DB = fld(q - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB);',
      '  }',
      '  float D = smax(DA, DB, uKs);',
      
      '  vec2 g = vec2(',
      '    smax(fld((q - vec2(1., 0.)) - (uA.xy + uA.zw * 0.5), uA.zw * 0.5, uRA),',
      '         (uMerge > 0.5 ? fld((q - vec2(1., 0.)) - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB) : -1e4), uKs)',
      '    - smax(fld((q + vec2(1., 0.)) - (uA.xy + uA.zw * 0.5), uA.zw * 0.5, uRA),',
      '           (uMerge > 0.5 ? fld((q + vec2(1., 0.)) - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB) : -1e4), uKs),',
      '    smax(fld((q - vec2(0., 1.)) - (uA.xy + uA.zw * 0.5), uA.zw * 0.5, uRA),',
      '         (uMerge > 0.5 ? fld((q - vec2(0., 1.)) - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB) : -1e4), uKs)',
      '    - smax(fld((q + vec2(0., 1.)) - (uA.xy + uA.zw * 0.5), uA.zw * 0.5, uRA),',
      '           (uMerge > 0.5 ? fld((q + vec2(0., 1.)) - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB) : -1e4), uKs)',
      '  );',
      '  g /= max(length(g), 1e-4);',
      
      '  vec2 c = q - uSize * 0.5;',
      '  vec2 hs = uA.zw * 0.5;',
      '  float depth = smax(-sdBox(q - (uA.xy + uA.zw * 0.5), uA.zw * 0.5, uRA),',
      '                     (uMerge > 0.5 ? -sdBox(q - (uB.xy + uB.zw * 0.5), uB.zw * 0.5, uRB) : -1e4), uKs);',
      
      '  float lim = max(min(hs.x, hs.y) - uRA, 0.25 * min(hs.x, hs.y));',
      '  float fade = 1.0 - smoothstep(0.55 * lim, lim, D);',
      '  float fadeD = 1.0 - smoothstep(0.9 * lim, 1.5 * lim, D);',
      
      '  float uKl = mix(uK, uKB, smoothstep(-uKs, uKs, DB - DA));',
      '  float BEZEL = 70.0 * uKl;',
      '  float THICK = 50.0 * uKl;',
      '  float BMAX = 4.7 * uKl;',
      '  float BZONE = 120.0 * uKl;',
      '  float DTHICK = 70.0 * uKl;',
      '  float IOR = 1.45;',
      '  float DISP = 0.08;',
      '  float DZONE = 340.0 * uKl;',
      '  float RZONE = 138.0 * uKl;',
      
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
      '    blurCh(q + oB, rad, vec3(0., 0., 1.))',
      '  );',
      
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
    
    function compileShader(type, code) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('[glass.js] Shader compile error:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    }
    
    const vs = compileShader(gl.VERTEX_SHADER, VS);
    const fs = compileShader(gl.FRAGMENT_SHADER, FS);
    
    if (!vs || !fs) {
      console.warn('[glass.js] Shader compilation failed');
      canvas.remove();
      return null;
    }
    
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[glass.js] Program link error:', gl.getProgramInfoLog(prog));
      canvas.remove();
      return null;
    }
    
    gl.useProgram(prog);
    
    // Quad buffer
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    
    // Uniforms
    const u = {};
    ['uTex','uSize','uOff','uHero','uOrigin','uCanvas','uDpr','uRadius','uTint','uTintA','uRim','uRimCol','uN','uK','uA','uB','uRA','uRB','uMerge','uKs','uKB'].forEach(k => {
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
      const isMobile = window.innerWidth <= 860;
      const dpr = Math.min(devicePixelRatio || 1, isMobile ? 1.5 : 2);
      
      const w = Math.round(sr.width * dpr);
      const h = Math.round(sr.height * dpr);
      
      if (w !== lastW || h !== lastH || dpr !== lastDpr) {
        canvas.width = w;
        canvas.height = h;
        lastW = w;
        lastH = h;
        lastDpr = dpr;
      }
      
      gl.viewport(0, 0, w, h);
      
      gl.uniform2f(u.uHero, source.width, source.height);
      gl.uniform2f(u.uCanvas, w, h);
      gl.uniform1f(u.uDpr, dpr);
      
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      
      const light = isLight();
      gl.uniform3f(u.uTint, light ? 0.95 : 0.08, light ? 0.96 : 0.1, light ? 0.98 : 0.15);
      gl.uniform1f(u.uTintA, light ? 0.08 : 0.12);
      gl.uniform3f(u.uRimCol, light ? 1 : 0.3, light ? 1 : 0.68, light ? 1 : 0.41);
      gl.uniform1f(u.uRim, light ? 0.3 : 0.6);
      
      const shapes = getShapes ? getShapes() : [];
      
      shapes.forEach(shape => {
        if (!shape.el) return;
        
        const r = shape.el.getBoundingClientRect();
        const x = (r.left - sr.left) * dpr;
        const y = (r.top - sr.top) * dpr;
        const rw = r.width * dpr;
        const rh = r.height * dpr;
        
        const style = getComputedStyle(shape.el);
        const radius = parseFloat(style.borderRadius) || 16;
        const n = SQ ? 4 : 2;
        
        gl.uniform2f(u.uSize, rw / dpr, rh / dpr);
        gl.uniform2f(u.uOff, x / dpr, y / dpr);
        gl.uniform2f(u.uOrigin, 0, 0);
        gl.uniform1f(u.uRadius, radius);
        gl.uniform1f(u.uN, n);
        gl.uniform1f(u.uK, 1);
        
        gl.uniform4f(u.uA, x, y, rw, rh);
        gl.uniform1f(u.uRA, radius * dpr);
        
        const hasTab = shape.merge && getComputedStyle(shape.merge).display !== 'none';
        gl.uniform1f(u.uMerge, hasTab ? 1 : 0);
        gl.uniform1f(u.uKs, hasTab ? 8 * dpr : 0);
        gl.uniform1f(u.uKB, hasTab ? 1 : 1);
        
        if (hasTab) {
          const tr = shape.merge.getBoundingClientRect();
          const tx = (tr.left - sr.left) * dpr;
          const ty = (tr.top - sr.top) * dpr;
          const tw = tr.width * dpr;
          const th = tr.height * dpr;
          gl.uniform4f(u.uB, tx, ty, tw, th);
          const tRadius = parseFloat(getComputedStyle(shape.merge).borderRadius) || 12;
          gl.uniform1f(u.uRB, tRadius * dpr);
        } else {
          gl.uniform4f(u.uB, 0, 0, 0, 0);
          gl.uniform1f(u.uRB, 0);
        }
        
        let bx = x, by = y, bw = rw, bh = rh;
        if (hasTab) {
          const tr = shape.merge.getBoundingClientRect();
          const tx = (tr.left - sr.left) * dpr;
          const ty = (tr.top - sr.top) * dpr;
          const tw = tr.width * dpr;
          const th = tr.height * dpr;
          const minX = Math.min(bx, tx);
          const minY = Math.min(by, ty);
          const maxX = Math.max(bx + bw, tx + tw);
          const maxY = Math.max(by + bh, ty + th);
          bx = minX;
          by = minY;
          bw = maxX - minX;
          bh = maxY - minY;
        }
        
        const sx = Math.floor(bx);
        const sy = Math.floor(h - by - bh);
        const sw = Math.ceil(bw);
        const sh = Math.ceil(bh);
        
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(sx, sy, sw, sh);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
      });
    }
    
    function frame() {
      if (!live) return;
      render();
      raf = requestAnimationFrame(frame);
    }
    
    function start() {
      if (live) return;
      live = true;
      dirty = true;
      frame();
    }
    
    function stop() {
      live = false;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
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
      
      shapeObservers.forEach(obs => obs.disconnect());
      shapeObservers = [];
      
      unregContext(gl);
      gl.__intentional = true;
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
    
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      console.warn('[glass.js] Context lost');
    });
    
    canvas.addEventListener('webglcontextrestored', () => {
      console.log('[glass.js] Context restored');
      dirty = true;
    });
    
    new MutationObserver(() => {
      dirty = true;
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.target === section) {
            if (entry.isIntersecting) {
              start();
            } else {
              stop();
            }
          }
        });
      }, { threshold: 0 });
      
      observer.observe(section);
    } else {
      start();
    }
    
    return {
      render() { dirty = true; render(); },
      start,
      stop,
      destroy,
      markDirty() { dirty = true; }
    };
  };
})();
