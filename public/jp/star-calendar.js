/* ============================================================================
   白日梦咖啡馆 · 绘空事 — 《星历》和纸手账月历 & 店长后台星历编排器 (star-calendar.js)
   - 精确 365 天无闰年历法，基准：星历 227 年 7 月 7 日 ＝ 周五(5)
   - 现世时间与现实同步：现实年份 - 1796 ＝ 星历年份（2026 年 ＝ 星历 230 年）
   - 8 款日系和风背景印章（灯笼 / 蛋糕 / 羽笔 / 星芒 / 樱花 / 浪潮 / 咖啡 / 纹印）
   - 前台书架纯粹只读展示，点击特殊日期弹出和纸详情浮窗
   - 店长后台 mountAdminEditor() 所见即所得编排：节日 / 事件 / 生日 / 设定 / 其它 + 印章 + 每年重复 + 关联文章
   ============================================================================ */
(function () {
  'use strict';

  const ANCHOR = { y: 227, m: 7, d: 7, w: 5 };
  const YEAR_OFFSET = 1796; // 2026 -> 星历 230 年
  const ML = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const WD = ['日', '一', '二', '三', '四', '五', '六'];
  const WD_FULL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  /* 类别定义（节日 / 事件 / 生日 / 设定 / 其它，同时兼容旧版 doubt / memo） */
  const TYPES = {
    fest:     { n: '节日', c: '#c95476', defaultStamp: 'lantern' },
    story:    { n: '事件', c: '#3678a8', defaultStamp: 'quill' },
    birthday: { n: '生日', c: '#d4862e', defaultStamp: 'cake' },
    setting:  { n: '设定', c: '#b8892a', defaultStamp: 'star' },
    other:    { n: '其它', c: '#8664c2', defaultStamp: 'seal' },
    doubt:    { n: '存疑', c: '#8664c2', defaultStamp: 'seal' },
    memo:     { n: '备忘', c: '#6e8494', defaultStamp: 'none' },
  };
  const EDITOR_TYPE_KEYS = ['fest', 'story', 'birthday', 'setting', 'other'];

  /* 8 款精致和风背景印章 SVG + 无印章 */
  const STAMPS = {
    lantern: {
      name: '灯笼印',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16 7h8M20 4v3M14 11c-4 3-4 14 0 18h12c4-4 4-15 0-18H14z"/><path d="M13 16h14M13 24h14M20 11v18M16 32h8M20 29v7"/></svg>',
    },
    cake: {
      name: '生日印',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6c1.5 2 1.5 3.6 0 4.8-1.5-1.2-1.5-2.8 0-4.8z" fill="currentColor"/><path d="M20 11v5M10 19h20a2 2 0 0 1 2 2v11H8V21a2 2 0 0 1 2-2z"/><path d="M8 24c2.4 2 4.6 2 6 0 1.8 2 4.2 2 6 0 1.8 2 4.2 2 6 0 1.4 2 3.6 2 6 0M6 32h28"/></svg>',
    },
    quill: {
      name: '羽笔印',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M31 7C21 9 13 17 10 30l4-2c10-2 17-10 17-21z"/><path d="M10 30L7 34M16 24l11-11M18 33h14"/></svg>',
    },
    star: {
      name: '星芒印',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="14" stroke-dasharray="2.5 3"/><path d="M20 6l2.6 10.4L33 20l-10.4 3.6L20 34l-2.6-10.4L7 20l10.4-3.6L20 6z"/></svg>',
    },
    sakura: {
      name: '樱花印',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 18c-3-6-2-11 0-12 2 1 3 6 0 12zm0 0c6-3 11-2 12 0-1 2-6 3-12 0zm0 0c5 4 7 9 5 11-2 1-7-2-5-11zm0 0c-5 4-7 9-5 11 2 1 7-2 5-11zm0 0c-6-3-11-2-12 0 1 2 6 3 12 0z"/><circle cx="20" cy="20" r="2.2" fill="currentColor"/></svg>',
    },
    wave: {
      name: '浪潮印',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="14"/><path d="M8 22c3-3 6-3 9 0s6 3 9 0 4-2 6-1M9 27c3-2.5 5.5-2.5 8 0s5.5 2.5 8 0 4-2 6-1"/><path d="M15 16c2-4 7-5 10-2-2 0-3.5 1-4.5 2.5"/></svg>',
    },
    coffee: {
      name: '咖啡印',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17h16v9a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-9z"/><path d="M26 19h3a3 3 0 0 1 0 6h-3M8 34h20"/><path d="M15 13c0-2 1.5-2.5 1.5-4.5M21 13c0-2 1.5-2.5 1.5-4.5"/></svg>',
    },
    seal: {
      name: '纹印',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="14"/><circle cx="20" cy="20" r="9.5" stroke-dasharray="3 2.5"/><path d="M12 20c2.5-4 5.5-5.5 8-5.5s5.5 1.5 8 5.5c-2.5 4-5.5 5.5-8 5.5s-5.5-1.5-8-5.5z"/><circle cx="20" cy="20" r="2.3" fill="currentColor"/></svg>',
    },
    none: {
      name: '无印章',
      svg: '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="20" cy="20" r="4" stroke-dasharray="2 2.5"/></svg>',
    },
  };

  /* 固定节庆与对应和风背景印章 */
  const FIXED_FESTS = [
    { m: 1, d: 1, name: '新年参拜', stamp: 'sakura', desc: '新年伊始，岛民沿石阶前往千岛神社初诣祈愿。' },
    { m: 1, d: 2, name: '新年参拜', stamp: 'sakura', desc: '新年参拜日。' },
    { m: 1, d: 3, name: '新年参拜', stamp: 'sakura', desc: '新年参拜日。' },
    { m: 3, d: 14, name: '泡沫祭', stamp: 'wave', desc: '春潮初暖时的汐凪海边小祭典。' },
    { m: 5, d: 5, name: '鲸落日', stamp: 'wave', desc: '初夏纪念鲸落屿与远海长鲸的日子。' },
    { m: 7, d: 7, name: '七夕', stamp: 'star', desc: '星河澄明之夜，也是白日梦咖啡馆的创立纪念日。' },
    { m: 8, d: 15, name: '汐凪祭', stamp: 'lantern', desc: '盛夏汐凪双屿最热闹的夏日祭典。' },
    { m: 10, d: 12, name: '秋实节', stamp: 'sakura', desc: '海风微凉的丰收秋日。' },
    { m: 12, d: 24, name: '星灯祭', stamp: 'lantern', desc: '冬夜悬起满街暖黄星灯，映照静谧潮海。' },
  ];

  const SEASON_META = [
    '冬 · 寒潮静海', '冬 · 早春微风', '春 · 潮雾初晴',
    '春 · 樱风和煦', '初夏 · 鲸影南来', '仲夏 · 梅雨将霁',
    '盛夏 · 汐凪海风', '晚夏 · 潮祭余温', '初秋 · 澄空微凉',
    '仲秋 · 红枫秋实', '深秋 · 暮色长夜', '冬 · 星灯映雪',
  ];

  const DEFAULT_NOTES = [
    { y: 72,  m: 6, d: 24, type: 'setting', title: '汐凪建镇', stamp: 'star', text: '汐凪镇建立（官方记作建立时间，此前情况不明）', articleId: 45, linkLabel: '词条 · 汐凪镇镇公所' },
    { y: 155, m: 3, d: 10, type: 'setting', title: '汐凪学院', stamp: 'quill', text: '汐凪学院建立（官方）', articleId: 44, linkLabel: '词条 · 汐凪学院' },
    { y: 186, m: 1, d: 1,  type: 'doubt',   title: '隐世众', stamp: 'seal', text: '仅有年份可考：隐世众首次出现相关记录（非创建时间）。此处仅作年份条目标记。' },
    { y: 227, m: 7, d: 7,  type: 'setting', title: '咖啡馆开店', stamp: 'coffee', text: '白日梦咖啡馆创建并开始营业（创始人：潮見柒乃）。同日为七夕。' },
    { y: 230, m: 1, d: 1,  type: 'memo',    stamp: 'none', text: '本篇现时间：星历 230 年。' },
    { y: 230, m: 7, d: 2,  type: 'story',   title: '诺艾抵岛', stamp: 'quill', text: '诺艾抵岛，于码头的帆布袋侧袋里发现邀请信。', articleId: 3, linkLabel: '翻阅 · 新港来的青年' },
    { y: 230, m: 7, d: 6,  type: 'story',   title: '潮祭', stamp: 'lantern', text: '潮祭。渔船巡游、提灯、放流灯笼；坂本向海中撒了三把。', articleId: 11, linkLabel: '翻阅 · 潮祭，今日早些休息' },
    { y: 230, m: 7, d: 7,  type: 'story',   title: '三周年', stamp: 'coffee', text: '七夕／开店三周年。桐悠：“过些日子，会有人来。”', articleId: 12, linkLabel: '翻阅 · 七月，七日，第七天' },
  ];

  const LS_PREVIEW_KEY = 'daydream-jp-preview-star-cal-v3';

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getRealStarToday() {
    const now = new Date();
    const y = Math.max(1, now.getFullYear() - YEAR_OFFSET);
    const m = now.getMonth() + 1;
    const d = Math.min(now.getDate(), ML[m - 1]);
    return { y, m, d };
  }

  function dBefore(m) {
    let s = 0;
    for (let i = 0; i < m - 1; i++) s += ML[i];
    return s;
  }

  function dayIdx(y, m, d) {
    return (y - 1) * 365 + dBefore(m) + (d - 1);
  }

  const AIDX = dayIdx(ANCHOR.y, ANCHOR.m, ANCHOR.d);

  function weekdayOf(y, m, d) {
    return (((dayIdx(y, m, d) - AIDX + ANCHOR.w) % 7) + 7) % 7;
  }

  function firstSunday(y, m) {
    for (let d = 1; d <= 7; d++) {
      if (weekdayOf(y, m, d) === 0) return d;
    }
    return 1;
  }

  function festsOf(y, m, d) {
    const out = [];
    for (const f of FIXED_FESTS) {
      if (f.m === m && f.d === d) out.push(f);
    }
    if (m === 7 && d === firstSunday(y, 7)) {
      out.push({ m: 7, d, name: '潮祭', stamp: 'lantern', desc: '七月首个周日举行的海岛传统祭典，渔船巡游、提灯与海面放流灯笼。' });
    }
    return out;
  }

  function keyOf(y, m, d) { return `${y}-${m}-${d}`; }
  function mdKeyOf(m, d) { return `${m}-${d}`; }

  function resolveStamp(entry) {
    if (entry && entry.stamp && STAMPS[entry.stamp]) return entry.stamp;
    const tm = TYPES[entry && entry.type] || TYPES.story;
    return tm.defaultStamp || 'none';
  }

  function buildSeedData() {
    const notes = {};
    for (const n of DEFAULT_NOTES) {
      const k = keyOf(n.y, n.m, n.d);
      const item = { type: n.type, text: n.text };
      if (n.title) item.title = n.title;
      if (n.stamp) item.stamp = n.stamp;
      if (n.articleId) item.articleId = n.articleId;
      if (n.linkLabel) item.linkLabel = n.linkLabel;
      (notes[k] = notes[k] || []).push(item);
    }
    return { notes, yearly: {} };
  }

  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object') return buildSeedData();
    if (!raw.notes && !raw.yearly) {
      const looksLikeNotes = Object.keys(raw).some(k => /^\d+-\d+-\d+$/.test(k));
      if (looksLikeNotes) return { notes: JSON.parse(JSON.stringify(raw)), yearly: {} };
      return buildSeedData();
    }
    const notes = (raw.notes && typeof raw.notes === 'object') ? JSON.parse(JSON.stringify(raw.notes)) : {};
    const yearly = (raw.yearly && typeof raw.yearly === 'object') ? JSON.parse(JSON.stringify(raw.yearly)) : {};
    return { notes, yearly };
  }

  function loadPreviewState() {
    try {
      const s = localStorage.getItem(LS_PREVIEW_KEY);
      if (s) return normalizeState(JSON.parse(s));
    } catch (e) {}
    return buildSeedData();
  }

  function savePreviewState(data) {
    try { localStorage.setItem(LS_PREVIEW_KEY, JSON.stringify(data)); } catch (e) {}
  }

  /* 收集某一日的全部展示信息（内置节庆 + 每年重复项 + 当年指定纪事 + 决定背景主印章与短签） */
  function collectDayInfo(data, y, m, d) {
    const fests = festsOf(y, m, d);
    const yearlyList = (data.yearly && data.yearly[mdKeyOf(m, d)]) || [];
    const datedList = (data.notes && data.notes[keyOf(y, m, d)]) || [];

    const customItems = [
      ...yearlyList.map((item, idx) => ({ ...item, _scope: 'yearly', _idx: idx })),
      ...datedList.map((item, idx) => ({ ...item, _scope: 'dated', _idx: idx })),
    ];

    const hasEvent = fests.length > 0 || customItems.length > 0;

    // 选取背景主印章（优先自定义非 none 印章 → 其次内置节庆印章）
    let primaryStamp = null;
    let primaryColor = TYPES.fest.c;
    for (const it of customItems) {
      const st = resolveStamp(it);
      if (st && st !== 'none' && STAMPS[st]) {
        primaryStamp = st;
        primaryColor = (TYPES[it.type] || TYPES.story).c;
        break;
      }
    }
    if (!primaryStamp && fests.length) {
      const f = fests[0];
      if (f.stamp && STAMPS[f.stamp]) {
        primaryStamp = f.stamp;
        primaryColor = TYPES.fest.c;
      }
    }

    // 选取日期数字下方极简短签（优先自定义短标题 → 其次内置节庆名）
    let caption = '';
    let captionColor = TYPES.fest.c;
    const titledCustom = customItems.find(it => it.title && String(it.title).trim());
    if (titledCustom) {
      caption = String(titledCustom.title).trim();
      captionColor = (TYPES[titledCustom.type] || TYPES.story).c;
    } else if (fests.length) {
      caption = fests[0].name;
      captionColor = TYPES.fest.c;
    }

    return { fests, customItems, hasEvent, primaryStamp, primaryColor, caption, captionColor };
  }

  /* ============================================================================
     共享核心渲染引擎：供前台书架月历与后台编排预览共用（保持 100% 视觉与动画一致）
     ============================================================================ */
  function createCalendarCore(container, opts) {
    const playSfx = opts.playSfx || function () {};
    const getData = opts.getData;
    const onDayClick = opts.onDayClick || function () {};
    const titleLabel = opts.titleLabel || '星历';

    const initialToday = getRealStarToday();
    let cur = { y: initialToday.y, m: initialToday.m };
    let sel = { y: initialToday.y, m: initialToday.m, d: initialToday.d };
    let jumpOpen = false;

    container.innerHTML = `
      <div class="card-head">
        <h2>${escHtml(titleLabel)} <span class="ch-jp">CALENDAR</span></h2>
        <div class="sc-head-right">
          <button type="button" class="sc-today-pill" id="scHomeBtn" title="回到今日">今日</button>
        </div>
      </div>

      <div class="sc-nav-bar">
        <button type="button" class="sc-nav-btn" id="scPrevBtn" aria-label="上一个月">‹</button>
        <button type="button" class="sc-month-title-btn" id="scTitleBtn" title="点击展开年月直达"></button>
        <button type="button" class="sc-nav-btn" id="scNextBtn" aria-label="下一个月">›</button>
        <button type="button" class="sc-jump-toggle" id="scJumpToggle">跳转</button>
      </div>

      <div class="sc-jump-row" id="scJumpRow" hidden>
        <span>星历</span>
        <input type="number" id="scJumpY" min="1" max="9999" aria-label="年份">
        <span>年</span>
        <input type="number" id="scJumpM" min="1" max="12" aria-label="月份">
        <span>月</span>
        <button type="button" class="sc-mini-btn is-primary" id="scJumpGo">前往</button>
      </div>

      <div class="sc-sheet">
        <div class="sc-weekdays">
          ${WD.map((w, i) => `<div class="sc-wd${i === 0 ? ' is-sun' : (i === 6 ? ' is-sat' : '')}">${w}</div>`).join('')}
        </div>
        <div class="sc-days-stage" id="scDaysStage">
          <div class="sc-glide-ring" id="scGlideRing" aria-hidden="true"></div>
          <div class="sc-days-grid" id="scDayGrid"></div>
        </div>
      </div>
    `;

    const titleBtn = container.querySelector('#scTitleBtn');
    const prevBtn = container.querySelector('#scPrevBtn');
    const nextBtn = container.querySelector('#scNextBtn');
    const homeBtn = container.querySelector('#scHomeBtn');
    const jumpToggle = container.querySelector('#scJumpToggle');
    const jumpRow = container.querySelector('#scJumpRow');
    const jumpY = container.querySelector('#scJumpY');
    const jumpM = container.querySelector('#scJumpM');
    const jumpGo = container.querySelector('#scJumpGo');
    const daysStage = container.querySelector('#scDaysStage');
    const glideRing = container.querySelector('#scGlideRing');
    const dayGrid = container.querySelector('#scDayGrid');

    function positionGlideRing(instant, withRipple) {
      if (!glideRing || !daysStage || !dayGrid) return;
      if (!sel || sel.y !== cur.y || sel.m !== cur.m) {
        glideRing.classList.remove('is-visible');
        return;
      }
      const cell = dayGrid.querySelector(`[data-sc-day="${sel.d}"]`);
      if (!cell) {
        glideRing.classList.remove('is-visible');
        return;
      }
      const numEl = cell.querySelector('.sc-day-num') || cell;
      let lx = 0, ly = 0, p = numEl;
      let reachedStage = false;
      while (p && p !== daysStage) {
        lx += p.offsetLeft;
        ly += p.offsetTop;
        p = p.offsetParent;
        if (p === daysStage) { reachedStage = true; break; }
      }
      const nw = numEl.offsetWidth;
      const nh = numEl.offsetHeight;
      if (!nw || !nh) return;
      if (!reachedStage) {
        const stageRect = daysStage.getBoundingClientRect();
        const numRect = numEl.getBoundingClientRect();
        lx = numRect.left - stageRect.left;
        ly = numRect.top - stageRect.top;
      }

      const ringSize = Math.round(Math.max(nw, nh) + 6);
      const tx = lx + nw / 2 - ringSize / 2;
      const ty = ly + nh / 2 - ringSize / 2;

      if (instant) glideRing.classList.add('is-instant');
      else glideRing.classList.remove('is-instant');

      glideRing.style.width = ringSize + 'px';
      glideRing.style.height = ringSize + 'px';
      glideRing.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      glideRing.classList.add('is-visible');

      if (instant) {
        void glideRing.offsetWidth;
        glideRing.classList.remove('is-instant');
      }
      if (withRipple) {
        glideRing.classList.remove('is-rippling');
        void glideRing.offsetWidth;
        glideRing.classList.add('is-rippling');
      }
    }

    function renderMonth(animDir) {
      const y = cur.y;
      const m = cur.m;
      const daysInMonth = ML[m - 1];
      const lead = weekdayOf(y, m, 1);
      const t = getRealStarToday();
      const data = getData();

      if (titleBtn) {
        titleBtn.innerHTML = `<span>星历 ${y} 年 ${m} 月</span><small>${daysInMonth} 日</small>`;
        titleBtn.classList.remove('is-flip-next', 'is-flip-prev');
        if (animDir === 'next' || animDir === 'prev') {
          void titleBtn.offsetWidth;
          titleBtn.classList.add(animDir === 'next' ? 'is-flip-next' : 'is-flip-prev');
        }
      }
      if (jumpY) jumpY.value = String(y);
      if (jumpM) jumpM.value = String(m);

      const cells = [];
      for (let i = 0; i < lead; i++) {
        cells.push('<div class="sc-cell is-blank" aria-hidden="true"></div>');
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const w = weekdayOf(y, m, d);
        const isToday = y === t.y && m === t.m && d === t.d;
        const isSel = sel && sel.y === y && sel.m === m && sel.d === d;
        const info = collectDayInfo(data, y, m, d);

        const cls = ['sc-cell'];
        if (w === 0) cls.push('is-sun');
        if (w === 6) cls.push('is-sat');
        if (isToday) cls.push('is-today');
        if (isSel) cls.push('is-sel');
        if (info.hasEvent) cls.push('has-event');
        if (info.primaryStamp) cls.push('has-stamp');

        const stampHtml = info.primaryStamp && STAMPS[info.primaryStamp]
          ? `<span class="sc-stamp-bg" style="--st-c:${info.primaryColor}" aria-hidden="true">${STAMPS[info.primaryStamp].svg}</span>`
          : '';
        const capHtml = info.caption
          ? `<span class="sc-fes" style="--lbl-c:${info.captionColor}" title="${escHtml(info.caption)}">${escHtml(info.caption)}</span>`
          : '';
        const dotsHtml = info.customItems.length && !info.caption
          ? `<span class="sc-dots">${info.customItems.slice(0, 4).map(n => {
              const tm = TYPES[n.type] || TYPES.story;
              return `<i class="sc-dot" style="background:${tm.c};color:${tm.c}" title="${tm.n}"></i>`;
            }).join('')}</span>`
          : '';

        cells.push(`
          <button type="button" class="${cls.join(' ')}" data-sc-day="${d}" aria-pressed="${isSel ? 'true' : 'false'}">
            ${stampHtml}
            <span class="sc-day-num">${d}${isToday ? '<i class="sc-today-dot" aria-hidden="true"></i>' : ''}</span>
            ${capHtml}
            ${dotsHtml}
          </button>
        `);
      }

      dayGrid.innerHTML = cells.join('');
      dayGrid.classList.remove('is-anim-next', 'is-anim-prev', 'is-anim-fade');
      if (animDir === 'next' || animDir === 'prev' || animDir === 'fade') {
        void dayGrid.offsetWidth;
        dayGrid.classList.add('is-anim-' + animDir);
      }

      if (animDir && glideRing) glideRing.classList.remove('is-visible');
      requestAnimationFrame(() => positionGlideRing(true, Boolean(animDir)));
    }

    function selectDayInCurrentMonth(d) {
      const prevBtnEl = dayGrid.querySelector('.sc-cell.is-sel');
      if (prevBtnEl) {
        prevBtnEl.classList.remove('is-sel');
        prevBtnEl.setAttribute('aria-pressed', 'false');
      }
      sel = { y: cur.y, m: cur.m, d };
      const nextBtnEl = dayGrid.querySelector(`[data-sc-day="${d}"]`);
      if (nextBtnEl) {
        nextBtnEl.classList.add('is-sel');
        nextBtnEl.setAttribute('aria-pressed', 'true');
      }
      positionGlideRing(false, true);
    }

    function jumpTo(y, m, d, silent) {
      const sameMonth = cur.y === y && cur.m === m;
      if (sameMonth) {
        selectDayInCurrentMonth(d);
      } else {
        const dir = (y * 12 + m) > (cur.y * 12 + cur.m) ? 'next' : 'prev';
        cur = { y, m };
        sel = { y, m, d };
        renderMonth(dir);
      }
      if (!silent) onDayClick(sel.y, sel.m, sel.d, false);
    }

    dayGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sc-day]');
      if (!btn) return;
      const d = Number(btn.getAttribute('data-sc-day'));
      if (!Number.isFinite(d)) return;
      selectDayInCurrentMonth(d);
      onDayClick(cur.y, cur.m, d, true);
    });

    prevBtn.addEventListener('click', () => {
      cur.m--;
      if (cur.m < 1) { cur.m = 12; cur.y = Math.max(1, cur.y - 1); }
      playSfx('pageTurn');
      renderMonth('prev');
    });

    nextBtn.addEventListener('click', () => {
      cur.m++;
      if (cur.m > 12) { cur.m = 1; cur.y = Math.min(9999, cur.y + 1); }
      playSfx('pageTurn');
      renderMonth('next');
    });

    homeBtn.addEventListener('click', () => {
      const t = getRealStarToday();
      playSfx('starlight');
      jumpTo(t.y, t.m, t.d, false);
    });

    const toggleJump = () => {
      jumpOpen = !jumpOpen;
      if (jumpRow) jumpRow.hidden = !jumpOpen;
      if (jumpToggle) jumpToggle.classList.toggle('is-on', jumpOpen);
      requestAnimationFrame(() => positionGlideRing(true, false));
    };
    titleBtn.addEventListener('click', toggleJump);
    jumpToggle.addEventListener('click', toggleJump);

    jumpGo.addEventListener('click', () => {
      const ny = parseInt(jumpY && jumpY.value, 10);
      let nm = parseInt(jumpM && jumpM.value, 10);
      if (!ny || ny < 1 || ny > 9999) return;
      if (!nm || nm < 1 || nm > 12) nm = 1;
      const curOrd = cur.y * 12 + cur.m;
      const newOrd = ny * 12 + nm;
      const dir = newOrd === curOrd ? 'fade' : (newOrd > curOrd ? 'next' : 'prev');
      cur = { y: ny, m: nm };
      sel = { y: ny, m: nm, d: 1 };
      playSfx('pageTurn');
      renderMonth(dir);
      onDayClick(sel.y, sel.m, sel.d, false);
    });

    const onResize = () => positionGlideRing(true, false);
    window.addEventListener('resize', onResize, { passive: true });
    renderMonth(null);

    return {
      renderMonth,
      jumpTo,
      getSelected() { return { ...sel }; },
      destroy() { window.removeEventListener('resize', onResize); },
    };
  }

  /* ============================================================================
     1. 前台书架纯净只读挂载：window.StarCalendar.mount(container, ctx)
     ============================================================================ */
  function mount(container, ctx) {
    if (!container) return null;
    const opts = ctx || {};
    const isPreview = opts.isPreview !== false;
    const playSfx = opts.playSfx || function () {};
    const allArticles = Array.isArray(opts.allArticles) ? opts.allArticles : [];

    const data = isPreview ? loadPreviewState() : normalizeState(opts.customData);
    let modalEl = null;

    function resolveArticleTitle(id) {
      const hit = allArticles.find(a => String(a.id) === String(id));
      return hit ? hit.title : '';
    }

    function closeModal() {
      if (modalEl) { modalEl.remove(); modalEl = null; }
    }

    function openModal(y, m, d) {
      const info = collectDayInfo(data, y, m, d);
      if (!info.hasEvent) return;
      const w = weekdayOf(y, m, d);
      const seasonText = SEASON_META[(m - 1) % 12] || '';

      const rows = [];
      info.fests.forEach(f => {
        const st = STAMPS[f.stamp] || STAMPS.lantern;
        rows.push(`
          <div class="sc-event-item">
            <span class="sc-ev-stamp" style="--st-c:${TYPES.fest.c}" aria-hidden="true">${st.svg}</span>
            <div class="sc-ev-body">
              <div class="sc-ev-head-row">
                <span class="sc-ev-tag" style="background:${TYPES.fest.c}">节日</span>
                <span class="sc-ev-title">${escHtml(f.name)}</span>
              </div>
              ${f.desc ? `<div class="sc-ev-text">${escHtml(f.desc)}</div>` : ''}
            </div>
          </div>
        `);
      });

      info.customItems.forEach(n => {
        const tm = TYPES[n.type] || TYPES.story;
        const stKey = resolveStamp(n);
        const st = STAMPS[stKey] || STAMPS.none;
        const linkTitle = n.linkLabel || (n.articleId ? ('翻阅 · ' + (resolveArticleTitle(n.articleId) || '关联篇章')) : '');
        rows.push(`
          <div class="sc-event-item">
            <span class="sc-ev-stamp" style="--st-c:${tm.c}" aria-hidden="true">${st.svg}</span>
            <div class="sc-ev-body">
              <div class="sc-ev-head-row">
                <span class="sc-ev-tag" style="background:${tm.c}">${tm.n}</span>
                ${n.title ? `<span class="sc-ev-title">${escHtml(n.title)}</span>` : ''}
                ${n._scope === 'yearly' ? '<span class="sc-ev-yearly">每年此日</span>' : ''}
              </div>
              <div class="sc-ev-text">${escHtml(n.text || '')}</div>
              ${n.articleId ? `<a class="sc-ev-link" data-sc-nav="1" href="#/read/${encodeURIComponent(n.articleId)}">${escHtml(linkTitle)} →</a>` : ''}
            </div>
          </div>
        `);
      });

      const host = document.getElementById('readerPortal') || document.body;
      if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.className = 'sc-modal-backdrop';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        host.appendChild(modalEl);
      }

      modalEl.innerHTML = `
        <div class="sc-modal-card">
          <div class="sc-modal-head">
            <div class="sc-modal-title-wrap">
              <span class="sc-modal-kicker">STAR CALENDAR · ${escHtml(seasonText)}</span>
              <h3>星历 ${y} 年 ${m} 月 ${d} 日 · ${WD_FULL[w]}</h3>
            </div>
            <button type="button" class="sc-modal-close" id="scModalClose" aria-label="关闭">✕</button>
          </div>
          <div class="sc-events">${rows.join('')}</div>
        </div>
      `;

      modalEl.onclick = (e) => { if (e.target === modalEl) closeModal(); };
      const closeBtn = modalEl.querySelector('#scModalClose');
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      modalEl.querySelectorAll('[data-sc-nav]').forEach(a => a.addEventListener('click', closeModal));
    }

    const core = createCalendarCore(container, {
      playSfx,
      getData: () => data,
      onDayClick(y, m, d, isUserDayTap) {
        const info = collectDayInfo(data, y, m, d);
        if (info.hasEvent && isUserDayTap) {
          playSfx('paperPeek');
          openModal(y, m, d);
        } else if (isUserDayTap) {
          playSfx('softTap');
        }
      },
    });

    const onKey = (e) => { if (e.key === 'Escape' && modalEl) closeModal(); };
    document.addEventListener('keydown', onKey);

    return {
      closeModal,
      destroy() {
        closeModal();
        document.removeEventListener('keydown', onKey);
        core.destroy();
      },
    };
  }

  /* ============================================================================
     2. 店长后台「星历编排」所见即所得双栏工作台：mountAdminEditor(container, ctx)
     ============================================================================ */
  function mountAdminEditor(container, ctx) {
    if (!container) return null;
    const opts = ctx || {};
    const isPreview = opts.isPreview !== false;
    const playSfx = opts.playSfx || function () {};
    const toast = opts.toast || function () {};
    const allArticles = Array.isArray(opts.allArticles) ? opts.allArticles : [];
    const onSave = typeof opts.onSave === 'function' ? opts.onSave : null;
    const onReset = typeof opts.onReset === 'function' ? opts.onReset : null;

    let data = isPreview ? loadPreviewState() : normalizeState(opts.customData);
    let formType = 'birthday';
    let formStamp = TYPES.birthday.defaultStamp;
    let formYearly = true;

    function persist(msg) {
      if (isPreview) {
        savePreviewState(data);
        if (msg) toast(msg);
        return;
      }
      if (onSave) {
        Promise.resolve(onSave(data))
          .then(() => { if (msg) toast(msg); })
          .catch(err => toast((err && err.message) || '星历云端保存失败，请稍后重试'));
      }
    }

    function resolveArticleTitle(id) {
      const hit = allArticles.find(a => String(a.id) === String(id));
      return hit ? hit.title : '';
    }

    container.innerHTML = `
      <div class="sce-wrap stagger" style="--i:2">
        <div class="sce-toolbar">
          <div class="sce-toolbar-info">
            <strong>星历日期编排</strong> · 左侧点选任意日期，右侧设置类别、背景和风印章与说明文字，修改即刻预览
          </div>
          <div class="sce-toolbar-btns">
            <button type="button" class="jp-btn is-sm" id="sceExpBtn">导出 JSON</button>
            <button type="button" class="jp-btn is-sm" id="sceImpBtn">导入 JSON</button>
            <input type="file" id="sceImpFile" accept=".json" hidden>
            <button type="button" class="jp-btn is-sm" id="sceResetBtn">↺ 恢复默认</button>
            <a class="jp-btn is-sm is-primary" href="#/menu">返回书架查看效果 →</a>
          </div>
        </div>

        <div class="sce-grid">
          <section class="jp-card sce-cal-host" id="sceCalHost"></section>
          <div class="sce-panel" id="sceRightPanel"></div>
        </div>
      </div>
    `;

    const calHost = container.querySelector('#sceCalHost');
    const rightPanel = container.querySelector('#sceRightPanel');

    const core = createCalendarCore(calHost, {
      playSfx,
      titleLabel: '星历预览',
      getData: () => data,
      onDayClick() {
        playSfx('paperPeek');
        renderRightPanel();
      },
    });

    function buildAllEntriesSummary() {
      const list = [];
      Object.keys(data.yearly || {}).forEach(md => {
        const [m, d] = md.split('-').map(Number);
        (data.yearly[md] || []).forEach(it => {
          list.push({ y: getRealStarToday().y, m, d, yearly: true, item: it, sortKey: 9999999 + m * 40 + d });
        });
      });
      Object.keys(data.notes || {}).forEach(k => {
        const [y, m, d] = k.split('-').map(Number);
        (data.notes[k] || []).forEach(it => {
          list.push({ y, m, d, yearly: false, item: it, sortKey: dayIdx(y, m, d) });
        });
      });
      return list.sort((a, b) => b.sortKey - a.sortKey);
    }

    function renderRightPanel() {
      const { y, m, d } = core.getSelected();
      const w = weekdayOf(y, m, d);
      const info = collectDayInfo(data, y, m, d);
      const activeTypeMeta = TYPES[formType] || TYPES.story;

      const dayRowsHtml = [];
      info.fests.forEach(f => {
        const st = STAMPS[f.stamp] || STAMPS.lantern;
        dayRowsHtml.push(`
          <div class="sc-event-item">
            <span class="sc-ev-stamp" style="--st-c:${TYPES.fest.c}">${st.svg}</span>
            <div class="sc-ev-body">
              <div class="sc-ev-head-row">
                <span class="sc-ev-tag" style="background:${TYPES.fest.c}">内置节日</span>
                <span class="sc-ev-title">${escHtml(f.name)}</span>
              </div>
              <div class="sc-ev-text">${escHtml(f.desc || '')}</div>
            </div>
          </div>
        `);
      });

      info.customItems.forEach(it => {
        const tm = TYPES[it.type] || TYPES.story;
        const st = STAMPS[resolveStamp(it)] || STAMPS.none;
        const linkTitle = it.linkLabel || (it.articleId ? ('翻阅 · ' + (resolveArticleTitle(it.articleId) || '关联篇章')) : '');
        dayRowsHtml.push(`
          <div class="sc-event-item">
            <span class="sc-ev-stamp" style="--st-c:${tm.c}">${st.svg}</span>
            <div class="sc-ev-body">
              <div class="sc-ev-head-row">
                <span class="sc-ev-tag" style="background:${tm.c}">${tm.n}</span>
                ${it.title ? `<span class="sc-ev-title">${escHtml(it.title)}</span>` : ''}
                ${it._scope === 'yearly' ? '<span class="sc-ev-yearly">每年重复</span>' : ''}
              </div>
              <div class="sc-ev-text">${escHtml(it.text || '')}</div>
              ${it.articleId ? `<a class="sc-ev-link" href="#/read/${encodeURIComponent(it.articleId)}">${escHtml(linkTitle)} →</a>` : ''}
            </div>
            <button type="button" class="sce-del-btn" data-sce-del-scope="${it._scope}" data-sce-del-idx="${it._idx}">删除</button>
          </div>
        `);
      });

      const articleOpts = allArticles.map(a =>
        `<option value="${escHtml(a.id)}">[${escHtml(a.cat || '文章')}] ${escHtml(a.title)}</option>`
      ).join('');

      const allSummary = buildAllEntriesSummary();

      rightPanel.innerHTML = `
        <div class="sce-card">
          <div class="sce-card-head">
            <h3>星历 ${y} 年 ${m} 月 ${d} 日 · ${WD_FULL[w]}</h3>
            <small>当日已有 ${info.fests.length + info.customItems.length} 项记录</small>
          </div>
          <div class="sce-day-list">
            ${dayRowsHtml.length ? dayRowsHtml.join('') : '<div class="sce-day-empty">这一天还没有特别标记，可在下方新增节日、事件、生日或其它纪事并选一枚背景和风印章。</div>'}
          </div>
        </div>

        <div class="sce-card">
          <div class="sce-card-head">
            <h3>为这一天添写特殊标记</h3>
            <small>将同步盖印至前台书架星历</small>
          </div>

          <div class="sce-form">
            <div class="sce-field">
              <span class="sce-label">1. 选择日期类别</span>
              <div class="sce-type-chips">
                ${EDITOR_TYPE_KEYS.map(k => {
                  const tm = TYPES[k];
                  return `<button type="button" class="sce-type-chip${formType === k ? ' is-on' : ''}" data-sce-type="${k}" style="--tc:${tm.c}"><span class="sce-tc-dot"></span>${tm.n}</button>`;
                }).join('')}
              </div>
            </div>

            <div class="sce-field">
              <span class="sce-label">2. 选择该日期背景特殊印章</span>
              <div class="sce-stamp-grid">
                ${Object.keys(STAMPS).map(sk => {
                  const st = STAMPS[sk];
                  return `
                    <button type="button" class="sce-stamp-btn${formStamp === sk ? ' is-on' : ''}" data-sce-stamp="${sk}" style="--st-c:${activeTypeMeta.c}">
                      <span class="sce-st-ico">${st.svg}</span>
                      <span>${st.name}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="sce-input-row">
              <div class="sce-field">
                <label class="sce-label" for="sceShortTitle">3. 日历短签（选填，2~5 字显示在日期下方）</label>
                <input class="sce-input" id="sceShortTitle" maxlength="12" placeholder="如：柒乃生日 / 潮祭 / 开店纪念">
              </div>
              <div class="sce-field">
                <label class="sce-label" for="sceArticleLink">4. 关联站内篇章（选填）</label>
                <select class="sce-select" id="sceArticleLink">
                  <option value="">不关联（纯文字说明）</option>
                  ${articleOpts}
                </select>
              </div>
            </div>

            <div class="sce-field">
              <label class="sce-label" for="sceDescText">5. 说明文字（读者点击该日期弹窗时展示）</label>
              <textarea class="sce-textarea" id="sceDescText" placeholder="写下这一天的节日由来、角色生日寄语或剧情大事…"></textarea>
            </div>

            <div class="sce-check-row">
              <label class="sce-check">
                <input type="checkbox" id="sceRepeatYearly"${formYearly ? ' checked' : ''}>
                <span>每年此日重复出现（适合角色生日与自定义节日）</span>
              </label>
              <button type="button" class="jp-btn is-sm is-primary" id="sceAddBtn">✦ 盖印并保存这一天</button>
            </div>
          </div>
        </div>

        <div class="sce-card">
          <div class="sce-card-head">
            <h3>已编排的全部星历纪事（${allSummary.length} 条）</h3>
            <small>点击任意一条即可跳转定位</small>
          </div>
          <div class="sce-all-list">
            ${allSummary.map(row => {
              const tm = TYPES[row.item.type] || TYPES.story;
              const dateText = row.yearly ? `每年 ${row.m}.${row.d}` : `${row.y}.${row.m}.${row.d}`;
              return `
                <button type="button" class="sce-all-row" data-sce-jump="${row.y}-${row.m}-${row.d}">
                  <span class="sce-all-date">${escHtml(dateText)}</span>
                  <span class="sc-ev-tag" style="background:${tm.c}">${tm.n}</span>
                  <span class="sce-all-txt">${escHtml(row.item.title ? (row.item.title + ' · ' + (row.item.text || '')) : (row.item.text || ''))}</span>
                </button>
              `;
            }).join('') || '<div class="sce-day-empty">暂无自定义纪事。</div>'}
          </div>
        </div>
      `;

      bindRightPanelEvents(y, m, d);
    }

    function bindRightPanelEvents(y, m, d) {
      rightPanel.querySelectorAll('[data-sce-type]').forEach(btn => {
        btn.addEventListener('click', () => {
          formType = btn.getAttribute('data-sce-type') || 'story';
          const tm = TYPES[formType] || TYPES.story;
          formStamp = tm.defaultStamp || 'none';
          formYearly = (formType === 'birthday' || formType === 'fest');
          playSfx('paperPeek');
          renderRightPanel();
        });
      });

      rightPanel.querySelectorAll('[data-sce-stamp]').forEach(btn => {
        btn.addEventListener('click', () => {
          formStamp = btn.getAttribute('data-sce-stamp') || 'none';
          playSfx('stamp');
          renderRightPanel();
        });
      });

      const repBox = rightPanel.querySelector('#sceRepeatYearly');
      if (repBox) repBox.addEventListener('change', () => { formYearly = repBox.checked; });

      rightPanel.querySelectorAll('[data-sce-del-scope]').forEach(btn => {
        btn.addEventListener('click', () => {
          const scope = btn.getAttribute('data-sce-del-scope');
          const idx = Number(btn.getAttribute('data-sce-del-idx'));
          if (scope === 'yearly') {
            const k = mdKeyOf(m, d);
            if (data.yearly && data.yearly[k]) {
              data.yearly[k].splice(idx, 1);
              if (!data.yearly[k].length) delete data.yearly[k];
            }
          } else {
            const k = keyOf(y, m, d);
            if (data.notes && data.notes[k]) {
              data.notes[k].splice(idx, 1);
              if (!data.notes[k].length) delete data.notes[k];
            }
          }
          playSfx('softTap');
          persist(isPreview ? '已删除该条星历标记（本机预览）' : '已删除并同步至云端 ✓');
          core.renderMonth(null);
          renderRightPanel();
        });
      });

      const addBtn = rightPanel.querySelector('#sceAddBtn');
      if (addBtn) addBtn.addEventListener('click', () => {
        const titleEl = rightPanel.querySelector('#sceShortTitle');
        const textEl = rightPanel.querySelector('#sceDescText');
        const linkEl = rightPanel.querySelector('#sceArticleLink');
        const title = titleEl ? titleEl.value.trim() : '';
        const text = textEl ? textEl.value.trim() : '';
        if (!title && !text) { toast('请至少填写短签或说明文字'); return; }

        const item = {
          type: formType,
          stamp: formStamp,
          text: text || title,
        };
        if (title) item.title = title;
        const artId = linkEl && linkEl.value ? Number(linkEl.value) : 0;
        if (artId) {
          item.articleId = artId;
          const artTitle = resolveArticleTitle(artId);
          if (artTitle) item.linkLabel = '翻阅 · ' + artTitle;
        }

        if (formYearly) {
          const mk = mdKeyOf(m, d);
          data.yearly = data.yearly || {};
          (data.yearly[mk] = data.yearly[mk] || []).push(item);
        } else {
          const dk = keyOf(y, m, d);
          data.notes = data.notes || {};
          (data.notes[dk] = data.notes[dk] || []).push(item);
        }

        playSfx('stamp');
        persist(isPreview ? '已盖印保存至本机星历预览 ✓' : '星历标记已同步至云端 ✓');
        core.renderMonth(null);
        renderRightPanel();
      });

      rightPanel.querySelectorAll('[data-sce-jump]').forEach(btn => {
        btn.addEventListener('click', () => {
          const [jy, jm, jd] = btn.getAttribute('data-sce-jump').split('-').map(Number);
          if (jy && jm && jd) {
            playSfx('pageTurn');
            core.jumpTo(jy, jm, jd, true);
            renderRightPanel();
          }
        });
      });
    }

    // 顶部工具按钮（导出 / 导入 / 恢复默认）
    const expBtn = container.querySelector('#sceExpBtn');
    if (expBtn) expBtn.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '星历编排.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    });

    const impBtn = container.querySelector('#sceImpBtn');
    const impFile = container.querySelector('#sceImpFile');
    if (impBtn && impFile) {
      impBtn.addEventListener('click', () => impFile.click());
      impFile.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const parsed = JSON.parse(r.result);
            if (!parsed || typeof parsed !== 'object') throw new Error('invalid');
            if (!confirm('导入 JSON 将覆盖当前星历纪事，确定继续吗？')) return;
            data = normalizeState(parsed);
            persist('已导入星历 JSON 配置 ✓');
            core.renderMonth('fade');
            renderRightPanel();
          } catch (err) {
            toast('JSON 文件格式不正确');
          }
        };
        r.readAsText(f);
        impFile.value = '';
      });
    }

    const resetBtn = container.querySelector('#sceResetBtn');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      if (!confirm('确定要恢复星历默认纪事与印章配置吗？')) return;
      data = buildSeedData();
      if (isPreview) {
        try { localStorage.removeItem(LS_PREVIEW_KEY); } catch (e) {}
        toast('已恢复星历默认数据');
        core.renderMonth('fade');
        renderRightPanel();
      } else if (onReset) {
        Promise.resolve(onReset()).then(() => {
          toast('已恢复默认星历并同步云端');
          core.renderMonth('fade');
          renderRightPanel();
        }).catch(err => toast((err && err.message) || '恢复默认失败'));
      }
    });

    renderRightPanel();
    return { destroy() { core.destroy(); } };
  }

  window.StarCalendar = {
    mount,
    mountAdminEditor,
    TYPES,
    STAMPS,
    weekdayOf,
    festsOf,
    getRealStarToday,
    buildSeedData,
    normalizeState,
  };
})();
