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
  
  function createWebglGlassLayer({ section, getSource, getShapes, onUpdate }) {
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
    
    // ═══ ШЕЙДЕРЫ HERO (БЕЗ ИЗМЕНЕНИЙ) ═══
    const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    
    const FS = [
      'precision highp float;',
      'uniform sampler2D uTex;',
      'uniform vec2 uSize, uOff, uHero, uOrigin, uCanvas;',
      'uniform vec4 uA, uB;', // NEW: панель и таб внутри bbox
      'uniform float uDpr, uRadius, uTintA, uRim, uN, uK;',
      'uniform float uRA, uRB, uMerge, uKs, uKB;', // NEW: радиусы, флаг merge, сглаживание, uK для таба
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
        console.error('[glass.js] Shader error:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    }
    
    const vs = compileShader(gl.VERTEX_SHADER, VS);
    const fs = compileShader(gl.FRAGMENT_SHADER, FS);
    
    if (!vs || !fs) {
      canvas.remove();
      return null;
    }
    
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[glass.js] Link error:', gl.getProgramInfoLog(prog));
      canvas.remove();
      return null;
    }
    
    gl.useProgram(prog);
    
    // Quad buffer
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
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
    
    // Замер производительности шейдера
    let renderCount = 0;
    let measureCount = 0;
    let measureActive = false;
    let tmpU8 = new Uint8Array(4);
    let tabSwitchMeasure = 0;
    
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
      const dpr = Math.min(devicePixelRatio || 1, 2);
      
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
      gl.uniform3f(u.uTint, light ? 0.95 : 0.02, light ? 0.96 : 0.06, light ? 0.98 : 0.04);
      gl.uniform1f(u.uTintA, light ? 0.22 : 0.30);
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
      
      // Замер производительности шейдера
      renderCount++;
      
      if (window.EdelPerf && window.innerWidth <= 860) {
        // Первые 5 кадров — прогрев
        if (renderCount >= 5 && renderCount < 25 && !measureActive) {
          measureActive = true;
        }
        
        // 20 замеров после прогрева
        if (measureActive && measureCount < 20) {
          const t0 = performance.now();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, tmpU8);
          const elapsed = performance.now() - t0;
          measureCount++;
          window.EdelPerf.report('glass-render', elapsed);
          
          if (measureCount >= 20) {
            measureActive = false;
          }
        }
        
        // После переключения таба (срабатывает при markDirty из tabSwitchHandler)
        if (tabSwitchMeasure > 0 && tabSwitchMeasure < 10) {
          const t0 = performance.now();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, tmpU8);
          const elapsed = performance.now() - t0;
          tabSwitchMeasure++;
          window.EdelPerf.report('glass-render', elapsed);
        }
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
      tabSwitchMeasure = 1; // Начать серию замеров после переключения таба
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
      gl.__intentional = true;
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
      if (!gl.__intentional && window.EdelPerf) window.EdelPerf.degrade('webgl context lost');
    });
    
    canvas.addEventListener('webglcontextrestored', () => {
      console.log('[glass.js] Context restored');
      markDirty();
    });
    
    return { render, start, stop, destroy, markDirty };
  }

  /* ═══════════════════════════════════════════════════════════════
     Лёгкий режим: прогрессивный блюр от контура к центру.
     Поддержка слияния активного таба с панелью через SVG path.
  ═══════════════════════════════════════════════════════════════ */
  function createBlurGlassLayer({ section, getShapes }) {
    const host = document.createElement('div');
    host.className = 'glass-layer glass-layer--blur';
    host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;';
    section.style.position = section.style.position || 'relative';
    section.appendChild(host);

    const pool = [];
    let live = false, queued = 0, destroyed = false, ro = null;
    const supportsPathClip = CSS.supports && CSS.supports('clip-path', 'path("M0,0")');

    // Генерация SVG path для слияния панели + таба
    function buildMergedPath(panel, tab, panelR, tabR) {
      const { x: px, y: py, w: pw, h: ph } = panel;
      const { x: tx, y: ty, w: tw, h: th } = tab;
      const f = 12; // базовый радиус вогнутых скруглений
      
      // Крайние табы: расстояние от края панели до края таба < 1px
      const isLeftEdge = Math.abs(tx - px) < 1;
      const isRightEdge = Math.abs((px + pw) - (tx + tw)) < 1;
      
      // Вогнутые скругления только если таб не на краю и есть место
      const leftNotch = (!isLeftEdge && tx - px - panelR > f) ? f : 0;
      const rightNotch = (!isRightEdge && px + pw - (tx + tw) - panelR > f) ? f : 0;
      
      let d = '';
      
      // Начинаем с левого верхнего угла панели
      d += 'M' + (px + panelR) + ',' + py;
      
      // ═══ ЛЕВАЯ ЧАСТЬ ═══
      if (isLeftEdge) {
        // Крайний левый таб: левая грань панели продолжается прямо вверх
        d += 'L' + px + ',' + py;
        d += 'L' + px + ',' + (ty + tabR);
      } else {
        // Не крайний: верхняя грань до таба, затем вогнутое скругление
        d += 'L' + (tx - leftNotch) + ',' + py;
        if (leftNotch > 0) {
          d += 'Q' + tx + ',' + py + ' ' + tx + ',' + (py - leftNotch);
        }
        d += 'L' + tx + ',' + (ty + tabR);
      }
      
      // Левый верхний угол таба
      d += 'Q' + tx + ',' + ty + ' ' + (tx + tabR) + ',' + ty;
      // Верх таба
      d += 'L' + (tx + tw - tabR) + ',' + ty;
      // Правый верхний угол таба
      d += 'Q' + (tx + tw) + ',' + ty + ' ' + (tx + tw) + ',' + (ty + tabR);
      
      // ═══ ПРАВАЯ ЧАСТЬ ═══
      if (isRightEdge) {
        // Крайний правый таб: правая грань продолжается прямо вниз
        d += 'L' + (tx + tw) + ',' + py;
        d += 'L' + (px + pw) + ',' + py;
      } else {
        // Не крайний: вогнутое скругление, затем верхняя грань
        d += 'L' + (tx + tw) + ',' + (py - rightNotch);
        if (rightNotch > 0) {
          d += 'Q' + (tx + tw) + ',' + py + ' ' + (tx + tw + rightNotch) + ',' + py;
        }
        d += 'L' + (px + pw - panelR) + ',' + py;
      }
      
      // Правый верхний угол панели
      d += 'Q' + (px + pw) + ',' + py + ' ' + (px + pw) + ',' + (py + panelR);
      // Правая грань панели
      d += 'L' + (px + pw) + ',' + (py + ph - panelR);
      // Правый нижний угол
      d += 'Q' + (px + pw) + ',' + (py + ph) + ' ' + (px + pw - panelR) + ',' + (py + ph);
      // Нижняя грань
      d += 'L' + (px + panelR) + ',' + (py + ph);
      // Левый нижний угол
      d += 'Q' + px + ',' + (py + ph) + ' ' + px + ',' + (py + ph - panelR);
      // Левая грань
      d += 'L' + px + ',' + (py + panelR);
      // Левый верхний угол
      d += 'Q' + px + ',' + py + ' ' + (px + panelR) + ',' + py;
      d += 'Z';
      
      return d;
    }

    function layout() {
      queued = 0;
      if (!live || destroyed) return;
      const sr = section.getBoundingClientRect();
      const shapes = getShapes ? getShapes() : [];
      let n = 0;
      
      for (const shape of shapes) {
        if (!shape.el) continue;
        const panelRect = shape.el.getBoundingClientRect();
        if (panelRect.width <= 0 || panelRect.height <= 0) continue;
        
        const cs = getComputedStyle(shape.el);
        const panelR = parseFloat(cs.borderTopLeftRadius) || 0;
        
        // Проверяем наличие merge (активный таб)
        let hasMerge = false;
        let tabRect, tabR;
        
        if (shape.merge && shape.merge.getBoundingClientRect) {
          tabRect = shape.merge.getBoundingClientRect();
          if (tabRect.width > 0 && tabRect.height > 0) {
            hasMerge = true;
            const tabCs = getComputedStyle(shape.merge);
            tabR = Math.min(parseFloat(tabCs.borderTopLeftRadius) || 0, 44 / 2, tabRect.width / 2);
          }
        }
        
        if (!pool[n]) {
          pool[n] = window.EdelGlass.createShapeStack();
          host.appendChild(pool[n].el);
        }
        
        const el = pool[n].el;
        
        if (hasMerge && supportsPathClip) {
          // Слияние: генерируем SVG path
          const panel = {
            x: panelRect.left - sr.left,
            y: panelRect.top - sr.top,
            w: panelRect.width,
            h: panelRect.height
          };
          
          const tab = {
            x: tabRect.left - sr.left,
            y: tabRect.top - sr.top,
            w: tabRect.width,
            h: tabRect.height
          };
          
          const bbox = {
            x: Math.min(panel.x, tab.x),
            y: Math.min(panel.y, tab.y),
            right: Math.max(panel.x + panel.w, tab.x + tab.w),
            bottom: Math.max(panel.y + panel.h, tab.y + tab.h)
          };
          bbox.w = bbox.right - bbox.x;
          bbox.h = bbox.bottom - bbox.y;
          
          // Координаты относительно bbox
          const panelLocal = {
            x: panel.x - bbox.x,
            y: panel.y - bbox.y,
            w: panel.w,
            h: panel.h
          };
          
          const tabLocal = {
            x: tab.x - bbox.x,
            y: tab.y - bbox.y,
            w: tab.w,
            h: tab.h
          };
          
          const pathD = buildMergedPath(panelLocal, tabLocal, panelR, tabR);
          
          el.style.left = bbox.x + 'px';
          el.style.top = bbox.y + 'px';
          el.style.width = bbox.w + 'px';
          el.style.height = bbox.h + 'px';
          el.style.borderRadius = '0';
          el.style.cornerShape = '';
          el.style.setProperty('--pblur-clip', "path('" + pathD + "')");
          el.style.setProperty('--glow-d', (120 * Math.max(0.12, Math.min(1, Math.min(panel.w, panel.h) / 360)) * 0.35) + 'px');
          el.classList.add('pblur--clip');
          el.classList.toggle('pblur--flat', Math.min(panel.w, panel.h) < 64);
          el.style.display = 'block';
          
        } else {
          // Без слияния или fallback
          if (hasMerge && !supportsPathClip) {
            // Нет поддержки clip-path: path() — добавляем класс для CSS fallback
            document.documentElement.classList.add('glass-blur--nomerge');
          }
          
          // Убираем класс clip, если был
          el.classList.remove('pblur--clip');
          el.style.removeProperty('--pblur-clip');
          
          pool[n].set({
            x: panelRect.left - sr.left,
            y: panelRect.top - sr.top,
            w: panelRect.width,
            h: panelRect.height,
            r: cs.borderTopLeftRadius,
            cs: ('cornerShape' in cs) ? cs.cornerShape : ''
          });
        }
        
        n++;
      }
      
      for (let j = n; j < pool.length; j++) pool[j].hide();
    }

    function schedule() {
      if (!queued && live && !destroyed) queued = requestAnimationFrame(layout);
    }

    return {
      __blur: true,
      render() { layout(); },
      markDirty() { schedule(); },
      start() {
        if (live) return;
        live = true;
        if ('ResizeObserver' in window && !ro) {
          ro = new ResizeObserver(schedule);
          ro.observe(section);
        }
        layout();
      },
      stop() { live = false; },
      destroy() {
        destroyed = true;
        live = false;
        if (queued) cancelAnimationFrame(queued);
        if (ro) { ro.disconnect(); ro = null; }
        host.remove();
      }
    };
  }

  /* ── Фасад: выбирает режим и умеет переключаться «на лету» ── */
  window.createGlassLayer = function (opts) {
    if (!opts || !opts.section) throw new Error('glass.js: section required');
    const wantBlur = () => !!(window.EdelPerf && window.EdelPerf.glassMode() === 'blur') && !!window.EdelGlass;
    let impl = wantBlur()
      ? createBlurGlassLayer(opts)
      : (createWebglGlassLayer(opts) || createBlurGlassLayer(opts));
    let wantLive = false;

    if (window.EdelPerf) {
      window.EdelPerf.onChange(function (m) {
        if (m !== 'blur' || !window.EdelGlass || impl.__blur) return;
        impl.destroy();
        impl = createBlurGlassLayer(opts);
        if (wantLive) impl.start();
      });
    }

    return {
      render()    { impl.render(); },
      start()     { wantLive = true;  impl.start(); },
      stop()      { wantLive = false; impl.stop(); },
      destroy()   { impl.destroy(); },
      markDirty() { impl.markDirty(); }
    };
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
