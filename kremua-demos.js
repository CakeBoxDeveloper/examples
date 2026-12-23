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

  function syncSoundButtons() {
    document.querySelectorAll('[data-kr-sound-toggle]').forEach(function (btn) {
      btn.classList.toggle('is-on', soundEnabled);
      btn.textContent = soundEnabled ? 'Звук: увімк' : 'Звук: вимк';
    });
  }

  document.addEventListener('click', function (e) {
    var sBtn = e.target.closest('[data-kr-sound-toggle]');
    if (sBtn) {
      soundEnabled = !soundEnabled;
      syncSoundButtons();
      if (soundEnabled) playSfx('CheckMP3.mp3');
    }
  });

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

  /* Helper: horizontal slider edge blur mask */
  function attachEdgeBlur(el) {
    if (!el) return;
    function update() {
      var sl = el.scrollLeft;
      var max = el.scrollWidth - el.clientWidth;
      el.classList.remove('blur-left', 'blur-right', 'blur-both');
      if (max <= 5) return;
      if (sl <= 5) el.classList.add('blur-right');
      else if (sl >= max - 5) el.classList.add('blur-left');
      else el.classList.add('blur-both');
    }
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    setTimeout(update, 120);
  }

  /* ── 1. HOME SCREEN & AVATAR ── */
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
          if (window.__krSelectReceiptCake) window.__krSelectReceiptCake(it.cakeKey);
          var recFrame = document.getElementById('krReceiptFrame');
          if (recFrame) recFrame.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        grid.appendChild(card);
      });
    }

    renderCategory('all', false);
    attachEdgeBlur(slider);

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

  /* ── 3. CAKE CONSTRUCTOR & ENLARGED 794x1123 SCALED A4 BLUEPRINT (1:1 constructor.html) ── */
  (function initConstructor() {
    var stage = document.getElementById('krConstructorStage');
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
    var bpModal = document.getElementById('krBpModal');
    var pdfPreview = document.getElementById('krPdfPreview');
    var a4Blueprint = document.getElementById('krA4Blueprint');
    var bpClose = document.getElementById('krBpCloseBtn');
    var bpDownload = document.getElementById('krBpDownloadBtn');
    var fmtLbl = document.getElementById('krConstrFmtLbl');
    var backBtn = document.getElementById('krConstrBackBtn');
    if (!typeEl || !fillEl || !addEl || !fmtEl) return;

    function syncBlueprintScale() {
      if (!pdfPreview || !a4Blueprint) return;
      var w = pdfPreview.clientWidth;
      if (w > 20) {
        a4Blueprint.style.transform = 'scale(' + (w / 794).toFixed(5) + ')';
      }
    }
    window.addEventListener('resize', syncBlueprintScale);
    syncBlueprintScale();

    if (fmtLbl) {
      fmtLbl.addEventListener('click', function () {
        var f = document.getElementById('krCalcFrame');
        if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        var f = document.getElementById('krCatalogFrame');
        if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }

    if ('IntersectionObserver' in window && stage && headerVideo) {
      new IntersectionObserver(function (entries) {
        var vis = !!(entries[0] && entries[0].isIntersecting);
        if (vis) headerVideo.play().catch(function () {});
        else headerVideo.pause();
      }, { threshold: 0.05 }).observe(stage);
    }

    var cakeTypes = { '#пiсочний': 150, '#бісквітний': 200, '#горіховий': 250, '#шоколадний': 220, '#медовий': 220, '#сирний': 230, '#бiлковий': 220, '#шифоновий': 220 };
    var fillings = { '#фісташка': 100, '#брауні': 80, '#карамель': 50, '#латте': 60, '#пломбір': 50, '#сінабон': 80, '#матча': 110, '#снікерс': 90, '#орео': 80, '#тірамісу': 90, '#вишня': 60 };
    var additives = { '#горіхи': 50, '#мигдаль': 70, '#желе': 40, '#рисові кульки': 30, '#маршмелоу': 40, '#шоколад': 60, '#кокос': 40, '#попкорн': 40 };
    var formats = { '#спліт': 450, '#бенто': 600, '#максі': 1200, '#XXL': 2500 };

    function buildTags(container, map, cls, multi, defaultKey) {
      Object.keys(map).forEach(function (k) {
        var span = document.createElement('span');
        span.className = 'kr-tag ' + cls + (k === defaultKey ? ' selected' : '');
        span.textContent = k;
        span.addEventListener('click', function () {
          if (multi) {
            span.classList.toggle('selected');
          } else {
            container.querySelectorAll('.kr-tag').forEach(function (t) { t.classList.remove('selected'); });
            span.classList.add('selected');
          }
        });
        container.appendChild(span);
      });
    }

    buildTags(typeEl, cakeTypes, 'kr-tag--type', false, '#бісквітний');
    buildTags(fillEl, fillings, '', true, '#фісташка');
    buildTags(addEl, additives, 'kr-tag--add', true, '#мигдаль');
    buildTags(fmtEl, formats, 'kr-tag--fmt', false, '#максі');

    attachEdgeBlur(typeEl);
    attachEdgeBlur(fillEl);
    attachEdgeBlur(addEl);

    function collectData() {
      var tSel = typeEl.querySelector('.selected');
      var tKey = tSel ? tSel.textContent : 'не обрано';
      var tPrice = tSel ? (cakeTypes[tKey] || 0) : 0;

      var fArr = Array.prototype.slice.call(fillEl.querySelectorAll('.selected')).map(function (el) { return el.textContent; });
      var fPrice = fArr.reduce(function (s, k) { return s + (fillings[k] || 0); }, 0);

      var aArr = Array.prototype.slice.call(addEl.querySelectorAll('.selected')).map(function (el) { return el.textContent; });
      var aPrice = aArr.reduce(function (s, k) { return s + (additives[k] || 0); }, 0);

      var fmtSel = fmtEl.querySelector('.selected');
      var fmtKey = fmtSel ? fmtSel.textContent : 'не обрано';
      var fmtPrice = fmtSel ? (formats[fmtKey] || 0) : 0;

      var total = tPrice + fPrice + aPrice + fmtPrice;
      return {
        type: tKey.replace(/#/g, ''),
        filling: fArr.length ? fArr.join(', ').replace(/#/g, '') : 'базова',
        additive: aArr.length ? aArr.join(', ').replace(/#/g, '') : 'без добавок',
        format: fmtKey.replace(/#/g, ''),
        comment: commentEl ? commentEl.value.trim() : '',
        price: total
      };
    }

    function openBlueprint() {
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

      function centerOverlayModal() {
        if (!stage) return;
        var sr = stage.getBoundingClientRect();
        var stageMid = sr.top + sr.height / 2;
        var delta = stageMid - window.innerHeight / 2;
        if (Math.abs(delta) > 40) {
          window.scrollBy({ top: delta, behavior: 'smooth' });
        }
      }

      if (loaderEl) {
        loaderEl.classList.add('active');
        setTimeout(function () {
          loaderEl.classList.remove('active');
          syncBlueprintScale();
          bpOverlay.classList.add('active');
          requestAnimationFrame(syncBlueprintScale);
          centerOverlayModal();
          playSfx('HeavenGate.mp3');
        }, 650);
      } else {
        syncBlueprintScale();
        bpOverlay.classList.add('active');
        requestAnimationFrame(syncBlueprintScale);
        centerOverlayModal();
        playSfx('HeavenGate.mp3');
      }
    }

    if (createBtn) createBtn.addEventListener('click', openBlueprint);
    if (bpClose) bpClose.addEventListener('click', function () { bpOverlay.classList.remove('active'); });
    if (bpDownload) {
      bpDownload.addEventListener('click', function () {
        var origHtml = bpDownload.innerHTML;
        bpDownload.textContent = 'Креслення збережено ✓';
        setTimeout(function () {
          bpDownload.innerHTML = origHtml;
        }, 1600);
      });
    }
    if (bpOverlay) {
      bpOverlay.addEventListener('click', function (e) {
        if (e.target === bpOverlay) bpOverlay.classList.remove('active');
      });
    }

    var randomComments = [
      'Хочу щось особливе і незабутнє!',
      'Святкуємо день народження!',
      'Сюрприз для близької людини',
      'Довіряю вашому смаку повністю',
      'Хай буде найсмачніший торт!'
    ];
    var macroBusy = false;

    if (randomBtn) {
      randomBtn.addEventListener('click', async function () {
        if (macroBusy) return;
        macroBusy = true;
        bpOverlay.classList.remove('active');
        randomBtn.classList.add('animating');
        setTimeout(function () { randomBtn.classList.remove('animating'); }, 600);

        [typeEl, fillEl, addEl, fmtEl].forEach(function (c) {
          c.querySelectorAll('.selected').forEach(function (t) { t.classList.remove('selected'); });
        });
        if (commentEl) commentEl.value = '';

        function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
        function pick(container, count) {
          var tags = Array.prototype.slice.call(container.querySelectorAll('.kr-tag'));
          var shuffled = tags.sort(function () { return 0.5 - Math.random(); });
          return shuffled.slice(0, count);
        }

        var tPick = pick(typeEl, 1)[0];
        tPick.classList.add('selected');
        typeEl.scrollTo({ left: Math.max(0, tPick.offsetLeft - 40), behavior: 'smooth' });
        await wait(240);

        var fPicks = pick(fillEl, 2);
        for (var i = 0; i < fPicks.length; i++) {
          fPicks[i].classList.add('selected');
          fillEl.scrollTo({ left: Math.max(0, fPicks[i].offsetLeft - 40), behavior: 'smooth' });
          await wait(190);
        }

        var aPicks = pick(addEl, 2);
        for (var j = 0; j < aPicks.length; j++) {
          aPicks[j].classList.add('selected');
          addEl.scrollTo({ left: Math.max(0, aPicks[j].offsetLeft - 40), behavior: 'smooth' });
          await wait(190);
        }

        var fmtPick = pick(fmtEl, 1)[0];
        fmtPick.classList.add('selected');
        await wait(220);

        if (commentEl) {
          var txt = randomComments[Math.floor(Math.random() * randomComments.length)];
          for (var c = 0; c < txt.length; c++) {
            commentEl.value += txt[c];
            await wait(26);
          }
        }
        if (createBtn) {
          await wait(220);
          createBtn.style.transform = 'scale(0.96)';
          createBtn.style.background = '#6af27d';
          createBtn.style.color = '#1d3a22';
          await wait(150);
          createBtn.style.transform = '';
          createBtn.style.background = '';
          createBtn.style.color = '';
        }
        openBlueprint();
        macroBusy = false;
      });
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

  /* ── 5. CAKE CARD, 1:1 KBZHU TABLE, PHOTO STACK & SVG RECEIPT ── */
  (function initReceiptDemo() {
    var stage = document.getElementById('krReceiptStage');
    var stack = document.getElementById('krPhotoStack');
    var descWrap = document.getElementById('krDescWrap');
    var descToggle = document.getElementById('krDescToggle');
    var descBody = document.getElementById('krDescBody');
    var fillRow = document.getElementById('krCakeFillRow');
    var fmtRow = document.getElementById('krCakeFmtRow');
    var orderBtn = document.getElementById('krOrderBtn');
    var overlay = document.getElementById('krReceiptOverlay');
    var confettiCanvas = document.getElementById('krConfettiCanvas');
    var recVideo = document.getElementById('krReceiptVideo');
    if (!stage || !stack) return;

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

    var fortunes = [
      'Мед ніколи не псується. Як і добрі спогади.',
      'У восьминога три серця, але жодне з них не любить понеділки.',
      'Сьогодні можна трохи більше, ніж зазвичай. Особливо солодкого.',
      'Іноді майбутнє пророкується дуже просто: буде смачно.',
      'У світі більше смаків, аніж проблем. Почни з цього.',
      'Солодке не вирішує всі питання, але з ним вони не такі серйозні.'
    ];

    var currentKey = 'napoleon';
    var currentFilling = '#фісташка';
    var currentFormat = '#максi';

    function renderCake(key) {
      currentKey = key;
      var c = cakesData[key];
      document.querySelectorAll('[data-kr-cake]').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-kr-cake') === key);
      });
      stack.innerHTML = c.photos.map(function (src) {
        return '<div class="kr-photo-stack-item"><img loading="lazy" decoding="async" src="' + src + '" alt=""></div>';
      }).join('');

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
      descBody.innerHTML = html;

      currentFilling = c.fillings[0];
      fillRow.innerHTML = '';
      c.fillings.forEach(function (f) {
        var sp = document.createElement('span');
        sp.className = 'kr-tag' + (f === currentFilling ? ' selected' : '');
        sp.textContent = f;
        sp.addEventListener('click', function () {
          currentFilling = f;
          fillRow.querySelectorAll('.kr-tag').forEach(function (t) { t.classList.remove('selected'); });
          sp.classList.add('selected');
        });
        fillRow.appendChild(sp);
      });
      attachEdgeBlur(fillRow);

      var fmtKeys = Object.keys(c.formats);
      currentFormat = fmtKeys[2] || fmtKeys[0];
      fmtRow.innerHTML = '';
      fmtKeys.forEach(function (fk) {
        var sp = document.createElement('span');
        sp.className = 'kr-tag kr-tag--fmt' + (fk === currentFormat ? ' selected' : '');
        sp.textContent = fk;
        sp.addEventListener('click', function () {
          currentFormat = fk;
          fmtRow.querySelectorAll('.kr-tag').forEach(function (t) { t.classList.remove('selected'); });
          sp.classList.add('selected');
          updateOrderBtnPrice();
        });
        fmtRow.appendChild(sp);
      });
      updateOrderBtnPrice();
    }

    function updateOrderBtnPrice() {
      var price = cakesData[currentKey].formats[currentFormat];
      document.getElementById('krOrderBtnLabel').textContent = 'Замовити від ' + price + ' ₴';
    }

    window.__krSelectReceiptCake = renderCake;
    renderCake('napoleon');

    document.querySelectorAll('[data-kr-cake]').forEach(function (btn) {
      btn.addEventListener('click', function () { renderCake(btn.getAttribute('data-kr-cake')); });
    });

    stack.addEventListener('click', function () {
      stack.classList.toggle('is-fanned');
    });

    if (descToggle) {
      descToggle.addEventListener('click', function () {
        var open = descWrap.classList.toggle('open');
        document.getElementById('krDescLabel').textContent = open ? 'Закрити повний опис' : 'Відкрити повний опис';
      });
    }

    function fireScopedConfetti() {
      if (!confettiCanvas) return;
      var ctx = confettiCanvas.getContext('2d');
      var w = stage.clientWidth, h = stage.clientHeight;
      confettiCanvas.width = w;
      confettiCanvas.height = h;
      var colors = ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#ff6b81'];
      var pieces = [];
      for (var i = 0; i < 110; i++) {
        pieces.push({
          x: Math.random() * w,
          y: h + 20 + Math.random() * 40,
          vx: (Math.random() - 0.5) * 11,
          vy: -(Math.random() * 10 + 9),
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
          p.vy = Math.min(p.vy + 0.36, 4.2);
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
        if (alive > 0) requestAnimationFrame(step);
        else ctx.clearRect(0, 0, w, h);
      }
      step();
    }

    if (orderBtn) {
      orderBtn.addEventListener('click', function () {
        var c = cakesData[currentKey];
        var price = c.formats[currentFormat];
        var num = Math.floor(10000 + Math.random() * 90000);
        document.getElementById('krRecNum').textContent = 'Замовлення #' + num + ' успішно сформовано!';
        document.getElementById('krRecItem').textContent = c.name + ' ' + currentFilling + ' ' + currentFormat;
        document.getElementById('krRecPrice').textContent = price;
        document.getElementById('krRecTotal').textContent = price;
        document.getElementById('krRecFortune').textContent = fortunes[Math.floor(Math.random() * fortunes.length)];
        playSfx('CheckMP3.mp3');
        overlay.classList.add('active');
        var sr = stage.getBoundingClientRect();
        var recMid = sr.bottom - 274;
        var delta = recMid - window.innerHeight / 2;
        if (Math.abs(delta) > 36) {
          window.scrollBy({ top: delta, behavior: 'smooth' });
        }
        if (recVideo) recVideo.play().catch(function () {});
        setTimeout(function () {
          playSfx('Win.mp3');
          fireScopedConfetti();
        }, 180);
      });
    }

    function closeReceipt() {
      overlay.classList.remove('active');
      if (recVideo) recVideo.pause();
    }
    if (stage) {
      stage.querySelectorAll('[data-kr-rec-close]').forEach(function (btn) {
        btn.addEventListener('click', closeReceipt);
      });
    }
    if (overlay) {
      overlay.addEventListener('click', function (e) {
        var box = stage.querySelector('.kr-receipt-modal-content');
        if (!box || !box.contains(e.target)) closeReceipt();
      });
    }
  })();

  /* ── 6. TELEGRAM DESKTOP VOICE MESSAGES (58 crisp 2px flex-centered amplitude bars) ── */
  (function initTelegramVoices() {
    var list = document.getElementById('krTgVoiceList');
    if (!list) return;

    /* Authentic 58-bar speech/SFX amplitude envelopes matching Telegram Desktop reference (2px center dots + dense speech clusters + sharp transients) */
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
})();
