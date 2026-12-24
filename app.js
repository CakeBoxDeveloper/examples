/* Portfolio — app.js */

window.__HERO_SPEED = 1; // скорость hero-лотти; лоадер плавно замедляется до неё

/* ═══════════════════════════════════════
   VISIBILITY TRACKER
═══════════════════════════════════════ */
(function() {
  window.__vis = { hero: false, cases: false, contact: false };
  var observer = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      var id = entry.target.id;
      if (id && window.__vis.hasOwnProperty(id)) {
        window.__vis[id] = entry.isIntersecting;
        window.dispatchEvent(new CustomEvent('edel:vis', { detail: window.__vis }));
      }
    });
  }, { rootMargin: '0px' });
  
  ['hero', 'cases', 'contact'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) observer.observe(el);
  });
})();

/* ═══════════════════════════════════════
   LOADER
═══════════════════════════════════════ */
(function () {
  var loaderEl     = document.getElementById('loader');
  var loaderLottie = document.getElementById('loaderLottie');
  var heroLottie   = document.getElementById('heroLottie');
  if (!loaderEl || !loaderLottie || typeof lottie === 'undefined') return;

  // Тема лоадера по локальному времени: 8:00–20:00 = день
  var hour = new Date().getHours();
  var isDaytime = hour >= 8 && hour < 20;
  if (isDaytime) {
    loaderEl.classList.add('loader--day');
    document.body.classList.add('theme-light');
  }

  function lerp(a, b, e) { return a + (b - a) * e; }

  // Плавная смена цвета лоадер-лотти на цвет hero-лотти.
  function loaderFilter(e) {
    if (isDaytime) {
      return 'brightness(0) invert(' + lerp(0.08, 0.22, e) + ') opacity(' + lerp(0.88, 1, e) + ')';
    }
    return 'brightness(0) invert(' + lerp(62, 68, e) + '%) ' +
           'sepia(98%) ' +
           'saturate(' + lerp(1600, 2000, e) + '%) ' +
           'hue-rotate(96deg) ' +
           'brightness(' + lerp(95, 106, e) + '%) ' +
           'contrast(106%)';
  }

  // Динамические размеры на основе hero-иконки
  var SMALL, LARGE;
  var loaderAnim = null;
  
  function updateSizes() {
    if (!heroLottie) return;
    var r = heroLottie.getBoundingClientRect();
    var heroWidth = r.width || parseFloat(getComputedStyle(heroLottie).width) || 78;
    
    LARGE = heroWidth;
    SMALL = Math.max(64, Math.min(110, LARGE / 2));
    
    // Устанавливаем размер через inline style
    loaderLottie.style.width = SMALL + 'px';
    loaderLottie.style.height = SMALL + 'px';
  }

  // Позиционируем лоадер-лотти точно по центру hero-лотти
  function positionLoader() {
    if (!heroLottie) return;
    updateSizes();
    
    var r = heroLottie.getBoundingClientRect();
    var elR = loaderEl.getBoundingClientRect();
    
    // Учитываем fit-масштаб hero
    var fitScale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hero-fit') || '1');
    var size = SMALL * fitScale;
    
    var cx = r.left + r.width  / 2 - elR.left;
    var cy = r.top  + r.height / 2 - elR.top;
    loaderLottie.style.left = (cx - size / 2) + 'px';
    loaderLottie.style.top  = (cy - size / 2) + 'px';
    loaderLottie.style.width = size + 'px';
    loaderLottie.style.height = size + 'px';
    if (loaderAnim && typeof loaderAnim.resize === 'function') loaderAnim.resize();
  }
  window.__positionLoader = positionLoader;

  // Вызываем positionLoader при разных событиях
  document.addEventListener('DOMContentLoaded', positionLoader);
  window.addEventListener('load', positionLoader);
  window.addEventListener('resize', positionLoader);
  window.addEventListener('orientationchange', positionLoader);
  window.addEventListener('hero:fit', positionLoader);
  
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      positionLoader();
      requestAnimationFrame(positionLoader);
    });
  }
  
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(positionLoader);
    if (heroLottie) ro.observe(heroLottie);
    var heroEl = document.getElementById('hero');
    if (heroEl) ro.observe(heroEl);
    var heroCenter = document.querySelector('.hero__center');
    if (heroCenter) ro.observe(heroCenter);
    var heroChat = document.querySelector('.hero__chat');
    if (heroChat) ro.observe(heroChat);
    var heroBody = document.querySelector('.hero__chat-body');
    if (heroBody) ro.observe(heroBody);
  }
  
  // На случай если скрипт запускается после DOMContentLoaded
  if (document.readyState !== 'loading') positionLoader();

  function sampleCssFilterRGBA(cssFilter, fallback) {
    try {
      var c = document.createElement('canvas');
      c.width = 1; c.height = 1;
      var x = c.getContext('2d');
      if (!x || typeof x.filter !== 'string') return fallback;
      x.filter = cssFilter || 'none';
      x.fillStyle = '#020203';
      x.fillRect(0, 0, 1, 1);
      var d = x.getImageData(0, 0, 1, 1).data;
      return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
    } catch (e) {
      return fallback;
    }
  }

  function patchLottieFills(node, col) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) patchLottieFills(node[i], col);
      return;
    }
    if ((node.ty === 'fl' || node.ty === 'st') && node.c && Array.isArray(node.c.k)) {
      node.c.k = [col[0], col[1], col[2], 1];
    }
    for (var k in node) {
      if (Object.prototype.hasOwnProperty.call(node, k) && typeof node[k] === 'object') {
        patchLottieFills(node[k], col);
      }
    }
  }

  var LOADER_JSON_URL = 'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/Edelweiss.json';
  var loaderColorBaked = false;
  var pageReady    = false;
  var cycleCount   = 0;
  var dismissed    = false;
  var waitHeroTimer = 0;

  function canStartDismiss() {
    if (!loaderAnim || !pageReady || dismissed) return;
    var readyCycle = cycleCount >= 3 || (cycleCount === 2 && (loaderAnim.currentFrame || 0) >= (loaderAnim.totalFrames || 150) * 0.55);
    if (!readyCycle) return;
    var hero = window.__heroLottieAnim;
    if (hero && hero.isReady && !hero.isReady()) {
      if (!waitHeroTimer) {
        waitHeroTimer = setTimeout(function () {
          waitHeroTimer = 0;
          if (!dismissed) dismiss();
        }, 1400);
        window.addEventListener('hero:webpReady', function onHeroReady() {
          window.removeEventListener('hero:webpReady', onHeroReady);
          if (waitHeroTimer) { clearTimeout(waitHeroTimer); waitHeroTimer = 0; }
          if (!dismissed) dismiss();
        });
      }
      return;
    }
    dismiss();
  }

  function onLoaderEnterFrame() {
    if (dismissed) return;
    if (window.EdelBarrel) window.EdelBarrel.setProgress(0);
    if (!pageReady || cycleCount < 2) return;
    canStartDismiss();
  }

  function bindLoaderAnim(anim) {
    loaderAnim = anim;
    loaderAnim.setSpeed(3);
    loaderAnim.addEventListener('DOMLoaded', function () {
      var lc = loaderLottie.querySelector('canvas');
      if (lc) {
        lc.setAttribute('content', 'drawable');
        lc.style.width = '100%';
        lc.style.height = '100%';
        lc.style.display = 'block';
      }
      positionLoader();
      if (window.EdelBarrel) window.EdelBarrel.setProgress(0);
    });
    loaderAnim.addEventListener('enterFrame', onLoaderEnterFrame);
    loaderAnim.addEventListener('loopComplete', function () {
      cycleCount++;
      canStartDismiss();
    });
  }

  function createLoaderConfig(extra) {
    var cfg = {
      container: loaderLottie,
      renderer:  'canvas',
      loop:      true,
      autoplay:  true,
      rendererSettings: {
        clearCanvas: true,
        dpr: Math.min(window.devicePixelRatio || 1, 2)
      }
    };
    for (var k in extra) cfg[k] = extra[k];
    return cfg;
  }

  if (typeof fetch === 'function') {
    fetch(LOADER_JSON_URL, { mode: 'cors' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (animData) {
        var colFallback0 = isDaytime ? [0.08, 0.08, 0.08, 0.88] : [0.0, 0.82, 0.30, 1.0];
        var col0 = sampleCssFilterRGBA(loaderFilter(0), colFallback0);
        if (isDaytime) {
          patchLottieFills(animData, col0);
          loaderLottie.style.filter = 'none';
          if (col0[3] < 0.999) loaderLottie.style.opacity = col0[3].toFixed(3);
          loaderColorBaked = true;
        }
        bindLoaderAnim(lottie.loadAnimation(createLoaderConfig({ animationData: animData })));
      })
      .catch(function () {
        bindLoaderAnim(lottie.loadAnimation(createLoaderConfig({ path: LOADER_JSON_URL })));
      });
  } else {
    bindLoaderAnim(lottie.loadAnimation(createLoaderConfig({ path: LOADER_JSON_URL })));
  }

  window.addEventListener('load', function () {
    pageReady = true;
    canStartDismiss();
  });

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function smoothstep(a, b, x) {
    var t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  function createWebGLBlobMorph(cx, cy, boxSize) {
    var cv = document.createElement('canvas');
    cv.setAttribute('content', 'drawable');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.round(boxSize * dpr));
    cv.height = Math.max(1, Math.round(boxSize * dpr));
    cv.style.cssText =
      'position:absolute;left:' + (cx - boxSize / 2) + 'px;top:' + (cy - boxSize / 2) + 'px;' +
      'width:' + boxSize + 'px;height:' + boxSize + 'px;pointer-events:none;';

    var gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;

    var vsSrc =
      'attribute vec2 a;varying vec2 vUv;' +
      'void main(){vUv=vec2(a.x*0.5+0.5,0.5-a.y*0.5);gl_Position=vec4(a,0.,1.);}';

    var fsSrc =
      'precision highp float;' +
      'varying vec2 vUv;' +
      'uniform sampler2D uTexL,uTexH;' +
      'uniform float uBox,uSizeL,uSizeH,uDisp,uBlur,uTime,uOpL,uOpH;' +
      'uniform vec2 uOff;' +
      'uniform vec4 uColL;' +
      'vec2 h22(vec2 p){' +
        'vec2 s=p+vec2(12.7,31.4);' +
        'vec3 p3=fract(vec3(s.x,s.y,s.x)*vec3(0.1031,0.1030,0.0973));' +
        'p3+=dot(p3,p3.yzx+33.33);' +
        'float a=fract((p3.x+p3.y)*p3.z)*6.2831853;' +
        'return vec2(cos(a),sin(a));' +
      '}' +
      'float gnoise(vec2 p){' +
        'vec2 i=floor(p),f=fract(p);' +
        'vec2 u=f*f*f*(f*(f*6.0-15.0)+10.0);' +
        'float n00=dot(h22(i),f);' +
        'float n10=dot(h22(i+vec2(1.0,0.0)),f-vec2(1.0,0.0));' +
        'float n01=dot(h22(i+vec2(0.0,1.0)),f-vec2(0.0,1.0));' +
        'float n11=dot(h22(i+vec2(1.0,1.0)),f-vec2(1.0,1.0));' +
        'return mix(mix(n00,n10,u.x),mix(n01,n11,u.x),u.y);' +
      '}' +
      'float fbm(vec2 p){' +
        'return gnoise(p)*0.56+gnoise(p*2.13+vec2(3.7,-1.9))*0.29+gnoise(p*4.31+vec2(-5.1,2.3))*0.15;' +
      '}' +
      'vec2 dispField(vec2 p,float normSz){' +
        'if(uDisp<=0.01)return vec2(0.0);' +
        'vec2 pn=p/max(normSz,1.0);' +
        'vec2 q=pn*7.6;' +
        'float dx=fbm(q+vec2(uTime*0.62,-uTime*0.45))*1.65;' +
        'float dy=fbm(q+vec2(17.3,-9.4)+vec2(-uTime*0.41,uTime*0.58))*1.65;' +
        'float hubStab=1.0-0.58*exp(-dot(pn,pn)*12.0);' +
        'return vec2(dx,dy)*(uDisp*hubStab);' +
      '}' +
      'vec4 sampleL(vec2 p){' +
        'vec2 uv=p/max(uSizeL,1.0)+0.5;' +
        'if(uv.x<=0.001||uv.x>=0.999||uv.y<=0.001||uv.y>=0.999)return vec4(0.);' +
        'float a=texture2D(uTexL,uv).a*uColL.a;' +
        'return vec4(uColL.rgb*a,a);' +
      '}' +
      'vec4 sampleH(vec2 p){' +
        'vec2 uv=p/max(uSizeH,1.0)+0.5;' +
        'if(uv.x<=0.001||uv.x>=0.999||uv.y<=0.001||uv.y>=0.999)return vec4(0.);' +
        'vec4 c=texture2D(uTexH,uv);' +
        'return vec4(c.rgb*c.a,c.a);' +
      '}' +
      'vec4 evalTap(vec2 p){' +
        'vec4 acc=vec4(0.);' +
        'if(uOpL>0.001)acc+=sampleL(p)*uOpL;' +
        'if(uOpH>0.001)acc+=sampleH(p)*uOpH;' +
        'return acc;' +
      '}' +
      'void main(){' +
        'vec2 p=(vUv-0.5)*uBox-uOff;' +
        'float normSz=mix(uSizeL,uSizeH,clamp(uOpH,0.0,1.0));' +
        'vec2 pd=p+dispField(p,normSz);' +
        'vec4 col;' +
        'if(uBlur<=0.05){' +
          'col=evalTap(pd);' +
        '}else{' +
          'col=evalTap(pd)*0.22;' +
          'for(int i=0;i<8;i++){' +
            'float ang=float(i)*0.7853982;' +
            'float rad=(mod(float(i),2.0)<0.5?1.0:0.55)*uBlur;' +
            'col+=evalTap(pd+vec2(cos(ang),sin(ang))*rad)*(0.78/8.0);' +
          '}' +
        '}' +
        'gl_FragColor=clamp(col,0.0,1.0);' +
      '}';

    function compile(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      return s;
    }
    var vs = compile(gl.VERTEX_SHADER, vsSrc);
    var fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    var aLoc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(aLoc);
    gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);

    function mkTex(unit) {
      var t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,0]));
      return t;
    }
    var texL = mkTex(0);
    var texH = mkTex(1);

    var uTexL = gl.getUniformLocation(prog, 'uTexL');
    var uTexH = gl.getUniformLocation(prog, 'uTexH');
    var uBox = gl.getUniformLocation(prog, 'uBox');
    var uSizeL = gl.getUniformLocation(prog, 'uSizeL');
    var uSizeH = gl.getUniformLocation(prog, 'uSizeH');
    var uDisp = gl.getUniformLocation(prog, 'uDisp');
    var uBlur = gl.getUniformLocation(prog, 'uBlur');
    var uTime = gl.getUniformLocation(prog, 'uTime');
    var uOpL = gl.getUniformLocation(prog, 'uOpL');
    var uOpH = gl.getUniformLocation(prog, 'uOpH');
    var uOff = gl.getUniformLocation(prog, 'uOff');
    var uColL = gl.getUniformLocation(prog, 'uColL');

    gl.uniform1i(uTexL, 0);
    gl.uniform1i(uTexH, 1);
    gl.uniform1f(uBox, boxSize);

    loaderEl.appendChild(cv);

    return {
      render: function (srcL, srcH, opts) {
        if (srcL && srcL.width > 0 && opts.opL > 0.001) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, texL);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcL);
        }
        if (srcH && srcH.width > 0 && opts.opH > 0.001) {
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, texH);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcH);
        }
        gl.viewport(0, 0, cv.width, cv.height);
        gl.disable(gl.BLEND);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(prog);
        gl.uniform1f(uSizeL, opts.sizeL);
        gl.uniform1f(uSizeH, opts.sizeH);
        gl.uniform1f(uDisp, opts.disp);
        gl.uniform1f(uBlur, opts.blur);
        gl.uniform1f(uTime, opts.time);
        gl.uniform1f(uOpL, opts.opL);
        gl.uniform1f(uOpH, opts.opH);
        gl.uniform2f(uOff, opts.offX || 0, opts.offY || 0);
        gl.uniform4f(uColL, opts.colL[0], opts.colL[1], opts.colL[2], opts.colL[3]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      destroy: function () {
        var lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        if (cv.parentNode) cv.parentNode.removeChild(cv);
      }
    };
  }

  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    if (waitHeroTimer) { clearTimeout(waitHeroTimer); waitHeroTimer = 0; }
    run();

    function run() {
      // Перед анимацией убедимся, что размеры актуальны
      positionLoader();

      var hero = window.__heroLottieAnim;

      loaderAnim.pause();
      var total = loaderAnim.totalFrames || 1;
      var f0 = loaderAnim.currentFrame || 0;
      var fps = (loaderAnim.animationData && loaderAnim.animationData.fr) || loaderAnim.frameRate || 60;
      var DURATION = 900;
      var dSec = DURATION / 1000;
      var V0 = 3;
      var V1 = window.__HERO_SPEED || 1;

      function ease(t) { return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; }
      function easeOut(t) { var u = 1 - clamp01(t); return 1 - u * u * u; }
      function phaseAt(t) { return f0 + fps * dSec * (V0 * t + (V1 - V0) * t * t / 2); }

      var loaderSrcCanvas = loaderLottie.querySelector('canvas');
      var heroChild = heroLottie ? (heroLottie.querySelector('canvas') || heroLottie.firstElementChild) : null;
      var heroReady = !hero || !hero.isReady || hero.isReady();
      var baseFilter = loaderFilter(1);

      var elR = loaderEl.getBoundingClientRect();
      var lr = loaderLottie.getBoundingClientRect();
      var hr = heroLottie ? heroLottie.getBoundingClientRect() : null;
      var hcx = hr ? (hr.left + hr.width / 2 - elR.left) : (window.innerWidth / 2);
      var hcy = hr ? (hr.top + hr.height / 2 - elR.top) : (window.innerHeight / 2);
      var lcx = (lr.width > 0) ? (lr.left + lr.width / 2 - elR.left) : hcx;
      var lcy = (lr.height > 0) ? (lr.top + lr.height / 2 - elR.top) : hcy;
      var morphBox = Math.max(180, Math.round(LARGE * 1.56));
      var canWebGLMorph = !!(loaderSrcCanvas && heroReady && heroChild && heroChild.tagName === 'CANVAS');
      var morph = canWebGLMorph ? createWebGLBlobMorph(lcx, lcy, morphBox) : null;

      var colFallback0 = isDaytime ? [0.08, 0.08, 0.08, 0.88] : [0.0, 0.82, 0.30, 1.0];
      var colFallback1 = isDaytime ? [0.22, 0.22, 0.22, 1.00] : [0.0, 0.92, 0.36, 1.0];
      var loaderCol0 = morph ? sampleCssFilterRGBA(loaderFilter(0), colFallback0) : colFallback0;
      var loaderCol1 = morph ? sampleCssFilterRGBA(loaderFilter(1), colFallback1) : colFallback1;

      if (heroReady) {
        if (heroLottie) {
          heroLottie.style.transition = 'none';
          heroLottie.style.opacity = '0';
        }
        if (hero) {
          var startPh = ((phaseAt(0.38) - fps * dSec * 0.38 * V1) % total + total) % total;
          hero.goToAndPlay(hero.totalFrames ? (startPh / total) * hero.totalFrames : startPh, true);
        }
      }

      var loaderHidden = false;
      var t0 = performance.now();
      function lockScrollEvt(e) {
        if (!window.__loaderDone) e.preventDefault();
      }
      window.addEventListener('wheel', lockScrollEvt, { passive: false });
      window.addEventListener('touchmove', lockScrollEvt, { passive: false });
      document.addEventListener('loaderDone', function unlockAll() {
        window.removeEventListener('wheel', lockScrollEvt);
        window.removeEventListener('touchmove', lockScrollEvt);
      }, { once: true });
      setTimeout(function () {
        if (!window.__loaderDone) {
          window.removeEventListener('wheel', lockScrollEvt);
          window.removeEventListener('touchmove', lockScrollEvt);
        }
      }, 4500);
      function frame(now) {
        var t = clamp01((now - t0) / DURATION);
        var ph = phaseAt(t) % total;

        // 1) Обновляем текущий кадр крутящегося лоадера (Lottie canvas — 0 DOM/SVG лага)
        loaderAnim.goToAndStop(ph, true);

        // 2) Единый рост размера от SMALL к LARGE и единый колокол кляксы
        var growT = ease(clamp01((t - 0.16) / 0.76));
        var visualSize = lerp(SMALL, LARGE, growT);
        var blobBuild = easeOut(clamp01(t / 0.24));
        var blobShrink = 1 - easeOut(clamp01((t - 0.42) / 0.56));
        var blobWeight = blobBuild * blobShrink; // 0 -> 1 (на 0.24..0.42) -> 0 (на 0.98)

        if (morph) {
          var opH = smoothstep(0.24, 0.48, t);
          var opL = 1 - opH;
          var cMix = clamp01(t / 0.32);
          var curCol = [
            lerp(loaderCol0[0], loaderCol1[0], cMix),
            lerp(loaderCol0[1], loaderCol1[1], cMix),
            lerp(loaderCol0[2], loaderCol1[2], cMix),
            lerp(loaderCol0[3], loaderCol1[3], cMix)
          ];
          var dispPx = visualSize * 0.115 * blobWeight;
          var blurPx = 1.9 * blobWeight;

          morph.render(loaderSrcCanvas, heroChild, {
            sizeL: visualSize * lerp(1.0, 1.08, cMix),
            sizeH: visualSize,
            disp: dispPx,
            blur: blurPx,
            time: t * 2.4,
            opL: opL,
            opH: opH,
            offX: (hcx - lcx) * growT,
            offY: (hcy - lcy) * growT,
            colL: curCol
          });
          if (!loaderHidden) {
            loaderHidden = true;
            loaderLottie.style.visibility = 'hidden';
          }
        } else {
          // Фолбек без WebGL: плавный кроссфейд и компактный blur без тормозного SVG feTurbulence
          var lScale = (visualSize / SMALL) * 1.08;
          var hScale = visualSize / LARGE;
          var lFade = heroReady ? (1 - smoothstep(0.30, 0.52, t)) : (1 - smoothstep(0.32, 0.85, t));
          loaderLottie.style.transform = 'scale(' + lScale.toFixed(4) + ')';
          loaderLottie.style.opacity = lFade.toFixed(3);
          loaderLottie.style.filter = (loaderColorBaked ? '' : loaderFilter(clamp01(t / 0.36)) + ' ') + 'blur(' + (4.5 * blobBuild).toFixed(2) + 'px)';
          if (heroReady) {
            if (heroLottie) heroLottie.style.opacity = smoothstep(0.24, 0.46, t).toFixed(3);
            if (heroChild) {
              heroChild.style.transformOrigin = 'center center';
              heroChild.style.transform = 'scale(' + hScale.toFixed(4) + ')';
              heroChild.style.filter = 'blur(' + ((4.5 / Math.max(0.35, hScale)) * blobShrink).toFixed(2) + 'px)';
            }
          }
        }

        // Фон и barrel уходят синхронно с ростом кляксы (growT)
        loaderEl.style.setProperty('--bg-a', (1 - growT).toFixed(3));
        if (window.EdelBarrel) {
          window.EdelBarrel.setProgress(growT);
        }

        if (t < 1) { requestAnimationFrame(frame); return; }

        if (!heroReady && hero) {
          hero.goToAndPlay(hero.totalFrames ? (ph / total) * hero.totalFrames : ph, true);
        }
        if (heroLottie) {
          heroLottie.style.transition = 'none';
          heroLottie.style.opacity = '';
        }
        if (heroChild) {
          heroChild.style.filter = '';
          heroChild.style.transform = '';
        }
        if (morph) morph.destroy();
        loaderEl.style.visibility = 'hidden';
        loaderLottie.style.visibility = '';
        loaderLottie.style.opacity = '';
        loaderLottie.style.transform = '';
        loaderLottie.style.filter = loaderColorBaked ? 'none' : baseFilter;
        // Финальный setProgress(1) в конце
        if (window.EdelBarrel) window.EdelBarrel.setProgress(1);
        window.__loaderDone = true;
        document.dispatchEvent(new CustomEvent('loaderDone'));
        setTimeout(function () {
          loaderEl.classList.add('is-hidden');
          loaderAnim.destroy();
        }, 400);
      }
      requestAnimationFrame(frame);
    }
  }
})();

