/* ============================================================================
   白日梦咖啡馆 · 绘空事 — 节日彩蛋模式控制器 (festival.js)
   架构说明：
   - REGISTRY 为可扩展节日注册表（圣诞 / 新年 / 后续更多节日只需在此登记 + 补充 CSS）；
   - 仅覆盖 5 个指定页面（书架 menu / 主线 main / 设定 settings / 留言板 board / 友链 links），
     阅读正文、个人章星轨、游艺角、后台等不受装饰层干扰；
   - 保留原有「朝 / 夕 / 夜」三态基础底，彩蛋层以叠加方式工作；
   - 访客可通过顶栏 #eggBtn 一键在「彩蛋模式 ↔ 普通模式」之间切换；
   - 店长可在后台选择推送到前台的节日彩蛋（写入 D1 /api/admin/festival，预览端同步本地存储）。
   ============================================================================ */
(function () {
  'use strict';

  const LS_USER_PREF = 'daydream-jp-festival-pref-v1';
  const LS_PREVIEW_PUSH = 'daydream-jp-preview-festival';
  const LS_SERVER_CACHE = 'daydream-jp-server-festival-v1';
  const LS_OMIKUJI = 'daydream-jp-chishima-omikuji-v1';
  const SCOPED_ROUTES = new Set(['menu', 'main', 'settings', 'board', 'links']);
  const IS_LOCALHOST = /^(127\.0\.0\.1|localhost)$/.test(window.location.hostname || '');

  const REGISTRY = [
    {
      id: 'none',
      name: '关闭彩蛋（普通模式）',
      shortLabel: '普通',
      icon: '○',
      desc: '仅使用原有的「朝 / 夕 / 夜」三种日常模式，前台不显示彩蛋切换按钮。',
    },
    {
      id: 'christmas',
      name: '圣诞节 · 汐凪冬日圣诞夜',
      shortLabel: '圣诞',
      icon: '🎄',
      desc: '叠加轻盈飘雪、顶栏暖灯串、冬青红金微光与许愿明信片墙；完美适配朝 / 夕 / 夜三种底色。',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l4.2 5.6h-2.1l3.6 4.8h-2.3l4.1 5.1H4.5l4.1-5.1H6.3l3.6-4.8H7.8L12 3z"/><path d="M12 18.5V21.5"/></svg>',
    },
    {
      id: 'newyear',
      name: '新年 · 千岛神社初诣',
      shortLabel: '新年',
      icon: '⛩',
      desc: '叠加红梅花瓣与细碎金箔飘落、顶栏注连绳与纸垂、朱砂金边纹饰，并解锁书架限定「千岛御神签」彩蛋；适配朝 / 夕 / 夜三态。',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 6.2c5.4 1.35 12.2 1.35 17.6 0"/><path d="M5.2 10.3h13.6"/><path d="M7.6 6.8V20.5"/><path d="M16.4 6.8V20.5"/><path d="M12 6.8v3.5"/></svg>',
    },
  ];

  /* 千岛神社 · 初诣御神签池（贴合白日梦咖啡馆与汐凪岛世界观） */
  const OMIKUJI_POOL = [
    {
      rank: '大吉',
      no: '第一番',
      weight: 22,
      verse: ['初日浮汐凪，', '梅风拂朱扉。', '杯中余暖在，', '万事顺潮归。'],
      note: '海天晴朗，新港的晨雾正缓缓散去。此刻落在手边的灵感与约定，都会在年内结出温柔的回响。',
      items: { 文字: '文思如潮，落笔生辉', 旅途: '海风顺帆，所行皆安', 邂逅: '久别重逢，新友投缘', 梦境: '美梦清晰，醒后留香' },
    },
    {
      rank: '大吉',
      no: '第二番',
      weight: 20,
      verse: ['千岛钟声远，', '灯明照石阶。', '旧年尘埃尽，', '满袖是花开。'],
      note: '穿过朱红鸟居时听见的第一声铃响，已经替你拂去倦意。大胆翻开下一卷吧，好消息比预想来得更早。',
      items: { 文字: '佳句自来，伏笔成诗', 旅途: '宜登高望海，收获惊喜', 邂逅: '言辞温和，必有回音', 梦境: '星海澄明，心愿渐近' },
    },
    {
      rank: '中吉',
      no: '第三番',
      weight: 20,
      verse: ['浅潮摇灯影，', '红梅落半窗。', '莫催花信晚，', '慢煮一壶香。'],
      note: '不必急于一时见分晓。像手冲咖啡等待闷蒸那样留一点空白，最好的转折会悄悄浮出水面。',
      items: { 文字: '徐徐耕耘，越写越顺', 旅途: '步履从容，沿途皆景', 邂逅: '细水长流，默契渐生', 梦境: '偶得奇思，宜随手记' },
    },
    {
      rank: '中吉',
      no: '第四番',
      weight: 18,
      verse: ['微雪融檐角，', '晴光映旧笺。', '行至无风处，', '抬头见远帆。'],
      note: '先前搁置的小计划适合重新拾起。偶尔向身旁的人借一把火，你会发现远比孤身前行轻快得多。',
      items: { 文字: '旧稿重润，别开生面', 旅途: '东南方吉，海色甚佳', 邂逅: '虚心倾听，自有贵人', 梦境: '安稳好眠，晨起神清' },
    },
    {
      rank: '小吉',
      no: '第五番',
      weight: 14,
      verse: ['雾锁长堤静，', '寒枝初吐芽。', '守心如守火，', '来日见繁花。'],
      note: '表面风平浪静的日子里，变化其实已在水面之下发芽。照顾好自己的作息，把力气留给真正热爱的东西。',
      items: { 文字: '先攒素材，厚积薄发', 旅途: '近处散心，胜过远奔', 邂逅: '真诚相待，不急于求', 梦境: '静夜无扰，宜听轻乐' },
    },
    {
      rank: '吉',
      no: '第六番',
      weight: 14,
      verse: ['竹铃随风起，', '茶烟绕书台。', '寻常三两事，', '细品亦悠哉。'],
      note: '今日没有惊涛骇浪，正适合点一杯热饮、读完手边那半页故事。平安顺遂本身，便是顶好的礼物。',
      items: { 文字: '日常碎念，最见真情', 旅途: '无忧无阻，随意即好', 邂逅: '旧友问候，暖意融融', 梦境: '微风拂面，一夜无梦' },
    },
    {
      rank: '吉',
      no: '第七番',
      weight: 12,
      verse: ['岁首新灯挂，', '潮平星满川。', '但行心所向，', '微光聚成渊。'],
      note: '那些看起来微不足道的小坚持，其实都在替你悄悄蓄力。保持自己的步调，时间会站在你这一边。',
      items: { 文字: '坚持日更，必见寸进', 旅途: '随兴出发，小有奇遇', 邂逅: '同频之人，不期而遇', 梦境: '偶见鲸影，吉兆临门' },
    },
    {
      rank: '末吉',
      no: '第八番',
      weight: 8,
      verse: ['寒云犹未散，', '暖室且烹茶。', '静待春潮至，', '再看满坡花。'],
      note: '末吉亦是吉——意味好运正藏在后半程。眼下若有一点小波折，不妨先来咖啡馆歇脚，转机就在转角之后。',
      items: { 文字: '卡文莫慌，换题灵感来', 旅途: '多带外衣，缓行更稳', 邂逅: '放低期待，反得欢喜', 梦境: '早睡养神，明日转晴' },
    },
  ];

  const VALID_IDS = new Set(REGISTRY.map(x => x.id));

  let pushedFestival = 'christmas'; // 默认圣诞节，启动后同步后端 /api/config
  let userEnabled = true;
  let currentRouteKey = '';
  let fxRunningMode = '';
  let fxRaf = 0;
  let fxCanvas = null;
  let fxParticles = [];
  let omikujiModalEl = null;

  function metaOf(id) {
    return REGISTRY.find(x => x.id === id) || REGISTRY[0];
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function readSavedOmikuji() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_OMIKUJI) || 'null');
      if (raw && raw.date === todayKey() && Number.isInteger(raw.idx) && OMIKUJI_POOL[raw.idx]) {
        return raw.idx;
      }
    } catch (e) {}
    return -1;
  }

  function saveOmikuji(idx) {
    try {
      localStorage.setItem(LS_OMIKUJI, JSON.stringify({ date: todayKey(), idx }));
    } catch (e) {}
  }

  function pickOmikujiIndex(excludeIdx) {
    const candidates = OMIKUJI_POOL.map((item, idx) => ({ idx, w: item.weight }))
      .filter(x => OMIKUJI_POOL.length <= 1 || x.idx !== excludeIdx);
    const total = candidates.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total;
    for (const c of candidates) {
      r -= c.w;
      if (r <= 0) return c.idx;
    }
    return candidates[0].idx;
  }

  function readUserPref(festId) {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_USER_PREF) || '{}');
      if (raw && typeof raw[festId] === 'boolean') return raw[festId];
    } catch (e) {}
    return true; // 首次遇到店长推送的新节日默认开启惊喜彩蛋
  }

  function writeUserPref(festId, on) {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_USER_PREF) || '{}');
      raw[festId] = !!on;
      localStorage.setItem(LS_USER_PREF, JSON.stringify(raw));
    } catch (e) {}
  }

  function activeId() {
    if (!pushedFestival || pushedFestival === 'none') return 'none';
    return userEnabled ? pushedFestival : 'none';
  }

  function inScope() {
    return SCOPED_ROUTES.has(currentRouteKey);
  }

  function ensureDecorDom() {
    // 1. 氛围粒子画布（置于页面内容后、背景壁纸上）
    if (!fxCanvas) {
      fxCanvas = document.getElementById('festivalSnowCanvas');
      if (!fxCanvas) {
        fxCanvas = document.createElement('canvas');
        fxCanvas.id = 'festivalSnowCanvas';
        fxCanvas.className = 'festival-snow-canvas';
        fxCanvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(fxCanvas);
      }
    }
    // 2. 顶栏底缘挂饰：圣诞小串灯 + 新年注连绳与纸垂
    const headerInner = document.querySelector('.jp-header-inner');
    if (headerInner && !headerInner.querySelector('.fest-garland')) {
      const garland = document.createElement('div');
      garland.className = 'fest-garland';
      garland.setAttribute('aria-hidden', 'true');
      const palette = ['is-gold', 'is-red', 'is-pine', 'is-gold', 'is-ice', 'is-red', 'is-pine', 'is-gold', 'is-red', 'is-ice', 'is-pine', 'is-gold'];
      garland.innerHTML = palette.map((cls, idx) =>
        `<span class="fest-bulb ${cls}" style="--bd:${(idx * 0.24).toFixed(2)}s"></span>`
      ).join('');
      headerInner.appendChild(garland);
    }
    if (headerInner && !headerInner.querySelector('.fest-shimenawa')) {
      const rope = document.createElement('div');
      rope.className = 'fest-shimenawa';
      rope.setAttribute('aria-hidden', 'true');
      const items = [
        { type: 'lantern', delay: 0.0 },
        { type: 'shide', delay: 0.35 },
        { type: 'bell', delay: 0.7 },
        { type: 'shide', delay: 1.05 },
        { type: 'shide', delay: 1.4 },
        { type: 'bell', delay: 1.75 },
        { type: 'shide', delay: 2.1 },
        { type: 'lantern', delay: 2.45 },
      ];
      rope.innerHTML = items.map(it =>
        `<span class="ny-charm is-${it.type}" style="--sd:${it.delay.toFixed(2)}s"></span>`
      ).join('');
      headerInner.appendChild(rope);
    }
  }

  function stopParticles() {
    if (!fxRunningMode) return;
    fxRunningMode = '';
    cancelAnimationFrame(fxRaf);
    if (fxCanvas && fxCanvas._onResize) {
      window.removeEventListener('resize', fxCanvas._onResize);
      fxCanvas._onResize = null;
    }
    if (fxCanvas) {
      const ctx = fxCanvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    }
  }

  function startParticles(mode) {
    if (!fxCanvas) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stopParticles();
      return;
    }
    if (fxRunningMode === mode) return;
    stopParticles();

    const ctx = fxCanvas.getContext('2d');
    if (!ctx) return;
    fxRunningMode = mode;
    let w = 0, h = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      fxCanvas.width = w * dpr;
      fxCanvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    fxCanvas._onResize = resize;
    window.addEventListener('resize', resize);

    fxParticles = [];
    if (mode === 'christmas') {
      const COUNT = Math.min(46, Math.max(24, Math.floor(w / 28)));
      for (let i = 0; i < COUNT; i++) {
        const depth = Math.random();
        fxParticles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.2 + depth * 2.5,
          vy: 0.35 + depth * 0.65,
          vx: -0.15 + Math.random() * 0.4,
          sway: 0.4 + Math.random() * 0.8,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.28 + depth * 0.48,
        });
      }
    } else if (mode === 'newyear') {
      // 方案 A：冬日红梅花瓣（65%）+ 细碎金箔（35%）
      const COUNT = Math.min(36, Math.max(20, Math.floor(w / 38)));
      const petalTones = [
        [232, 92, 108],
        [214, 66, 80],
        [244, 156, 168],
        [226, 82, 92],
      ];
      for (let i = 0; i < COUNT; i++) {
        const isGold = i % 3 === 0;
        const depth = Math.random();
        fxParticles.push({
          kind: isGold ? 'gold' : 'petal',
          x: Math.random() * w,
          y: Math.random() * h,
          size: isGold ? (2.2 + depth * 2.4) : (3.6 + depth * 3.4),
          vy: (isGold ? 0.28 : 0.42) + depth * 0.56,
          vx: -0.22 + Math.random() * 0.52,
          sway: 0.45 + Math.random() * 0.9,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * (isGold ? 0.045 : 0.03),
          flipSpeed: 0.0014 + Math.random() * 0.0018,
          alpha: isGold ? (0.42 + depth * 0.46) : (0.38 + depth * 0.44),
          rgb: petalTones[i % petalTones.length],
        });
      }
    }

    let last = 0;
    function tick(t) {
      if (fxRunningMode !== mode) return;
      fxRaf = requestAnimationFrame(tick);
      if (document.hidden || t - last < 30) return;
      last = t;
      ctx.clearRect(0, 0, w, h);
      const isNight = document.documentElement.getAttribute('data-mood') === 'night';

      if (mode === 'christmas') {
        const color = isNight ? '238, 246, 255' : '255, 253, 248';
        for (const f of fxParticles) {
          f.y += f.vy;
          f.x += f.vx + Math.sin(t * 0.0008 + f.phase) * f.sway * 0.35;
          if (f.y > h + 10) { f.y = -10; f.x = Math.random() * w; }
          if (f.x > w + 10) f.x = -10;
          if (f.x < -10) f.x = w + 10;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${color}, ${f.alpha.toFixed(3)})`;
          ctx.fill();
        }
        return;
      }

      // 新年模式：红梅花瓣 + 细碎金箔
      for (const p of fxParticles) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(t * 0.0009 + p.phase) * p.sway * 0.46;
        p.rot += p.vrot;
        if (p.y > h + 14) { p.y = -14; p.x = Math.random() * w; }
        if (p.x > w + 14) p.x = -14;
        if (p.x < -14) p.x = w + 14;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const tilt = 0.45 + 0.55 * Math.abs(Math.cos(t * p.flipSpeed + p.phase));

        if (p.kind === 'gold') {
          const glint = 0.55 + 0.45 * Math.sin(t * 0.0032 + p.phase);
          const a = Math.min(0.92, p.alpha * glint * (isNight ? 1.15 : 0.95));
          ctx.scale(1, tilt);
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.72, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.72, 0);
          ctx.closePath();
          ctx.fillStyle = isNight
            ? `rgba(255, 232, 166, ${a.toFixed(3)})`
            : `rgba(218, 170, 74, ${a.toFixed(3)})`;
          ctx.fill();
        } else {
          // 柔和红梅圆瓣（带一点花瓣弧度与夜晚暖亮微调）
          const r = isNight ? Math.min(255, p.rgb[0] + 18) : p.rgb[0];
          const g = isNight ? Math.min(255, p.rgb[1] + 24) : p.rgb[1];
          const b = isNight ? Math.min(255, p.rgb[2] + 22) : p.rgb[2];
          const a = Math.min(0.86, p.alpha * (isNight ? 1.05 : 0.92));
          ctx.scale(1, tilt);
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 0.85);
          ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.8, p.size * 0.95, p.size * 0.65, 0, p.size * 0.95);
          ctx.bezierCurveTo(-p.size * 0.95, p.size * 0.65, -p.size * 0.9, -p.size * 0.8, 0, -p.size * 0.85);
          ctx.closePath();
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
          ctx.fill();
        }
        ctx.restore();
      }
    }
    fxRaf = requestAnimationFrame(tick);
  }

  /* -------------------- 千岛神社 · 初诣御神签彩蛋 -------------------- */
  function closeOmikujiModal() {
    if (!omikujiModalEl) return;
    omikujiModalEl.classList.remove('is-open');
    const el = omikujiModalEl;
    omikujiModalEl = null;
    setTimeout(() => { if (el.parentNode) el.remove(); }, 220);
  }

  function renderOmikujiContent(cardEl, idx) {
    const slip = OMIKUJI_POOL[idx] || OMIKUJI_POOL[0];
    const rankClass = slip.rank === '大吉' ? 'is-great' : (slip.rank === '末吉' ? 'is-gentle' : '');
    const itemsHtml = Object.entries(slip.items).map(([k, v]) =>
      `<div class="omi-item"><span>${k}</span><strong>${v}</strong></div>`
    ).join('');
    cardEl.innerHTML = `
      <div class="omi-paper-inner">
        <button type="button" class="omi-close" aria-label="收起御神签">✕</button>
        <div class="omi-kicker">千島神社 · 初詣御神籤</div>
        <div class="omi-seal-row">
          <span class="omi-no">${slip.no}</span>
          <strong class="omi-rank ${rankClass}">${slip.rank}</strong>
          <span class="omi-stamp" aria-hidden="true">千島</span>
        </div>
        <div class="omi-verse">
          ${slip.verse.map(line => `<span>${line}</span>`).join('')}
        </div>
        <p class="omi-note">${slip.note}</p>
        <div class="omi-grid">${itemsHtml}</div>
        <div class="omi-actions">
          <button type="button" class="omi-btn is-redraw" id="omiRedrawBtn">⛩ 再摇一签</button>
          <button type="button" class="omi-btn is-keep" id="omiKeepBtn">收好签纸</button>
        </div>
      </div>
    `;
    const closeBtn = cardEl.querySelector('.omi-close');
    const keepBtn = cardEl.querySelector('#omiKeepBtn');
    const redrawBtn = cardEl.querySelector('#omiRedrawBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeOmikujiModal);
    if (keepBtn) keepBtn.addEventListener('click', closeOmikujiModal);
    if (redrawBtn) {
      redrawBtn.addEventListener('click', () => {
        if (redrawBtn.disabled) return;
        redrawBtn.disabled = true;
        if (window.CafeSFX) window.CafeSFX.play('omikujiDraw');
        cardEl.classList.remove('is-shaking');
        void cardEl.offsetWidth;
        cardEl.classList.add('is-shaking');
        const nextIdx = pickOmikujiIndex(idx);
        saveOmikuji(nextIdx);
        setTimeout(() => {
          cardEl.classList.remove('is-shaking');
          renderOmikujiContent(cardEl, nextIdx);
          syncOmikujiEntry();
        }, 320);
      });
    }
  }

  function openOmikujiModal() {
    closeOmikujiModal();
    let idx = readSavedOmikuji();
    const firstDraw = idx < 0;
    if (firstDraw) {
      idx = pickOmikujiIndex(-1);
      saveOmikuji(idx);
      if (window.CafeSFX) window.CafeSFX.play('omikujiDraw');
    } else {
      if (window.CafeSFX) window.CafeSFX.play('kaguraBell');
    }
    syncOmikujiEntry();

    const backdrop = document.createElement('div');
    backdrop.className = 'omikuji-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', '千岛神社御神签');
    backdrop.innerHTML = '<div class="omikuji-paper"></div>';
    const paper = backdrop.querySelector('.omikuji-paper');
    renderOmikujiContent(paper, idx);
    if (firstDraw) paper.classList.add('is-shaking');

    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeOmikujiModal();
    });
    const onKey = e => {
      if (e.key === 'Escape') {
        document.removeEventListener('keydown', onKey);
        closeOmikujiModal();
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);
    omikujiModalEl = backdrop;
    requestAnimationFrame(() => backdrop.classList.add('is-open'));
  }

  function syncOmikujiEntry() {
    const existing = document.getElementById('nyOmikujiTrigger');
    const shouldShow = activeId() === 'newyear' && currentRouteKey === 'menu';
    if (!shouldShow) {
      if (existing) existing.remove();
      return;
    }
    const slot = document.getElementById('heroOmikujiSlot') || document.querySelector('.cafe-hero .hero-quote-meta');
    if (!slot) return;
    let btn = existing;
    if (!btn || !slot.contains(btn)) {
      if (btn) btn.remove();
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'nyOmikujiTrigger';
      btn.className = 'ny-omikuji-trigger';
      btn.addEventListener('click', openOmikujiModal);
      slot.appendChild(btn);
    }
    const savedIdx = readSavedOmikuji();
    if (savedIdx >= 0 && OMIKUJI_POOL[savedIdx]) {
      btn.innerHTML = `<span class="not-ico" aria-hidden="true">⛩</span><span>今日御神签 · <b>${OMIKUJI_POOL[savedIdx].rank}</b></span>`;
      btn.title = '查看或重摇千岛神社今日御神签';
    } else {
      btn.innerHTML = '<span class="not-ico" aria-hidden="true">⛩</span><span>千岛神社 · 抽一签</span>';
      btn.title = '摇响千岛神乐铃，抽取今日新年御神签';
    }
  }

  function syncButton() {
    const btn = document.getElementById('eggBtn');
    if (!btn) return;
    if (!pushedFestival || pushedFestival === 'none') {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    const meta = metaOf(pushedFestival);
    const on = userEnabled;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on
      ? `彩蛋模式：${meta.name}（点击切回普通模式）`
      : `普通模式（点击开启彩蛋：${meta.name}）`;
    btn.setAttribute('aria-label', btn.title);
    const ico = btn.querySelector('.egg-ico');
    const txt = btn.querySelector('.egg-txt');
    if (ico && meta.svg) ico.innerHTML = meta.svg;
    if (txt) txt.textContent = on ? meta.shortLabel : '彩蛋';
  }

  function syncDom() {
    ensureDecorDom();
    const cur = activeId();
    const scoped = inScope();
    if (cur === 'none') {
      document.documentElement.removeAttribute('data-festival');
    } else {
      document.documentElement.setAttribute('data-festival', cur);
    }
    document.body.setAttribute('data-festival-scope', scoped ? 'on' : 'off');
    syncButton();
    syncOmikujiEntry();

    if ((cur === 'christmas' || cur === 'newyear') && scoped) startParticles(cur);
    else stopParticles();
  }

  function setPushed(id, opts) {
    const clean = VALID_IDS.has(id) ? id : 'none';
    pushedFestival = clean;
    if (clean !== 'none') {
      userEnabled = (opts && opts.forceEnable) ? true : readUserPref(clean);
      if (opts && opts.forceEnable) writeUserPref(clean, true);
    } else {
      userEnabled = false;
    }
    syncDom();
  }

  function setRoute(routeKey) {
    currentRouteKey = String(routeKey || '');
    syncDom();
  }

  function toggleUser(onToast) {
    if (!pushedFestival || pushedFestival === 'none') return;
    userEnabled = !userEnabled;
    writeUserPref(pushedFestival, userEnabled);
    syncDom();
    const btn = document.getElementById('eggBtn');
    if (btn) {
      btn.classList.remove('is-ringing');
      void btn.offsetWidth;
      btn.classList.add('is-ringing');
    }
    if (window.CafeSFX) {
      const sfx = userEnabled ? (pushedFestival === 'newyear' ? 'kaguraBell' : 'starlight') : 'paperPeek';
      window.CafeSFX.play(sfx);
    }
    const meta = metaOf(pushedFestival);
    if (onToast) {
      onToast(userEnabled
        ? `${meta.icon} 已开启彩蛋模式：${meta.name}`
        : '已切回普通模式（随时可再次开启彩蛋）');
    }
  }

  function init(opts) {
    const isPreview = !!(opts && opts.preview);
    // 1. 先读本地预览覆盖（预览模式）或服务端公开配置（正式站）
    if (isPreview) {
      try {
        const saved = localStorage.getItem(LS_PREVIEW_PUSH);
        if (saved && VALID_IDS.has(saved)) pushedFestival = saved;
      } catch (e) {}
      userEnabled = pushedFestival !== 'none' ? readUserPref(pushedFestival) : false;
      syncDom();
    } else {
      try {
        const cached = localStorage.getItem(LS_SERVER_CACHE);
        if (cached && VALID_IDS.has(cached)) pushedFestival = cached;
      } catch (e) {}
      userEnabled = pushedFestival !== 'none' ? readUserPref(pushedFestival) : false;
      syncDom();
      fetch('/api/config', { credentials: 'same-origin', cache: 'no-cache' })
        .then(r => r.ok ? r.json() : null)
        .then(cfg => {
          if (cfg && typeof cfg.festival === 'string' && VALID_IDS.has(cfg.festival)) {
            try { localStorage.setItem(LS_SERVER_CACHE, cfg.festival); } catch (e) {}
            setPushed(cfg.festival);
          }
        })
        .catch(() => {});
    }

    const btn = document.getElementById('eggBtn');
    if (btn && !btn.dataset.eggBound) {
      btn.dataset.eggBound = '1';
      btn.addEventListener('click', () => toggleUser(opts && opts.toast));
    }
  }

  /* 后台「节日彩蛋推送」面板 HTML 生成器 */
  function renderAdminCardHtml(esc, isPreview) {
    const cur = pushedFestival;
    return `
      <section class="jp-card stagger" style="--i:3;margin-bottom:20px;padding:18px 20px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
          <div>
            <strong style="font-family:var(--font-serif);font-size:16px">节日彩蛋模式推送（叠加于 朝 / 夕 / 夜 三态之上）</strong>
            <div style="font-size:12px;color:var(--ink-3);margin-top:3px">仅覆盖书架主页、主线、设定、留言板、友链 5 页，前台读者可随时通过顶栏按钮自由开关</div>
          </div>
          <span class="fx-lab-group-badge" id="adminFestCurLabel">当前推送：${esc(metaOf(cur).name)}</span>
        </div>
        <div class="admin-fest-grid" id="adminFestGrid">
          ${REGISTRY.map(f => `
            <button type="button" class="admin-fest-card${cur === f.id ? ' is-selected' : ''}" data-fest-pick="${esc(f.id)}">
              <div class="afc-head">
                <strong>${esc(f.icon)} ${esc(f.name)}</strong>
                <span class="afc-badge">${cur === f.id ? '推送中' : '选用'}</span>
              </div>
              <p class="afc-desc">${esc(f.desc)}</p>
            </button>
          `).join('')}
          <button type="button" class="admin-fest-card" disabled>
            <div class="afc-head">
              <strong>✦ 更多节日扩展槽位</strong>
              <span class="afc-badge">待扩展</span>
            </div>
            <p class="afc-desc">后续新增夏日祭、中秋、万圣节等节日主题时，将自动出现在这里供一键切换推送。</p>
          </button>
        </div>
        ${isPreview ? '<div style="font-size:11.5px;color:var(--ink-3);margin-top:10px">预览说明：点选卡片会立即切换本机预览的推送节日，不修改线上数据库。</div>' : ''}
      </section>
    `;
  }

  function bindAdminCard({ toast, isPreview, apiSend }) {
    const grid = document.getElementById('adminFestGrid');
    const badge = document.getElementById('adminFestCurLabel');
    if (!grid) return;
    grid.addEventListener('click', async e => {
      const card = e.target.closest('[data-fest-pick]');
      if (!card || card.disabled) return;
      const pick = card.getAttribute('data-fest-pick');
      if (!VALID_IDS.has(pick)) return;

      const playSwitchSfx = (id) => {
        if (!window.CafeSFX) return;
        const sfx = id === 'none' ? 'paperPeek' : (id === 'newyear' ? 'kaguraBell' : 'starlight');
        window.CafeSFX.play(sfx);
      };

      const updateUi = (id) => {
        setPushed(id, { forceEnable: id !== 'none' });
        grid.querySelectorAll('[data-fest-pick]').forEach(c => {
          const on = c.getAttribute('data-fest-pick') === id;
          c.classList.toggle('is-selected', on);
          const b = c.querySelector('.afc-badge');
          if (b) b.textContent = on ? '推送中' : '选用';
        });
        if (badge) badge.textContent = '当前推送：' + metaOf(id).name;
      };

      if (isPreview) {
        try { localStorage.setItem(LS_PREVIEW_PUSH, pick); } catch (ex) {}
        updateUi(pick);
        playSwitchSfx(pick);
        if (toast) toast(`预览已切换前台推送彩蛋：${metaOf(pick).name}`);
        return;
      }

      card.disabled = true;
      try {
        await apiSend('PUT', '/api/admin/festival', { theme: pick });
        try { localStorage.setItem(LS_SERVER_CACHE, pick); } catch (ex) {}
        updateUi(pick);
        playSwitchSfx(pick);
        if (toast) toast(`已推送到全站前台：${metaOf(pick).name} ✓`);
      } catch (err) {
        if (IS_LOCALHOST) {
          try { localStorage.setItem(LS_SERVER_CACHE, pick); } catch (ex) {}
          updateUi(pick);
          playSwitchSfx(pick);
          if (toast) toast(`本地预览已切换前台彩蛋：${metaOf(pick).name} ✓`);
        } else {
          if (toast) toast('切换失败：' + (err && err.message ? err.message : '稍后再试'));
        }
      } finally {
        card.disabled = false;
      }
    });
  }

  window.CafeFestival = {
    REGISTRY,
    SCOPED_ROUTES,
    init,
    setRoute,
    setPushed,
    toggleUser,
    refreshDecor: syncOmikujiEntry,
    openOmikuji: openOmikujiModal,
    getPushed: () => pushedFestival,
    getActive: activeId,
    renderAdminCardHtml,
    bindAdminCard,
  };
})();
