/* ═══════════════════════════════════════════════════════════════
   MSE 1:1 INTERACTIVE MODULES — EXACT REPO LOGIC (CakeBoxDeveloper/MSE)
═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const RAW = 'https://raw.githubusercontent.com/CakeBoxDeveloper/MSE/main';

  const ICONS = {
    logo: RAW + '/MSESVGWhite.svg',
    shop: RAW + '/Shop.svg',
    door: RAW + '/door.svg',
    minimize: RAW + '/minimize.svg',
    expand: RAW + '/expand.svg',
    newChat: RAW + '/new-chat.svg',
    attach: RAW + '/attach.svg',
    send: RAW + '/send.svg',
    tabMaterials: RAW + '/tab_materials.svg',
    tabWorkouts: RAW + '/tab_workouts.svg',
    tabExams: RAW + '/chemistry.svg',
    tabCalc: RAW + '/mathematics.svg',
    tabProgress: RAW + '/tab_progress.svg',
    material: RAW + '/default_material.svg',
    workout: RAW + '/default_workout.svg',
    exam: RAW + '/customer-service.svg',
    calc: RAW + '/calculator.svg',
    note: RAW + '/note.svg',
    puzzle: RAW + '/puzzle.svg',
    padlock: RAW + '/padlock.svg',
    pin: RAW + '/pin.svg',
    card: RAW + '/credit-card.svg',
    soon: RAW + '/clocksoon.svg',
    rate: RAW + '/rate.svg',
    scale: RAW + '/scale.svg',
    bioProfile: RAW + '/BioProfile.svg',
    chain: RAW + '/chain.svg',
    key: RAW + '/key.svg',
    dashboard: RAW + '/dashboard.svg',
    moon: RAW + '/moon.svg',
    daylight: RAW + '/daylight.svg'
  };

  const LOTTIE = {
    eye: RAW + '/Eye%20Loading%20Animation.json',
    dna: RAW + '/DNATR.json',
    book: RAW + '/Book%20Loader.json',
    workouts: RAW + '/lf30_xz9lhzhx.json.json',
    exams: RAW + '/Wanna%20do%20the%20math_.json',
    calc: RAW + '/Green%20calculator.json',
    computer: RAW + '/wNcrVcQABQ.json',
    fingerprint: RAW + '/Fingerprint%20Scan.json',
    link: RAW + '/Green%20Link%20Chain.json',
    proxima: RAW + '/Proxima.json',
    edelweiss: 'https://raw.githubusercontent.com/CakeBoxDeveloper/examples/main/Edelweiss.json'
  };

  const AVATAR_SKINS = [
    { key: 'xray', label: 'X-Ray', url: RAW + '/OutlineXRayMale.webm' },
    { key: 'heat', label: 'Heat', url: RAW + '/OutlineHeatMale.webm' },
    { key: 'grid', label: 'Grid', url: RAW + '/OutlineGridMale.webm' }
  ];

  const AVATAR_SKINS_FEMALE = [
    { key: 'xray', label: 'X-Ray', url: RAW + '/OutlineXRayFemale.webm' },
    { key: 'heat', label: 'Heat', url: RAW + '/OutlineHeatFemale.webm' },
    { key: 'grid', label: 'Grid', url: RAW + '/OutlineGridFamale.webm' }
  ];

  const STATS_LEFT = [
    { id: 'cns', name: 'Здоровье ЦНС', val: 8, icon: RAW + '/stats_brain.svg' },
    { id: 'lungs', name: 'Функция лёгких', val: 6, icon: RAW + '/stat_lungs.svg' },
    { id: 'immunity', name: 'Иммунитет', val: 7, icon: RAW + '/stat_immunity.svg' },
    { id: 'energy', name: 'Энергообмен', val: 9, icon: RAW + '/stat_energy.svg' },
    { id: 'adapt', name: 'Адаптивность', val: 4, icon: RAW + '/stat_flexibility.svg' },
    { id: 'power', name: 'Сила мышц', val: 8, icon: RAW + '/stats_power.svg' }
  ];

  const STATS_RIGHT = [
    { id: 'cog', name: 'Когнитивность', val: 7, icon: RAW + '/stat_nerve.svg' },
    { id: 'heart', name: 'Сердце', val: 9, icon: RAW + '/stats-heart.svg' },
    { id: 'blood', name: 'Кровообращение', val: 8, icon: RAW + '/stats-blood.svg' },
    { id: 'stomach', name: 'Пищеварение', val: 5, icon: RAW + '/stat-stomach.svg' },
    { id: 'hormones', name: 'Гормоны', val: 3, icon: RAW + '/stat-hormone.svg' },
    { id: 'endurance', name: 'Выносливость', val: 8, icon: RAW + '/stat-Endurance.svg' }
  ];

  const TAB_DATA = {
    materials: [
      { title: 'Анатомия кардиотренировок', desc: 'Основы сердечно-сосудистых тренировок', icon: ICONS.material, locked: false, preview: 'Разбор пульсовых зон, ударного объёма сердца и адаптации капиллярной сети к аэробной нагрузке. Полный PDF-документ открывается во встроенном вьюере MSE.' },
      { title: 'Основы правильного питания', desc: 'Гайд по макронутриентам и калориям', icon: ICONS.material, locked: true },
      { title: 'Техника выполнения упражнений', desc: 'Видео-уроки от профессионалов', icon: ICONS.material, locked: true },
      { title: 'Программы тренировок', desc: 'Готовые планы на разные цели', icon: ICONS.material, locked: true }
    ],
    workouts: [
      { title: 'HIIT-тренировка', desc: 'Высокоинтенсивные интервалы · 30 минут', icon: ICONS.workout, locked: false, preview: '4 круга: 40 секунд работы / 20 секунд отдыха. Берпи, скалолаз, выпрыгивания, планка. В конце София фиксирует пульс восстановления.' },
      { title: 'Силовая тренировка — День 1', desc: 'Грудь и трицепс · 45 минут', icon: ICONS.workout, soon: true },
      { title: 'Силовая тренировка — День 2', desc: 'Спина и бицепс · 50 минут', icon: ICONS.workout, soon: true },
      { title: 'День ног', desc: 'Квадрицепсы, бицепсы бедра · 60 минут', icon: ICONS.workout, soon: true }
    ],
    exams: [
      { id: 'initial', title: 'Вступительная анкета', desc: '18 вопросов', icon: ICONS.exam, pinned: true, sampleQ: 'Какова ваша основная цель тренировок и сколько раз в неделю вы занимаетесь спортом сейчас?' },
      { id: 'basics', title: 'Основы фитнеса', desc: '18 вопросов', icon: ICONS.exam, sampleQ: 'Что такое прогрессивная перегрузка в тренировках и зачем контролировать ЧСС?' }
    ],
    progressNotes: [
      { title: 'Профиль откалиброван', desc: 'София зафиксировала базовый пульс покоя 67 уд/мин' },
      { title: 'Режим восстановления', desc: 'Рекомендовано держать сон 7.5-8 часов в дни силовых' }
    ],
    progressAch: [
      { title: 'Первая синхронизация', desc: 'Создано звено в сети MSE', unlocked: true },
      { title: 'Кардио-база', desc: 'Изучен материал «Анатомия кардиотренировок»', unlocked: true },
      { title: 'Неделя дисциплины', desc: '7 дней подряд без пропусков', unlocked: false }
    ]
  };

  const LOCKED_META = {
    materials: { title: 'Теория', desc: 'Обучающие материалы и методики, разработанные и протестированные инструкторами MSE под контролем интеллекта "София".', lottie: LOTTIE.book },
    workouts: { title: 'Практика', desc: 'Одиночные и комплексные планы тренировок разных направлений в спорте и фитнесе.', lottie: LOTTIE.workouts },
    exams: { title: 'Тесты', desc: 'Анкеты, тесты и бланки, разработанные для проверки знаний и разработки плана тренировок.', lottie: LOTTIE.exams },
    calculators: { title: 'Счёты', desc: 'Калькуляторы для расчета калорий, нутриентов и других показателей здоровья.', lottie: LOTTIE.calc },
    progress: { title: 'Прогресс и достижения', desc: 'В этом разделе София будет присваивать достижения и создавать записи о тебе в процессе общения.', lottie: LOTTIE.dna }
  };

  /* ── Shared Offscreen Pause Manager ── */
  const visibleMap = new WeakMap();
  const visibilityObs = ('IntersectionObserver' in window)
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          visibleMap.set(e.target, e.isIntersecting);
          e.target.querySelectorAll('video').forEach((vid) => {
            if (e.isIntersecting && !document.hidden) vid.play().catch(() => {});
            else vid.pause();
          });
        });
      }, { threshold: 0.04 })
    : null;

  function registerObserved(el) {
    if (!el) return;
    visibleMap.set(el, true);
    if (visibilityObs) visibilityObs.observe(el);
  }

  function isElementActive(el) {
    if (document.hidden) return false;
    return visibleMap.get(el) !== false;
  }

  function loadLottie(container, path, speed) {
    if (!container || typeof lottie === 'undefined' || container.dataset.lottieInit) return null;
    container.dataset.lottieInit = '1';
    try {
      const anim = lottie.loadAnimation({
        container,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        path
      });
      if (speed) anim.setSpeed(speed);
      if ('IntersectionObserver' in window) {
        const obs = new IntersectionObserver((entries) => {
          const on = entries[0] && entries[0].isIntersecting && !document.hidden;
          if (on) anim.play(); else anim.pause();
        }, { threshold: 0.04 });
        obs.observe(container);
      }
      return anim;
    } catch (e) {
      return null;
    }
  }

  /* ── 1:1 ECG Waveform + Subtle Gradient Fill (mobile.html lines 12426-12540) ── */
  function attachECG(canvas, getHR) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const host = canvas.closest('.mse-macbook-frame, .mse-ipad-frame, .mse-iphone14-frame, .interactive-frame') || canvas;
    registerObserved(host);
    let time = 0;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvas.width = Math.round(rect.width);
        canvas.height = Math.round(rect.height);
      }
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);

    function sampleY(x, w, baselineY, dynAmp, cps) {
      const nx = x / w;
      const wx = nx * Math.PI * 8 + time;
      const phase = (wx * cps) % (Math.PI * 4);
      let y = baselineY;
      if (phase > 0.5 && phase < 1.5) {
        y += Math.sin((phase - 0.5) * Math.PI * 2) * dynAmp * 0.2;
      } else if (phase > 2 && phase < 3) {
        const qp = (phase - 2) * Math.PI;
        if (qp < Math.PI * 0.3) y -= Math.sin(qp * 3.33) * dynAmp * 0.3;
        else if (qp < Math.PI * 0.7) y += Math.sin((qp - Math.PI * 0.3) * 2.5) * dynAmp * 1.2;
        else y -= Math.sin((qp - Math.PI * 0.7) * 3.33) * dynAmp * 0.4;
      } else if (phase > 4 && phase < 5) {
        y += Math.sin((phase - 4) * Math.PI) * dynAmp * 0.4;
      }
      return y;
    }

    function draw() {
      if (!isElementActive(host) || canvas.width === 0 || canvas.height === 0) {
        requestAnimationFrame(draw);
        return;
      }
      const hr = getHR ? getHR() : 73;
      const hrRatio = hr / 72;
      const waveSpeed = 0.015 * hrRatio;
      const baselineY = canvas.height * 0.5;
      const dynAmp = canvas.height * 0.1 * (0.5 + hrRatio * 0.5) * 2.4;
      const cps = hr / 60;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
      grad.addColorStop(0, 'rgba(153,153,153,0.1)');
      grad.addColorStop(0.2, 'rgba(153,153,153,0.4)');
      grad.addColorStop(0.5, 'rgba(153,153,153,0.85)');
      grad.addColorStop(0.8, 'rgba(153,153,153,0.4)');
      grad.addColorStop(1, 'rgba(153,153,153,0.1)');

      ctx.beginPath();
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let x = 0; x < canvas.width; x += 1) {
        const y = sampleY(x, canvas.width, baselineY, dynAmp, cps) + (Math.random() - 0.5) * 1.6 * hrRatio;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.beginPath();
      const fillGrad = ctx.createLinearGradient(0, baselineY - dynAmp, 0, baselineY + dynAmp);
      fillGrad.addColorStop(0, 'rgba(153,153,153,0.09)');
      fillGrad.addColorStop(1, 'rgba(153,153,153,0.01)');
      ctx.fillStyle = fillGrad;
      for (let x = 0; x < canvas.width; x += 1) {
        const y = sampleY(x, canvas.width, baselineY, dynAmp, cps);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(canvas.width, baselineY);
      ctx.lineTo(0, baselineY);
      ctx.closePath();
      ctx.fill();

      time += waveSpeed;
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  /* ── Suno-Style Grainy Blob Canvas Loader (smooth opacity fade, zero abrupt pop) ── */
  function playGrainTransition(overlayEl, durationMs, onDone) {
    if (!overlayEl) { if (onDone) onDone(); return; }
    const canvas = overlayEl.querySelector('canvas');
    overlayEl.classList.add('is-visible');
    if (!canvas) {
      setTimeout(() => {
        if (onDone) onDone();
        overlayEl.classList.remove('is-visible');
      }, durationMs);
      return;
    }
    const ctx = canvas.getContext('2d');
    const w = (canvas.width = 320);
    const h = (canvas.height = 240);
    let t = 0;
    let running = true;
    const blobs = Array.from({ length: 6 }, (_, i) => ({
      x: 0.2 + (i % 3) * 0.3,
      y: 0.25 + Math.floor(i / 3) * 0.5,
      r: 48 + (i * 11) % 36,
      b: 24 + (i * 13) % 45,
      p: i * 1.1
    }));

    function frame() {
      if (!running) return;
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, w, h);
      blobs.forEach((bl) => {
        const cx = (bl.x + 0.14 * Math.sin(t + bl.p)) * w;
        const cy = (bl.y + 0.14 * Math.cos(t * 0.9 + bl.p)) * h;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, bl.r);
        g.addColorStop(0, `rgba(${bl.b + 55},${bl.b + 55},${bl.b + 55},0.65)`);
        g.addColorStop(1, 'rgba(15,15,15,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, bl.r, 0, Math.PI * 2);
        ctx.fill();
      });
      t += 0.08;
      requestAnimationFrame(frame);
    }
    frame();

    setTimeout(() => {
      if (onDone) onDone();
      overlayEl.classList.remove('is-visible');
      setTimeout(() => { running = false; }, 260);
    }, durationMs);
  }

  /* ── Shared Browser Controller (5 tabs, div.mse-material-item, NO black text!) ── */
  function createBrowserController(rootEl) {
    if (!rootEl) return;
    const tabs = Array.from(rootEl.querySelectorAll('[role="tab"]'));
    const body = rootEl.querySelector('[data-browser-body]');
    const searchToggle = rootEl.querySelector('[data-browser-search-btn]');
    const searchWrap = rootEl.querySelector('[data-browser-search-wrap]');
    const searchInput = rootEl.querySelector('[data-browser-search-input]');
    let currentTab = 'materials';
    let guestMode = false;
    let searchQuery = '';

    function setTab(key) {
      if (currentTab === key && !searchQuery) return;
      currentTab = key;
      tabs.forEach((btn) => {
        const active = btn.dataset.tab === key;
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.setAttribute('tabindex', active ? '0' : '-1');
      });
      if (body) {
        body.classList.add('is-switching');
        setTimeout(() => {
          render();
          body.classList.remove('is-switching');
        }, 130);
      } else {
        render();
      }
    }

    function itemCardHTML(item, badgeType) {
      let badge = '';
      if (badgeType === 'card') badge = `<img class="mse-status-icon mse-icon-gray" src="${ICONS.card}" alt="">`;
      else if (badgeType === 'soon') badge = `<img class="mse-status-icon mse-icon-gray" src="${ICONS.soon}" alt="">`;
      else if (badgeType === 'pin') badge = `<img class="mse-status-icon mse-icon-gray" src="${ICONS.pin}" alt="">`;
      else if (badgeType === 'lock') badge = `<img class="mse-status-icon mse-icon-gray" src="${ICONS.padlock}" alt="">`;

      const lockedCls = (item.locked || item.soon || badgeType === 'lock') ? ' is-locked' : '';
      return `<div class="mse-material-item${lockedCls}" role="button" tabindex="0" data-action="${item.action || ''}">
        <div class="mse-material-icon"><img class="mse-icon-gray" src="${item.icon}" alt=""></div>
        <div class="mse-material-info"><h3>${item.title}</h3><p>${item.desc}</p></div>
        ${badge}
      </div>`;
    }

    function renderCalc(kind) {
      if (kind === 'calories') {
        body.innerHTML = `<div class="mse-subview">
          <div class="mse-subview-head">
            <span class="mse-subview-title">Калькулятор калорий</span>
            <button type="button" class="mse-back-btn" data-back="1">Назад</button>
          </div>
          <div class="mse-calc-row">
            <div class="mse-calc-field"><label>Вес (кг)</label><input type="number" data-c="w" value="75" min="35" max="180"></div>
            <div class="mse-calc-field"><label>Рост (см)</label><input type="number" data-c="h" value="178" min="120" max="220"></div>
            <div class="mse-calc-field"><label>Возраст</label><input type="number" data-c="a" value="25" min="12" max="90"></div>
          </div>
          <div class="mse-calc-field">
            <label>Физическая или умственная активность</label>
            <select data-c="act">
              <option value="1.2">Отсутствует</option>
              <option value="1.375">Раз в неделю</option>
              <option value="1.55" selected>Через день</option>
              <option value="1.725">Каждый день</option>
              <option value="1.9">Несколько раз в день</option>
            </select>
          </div>
          <div class="mse-calc-result" data-calc-out></div>
        </div>`;
        const update = () => {
          const w = parseFloat(body.querySelector('[data-c="w"]').value) || 75;
          const h = parseFloat(body.querySelector('[data-c="h"]').value) || 178;
          const a = parseFloat(body.querySelector('[data-c="a"]').value) || 25;
          const act = parseFloat(body.querySelector('[data-c="act"]').value) || 1.55;
          const bmr = Math.round(10 * w + 6.25 * h - 5 * a + 5);
          const maint = Math.round(bmr * act);
          body.querySelector('[data-calc-out]').innerHTML = `
            <div><div class="mse-calc-val">${Math.round(maint * 0.85)}</div><div class="mse-calc-lbl">Похудение</div></div>
            <div><div class="mse-calc-val">${maint}</div><div class="mse-calc-lbl">Норма ккал</div></div>
            <div><div class="mse-calc-val">${Math.round(maint * 1.12)}</div><div class="mse-calc-lbl">Набор массы</div></div>`;
        };
        body.querySelectorAll('input, select').forEach((el) => el.addEventListener('input', update));
        update();
      } else {
        body.innerHTML = `<div class="mse-subview">
          <div class="mse-subview-head">
            <span class="mse-subview-title">Калькулятор нутриентов</span>
            <button type="button" class="mse-back-btn" data-back="1">Назад</button>
          </div>
          <div class="mse-calc-row" style="grid-template-columns:1fr 1fr;">
            <div class="mse-calc-field"><label>Калорийность (ккал)</label><input type="number" data-n="k" value="2400" min="1000" max="5000"></div>
            <div class="mse-calc-field"><label>Цель</label>
              <select data-n="g">
                <option value="loss">Похудение</option>
                <option value="maint" selected>Поддержание веса</option>
                <option value="gain">Набор массы</option>
              </select>
            </div>
          </div>
          <div class="mse-calc-result" data-calc-out></div>
        </div>`;
        const update = () => {
          const kcal = parseFloat(body.querySelector('[data-n="k"]').value) || 2400;
          const g = body.querySelector('[data-n="g"]').value;
          const r = g === 'loss' ? [0.35, 0.25, 0.40] : g === 'gain' ? [0.28, 0.22, 0.50] : [0.30, 0.25, 0.45];
          body.querySelector('[data-calc-out]').innerHTML = `
            <div><div class="mse-calc-val">${Math.round((kcal * r[0]) / 4)} г</div><div class="mse-calc-lbl">Белки</div></div>
            <div><div class="mse-calc-val">${Math.round((kcal * r[1]) / 9)} г</div><div class="mse-calc-lbl">Жиры</div></div>
            <div><div class="mse-calc-val">${Math.round((kcal * r[2]) / 4)} г</div><div class="mse-calc-lbl">Углеводы</div></div>`;
        };
        body.querySelectorAll('input, select').forEach((el) => el.addEventListener('input', update));
        update();
      }
      body.querySelector('[data-back]').addEventListener('click', render);
    }

    function renderDetail(title, desc) {
      body.innerHTML = `<div class="mse-subview">
        <div class="mse-subview-head">
          <span class="mse-subview-title">${title}</span>
          <button type="button" class="mse-back-btn" data-back="1">Назад</button>
        </div>
        <p style="font-size:12px;color:#888;line-height:1.55;">${desc}</p>
      </div>`;
      body.querySelector('[data-back]').addEventListener('click', render);
    }

    function render() {
      if (!body) return;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const pool = [
          ...TAB_DATA.materials.map((x) => ({ ...x, tab: 'Теория' })),
          ...TAB_DATA.workouts.map((x) => ({ ...x, tab: 'Практика' })),
          ...TAB_DATA.exams.map((x) => ({ ...x, tab: 'Тесты' })),
          { title: 'Калькулятор калорий', desc: 'Рассчитайте суточную норму калорий', icon: ICONS.calc, tab: 'Счёты' },
          { title: 'Калькулятор нутриентов', desc: 'Рассчитайте БЖУ и норму воды', icon: ICONS.calc, tab: 'Счёты' }
        ].filter((x) => (x.title + ' ' + x.desc).toLowerCase().includes(q));

        body.innerHTML = pool.length
          ? `<div class="mse-materials-list">${pool.map((it) => itemCardHTML({ ...it, desc: `${it.tab} · ${it.desc}` })).join('')}</div>`
          : `<div class="mse-empty-center"><p>Ничего не найдено по запросу «${searchQuery}»</p></div>`;
        return;
      }

      if (guestMode) {
        const meta = LOCKED_META[currentTab] || LOCKED_META.materials;
        body.innerHTML = `<div class="mse-empty-state">
          <div class="mse-empty-center">
            <div class="mse-empty-lottie" data-guest-lottie data-guest-tab="${currentTab}"></div>
            <h3>${meta.title}</h3>
            <p>${meta.desc}</p>
          </div>
          <div class="mse-sync-bar">Пройдите синхронизацию, чтобы узнать больше</div>
        </div>`;
        loadLottie(body.querySelector('[data-guest-lottie]'), meta.lottie, 0.55);
        return;
      }

      let listHtml = '';
      if (currentTab === 'materials') {
        listHtml = TAB_DATA.materials.map((m, i) => itemCardHTML({ ...m, action: `mat:${i}` }, m.locked ? 'card' : '')).join('');
      } else if (currentTab === 'workouts') {
        listHtml = TAB_DATA.workouts.map((w, i) => itemCardHTML({ ...w, action: `wrk:${i}` }, w.soon ? 'soon' : '')).join('');
      } else if (currentTab === 'exams') {
        listHtml = TAB_DATA.exams.map((ex, i) => itemCardHTML({ ...ex, action: `ex:${i}` }, ex.pinned ? 'pin' : '')).join('');
      } else if (currentTab === 'calculators') {
        listHtml = [
          itemCardHTML({ title: 'Калькулятор калорий', desc: 'Рассчитайте суточную норму калорий', icon: ICONS.calc, action: 'calc:calories' }),
          itemCardHTML({ title: 'Калькулятор нутриентов', desc: 'Рассчитайте БЖУ и норму воды', icon: ICONS.calc, action: 'calc:nutrients' })
        ].join('');
      } else if (currentTab === 'progress') {
        listHtml = [
          ...TAB_DATA.progressNotes.map((n) => itemCardHTML({ ...n, icon: ICONS.note })),
          ...TAB_DATA.progressAch.map((a) => itemCardHTML({ ...a, icon: ICONS.puzzle }, a.unlocked ? '' : 'lock'))
        ].join('');
      }
      body.innerHTML = `<div class="mse-materials-list">${listHtml}</div>`;
      // Items inside standalone Browser are read-only showcase cards (only tabs/search/guest toggle are interactive)
      return;
    }

    tabs.forEach((btn, idx) => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          tabs[next].focus();
          setTab(tabs[next].dataset.tab);
        }
      });
    });

    if (searchToggle && searchWrap && searchInput) {
      searchToggle.addEventListener('click', () => {
        const open = searchWrap.classList.toggle('is-open');
        if (open) searchInput.focus();
        else { searchInput.value = ''; searchQuery = ''; render(); }
      });
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value.trim();
        render();
      });
    }

    render();

    return {
      setGuestMode(flag) { guestMode = !!flag; render(); },
      setTab
    };
  }

  /* ── Shared Sofia Chat Controller ── */
  const SOFIA_REPLIES = {
    'Разбери пульс 73': 'Пульс 73 и ЧСС покоя 67 уд/мин находятся в рабочей зоне. Сердечно-сосудистая система восстанавливается штатно, интервальный HIIT можно выполнять 2 раза в неделю.',
    'Сколько мне нужно белка?': 'При весе 75 кг и тренировках через день держи 1.7-2.0 г белка на кг веса (128-150 г в сутки). Вижу, что ты уже разобрался с энергобалансом: открываю достижение «Нутритивная база» в разделе «Прогресс».',
    'План на сегодня': 'На сегодня доступна «HIIT-тренировка» на 30 минут во вкладке «Практика». После завершения напиши самочувствие, я обновлю запись о восстановлении в профиле.'
  };

  function createChatController(rootEl) {
    if (!rootEl) return;
    const msgBox = rootEl.querySelector('[data-chat-messages]');
    const input = rootEl.querySelector('[data-chat-input]');
    const sendBtn = rootEl.querySelector('[data-chat-send]');
    const newChatBtn = rootEl.querySelector('[data-chat-new]');
    const tabsBox = rootEl.querySelector('[data-chat-tabs]');
    const chips = rootEl.querySelectorAll('[data-chat-chip]');

    const chats = [{ id: 'sofia', title: 'София', messages: [] }];
    let activeId = 'sofia';
    let counter = 1;

    function getActive() { return chats.find((c) => c.id === activeId) || chats[0]; }

    function renderTabs() {
      if (!tabsBox) return;
      tabsBox.innerHTML = chats.map((c) =>
        `<button type="button" class="mse-chat-tab${c.id === activeId ? ' is-active' : ''}" data-cid="${c.id}">${c.title}</button>`
      ).join('');
      tabsBox.querySelectorAll('[data-cid]').forEach((b) => {
        b.addEventListener('click', () => {
          activeId = b.dataset.cid;
          renderTabs();
          renderMessages();
        });
      });
    }

    function renderMessages() {
      if (!msgBox) return;
      const chat = getActive();
      if (chat.messages.length === 0) {
        msgBox.innerHTML = `<div class="mse-sofia-empty">
          <div class="mse-sofia-icon" data-eye-lottie></div>
          <p>${chat.id === 'sofia'
            ? 'Привет, меня зовут София, я создана инженерами проекта MSE. Я смотрю как ты тренируешься, как питаешься и помогаю прогрессировать. Я никогда не сплю.'
            : 'Это новый чат. Напишите сообщение или прикрепите файл, чтобы начать диалог.'}</p>
        </div>`;
        loadLottie(msgBox.querySelector('[data-eye-lottie]'), LOTTIE.eye, 0.5);
      } else {
        msgBox.innerHTML = chat.messages.map((m) => {
          if (m.thinking) return `<div class="mse-chat-thinking"><span class="mse-thinking-dot"></span><span>София думает...</span></div>`;
          return `<div class="mse-chat-msg mse-chat-msg--${m.role}">${m.text}</div>`;
        }).join('');
        msgBox.scrollTop = msgBox.scrollHeight;
      }
    }

    function sendText(raw) {
      const text = (raw || '').trim();
      if (!text) return;
      const chat = getActive();
      chat.messages.push({ role: 'user', text });
      chat.messages.push({ thinking: true });
      if (input) input.value = '';
      renderMessages();

      setTimeout(() => {
        const idx = chat.messages.findIndex((m) => m.thinking);
        if (idx !== -1) chat.messages.splice(idx, 1);
        chat.messages.push({
          role: 'ai',
          text: SOFIA_REPLIES[text] || 'Принято. Данные сохранены в профиле звена и учтены в расчёте В-индекса.'
        });
        renderMessages();
      }, 600);
    }

    if (sendBtn && input) {
      sendBtn.addEventListener('click', () => sendText(input.value));
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendText(input.value); } });
    }
    chips.forEach((chip) => chip.addEventListener('click', () => sendText(chip.dataset.chatChip)));

    if (newChatBtn) {
      newChatBtn.addEventListener('click', () => {
        if (chats.length >= 4) return;
        counter += 1;
        const id = 'chat-' + counter;
        chats.push({ id, title: 'Чат ' + counter, messages: [] });
        activeId = id;
        renderTabs();
        renderMessages();
      });
    }

    renderTabs();
    renderMessages();
  }

  /* ═══════════════════════════════════════════════════════════════
     HEALTH MONITOR BUILDERS (1:1 EXACT MOBILE/PC SCREENS)
  ═══════════════════════════════════════════════════════════════ */
  const sharedStatValues = {};
  [...STATS_LEFT, ...STATS_RIGHT].forEach((s) => { sharedStatValues[s.id] = s.val; });
  const vIndexListeners = [];

  function computeSharedVIndex() {
    const vals = Object.values(sharedStatValues);
    const sum = vals.reduce((a, b) => a + b, 0);
    return Math.round((sum / (vals.length * 10)) * 100);
  }

  function notifyVIndex() {
    const pct = computeSharedVIndex();
    vIndexListeners.forEach((fn) => fn(pct));
  }

  function tallStatsColumnHTML(list) {
    return list.map((st) => {
      const val = sharedStatValues[st.id];
      let bars = '';
      for (let i = 0; i < 10; i++) {
        bars += `<div class="mse-stat-tall-seg${i < val ? ' is-on' : ''}"></div>`;
      }
      return `<div class="mse-stat-tall" data-stat-id="${st.id}" title="Нажми, чтобы изменить показатель">
        <div class="mse-stat-tall-top">
          <div class="mse-stat-tall-label"><img class="mse-icon-gray" src="${st.icon}" alt=""><span>${st.name}</span></div>
          <span class="mse-stat-tall-val">${val}</span>
        </div>
        <div class="mse-stat-tall-bars">${bars}</div>
      </div>`;
    }).join('');
  }

  function bindTallStats(container) {
    container.querySelectorAll('.mse-stat-tall').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.statId;
        const next = (sharedStatValues[id] % 10) + 1;
        sharedStatValues[id] = next;
        // Sync all cards with same stat id across the page
        document.querySelectorAll(`.mse-stat-tall[data-stat-id="${id}"]`).forEach((el) => {
          el.querySelector('.mse-stat-tall-val').textContent = String(next);
          el.querySelectorAll('.mse-stat-tall-seg').forEach((seg, i) => seg.classList.toggle('is-on', i < next));
        });
        notifyVIndex();
      });
    });
  }

  function donutSVG(m, f, wa) {
    const C = 2 * Math.PI * 70;
    const dm = (C * m) / 100;
    const df = (C * f) / 100;
    const dw = (C * wa) / 100;
    return `
      <circle cx="100" cy="100" r="70" fill="none" stroke="#ffffff" stroke-width="18" stroke-dasharray="${dm.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="0" transform="rotate(-90 100 100)"/>
      <circle cx="100" cy="100" r="70" fill="none" stroke="#646464" stroke-width="18" stroke-dasharray="${df.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-dm).toFixed(2)}" transform="rotate(-90 100 100)"/>
      <circle cx="100" cy="100" r="70" fill="none" stroke="#b4b4b4" stroke-width="18" stroke-dasharray="${dw.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-(dm + df)).toFixed(2)}" transform="rotate(-90 100 100)"/>
    `;
  }

  /* Screen 1: [ПРИЗНАКИ ЖИЗНИ + ВЕСЫ] | [6 статов ЦНС..Сила мышц] (1:1 media_1798231944127_9c91c813.jpg) */
  function buildMonitorScreen1(rootEl, heightPx) {
    if (!rootEl) return null;
    let hr = 73;
    const scalePresets = [
      { w: '75.0', m: 75, f: 15, wa: 10 },
      { w: '78.4', m: 78, f: 12, wa: 10 },
      { w: '71.2', m: 68, f: 20, wa: 12 }
    ];
    let pIdx = 0;
    const uid = 'ecg_' + Math.random().toString(36).slice(2, 7);

    rootEl.innerHTML = `<div class="mse-mon-pair" style="${heightPx ? 'height:' + heightPx + 'px;' : ''}">
      <div class="mse-mon-stack">
        <div class="mse-mon-card">
          <div class="mse-mon-head"><span>ПРИЗНАКИ ЖИЗНИ</span><img class="mse-icon-gray" src="${ICONS.rate}" alt=""></div>
          <div class="mse-ecg-box">
            <svg viewBox="-40 -40 230 200" preserveAspectRatio="none">
              <defs>
                <pattern id="min_${uid}" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M 5 0 L 0 0 0 5" fill="none" stroke="rgba(153,153,153,0.15)" stroke-width="0.3"/></pattern>
                <pattern id="maj_${uid}" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M 25 0 L 0 0 0 25" fill="none" stroke="rgba(153,153,153,0.25)" stroke-width="0.5"/></pattern>
              </defs>
              <rect x="-40" y="-40" width="230" height="200" fill="url(#min_${uid})"/>
              <rect x="-40" y="-40" width="230" height="200" fill="url(#maj_${uid})"/>
            </svg>
            <canvas data-ecg></canvas>
          </div>
          <div class="mse-vitals-row">
            <span>Пульс <b data-vp>73</b></span>
            <span>ЧСС <b data-vh>67</b></span>
            <span>O₂ <b>99%</b></span>
          </div>
        </div>

        <div class="mse-mon-card" style="cursor:pointer;" data-scales title="Нажми, чтобы переключить данные весов">
          <div class="mse-mon-head"><span>ВЕСЫ</span><img class="mse-icon-gray" src="${ICONS.scale}" alt=""></div>
          <div class="mse-donut-center">
            <svg viewBox="0 0 200 200" data-donut>${donutSVG(75, 15, 10)}</svg>
            <div class="mse-donut-num" data-wval>75.0</div>
          </div>
          <div class="mse-scale-rows" data-wrows>
            <div class="mse-scale-line"><span>Мышцы</span><span>75% (56.3 кг)</span></div>
            <div class="mse-scale-line"><span>Жир</span><span>15% (11.3 кг)</span></div>
            <div class="mse-scale-line"><span>Вода</span><span>10% (7.5 кг)</span></div>
          </div>
        </div>
      </div>

      <div class="mse-mon-stack">${tallStatsColumnHTML(STATS_LEFT)}</div>
    </div>`;

    attachECG(rootEl.querySelector('[data-ecg]'), () => hr);
    bindTallStats(rootEl);

    rootEl.querySelector('[data-scales]').addEventListener('click', () => {
      pIdx = (pIdx + 1) % scalePresets.length;
      const p = scalePresets[pIdx];
      const w = parseFloat(p.w);
      rootEl.querySelector('[data-donut]').innerHTML = donutSVG(p.m, p.f, p.wa);
      rootEl.querySelector('[data-wval]').textContent = p.w;
      rootEl.querySelector('[data-wrows]').innerHTML = `
        <div class="mse-scale-line"><span>Мышцы</span><span>${p.m}% (${(w * p.m / 100).toFixed(1)} кг)</span></div>
        <div class="mse-scale-line"><span>Жир</span><span>${p.f}% (${(w * p.f / 100).toFixed(1)} кг)</span></div>
        <div class="mse-scale-line"><span>Вода</span><span>${p.wa}% (${(w * p.wa / 100).toFixed(1)} кг)</span></div>`;
    });

    return {
      setHR(val) {
        hr = val;
        rootEl.querySelector('[data-vp]').textContent = String(val);
        rootEl.querySelector('[data-vh]').textContent = String(Math.max(52, val - 6));
      }
    };
  }

  /* Screen 2: [6 статов Когнитивность..Выносливость] | [ОБЩИЙ ПРОФИЛЬ В-ИНДЕКС] (1:1 media_1798231951651_5cfbc7a4.jpg) */
  function buildMonitorScreen2(rootEl, heightPx) {
    if (!rootEl) return;
    let waveActive = true;
    const initPct = computeSharedVIndex();

    rootEl.innerHTML = `<div class="mse-mon-pair" style="${heightPx ? 'height:' + heightPx + 'px;' : ''}">
      <div class="mse-mon-stack">${tallStatsColumnHTML(STATS_RIGHT)}</div>

      <div class="mse-profile-block" data-prof title="Нажми, чтобы переключить слой (В-индекс / Текстовое резюме)">
        <div class="mse-mon-head" style="margin-bottom:12px;">
          <span>ОБЩИЙ ПРОФИЛЬ</span>
          <img class="mse-icon-gray" src="${ICONS.bioProfile}" alt="">
        </div>

        <div class="mse-profile-layer1" data-l1 style="opacity:0;pointer-events:none;filter:blur(8px);">
          <div><strong>Общее состояние:</strong> Удовлетворительное</div>
          <div><strong>ЧСС:</strong> 67 уд/мин (норма)</div>
          <div><strong>Давление:</strong> 120/80 мм рт.ст.</div>
          <div><strong>Вес:</strong> Стабильный, в пределах нормы</div>
          <div><strong>Энергетический баланс:</strong> Высокий уровень</div>
          <div><strong>Рекомендации:</strong></div>
          <div style="font-size:10px;color:#666;line-height:1.5;">
            • Поддерживать текущий режим тренировок<br>
            • Увеличить потребление воды<br>
            • Контролировать уровень стресса<br>
            • Регулярный сон 7-8 часов
          </div>
        </div>

        <div class="mse-profile-layer2" data-l2 style="opacity:1;pointer-events:all;">
          <div class="mse-wave-inner">
            <div class="mse-liquid-fill" data-fill style="height:${initPct}%;"></div>
            <svg class="mse-liquid-svg" data-wave style="bottom:${initPct}%;" viewBox="0 0 1000 50" preserveAspectRatio="none">
              <path d="M0,25 Q250,5 500,25 Q750,45 1000,25 L1000,50 L0,50 Z" fill="rgba(25,25,25,1)">
                <animate attributeName="d"
                  values="M0,25 Q250,5 500,25 Q750,45 1000,25 L1000,50 L0,50 Z;
                          M0,25 Q250,45 500,25 Q750,5 1000,25 L1000,50 L0,50 Z;
                          M0,25 Q250,5 500,25 Q750,45 1000,25 L1000,50 L0,50 Z"
                  dur="4s" repeatCount="indefinite"/>
              </path>
            </svg>
            <div class="mse-vindex-center">
              <div class="mse-vindex-title" data-vtxt>В-ИНДЕКС ${initPct}%</div>
              <div class="mse-vindex-more">подробнее</div>
            </div>
          </div>
        </div>
      </div>
    </div>`;

    bindTallStats(rootEl);

    const l1 = rootEl.querySelector('[data-l1]');
    const l2 = rootEl.querySelector('[data-l2]');
    rootEl.querySelector('[data-prof]').addEventListener('click', () => {
      waveActive = !waveActive;
      if (waveActive) {
        l1.style.filter = 'blur(8px)';
        l1.style.opacity = '0';
        l1.style.pointerEvents = 'none';
        l2.style.opacity = '1';
        l2.style.filter = 'blur(0)';
        l2.style.pointerEvents = 'all';
      } else {
        l2.style.filter = 'blur(8px)';
        l2.style.opacity = '0';
        l2.style.pointerEvents = 'none';
        l1.style.opacity = '1';
        l1.style.filter = 'blur(0)';
        l1.style.pointerEvents = 'all';
      }
    });

    vIndexListeners.push((pct) => {
      const f = rootEl.querySelector('[data-fill]');
      const w = rootEl.querySelector('[data-wave]');
      const t = rootEl.querySelector('[data-vtxt]');
      if (f) f.style.height = pct + '%';
      if (w) w.style.bottom = pct + '%';
      if (t) t.textContent = `В-ИНДЕКС ${pct}%`;
    });
  }

  /* Screen 3: Dual 3D Avatars (Male + Female) + [chain] [ПРОБНОЕ ЗВЕНО] [+] — random switch on click */
  function buildAvatarScreen(rootEl, heightPx, onSkinChange) {
    if (!rootEl) return null;
    let maleIdx = 0;
    let femaleIdx = 1;

    rootEl.innerHTML = `<div class="mse-avatar-screen" style="${heightPx ? 'height:' + heightPx + 'px;' : ''}">
      <div class="mse-avatar-video-wrap" data-av-wrap title="Кликни, чтобы случайно переключить режимы визуализации">
        <video class="mse-avatar-video" data-av-vid-m autoplay loop muted playsinline>
          <source src="${AVATAR_SKINS[maleIdx].url}" type="video/webm">
        </video>
        <video class="mse-avatar-video" data-av-vid-f autoplay loop muted playsinline>
          <source src="${AVATAR_SKINS_FEMALE[femaleIdx].url}" type="video/webm">
        </video>
      </div>
      <div class="mse-avatar-bottom">
        <button type="button" class="mse-plate-square" title="Таблица звеньев">
          <img class="mse-icon-gray" src="${ICONS.chain}" alt="">
        </button>
        <div class="mse-user-plate" data-av-plate style="cursor:pointer;">ПРОБНОЕ ЗВЕНО</div>
        <button type="button" class="mse-plate-square" title="Пригласить звено">+</button>
      </div>
    </div>`;

    registerObserved(rootEl.closest('.mse-macbook-frame, .mse-ipad-frame, .mse-iphone14-frame, .interactive-frame') || rootEl);
    const vidM = rootEl.querySelector('[data-av-vid-m]');
    const vidF = rootEl.querySelector('[data-av-vid-f]');

    function pickRandomDifferent(curr, len) {
      const choices = [];
      for (let i = 0; i < len; i++) {
        if (i !== curr) choices.push(i);
      }
      return choices[Math.floor(Math.random() * choices.length)];
    }

    function swapVideo(vid, url) {
      if (!vid) return;
      vid.classList.add('is-fading');
      setTimeout(() => {
        vid.querySelector('source').src = url;
        vid.load();
        vid.play().catch(() => {});
        vid.classList.remove('is-fading');
      }, 140);
    }

    function randomizeBoth() {
      maleIdx = pickRandomDifferent(maleIdx, AVATAR_SKINS.length);
      femaleIdx = pickRandomDifferent(femaleIdx, AVATAR_SKINS_FEMALE.length);
      swapVideo(vidM, AVATAR_SKINS[maleIdx].url);
      swapVideo(vidF, AVATAR_SKINS_FEMALE[femaleIdx].url);
      if (onSkinChange) onSkinChange(AVATAR_SKINS[maleIdx]);
    }

    rootEl.querySelector('[data-av-wrap]').addEventListener('click', randomizeBoth);
    rootEl.querySelector('[data-av-plate]').addEventListener('click', randomizeBoth);

    return {
      randomize: randomizeBoth
    };
  }

  /* Multi-slide hidden monitor inside Desktop Overview & Mobile Overview */
  function buildEmbeddedMonitor(container, heightPx) {
    if (!container) return null;
    container.innerHTML = `
      <div data-emb-slide="s1" style="height:100%;"></div>
      <div data-emb-slide="avatar" style="display:none;height:100%;"></div>
      <div data-emb-slide="s2" style="display:none;height:100%;"></div>
    `;
    buildMonitorScreen1(container.querySelector('[data-emb-slide="s1"]'), heightPx);
    buildAvatarScreen(container.querySelector('[data-emb-slide="avatar"]'), heightPx);
    buildMonitorScreen2(container.querySelector('[data-emb-slide="s2"]'), heightPx);

    return {
      showSlide(key) {
        container.querySelectorAll('[data-emb-slide]').forEach((el) => {
          el.style.display = el.dataset.embSlide === key ? 'block' : 'none';
        });
      }
    };
  }

  /* ═══════════════════════════════════════════════════════════════
     INIT ALL INTERACTIVE BLOCKS
  ═══════════════════════════════════════════════════════════════ */
  function initAll() {
    // 0. MSE.ZONE/FEED Hub & Instagram Carousels
    const feedDemo = document.getElementById('mseFeedDemo');
    if (feedDemo) {
      const MODULE_INFO = {
        core: '<strong>MSE Core (mse.zone)</strong>: основная рабочая среда с базой знаний, моделью София и монитором здоровья.',
        cascade: '<strong>MSE Cascade (mse.zone/cascade)</strong>: модуль планирования задач и декомпозиции целей с моделью Проксима.',
        feed: '<strong>Лента (mse.zone/feed)</strong>: стартовый портал экосистемы, куда синхронизируются посты и карусели из Instagram.',
        shop: '<strong>Магазин ключей</strong>: витрина 16-символьных ключей активации для закрытых методических протоколов.',
        donate: '<strong>Поддержка (mse.zone/donate)</strong>: прямая поддержка серверной инфраструктуры проекта с автогенерацией QR.'
      };
      const modDesc = feedDemo.querySelector('[data-feed-mod-desc]');
      feedDemo.querySelectorAll('[data-feed-mod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          feedDemo.querySelectorAll('[data-feed-mod]').forEach((x) => x.classList.toggle('is-active', x === btn));
          if (modDesc) modDesc.innerHTML = MODULE_INFO[btn.dataset.feedMod] || MODULE_INFO.feed;
        });
      });

      const POSTS = [
        { id: 'p1', title: 'Mixed Sport Elements', date: '19 июля', imgs: [1, 2, 3, 4].map((n) => `${RAW}/feedpost/Post1/${n}.jpg`) },
        { id: 'p2', title: 'Mixed Sport Elements', date: '13 июля', imgs: [1, 2, 3, 4].map((n) => `${RAW}/feedpost/Post2/${n}.jpg`) },
        { id: 'p3', title: 'Mixed Sport Elements', date: '8 июля', imgs: [1, 2, 3, 4].map((n) => `${RAW}/feedpost/Post3/${n}.jpg`) },
        { id: 'p4', title: 'Mixed Sport Elements', date: '4 июля', imgs: [1, 2, 3, 4].map((n) => `${RAW}/feedpost/Post4/${n}.jpg`) }
      ];
      const feedScroll = feedDemo.querySelector('[data-feed-posts]');
      const pageBtns = document.querySelectorAll('[data-feed-page]');
      let feedPage = 0;

      function renderFeedPage(pageIdx) {
        if (!feedScroll) return;
        feedPage = pageIdx;
        pageBtns.forEach((b) => b.classList.toggle('is-active', +b.dataset.feedPage === feedPage));
        const slice = POSTS.slice(feedPage * 2, feedPage * 2 + 2);
        feedScroll.innerHTML = slice.map((p) => `
          <article class="mse-post-card" data-pid="${p.id}">
            <div class="mse-post-top">
              <span class="mse-post-title">${p.title}</span>
              <span class="mse-post-date">${p.date}</span>
            </div>
            <div class="mse-post-carousel">
              <div class="mse-carousel-frame">
                <div class="mse-carousel-track" data-track="${p.id}" data-idx="0" data-cnt="${p.imgs.length}">
                  ${p.imgs.map((src) => `<div class="mse-carousel-slide"><img src="${src}" alt="MSE Post" loading="lazy"></div>`).join('')}
                </div>
                <button type="button" class="mse-carousel-nav mse-carousel-nav--prev" data-cnav="-1" aria-label="Предыдущий слайд">‹</button>
                <button type="button" class="mse-carousel-nav mse-carousel-nav--next" data-cnav="1" aria-label="Следующий слайд">›</button>
              </div>
              <div class="mse-carousel-dots" data-dots="${p.id}">
                ${p.imgs.map((_, i) => `<button type="button" class="mse-carousel-dot${i === 0 ? ' is-active' : ''}" data-cdot="${i}" aria-label="Слайд ${i + 1}"></button>`).join('')}
              </div>
            </div>
          </article>
        `).join('');

        feedScroll.querySelectorAll('.mse-post-card').forEach((card) => {
          const track = card.querySelector('[data-track]');
          const dots = Array.from(card.querySelectorAll('[data-cdot]'));
          const cnt = +track.dataset.cnt;
          const go = (idx) => {
            const clamped = (idx + cnt) % cnt;
            track.dataset.idx = String(clamped);
            track.style.transform = `translateX(-${clamped * 100}%)`;
            dots.forEach((d, i) => d.classList.toggle('is-active', i === clamped));
          };
          dots.forEach((d) => d.addEventListener('click', () => go(+d.dataset.cdot)));
          card.querySelectorAll('[data-cnav]').forEach((n) => {
            n.addEventListener('click', () => go((+track.dataset.idx) + (+n.dataset.cnav)));
          });
        });
      }

      pageBtns.forEach((b) => {
        b.addEventListener('click', () => {
          const next = +b.dataset.feedPage;
          if (next === feedPage) return;
          feedScroll.classList.add('is-switching');
          setTimeout(() => {
            renderFeedPage(next);
            feedScroll.classList.remove('is-switching');
          }, 150);
        });
      });

      renderFeedPage(0);
    }

    // 1. Desktop Overview Workspace (pure static visual showcase — no collapse/interactive)
    const deskGrid = document.getElementById('mseDesktopGrid');
    if (deskGrid) {
      const bBlock = document.getElementById('mseDeskBrowser');
      const cBlock = document.getElementById('mseDeskChat');
      createBrowserController(bBlock);
      createChatController(cBlock);
    }

    // 2. Standalone Browser (5 tabs + Guest empty states with grayscale Lotties)
    const browserSolo = document.getElementById('mseBrowserSolo');
    if (browserSolo) {
      const ctrl = createBrowserController(browserSolo);
      const guestBtn = document.getElementById('mseBrowserGuestToggle');
      if (guestBtn && ctrl) {
        let guest = false;
        guestBtn.addEventListener('click', () => {
          guest = !guest;
          guestBtn.classList.toggle('is-active', guest);
          guestBtn.textContent = guest ? 'Гость' : 'Авторизован';
          ctrl.setGuestMode(guest);
        });
      }
    }

    // 3. Standalone Sofia Chat
    const chatSolo = document.getElementById('mseChatSolo');
    if (chatSolo) createChatController(chatSolo);

    // 4A. Health Monitor Screen 1 (ECG + Radial Scales + First 6 Tall Stats)
    const monPart1 = document.getElementById('mseMonitorPart1');
    if (monPart1) {
      buildMonitorScreen1(monPart1, 554);
    }

    // 4B. Health Monitor Screen 2 (Second 6 Tall Stats + Standing Wave V-Index Profile)
    const monPart2 = document.getElementById('mseMonitorPart2');
    if (monPart2) buildMonitorScreen2(monPart2, 554);

    // 4C. Center 3D Anatomical Avatar + Link Plate (click avatar/plate to cycle skins)
    const avatarSolo = document.getElementById('mseAvatarSolo');
    if (avatarSolo) {
      buildAvatarScreen(avatarSolo, 420);
    }

    // 5. Two Vertical PWA Mobile Screens Side-by-Side (live Eye Lottie + live mini ECG)
    const pwaEye = document.getElementById('msePwaSofiaEye');
    if (pwaEye) loadLottie(pwaEye, LOTTIE.eye, 0.5);
    const pwaEcg = document.getElementById('msePwaEcg');
    if (pwaEcg) attachECG(pwaEcg, () => 69);

    // 8. MSE Cascade & Model Proxima (mse.zone/cascade) — 1:1 original task overview & step hierarchy
    const cascadeRoot = document.getElementById('mseCascadeDemo');
    if (cascadeRoot) {
      const themeBtn = cascadeRoot.querySelector('[data-cascade-theme]');
      const themeImg = cascadeRoot.querySelector('[data-cascade-theme-icon]');
      if (themeBtn) {
        themeBtn.addEventListener('click', () => {
          const light = cascadeRoot.classList.toggle('is-light');
          if (themeImg) themeImg.src = light ? ICONS.daylight : ICONS.moon;
        });
      }

      const CHECK_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" style="flex-shrink:0;"><path d="M20 6L9 17L4 12" stroke="rgba(153,153,153,1)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

      const tasks = [
        {
          id: 't1',
          short: 'Телефон',
          title: 'Перенос данных на новый телефон после ремонта',
          priority: 'СРОЧНО',
          deadline: '27.12.2026 20:00',
          steps: [
            {
              title: 'Подготовить резервную копию',
              desc: 'Сохранить чаты, медиатеку и коды 2FA со старого устройства',
              done: true,
              substeps: [
                { text: 'Выгрузить локальный бэкап Telegram и фото', done: true },
                { text: 'Экспортировать ключи 2FA и банковские доступы', done: true }
              ]
            },
            {
              title: 'Перенести eSIM и настроить систему',
              desc: 'Активировать профиль оператора и восстановить рабочие сервисы',
              done: false,
              substeps: [
                { text: 'Отсканировать QR eSIM и проверить приём SMS', done: true },
                { text: 'Войти в почту, мессенджеры и проверить пуши', done: false }
              ]
            },
            {
              title: 'Проверить экран и связь после сервиса',
              desc: 'Прогнать тест тачскрина, микрофона, датчика приближения и быстрой зарядки',
              done: false,
              substeps: []
            }
          ]
        },
        {
          id: 't2',
          short: 'Микроволновка',
          title: 'Починка микроволновки (перестала греть)',
          priority: 'УМЕРЕННО',
          deadline: 'БЕЗ СРОКА',
          steps: [
            {
              title: 'Обесточить и разрядить конденсатор',
              desc: 'Отключить из сети, снять кожух и разрядить ВВ-конденсатор через резистор',
              done: true,
              substeps: [
                { text: 'Прозвонить сетевой и высоковольтный предохранители', done: true }
              ]
            },
            {
              title: 'Проверить диод, конденсатор и магнетрон',
              desc: 'Замерить сопротивление нити накала и отсутствие пробоя на корпус',
              done: false,
              substeps: [
                { text: 'Заказать предохранитель 5кВ 0.7А и слюдяную пластину', done: false }
              ]
            },
            {
              title: 'Собрать корпус и провести тест с водой',
              desc: 'Прогреть стакан воды 60 секунд и убедиться в отсутствии искрения',
              done: false,
              substeps: []
            }
          ]
        }
      ];

      function countTaskProgress(t) {
        let total = 0;
        let done = 0;
        t.steps.forEach((s) => {
          total += 1;
          if (s.done) done += 1;
          (s.substeps || []).forEach((sub) => {
            total += 1;
            if (sub.done) done += 1;
          });
        });
        return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
      }

      let activeTaskTab = 'overview';
      const taskTabsBox = cascadeRoot.querySelector('[data-cascade-tabs]');
      const overviewTabBtn = cascadeRoot.querySelector('[data-cascade-overview]');
      const addTaskBtn = cascadeRoot.querySelector('[data-cascade-add]');
      const taskBody = cascadeRoot.querySelector('[data-cascade-body]');

      function renderCascadeLeft() {
        overviewTabBtn.classList.toggle('is-active', activeTaskTab === 'overview');
        taskTabsBox.innerHTML = tasks.map((t) => {
          const isPhone = t.id === 't1';
          const cls = `mse-chat-tab${activeTaskTab === t.id ? ' is-active' : ''}${isPhone ? '' : ' mse-casc-tab-locked'}`;
          return `<button type="button" class="${cls}" ${isPhone ? `data-ctid="${t.id}"` : 'tabindex="-1" aria-disabled="true"'}>${t.short}</button>`;
        }).join('');
        taskTabsBox.querySelectorAll('[data-ctid]').forEach((b) => {
          b.addEventListener('click', () => { activeTaskTab = b.dataset.ctid; renderCascadeLeft(); });
        });

        if (activeTaskTab === 'overview') {
          taskBody.innerHTML = `<div class="mse-materials-list">${tasks.map((t) => {
            const { total, done, pct } = countTaskProgress(t);
            const allDone = total > 0 && done === total;
            const isPhone = t.id === 't1';
            return `<div class="mse-casc-item${isPhone ? '' : ' mse-casc-item-locked'}" ${isPhone ? `data-open-task="${t.id}"` : ''}>
              <div class="mse-casc-icon"><img class="mse-icon-gray" src="${ICONS.material}" alt=""></div>
              <div class="mse-casc-info">
                <div class="mse-casc-title"><span>${t.title}</span>${allDone ? CHECK_SVG : ''}</div>
                <div class="mse-casc-meta"><span>${t.priority}</span><span>${t.deadline}</span></div>
                <div class="mse-task-prog"><div class="mse-task-prog-fill" style="width:${pct}%;"></div></div>
              </div>
            </div>`;
          }).join('')}</div>`;
          taskBody.querySelectorAll('[data-open-task]').forEach((el) => {
            el.addEventListener('click', () => { activeTaskTab = el.dataset.openTask; renderCascadeLeft(); });
          });
        } else {
          const t = tasks.find((x) => x.id === activeTaskTab) || tasks[0];
          const { total, done, pct } = countTaskProgress(t);
          const allDone = total > 0 && done === total;

          let html = `<div class="mse-casc-head">
            <div class="mse-casc-meta" style="margin-bottom:6px;"><span>${t.priority}</span><span>${t.deadline}</span></div>
            <div class="mse-task-prog" style="margin-top:0;"><div class="mse-task-prog-fill" style="width:${pct}%;"></div></div>
          </div><div class="mse-casc-steps">`;

          t.steps.forEach((step, sIdx) => {
            html += `<div class="mse-casc-step${step.done ? ' is-done' : ''}" data-main-step="${sIdx}">
              <div class="mse-casc-num">${sIdx + 1}</div>
              <div class="mse-casc-info">
                <div class="mse-casc-title"><span>${step.title}</span>${step.done ? CHECK_SVG : ''}</div>
                <div class="mse-casc-desc">${step.desc}</div>
              </div>
            </div>`;

            (step.substeps || []).forEach((sub, subIdx) => {
              const isLast = subIdx === step.substeps.length - 1;
              html += `<div class="mse-casc-substep${sub.done ? ' is-done' : ''}${isLast ? ' is-last' : ''}" data-sub-step="${sIdx}:${subIdx}">
                <div class="mse-hier-wrap"><div class="mse-hier-v"></div><div class="mse-hier-h"></div></div>
                <div class="mse-casc-subnum">${sIdx + 1}.${subIdx + 1}</div>
                <div class="mse-casc-subtxt">${sub.text}</div>
              </div>`;
            });
          });

          html += `<div class="mse-casc-final${allDone ? ' is-complete' : ''}">
            <div class="mse-casc-icon" style="margin-top:0;">${CHECK_SVG}</div>
            <div class="mse-casc-info">
              <div class="mse-casc-title" style="margin-bottom:2px;"><span>Задача выполнена</span></div>
              <div class="mse-casc-meta"><span>Все пункты пайплайна закрыты</span></div>
            </div>
          </div></div>`;

          taskBody.innerHTML = html;

          taskBody.querySelectorAll('[data-main-step]').forEach((el) => {
            el.addEventListener('click', () => {
              const step = t.steps[+el.dataset.mainStep];
              step.done = !step.done;
              (step.substeps || []).forEach((sub) => { sub.done = step.done; });
              renderCascadeLeft();
            });
          });

          taskBody.querySelectorAll('[data-sub-step]').forEach((el) => {
            el.addEventListener('click', () => {
              const [sIdx, subIdx] = el.dataset.subStep.split(':').map(Number);
              const step = t.steps[sIdx];
              const sub = step.substeps[subIdx];
              sub.done = !sub.done;
              step.done = step.substeps.every((x) => x.done);
              renderCascadeLeft();
            });
          });
        }
      }

      overviewTabBtn.addEventListener('click', () => { activeTaskTab = 'overview'; renderCascadeLeft(); });
      // "+" button is intentionally decorative / non-interactive in this showcase
      renderCascadeLeft();

      // Right side: Model Proxima chat (with smart task editing + voice/call demos)
      const proxMsgs = [];
      const proxBox = cascadeRoot.querySelector('[data-proxima-messages]');
      const proxInput = cascadeRoot.querySelector('[data-proxima-input]');
      const proxSend = cascadeRoot.querySelector('[data-proxima-send]');
      const proxCallBtn = cascadeRoot.querySelector('[data-proxima-call]');

      function renderProxima() {
        if (proxMsgs.length === 0) {
          proxBox.innerHTML = `<div class="mse-sofia-empty">
            <div class="mse-proxima-icon" data-proxima-lottie></div>
            <p>Меня зовут Проксима. Я создана инженерами MSE чтобы двигать тебя к цели. Я никогда не сплю.</p>
          </div>`;
          loadLottie(proxBox.querySelector('[data-proxima-lottie]'), LOTTIE.proxima, 0.7);
        } else {
          proxBox.innerHTML = proxMsgs.map((m) =>
            m.thinking
              ? `<div class="mse-chat-thinking"><span class="mse-thinking-dot"></span><span>Проксима обновляет пайплайн...</span></div>`
              : `<div class="mse-chat-msg mse-chat-msg--${m.role}">${m.text}</div>`
          ).join('');
          proxBox.scrollTop = proxBox.scrollHeight;
        }
      }

      function sendToProxima(raw) {
        const txt = (raw || '').trim();
        if (!txt) return;
        proxMsgs.push({ role: 'user', text: txt });
        proxMsgs.push({ thinking: true });
        proxInput.value = '';
        renderProxima();
        setTimeout(() => {
          const i = proxMsgs.findIndex((x) => x.thinking);
          if (i !== -1) proxMsgs.splice(i, 1);

          if (/гарант/i.test(txt)) {
            const phoneTask = tasks[0];
            if (!phoneTask.steps.some((s) => /гарант/i.test(s.title))) {
              phoneTask.steps.push({
                title: 'Проверить акт и гарантийный талон',
                desc: 'Сверить IMEI в акте выполненных работ и сохранить чек сервиса',
                done: false,
                substeps: []
              });
            }
            activeTaskTab = phoneTask.id;
            renderCascadeLeft();
            proxMsgs.push({
              role: 'ai',
              text: 'Добавила шаг «Проверить акт и гарантийный талон» в задачу по телефону и пересчитала прогресс пайплайна слева.'
            });
          } else if (/звон/i.test(txt)) {
            proxMsgs.push({
              role: 'ai',
              text: 'Режим звонка активен в мобильной и десктопной сборке Cascade: можно диктовать правки по шагам в реальном времени без ввода с клавиатуры.'
            });
          } else {
            proxMsgs.push({
              role: 'ai',
              text: 'Пайплайн скорректирован. Открой вкладку задачи слева и отмечай этапы, я автоматически обновлю общий прогресс и сроки.'
            });
          }
          renderProxima();
        }, 500);
      }

      proxSend.addEventListener('click', () => sendToProxima(proxInput.value));
      proxInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendToProxima(proxInput.value); } });
      if (proxCallBtn) {
        proxCallBtn.addEventListener('click', () => sendToProxima('Запусти режим звонка по текущей задаче'));
      }
      cascadeRoot.querySelectorAll('[data-prox-chip]').forEach((c) => {
        c.addEventListener('click', () => sendToProxima(c.dataset.proxChip));
      });
      renderProxima();
    }

    // 6A. Left Phone: Autonomous Login Animation (#mseLoginModal)
    const loginModal = document.getElementById('mseLoginModal');
    if (loginModal) {
      const loginHost = loginModal.closest('.mse-iphone14-frame') || loginModal;
      registerObserved(loginHost);

      loadLottie(loginModal.querySelector('[data-pipe-comp]'), LOTTIE.computer, 0.9);
      const lFp = loadLottie(loginModal.querySelector('[data-pipe-fp]'), LOTTIE.fingerprint, 1.2);
      if (lFp) {
        lFp.addEventListener('DOMLoaded', () => {
          lFp.goToAndStop(Math.floor(lFp.totalFrames * 0.5), true);
        });
      }
      loadLottie(loginModal.querySelector('[data-pipe-eye]'), LOTTIE.eye, 0.5);
      loadLottie(loginModal.querySelector('[data-login-chain]'), LOTTIE.link, 0.8);

      const loginFormView = loginModal.querySelector('[data-login-view="form"]');
      const loginSuccessView = loginModal.querySelector('[data-login-view="success"]');
      const loginInstr = loginModal.querySelector('[data-login-instr]');
      const loginPins = Array.from(loginModal.querySelectorAll('.mse-pin-digit'));
      const loginGrain = loginModal.querySelector('[data-grain-overlay]');
      const loginSuccessTxt = loginModal.querySelector('[data-login-success-text]');

      const waitL = (ms) => new Promise((r) => setTimeout(r, ms));
      const waitVisL = async () => { while (!isElementActive(loginHost)) await waitL(350); };

      (async function runLoginLoop() {
        const ids = [['1', '0', '4', '8'], ['1', '7', '1', '9'], ['2', '0', '9', '4']];
        let idx = 0;
        while (true) {
          await waitVisL();
          const digits = ids[idx % ids.length];
          idx += 1;

          loginFormView.style.display = 'flex';
          loginSuccessView.style.display = 'none';
          loginInstr.textContent = 'Введите номер звена';
          loginPins.forEach((p) => { p.value = ''; });
          await waitL(800);

          for (let i = 0; i < 4; i++) {
            await waitVisL();
            loginPins[i].value = digits[i];
            await waitL(300);
          }
          await waitL(600);

          loginInstr.textContent = 'Введите PIN-ключ доступа';
          loginPins.forEach((p) => { p.value = ''; });
          await waitL(450);

          for (let i = 0; i < 4; i++) {
            await waitVisL();
            loginPins[i].value = '•';
            await waitL(280);
          }
          await waitL(500);

          loginSuccessTxt.textContent = `Звено #${digits.join('')} авторизовано`;
          await new Promise((res) => playGrainTransition(loginGrain, 480, () => {
            loginFormView.style.display = 'none';
            loginSuccessView.style.display = 'flex';
            res();
          }));
          await waitL(2100);
        }
      })();
    }

    // 6B. Right Phone: Autonomous Registration Animation (#mseAuthModal)
    const authModal = document.getElementById('mseAuthModal');
    if (authModal) {
      const authHost = authModal.closest('.mse-macbook-frame, .mse-ipad-frame, .mse-iphone14-frame, .interactive-frame') || authModal;
      registerObserved(authHost);

      loadLottie(authModal.querySelector('[data-success-chain]'), LOTTIE.link, 0.8);

      const regStep1 = authModal.querySelector('[data-auth-view="reg1"]');
      const regStep2 = authModal.querySelector('[data-auth-view="reg2"]');
      const successView = authModal.querySelector('[data-auth-view="success"]');
      const successText = authModal.querySelector('[data-success-text]');
      const grainOverlay = authModal.querySelector('[data-grain-overlay]');
      const newIdSpan = authModal.querySelector('[data-new-user-id]');
      const regPins = Array.from(regStep1.querySelectorAll('.mse-pin-digit'));
      const ageSlider = regStep2.querySelector('[data-reg-age]');
      const ageVal = regStep2.querySelector('[data-reg-age-val]');
      const genderMale = regStep2.querySelector('[data-gender="male"]');
      const genderFemale = regStep2.querySelector('[data-gender="female"]');
      const termsCb = regStep2.querySelector('[data-reg-terms]');
      const createBtn = regStep2.querySelector('[data-reg-submit]');

      function showView(name) {
        [regStep1, regStep2, successView].forEach((el) => { if (el) el.style.display = 'none'; });
        if (name === 'reg1') {
          regStep1.style.filter = 'blur(0)';
          regStep1.style.opacity = '1';
          regStep1.style.display = 'flex';
        } else if (name === 'reg2') regStep2.style.display = 'flex';
        else if (name === 'success') successView.style.display = 'flex';
      }

      const demoIds = ['1048', '1719', '2094', '3412'];
      const demoPins = ['4', '8', '1', '5'];
      let cycleIdx = 0;

      function wait(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
      }

      async function waitUntilVisible() {
        while (!isElementActive(authHost)) {
          await wait(350);
        }
      }

      async function runRegistrationLoop() {
        while (true) {
          await waitUntilVisible();

          const linkNum = demoIds[cycleIdx % demoIds.length];
          cycleIdx += 1;
          newIdSpan.textContent = linkNum;
          regPins.forEach((p) => { p.value = ''; });
          showView('reg1');
          await wait(700);

          for (let i = 0; i < regPins.length; i++) {
            await waitUntilVisible();
            regPins[i].value = demoPins[i];
            await wait(320);
          }
          await wait(550);

          regStep1.style.transition = 'filter 0.3s ease, opacity 0.3s ease';
          regStep1.style.filter = 'blur(8px)';
          regStep1.style.opacity = '0';
          await wait(320);

          ageSlider.value = '18';
          ageVal.textContent = '18';
          genderMale.classList.remove('is-selected');
          genderFemale.classList.remove('is-selected');
          termsCb.checked = false;
          createBtn.disabled = true;
          showView('reg2');
          await wait(500);

          for (const age of [20, 22, 24, 26]) {
            await waitUntilVisible();
            ageSlider.value = String(age);
            ageVal.textContent = String(age);
            await wait(220);
          }
          await wait(350);
          genderMale.classList.add('is-selected');
          await wait(450);
          termsCb.checked = true;
          createBtn.disabled = false;
          await wait(700);

          successText.textContent = `Звено #${linkNum} подключено к сети MSE`;
          await new Promise((res) => playGrainTransition(grainOverlay, 480, () => { showView('success'); res(); }));
          await wait(2200);
        }
      }

      runRegistrationLoop();
    }

    // 7. Full-Width Proportional A4 Workout Generator (generator.html)
    const genRoot = document.getElementById('mseGeneratorDemo');
    if (genRoot) {
      const EX_LIST = [
        'Жим лежа штанги',
        'Жим гантелей на наклонной',
        'Приседания со штангой',
        'Становая тяга классическая',
        'Подтягивания на перекладине',
        'Тяга штанги в наклоне',
        'Армейский жим стоя',
        'Отжимания на брусьях',
        'Сгибания рук на бицепс (EZ)',
        'Французский жим лежа',
        'Берпи',
        'Планка (секунды)'
      ];

      const PRESETS = {
        upper: {
          code: 'UPR1',
          items: [
            { name: 'Жим лежа штанги', sets: 4, reps: 10, rest: 90, linkNext: false },
            { name: 'Подтягивания на перекладине', sets: 3, reps: 12, rest: 60, linkNext: true },
            { name: 'Отжимания на брусьях', sets: 3, reps: 12, rest: 90, linkNext: false },
            { name: 'Армейский жим стоя', sets: 3, reps: 10, rest: 60, linkNext: false }
          ]
        },
        hiit: {
          code: 'HIIT',
          items: [
            { name: 'Берпи', sets: 4, reps: 15, rest: 45, linkNext: true },
            { name: 'Планка (секунды)', sets: 4, reps: 45, rest: 60, linkNext: false },
            { name: 'Приседания со штангой', sets: 4, reps: 12, rest: 75, linkNext: false }
          ]
        },
        arms: {
          code: 'ARMS',
          items: [
            { name: 'Сгибания рук на бицепс (EZ)', sets: 4, reps: 12, rest: 60, linkNext: true },
            { name: 'Французский жим лежа', sets: 4, reps: 12, rest: 75, linkNext: false },
            { name: 'Тяга штанги в наклоне', sets: 4, reps: 10, rest: 90, linkNext: false }
          ]
        }
      };

      let items = JSON.parse(JSON.stringify(PRESETS.upper.items));
      const codeInput = genRoot.querySelector('[data-gen-code]');
      const presetSel = genRoot.querySelector('[data-gen-preset]');
      const addBtn = genRoot.querySelector('[data-gen-add]');
      const rowsEl = genRoot.querySelector('[data-gen-rows]');
      const sheetCode = genRoot.querySelector('[data-a4-code]');
      const sheetList = genRoot.querySelector('[data-a4-list]');
      const sheetNote = genRoot.querySelector('[data-a4-note]');
      const barcodeSvg = document.getElementById('mseGenBarcode');
      const qrBox = document.getElementById('mseGenQr');

      function drawCodes() {
        if (barcodeSvg && typeof JsBarcode !== 'undefined') {
          try {
            JsBarcode('#mseGenBarcode', 'mse.zone/feed', {
              format: 'CODE128',
              displayValue: false,
              height: 68,
              width: 1.5,
              margin: 0
            });
          } catch (e) {}
        }
        if (qrBox && typeof QRCode !== 'undefined' && !qrBox.dataset.qrReady) {
          try {
            qrBox.innerHTML = '';
            new QRCode(qrBox, {
              text: 'mse.zone/feed',
              width: 68,
              height: 68,
              correctLevel: QRCode.CorrectLevel.M
            });
            qrBox.dataset.qrReady = '1';
          } catch (e) {}
        }
      }

      function buildGroups(arr) {
        const groups = [];
        let i = 0;
        while (i < arr.length) {
          const g = [arr[i]];
          while (arr[i].linkNext && i + 1 < arr.length) {
            i++;
            g.push(arr[i]);
          }
          groups.push(g);
          i++;
        }
        return groups;
      }

      function renderSheet() {
        const code = (codeInput.value || 'CSTM').trim().toUpperCase();
        sheetCode.textContent = code;
        sheetNote.textContent = `Тренировочный план ${code} создан интеллектуальной системой MSE под контролем оператора`;

        const groups = buildGroups(items);
        sheetList.innerHTML = groups.map((g) => {
          if (g.length === 1) {
            const it = g[0];
            const cnt = Math.min(it.sets, 6);
            let boxes = '';
            for (let i = 0; i < cnt; i++) {
              boxes += `<span class="mse-a4-box" data-check><span>X${it.reps}</span></span>`;
              if (i < cnt - 1) boxes += `<span class="mse-a4-rest">${it.rest}s</span>`;
            }
            return `<div><div class="mse-a4-ex-name">${it.name}</div><div class="mse-a4-sets">${boxes}</div></div>`;
          }
          const names = g.map((it) => `<div class="mse-a4-ex-name">${it.name}</div>`).join('');
          const rounds = Math.min(Math.max(...g.map((x) => x.sets)), 4);
          const rest = g[g.length - 1].rest;
          let roundsHtml = '';
          for (let r = 0; r < rounds; r++) {
            let pair = '';
            g.forEach((it) => {
              if (r < it.sets) pair += `<span class="mse-a4-box" data-check><span>X${it.reps}</span></span>`;
            });
            roundsHtml += `<span class="mse-a4-round-pair">${pair}</span>`;
            if (r < rounds - 1) roundsHtml += `<span class="mse-a4-rest">${rest}s</span>`;
          }
          return `<div><div class="mse-a4-superset">${names}<div class="mse-a4-superset-bracket"></div></div><div class="mse-a4-sets">${roundsHtml}</div></div>`;
        }).join('');

        sheetList.querySelectorAll('[data-check]').forEach((box) => {
          box.addEventListener('click', () => box.classList.toggle('is-checked'));
        });

        drawCodes();
      }

      function renderEditor() {
        rowsEl.innerHTML = items.map((it, idx) => {
          const opts = EX_LIST.map((n) => `<option value="${n}"${n === it.name ? ' selected' : ''}>${n}</option>`).join('');
          const linkBtn = idx < items.length - 1
            ? `<div class="mse-gen-link-wrap"><button type="button" class="mse-gen-link-btn${it.linkNext ? ' is-active' : ''}" data-link="${idx}" title="Объединить в суперсет">⛓</button></div>`
            : '';
          return `<div class="mse-gen-row" data-idx="${idx}">
            <select data-f="name">${opts}</select>
            <input type="number" data-f="sets" value="${it.sets}" min="1" max="6">
            <span class="mse-gen-x">×</span>
            <input type="number" data-f="reps" value="${it.reps}" min="1" max="99">
            <input type="number" data-f="rest" value="${it.rest}" min="15" max="240" step="15" title="Отдых (сек)">
            <button type="button" class="mse-gen-del" data-del="${idx}" title="Удалить">×</button>
          </div>${linkBtn}`;
        }).join('');

        rowsEl.querySelectorAll('.mse-gen-row').forEach((row) => {
          const idx = +row.dataset.idx;
          row.querySelectorAll('[data-f]').forEach((ctrl) => {
            ctrl.addEventListener('input', () => {
              const f = ctrl.dataset.f;
              items[idx][f] = f === 'name' ? ctrl.value : Math.max(1, parseInt(ctrl.value, 10) || 1);
              renderSheet();
            });
          });
        });

        rowsEl.querySelectorAll('[data-del]').forEach((b) => {
          b.addEventListener('click', () => {
            if (items.length <= 1) return;
            items.splice(+b.dataset.del, 1);
            renderEditor();
          });
        });

        rowsEl.querySelectorAll('[data-link]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = +b.dataset.link;
            items[idx].linkNext = !items[idx].linkNext;
            renderEditor();
          });
        });

        renderSheet();
      }

      codeInput.addEventListener('input', renderSheet);
      presetSel.addEventListener('change', () => {
        const p = PRESETS[presetSel.value];
        if (!p) return;
        codeInput.value = p.code;
        items = JSON.parse(JSON.stringify(p.items));
        renderEditor();
      });
      addBtn.addEventListener('click', () => {
        if (items.length >= 5) return;
        items.push({ name: EX_LIST[items.length % EX_LIST.length], sets: 3, reps: 12, rest: 60, linkNext: false });
        renderEditor();
      });

      renderEditor();
    }

    // 9. MSE Workout PDF Showcase (rendered live via pdf.js onto Retina canvas; falls back to GitHub raw on file://)
    const pdfCanvas = document.getElementById('mseWorkoutPdfCanvas');
    const pdfStatus = document.getElementById('mseWorkoutPdfStatus');
    if (pdfCanvas && window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const localPdfUrl = 'mse/MSE-Workout.pdf';
      const remotePdfUrl = `${RAW}/MSE%20Workout.pdf`;
      const primaryUrl = window.location.protocol === 'file:' ? remotePdfUrl : localPdfUrl;

      const renderPdfDoc = (url) => window.pdfjsLib.getDocument(url).promise.then((pdf) => pdf.getPage(1)).then((page) => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetWidth = 300;
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = (targetWidth / baseViewport.width) * dpr;
        const viewport = page.getViewport({ scale });
        pdfCanvas.width = Math.round(viewport.width);
        pdfCanvas.height = Math.round(viewport.height);
        return page.render({ canvasContext: pdfCanvas.getContext('2d'), viewport, background: 'rgba(0,0,0,0)' }).promise;
      });

      renderPdfDoc(primaryUrl)
        .catch(() => (primaryUrl === localPdfUrl ? renderPdfDoc(remotePdfUrl) : Promise.reject()))
        .then(() => {
          if (pdfStatus) pdfStatus.style.display = 'none';
          pdfCanvas.style.display = 'block';
        })
        .catch(() => {
          if (pdfStatus) pdfStatus.textContent = 'Не удалось отрисовать предпросмотр PDF. Открой документ по кнопке выше.';
        });
    }

    // Dynamic vertical & horizontal fadeout gradients on all scrollable lists
    function updateFadeMask(el, axis) {
      if (!el) return;
      if (axis === 'y') {
        const over = el.scrollHeight - el.clientHeight > 2;
        el.classList.remove('mse-fade-y-top', 'mse-fade-y-bottom', 'mse-fade-y-both');
        if (!over) return;
        const atTop = el.scrollTop <= 2;
        const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
        if (!atTop && !atBottom) el.classList.add('mse-fade-y-both');
        else if (atTop && !atBottom) el.classList.add('mse-fade-y-bottom');
        else if (!atTop && atBottom) el.classList.add('mse-fade-y-top');
      } else {
        const over = el.scrollWidth - el.clientWidth > 2;
        el.classList.remove('mse-fade-x-left', 'mse-fade-x-right', 'mse-fade-x-both');
        if (!over) return;
        const atLeft = el.scrollLeft <= 2;
        const atRight = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
        if (!atLeft && !atRight) el.classList.add('mse-fade-x-both');
        else if (atLeft && !atRight) el.classList.add('mse-fade-x-right');
        else if (!atLeft && atRight) el.classList.add('mse-fade-x-left');
      }
    }

    const boundFadeEls = new WeakSet();
    function scanAndBindFades() {
      document.querySelectorAll('.mse-browser-body, .mse-materials-list, .mse-chat-messages, .mse-casc-steps, .mse-profile-layer1').forEach((el) => {
        if (!boundFadeEls.has(el)) {
          boundFadeEls.add(el);
          el.addEventListener('scroll', () => updateFadeMask(el, 'y'), { passive: true });
        }
        updateFadeMask(el, 'y');
      });
      document.querySelectorAll('.mse-chat-tabs:not([data-cascade-tabs]), .mse-tablist').forEach((el) => {
        if (!boundFadeEls.has(el)) {
          boundFadeEls.add(el);
          el.addEventListener('scroll', () => updateFadeMask(el, 'x'), { passive: true });
        }
        updateFadeMask(el, 'x');
      });
    }

    scanAndBindFades();
    window.addEventListener('resize', scanAndBindFades, { passive: true });
    const fadeMo = new MutationObserver(() => requestAnimationFrame(scanAndBindFades));
    document.querySelectorAll('.mse-browser-body, .mse-chat-messages, .mse-chat-tabs, #mseCascadeDemo').forEach((root) => {
      fadeMo.observe(root, { childList: true, subtree: true });
    });

    // Badge lotties (no island lottie — island uses static EdelFav SVG)
    document.querySelectorAll('.interactive-frame__lottie').forEach((el) => {
      loadLottie(el, LOTTIE.edelweiss, 0.8);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
  else initAll();
})();