/* ── Scroll buttons ── */
(function() {
  const scrollBtn = document.getElementById('scrollBtn');
  const orderBtn = document.getElementById('orderBtn');
  const heroSection = document.getElementById('hero');
  const casesSection = document.getElementById('cases');
  
  function goTo(id) {
    var el = document.getElementById(id);
    if (!el) return;
    if (window.EdelBarrel && typeof window.EdelBarrel.scrollTo === 'function') window.EdelBarrel.scrollTo(el);
    else el.scrollIntoView({ behavior: 'smooth' });
  }
  
  // Скрываем кнопку при клике
  if (scrollBtn) {
    scrollBtn.addEventListener('click', () => {
      scrollBtn.style.opacity = '0';
      scrollBtn.style.pointerEvents = 'none';
      goTo('cases');
    });
  }
  
  if (orderBtn) {
    orderBtn.addEventListener('click', () => {
      orderBtn.style.opacity = '0';
      orderBtn.style.pointerEvents = 'none';
      goTo('contact');
    });
  }
  
  // Скрываем кнопки по мере скролла через IntersectionObserver
  if (scrollBtn && heroSection) {
    const heroObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        // Если hero секция покинула viewport (проскроллили вниз)
        if (!entry.isIntersecting && entry.boundingClientRect.top < 0) {
          scrollBtn.style.opacity = '0';
          scrollBtn.style.pointerEvents = 'none';
        }
      });
    }, { threshold: 0.1 });
    
    heroObserver.observe(heroSection);
  }
  
  if (orderBtn && casesSection) {
    const casesObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        // Если cases секция покинула viewport (проскроллили вниз)
        if (!entry.isIntersecting && entry.boundingClientRect.top < 0) {
          orderBtn.style.opacity = '0';
          orderBtn.style.pointerEvents = 'none';
        }
      });
    }, { threshold: 0.1 });
    
    casesObserver.observe(casesSection);
  }
})();

/* ═══════════════════════════════════════
   CASES FOLDER TABS
═══════════════════════════════════════ */
(function () {
  const tabs  = Array.from(document.querySelectorAll('#casesFolderTabs .cases-folder__tab'));
  const pages = Array.from(document.querySelectorAll('.cases-folder__page'));
  if (!tabs.length || !pages.length) return;

  function switchTo(idx) {
    tabs.forEach((t, i)  => t.classList.toggle('is-active', i === idx));
    pages.forEach((p, i) => p.classList.toggle('is-active', i === idx));
    initFade({ querySelector: (s) => pages[idx].querySelector(s) });
  }

  tabs.forEach((tab, i) => tab.addEventListener('click', () => switchTo(i)));
  switchTo(0);
})();

/* ═══════════════════════════════════════
   CASES FOLDER — INTRO OVERLAY
═══════════════════════════════════════ */
(function () {
  const overlay = document.getElementById('casesFolderIntro');
  const btn     = document.getElementById('casesFolderIntroDismiss');
  const folder  = document.getElementById('casesFolder');
  if (!overlay || !btn || !folder) return;

  function dismiss() {
    if (overlay.classList.contains('is-hidden')) return;
    overlay.classList.add('is-hidden');
    // после окончания transition убираем из потока
    overlay.addEventListener('transitionend', () => {
      overlay.style.display = 'none';
    }, { once: true });
  }

  btn.addEventListener('click', dismiss);

  // Показываем только при первом скролле до секции cases
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          // появился в viewport — показываем оверлей (он уже видимый по умолчанию)
          observer.disconnect();
        }
      });
    },
    { threshold: 0.3 }
  );
  observer.observe(folder);
})();

