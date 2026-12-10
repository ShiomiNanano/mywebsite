/* ============================================================================
   白日梦咖啡馆 · 绘空事 — 节日彩蛋模式控制器 (festival.js)
   架构说明：
   - REGISTRY 为可扩展节日注册表（后续新增春节 / 夏日祭 / 万圣节等只需在此登记 + 补充 CSS）；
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
  const SCOPED_ROUTES = new Set(['menu', 'main', 'settings', 'board', 'links']);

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
  ];

  const VALID_IDS = new Set(REGISTRY.map(x => x.id));

  let pushedFestival = 'christmas'; // 默认圣诞节，启动后同步后端 /api/config
  let userEnabled = true;
  let currentRouteKey = '';
  let snowRunning = false;
  let snowRaf = 0;
  let snowCanvas = null;
  let snowFlakes = [];

  function metaOf(id) {
    return REGISTRY.find(x => x.id === id) || REGISTRY[0];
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
    // 1. 飘雪画布（置于页面内容后、背景壁纸上）
    if (!snowCanvas) {
      snowCanvas = document.getElementById('festivalSnowCanvas');
      if (!snowCanvas) {
        snowCanvas = document.createElement('canvas');
        snowCanvas.id = 'festivalSnowCanvas';
        snowCanvas.className = 'festival-snow-canvas';
        snowCanvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(snowCanvas);
      }
    }
    // 2. 顶栏底缘圣诞小串灯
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
  }

  function startSnow() {
    if (snowRunning || !snowCanvas) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = snowCanvas.getContext('2d');
    if (!ctx) return;
    snowRunning = true;
    let w = 0, h = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      snowCanvas.width = w * dpr;
      snowCanvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    snowCanvas._onResize = resize;
    window.addEventListener('resize', resize);

    const COUNT = Math.min(46, Math.max(24, Math.floor(w / 28)));
    snowFlakes = [];
    for (let i = 0; i < COUNT; i++) {
      const depth = Math.random(); // 0=远景小雪, 1=近景柔雪
      snowFlakes.push({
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

    let last = 0;
    function tick(t) {
      if (!snowRunning) return;
      snowRaf = requestAnimationFrame(tick);
      if (document.hidden || t - last < 30) return;
      last = t;
      ctx.clearRect(0, 0, w, h);
      const isNight = document.documentElement.getAttribute('data-mood') === 'night';
      const color = isNight ? '238, 246, 255' : '255, 253, 248';
      for (const f of snowFlakes) {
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
    }
    snowRaf = requestAnimationFrame(tick);
  }

  function stopSnow() {
    if (!snowRunning) return;
    snowRunning = false;
    cancelAnimationFrame(snowRaf);
    if (snowCanvas && snowCanvas._onResize) {
      window.removeEventListener('resize', snowCanvas._onResize);
      snowCanvas._onResize = null;
    }
    if (snowCanvas) {
      const ctx = snowCanvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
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

    if (cur === 'christmas' && scoped) startSnow();
    else stopSnow();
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
    if (window.CafeSFX) window.CafeSFX.play(userEnabled ? 'starlight' : 'paperPeek');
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
            <p class="afc-desc">后续新增春节、夏日祭、万圣节等节日主题时，将自动出现在这里供一键切换推送。</p>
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
        if (window.CafeSFX) window.CafeSFX.play(pick === 'none' ? 'paperPeek' : 'starlight');
        if (toast) toast(`预览已切换前台推送彩蛋：${metaOf(pick).name}`);
        return;
      }

      card.disabled = true;
      try {
        await apiSend('PUT', '/api/admin/festival', { theme: pick });
        try { localStorage.setItem(LS_SERVER_CACHE, pick); } catch (ex) {}
        updateUi(pick);
        if (window.CafeSFX) window.CafeSFX.play(pick === 'none' ? 'paperPeek' : 'starlight');
        if (toast) toast(`已推送到全站前台：${metaOf(pick).name} ✓`);
      } catch (err) {
        if (toast) toast('切换失败：' + (err && err.message ? err.message : '稍后再试'));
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
    getPushed: () => pushedFestival,
    getActive: activeId,
    renderAdminCardHtml,
    bindAdminCard,
  };
})();
