/* ═══════════════════════════════════════════════════════════════
   KREMUA 1:1 INTERACTIVE MODULES LOGIC
   Offscreen-paused via IntersectionObserver for 60 FPS performance
═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var RAW = 'https://raw.githubusercontent.com/CakeBoxDeveloper/kremua/main/';
  var soundEnabled = false;
  var audioCache = {};

  function playSfx(file) {
    if (!soundEnabled) return;
    try {
      if (!audioCache[file]) {
        audioCache[file] = new Audio(RAW + file);
        audioCache[file].volume = 0.38;
      }
      var a = audioCache[file];
      a.currentTime = 0;
      a.play().catch(function () {});
    } catch (e) {}
  }

  /* 0. Frame bar Edelweiss Lottie icons */
  if (typeof lottie !== 'undefined') {
    document.querySelectorAll('[data-kr-lottie]').forEach(function (el) {
      lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        path: 'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/Edelweiss.json'
      });
    });
  }

  /* Helper: idempotent horizontal slider edge fadeout (--kr-fade-l / --kr-fade-r) */
  function attachEdgeBlur(el, immediate) {
    if (!el) return;
    function update(noAnim) {
      if (noAnim) el.classList.add('no-fade-anim');
      var sl = el.scrollLeft;
      var max = el.scrollWidth - el.clientWidth;
      el.classList.remove('blur-left', 'blur-right', 'blur-both');
      if (max > 4) {
        if (sl <= 4) el.classList.add('blur-right');
        else if (sl >= max - 4) el.classList.add('blur-left');
        else el.classList.add('blur-both');
      }
      if (noAnim) {
        void el.offsetWidth;
        requestAnimationFrame(function () {
          el.classList.remove('no-fade-anim');
        });
      }
    }
    if (!el.__krBlurBound) {
      el.__krBlurBound = true;
      el.addEventListener('scroll', function () { update(false); }, { passive: true });
      window.addEventListener('resize', function () { update(false); });
    }
    el.__krUpdateBlur = update;
    if (immediate) {
      update(true);
      requestAnimationFrame(function () { update(true); });
    } else {
      requestAnimationFrame(function () { update(true); });
    }
  }

  /* Helper: smooth rAF horizontal scroll for scripted tag sliders */
  function animateHorizScroll(el, targetLeft, durationMs) {
    return new Promise(function (resolve) {
      if (!el) { resolve(); return; }
      var maxLeft = Math.max(0, el.scrollWidth - el.clientWidth);
      var goal = Math.max(0, Math.min(maxLeft, targetLeft));
      var startLeft = el.scrollLeft;
      var diff = goal - startLeft;
      if (Math.abs(diff) < 2 || durationMs <= 0) {
        el.scrollLeft = goal;
        if (el.__krUpdateBlur) el.__krUpdateBlur(false);
        resolve();
        return;
      }
      var t0 = performance.now();
      function frame(now) {
        var p = Math.min(1, (now - t0) / durationMs);
        var ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        el.scrollLeft = startLeft + diff * ease;
        if (el.__krUpdateBlur) el.__krUpdateBlur(false);
        if (p < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  /* Helper: smooth continuous vertical edge fade controller (.kr-vfade-top / .kr-vfade-bot) */
  function makeVerticalFadeController(viewport, topFadeEl, botFadeEl) {
    return function updateFade() {
      if (!viewport) return;
      var max = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
      var st = Math.max(0, viewport.scrollTop);
      var topOp = max <= 2 ? 0 : Math.min(1, st / 26);
      var botOp = max <= 2 ? 0 : Math.min(1, Math.max(0, max - st) / 26);
      if (topFadeEl) topFadeEl.style.opacity = topOp.toFixed(3);
      if (botFadeEl) botFadeEl.style.opacity = botOp.toFixed(3);
    };
  }

  function animateVerticalScroll(viewport, targetTop, durationMs, onFrame) {
    return new Promise(function (resolve) {
      if (!viewport) { resolve(); return; }
      var startTop = viewport.scrollTop;
      var diff = targetTop - startTop;
      if (Math.abs(diff) < 1.5 || durationMs <= 0) {
        viewport.scrollTop = targetTop;
        if (onFrame) onFrame();
        resolve();
        return;
      }
      var t0 = performance.now();
      function frame(now) {
        var p = Math.min(1, (now - t0) / durationMs);
        var ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        viewport.scrollTop = startTop + diff * ease;
        if (onFrame) onFrame();
        if (p < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  function trackFramesFor(durationMs, fn) {
    return new Promise(function (resolve) {
      var t0 = performance.now();
      function step(now) {
        fn();
        if (now - t0 < durationMs) requestAnimationFrame(step);
        else { fn(); resolve(); }
      }
      requestAnimationFrame(step);
    });
  }

  /* ── 1. HOME SCREEN & AVATAR (MacBook Pro Desktop Mockup, preserved scale & proportions) ── */
  (function initHome() {
    var stage = document.getElementById('krHomeStage');
    if (!stage) return;
    var video = stage.querySelector('video');
    var countEl = document.getElementById('krUsersCount');
    var lotBtn = document.getElementById('krHomeLotteryBtn');
    var lotIcon = document.getElementById('krHomeLotteryIcon');
    var lotText = document.getElementById('krHomeLotteryText');
    var catJump = document.getElementById('krHomeToCatalog');
    var counted = false;
    var cooldownMode = false;
    var cdSec = 86385;

    function animateUsers() {
      if (counted || !countEl) return;
      counted = true;
      var start = 812, target = 1247, frames = 75, f = 0;
      var iv = setInterval(function () {
        f++;
        var val = Math.round(start + (target - start) * (f / frames));
        countEl.textContent = val.toLocaleString('uk-UA');
        if (f >= frames) clearInterval(iv);
      }, 22);
    }

    if (lotBtn) {
      lotBtn.addEventListener('click', function () {
        cooldownMode = !cooldownMode;
        lotBtn.classList.toggle('is-cooldown', cooldownMode);
        if (cooldownMode) {
          lotIcon.src = 'https://github.com/Tarikul-Islam-Anik/Telegram-Animated-Emojis/blob/main/Symbols/Free%20Button.webp?raw=true';
          var h = String(Math.floor(cdSec / 3600)).padStart(2, '0');
          var m = String(Math.floor((cdSec % 3600) / 60)).padStart(2, '0');
          var s = String(cdSec % 60).padStart(2, '0');
          lotText.textContent = 'Центр бонусів ' + h + ':' + m + ':' + s;
        } else {
          lotIcon.src = RAW + 'Gold.webp';
          lotText.textContent = 'Крути коло - вигравай торт!';
        }
      });
    }

    setInterval(function () {
      if (!cooldownMode || !lotText || document.hidden) return;
      cdSec = cdSec > 0 ? cdSec - 1 : 86399;
      var h = String(Math.floor(cdSec / 3600)).padStart(2, '0');
      var m = String(Math.floor((cdSec % 3600) / 60)).padStart(2, '0');
      var s = String(cdSec % 60).padStart(2, '0');
      lotText.textContent = 'Центр бонусів ' + h + ':' + m + ':' + s;
    }, 1000);

    if (catJump) {
      catJump.addEventListener('click', function () {
        var target = document.getElementById('krCatalogFrame');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        var vis = !!(entries[0] && entries[0].isIntersecting);
        if (vis) {
          animateUsers();
          if (video) video.play().catch(function () {});
        } else if (video) {
          video.pause();
        }
      }, { threshold: 0.05 }).observe(stage);
    }
  })();

  /* ── 2. CATALOG WITH COLUMN CASCADE ANIMATION ── */
  (function initCatalog() {
    var slider = document.getElementById('krCatSlider');
    var grid = document.getElementById('krCatalogGrid');
    var toConstr = document.getElementById('krCatToConstructor');
    if (!grid) return;

    var items = [
      { name: 'Наполеон', cat: 'торти', img: RAW + 'Emperor.webp', cakeKey: 'napoleon' },
      { name: 'Медовик', cat: 'торти', img: RAW + 'Honey%20Cake.webp', cakeKey: 'medovik' },
      { name: 'Естерхазі', cat: 'торти', img: RAW + 'Checkmate.webp', cakeKey: 'napoleon' },
      { name: 'Чізкейк', cat: 'торти', img: RAW + 'Cheesecake.webp', cakeKey: 'cheesecake' },
      { name: 'Тірамісу', cat: 'торти', img: RAW + 'Razzle%20Dazzle.webp', cakeKey: 'medovik' },
      { name: 'Трюфельний', cat: 'торти', img: RAW + 'Cinnabon.webp', cakeKey: 'cheesecake' },
      { name: 'Бельгійські вафлі', cat: 'вафлі', img: RAW + 'Art%20Therapy.webp', cakeKey: 'napoleon' },
      { name: 'Гонконгські вафлі', cat: 'вафлі', img: RAW + 'Sakura.webp', cakeKey: 'medovik' },
      { name: 'Вафельні трубочки', cat: 'вафлі', img: RAW + 'Waffle%20Cone.webp', cakeKey: 'cheesecake' },
      { name: 'Блонді', cat: 'кекси', img: RAW + 'Pumpkin.webp', cakeKey: 'medovik' },
      { name: 'Кейк-попс', cat: 'кекси', img: RAW + 'Trio%20Scoop.webp', cakeKey: 'cheesecake' },
      { name: 'Круасани', cat: 'інше', img: RAW + 'Croissant.webp', cakeKey: 'napoleon' }
    ];

    function renderCategory(cat, animate) {
      var filtered = items.filter(function (it) { return cat === 'all' || it.cat === cat; });
      grid.innerHTML = '';
      filtered.forEach(function (it, idx) {
        var card = document.createElement('div');
        card.className = 'kr-catalog-card' + (animate ? ' is-cascading' : '');
        if (animate) {
          var col = idx % 3;
          card.style.animationDelay = (col * 55 + Math.floor(idx / 3) * 35) + 'ms';
        }
        card.innerHTML = '<img loading="lazy" decoding="async" src="' + it.img + '" alt=""><span>' + it.name + '</span>';
        card.addEventListener('click', function () {
          var recFrame = document.getElementById('krReceiptFrame');
          if (recFrame) recFrame.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        grid.appendChild(card);
      });
    }

    renderCategory('all', false);
    attachEdgeBlur(slider, true);

    if (slider) {
      slider.querySelectorAll('.kr-cat-pill').forEach(function (pill) {
        pill.addEventListener('click', function () {
          slider.querySelectorAll('.kr-cat-pill').forEach(function (p) { p.classList.remove('active'); });
          pill.classList.add('active');
          renderCategory(pill.getAttribute('data-cat'), true);
        });
      });
    }

    if (toConstr) {
      toConstr.addEventListener('click', function () {
        var f = document.getElementById('krConstructorFrame');
        if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  })();

  /* ── 3. NON-CLICKABLE SCRIPTED CAKE CONSTRUCTOR IN IPAD (READABLE SCALE + AUTO-SCROLL + A4 BLUEPRINT) ── */
  (function initConstructor() {
    var stage = document.getElementById('krConstructorStage');
    var viewport = document.getElementById('krConstructorViewport');
    var vfadeTop = document.getElementById('krConstrVfadeTop');
    var vfadeBot = document.getElementById('krConstrVfadeBot');
    var headerVideo = stage ? stage.querySelector('video') : null;
    var typeEl = document.getElementById('krTypeSlider');
    var fillEl = document.getElementById('krFillSlider');
    var addEl = document.getElementById('krAddSlider');
    var fmtEl = document.getElementById('krFmtRow');
    var commentEl = document.getElementById('krCommentField');
    var randomBtn = document.getElementById('krRandomCakeBtn');
    var createBtn = document.getElementById('krCreateBpBtn');
    var loaderEl = document.getElementById('krConstrLoader');
    var bpOverlay = document.getElementById('krBpOverlay');
    var pdfPreview = document.getElementById('krPdfPreview');
    var a4Blueprint = document.getElementById('krA4Blueprint');
    if (!stage || !viewport || !typeEl || !fillEl || !addEl || !fmtEl) return;

    /* Preload blueprint schematics so A4 preview renders instantaneously without flash */
    ['Cake1.png', 'Cake2.png'].forEach(function (f) {
      var im = new Image();
      im.src = RAW + f;
    });

    function syncBlueprintScale() {
      if (!pdfPreview || !a4Blueprint) return;
      var w = pdfPreview.clientWidth;
      if (w > 20) {
        a4Blueprint.style.transform = 'scale(' + (w / 794).toFixed(5) + ')';
      }
    }
    window.addEventListener('resize', syncBlueprintScale);
    syncBlueprintScale();

    var cakeTypes = { '#пiсочний': 150, '#бісквітний': 200, '#горіховий': 250, '#шоколадний': 220, '#медовий': 220, '#сирний': 230, '#бiлковий': 220, '#шифоновий': 220 };
    var fillings = { '#фісташка': 100, '#брауні': 80, '#карамель': 50, '#латте': 60, '#пломбір': 50, '#сінабон': 80, '#матча': 110, '#снікерс': 90, '#орео': 80, '#тірамісу': 90, '#вишня': 60 };
    var additives = { '#горіхи': 50, '#мигдаль': 70, '#желе': 40, '#рисові кульки': 30, '#маршмелоу': 40, '#шоколад': 60, '#кокос': 40, '#попкорн': 40 };
    var formats = { '#спліт': 450, '#бенто': 600, '#максі': 1200, '#XXL': 2500 };

    function buildTags(container, map, cls, defaultKey) {
      Object.keys(map).forEach(function (k) {
        var span = document.createElement('span');
        span.className = 'kr-tag ' + cls + (k === defaultKey ? ' selected' : '');
        span.setAttribute('data-tag-key', k);
        span.textContent = k;
        container.appendChild(span);
      });
    }

    buildTags(typeEl, cakeTypes, 'kr-tag--type', '#бісквітний');
    buildTags(fillEl, fillings, '', '#фісташка');
    buildTags(addEl, additives, 'kr-tag--add', '#мигдаль');
    buildTags(fmtEl, formats, 'kr-tag--fmt', '#максі');

    attachEdgeBlur(typeEl, true);
    attachEdgeBlur(fillEl, true);
    attachEdgeBlur(addEl, true);

    var updateViewportFade = makeVerticalFadeController(viewport, vfadeTop, vfadeBot);
    window.addEventListener('resize', updateViewportFade);
    requestAnimationFrame(updateViewportFade);

    function collectData() {
      var tSel = typeEl.querySelector('.selected');
      var tKey = tSel ? tSel.textContent : '#бісквітний';
      var tPrice = cakeTypes[tKey] || 200;

      var fArr = Array.prototype.slice.call(fillEl.querySelectorAll('.selected')).map(function (el) { return el.textContent; });
      var fPrice = fArr.reduce(function (s, k) { return s + (fillings[k] || 0); }, 0);

      var aArr = Array.prototype.slice.call(addEl.querySelectorAll('.selected')).map(function (el) { return el.textContent; });
      var aPrice = aArr.reduce(function (s, k) { return s + (additives[k] || 0); }, 0);

      var fmtSel = fmtEl.querySelector('.selected');
      var fmtKey = fmtSel ? fmtSel.textContent : '#максі';
      var fmtPrice = formats[fmtKey] || 1200;

      var total = tPrice + fPrice + aPrice + fmtPrice;
      return {
        type: tKey.replace(/#/g, ''),
        filling: fArr.length ? fArr.join(', ').replace(/#/g, '') : 'фісташка',
        additive: aArr.length ? aArr.join(', ').replace(/#/g, '') : 'мигдаль',
        format: fmtKey.replace(/#/g, ''),
        comment: commentEl ? commentEl.value.trim() : '',
        price: total
      };
    }

    function populateBlueprint() {
      var d = collectData();
      var orderId = Math.floor(1000 + Math.random() * 9000);
      document.getElementById('krBpOrderId').textContent = orderId;
      document.getElementById('krBpDetails').textContent =
        'Мені потрібен ' + d.type + ' торт формату ' + d.format +
        '. З начинок хотілося б ' + d.filling + '. Також додайте в торт ' + d.additive + '.';
      document.getElementById('krBpComment').textContent = d.comment ||
        'Я залишив це поле порожнім, оскільки конструктор допоміг мені повністю визначитися. Я довіряю вашому професіоналізму та з нетерпінням чекаю на цей шедевр!';
      document.getElementById('krBpTotal').textContent = d.price;
      document.getElementById('krBpHintPrice').textContent = d.price + ' грн';
      syncBlueprintScale();
    }

    var recipes = [
      {
        type: '#шоколадний',
        fills: ['#брауні', '#вишня'],
        adds: ['#шоколад', '#мигдаль'],
        fmt: '#максі',
        comment: 'Святкуємо день народження!'
      },
      {
        type: '#медовий',
        fills: ['#сінабон', '#карамель'],
        adds: ['#горіхи', '#маршмелоу'],
        fmt: '#XXL',
        comment: 'Сюрприз для близької людини'
      },
      {
        type: '#бісквітний',
        fills: ['#фісташка', '#матча'],
        adds: ['#рисові кульки', '#кокос'],
        fmt: '#бенто',
        comment: 'Хочу щось особливе і незабутнє!'
      }
    ];
    var recipeIdx = 0;
    var isVisible = false;
    var loopStarted = false;

    function waitVisible(ms) {
      return new Promise(function (resolve) {
        var elapsed = 0;
        var step = 75;
        function tick() {
          if (!isVisible || document.hidden) {
            setTimeout(tick, 220);
            return;
          }
          elapsed += step;
          if (elapsed >= ms) resolve();
          else setTimeout(tick, step);
        }
        setTimeout(tick, step);
      });
    }

    async function selectTagInSlider(sliderEl, key, clearFirst) {
      if (clearFirst) {
        sliderEl.querySelectorAll('.selected').forEach(function (t) { t.classList.remove('selected'); });
      }
      var tag = sliderEl.querySelector('[data-tag-key="' + key + '"]');
      if (!tag) return;
      var targetScroll = Math.max(0, tag.offsetLeft - Math.round((sliderEl.clientWidth - tag.offsetWidth) / 2));
      await animateHorizScroll(sliderEl, targetScroll, 380);
      tag.classList.add('selected');
    }

    async function runConstructorLoop() {
      if (loopStarted) return;
      loopStarted = true;

      while (true) {
        var rec = recipes[recipeIdx % recipes.length];
        updateViewportFade();
        await waitVisible(800);

        // 1. Highlight "випадковий торт" trigger
        if (randomBtn) {
          randomBtn.classList.add('animating');
          setTimeout(function () { randomBtn.classList.remove('animating'); }, 620);
        }
        await waitVisible(320);

        // 2. Choose cake base type & fillings near the top
        await selectTagInSlider(typeEl, rec.type, true);
        await waitVisible(260);

        fillEl.querySelectorAll('.selected').forEach(function (t) { t.classList.remove('selected'); });
        for (var fi = 0; fi < rec.fills.length; fi++) {
          await selectTagInSlider(fillEl, rec.fills[fi], false);
          await waitVisible(220);
        }

        // 3. Smoothly scroll down to additives, format, comment & action buttons
        var maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
        await animateVerticalScroll(viewport, maxScroll, 1450, updateViewportFade);
        await waitVisible(280);

        // 4. Choose additives & format
        addEl.querySelectorAll('.selected').forEach(function (t) { t.classList.remove('selected'); });
        for (var ai = 0; ai < rec.adds.length; ai++) {
          await selectTagInSlider(addEl, rec.adds[ai], false);
          await waitVisible(200);
        }

        fmtEl.querySelectorAll('.selected').forEach(function (t) { t.classList.remove('selected'); });
        var fmtTag = fmtEl.querySelector('[data-tag-key="' + rec.fmt + '"]');
        if (fmtTag) fmtTag.classList.add('selected');
        await waitVisible(240);

        // 5. Type custom wish in textarea
        if (commentEl) {
          commentEl.value = '';
          for (var c = 0; c < rec.comment.length; c++) {
            commentEl.value += rec.comment[c];
            await waitVisible(28);
          }
        }
        await waitVisible(340);

        // 6. Tap "Накреслити торт"
        if (createBtn) createBtn.classList.add('is-sim-tap');
        await waitVisible(190);
        if (createBtn) createBtn.classList.remove('is-sim-tap');

        // 7. Brief hourglass loader -> Slide up A4 Engineering Blueprint modal
        populateBlueprint();
        if (loaderEl) loaderEl.classList.add('active');
        await waitVisible(580);
        if (loaderEl) loaderEl.classList.remove('active');

        if (bpOverlay) {
          syncBlueprintScale();
          bpOverlay.classList.add('active');
          requestAnimationFrame(syncBlueprintScale);
        }

        await waitVisible(3200);

        // 8. Close blueprint modal, smoothly scroll back to top, reset sliders & advance
        if (bpOverlay) bpOverlay.classList.remove('active');
        await waitVisible(440);

        if (commentEl) commentEl.value = '';
        await Promise.all([
          animateVerticalScroll(viewport, 0, 900, updateViewportFade),
          animateHorizScroll(typeEl, 0, 500),
          animateHorizScroll(fillEl, 0, 500),
          animateHorizScroll(addEl, 0, 500)
        ]);
        recipeIdx = (recipeIdx + 1) % recipes.length;
        await waitVisible(320);
      }
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        isVisible = !!(entries[0] && entries[0].isIntersecting);
        if (isVisible) {
          if (headerVideo) headerVideo.play().catch(function () {});
          if (!loopStarted) runConstructorLoop();
        } else if (headerVideo) {
          headerVideo.pause();
        }
      }, { threshold: 0.08 }).observe(stage);
    } else {
      isVisible = true;
      runConstructorLoop();
    }
  })();

  /* ── 4. PORTION CALCULATOR (#krGuestsSlider) ── */
  (function initPortionCalc() {
    var slider = document.getElementById('krGuestsSlider');
    var countEl = document.getElementById('krGuestsCount');
    var recEl = document.getElementById('krFormatRec');
    var cards = document.querySelectorAll('[data-kr-fmt-card]');
    if (!slider || !countEl || !recEl) return;

    function update() {
      var g = parseInt(slider.value, 10);
      if (g >= 2 && g <= 4) countEl.textContent = g + ' гостя';
      else countEl.textContent = g + ' гостей';

      var fmt = '';
      if (g <= 2) fmt = '#спліт';
      else if (g <= 4) fmt = '#бенто';
      else if (g <= 8) fmt = '#максі';
      else if (g <= 16) fmt = '#XXL';

      if (fmt) {
        recEl.innerHTML = 'Для такої кількості гостей вам потрібен торт формату <span style="color:#f7a632;font-weight:700;">' + fmt + '</span>';
      } else {
        recEl.innerHTML = 'Для <span style="color:#6af27d;font-weight:700;">' + g + ' гостей</span> вам потрібно <span style="color:#6af27d;font-weight:700;">кілька тортів</span>';
      }

      var pct = ((g - 2) / (20 - 2)) * 100;
      slider.style.background = 'linear-gradient(to right, #6af27d 0%, #6af27d ' + pct + '%, #2a4a2f ' + pct + '%, #2a4a2f 100%)';

      cards.forEach(function (card) {
        card.classList.toggle('is-recommended', card.getAttribute('data-kr-fmt-card') === fmt);
      });
    }

    slider.addEventListener('input', update);
    cards.forEach(function (card) {
      card.addEventListener('click', function () {
        var targetGuests = card.getAttribute('data-guests');
        if (targetGuests) {
          slider.value = targetGuests;
          update();
        }
      });
    });
    update();
  })();

  /* ── 5. NON-CLICKABLE SCRIPTED CAKE ORDER ANIMATION (ZERO-TWITCH SCROLL, FADES & SLIDE-UP RECEIPT) ── */
  (function initReceiptDemo() {
    var stage = document.getElementById('krReceiptStage');
    var viewport = document.getElementById('krReceiptViewport');
    var vfadeTop = document.getElementById('krReceiptVfadeTop');
    var vfadeBot = document.getElementById('krReceiptVfadeBot');
    var stack = document.getElementById('krPhotoStack');
    var descWrap = document.getElementById('krDescWrap');
    var descLabel = document.getElementById('krDescLabel');
    var descBodyInner = document.getElementById('krDescBodyInner');
    var fillRow = document.getElementById('krCakeFillRow');
    var fmtRow = document.getElementById('krCakeFmtRow');
    var orderBtn = document.getElementById('krOrderBtn');
    var overlay = document.getElementById('krReceiptOverlay');
    var confettiCanvas = document.getElementById('krConfettiCanvas');
    var recVideo = document.getElementById('krReceiptVideo');
    if (!stage || !viewport || !stack || !descBodyInner) return;

    var cakesData = {
      napoleon: {
        name: 'Наполеон',
        photos: [RAW + 'N3.webp', RAW + 'N2.webp', RAW + 'N1.webp'],
        shortDesc: 'класичний торт з найтоншими шарами листкового тіста та ніжним заварним кремом.',
        ingredients: ['Тісто слоєне', 'Молоко', 'Коньяк', 'Яйця', 'Цукор', 'Борошно', 'Масло вершкове', 'Ванілін'],
        kbju: { calories: 420, protein: 6, fat: 22, carbs: 48 },
        fillings: ['#фісташка', '#брауні', '#карамель', '#пломбір', '#ром'],
        formats: { '#спліт': 450, '#бенто': 650, '#максi': 850, '#XXL': 1150 }
      },
      medovik: {
        name: 'Медовик',
        photos: [RAW + 'M1.webp', RAW + 'M2.webp', RAW + 'M3.webp'],
        shortDesc: 'ароматний багатошаровий торт з медовими коржами та сметанним кремом.',
        ingredients: ['Мед', 'Борошно', 'Яйця', 'Цукор', 'Сметана', 'Масло вершкове'],
        kbju: { calories: 380, protein: 5, fat: 19, carbs: 52 },
        fillings: ['#пломбір', '#сінабон', '#карамель', '#брауні'],
        formats: { '#спліт': 450, '#бенто': 650, '#максi': 850, '#XXL': 1150 }
      },
      cheesecake: {
        name: 'Чізкейк',
        photos: [RAW + 'CH1.webp', RAW + 'CH2.webp', RAW + 'CH3.webp'],
        shortDesc: 'ніжний сирний торт на пісочній основі з делікатною кремовою текстурою.',
        ingredients: ['Вершковий сир', 'Цукор', 'Яйця', 'Вершки', 'Печиво', 'Масло вершкове', 'Ванілін', 'Цитруси'],
        kbju: { calories: 340, protein: 7, fat: 21, carbs: 32 },
        fillings: ['#фісташка', '#матча', '#лісові ягоди', '#карамель', '#снікерс'],
        formats: { '#спліт': 450, '#бенто': 680, '#максi': 850, '#XXL': 1150 }
      }
    };

    /* Preload all 9 stack photos & RecR3F.svg upfront so switching cakes never flickers */
    Object.keys(cakesData).forEach(function (k) {
      cakesData[k].photos.forEach(function (url) {
        var img = new Image();
        img.src = url;
      });
    });
    var recSvgPre = new Image();
    recSvgPre.src = RAW + 'RecR3F.svg';

    /* Build 3 persistent photo-stack items once so transitions never reset */
    stack.innerHTML = '';
    var stackImgs = [];
    for (var si = 0; si < 3; si++) {
      var itemDiv = document.createElement('div');
      itemDiv.className = 'kr-photo-stack-item';
      var itemImg = document.createElement('img');
      itemImg.alt = '';
      itemDiv.appendChild(itemImg);
      stack.appendChild(itemDiv);
      stackImgs.push(itemImg);
    }

    var fortunes = [
      'Мед ніколи не псується. Як і добрі спогади.',
      'У восьминога три серця, але жодне з них не любить понеділки.',
      'Сьогодні можна трохи більше, ніж зазвичай. Особливо солодкого.',
      'Іноді майбутнє пророкується дуже просто: буде смачно.',
      'У світі більше смаків, аніж проблем. Почни з цього.',
      'Солодке не вирішує всі питання, але з ним вони не такі серйозні.'
    ];

    var cakeOrder = ['napoleon', 'medovik', 'cheesecake'];
    var cycleIdx = 0;
    var currentKey = 'napoleon';
    var currentFilling = '#фісташка';
    var currentFormat = '#максi';

    var updateViewportFade = makeVerticalFadeController(viewport, vfadeTop, vfadeBot);
    window.addEventListener('resize', updateViewportFade);

    function updateOrderBtnPrice() {
      var price = cakesData[currentKey].formats[currentFormat];
      var lbl = document.getElementById('krOrderBtnLabel');
      if (lbl) lbl.textContent = 'Замовити від ' + price + ' ₴';
    }

    function renderCake(key) {
      currentKey = key;
      var ci = cakeOrder.indexOf(key);
      if (ci !== -1) cycleIdx = ci;
      var c = cakesData[key];
      document.querySelectorAll('[data-kr-cake]').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-kr-cake') === key);
      });
      for (var i = 0; i < 3; i++) {
        if (stackImgs[i] && c.photos[i]) stackImgs[i].src = c.photos[i];
      }

      var html = '<p style="color:#6ab2f2;margin:0 0 10px 0;line-height:1.5;">' + c.name + ' ' + c.shortDesc + '</p>';
      html += '<strong style="display:block;text-align:left;margin:10px 0 6px;color:#6ab2f2;">Інгредієнти:</strong>';
      html += '<ul>' + c.ingredients.map(function (ing) { return '<li>' + ing + '</li>'; }).join('') + '</ul>';
      html += '<strong style="display:block;text-align:left;margin:8px 0 6px;color:#6ab2f2;">КБЖВ на 100г:</strong>';
      html += '<table class="kr-kbju-table">';
      html += '<tr><td>Калорії</td><td>' + c.kbju.calories + ' ккал</td></tr>';
      html += '<tr><td>Білки</td><td>' + c.kbju.protein + ' г</td></tr>';
      html += '<tr><td>Жири</td><td>' + c.kbju.fat + ' г</td></tr>';
      html += '<tr><td>Вуглеводи</td><td>' + c.kbju.carbs + ' г</td></tr>';
      html += '</table>';
      descBodyInner.innerHTML = html;

      currentFilling = c.fillings[0];
      fillRow.innerHTML = '';
      fillRow.scrollLeft = 0;
      c.fillings.forEach(function (f) {
        var sp = document.createElement('span');
        sp.className = 'kr-tag' + (f === currentFilling ? ' selected' : '');
        sp.textContent = f;
        fillRow.appendChild(sp);
      });
      attachEdgeBlur(fillRow, true);

      var fmtKeys = Object.keys(c.formats);
      currentFormat = fmtKeys[2] || fmtKeys[0];
      fmtRow.innerHTML = '';
      fmtKeys.forEach(function (fk) {
        var sp = document.createElement('span');
        sp.className = 'kr-tag kr-tag--fmt' + (fk === currentFormat ? ' selected' : '');
        sp.textContent = fk;
        fmtRow.appendChild(sp);
      });
      updateOrderBtnPrice();
      updateViewportFade();
    }

    window.__krSelectReceiptCake = renderCake;
    renderCake('napoleon');

    var confettiAnimId = null;
    function stopScopedConfetti() {
      if (confettiAnimId) {
        cancelAnimationFrame(confettiAnimId);
        confettiAnimId = null;
      }
      if (confettiCanvas) {
        var cctx = confettiCanvas.getContext('2d');
        cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      }
    }

    function fireScopedConfetti() {
      if (!confettiCanvas) return;
      stopScopedConfetti();
      var ctx = confettiCanvas.getContext('2d');
      var w = stage.clientWidth, h = stage.clientHeight;
      confettiCanvas.width = w;
      confettiCanvas.height = h;
      var colors = ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#ff6b81'];
      var pieces = [];
      for (var i = 0; i < 95; i++) {
        pieces.push({
          x: Math.random() * w,
          y: h + 20 + Math.random() * 40,
          vx: (Math.random() - 0.5) * 10,
          vy: -(Math.random() * 9 + 8.5),
          w: Math.random() * 5 + 3,
          h: Math.random() * 7 + 4,
          rot: Math.random() * 360,
          mod: Math.random() * 8,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
      function step() {
        ctx.clearRect(0, 0, w, h);
        var alive = 0;
        pieces.forEach(function (p) {
          p.vy = Math.min(p.vy + 0.34, 4.0);
          p.vx *= 0.96;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += (p.vy / 8) * p.mod;
          var sy = Math.cos((p.y + p.mod) * 0.09);
          if (p.y < h + 35) alive++;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate((p.rot * Math.PI) / 180);
          ctx.scale(1, sy);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        });
        if (alive > 0) confettiAnimId = requestAnimationFrame(step);
        else { confettiAnimId = null; ctx.clearRect(0, 0, w, h); }
      }
      step();
    }

    var isVisible = false;
    var loopRunning = false;
    function waitVisible(ms) {
      return new Promise(function (resolve) {
        var elapsed = 0;
        var step = 75;
        function tick() {
          if (!isVisible || document.hidden) {
            setTimeout(tick, 220);
            return;
          }
          elapsed += step;
          if (elapsed >= ms) resolve();
          else setTimeout(tick, step);
        }
        setTimeout(tick, step);
      });
    }

    async function runScriptedLoop() {
      if (loopRunning) return;
      loopRunning = true;
      while (true) {
        updateViewportFade();
        await waitVisible(750);

        // 1. Fan out 3 photos smoothly
        stack.classList.add('is-fanned');
        await waitVisible(800);

        // 2. Open full description & KBZHU table with smooth 0fr -> 1fr grid animation, updating fade every frame
        descWrap.classList.add('open');
        if (descLabel) descLabel.textContent = 'Закрити повний опис';
        await trackFramesFor(450, updateViewportFade);

        // 3. Smoothly scroll down through ingredients & KBZHU to bottom order controls
        var maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
        await animateVerticalScroll(viewport, maxScroll, 1650, updateViewportFade);
        await waitVisible(340);

        // 4. Smoothly glide filling ribbon & select 2nd filling tag
        var fillTags = fillRow.querySelectorAll('.kr-tag');
        var pickIdx = fillTags.length > 2 ? 2 : (fillTags.length > 1 ? 1 : 0);
        if (fillTags[pickIdx]) {
          var targetTag = fillTags[pickIdx];
          var targetLeft = Math.max(0, targetTag.offsetLeft - Math.round((fillRow.clientWidth - targetTag.offsetWidth) / 2));
          await animateHorizScroll(fillRow, targetLeft, 420);
          fillTags.forEach(function (t) { t.classList.remove('selected'); });
          targetTag.classList.add('selected');
          currentFilling = targetTag.textContent;
        }
        await waitVisible(420);

        // 5. Simulate order tap
        if (orderBtn) orderBtn.classList.add('is-sim-tap');
        await waitVisible(190);
        if (orderBtn) orderBtn.classList.remove('is-sim-tap');

        // 6. Slide up serrated paper receipt RecR3F.svg + confetti
        var c = cakesData[currentKey];
        var price = c.formats[currentFormat];
        var num = Math.floor(10000 + Math.random() * 90000);
        document.getElementById('krRecNum').textContent = 'Замовлення #' + num + ' успішно сформовано!';
        document.getElementById('krRecItem').textContent = c.name + ' ' + currentFilling + ' ' + currentFormat;
        document.getElementById('krRecPrice').textContent = price;
        document.getElementById('krRecTotal').textContent = price;
        document.getElementById('krRecFortune').textContent = fortunes[Math.floor(Math.random() * fortunes.length)];
        overlay.classList.add('active');
        if (recVideo) recVideo.play().catch(function () {});
        setTimeout(fireScopedConfetti, 160);

        await waitVisible(3100);

        // 7. Close receipt, scroll back to top FIRST (avoiding scroll-clamping jerk), then collapse accordion
        overlay.classList.remove('active');
        if (recVideo) recVideo.pause();
        await waitVisible(480);
        stopScopedConfetti();

        await Promise.all([
          animateVerticalScroll(viewport, 0, 820, updateViewportFade),
          animateHorizScroll(fillRow, 0, 500)
        ]);

        descWrap.classList.remove('open');
        if (descLabel) descLabel.textContent = 'Відкрити повний опис';
        stack.classList.remove('is-fanned');
        await trackFramesFor(450, updateViewportFade);
        await waitVisible(260);

        cycleIdx = (cycleIdx + 1) % cakeOrder.length;
        renderCake(cakeOrder[cycleIdx]);
      }
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        isVisible = !!(entries[0] && entries[0].isIntersecting);
        if (isVisible && !loopRunning) runScriptedLoop();
      }, { threshold: 0.08 }).observe(stage);
    } else {
      isVisible = true;
      runScriptedLoop();
    }
  })();

  /* ── 5b. 1:1 LOTTERY FINAL SCREEN (3D-SAFE LOCAL FUSE SPARKS & CONTINUOUS ZERO-TWITCH WINNERS TICKER) ── */
  (function initLotteryFinalScreen() {
    var stage = document.getElementById('krLotteryStage');
    var lotApp = stage ? stage.querySelector('.kr-lot-app') : null;
    var winnersList = document.getElementById('krWinnersList');
    var couponsBox = document.getElementById('krMyCouponsBox');
    var couponItem = document.getElementById('krMyCouponItem');
    var couponCodeEl = document.getElementById('krMyCouponCode');
    var couponTimerEl = document.getElementById('krCouponTimer');
    var nextSpinEl = document.getElementById('krNextSpinTimer');
    var participantsEl = document.getElementById('krLotParticipants');
    var fuseCanvas = document.getElementById('krFuseCanvas');
    var shopBtn = document.getElementById('krLotShopBtn');
    if (!stage || !lotApp || !winnersList || !couponsBox || !fuseCanvas) return;

    var avatarVideo = stage.querySelector('video');
    var couponTypes = ['Жовтий купон', 'Зелений купон', 'Синій купон', 'Червоний купон'];
    var ROW_H = 36;
    var tickerY = 0;
    var isVisible = false;
    var counted = false;

    function randomWinnerId() {
      return 'ID' + Math.floor(100000 + Math.random() * 900000);
    }
    function createWinnerLi() {
      var li = document.createElement('li');
      var cName = couponTypes[Math.floor(Math.random() * couponTypes.length)];
      li.innerHTML = '<span class="kr-winner-id">' + randomWinnerId() + '</span><span class="kr-winner-coupon">' + cName + '</span>';
      return li;
    }
    for (var i = 0; i < 7; i++) {
      winnersList.appendChild(createWinnerLi());
    }

    function genCode() {
      var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      var out = '';
      for (var k = 0; k < 16; k++) {
        if (k > 0 && k % 4 === 0) out += '-';
        out += chars[Math.floor(Math.random() * chars.length)];
      }
      return out;
    }

    if (couponItem && couponCodeEl) {
      couponItem.addEventListener('click', function () {
        var code = couponCodeEl.textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).catch(function () {});
        }
        couponItem.classList.add('copied');
        setTimeout(function () { couponItem.classList.remove('copied'); }, 900);
      });
    }

    if (shopBtn) {
      shopBtn.addEventListener('click', function () {
        var cat = document.getElementById('krCatalogFrame');
        if (cat) cat.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }

    function animateParticipants() {
      if (counted || !participantsEl) return;
      counted = true;
      var start = 14, target = 47, frames = 55, f = 0;
      var iv = setInterval(function () {
        f++;
        participantsEl.textContent = Math.round(start + (target - start) * (f / frames));
        if (f >= frames) clearInterval(iv);
      }, 24);
    }

    var nextSpinSec = 86388;
    setInterval(function () {
      if (!isVisible || document.hidden) return;
      nextSpinSec = nextSpinSec > 0 ? nextSpinSec - 1 : 86399;
      if (nextSpinEl) {
        var h = String(Math.floor(nextSpinSec / 3600)).padStart(2, '0');
        var m = String(Math.floor((nextSpinSec % 3600) / 60)).padStart(2, '0');
        var s = String(nextSpinSec % 60).padStart(2, '0');
        nextSpinEl.textContent = h + ':' + m + ':' + s;
      }
    }, 1000);

    /* 30-second fuse: coupon countdown is derived directly from burn progress */
    var FUSE_SECONDS = 30;
    var lastRemain = -1;
    function syncCouponTimer() {
      if (!couponTimerEl) return;
      var remain = Math.max(0, Math.ceil(FUSE_SECONDS * (1 - burnProgress / 100)));
      if (remain !== lastRemain) {
        lastRemain = remain;
        couponTimerEl.textContent = '00:00:' + String(remain).padStart(2, '0');
      }
    }

    /* 3D-perspective-immune local coordinate solver for burning fuse tip + smooth winners ticker */
    var ctx = fuseCanvas.getContext('2d');
    var burnProgress = 12;
    var resetting = false;
    var resetPhase = 0;
    var sparks = [];
    var lastTs = 0;

    function getAppScale() {
      return window.innerWidth <= 700 ? 1 : 0.745;
    }

    function getFuseTipLocal(progress) {
      var cw = stage.clientWidth;
      var appW = lotApp.offsetWidth;
      if (!cw || !appW) return null;
      var sc = getAppScale();

      var appOriginX = cw / 2;
      var appOriginY = window.innerWidth <= 700 ? lotApp.offsetTop : 4;

      var boxCenterInAppX = couponsBox.offsetLeft + couponsBox.offsetWidth / 2 - appW / 2;
      var boxCenterInAppY = couponsBox.offsetTop + couponsBox.offsetHeight / 2;

      var cx = appOriginX + boxCenterInAppX * sc;
      var cy = appOriginY + boxCenterInAppY * sc;
      var halfW = (couponsBox.offsetWidth * sc) / 2;
      var halfH = (couponsBox.offsetHeight * sc) / 2;

      var angleRad = ((270 + progress * 3.6) * Math.PI) / 180;
      var dx = Math.cos(angleRad);
      var dy = Math.sin(angleRad);
      var t = Infinity;

      if (dx > 0) {
        var tR = halfW / dx;
        if (Math.abs(dy * tR) <= halfH) t = Math.min(t, tR);
      }
      if (dx < 0) {
        var tL = -halfW / dx;
        if (Math.abs(dy * tL) <= halfH) t = Math.min(t, tL);
      }
      if (dy > 0) {
        var tB = halfH / dy;
        if (Math.abs(dx * tB) <= halfW) t = Math.min(t, tB);
      }
      if (dy < 0) {
        var tT = -halfH / dy;
        if (Math.abs(dx * tT) <= halfW) t = Math.min(t, tT);
      }
      if (!isFinite(t)) return null;
      return { x: cx + dx * t, y: cy + dy * t };
    }

    function tickLottery(ts) {
      requestAnimationFrame(tickLottery);
      if (!isVisible || document.hidden) { lastTs = ts; return; }
      var dt = lastTs ? Math.min(48, ts - lastTs) : 16;
      lastTs = ts;

      /* 1. Continuous 60 FPS zero-twitch winners ticker */
      tickerY += (dt / 1000) * 14.5;
      if (tickerY >= ROW_H) {
        tickerY -= ROW_H;
        if (winnersList.firstElementChild) {
          winnersList.removeChild(winnersList.firstElementChild);
          winnersList.appendChild(createWinnerLi());
        }
      }
      winnersList.style.transform = 'translate3d(0, -' + tickerY.toFixed(2) + 'px, 0)';

      /* 2. Burning conic-gradient border + falling sparks */
      var cw = stage.clientWidth, ch = stage.clientHeight;
      if (fuseCanvas.width !== cw || fuseCanvas.height !== ch) {
        fuseCanvas.width = cw;
        fuseCanvas.height = ch;
      }

      if (!resetting) {
        burnProgress += (dt / 1000) * (100 / FUSE_SECONDS);
        if (burnProgress >= 99.5) {
          burnProgress = 100;
          resetting = true;
          resetPhase = 0;
        }
        couponsBox.style.setProperty('--burn-progress', burnProgress.toFixed(2));

        var tip = getFuseTipLocal(burnProgress);
        if (tip && burnProgress < 99 && Math.random() > 0.25) {
          var count = Math.floor(Math.random() * 3) + 2;
          for (var j = 0; j < count; j++) {
            sparks.push({
              x: tip.x,
              y: tip.y,
              vx: (Math.random() - 0.5) * 1.1,
              vy: (Math.random() - 0.5) * 0.85 - 0.4,
              life: 1,
              size: Math.random() * 1.05 + 0.8
            });
          }
        }
      } else {
        /* Smooth fade-in of new coupon border & code without sudden jump */
        resetPhase += dt / 380;
        if (resetPhase >= 1) {
          burnProgress = 0;
          couponsBox.style.setProperty('--burn-progress', '0');
          couponsBox.style.setProperty('--coupon-fade', '1');
          if (couponCodeEl) couponCodeEl.textContent = genCode();
          resetting = false;
        } else {
          burnProgress = 0;
          couponsBox.style.setProperty('--burn-progress', '0');
          couponsBox.style.setProperty('--coupon-fade', resetPhase.toFixed(3));
        }
      }

      syncCouponTimer();

      ctx.clearRect(0, 0, cw, ch);
      var nextSparks = [];
      for (var s = 0; s < sparks.length; s++) {
        var p = sparks[s];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.055;
        p.life -= 0.022;
        if (p.life > 0) {
          ctx.save();
          ctx.globalAlpha = p.life;
          ctx.fillStyle = '#ffd26a';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          nextSparks.push(p);
        }
      }
      sparks = nextSparks;
    }
    requestAnimationFrame(tickLottery);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        isVisible = !!(entries[0] && entries[0].isIntersecting);
        if (isVisible) {
          animateParticipants();
          if (avatarVideo) avatarVideo.play().catch(function () {});
        } else if (avatarVideo) {
          avatarVideo.pause();
        }
      }, { threshold: 0.08 }).observe(stage);
    } else {
      isVisible = true;
      animateParticipants();
    }
  })();

  /* ── 6. TELEGRAM DESKTOP VOICE MESSAGES (58 crisp 2px flex-centered amplitude bars) ── */
  (function initTelegramVoices() {
    var list = document.getElementById('krTgVoiceList');
    if (!list) return;

    var wavePatterns = [
      [2,2,2,2,10,9,11,9,12,8,10,2,20,7,12,10,9,10,9,10,10,9,11,10,9,2,14,10,18,9,14,8,13,4,17,8,11,5,14,7,17,9,16,11,15,8,16,10,15,6,13,9,16,14,16,8,14,3],
      [2,2,3,12,17,9,14,20,8,11,9,12,2,16,10,11,9,10,13,8,7,15,18,10,6,12,10,9,10,11,3,17,13,9,15,7,12,16,9,11,14,9,18,12,10,8,14,16,11,6,13,9,15,8,10,4,2,2],
      [2,2,2,8,13,16,10,8,12,19,11,6,10,14,9,11,10,12,10,8,2,15,20,12,9,13,10,16,7,11,9,10,14,6,17,11,9,13,15,10,7,12,16,13,9,11,14,10,17,12,8,13,10,7,5,2,2,2],
      [2,2,4,14,10,16,19,7,11,9,10,13,6,15,10,9,11,10,9,12,2,18,9,13,11,10,15,7,12,17,10,4,13,16,9,11,10,14,7,17,13,10,15,11,9,16,14,15,10,7,14,11,8,11,6,2,2,2]
    ];

    var activeVoice = null;
    var activeAudio = null;
    var rafId = null;

    function fmtTime(sec) {
      if (!isFinite(sec) || isNaN(sec)) return '00:01';
      var s = Math.max(0, Math.round(sec));
      return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }

    function stopActive() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (activeAudio) {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      }
      if (activeVoice) {
        activeVoice.classList.remove('is-playing');
        activeVoice.querySelectorAll('.kr-tg-bar').forEach(function (r) { r.classList.remove('is-filled'); });
        var durEl = activeVoice.querySelector('.kr-tg-dur');
        if (durEl && durEl.dataset.baseDur) durEl.textContent = durEl.dataset.baseDur;
      }
      activeVoice = null;
      activeAudio = null;
    }

    list.querySelectorAll('.kr-tg-voice').forEach(function (card, idx) {
      var wave = card.querySelector('.kr-tg-wave');
      var durEl = card.querySelector('.kr-tg-dur');
      if (durEl) durEl.dataset.baseDur = durEl.textContent;
      var heights = wavePatterns[idx % wavePatterns.length];
      wave.innerHTML = heights.map(function (h) {
        return '<span class="kr-tg-bar" style="height:' + h + 'px"></span>';
      }).join('');

      card.addEventListener('click', function () {
        var file = card.getAttribute('data-kr-voice');
        if (activeVoice === card) {
          stopActive();
          return;
        }
        stopActive();

        if (!audioCache[file]) {
          audioCache[file] = new Audio(RAW + file);
          audioCache[file].volume = 0.45;
        }
        var a = audioCache[file];
        a.currentTime = 0;
        activeVoice = card;
        activeAudio = a;
        card.classList.add('is-playing');

        var bars = Array.prototype.slice.call(card.querySelectorAll('.kr-tg-bar'));
        function tick() {
          if (activeVoice !== card || !activeAudio) return;
          var prog = a.duration ? (a.currentTime / a.duration) : 0;
          var fillCount = Math.max(1, Math.round(prog * bars.length));
          bars.forEach(function (b, bi) {
            b.classList.toggle('is-filled', bi < fillCount);
          });
          if (durEl && a.duration) durEl.textContent = fmtTime(a.currentTime);
          if (!a.paused && !a.ended) {
            rafId = requestAnimationFrame(tick);
          }
        }

        a.onended = function () {
          if (activeVoice === card) stopActive();
        };
        a.play().then(function () {
          rafId = requestAnimationFrame(tick);
        }).catch(function () {
          stopActive();
        });
      });
    });
  })();

  /* ── 7. SOCIAL MEDIA VISUALS SLIDESHOW (#krSocialStage) ── */
  (function initSocialSlideshow() {
    var stage = document.getElementById('krSocialStage');
    if (!stage) return;
    var slides = Array.prototype.slice.call(stage.querySelectorAll('.kr-social-slide'));
    var dots = Array.prototype.slice.call(stage.querySelectorAll('.kr-social-dot'));
    if (slides.length < 2) return;

    var idx = 0;
    var timer = null;
    var isVisible = false;

    function show(nextIdx) {
      idx = (nextIdx + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle('is-active', i === idx); });
      dots.forEach(function (d, i) { d.classList.toggle('is-active', i === idx); });
    }

    function startTimer() {
      if (timer) clearInterval(timer);
      timer = setInterval(function () {
        if (isVisible && !document.hidden) show(idx + 1);
      }, 2800);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        isVisible = !!(entries[0] && entries[0].isIntersecting);
        if (isVisible) startTimer();
        else if (timer) { clearInterval(timer); timer = null; }
      }, { threshold: 0.1 }).observe(stage);
    } else {
      isVisible = true;
      startTimer();
    }
  })();
})();