/* ═══════════════════════════════════════
   FADE для cases__list
═══════════════════════════════════════ */
function initFade(pageEl) {
  const list    = pageEl?.querySelector('.cases__list');
  const fadeTop = pageEl?.querySelector('.cases__fade-top');
  const fadeBot = pageEl?.querySelector('.cases__fade-bot');
  if (!list || !fadeTop || !fadeBot) return;

  function update() {
    const { scrollTop, scrollHeight, clientHeight } = list;
    fadeTop.style.opacity = scrollTop > 4 ? '1' : '0';
    fadeBot.style.opacity = scrollTop + clientHeight >= scrollHeight - 4 ? '0' : '1';
  }

  list.addEventListener('scroll', update, { passive: true });
  update();
}

/* ── Form toggle (делегирование: работает и в мобильных клонах) ── */
document.addEventListener('change', (e) => {
  const input = e.target && e.target.closest ? e.target.closest('.cform__check input') : null;
  if (!input) return;
  const scope = input.closest('.cform__wrap') || document;
  if (input.type === 'radio') {
    scope.querySelectorAll(`.cform__check input[name="${input.name}"]`).forEach((r) => {
      const lbl = r.closest('.cform__check');
      if (lbl) lbl.classList.toggle('is-checked', r === input);
    });
  } else {
    const lbl = input.closest('.cform__check');
    if (lbl) lbl.classList.toggle('is-checked', input.checked);
  }
});

/* ── Shimmer на кнопке заявки когда форма готова ── */
(function () {
  var form    = document.getElementById('contactForm');
  var submitBtn = document.getElementById('contactSubmitBtn');
  if (!form || !submitBtn) return;
  var shimmer = submitBtn.querySelector('.btn__shimmer');
  if (!shimmer) return;

  function checkReady() {
    var task    = form.querySelector('input[name="task"]');
    var contact = form.querySelector('input[name="contact"]');
    var typeChecked = form.querySelector('input[name="type"]:checked');
    var taskVal = task ? task.value.trim() : form.querySelector('input[id="name"]')?.value.trim();
    var contactVal = contact ? contact.value.trim() : '';
    var ready = !!(typeChecked && taskVal && contactVal);
    shimmer.classList.toggle('btn__shimmer--hidden', !ready);
  }

  form.addEventListener('input', checkReady);
  form.addEventListener('change', checkReady);
  checkReady();
})();

/* ── Hero fade-in ── */
window.addEventListener('DOMContentLoaded', () => {
  ['.hero__laptop-wrap', '.hero__title', '.hero__sub'].forEach((sel, i) => {
    const el = document.querySelector(sel);
    if (!el) return;
    el.style.cssText += `opacity:0;transform:translateY(14px);transition:opacity .5s ease ${.1 + i * .1}s,transform .5s ease ${.1 + i * .1}s`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    }));
  });
});

/* ── Wire canvas ── */
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('wireCanvas');
  if (!canvas) return;
  const dots   = Array.from(document.querySelectorAll('.hero .wire-dot'));
  if (!dots.length || getComputedStyle(canvas).display === 'none') return;
  const ctx = canvas.getContext('2d');

  const target = document.getElementById('wireTarget');

  let rafWire = 0;
  let liveWire = false;
  let lastWireFrame = 0;
  const WIRE_FPS = 30;
  const WIRE_STEP = 1000 / WIRE_FPS;

  function resize() {
    const hero = canvas.parentElement;
    canvas.width  = hero.offsetWidth;
    canvas.height = hero.offsetHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  function getCenter(el, heroRect) {
    const r = el.getBoundingClientRect();
    return {
      x: r.left - heroRect.left + r.width  / 2,
      y: r.top  - heroRect.top  + r.height / 2,
    };
  }

  /* Hex → rgba с alpha */
  function hexAlpha(hex, a) {
    const r = parseInt(hex.slice(1,3),16);
    const g = parseInt(hex.slice(3,5),16);
    const b = parseInt(hex.slice(5,7),16);
    return `rgba(${r},${g},${b},${a})`;
  }

  function draw(now) {
    if (!liveWire) return;
    
    // Ограничение до 30 FPS
    if (now - lastWireFrame < WIRE_STEP) {
      rafWire = requestAnimationFrame(draw);
      return;
    }
    lastWireFrame = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!target) { rafWire = requestAnimationFrame(draw); return; }

    // Вычисляем heroRect один раз на кадр
    const heroRect = canvas.parentElement.getBoundingClientRect();
    const T = getCenter(target, heroRect);

    dots.forEach(dot => {
      /* Точка привязки — верх карточки, по центру */
      const D = getCenter(dot, heroRect);
      const color = dot.dataset.wireColor || '#4d8cff';

      const plugH = 20;
      const plugW = 8;

      /* Низ штекера — откуда начинается провод */
      const wireStart = { x: D.x, y: D.y + plugH };

      const dx   = T.x - wireStart.x;
      const sagY = Math.abs(dx) * 0.65 + 100;

      const cx1 = wireStart.x;        // вертикально вниз от штекера
      const cy1 = wireStart.y + sagY; // далеко вниз

      const cx2 = T.x;                // вертикально над целью
      const cy2 = T.y - sagY * 0.6;  // далеко вверх от цели

      /* Градиент */
      const grad = ctx.createLinearGradient(wireStart.x, wireStart.y, T.x, T.y);
      grad.addColorStop(0,   hexAlpha(color, 0.95));
      grad.addColorStop(0.5, hexAlpha(color, 0.6));
      grad.addColorStop(1,   hexAlpha(color, 0.2));

      /* Провод */
      ctx.beginPath();
      ctx.moveTo(wireStart.x, wireStart.y);
      ctx.bezierCurveTo(cx1, cy1, cx2, cy2, T.x, T.y);
      ctx.strokeStyle = grad;
      ctx.lineWidth   = 4.5;
      ctx.lineCap     = 'round';
      ctx.stroke();

      /* Штекер — прямоугольник вертикально вниз от верха карточки */
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(D.x - plugW / 2, D.y, plugW, plugH, 2);
      ctx.fill();
    });

    rafWire = requestAnimationFrame(draw);
  }
  
  function startWire() {
    if (liveWire) return;
    const heroVisible = window.__vis && window.__vis.hero;
    if (!heroVisible) return;
    liveWire = true;
    lastWireFrame = performance.now();
    rafWire = requestAnimationFrame(draw);
  }
  
  function stopWire() {
    if (!liveWire) return;
    liveWire = false;
    cancelAnimationFrame(rafWire);
  }

  window.addEventListener('edel:vis', () => {
    if (window.__vis && window.__vis.hero) startWire();
    else stopWire();
  });

  startWire();
});

/* ── Lottie стрелки — единый fetch + пауза когда секция не видна ── */
const LOTTIE_URL = 'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/Scroll%20down.json';
window.addEventListener('DOMContentLoaded', () => {
  const arrows = {};
  const ids = ['lottieArrow1L','lottieArrow1R','lottieArrow2L','lottieArrow2R'];

  function updateArrows() {
    const heroVis = !!(window.__vis && window.__vis.hero);
    const casesVis = !!(window.__vis && window.__vis.cases);
    if (arrows.lottieArrow1L) { if (heroVis) arrows.lottieArrow1L.play(); else arrows.lottieArrow1L.pause(); }
    if (arrows.lottieArrow1R) { if (heroVis) arrows.lottieArrow1R.play(); else arrows.lottieArrow1R.pause(); }
    if (arrows.lottieArrow2L) { if (casesVis) arrows.lottieArrow2L.play(); else arrows.lottieArrow2L.pause(); }
    if (arrows.lottieArrow2R) { if (casesVis) arrows.lottieArrow2R.play(); else arrows.lottieArrow2R.pause(); }
  }
  window.addEventListener('edel:vis', updateArrows);

  if (typeof lottie === 'undefined') return;
  fetch(LOTTIE_URL, { mode: 'cors' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(data => {
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const animData = typeof structuredClone === 'function' ? structuredClone(data) : JSON.parse(JSON.stringify(data));
        arrows[id] = lottie.loadAnimation({ container: el, renderer: 'svg', loop: true, autoplay: false, animationData: animData });
      });
      updateArrows();
    })
    .catch(() => {
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        arrows[id] = lottie.loadAnimation({ container: el, renderer: 'svg', loop: true, autoplay: false, path: LOTTIE_URL });
      });
      updateArrows();
    });
});

/* ═══════════════════════════════════════
   CONTACT STACK — веер по бокам
═══════════════════════════════════════ */
(function () {
  const stack = document.querySelector('.cstack');
  if (!stack) return;

  const cards = Array.from(stack.querySelectorAll('.cstack__card'));
  if (cards.length < 2) return;

  // Порядок позиций при activeIdx:
  // 3 карточки: [0,1,2] — одна center, одна left, одна right
  // При смене активной — анимируем как тасование

  let order = [0, 1, 2]; // order[0]=left, order[1]=center, order[2]=right
  // Изначально карточка с --active — center
  const initActive = cards.findIndex(c => c.classList.contains('cstack__card--active'));
  // Строим order: center = initActive
  if (initActive === 0)      order = [1, 0, 2];
  else if (initActive === 1) order = [0, 1, 2];
  else                       order = [0, 2, 1];

  const POS = ['left', 'center', 'right'];

  // Прогрев GPU-слоёв боковых карточек до первого клика, чтобы первый переход не лагал
  if ('IntersectionObserver' in window) {
    var warmObs = new IntersectionObserver(function (entries) {
      if (entries[0] && entries[0].isIntersecting) {
        cards.forEach(function (c) {
          c.getBoundingClientRect();
          void getComputedStyle(c).filter;
        });
        warmObs.disconnect();
      }
    }, { rootMargin: '450px 0px' });
    warmObs.observe(stack);
  }

  function applyLayout() {
    order.forEach((cardIdx, posIdx) => {
      const card = cards[cardIdx];
      card.dataset.pos = POS[posIdx];
      card.classList.toggle('cstack__card--active', POS[posIdx] === 'center');
      // боковая карточка: содержимое не в фокусе (ни мышью, ни Tab) — только клик по карточке целиком
      var inner = card.querySelector('.cform__wrap');
      if (inner) {
        if (POS[posIdx] === 'center') inner.removeAttribute('inert');
        else inner.setAttribute('inert', '');
      }
    });
  }

  function updateHeight() { /* высота фиксирована в CSS */ }

  // Клик по левой — она едет в центр, центральная → right, правая → left
  // Клик по правой — она едет в центр, центральная → left, левая → right
  cards.forEach((card) => {
    card.addEventListener('click', function () {
      const pos = this.dataset.pos;
      if (pos === 'center') return;

      if (pos === 'left') {
        // left→center, center→right, right→left
        order = [order[2], order[0], order[1]];
      } else {
        // right→center, center→left, left→right
        order = [order[1], order[2], order[0]];
      }
      applyLayout();
      setTimeout(updateHeight, 260);
    });
  });

  // Свайп на мобиле (pointer events)
  (function () {
    let startX = null, dx = 0;
    stack.addEventListener('pointerdown', function (e) {
      // только на мобиле
      if (window.innerWidth > 860) return;
      startX = e.clientX;
      dx = 0;
      stack.setPointerCapture(e.pointerId);
    });
    stack.addEventListener('pointermove', function (e) {
      if (startX === null) return;
      dx = e.clientX - startX;
    });
    stack.addEventListener('pointerup', function () {
      if (startX === null) return;
      startX = null;
      const threshold = window.innerWidth * 0.25;
      if (dx < -threshold) {
        // свайп влево — правая карточка в центр
        const rightCardIdx = order[2];
        const rightCard = cards[rightCardIdx];
        if (rightCard) rightCard.click();
      } else if (dx > threshold) {
        // свайп вправо — левая карточка в центр
        const leftCardIdx = order[0];
        const leftCard = cards[leftCardIdx];
        if (leftCard) leftCard.click();
      }
    });
    stack.addEventListener('pointercancel', function () { startX = null; });
  })();

  // Инициализация
  window.addEventListener('load', () => { applyLayout(); updateHeight(); });
  window.addEventListener('resize', updateHeight);
  applyLayout();
  setTimeout(updateHeight, 100);
})();

/* ═══════════════════════════════════════
   LACAR DRIVE — партикли от логотипа
═══════════════════════════════════════ */
(function () {
  const wrap = document.querySelector('.card__img-wrap--lacar');
  if (!wrap) return;

  const COUNT = 18;

  for (let i = 0; i < COUNT; i++) {
    const p = document.createElement('span');
    p.className = 'lacar-particle';

    // Размер 1.8–4.2px (на 40% меньше исходных 3–7px)
    const size = 1.8 + Math.random() * 2.4;
    p.style.width  = size + 'px';
    p.style.height = size + 'px';

    // Стартовая позиция — рядом с центром (±15%)
    const sx = 42 + Math.random() * 16; // 42–58%
    const sy = 42 + Math.random() * 16;
    p.style.left = sx + '%';
    p.style.top  = sy + '%';
    p.style.transform = 'translate(-50%, -50%)';

    // Направление полёта — в любую сторону, 40–110px
    const angle = Math.random() * Math.PI * 2;
    const dist  = 40 + Math.random() * 70;
    p.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
    p.style.setProperty('--ty', Math.sin(angle) * dist + 'px');

    // Скорость и задержка — на 30% медленнее
    const dur   = 3.25 + Math.random() * 3.25;
    const delay = Math.random() * dur;
    p.style.setProperty('--dur',   dur   + 's');
    p.style.setProperty('--delay', delay + 's');

    wrap.appendChild(p);
  }
})();



/* ── QR-коды в доне — заменено новым inline QR IIFE ниже ── */
(function () {
  // Старый overlay удалён — логика перенесена в блок "DONATE — inline QR"
})();
(function () {
  const btn  = document.getElementById('themeToggle');
  const body = document.body;

  const SUN  = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;
  const MOON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>`;

  function setTheme(theme) {
    if (theme === 'light') {
      body.classList.add('theme-light');
      if (btn) { btn.innerHTML = MOON; btn.title = 'Тёмная тема'; }
    } else {
      body.classList.remove('theme-light');
      if (btn) { btn.innerHTML = SUN; btn.title = 'Светлая тема'; }
    }
    var dayBtn   = document.getElementById('chatModeDay');
    var nightBtn = document.getElementById('chatModeNight');
    if (dayBtn && nightBtn) {
      dayBtn.classList.toggle('hero__chat-mode-btn--active',   theme === 'light');
      nightBtn.classList.toggle('hero__chat-mode-btn--active', theme !== 'light');
    }
  }

  // Смена темы: облегчённый transition без View Transitions API
  // Плавно меняем только цвета, НЕ filter. Canvas/Lottie исключены.
  var fadeTimer = 0;
  function switchAnimated(mutate) {
    var de = document.documentElement;
    de.classList.add('theme-fade');
    mutate();
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(function () { de.classList.remove('theme-fade'); }, 320);
  }

  function apply(theme, animate) {
    var isLight = body.classList.contains('theme-light');
    if (!animate || (theme === 'light') === isLight) { setTheme(theme); return; }
    setTheme(theme);   // мгновенно, без theme-fade
  }

  // Тема по времени — без localStorage, только сессия
  // Лоадер уже мог поставить theme-light, синхронизируем иконку
  var currentTheme = body.classList.contains('theme-light') ? 'light' : 'dark';
  apply(currentTheme);

  if (btn) {
    btn.addEventListener('click', () => {
      const next = body.classList.contains('theme-light') ? 'dark' : 'light';
      apply(next, true);
    });
  }

  // Кнопки День/Ночь в чате
  var dayBtn   = document.getElementById('chatModeDay');
  var nightBtn = document.getElementById('chatModeNight');
  if (dayBtn)   dayBtn.addEventListener('click',   function () { apply('light', true); });
  if (nightBtn) nightBtn.addEventListener('click', function () { apply('dark', true);  });
})();


/* ═══════════════════════════════════════
   MATRIX CODE RAIN — hero background
   Алгоритм по мотивам BambuFarm/rain.py
═══════════════════════════════════════ */
(function () {
  const root = document.querySelector('.hero');
  const cv   = document.getElementById('matrixCanvas');
  if (!root || !cv) return;
  const ctx  = cv.getContext('2d');
  // НЕ проверяем prefers-reduced-motion — всегда анимируем
  const calm = false;

  // Символы как в rain.py
  const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$&*+-=/<>|ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ'.split('');

  const CELL    = 26.325;     // размер ячейки px (+1.25%)
  const COL_GAP = CELL * 2;   // шаг колонок — каждая вторая, не накладываются
  const FPS     = 20;         // ~как sleep(0.05) в rain.py
  const STEP    = 1000 / FPS;
  const RAIN_DPR = 1;         // ограничение DPR

  // Цвета зависят от темы — кешируем палитру
  let lastTheme = null;
  let cachedPalette = null;
  
  function getTheme() {
    return document.body.classList.contains('theme-light') ? 'light' : 'dark';
  }

  function palette() {
    const fxWhite = document.body.classList.contains('fx-white');   // эффект hit/offline/red активен
    const currentTheme = getTheme() + (fxWhite ? '|fx' : '');
    if (lastTheme === currentTheme && cachedPalette) return cachedPalette;
    lastTheme = currentTheme;
    
    if (getTheme() === 'light') {
      cachedPalette = {
        bg:     fxWhite ? 'rgba(255,255,255,0.25)' : 'rgba(242,243,247,0.25)',
        white:  'rgba(60,60,70,1.0)',
        bright: 'rgba(90,95,110,0.85)',
        mid:    'rgba(130,135,150,0.6)',
        dim:    'rgba(170,175,185,0.35)',
      };
    } else {
      cachedPalette = {
        bg:     'rgba(10,10,10,0.2)',
        white:  'rgba(230,255,240,1.0)',
        bright: 'rgba(0,255,100,0.9)',
        mid:    'rgba(0,200,70,0.65)',
        dim:    'rgba(0,120,40,0.35)',
      };
    }
    return cachedPalette;
  }

  let w = 0, h = 0, dpr = 1, cols = 0, drops = [];
  let raf = 0, live = false, last = 0;
  let cachedRows = 0; // кешируем rows()
  let prevW = 0, prevH = 0; // предыдущие размеры для умного ресайза

  const pick = () => CHARS[(Math.random() * CHARS.length) | 0];
  const rows = () => cachedRows;

  // «Заборчик»: каждая вторая колонка (нечётный индекс) кончается раньше остальных на SHORT_COL.
  // Полные колонки гаснут под градиентной «шторкой» (.hero::after: 120px тёмная / 300px светлая тема).
  // Укороченным колонкам шторка не достаёт, поэтому каждой под конец ставим свою узкую полоску
  // .matrix-fence с таким же градиентом (цвета по теме — в style.css). Полоска стоит над canvas,
  // но под шторкой hero, шириной в одну колонку, нижним краем — на конце колонки.
  const SHORT_COL = 0.20;
  let veilPx = 0;                           // высота шторки в px (зависит от темы)
  let fences = [];                          // [{ el, index }]
  const colHi = (index) => (index % 2 === 1)
    ? Math.max(4, Math.floor(cachedRows * (1 - SHORT_COL)))
    : cachedRows;

  function buildFence() {
    fences.forEach(f => f.el.remove());
    fences = [];
    drops.forEach(d => {
      if (d.index % 2 === 0) return;
      const el = document.createElement('div');
      el.className = 'matrix-fence';
      el.setAttribute('aria-hidden', 'true');
      el.style.left  = (d.x - CELL * 0.15) + 'px';
      el.style.width = (CELL * 0.9) + 'px';
      cv.parentNode.insertBefore(el, cv.nextSibling);
      fences.push({ el, index: d.index });
    });
    updateFence();
  }

  function updateFence() {
    try { veilPx = parseFloat(getComputedStyle(root, '::after').height) || 0; } catch (e) { veilPx = 0; }
    fences.forEach(f => {
      const bottom = colHi(f.index) * CELL;      // конец колонки
      f.el.style.height = veilPx + 'px';
      f.el.style.top    = (bottom - veilPx) + 'px';
    });
  }

  function makeCol(x, index) {
    const r = rows();
    const baseLength = 6 + (Math.random() * Math.max(1, r / 2) | 0);
    return {
      x,
      index,  // сохраняем индекс для сброса
      head:   -(Math.random() * r | 0),
      length: Math.max(3, baseLength),
      speed:  Math.random() < 0.75 ? 1 : 2,  // 75% = speed 1, 25% = speed 2
      chars:  Array.from({ length: r + 4 }, pick),
      tick:   0,
    };
  }

  function size() {
    const r = root.getBoundingClientRect();
    w = r.width; h = r.height;
    
    // Умный ресайз: пересоздавать колонки только при изменении ширины
    const widthChanged = Math.abs(w - prevW) > 1;
    const heightChanged = Math.abs(h - prevH) > 1;
    
    dpr = Math.min(devicePixelRatio || 1, RAIN_DPR);
    cv.width  = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font         = 'bold ' + CELL + 'px ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'top';
    
    const newRows = Math.ceil(h / CELL);
    
    // Сразу заливаем canvas цветом текущей темы (не пустой кадр)
    const p = palette();
    const light = getTheme() === 'light';
    ctx.fillStyle = light ? (document.body.classList.contains('fx-white') ? '#fff' : '#f2f3f7') : '#0a0a0a';
    ctx.fillRect(0, 0, w, h);
    
    if (widthChanged || prevW === 0) {
      // Полный пересчёт — изменилась ширина
      cachedRows = newRows;
      cols  = Math.ceil(w / COL_GAP);
      const totalWidth = (cols - 1) * COL_GAP;
      const offset = (w - totalWidth) / 2;
      drops = Array.from({ length: cols }, (_, i) => makeCol(offset + i * COL_GAP, i));
      buildFence();
    } else if (heightChanged) {
      // Только высота — подгоняем rows и дорастим chars
      const oldRows = cachedRows;
      cachedRows = newRows;
      if (newRows > oldRows) {
        drops.forEach(d => {
          while (d.chars.length < newRows + 4) {
            d.chars.push(pick());
          }
        });
      }
    }
    
    prevW = w;
    prevH = h;
    updateFence();
    
    // Сразу рисуем кадр, чтобы не было пустоты
    if (live || calm) draw();
  }

  function stepCol(d) {
    d.tick++;
    if (d.tick < d.speed) return;
    d.tick = 0;
    d.head++;
    // 12% шанс мутации случайного символа в хвосте (как в rain.py)
    if (Math.random() < 0.12) {
      const ri = Math.random() * d.chars.length | 0;
      d.chars[ri] = pick();
    }
    // Сброс колонки
    if (d.head - d.length > cachedRows) {
      d.head   = -(Math.random() * cachedRows / 2 | 0);
      const baseLength = 6 + (Math.random() * Math.max(1, cachedRows / 2) | 0);
      d.length = Math.max(3, baseLength);
      d.speed  = Math.random() < 0.75 ? 1 : 2;
      d.chars  = Array.from({ length: cachedRows + 4 }, pick);
    }
  }

  function draw(noStep) {
    const p = palette();
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);
    
    // Группируем символы по цвету
    const white = [], bright = [], mid = [], dim = [];
    
    for (const d of drops) {
      if (!noStep) stepCol(d);
      const start = Math.max(0, d.head - d.length);
      const end   = Math.min(colHi(d.index), d.head + 3);
      for (let row = start; row < end; row++) {
        const dist = d.head - row;
        const y    = row * CELL;
        const ch   = d.chars[row] || ' ';
        const item = { ch, x: d.x, y };
        
        if (dist === 0) {
          white.push(item);
        } else if (dist > 0 && dist <= 2) {
          bright.push(item);
        } else if (dist > 0 && dist <= d.length / 2) {
          mid.push(item);
        } else if (dist > 0 && dist <= d.length) {
          dim.push(item);
        }
      }
    }
    
    // Рисуем батчами
    if (white.length) {
      ctx.fillStyle = p.white;
      white.forEach(s => ctx.fillText(s.ch, s.x, s.y));
    }
    if (bright.length) {
      ctx.fillStyle = p.bright;
      bright.forEach(s => ctx.fillText(s.ch, s.x, s.y));
    }
    if (mid.length) {
      ctx.fillStyle = p.mid;
      mid.forEach(s => ctx.fillText(s.ch, s.x, s.y));
    }
    if (dim.length) {
      ctx.fillStyle = p.dim;
      dim.forEach(s => ctx.fillText(s.ch, s.x, s.y));
    }
    if (typeof window.__heroGlassDraw === 'function') window.__heroGlassDraw(true);
    window.dispatchEvent(new CustomEvent('hero:rendered'));
  }

  let startTimeout = null;
  
  function frame(now) {
    if (!live) return;
    if (now - last >= STEP) { last = now; draw(); }
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (live || calm) return;
    // ⚡ Запускаем на всех устройствах
    const heroVisible = window.__vis && window.__vis.hero;
    const tabVisible = document.visibilityState === 'visible';
    if (!heroVisible || !tabVisible) return;
    
    if (startTimeout) clearTimeout(startTimeout);
    startTimeout = setTimeout(() => {
      startTimeout = null;
      // Повторная проверка перед запуском
      if (!live && window.__vis && window.__vis.hero && document.visibilityState === 'visible') {
        live = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }, 250);
  }
  
  function stop() {
    if (startTimeout) {
      clearTimeout(startTimeout);
      startTimeout = null;
    }
    if (live) {
      live = false;
      cancelAnimationFrame(raf);
    }
  }

  size();
  if (calm) {
    for (let i = 0; i < 30; i++) draw();
  } else {
    // Слушатели видимости
    window.addEventListener('edel:vis', () => {
      if (window.__vis && window.__vis.hero) start();
      else stop();
    });
    
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') start();
      else stop();
    });
    
    start();
  }

  // Принудительная перерисовка при смене темы или fx-white (только при реальной смене)
  let lastThemeState = getTheme() + '|' + document.body.classList.contains('fx-white');
  const themeObserver = new MutationObserver(() => {
    const fxWhite = document.body.classList.contains('fx-white');
    const currentThemeState = getTheme() + '|' + fxWhite;
    if (currentThemeState !== lastThemeState) {
      lastThemeState = currentThemeState;
      lastTheme = null; // Сброс кеша палитры
      updateFence();    // высота шторки зависит от темы

      // ПОЛНОСТЬЮ очищаем canvas цветом НОВОЙ темы (включая #fff при fx-white)
      const light = getTheme() === 'light';
      ctx.fillStyle = light ? (fxWhite ? '#fff' : '#f2f3f7') : '#0a0a0a';
      ctx.fillRect(0, 0, w, h);

      // Перерисовываем текущие символы без сдвига капель, чтобы шторки совпали по цвету в 0 мс
      draw(true);
    }
  });
  themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // ResizeObserver вместо window resize с задержкой
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => {
      size();
    });
    ro.observe(root);
  } else {
    let t;
    addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => { size(); }, 180);
    });
  }
})();

/* ── APNG loop fallback ── */
(function () {
  const img = document.querySelector('.hero__laptop');
  if (!img) return;
  const src = img.src;
  // Перезагружаем src каждые N мс — грубо но работает для APNG без loop
  // Лучше всего задать loop прямо в APNG-файле
  // Этот код только как fallback если файл не зациклен
  // img.addEventListener('load', ...) не стреляет повторно для APNG
  // Поэтому просто убеждаемся что src валиден
  img.src = src;
})();

/* ═══════════════════════════════════════
   HERO CHAT — Animated WebP (W4HeroGreen.webp) + mouse-driven + Lottie fallback
═══════════════════════════════════════ */
(function () {
  var el = document.getElementById('heroLottie');
  if (!el) return;

  var HERO_URLS = {
    dark:  'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/W4HeroGreen.webp',
    light: 'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/W4HeroGrey.webp'
  };

  var cv = document.createElement('canvas');
  cv.setAttribute('content', 'drawable');
  cv.style.cssText = 'width:100%;height:100%;display:block;';
  el.appendChild(cv);
  var ctx = cv.getContext('2d');

  var atlases = { dark: null, light: null };
  var atlasPromises = { dark: null, light: null };
  function getThemeKey() {
    return document.body.classList.contains('theme-light') ? 'light' : 'dark';
  }
  var currentThemeKey = getThemeKey();

  var atlas = null;
  var cols = 1;
  var frameW = 250;
  var frameH = 250;
  var totalFrames = 59; // начальное значение до декода, обновится из файла
  var totalDurMs = 2457;
  var speed = window.__HERO_SPEED || 1;
  var framePos = 0;
  var lastDrawn = -1;
  var isPlaying = false;
  var rafId = 0;
  var lastTs = 0;
  var ready = false;
  var fallbackLottie = null;
  var pendingStartTime = 0;

  var isHovering = false;
  var resumeTimer = null;
  var mouseEnabled = false; // включается после лоадера
  var canMouseDrive = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  function drawFrame(idx, fromHover) {
    if (!ready || !atlas || !ctx) return;
    var i = ((Math.floor(idx) % totalFrames) + totalFrames) % totalFrames;
    if (i === lastDrawn) return;
    lastDrawn = i;
    var sx = (i % cols) * frameW;
    var sy = Math.floor(i / cols) * frameH;
    ctx.clearRect(0, 0, frameW, frameH);
    ctx.drawImage(atlas, sx, sy, frameW, frameH, 0, 0, frameW, frameH);
    if (fromHover) {
      window.dispatchEvent(new CustomEvent('hero:rendered'));
    }
  }

  function tick(now) {
    rafId = 0;
    if (!isPlaying || !ready || isHovering) return;
    if (!window.__vis || !window.__vis.hero || document.visibilityState !== 'visible') return;
    if (!lastTs) lastTs = now;
    var dt = Math.min(now - lastTs, 100);
    lastTs = now;
    framePos = (framePos + dt * (totalFrames / totalDurMs) * speed) % totalFrames;
    drawFrame(framePos, false);
    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafId || !isPlaying || !ready || isHovering) return;
    if (!window.__vis || !window.__vis.hero || document.visibilityState !== 'visible') return;
    lastTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
  }

  var anim = {
    get totalFrames() {
      return fallbackLottie ? fallbackLottie.totalFrames : totalFrames;
    },
    isReady: function () {
      return ready || !!fallbackLottie;
    },
    setSpeed: function (s) {
      speed = s || 1;
      if (fallbackLottie) fallbackLottie.setSpeed(speed);
    },
    play: function () {
      if (fallbackLottie) { fallbackLottie.play(); return; }
      isPlaying = true;
      if (!ready && !pendingStartTime) pendingStartTime = performance.now();
      startLoop();
    },
    pause: function () {
      if (fallbackLottie) { fallbackLottie.pause(); return; }
      isPlaying = false;
      stopLoop();
    },
    goToAndStop: function (f, isFrame) {
      if (fallbackLottie) { fallbackLottie.goToAndStop(f, isFrame); return; }
      isPlaying = false;
      stopLoop();
      framePos = ((f % totalFrames) + totalFrames) % totalFrames;
      drawFrame(framePos, isHovering);
    },
    goToAndPlay: function (f, isFrame) {
      if (fallbackLottie) { fallbackLottie.goToAndPlay(f, isFrame); return; }
      framePos = ((f % totalFrames) + totalFrames) % totalFrames;
      pendingStartTime = performance.now();
      isPlaying = true;
      drawFrame(framePos, false);
      startLoop();
    }
  };

  window.__heroLottieAnim = anim;

  // ── Pure-JS ANMF splitter fallback для iOS Safari 14–18 / Firefox (где нет ImageDecoder) ──
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function u24(b, o) { return b[o] | (b[o + 1] << 8) | (b[o + 2] << 16); }
  function tag4(b, o) { return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]); }

  function decodeViaImg(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function (err) { URL.revokeObjectURL(url); reject(err); };
      img.src = url;
    });
  }

  function decodeBlob(blob) {
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(blob).catch(function () { return decodeViaImg(blob); });
    }
    return decodeViaImg(blob);
  }

  function buildStandaloneWebP(fw, fh, sub) {
    var hasAlpha = false;
    var sp = 0;
    while (sp + 8 <= sub.length) {
      var st = tag4(sub, sp);
      var ss = u32(sub, sp + 4);
      if (st === 'ALPH' || st === 'VP8L') hasAlpha = true;
      sp += 8 + ss + (ss & 1);
    }
    var paddedLen = sub.length + (sub.length & 1);
    var riffSize = 4 + 18 + paddedLen;
    var out = new Uint8Array(8 + riffSize);
    // 'RIFF'
    out[0] = 82; out[1] = 73; out[2] = 70; out[3] = 70;
    out[4] = riffSize & 255; out[5] = (riffSize >> 8) & 255; out[6] = (riffSize >> 16) & 255; out[7] = (riffSize >>> 24) & 255;
    // 'WEBP'
    out[8] = 87; out[9] = 69; out[10] = 66; out[11] = 80;
    // 'VP8X'
    out[12] = 86; out[13] = 80; out[14] = 56; out[15] = 88;
    out[16] = 10; out[17] = 0; out[18] = 0; out[19] = 0;
    out[20] = hasAlpha ? 0x10 : 0x00;
    var wm1 = fw - 1, hm1 = fh - 1;
    out[24] = wm1 & 255; out[25] = (wm1 >> 8) & 255; out[26] = (wm1 >> 16) & 255;
    out[27] = hm1 & 255; out[28] = (hm1 >> 8) & 255; out[29] = (hm1 >> 16) & 255;
    out.set(sub, 30);
    return new Blob([out], { type: 'image/webp' });
  }

  async function decodeWebPChunks(buf) {
    var bytes = new Uint8Array(buf);
    if (tag4(bytes, 0) !== 'RIFF' || tag4(bytes, 8) !== 'WEBP') {
      throw new Error('Invalid WebP header');
    }
    var W = 250, H = 250;
    var frames = [];
    var pos = 12;
    while (pos + 8 <= bytes.length) {
      var tag = tag4(bytes, pos);
      var size = u32(bytes, pos + 4);
      var start = pos + 8;
      var payload = bytes.subarray(start, Math.min(start + size, bytes.length));
      if (tag === 'VP8X' && payload.length >= 10) {
        W = u24(payload, 4) + 1;
        H = u24(payload, 7) + 1;
      } else if (tag === 'ANMF' && payload.length >= 16) {
        var flags = payload[15];
        frames.push({
          fx: u24(payload, 0) * 2,
          fy: u24(payload, 3) * 2,
          fw: u24(payload, 6) + 1,
          fh: u24(payload, 9) + 1,
          dur: u24(payload, 12) || 42,
          dispose: (flags & 1) !== 0,
          noBlend: (flags & 2) !== 0,
          sub: payload.subarray(16)
        });
      }
      pos = start + size + (size & 1);
    }

    if (!frames.length) {
      var single = await decodeBlob(new Blob([bytes], { type: 'image/webp' }));
      var sw = single.width || W, sh = single.height || H;
      var sc = document.createElement('canvas');
      sc.width = sw; sc.height = sh;
      sc.getContext('2d').drawImage(single, 0, 0);
      if (typeof single.close === 'function') single.close();
      return { atlas: sc, cols: 1, frameW: sw, frameH: sh, count: 1, totalDur: 2500 };
    }

    var bitmaps = [];
    for (var bi = 0; bi < frames.length; bi += 8) {
      var batch = await Promise.all(frames.slice(bi, bi + 8).map(function (f) {
        return decodeBlob(buildStandaloneWebP(f.fw, f.fh, f.sub));
      }));
      for (var bj = 0; bj < batch.length; bj++) bitmaps.push(batch[bj]);
      if (bi + 8 < frames.length) {
        await new Promise(function (r) { setTimeout(r, 0); });
      }
    }

    var count = frames.length;
    var cCols = Math.ceil(Math.sqrt(count));
    var cRows = Math.ceil(count / cCols);
    var workCv = document.createElement('canvas');
    workCv.width = W; workCv.height = H;
    var workCtx = workCv.getContext('2d');
    var atlasCv = document.createElement('canvas');
    atlasCv.width = cCols * W; atlasCv.height = cRows * H;
    var atlasCtx = atlasCv.getContext('2d');

    var totalDur = 0;
    var prev = null;
    for (var i = 0; i < count; i++) {
      var f = frames[i];
      if (prev && prev.dispose) {
        workCtx.clearRect(prev.fx, prev.fy, prev.fw, prev.fh);
      }
      if (f.noBlend) {
        workCtx.clearRect(f.fx, f.fy, f.fw, f.fh);
      }
      workCtx.drawImage(bitmaps[i], f.fx, f.fy, f.fw, f.fh);
      if (bitmaps[i] && typeof bitmaps[i].close === 'function') bitmaps[i].close();
      atlasCtx.drawImage(workCv, (i % cCols) * W, Math.floor(i / cCols) * H);
      totalDur += f.dur;
      prev = f;
    }
    return { atlas: atlasCv, cols: cCols, frameW: W, frameH: H, count: count, totalDur: totalDur || 2457 };
  }

  async function decodeWithImageDecoder(buf) {
    var dec = new ImageDecoder({ data: buf, type: 'image/webp' });
    await dec.tracks.ready;
    var track = dec.tracks.selectedTrack;
    var count = (track && track.frameCount) ? track.frameCount : 1;
    var r0 = await dec.decode({ frameIndex: 0 });
    var W = r0.image.displayWidth || r0.image.codedWidth || 250;
    var H = r0.image.displayHeight || r0.image.codedHeight || 250;
    var cCols = Math.ceil(Math.sqrt(count));
    var cRows = Math.ceil(count / cCols);
    var atlasCv = document.createElement('canvas');
    atlasCv.width = cCols * W; atlasCv.height = cRows * H;
    var atlasCtx = atlasCv.getContext('2d');
    var totalDur = 0;
    try {
      atlasCtx.drawImage(r0.image, 0, 0, W, H);
      totalDur += r0.image.duration ? r0.image.duration / 1000 : 42;
    } finally {
      r0.image.close();
    }
    for (var i = 1; i < count; i++) {
      var ri = await dec.decode({ frameIndex: i });
      try {
        atlasCtx.drawImage(ri.image, (i % cCols) * W, Math.floor(i / cCols) * H, W, H);
        totalDur += ri.image.duration ? ri.image.duration / 1000 : 42;
      } finally {
        ri.image.close();
      }
    }
    dec.close();
    return { atlas: atlasCv, cols: cCols, frameW: W, frameH: H, count: count, totalDur: totalDur || 2457 };
  }

  function applyAtlas(data, redrawNow) {
    if (!data || !cv || !ctx) return;
    var prevCount = totalFrames || 59;
    var phase01 = ((framePos % prevCount) + prevCount) % prevCount / prevCount;
    atlas = data.atlas;
    cols = data.cols;
    frameW = data.frameW;
    frameH = data.frameH;
    totalFrames = data.count;
    totalDurMs = data.totalDur;
    if (cv.width !== frameW || cv.height !== frameH) {
      cv.width = frameW;
      cv.height = frameH;
    }
    var wasReady = ready;
    framePos = phase01 * totalFrames;
    ready = true;
    el.classList.add('is-webp');
    lastDrawn = -1;
    if (redrawNow) drawFrame(framePos, true);
    if (!wasReady) window.dispatchEvent(new CustomEvent('hero:webpReady'));
  }

  function loadThemeAtlas(key) {
    if (atlases[key]) return Promise.resolve(atlases[key]);
    if (atlasPromises[key]) return atlasPromises[key];

    atlasPromises[key] = (async function () {
      var resp = await fetch(HERO_URLS[key], { mode: 'cors' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      var buf = await resp.arrayBuffer();
      var decoded;
      if (typeof ImageDecoder === 'function') {
        try {
          decoded = await decodeWithImageDecoder(buf);
        } catch (e) {
          decoded = await decodeWebPChunks(buf);
        }
      } else {
        decoded = await decodeWebPChunks(buf);
      }
      atlases[key] = decoded;
      return decoded;
    })();
    return atlasPromises[key];
  }

  function startLottieFallback(err) {
    if (fallbackLottie || ready) return;
    console.warn('[heroWebP] fallback to Lottie:', err);
    if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
    cv = null; ctx = null;
    if (typeof lottie !== 'undefined') {
      fallbackLottie = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: true,
        autoplay: false,
        path: 'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/Edelweiss.json',
      });
      fallbackLottie.setSpeed(speed);
      window.dispatchEvent(new CustomEvent('hero:webpReady'));
      if (mouseEnabled && !isHovering && window.__vis && window.__vis.hero) {
        fallbackLottie.play();
      }
    }
  }

  var otherPreloadScheduled = false;
  function scheduleOtherThemePreload() {
    if (otherPreloadScheduled || fallbackLottie) return;
    otherPreloadScheduled = true;
    var otherKey = getThemeKey() === 'light' ? 'dark' : 'light';
    if (atlases[otherKey]) return;
    function runPreload() {
      loadThemeAtlas(otherKey).then(function (otherData) {
        if (getThemeKey() === otherKey && !fallbackLottie) {
          applyAtlas(otherData, true);
          if (mouseEnabled && !isHovering) startLoop();
        }
      }).catch(function () {});
    }
    setTimeout(function () {
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(runPreload, { timeout: 2000 });
      } else {
        runPreload();
      }
    }, 2200);
  }

  async function initHeroWebP() {
    var firstKey = getThemeKey();
    try {
      var firstData = await loadThemeAtlas(firstKey);
      if (getThemeKey() === firstKey) {
        applyAtlas(firstData, false);
        if (isPlaying && pendingStartTime) {
          var elapsed = Math.max(0, performance.now() - pendingStartTime);
          framePos = (framePos + elapsed * (totalFrames / totalDurMs) * speed) % totalFrames;
        }
        drawFrame(framePos, true);
        if (mouseEnabled && !isHovering) startLoop();
      }
      if (mouseEnabled) scheduleOtherThemePreload();
    } catch (err) {
      startLottieFallback(err);
    }
  }

  initHeroWebP();

  // Синхронизация WebP при переключении День <-> Ночь (без потери текущей фазы)
  new MutationObserver(function () {
    var nextKey = getThemeKey();
    if (nextKey === currentThemeKey) return;
    currentThemeKey = nextKey;
    if (fallbackLottie) return;
    var cached = atlases[nextKey];
    if (cached) {
      applyAtlas(cached, true);
    } else {
      loadThemeAtlas(nextKey).then(function (data) {
        if (getThemeKey() === nextKey && !fallbackLottie) {
          applyAtlas(data, true);
          if (mouseEnabled && !isHovering) startLoop();
        }
      }).catch(function () {});
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // Разрешаем управление после скрытия лоадера
  document.addEventListener('loaderDone', function () {
    mouseEnabled = true;
    updatePlayState(); // стартуем если hero виден
    if (ready && !fallbackLottie) scheduleOtherThemePreload();
  });

  // ⚡ Управление паузой по видимости
  function updatePlayState() {
    var visible = window.__vis && window.__vis.hero && document.visibilityState === 'visible';
    if (!visible) {
      anim.pause();
      isHovering = false;
      clearTimeout(resumeTimer);
    } else if (mouseEnabled && !isHovering) {
      anim.play();
    }
  }
  window.addEventListener('edel:vis', updatePlayState);
  document.addEventListener('visibilitychange', updatePlayState);
  updatePlayState();

  // Mouse-driven ТОЛЬКО на устройствах с точной мышью (на телефонах/тапах отключён)
  if (canMouseDrive) {
    var RADIUS = 160;
    var cachedCenter = null;

    function invalidateCenter() { cachedCenter = null; }
    window.addEventListener('resize', invalidateCenter, { passive: true });
    window.addEventListener('scroll', invalidateCenter, { passive: true });
    window.addEventListener('load', invalidateCenter);

    function getCenterOf(target) {
      if (!cachedCenter) {
        var r = target.getBoundingClientRect();
        cachedCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
      return cachedCenter;
    }

    document.addEventListener('mousemove', function (e) {
      if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
      var count = fallbackLottie ? fallbackLottie.totalFrames : (ready ? totalFrames : 0);
      if (!count || !mouseEnabled) return;
      if (!window.__vis || !window.__vis.hero) return; // ⚡ skip когда !visible
      var c = getCenterOf(el);
      var dx = e.clientX - c.x;
      var dy = e.clientY - c.y;
      var dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < RADIUS) {
        if (!isHovering) {
          isHovering = true;
          anim.pause();
          clearTimeout(resumeTimer);
        }
        // Угол от -PI до PI, сдвигаем чтобы 0 был сверху (-PI/2)
        var angle = Math.atan2(dy, dx) + Math.PI / 2;
        if (angle < 0) angle += Math.PI * 2;
        // Нормализуем в 0..1
        var progress = angle / (Math.PI * 2);
        anim.goToAndStop(progress * count, true);
      } else {
        if (isHovering) {
          isHovering = false;
          // Плавный возврат к автоплею через 300ms
          resumeTimer = setTimeout(function () {
            if (window.__vis && window.__vis.hero && !isHovering) anim.play();
          }, 300);
        }
      }
    }, { passive: true });
  }
})();





/* ═══════════════════════════════════════
   CONTACT FOLDER TABS (mobile)
═══════════════════════════════════════ */
(function () {
  if (window.innerWidth > 860) return;

  var folder = document.getElementById('contactFolder');
  var tabs   = Array.from(document.querySelectorAll('#contactFolderTabs .contact-folder__tab'));
  var pages  = Array.from(document.querySelectorAll('#contactFolderPanel .contact-folder__page'));
  var cards  = Array.from(document.querySelectorAll('.cstack .cstack__card'));
  if (!folder || !tabs.length || !cards.length) return;

  // Клонируем содержимое каждой карточки в соответствующую страницу по data-card
  cards.forEach(function(card) {
    var page = document.querySelector('#contactFolderPanel .contact-folder__page[data-card="' + card.dataset.card + '"]');
    if (!page) return;
    var wrap = card.querySelector('.cform__wrap');
    if (wrap) {
      var clone = wrap.cloneNode(true);
      // КРИТИЧНО: снимаем inert (он был поставлен на боковые карточки в cstack)
      clone.removeAttribute('inert');
      clone.querySelectorAll('[inert]').forEach(function(el) {
        el.removeAttribute('inert');
      });
      // Убираем border-radius у header
      var header = clone.querySelector('.cform__header');
      if (header) header.style.borderRadius = '0';
      // Убираем все дублирующиеся id в клоне (формы, инпуты, кнопки, донат-элементы)
      clone.querySelectorAll('[id]').forEach(function(el) {
        el.removeAttribute('id');
      });
      clone.querySelectorAll('form').forEach(function(f) {
        f.addEventListener('submit', function(e) { e.preventDefault(); });
      });
      // Синхронизируем класс .is-checked для чекбоксов/радио
      clone.querySelectorAll('.cform__check input').forEach(function(inp) {
        var lbl = inp.closest('.cform__check');
        if (lbl) lbl.classList.toggle('is-checked', inp.checked);
      });
      page.appendChild(clone);
    }
  });

  function switchTo(idx) {
    tabs.forEach(function(t, i)  { t.classList.toggle('is-active', i === idx); });
    pages.forEach(function(p, i) { p.classList.toggle('is-active', i === idx); });
    if (pages[idx] && window.__centerChecks) window.__centerChecks(pages[idx]);
  }

  tabs.forEach(function(tab, i) {
    tab.addEventListener('click', function() { switchTo(i); });
  });

  switchTo(1);
})();

/* ═══════════════════════════════════════
   SUBMIT BUTTONS — единая обработка для ПК (.cstack) и мобильной версии (.contact-folder)
═══════════════════════════════════════ */
(function () {
  function telegramDisintegrate(form) {
    if (!form) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var particles = [];
    var off = document.createElement('canvas');
    var octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) return;

    function sampleRectText(el, text, isChip) {
      var rect = el.getBoundingClientRect();
      var w = Math.round(rect.width), h = Math.round(rect.height);
      if (w < 4 || h < 4 || !text) return;

      var cs = getComputedStyle(el);
      off.width = w;
      off.height = h;
      octx.clearRect(0, 0, w, h);

      if (isChip) {
        octx.fillStyle = cs.borderColor || 'rgba(180, 210, 190, 0.5)';
        octx.fillRect(1, 1, w - 2, h - 2);
        octx.clearRect(2, 2, w - 4, h - 4);
      }

      var fontSize = parseFloat(cs.fontSize) || 14;
      var lineH = parseFloat(cs.lineHeight) || fontSize * 1.35;
      if (isNaN(lineH)) lineH = fontSize * 1.35;
      octx.font = (cs.fontWeight || '400') + ' ' + fontSize + 'px ' + (cs.fontFamily || 'sans-serif');
      octx.fillStyle = cs.color || '#ffffff';
      octx.textBaseline = 'top';

      var padL = parseFloat(cs.paddingLeft) || 0;
      var padR = parseFloat(cs.paddingRight) || 0;
      var padT = parseFloat(cs.paddingTop) || 0;
      var maxW = Math.max(20, w - padL - padR);

      if (el.tagName === 'TEXTAREA') {
        var paras = String(text).split(/\r?\n/);
        var y = padT;
        for (var p = 0; p < paras.length; p++) {
          var words = paras[p].split(' ');
          var line = '';
          for (var wi = 0; wi < words.length; wi++) {
            var test = line ? line + ' ' + words[wi] : words[wi];
            if (octx.measureText(test).width > maxW && line) {
              octx.fillText(line, padL, y);
              y += lineH;
              line = words[wi];
            } else {
              line = test;
            }
          }
          if (line) { octx.fillText(line, padL, y); y += lineH; }
          if (y > h) break;
        }
      } else if (isChip) {
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.fillText(text, w / 2, h / 2, maxW);
      } else {
        octx.textBaseline = 'middle';
        octx.fillText(text, padL, h / 2, maxW);
      }

      var img = octx.getImageData(0, 0, w, h).data;
      var step = 2;
      var localPts = [];
      var maxPx = 1;
      for (var py = 0; py < h; py += step) {
        for (var px = 0; px < w; px += step) {
          var idx = (py * w + px) * 4;
          var a = img[idx + 3];
          if (a < 45) continue;
          if (px > maxPx) maxPx = px;
          localPts.push({ px: px, py: py, r: img[idx], g: img[idx + 1], b: img[idx + 2], a: a });
        }
      }
      for (var k = 0; k < localPts.length; k++) {
        var pt = localPts[k];
        var waveDelay = (pt.px / maxPx) * 220 + Math.random() * 90;
        var baseAngle = -0.55 + (Math.random() - 0.5) * 2.2;
        var speed = 0.45 + Math.random() * 1.55;
        particles.push({
          x: rect.left + pt.px,
          y: rect.top + pt.py,
          vx: Math.cos(baseAngle) * speed,
          vy: Math.sin(baseAngle) * speed - 0.25,
          turbAmp: 0.45 + Math.random() * 1.35,
          turbFreq: 0.008 + Math.random() * 0.014,
          turbSeed: Math.random() * Math.PI * 2,
          size: 1.4 + Math.random() * 1.5,
          r: pt.r,
          g: pt.g,
          b: pt.b,
          alpha: pt.a / 255,
          life: 0,
          maxLife: 1020 + Math.random() * 600,
          delay: waveDelay
        });
      }
    }

    form.querySelectorAll('.cform__input, .cform__textarea, .cform__contact-input').forEach(function (el) {
      var v = (el.value || '').trim();
      if (v) sampleRectText(el, el.value, false);
    });
    form.querySelectorAll('.cform__attach-chip').forEach(function (chip) {
      var t = (chip.textContent || '').trim();
      if (t) sampleRectText(chip, t, true);
    });

    // Ограничим общее количество частиц на очень длинных текстах, чтобы держалось стабильно 60 FPS
    if (particles.length > 2200) {
      var stride = Math.ceil(particles.length / 2200);
      particles = particles.filter(function (_, i) { return i % stride === 0; });
    }
    if (!particles.length) return;

    var overlay = document.createElement('canvas');
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    overlay.width = Math.round(window.innerWidth * dpr);
    overlay.height = Math.round(window.innerHeight * dpr);
    overlay.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;';
    document.body.appendChild(overlay);
    var ctx = overlay.getContext('2d');
    ctx.scale(dpr, dpr);

    var startTs = null;
    var prevTs = null;
    function frame(ts) {
      if (!startTs) { startTs = ts; prevTs = ts; }
      var elapsed = ts - startTs;
      var dt = Math.min(ts - prevTs, 34);
      prevTs = ts;
      var dtScale = dt / 16.67;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      var alive = 0;

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (elapsed < p.delay) {
          ctx.fillStyle = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + p.alpha.toFixed(3) + ')';
          ctx.fillRect(p.x, p.y, p.size, p.size);
          alive++;
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        var prog = p.life / p.maxLife;
        // Турбулентное завихрение, зависящее от текущей позиции и времени
        var angle = Math.sin(p.x * 0.025 + p.life * p.turbFreq + p.turbSeed) * 2.4
                  + Math.cos(p.y * 0.03 - p.life * p.turbFreq * 1.3) * 1.8;
        p.vx += Math.cos(angle) * p.turbAmp * 0.065 * dtScale;
        p.vy += (Math.sin(angle) * p.turbAmp * 0.065 - 0.018) * dtScale;
        p.vx *= 0.992;
        p.vy *= 0.992;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        var curAlpha = p.alpha * (1 - Math.pow(prog, 1.7));
        if (curAlpha <= 0.015) continue;

        ctx.fillStyle = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + curAlpha.toFixed(3) + ')';
        var curSize = p.size * (1 - prog * 0.5);
        ctx.fillRect(p.x, p.y, curSize, curSize);
        alive++;
      }

      if (alive > 0 && elapsed < 2200) {
        requestAnimationFrame(frame);
      } else {
        overlay.remove();
      }
    }
    requestAnimationFrame(frame);
  }

  document.querySelectorAll('.cform__wrap .send-btn').forEach(function (btn) {
    var wrap = btn.closest('.cform__wrap');
    var form = wrap ? wrap.querySelector('form.cform, form') : null;

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (btn.disabled) return;

      btn.disabled = true;

      var payload = null;
      var rawFiles = [];
      if (form && location.protocol !== 'file:') {
        var kind = form.dataset.form === 'feedback' ? 'feedback' : 'order';
        var contacts = [];
        form.querySelectorAll('.cform__contact-slot').forEach(function (slot) {
          var inp = slot.querySelector('.cform__contact-input');
          var v = inp ? (inp.value || '').trim() : '';
          if (v) contacts.push({ channel: slot.dataset.channel || 'contact', value: v });
        });
        payload = { kind: kind, contacts: contacts };
        if (kind === 'order') {
          payload.types = Array.from(form.querySelectorAll('input[name="type"]:checked')).map(function (c) { return c.value; });
          var taskEl = form.querySelector('[name="name"]');
          var commEl = form.querySelector('[name="comment"]');
          payload.task = taskEl ? taskEl.value.trim() : '';
          payload.comment = commEl ? commEl.value.trim() : '';
        } else {
          var msgEl = form.querySelector('[name="fb_message"]');
          payload.message = msgEl ? msgEl.value.trim() : '';
          var fi = form.querySelector('input[type="file"]');
          if (fi && fi.files && fi.files.length) rawFiles = Array.from(fi.files);
        }
      }

      if (form) {
        requestAnimationFrame(function () {
          telegramDisintegrate(form);
          form.classList.add('is-telegram-vanish');
          // Стираем только текст и файлы, оставляя слоты контактов открытыми на время распада частиц
          form.querySelectorAll('.cform__input, .cform__textarea, .cform__contact-input').forEach(function (inp) {
            inp.value = '';
          });
          form.querySelectorAll('.cform__check.is-checked').forEach(function (c) {
            c.classList.remove('is-checked');
          });
          form.querySelectorAll('input[type="file"]').forEach(function (fi) {
            fi.value = '';
            fi.dispatchEvent(new CustomEvent('cform:resetfiles'));
          });
          form.querySelectorAll('.cform__attach').forEach(function (att) {
            att.classList.remove('has-files');
          });
          form.querySelectorAll('.cform__attach-list').forEach(function (list) {
            list.innerHTML = '';
          });
          form.querySelectorAll('.cform__attach-error').forEach(function (er) {
            er.textContent = '';
            er.classList.remove('is-visible');
          });
          form.dispatchEvent(new Event('change', { bubbles: true }));
        });
      }

      if (payload) {
        (async function () {
          try {
            if (rawFiles.length) {
              payload.files = await Promise.all(rawFiles.map(function (file) {
                return new Promise(function (resolve) {
                  var r = new FileReader();
                  r.onload = function () {
                    var b64 = String(r.result || '').split(',')[1] || '';
                    resolve({ name: file.name, type: file.type || 'application/octet-stream', data: b64 });
                  };
                  r.onerror = function () { resolve(null); };
                  r.readAsDataURL(file);
                });
              }));
              payload.files = payload.files.filter(Boolean);
            }
            await fetch('/api/lead', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
          } catch (err) {
            console.warn('[lead] send error:', err);
          }
        })();
      }

      // После того как частицы улетели (~650мс), проявляем плейсхолдеры и закрываем слоты контактов заглушками
      setTimeout(function () {
        if (form) {
          form.classList.remove('is-telegram-vanish');
          form.querySelectorAll('.cform__contact-slot').forEach(function (slot) {
            slot.classList.remove('is-filled', 'is-editing');
          });
        }
      }, 650);

      setTimeout(function () {
        btn.disabled = false;
      }, 2100);
    });
  });
})();

/* ═══════════════════════════════════════
   DONATE — копирование + слайд-QR (работает и в .cstack, и в .contact-folder)
═══════════════════════════════════════ */
(function () {
  function copyText(text, btn) {
    if (!text) return;
    function done() {
      if (!btn) return;
      btn.classList.add('copied');
      setTimeout(function () { btn.classList.remove('copied'); }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        fallbackCopy(text);
        done();
      });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) {}
  }

  document.querySelectorAll('.cform--donate').forEach(function (donateWrap) {
    var wrap      = donateWrap.closest('.cform__wrap') || donateWrap.parentElement;
    var slider    = donateWrap.querySelector('.donate__slider');
    var listSlide = donateWrap.querySelector('.donate__slide--list');
    var qrCanvas  = donateWrap.querySelector('.donate__qr-canvas-inline');
    var addrEl    = donateWrap.querySelector('.donate__qr-addr');
    var grid      = donateWrap.querySelector('.donate__grid');
    if (!slider || !grid) return;

    function openQr(address, net) {
      if (!address || typeof QRCode === 'undefined' || !qrCanvas) return;

      qrCanvas.innerHTML = '';
      var isDark = !document.body.classList.contains('theme-light');

      if (listSlide) {
        var listH = listSlide.getBoundingClientRect().height;
        if (listH > 0) slider.style.height = listH + 'px';
      }

      new QRCode(qrCanvas, {
        text:         address,
        width:        256,
        height:       256,
        colorDark:    isDark ? '#4daf6a' : '#1a1c26',
        colorLight:   isDark ? '#101f12' : '#f2f3f7',
        correctLevel: QRCode.CorrectLevel.M,
      });

      setTimeout(function () {
        var img = qrCanvas.querySelector('img');
        if (img) {
          img.removeAttribute('style');
          img.style.width = '75%';
          img.style.height = 'auto';
          img.style.display = 'block';
          img.style.borderRadius = '4px';
        }
      }, 50);

      if (addrEl) addrEl.textContent = net || '';
      slider.classList.add('qr-open');
    }

    function closeQr() {
      slider.classList.remove('qr-open');
      slider.style.height = '';
    }

    grid.addEventListener('click', function (e) {
      if (slider.classList.contains('qr-open')) return;

      var qrBtn = e.target.closest('[data-qr]');
      if (qrBtn && qrBtn.getAttribute('aria-label') === 'QR-код') {
        e.stopPropagation();
        openQr(qrBtn.dataset.qr || qrBtn.dataset.copy, qrBtn.dataset.net || '');
        return;
      }

      var copyBtn = e.target.closest('.donate__copy[aria-label="Скопировать"]');
      if (copyBtn) {
        e.stopPropagation();
        copyText(copyBtn.dataset.copy, copyBtn);
        return;
      }

      // На мобильных: клик по всей плашке валюты копирует адрес
      if (window.innerWidth <= 860) {
        var cell = e.target.closest('.donate__cell');
        if (cell) {
          var cellCopy = cell.querySelector('.donate__copy[aria-label="Скопировать"]');
          if (cellCopy) copyText(cellCopy.dataset.copy, cellCopy);
        }
      }
    });

    if (listSlide) {
      listSlide.addEventListener('click', function (e) {
        if (!slider.classList.contains('qr-open')) return;
        e.stopPropagation();
        e.preventDefault();
        closeQr();
      }, true);
    }
  });
})();

/* ═══════════════════════════════════════
   MARQUEE — бегущая строка для длинных названий кейсов (мобиле)
═══════════════════════════════════════ */
(function () {
  if (window.innerWidth > 860) return;

  function initMarquee() {
    document.querySelectorAll('.case-item__title').forEach(function (el) {
      var parent = el.parentElement; /* .case-item__meta */
      if (!parent) return;
      var parentW = parent.offsetWidth;
      var textW   = el.scrollWidth;
      if (textW > parentW) {
        var offset = -(textW - parentW);
        el.style.setProperty('--marquee-offset', offset + 'px');
        el.classList.add('is-marquee');
        /* случайный старт чтобы не все анимировались одновременно */
        el.style.animationDelay = (Math.random() * -4) + 's';
      } else {
        el.classList.remove('is-marquee');
        el.style.removeProperty('--marquee-offset');
      }
    });
  }

  /* запускаем после рендера */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMarquee);
  } else {
    setTimeout(initMarquee, 200);
  }
  window.addEventListener('resize', initMarquee);
})();


/* ═══════════════════════════════════════
   REASONING PLACEHOLDER ANIMATION
   ОТКЛЮЧЕНО: используется reasoning_fix.js
═══════════════════════════════════════ */
/*
(function () {
  var reasoningTextEl = document.getElementById('reasoningText');
  if (!reasoningTextEl) return;

  var phrases = [
    'Deploying to production',
    'Compiling sources',
    'Running tests',
    'Building artifacts',
    'Pushing to remote',
    'Installing dependencies',
    'Analyzing bundle',
    'Optimizing assets',
    'Syncing database',
    'Generating types',
    'Linting codebase',
    'Checking updates'
  ];

  var currentIndex = 0;

  function updatePhrase() {
    // Fade out
    reasoningTextEl.style.transition = 'opacity 0.3s ease';
    reasoningTextEl.style.opacity = '0';
    
    setTimeout(function() {
      // Меняем текст
      reasoningTextEl.textContent = phrases[currentIndex];
      currentIndex = (currentIndex + 1) % phrases.length;
      
      // Fade in
      reasoningTextEl.style.opacity = '1';
    }, 300);
  }

  setInterval(updatePhrase, 4000);
  
  // Первый запуск
  reasoningTextEl.textContent = phrases[0];
  currentIndex = 1;
})();
*/


/* ═══════════════════════════════════════
   CASES FOLDER INTRO DISMISS
═══════════════════════════════════════ */
(function () {
  var introEl = document.getElementById('casesFolderIntro');
  var dismissBtn = document.getElementById('casesFolderIntroDismiss');
  
  if (!introEl || !dismissBtn) return;
  
  function hideIntro() {
    introEl.classList.add('is-hidden');
    setTimeout(function() {
      introEl.style.display = 'none';
    }, 300);
  }
  
  dismissBtn.addEventListener('click', hideIntro);
})();


/* ═══════════════════════════════════════
   BINARY GRID ANIMATION
═══════════════════════════════════════ */
(function () {
  const grid = document.getElementById('binaryGrid');
  if (!grid || getComputedStyle(grid).display === 'none') return;

  // Вычисляем количество ячеек на основе размера экрана
  const cellSize = 48;
  const cols = Math.ceil(window.innerWidth / cellSize);
  const rows = Math.ceil(window.innerHeight / cellSize);
  const totalCells = cols * rows;

  // Создаём сетку с 0 и 1
  for (let i = 0; i < totalCells; i++) {
    const span = document.createElement('span');
    span.textContent = Math.random() > 0.5 ? '0' : '1';
    
    // Случайная задержка для каждой ячейки (от 0 до 2.6 секунд)
    const randomDelay = Math.random() * 2.6;
    // Случайная длительность (от 2 до 4 секунд) — на 35% быстрее
    const randomDuration = 2 + Math.random() * 2;
    
    span.style.animationDelay = `${randomDelay}s`;
    span.style.animationDuration = `${randomDuration}s`;
    
    grid.appendChild(span);
  }

  // Пересоздаём сетку при изменении размера окна
  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      grid.innerHTML = '';
      const newCols = Math.ceil(window.innerWidth / cellSize);
      const newRows = Math.ceil(window.innerHeight / cellSize);
      const newTotal = newCols * newRows;
      
      for (let i = 0; i < newTotal; i++) {
        const span = document.createElement('span');
        span.textContent = Math.random() > 0.5 ? '0' : '1';
        const randomDelay = Math.random() * 2.6;
        const randomDuration = 2 + Math.random() * 2;
        span.style.animationDelay = `${randomDelay}s`;
        span.style.animationDuration = `${randomDuration}s`;
        grid.appendChild(span);
      }
    }, 300);
  });
})();

/* Mobile-friendly REASONING animation
   ОТКЛЮЧЕНО: используется reasoning_fix.js
*/
/*
(function () {
  var el = document.getElementById('reasoningText');
  if (!el) return;
  var phrases = ['Deploying to production','Compiling sources','Running tests','Building artifacts','Pushing to remote','Installing dependencies','Analyzing bundle','Optimizing assets','Syncing database','Generating types','Linting codebase','Checking updates'];
  var idx = 0, timer = null;
  function update() {
    el.style.opacity = '0';
    setTimeout(function() {
      el.textContent = phrases[idx];
      idx = (idx + 1) % phrases.length;
      el.style.opacity = '1';
    }, 300);
  }
  function start() {
    if (timer) return;
    el.textContent = phrases[0];
    el.style.opacity = '1';
    idx = 1;
    timer = setInterval(update, 4000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
  document.addEventListener('touchstart', start, { once: true, passive: true });
})();
*/


/* ═══════════════════════════════════════
   ЦВЕТОВЫЕ ФИЛЬТРЫ
   • жёлтый — когда пропал интернет
   • красный HUD-удар — по клику на селектор модели (короткая вспышка)
   • красный режим — переключатель кнопки микрофона (постоянный)
   Стили: .fx / .fx-offline / .fx-hit / .fx-red в style.css
═══════════════════════════════════════ */
(function () {
  function mk(cls) {
    var d = document.createElement('div');
    d.className = 'fx ' + cls;
    d.setAttribute('aria-hidden', 'true');
    document.body.appendChild(d);
    return d;
  }
  var off = mk('fx-offline');
  var hit = mk('fx-hit');
  var red = mk('fx-red');
  var pulse = mk('fx-pulse');   // оффлайн: вместо красной вспышки — короткая подсветка (чуть светлее)

  // Пока активен любой эффект — в светлой теме фон страницы и матрицы белый (см. .fx-white)
  function syncWhite() {
    var on = off.classList.contains('is-on') || hit.classList.contains('is-active') || red.classList.contains('is-on');
    document.body.classList.toggle('fx-white', on);
  }

  // ═══ Offline (жёлтый) ═══
  var forced = null;
  function syncNet() {
    var isOff = forced === null ? navigator.onLine === false : forced;
    off.classList.toggle('is-on', isOff);
    syncWhite();
  }
  window.addEventListener('offline', syncNet);
  window.addEventListener('online', syncNet);
  syncNet();

  // ═══ HUD hit (анимация ошибки) ═══
  // Возвращает режим, в котором отработала ошибка:
  //   'offline' — сайт уже жёлтый: красный фильтр не накладываем, просто краткая подсветка яркости
  //   'red'     — красный режим уже включён: второй фильтр дал бы фиолетовый, поэтому оверлей не играем,
  //               подсвечиваются только рамки полей (их делает вызывающий код, см. flashFields)
  //   'hit'     — обычная красная вспышка
  var redOn = false;
  function fireHit() {
    if (off.classList.contains('is-on')) {
      pulse.classList.remove('is-active');
      void pulse.offsetWidth;
      pulse.classList.add('is-active');
      return 'offline';
    }
    if (redOn) return 'red';
    hit.classList.remove('is-active');
    void hit.offsetWidth;
    hit.classList.add('is-active');
    syncWhite();
    return 'hit';
  }
  hit.addEventListener('animationend', function () { hit.classList.remove('is-active'); syncWhite(); });
  pulse.addEventListener('animationend', function () { pulse.classList.remove('is-active'); });

  // ═══ Red mode (постоянный красный, кнопка микрофона) ═══
  function toggleRed(state) {
    redOn = state === undefined ? !redOn : !!state;
    red.classList.toggle('is-on', redOn);
    document.body.classList.toggle('fx-red-on', redOn);   // CSS подбирает цвет рамки под активный красный фильтр
    syncWhite();
    var micBtn = document.querySelector('.hero__chat-icon-btn[aria-label="Голос"]');
    if (micBtn) {
      micBtn.setAttribute('aria-pressed', redOn ? 'true' : 'false');
      micBtn.classList.toggle('is-red-active', redOn);
    }
  }

  // ═══ Click handlers ═══
  var toolbarRight = document.querySelector('.hero__chat-toolbar-right');
  if (toolbarRight) {
    toolbarRight.addEventListener('click', function (e) {
      var micBtn = e.target.closest('.hero__chat-icon-btn[aria-label="Голос"]');
      if (micBtn) {
        e.stopPropagation();
        toggleRed();
        return;
      }
      
      // Самый правый значок (волны, «Уровень») — тест: вкл/выкл жёлтую offline-тему
      var waveBtn = e.target.closest('.hero__chat-icon-btn[aria-label="Уровень"]');
      if (waveBtn) {
        forced = (forced === true) ? null : true;   // null = снова следить за navigator.onLine
        syncNet();
        return;
      }

      // Остальные кнопки в toolbar-right → hit
      var anyBtn = e.target.closest('.hero__chat-icon-btn, .hero__chat-model-name, .hero__chat-quality, .hero__chat-sep');
      if (anyBtn) {
        fireHit();
      }
    });
  }

  // ═══ Public API ═══
  window.siteFX = {
    hit: fireHit,
    offline: function (v) { forced = (v === undefined ? null : v); syncNet(); },
    red: toggleRed
  };
})();


/* ═══════════════════════════════════════
   ПРОВЕРКА ФОРМ ЗАЯВОК (обратная связь + заявка)
   Неверный ввод → общая hit-анимация (siteFX.hit) + красная обводка полей с ошибкой.
   Проверка стоит в capture-фазе на document, поэтому раньше обработчика
   кнопки (send_button.js): при ошибке отправка не стартует.
═══════════════════════════════════════ */
(function () {
  var TG_RE    = /^@?[A-Za-z][A-Za-z0-9_]{4,31}$/;           // Telegram: 5–32 символа
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^\+?\d{10,15}$/;                           // после удаления пробелов, -, ()

  function isTelegram(v) { return TG_RE.test(v); }
  function isEmail(v)    { return EMAIL_RE.test(v) && v.length <= 254; }
  function isPhone(v)    { return PHONE_RE.test(v.replace(/[\s\-().]/g, '')); }

  // контакт по выбранному каналу (если канал не выбран — подходит любой формат)
  function contactOk(value, channel) {
    var v = (value || '').trim();
    if (!v) return false;
    if (channel === 'telegram') return isTelegram(v);
    if (channel === 'whatsapp' || channel === 'viber') return isPhone(v);
    if (channel === 'email')    return isEmail(v);
    return isTelegram(v) || isEmail(v) || isPhone(v);
  }

  // текст: минимум 3 буквы/цифры (не одни знаки), не длиннее max
  function textOk(value, min, max) {
    var v = (value || '').trim();
    if (v.length > max) return false;
    var meaningful = (v.match(/[A-Za-zА-Яа-яЁё0-9]/g) || []).length;
    return meaningful >= min;
  }

  function val(form, name) {
    var el = form.querySelector('[name="' + name + '"]');
    return el ? el.value : '';
  }

  // возвращает список полей с ошибкой (пустой массив — форма заполнена верно)
  function findInvalid(form) {
    var bad = [];
    function q(name) { return form.querySelector('[name="' + name + '"]'); }

    // форма «Обратная связь»
    if (form.dataset.form === 'feedback') {
      var fbInputs = form.querySelectorAll('.cform__contact-input');
      var hasFbAny = false;
      for (var fi = 0; fi < fbInputs.length; fi++) {
        var fv = (fbInputs[fi].value || '').trim();
        if (!fv) continue;
        hasFbAny = true;
        var fSlot = fbInputs[fi].closest('.cform__contact-slot');
        var fCh = fSlot ? fSlot.dataset.channel : '';
        if (!contactOk(fv, fCh)) bad.push(fSlot || fbInputs[fi]);
      }
      if (!hasFbAny) bad.push(form.querySelector('.cform__messenger-btns--grid') || form);
      if (!textOk(val(form, 'fb_message'), 3, 2000)) bad.push(q('fb_message'));
      return bad;
    }
    // форма «Заявка»
    if (form.dataset.form === 'order') {
      if (!form.querySelector('input[name="type"]:checked')) {
        bad.push(form.querySelector('.cform__checks') || q('type'));
      }
      if (!textOk(val(form, 'name'), 3, 200)) bad.push(q('name'));
      var chInputs = form.querySelectorAll('.cform__contact-input');
      var hasAny = false;
      for (var ci = 0; ci < chInputs.length; ci++) {
        var cv = (chInputs[ci].value || '').trim();
        if (!cv) continue;
        hasAny = true;
        var cSlot = chInputs[ci].closest('.cform__contact-slot');
        var cCh = cSlot ? cSlot.dataset.channel : '';
        if (!contactOk(cv, cCh)) bad.push(cSlot || chInputs[ci]);
      }
      if (!hasAny) bad.push(form.querySelector('.cform__messenger-btns--grid') || form);
      if ((val(form, 'comment') || '').trim().length > 2000) bad.push(q('comment'));  // комментарий необязателен
    }
    return bad;
  }

  // подсветка полей: класс .fx-bad запускает CSS-анимацию той же длины и фазы, что и .fx-hit
  function flashFields(els) {
    els.forEach(function (el) {
      if (!el) return;
      el.classList.remove('fx-bad');
      void el.offsetWidth;                         // перезапуск анимации при повторной ошибке
      el.classList.add('fx-bad');
      var done = function () { el.classList.remove('fx-bad'); el.removeEventListener('animationend', done); };
      el.addEventListener('animationend', done);   // animationend всплывает и от .cform__check
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.send-btn');
    if (!btn) return;
    var wrap = btn.closest('.cform__wrap');
    var form = wrap && wrap.querySelector('form.cform, form');
    if (!form) return;                          // не наша кнопка (например, чат hero)
    var bad = findInvalid(form);
    if (!bad.length) return;                    // всё верно — отправка идёт как раньше

    e.preventDefault();
    e.stopImmediatePropagation();
    var mode = window.siteFX && window.siteFX.hit ? window.siteFX.hit() : 'hit';   // вспышка / подсветка / ничего
    if (mode !== 'offline') flashFields(bad);   // обводка полей: при обычной вспышке и в красном режиме (там — только она)
  }, true);
})();

/* ── Hero chat input: отправка переносит в раздел заявок ── */
(function () {
  var input = document.getElementById('heroChatInput');
  var btn = document.getElementById('heroChatSendBtn');
  if (!input || !btn) return;
  var inputRow = input.closest('.hero__chat-input-row');
  function syncFilled() {
    if (!inputRow) return;
    if ((input.value || '').trim().length > 0) inputRow.classList.add('is-filled');
    else inputRow.classList.remove('is-filled');
  }
  input.addEventListener('input', syncFilled);
  function submitHeroChat() {
    var val = (input.value || '').trim();
    if (!val) {
      var mode = window.siteFX && window.siteFX.hit ? window.siteFX.hit() : 'hit';
      if (mode !== 'offline' && inputRow) {
        inputRow.classList.remove('fx-bad');
        void inputRow.offsetWidth;
        inputRow.classList.add('fx-bad');
        var done = function () {
          inputRow.classList.remove('fx-bad');
          inputRow.removeEventListener('animationend', done);
        };
        inputRow.addEventListener('animationend', done);
      }
      input.focus();
      return;
    }
    var contact = document.getElementById('contact');
    var taskInput = contact && contact.querySelector('input[type="text"], textarea');
    if (taskInput && !taskInput.value) taskInput.value = val;
    input.value = '';
    syncFilled();
    if (contact) {
      if (window.EdelBarrel && typeof window.EdelBarrel.scrollTo === 'function') {
        window.EdelBarrel.scrollTo(contact);
      } else {
        contact.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }
  btn.addEventListener('click', submitHeroChat);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitHeroChat();
    }
  });
})();

/* ── Рандомные конкретные плейсхолдеры при каждой загрузке ── */
(function () {
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  var sets = [
    {
      sel: '#heroChatInput',
      list: [
        'Нужен лендинг для SaaS-сервиса с 3D-сценой и формой заявки...',
        'Сделать Telegram Mini App для заказа и оплаты услуг...',
        'Разработать 3D-модель корпуса под 3D-печать (STEP / STL)...',
        'Оформить брендбук, логотип и моушн-ролик для запуска продукта...',
        'Нужен корпоративный сайт под ключ с анимациями и админкой...'
      ]
    },
    {
      sel: 'input[name="name"]',
      list: [
        'Лендинг под ключ',
        'Telegram-бот и Mini App',
        '3D-модель под печать',
        'Редизайн и айдентика',
        'Моушн-ролик для рекламы'
      ]
    },
    {
      sel: 'textarea[name="comment"]',
      list: [
        'Срок ~3 недели, референс: linear.app',
        'Тёмный стиль, адаптив, дедлайн 10 дней',
        'Есть макет в Figma, нужна вёрстка и WebGL',
        'Нужна консультация по срокам и стеку'
      ]
    },
    {
      sel: 'textarea[name="fb_message"]',
      list: [
        'Звезда эдельвейса — это прицветники, которые работают как живое зеркало от горного солнца...',
        'На высоте за 2500 м эдельвейс не замерзает благодаря пушистой броне из микроволокон...',
        'Снег и ультрафиолет не трогают цветок: его поверхность отражает свет, оставаясь матово-белой...',
        'Семена эдельвейса прорастают прямо в трещинах скал, где почти нет почвы, но есть ветер...'
      ]
    }
  ];
  sets.forEach(function (s) {
    var chosen = pick(s.list);
    document.querySelectorAll(s.sel).forEach(function (el) {
      el.setAttribute('placeholder', chosen);
    });
  });
})();

/* ── Переключатель бочки на кнопке + возле День/Ночь ── */
(function () {
  var visualOn = null;
  function isBarrelSupported() {
    if (window.innerWidth < 860) return false;
    if (!window.EdelBarrel || !window.EdelBarrel.info) return false;
    return window.EdelBarrel.info().indexOf('mode: off') === -1;
  }
  function isBarrelOn() {
    if (visualOn !== null) return visualOn;
    if (!window.EdelBarrel || !window.EdelBarrel.info) return false;
    return window.EdelBarrel.info().indexOf('enabled: true') !== -1;
  }
  function syncBtn(btn) {
    if (!isBarrelSupported()) {
      btn.style.opacity = '';
      return;
    }
    var on = isBarrelOn();
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.style.opacity = on ? '' : '0.45';
  }
  window.addEventListener('load', function () {
    var btn = document.getElementById('barrelToggleBtn');
    if (btn) syncBtn(btn);
  });
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('#barrelToggleBtn') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isBarrelSupported()) return;
    var next = !isBarrelOn();
    visualOn = next;
    if (next) {
      window.EdelBarrel.on();
    } else {
      window.EdelBarrel.off();
    }
    syncBtn(btn);
  });
})();

function centerEl(el) {
  if (el && el.scrollWidth > el.clientWidth) {
    el.scrollLeft = Math.round((el.scrollWidth - el.clientWidth) / 2);
  }
}
window.__centerChecks = function (root) {
  (root || document).querySelectorAll('.cform__checks').forEach(centerEl);
};
window.__centerChecks();
window.addEventListener('load', function () { window.__centerChecks(); });

/* ── Интерактивные кнопки контактов + слайдер файлов в обратной связи ── */
(function () {
  var slots = document.querySelectorAll('.cform__contact-slot');
  slots.forEach(function (slot) {
    var pill = slot.querySelector('.cform__contact-pill');
    var inp = slot.querySelector('.cform__contact-input');
    if (!pill || !inp) return;
    pill.addEventListener('click', function () {
      var group = slot.closest('.cform__messenger-btns');
      if (group) group.classList.remove('fx-bad');
      slot.classList.add('is-editing');
      inp.focus();
    });
    inp.addEventListener('input', function () {
      if ((inp.value || '').trim().length > 0) slot.classList.add('is-filled');
      else slot.classList.remove('is-filled');
    });
    inp.addEventListener('blur', function () {
      slot.classList.remove('is-editing');
      if ((inp.value || '').trim().length > 0) slot.classList.add('is-filled');
      else slot.classList.remove('is-filled');
    });
  });

  function midTruncate(str, max) {
    if (str.length <= max) return str;
    var keep = Math.floor((max - 3) / 2);
    return str.slice(0, keep) + '...' + str.slice(str.length - keep);
  }
  document.querySelectorAll('.cform__attach').forEach(function (attach) {
    var fi = attach.querySelector('input[type="file"]');
    var list = attach.querySelector('.cform__attach-list');
    var errEl = attach.nextElementSibling && attach.nextElementSibling.classList.contains('cform__attach-error')
      ? attach.nextElementSibling : null;
    if (!fi || !list) return;
    var dt = typeof DataTransfer !== 'undefined' ? new DataTransfer() : null;
    var errTimer = 0;
    function showAttachError(msg) {
      if (!errEl) return;
      if (errTimer) clearTimeout(errTimer);
      errEl.textContent = msg;
      errEl.classList.add('is-visible');
      errTimer = setTimeout(function () {
        errEl.classList.remove('is-visible');
        errEl.textContent = '';
      }, 4500);
    }
    function clearAttachError() {
      if (!errEl) return;
      if (errTimer) { clearTimeout(errTimer); errTimer = 0; }
      errEl.classList.remove('is-visible');
      errEl.textContent = '';
    }
    function renderChips() {
      list.innerHTML = '';
      var files = fi.files;
      if (!files || !files.length) {
        attach.classList.remove('has-files');
        return;
      }
      attach.classList.add('has-files');
      for (var i = 0; i < files.length; i++) {
        var chip = document.createElement('span');
        chip.className = 'cform__attach-chip';
        chip.title = files[i].name;
        chip.textContent = midTruncate(files[i].name, 13);
        list.appendChild(chip);
      }
    }
    fi.addEventListener('cform:resetfiles', function () {
      if (dt) dt = new DataTransfer();
      clearAttachError();
      renderChips();
    });
    fi.addEventListener('change', function () {
      var picked = fi.files ? Array.prototype.slice.call(fi.files) : [];
      if (!picked.length) {
        if (dt && dt.files.length) fi.files = dt.files;
        renderChips();
        return;
      }
      if (!dt) {
        var totalSize = picked.reduce(function (s, f) { return s + f.size; }, 0);
        if (picked.length > 5 || totalSize > 3.5 * 1024 * 1024) {
          fi.value = '';
          showAttachError(picked.length > 5
            ? 'Ошибка: можно прикрепить не более 5 файлов'
            : 'Ошибка: общий размер файлов превышает 3.5 МБ');
          if (window.siteFX && window.siteFX.hit) window.siteFX.hit();
        } else {
          clearAttachError();
        }
        renderChips();
        return;
      }
      var next = new DataTransfer();
      var total = 0;
      for (var k = 0; k < dt.files.length; k++) {
        next.items.add(dt.files[k]);
        total += dt.files[k].size;
      }
      for (var p = 0; p < picked.length; p++) {
        var f = picked[p];
        var dup = false;
        for (var q = 0; q < next.files.length; q++) {
          if (next.files[q].name === f.name && next.files[q].size === f.size && next.files[q].lastModified === f.lastModified) {
            dup = true;
            break;
          }
        }
        if (!dup) {
          next.items.add(f);
          total += f.size;
        }
      }
      if (next.files.length > 5 || total > 3.5 * 1024 * 1024) {
        fi.files = dt.files;
        renderChips();
        showAttachError(next.files.length > 5
          ? 'Ошибка: можно прикрепить не более 5 файлов'
          : 'Ошибка: общий размер файлов превышает 3.5 МБ');
        if (window.siteFX && window.siteFX.hit) window.siteFX.hit();
        return;
      }
      dt = next;
      fi.files = dt.files;
      clearAttachError();
      renderChips();
    });
  });
})();
