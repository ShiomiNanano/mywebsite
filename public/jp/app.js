/* ============================================================================
   白日梦咖啡馆 · 绘空事 — 日系休闲小说站正式版 (public/jp/app.js)
   完整接入 Cloudflare Pages Functions / D1 / R2 真实接口，零旧版样式负担。
   ============================================================================ */
(function () {
  'use strict';

  const LS = {
    MOOD: 'daydream-jp-mood',
    FONT: 'daydream-jp-font',
    LEAD: 'daydream-jp-lead',
    READ_SET: 'daydream-read-ids',
    LAST_READ: 'daydream-last-read',
  };

  const state = {
    menu: null,
    characters: null,
    board: null,
    links: null,
    music: [],
    albums: [],
    user: null,
    articles: new Map(),
    quote: { text: '今日海风正好，书页已为你轻轻翻开。', from: '白日梦咖啡馆' },
    wikiBack: null,
    pendingScroll: null,
    settingsCat: '全部',
    settingsView: 'atlas',
    settingsQuery: '',
    settingsSubTag: '',
    settingsHideLocked: false,
    settingsCollapsed: {},
    atlasCustom: undefined,
    calendarCustom: undefined,
    teaTableCustom: undefined,
    curRoute: '',
  };

  /* -------------------- 基础工具 -------------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function fmtTime(s) {
    if (!s) return '—';
    const d = new Date(String(s).replace(' ', 'T').replace(/Z$/, '') + 'Z');
    if (isNaN(d.getTime())) return s;
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
  }

  function toast(msg) {
    const el = document.getElementById('jpToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('is-show'), 2400);
  }

  async function apiGet(url) {
    const res = await fetch(url, { credentials: 'same-origin' });
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error((data && data.error) || ('HTTP ' + res.status));
    return data;
  }

  async function apiSend(method, url, body) {
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(url, opts);
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error((data && data.error) || ('请求失败 (' + res.status + ')'));
    return data;
  }

  function invalidateCache(key) {
    if (!key || key === 'menu') {
      state.menu = null;
      state.articles.clear();
      try { sessionStorage.removeItem('jp-cache-menu'); localStorage.removeItem('jp-cache-menu'); } catch (e) {}
    }
    if (!key || key === 'characters') {
      state.characters = null;
      try { sessionStorage.removeItem('jp-cache-characters'); localStorage.removeItem('jp-cache-characters'); } catch (e) {}
    }
    if (!key || key === 'board') {
      state.board = null;
      try { sessionStorage.removeItem('jp-cache-board'); } catch (e) {}
    }
    if (!key || key === 'links') {
      state.links = null;
      try { sessionStorage.removeItem('jp-cache-links'); } catch (e) {}
    }
    if (!key || key === 'atlas') {
      state.atlasCustom = undefined;
      try { sessionStorage.removeItem('jp-cache-atlas'); } catch (e) {}
    }
    if (!key || key === 'calendar') {
      state.calendarCustom = undefined;
      try { sessionStorage.removeItem('jp-cache-calendar'); } catch (e) {}
    }
    if (!key || key === 'tea') {
      state.teaTableCustom = undefined;
      try { sessionStorage.removeItem('jp-cache-tea'); } catch (e) {}
    }
  }

  function bindSafeImgs(root) {
    if (!root) return;
    root.querySelectorAll('img').forEach(img => {
      if (img.dataset.safeBound) return;
      img.dataset.safeBound = '1';
      img.addEventListener('error', () => {
        if (img.closest('.uc-avatar, .pp-avatar-box, .ci-avatar, .coaster-icon')) {
          img.remove();
        }
      });
    });
  }

  function getReadSet() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS.READ_SET) || '[]');
      return new Set(Array.isArray(raw) ? raw.map(Number) : []);
    } catch (e) { return new Set(); }
  }

  function markRead(id) {
    const set = getReadSet();
    set.add(Number(id));
    try { localStorage.setItem(LS.READ_SET, JSON.stringify([...set])); } catch (e) {}
  }

  function isRead(id) {
    return getReadSet().has(Number(id));
  }

  function rememberLastRead(article) {
    if (!article || !article.id) return;
    const title = article.category === 'main'
      ? (article.section_title || article.title || '未命名')
      : (article.title || '未命名');
    const sub = article.category === 'main'
      ? (chapterLabel(article.chapter_no, article.chapter_title) + ' · ' + (article.chapter_title || ''))
      : (article.category === 'personal' ? '个人章' : '世界设定');
    try {
      localStorage.setItem(LS.LAST_READ, JSON.stringify({ id: article.id, title, sub, at: Date.now() }));
    } catch (e) {}
  }

  function getLastRead() {
    try { return JSON.parse(localStorage.getItem(LS.LAST_READ) || 'null'); } catch (e) { return null; }
  }

  function isPrologue(no, title) {
    if (Number(no) === 0) return true;
    return /^(序章|序言|序幕|序曲|楔子|引子|前言)/.test(String(title || '').trim());
  }

  function chapterLabel(no, title) {
    if (isPrologue(no, title)) return '序章';
    const n = Number(no);
    return Number.isFinite(n) ? ('第 ' + String(n).padStart(2, '0') + ' 章') : '章';
  }

  function greetingByHour() {
    const h = new Date().getHours();
    if (h < 6) return '深夜海潮轻响 · 欢迎来到白日梦咖啡馆';
    if (h < 11) return '早安，海风与手冲咖啡刚好温热';
    if (h < 14) return '午安，挑一个靠窗的阳光座位吧';
    if (h < 18) return '午后茶歇 · 汐凪岛今日微风晴朗';
    return '晚风渐起 · 点一盏琥珀灯慢慢读吧';
  }

  /* -------------------- 场景化咖啡馆短音效调度（委托给 cafe-sfx.js） -------------------- */
  function playSfx(name) {
    if (window.CafeSFX) window.CafeSFX.play(name);
  }
  function playFurin() {
    playSfx('doorbell');
  }

  /* -------------------- 背景日光微尘粒子画布（零每帧样式重算 + 切页让路） -------------------- */
  let particleRgb = '255, 248, 228';
  let pauseParticlesUntil = 0;

  function refreshParticleColor() {
    const c = getComputedStyle(document.documentElement).getPropertyValue('--particle-color').trim();
    if (c) particleRgb = c;
  }

  function initParticles() {
    const canvas = document.getElementById('bgParticles');
    if (!canvas) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    const dots = [];
    const COUNT = 26;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    refreshParticleColor();
    window.addEventListener('resize', resize);

    for (let i = 0; i < COUNT; i++) {
      dots.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.2 + Math.random() * 2.6,
        vx: 0.12 + Math.random() * 0.24,
        vy: -0.16 - Math.random() * 0.26,
        a: 0.14 + Math.random() * 0.38,
        phase: Math.random() * Math.PI * 2,
      });
    }

    let lastDraw = 0;
    function tick(t) {
      requestAnimationFrame(tick);
      if (document.hidden || t < pauseParticlesUntil || t - lastDraw < 32) return;
      lastDraw = t;
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.x += d.vx + Math.sin(t * 0.0006 + d.phase) * 0.18;
        d.y += d.vy;
        if (d.y < -12) { d.y = h + 12; d.x = Math.random() * w; }
        if (d.x > w + 12) d.x = -12;
        const alpha = d.a * (0.65 + 0.35 * Math.sin(t * 0.0014 + d.phase));
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${particleRgb}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
    }
    requestAnimationFrame(tick);
  }

  /* -------------------- 时光配色（朝 / 夕 / 夜）与阅读偏好 -------------------- */
  function resolveSeaKey(mood) {
    if (mood === 'dusk' || mood === 'night') return mood;
    const hr = new Date().getHours();
    return (hr >= 10 && hr < 16) ? 'noon' : 'morning';
  }

  let currentSeaKey = '';
  function syncSeaBackdrop(mood, instant = false) {
    const targetKey = resolveSeaKey(mood);
    if (targetKey === 'noon') document.documentElement.setAttribute('data-sea', 'noon');
    else document.documentElement.removeAttribute('data-sea');

    const host = document.getElementById('bgSeaLayers');
    if (!host) return;
    const pics = host.querySelectorAll('picture[data-sea-key]');
    if (!pics.length) return;

    const ensureSrc = pic => {
      const src = pic.querySelector('source[data-srcset]');
      if (src) {
        src.setAttribute('srcset', src.getAttribute('data-srcset'));
        src.removeAttribute('data-srcset');
      }
      const img = pic.querySelector('img[data-src]');
      if (img) {
        img.setAttribute('src', img.getAttribute('data-src'));
        img.removeAttribute('data-src');
      }
    };

    const nextPic = host.querySelector(`picture[data-sea-key="${targetKey}"]`);
    if (!nextPic) return;
    ensureSrc(nextPic);

    if (instant || !currentSeaKey || currentSeaKey === targetKey) {
      pics.forEach(p => {
        p.classList.remove('is-last');
        p.classList.toggle('is-active', p === nextPic);
      });
      currentSeaKey = targetKey;
      return;
    }

    const prevPic = host.querySelector(`picture[data-sea-key="${currentSeaKey}"]`);
    pics.forEach(p => {
      if (p !== prevPic && p !== nextPic) p.classList.remove('is-active', 'is-last');
    });
    if (prevPic) {
      prevPic.classList.add('is-last');
      prevPic.classList.remove('is-active');
    }
    const nextImg = nextPic.querySelector('img');
    let activated = false;
    const activate = () => {
      if (activated) return;
      activated = true;
      nextPic.classList.remove('is-last');
      nextPic.classList.add('is-active');
      currentSeaKey = targetKey;
      setTimeout(() => {
        if (prevPic && !prevPic.classList.contains('is-active')) prevPic.classList.remove('is-last');
      }, 1150);
    };
    if (nextImg && !(nextImg.complete && nextImg.naturalWidth > 0)) {
      nextImg.addEventListener('load', activate, { once: true });
      nextImg.addEventListener('error', activate, { once: true });
      setTimeout(activate, 480);
    } else {
      requestAnimationFrame(activate);
    }
  }

  function applyMood(mood, save = true) {
    const valid = ['morning', 'dusk', 'night'].includes(mood) ? mood : 'morning';
    document.documentElement.setAttribute('data-mood', valid);
    syncSeaBackdrop(valid, !save);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', valid === 'night' ? '#101724' : (valid === 'dusk' ? '#f4e6d8' : '#f6f1e7'));
    }
    document.querySelectorAll('[data-mood-btn]').forEach(btn => {
      btn.classList.toggle('is-on', btn.getAttribute('data-mood-btn') === valid);
    });
    const cycleBtn = document.getElementById('moodCycleBtn');
    if (cycleBtn) {
      cycleBtn.textContent = valid === 'morning' ? '朝' : (valid === 'dusk' ? '夕' : '夜');
      cycleBtn.setAttribute('data-mood-cur', valid);
    }
    refreshParticleColor();
    if (save) { try { localStorage.setItem(LS.MOOD, valid); } catch (e) {} }
  }

  function applyFont(level, save = true) {
    const lv = Math.max(0, Math.min(4, Number(level)));
    document.documentElement.setAttribute('data-font', String(lv));
    if (save) { try { localStorage.setItem(LS.FONT, String(lv)); } catch (e) {} }
  }

  function applyLead(lead, save = true) {
    const v = ['compact', 'normal', 'airy'].includes(lead) ? lead : 'normal';
    document.documentElement.setAttribute('data-lead', v);
    if (save) { try { localStorage.setItem(LS.LEAD, v); } catch (e) {} }
  }

  /* -------------------- 数据加载（SWR 缓存 + 并发去重 + 空闲预热，消除切页卡顿） -------------------- */
  const inflight = new Map();
  function dedupFetch(key, fetcher) {
    if (inflight.has(key)) return inflight.get(key);
    const p = fetcher().finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }

  function readSessionCache(key) {
    try {
      const store = (key === 'menu' || key === 'characters') ? localStorage : sessionStorage;
      const raw = store.getItem('jp-cache-' + key) || sessionStorage.getItem('jp-cache-' + key);
      return JSON.parse(raw || 'null');
    } catch (e) { return null; }
  }
  function writeSessionCache(key, val) {
    try {
      const json = JSON.stringify(val);
      sessionStorage.setItem('jp-cache-' + key, json);
      if (key === 'menu' || key === 'characters') localStorage.setItem('jp-cache-' + key, json);
    } catch (e) {}
  }

  async function ensureMenu() {
    if (state.menu) return state.menu;
    const cached = readSessionCache('menu');
    if (cached) {
      state.menu = cached;
      refreshMenuBg();
      return state.menu;
    }
    return refreshMenuBg();
  }
  function refreshMenuBg() {
    return dedupFetch('menu', async () => {
      try {
        const data = await apiGet('/api/menu');
        state.menu = data;
        writeSessionCache('menu', data);
      } catch (e) {
        if (!state.menu) state.menu = { main: [], personal: [], settings: [] };
      }
      return state.menu;
    });
  }

  async function ensureCharacters() {
    if (state.characters) return state.characters;
    const cached = readSessionCache('characters');
    if (cached) {
      state.characters = cached;
      refreshCharactersBg();
      return state.characters;
    }
    return refreshCharactersBg();
  }
  function refreshCharactersBg() {
    return dedupFetch('characters', async () => {
      try {
        const data = await apiGet('/api/characters');
        state.characters = data;
        writeSessionCache('characters', data);
      } catch (e) {
        if (!state.characters) state.characters = [];
      }
      return state.characters;
    });
  }

  async function ensureBoard(forceRefresh = false) {
    if (!forceRefresh && state.board) return state.board;
    if (!forceRefresh) {
      const cached = readSessionCache('board');
      if (cached) {
        state.board = cached;
        return state.board;
      }
    }
    return refreshBoardBg();
  }
  function refreshBoardBg() {
    return dedupFetch('board', async () => {
      try {
        const data = await apiGet('/api/board?limit=24');
        state.board = data;
        writeSessionCache('board', data);
      } catch (e) {
        if (!state.board) state.board = { note: '今日海风正好，欢迎留下一张明信片。', items: [] };
      }
      return state.board;
    });
  }

  async function ensureLinks() {
    if (state.links) return state.links;
    const cached = readSessionCache('links');
    if (cached) {
      state.links = cached;
      dedupFetch('links', async () => {
        try { const d = await apiGet('/api/links'); state.links = d; writeSessionCache('links', d); } catch (e) {}
      });
      return state.links;
    }
    return dedupFetch('links', async () => {
      try {
        const data = await apiGet('/api/links');
        state.links = data;
        writeSessionCache('links', data);
      } catch (e) { state.links = []; }
      return state.links;
    });
  }

  let quoteFetchedOnce = false;
  async function fetchQuote(force = false) {
    if (!force && quoteFetchedOnce && state.quote && state.quote.text) return state.quote;
    return dedupFetch('quote', async () => {
      try {
        const q = await apiGet('/api/quote');
        if (q && q.text) { state.quote = q; quoteFetchedOnce = true; }
      } catch (e) {}
      return state.quote;
    });
  }

  async function ensureAtlasCustom(force = false) {
    if (!force && state.atlasCustom !== undefined) return state.atlasCustom;
    if (!force) {
      const cached = readSessionCache('atlas');
      if (cached && typeof cached === 'object' && 'custom' in cached) {
        state.atlasCustom = cached.custom || null;
        dedupFetch('atlas', async () => {
          try {
            const d = await apiGet('/api/atlas');
            state.atlasCustom = (d && d.custom) ? d.custom : null;
            writeSessionCache('atlas', { custom: state.atlasCustom });
          } catch (e) {}
        });
        return state.atlasCustom;
      }
    }
    return dedupFetch('atlas', async () => {
      try {
        const d = await apiGet('/api/atlas');
        state.atlasCustom = (d && d.custom) ? d.custom : null;
        writeSessionCache('atlas', { custom: state.atlasCustom });
      } catch (e) {
        if (state.atlasCustom === undefined) state.atlasCustom = null;
      }
      return state.atlasCustom;
    });
  }

  async function ensureCalendarCustom(force = false) {
    if (!force && state.calendarCustom !== undefined) return state.calendarCustom;
    if (!force) {
      const cached = readSessionCache('calendar');
      if (cached && typeof cached === 'object' && 'custom' in cached) {
        state.calendarCustom = cached.custom || null;
        dedupFetch('calendar', async () => {
          try {
            const d = await apiGet('/api/calendar');
            state.calendarCustom = (d && d.custom) ? d.custom : null;
            writeSessionCache('calendar', { custom: state.calendarCustom });
          } catch (e) {}
        });
        return state.calendarCustom;
      }
    }
    return dedupFetch('calendar', async () => {
      try {
        const d = await apiGet('/api/calendar');
        state.calendarCustom = (d && d.custom) ? d.custom : null;
        writeSessionCache('calendar', { custom: state.calendarCustom });
      } catch (e) {
        if (state.calendarCustom === undefined) state.calendarCustom = null;
      }
      return state.calendarCustom;
    });
  }

  async function ensureTeaTableCustom(force = false) {
    if (!force && state.teaTableCustom !== undefined) return state.teaTableCustom;
    return dedupFetch('tea-table', async () => {
      try {
        const d = await apiGet('/api/tea-table');
        state.teaTableCustom = (d && d.custom) ? d.custom : null;
        writeSessionCache('tea', { custom: state.teaTableCustom });
      } catch (e) {
        if (state.teaTableCustom === undefined) state.teaTableCustom = null;
      }
      return state.teaTableCustom;
    });
  }

  /* -------------------- 弱网感知 & 非首页模块按需懒加载 -------------------- */
  function isSlowNetwork() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return false;
    if (conn.saveData) return true;
    if (/^(slow-2g|2g|3g)$/i.test(String(conn.effectiveType || ''))) return true;
    if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.5) return true;
    return false;
  }

  const LAZY_MODULES = {
    tarot: {
      css: ['/jp/tarot.css?v=20261229a'],
      js: ['/jp/tarot-art.js?v=20261227d', '/jp/world-seed.js?v=20261227c'],
      ready: () => !!(window.TarotArt && window.TarotArt.emblemSvg && window.WorldSeed),
    },
    board: {
      css: ['/jp/board-studio.css?v=20270101b'],
      js: ['/jp/board-studio.js?v=20261211'],
      ready: () => !!window.BoardStudio,
    },
    games: {
      css: ['/jp/games-parlor.css?v=20261225b'],
      js: ['/jp/games-parlor.js?v=20261225e'],
      ready: () => !!window.GamesParlor,
    },
    atlas: {
      css: ['/jp/world-atlas.css?v=20270101a'],
      js: ['/jp/world-atlas-data.js?v=20261212c', '/jp/world-atlas.js?v=20261212c'],
      ready: () => !!window.WorldAtlas,
    },
    teaAdmin: {
      css: ['/jp/tea-admin.css?v=20270101a'],
      js: ['/jp/tea-admin.js?v=20261215b'],
      ready: () => !!(window.TeaTableAdmin && window.TeaTableAdmin.mount),
    },
  };
  const lazyModulePromises = new Map();

  function loadStylesheetOnce(href) {
    if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return Promise.resolve();
    return new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = resolve;
      link.onerror = resolve;
      document.head.appendChild(link);
    });
  }

  function loadScriptOnce(src) {
    if (document.querySelector(`script[src="${src}"]`)) return Promise.resolve();
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = resolve;
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  }

  function ensureModule(name) {
    const spec = LAZY_MODULES[name];
    if (!spec || spec.ready()) return Promise.resolve();
    if (lazyModulePromises.has(name)) return lazyModulePromises.get(name);
    const p = (async () => {
      const cssP = Promise.all((spec.css || []).map(loadStylesheetOnce));
      for (const jsUrl of (spec.js || [])) {
        await loadScriptOnce(jsUrl);
      }
      await cssP;
    })().catch(() => {
      lazyModulePromises.delete(name);
    });
    lazyModulePromises.set(name, p);
    return p;
  }

  function warmupCache() {
    // 弱网或省流模式下不抢占首屏/音频带宽，把 100% 水管留给当前页面
    if (isSlowNetwork()) return;
    const run = () => {
      if (isSlowNetwork()) return;
      ensureMenu();
      fetchQuote();
    };
    const launch = () => {
      if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 2500 });
      else setTimeout(run, 400);
    };
    setTimeout(launch, 2400);
  }

  async function getArticle(id) {
    const key = String(id);
    if (state.articles.has(key)) return state.articles.get(key);
    return dedupFetch('article-' + key, async () => {
      const data = await apiGet('/api/article/' + encodeURIComponent(key));
      state.articles.set(key, data);
      return data;
    });
  }

  function findArticleHintTitle(id) {
    const num = Number(id);
    const m = state.menu;
    if (!m || !Number.isFinite(num)) return '';
    for (const ch of (m.main || [])) {
      for (const s of (ch.sections || [])) {
        if (Number(s.id) === num) return s.section_title || s.title || '';
      }
    }
    for (const p of (m.personal || [])) {
      if (Number(p.id) === num) return p.title || '';
    }
    for (const s of (m.settings || [])) {
      if (Number(s.id) === num) return s.title || '';
    }
    return '';
  }

  let routeBarDoneT = null;
  function setRouteLoading(on) {
    const bar = document.getElementById('jpRouteBar');
    if (!bar) return;
    clearTimeout(routeBarDoneT);
    if (on) {
      bar.classList.remove('is-done');
      void bar.offsetWidth;
      bar.classList.add('is-loading');
    } else if (bar.classList.contains('is-loading')) {
      bar.classList.remove('is-loading');
      bar.classList.add('is-done');
      routeBarDoneT = setTimeout(() => bar.classList.remove('is-done'), 260);
    }
  }

  function renderReaderSkeleton(hintTitle) {
    const label = hintTitle ? `正在翻开《${esc(hintTitle)}》…` : '正在翻开书页…';
    return `
      <div class="jp-page jp-route-skeleton">
        <div class="reader-layout">
          <div class="sk-sheet">
            <div class="sk-status-pill" role="status" aria-live="polite">
              <span class="sk-spinner" aria-hidden="true"></span>
              <span>${label}</span>
            </div>
            <div class="sk-title-line sk-shimmer"></div>
            <div class="sk-meta-line sk-shimmer"></div>
            <div class="sk-para">
              <div class="sk-line is-indent sk-shimmer"></div>
              <div class="sk-line sk-shimmer"></div>
              <div class="sk-line is-mid sk-shimmer"></div>
              <div class="sk-line is-short sk-shimmer"></div>
            </div>
            <div class="sk-para">
              <div class="sk-line is-indent sk-shimmer"></div>
              <div class="sk-line sk-shimmer"></div>
              <div class="sk-line is-mid sk-shimmer"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderPageSkeleton(label) {
    return `
      <div class="jp-page jp-route-skeleton">
        <div class="sk-sheet">
          <div class="sk-status-pill" role="status" aria-live="polite">
            <span class="sk-spinner" aria-hidden="true"></span>
            <span>${esc(label || '正在展开页面…')}</span>
          </div>
          <div class="sk-title-line sk-shimmer"></div>
          <div class="sk-para">
            <div class="sk-line sk-shimmer"></div>
            <div class="sk-line is-mid sk-shimmer"></div>
            <div class="sk-line is-short sk-shimmer"></div>
          </div>
        </div>
      </div>
    `;
  }

  function findSettingByName(name) {
    const m = state.menu;
    if (!m || !m.settings) return null;
    const want = String(name || '').trim();
    for (const s of m.settings) {
      if (String(s.title || '').trim() === want) return s;
      const tags = String(s.tags || '').split(/[,，、|]/).map(x => x.trim()).filter(Boolean);
      if (tags.includes(want)) return s;
    }
    return null;
  }

  /* -------------------- 导航滑动胶囊指示器 -------------------- */
  function syncNavIndicator(routeKey) {
    const nav = document.getElementById('jpNav');
    const pill = document.getElementById('navPillBg');
    const links = document.querySelectorAll('.jp-nav .nav-link');
    let activeEl = null;
    links.forEach(a => {
      const on = a.getAttribute('data-nav') === routeKey;
      a.classList.toggle('is-active', on);
      if (on) activeEl = a;
    });
    if (nav && pill && activeEl) {
      const nr = nav.getBoundingClientRect();
      const ar = activeEl.getBoundingClientRect();
      if (ar.width > 0) {
        pill.style.width = ar.width + 'px';
        pill.style.transform = `translateX(${ar.left - nr.left - 3}px)`;
        pill.style.opacity = '1';
      }
    } else if (pill) {
      pill.style.opacity = '0';
    }

    document.querySelectorAll('.mobile-dock .dock-item').forEach(a => {
      const key = a.getAttribute('data-nav');
      a.classList.toggle('is-active', key === routeKey);
    });
  }

  /* -------------------- 和纸翻页转场编排 -------------------- */
  function navigateWithCurtain(hash) {
    const curtain = document.getElementById('pageCurtain');
    playFurin();
    if (!curtain) { location.hash = hash; return; }
    curtain.classList.remove('is-active');
    void curtain.offsetWidth;
    curtain.classList.add('is-active');
    setTimeout(() => {
      location.hash = hash;
    }, 330);
    setTimeout(() => {
      curtain.classList.remove('is-active');
    }, 800);
  }

  /* ============================================================================
     开场幕帘（海风掀纱 · 垂直水墨显字，幕散直入书架主页，零闪白零二次跳转）
     ============================================================================ */
  let siteIntroCtrl = null;

  function playSiteIntro() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (siteIntroCtrl) siteIntroCtrl.finish();

    const intro = document.createElement('div');
    intro.id = 'siteIntro';
    intro.className = 'landing-intro site-intro';
    intro.setAttribute('role', 'button');
    intro.setAttribute('tabindex', '0');
    intro.setAttribute('aria-label', '点击跳过开场动画');
    intro.innerHTML = `
      <div class="li-drape is-left" aria-hidden="true"></div>
      <div class="li-drape is-right" aria-hidden="true"></div>
      <div class="li-emblem" aria-hidden="true">
        <span class="li-cafe-motion"></span>
        <div class="li-vert">
          <span class="li-vtitle">絵空事</span>
          <span class="li-rule"></span>
          <span class="li-vsub">汐凪島・白日夢珈琲店</span>
        </div>
      </div>
      <span class="li-skip">轻触跳过</span>
    `;

    document.body.classList.add('is-intro-active');
    document.body.appendChild(intro);
    void intro.offsetWidth;
    intro.classList.add('is-playing');

    let beatDone = false;
    let homeReady = false;
    let parting = false;
    let finished = false;
    let beatTimer = 0;
    let capTimer = 0;
    let landTimer = 0;
    let doneTimer = 0;
    let settleTimer = 0;
    let flyEl = null;
    let morphedDst = null;

    const cleanup = () => {
      clearTimeout(beatTimer);
      clearTimeout(capTimer);
      clearTimeout(landTimer);
      clearTimeout(doneTimer);
      document.removeEventListener('keydown', onKeyDown);
    };

    const landLogo = () => {
      if (morphedDst) {
        morphedDst.classList.remove('is-morph-hidden');
        morphedDst = null;
      }
      if (flyEl && flyEl.parentNode) {
        flyEl.remove();
        flyEl = null;
      }
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      cleanup();
      landLogo();
      document.body.classList.remove('is-intro-active');
      if (intro.parentNode) intro.remove();
      if (siteIntroCtrl && siteIntroCtrl.el === intro) siteIntroCtrl = null;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        document.body.classList.remove('is-intro-settling');
      }, 260);
    };

    const part = () => {
      if (finished) return;
      if (parting) {
        finish();
        return;
      }
      parting = true;
      clearTimeout(beatTimer);
      clearTimeout(capTimer);

      // 先解除 intro-active 以便精确测量牌匾上目标动态 Logo 的最终像素坐标
      document.body.classList.add('is-intro-settling');
      document.body.classList.remove('is-intro-active');

      const srcLogo = intro.querySelector('.li-cafe-motion');
      const dstLogo = document.querySelector('.cafe-hero .hero-motion-logo');
      if (srcLogo && dstLogo) {
        const srcRect = srcLogo.getBoundingClientRect();
        const dstRect = dstLogo.getBoundingClientRect();
        if (srcRect.width > 20 && dstRect.width > 20) {
          morphedDst = dstLogo;
          dstLogo.classList.add('is-morph-hidden');
          flyEl = document.createElement('div');
          flyEl.className = 'li-cafe-fly';
          flyEl.setAttribute('aria-hidden', 'true');
          flyEl.style.left = srcRect.left + 'px';
          flyEl.style.top = srcRect.top + 'px';
          flyEl.style.width = srcRect.width + 'px';
          flyEl.style.height = srcRect.height + 'px';
          document.body.appendChild(flyEl);

          srcLogo.style.animation = 'none';
          srcLogo.style.opacity = '0';

          const dx = (dstRect.left + dstRect.width / 2) - (srcRect.left + srcRect.width / 2);
          const dy = (dstRect.top + dstRect.height / 2) - (srcRect.top + srcRect.height / 2);
          const sx = dstRect.width / srcRect.width;
          const sy = dstRect.height / srcRect.height;

          void flyEl.offsetWidth;
          requestAnimationFrame(() => {
            if (!flyEl) return;
            flyEl.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
          });
          landTimer = setTimeout(landLogo, 880);
        }
      }

      intro.classList.add('is-parting');
      requestAnimationFrame(() => syncNavIndicator('menu'));
      doneTimer = setTimeout(finish, 1080);
    };

    const tryPart = () => {
      if (beatDone && homeReady && !parting && !finished) part();
    };

    const onKeyDown = e => {
      if (finished) return;
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        part();
      }
    };

    intro.addEventListener('click', part);
    document.addEventListener('keydown', onKeyDown);

    beatTimer = setTimeout(() => {
      beatDone = true;
      tryPart();
    }, 1820);

    // 弱网安全兜底：最长 2.7 秒必掀幕，绝不卡屏
    capTimer = setTimeout(() => {
      beatDone = true;
      homeReady = true;
      tryPart();
    }, 2700);

    siteIntroCtrl = {
      el: intro,
      markHomeReady() {
        homeReady = true;
        tryPart();
      },
      finish,
    };
  }

  /* ============================================================================
     视图 2：本館主页（动态睡猫牌匾 Hero + 精致黑胶音乐吧台 + 最新一条 New！更新 + 《星历》）
     ============================================================================ */
  async function renderMenu() {
    // 并行获取目录与星历云端配置（已缓存时 0ms）
    const [m, calCustom] = await Promise.all([
      ensureMenu(),
      ensureCalendarCustom(),
    ]);
    const allMainSecs = [];
    (m.main || []).forEach(ch => (ch.sections || []).forEach(s => allMainSecs.push({ ...s, chapter_no: ch.chapter_no, chapter_title: ch.chapter_title })));
    const last = getLastRead();
    const firstSec = allMainSecs[0];

    // 锁定最新发布的一节正文（仅限主线 + 已解锁个人章，不含设定；后端严格按首次发布时间 created_at + 自增 ID 锁定，微调旧文不改变）
    const recentPool = [];
    allMainSecs.forEach(s => recentPool.push({
      id: Number(s.id) || 0,
      cat: '主线',
      title: s.section_title || s.title,
      sub: chapterLabel(s.chapter_no, s.chapter_title),
    }));
    (m.personal || []).forEach(p => {
      if (Number(p.locked)) return;
      recentPool.push({
        id: Number(p.id) || 0,
        cat: '人物',
        title: p.title,
        sub: p.character_name || '个人章',
      });
    });
    const pinnedId = Number(m.latest_story_id) || 0;
    recentPool.sort((a, b) => b.id - a.id);
    const latestItem = (pinnedId ? recentPool.find(x => x.id === pinnedId) : null) || recentPool[0] || null;

    const html = `
      <div class="jp-page">
        <!-- 全幅海边咖啡馆窗景 Hero（动态睡猫 Logo 牌匾 + 右侧抽签槽与续读卡） -->
        <section class="cafe-hero stagger" style="--i:0">
          <div class="cafe-hero-bg"></div>
          <div class="cafe-hero-scrim"></div>
          <div class="hero-main is-logo-hero">
            <span class="hero-greeting"><span class="logo-mark-icon greet-cat" aria-hidden="true"></span>${esc(greetingByHour())}</span>
            <div class="hero-motion-logo" role="img" aria-label="Daydream Café · 白日梦咖啡馆"></div>
          </div>

          <div class="hero-right-col">
            <div class="hero-omikuji-slot" id="heroOmikujiSlot"></div>
            ${last ? `
              <a class="hero-resume-card" href="#/read/${last.id}">
                <span class="hrc-label">栞 · 继续上次阅读</span>
                <span class="hrc-title">${esc(last.title)}</span>
                <span class="hrc-sub">${esc(last.sub)} · 点此接着读 →</span>
              </a>
            ` : (firstSec ? `
              <a class="hero-resume-card" href="#/read/${firstSec.id}">
                <span class="hrc-label">栞 · 从第一页开始</span>
                <span class="hrc-title">${esc(firstSec.section_title || firstSec.title)}</span>
                <span class="hrc-sub">${esc(chapterLabel(firstSec.chapter_no, firstSec.chapter_title))} · ${esc(firstSec.chapter_title)} →</span>
              </a>
            ` : '')}
          </div>
        </section>

        <!-- 慢节奏咖啡馆双栏对页：左栏「黑胶音乐吧台 + 最新更新」 × 右栏「《星历》手账」 -->
        <div class="shelf-bento">
          <div class="home-counter-col">
            <!-- 左上：精致黑胶音乐吧台（与顶栏「柒乃的八音盒」实时联动） -->
            <section class="jp-card vinyl-bar-card stagger" id="homeVinylBar" style="--i:1" aria-label="黑胶音乐吧台">
              <div class="vbc-head">
                <div class="vbc-brand">
                  <span class="vbc-lamp" id="hmLamp" aria-hidden="true"></span>
                  <span class="vbc-kicker" id="hmStatus">STANDBY · 音乐吧台</span>
                  <span class="vbc-album-tag" id="hmAlbumTag" hidden></span>
                </div>
                <button type="button" class="vbc-all-btn" id="hmOpenDrawer">全部曲目 ↗</button>
              </div>

              <div class="vbc-stage">
                <div class="vbc-turntable" id="hmTurntable" role="button" tabindex="0" title="点击播放 / 暂停黑胶" aria-label="播放或暂停音乐">
                  <div class="vbc-platter">
                    <div class="vbc-vinyl">
                      <span class="vbc-grooves" aria-hidden="true"></span>
                      <span class="vbc-sheen" aria-hidden="true"></span>
                      <div class="vbc-label">
                        <span class="vbc-cat" aria-hidden="true"></span>
                      </div>
                    </div>
                  </div>
                  <div class="vbc-arm-pivot" aria-hidden="true">
                    <span class="vbc-arm"></span>
                  </div>
                </div>

                <div class="vbc-deck">
                  <div class="vbc-track-info">
                    <div class="vbc-title" id="hmTitle">点播一首海风旋律</div>
                    <div class="vbc-artist" id="hmArtist">Daydream Café BGM</div>
                  </div>

                  <div class="vbc-progress-box">
                    <input type="range" class="vbc-seek" id="hmSeek" min="0" max="100" value="0" aria-label="播放进度">
                    <div class="vbc-times">
                      <span id="hmCur">0:00</span>
                      <span id="hmDur">0:00</span>
                    </div>
                  </div>

                  <div class="vbc-controls">
                    <button type="button" class="vbc-btn" id="hmPrev" title="上一首" aria-label="上一首">⏮</button>
                    <button type="button" class="vbc-btn is-play" id="hmPlay" title="播放 / 暂停" aria-label="播放或暂停">▶</button>
                    <button type="button" class="vbc-btn" id="hmNext" title="下一首" aria-label="下一首">⏭</button>
                    <button type="button" class="vbc-mode" id="hmMode" title="切换播放模式（列表循环 / 单曲循环 / 随机）">循环</button>
                    <div class="vbc-vol-wrap">
                      <button type="button" class="vbc-mute" id="hmMute" title="静音 / 取消静音" aria-label="音量静音切换">🔊</button>
                      <input type="range" class="vbc-vol" id="hmVol" min="0" max="100" value="78" aria-label="音量">
                    </div>
                  </div>
                </div>
              </div>

              <!-- 底部双态视窗：实时音频频谱 / LRC 滚动歌词 -->
              <div class="vbc-deck-foot" id="hmDeckFoot">
                <div class="vbc-spec-wrap" id="hmSpecWrap">
                  <canvas class="vbc-spec-canvas" id="hmSpecCanvas" aria-hidden="true"></canvas>
                </div>
                <div class="vbc-lrc-wrap" id="hmLrcWrap" hidden>
                  <button type="button" class="vbc-lrc-line is-cur" id="hmLrcCur" data-lrc-sec=""></button>
                  <button type="button" class="vbc-lrc-line is-next" id="hmLrcNext" data-lrc-sec=""></button>
                </div>
                <button type="button" class="vbc-deck-switch" id="hmDeckSwitch" hidden title="切换歌词 / 实时频谱">频谱</button>
              </div>
            </section>

            <!-- 左下：最近更新（精简保留最新一条，附 New！标） -->
            <section class="jp-card home-journal-card stagger" style="--i:2">
              <div class="hj-block">
                <div class="hj-head">
                  <h3>最近更新 <span class="hj-en">RECENT</span></h3>
                  <a class="card-more" href="#/main">全部章节 →</a>
                </div>
                <div class="hj-recent-list">
                  ${latestItem ? `
                    <a class="hj-recent-row is-latest" href="#/read/${latestItem.id}">
                      <span class="hj-new-badge">New！</span>
                      <span class="hj-cat-pill">${esc(latestItem.cat)}</span>
                      <span class="hj-recent-title">${esc(latestItem.title)}</span>
                      <span class="hj-recent-sub">${esc(latestItem.sub)}</span>
                      <span class="hj-recent-go" aria-hidden="true">→</span>
                    </a>
                  ` : '<div class="hj-empty">新章节正在手冲中…</div>'}
                </div>
              </div>
            </section>
          </div>

          <!-- 右栏：《星历》无格线和纸手账月历 -->
          <section class="jp-card star-cal-card stagger" id="starCalendarMount" style="--i:3"></section>
        </div>
      </div>
    `;

    const calArticles = [
      ...allMainSecs.map(s => ({ id: s.id, title: s.section_title || s.title, cat: '主线' })),
      ...(m.settings || []).map(s => ({ id: s.id, title: s.title, cat: '设定' })),
    ];

    return {
      html,
      navKey: 'menu',
      bind() {
        const calHost = document.getElementById('starCalendarMount');

        let calInst = null;
        if (calHost && window.StarCalendar) {
          calInst = window.StarCalendar.mount(calHost, {
            isPreview: false,
            customData: calCustom || null,
            allArticles: calArticles,
            playSfx,
          });
        }

        // 绑定「黑胶音乐吧台」与全局八音盒双向同步（含实时 FFT 频谱 & LRC 滚动歌词）
        let unsubMusic = null;
        let specRaf = 0;
        if (musicCtrl) {
          const barEl = document.getElementById('homeVinylBar');
          const tableEl = document.getElementById('hmTurntable');
          const lampEl = document.getElementById('hmLamp');
          const statusEl = document.getElementById('hmStatus');
          const albumTagEl = document.getElementById('hmAlbumTag');
          const titleEl = document.getElementById('hmTitle');
          const artistEl = document.getElementById('hmArtist');
          const seekEl = document.getElementById('hmSeek');
          const curEl = document.getElementById('hmCur');
          const durEl = document.getElementById('hmDur');
          const playBtn = document.getElementById('hmPlay');
          const prevBtn = document.getElementById('hmPrev');
          const nextBtn = document.getElementById('hmNext');
          const modeBtn = document.getElementById('hmMode');
          const muteBtn = document.getElementById('hmMute');
          const volEl = document.getElementById('hmVol');
          const openBtn = document.getElementById('hmOpenDrawer');
          const specWrap = document.getElementById('hmSpecWrap');
          const specCanvas = document.getElementById('hmSpecCanvas');
          const lrcWrap = document.getElementById('hmLrcWrap');
          const lrcCur = document.getElementById('hmLrcCur');
          const lrcNext = document.getElementById('hmLrcNext');
          const deckSwitch = document.getElementById('hmDeckSwitch');

          // 若当前曲目有歌词默认显示歌词，用户点「频谱/词」可手动切
          let preferSpectrum = false;
          let lastTrackId = null;
          let lastLrcSig = '';
          let latestSnap = null;
          const BAR_COUNT = 34;
          const barSmooth = new Float32Array(BAR_COUNT);
          const barPeaks = new Float32Array(BAR_COUNT);
          const rawBars = new Float32Array(BAR_COUNT);

          const paintDeckMode = (s) => {
            if (!s) return;
            const showLyrics = !!(s.hasLyrics && !preferSpectrum);
            if (specWrap) specWrap.hidden = showLyrics;
            if (lrcWrap) lrcWrap.hidden = !showLyrics;
            if (deckSwitch) {
              deckSwitch.hidden = !s.hasLyrics;
              deckSwitch.textContent = showLyrics ? '频谱' : '词';
              deckSwitch.title = showLyrics ? '切换为实时音频频谱' : '切换回同步歌词';
            }
            if (showLyrics && lrcCur && lrcNext) {
              const lines = s.lrcLines || [];
              const idx = typeof s.activeLrcIdx === 'number' ? s.activeLrcIdx : -1;
              const curLine = idx >= 0 ? lines[idx] : (lines[0] || null);
              const nextLine = idx >= 0 ? (lines[idx + 1] || null) : (lines[1] || null);
              const sig = `${s.curIdx}|${idx}|${curLine ? curLine.text : ''}|${nextLine ? nextLine.text : ''}`;
              if (sig !== lastLrcSig) {
                lastLrcSig = sig;
                lrcCur.textContent = curLine ? curLine.text : '♪ 间奏中…';
                lrcCur.dataset.lrcSec = (curLine && curLine.t != null) ? String(curLine.t) : '';
                lrcCur.classList.remove('is-pop');
                void lrcCur.offsetWidth;
                lrcCur.classList.add('is-pop');
                lrcNext.textContent = nextLine ? nextLine.text : (s.playing ? '♪ …' : '轻触唱盘继续聆听');
                lrcNext.dataset.lrcSec = (nextLine && nextLine.t != null) ? String(nextLine.t) : '';
              }
            }
          };

          const drawSpectrum = (ts) => {
            specRaf = requestAnimationFrame(drawSpectrum);
            if (!specCanvas || !specWrap || specWrap.hidden) return;
            const rect = specCanvas.getBoundingClientRect();
            if (rect.width < 10 || rect.height < 10) return;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const cw = Math.round(rect.width * dpr);
            const ch = Math.round(rect.height * dpr);
            if (specCanvas.width !== cw || specCanvas.height !== ch) {
              specCanvas.width = cw;
              specCanvas.height = ch;
            }
            const ctx = specCanvas.getContext('2d');
            if (!ctx) return;
            ctx.clearRect(0, 0, cw, ch);

            const playing = !!(latestSnap && latestSnap.playing);
            musicCtrl.getSpectrum(rawBars);
            const mood = document.documentElement.getAttribute('data-mood') || 'morning';
            const isNight = mood === 'night';
            const isDusk = mood === 'dusk';

            const baseY = ch * 0.72;
            const maxBarH = ch * 0.62;
            const padX = 6 * dpr;
            const usableW = cw - padX * 2;
            const step = usableW / BAR_COUNT;
            const barW = Math.max(2 * dpr, step * 0.56);

            // 细海平线基线
            ctx.fillStyle = isNight ? 'rgba(224, 180, 114, 0.16)' : 'rgba(176, 120, 62, 0.16)';
            ctx.fillRect(padX, baseY, usableW, Math.max(1, dpr * 0.8));

            const grad = ctx.createLinearGradient(0, baseY - maxBarH, 0, baseY);
            if (isNight) {
              grad.addColorStop(0, '#ffe8b8');
              grad.addColorStop(0.55, '#e0b472');
              grad.addColorStop(1, 'rgba(116, 180, 216, 0.55)');
            } else if (isDusk) {
              grad.addColorStop(0, '#e58e52');
              grad.addColorStop(0.6, '#c86a3a');
              grad.addColorStop(1, 'rgba(181, 101, 59, 0.42)');
            } else {
              grad.addColorStop(0, '#df9a49');
              grad.addColorStop(0.55, '#be7634');
              grad.addColorStop(1, 'rgba(181, 40, 44, 0.35)');
            }

            const reflGrad = ctx.createLinearGradient(0, baseY, 0, ch);
            reflGrad.addColorStop(0, isNight ? 'rgba(224, 180, 114, 0.24)' : 'rgba(192, 126, 58, 0.22)');
            reflGrad.addColorStop(1, 'rgba(224, 180, 114, 0)');

            for (let i = 0; i < BAR_COUNT; i++) {
              let target = rawBars[i];
              if (!playing) {
                const wave = 0.055 + 0.035 * Math.sin(ts * 0.0022 + i * 0.36);
                target = wave;
              }
              const rise = target > barSmooth[i] ? 0.38 : 0.16;
              barSmooth[i] += (target - barSmooth[i]) * rise;
              if (barSmooth[i] > barPeaks[i]) barPeaks[i] = barSmooth[i];
              else barPeaks[i] = Math.max(barSmooth[i], barPeaks[i] - 0.008);

              const h = Math.max(2 * dpr, barSmooth[i] * maxBarH);
              const x = padX + i * step + (step - barW) * 0.5;
              const r = Math.min(barW * 0.5, 2.5 * dpr);

              // 主频谱柱
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.roundRect ? ctx.roundRect(x, baseY - h, barW, h, [r, r, 0, 0]) : ctx.rect(x, baseY - h, barW, h);
              ctx.fill();

              // 玻璃台面轻倒影
              const rh = h * 0.34;
              ctx.fillStyle = reflGrad;
              ctx.fillRect(x, baseY + dpr, barW, rh);

              // 漂浮峰点（播放中呈现）
              if (playing && barPeaks[i] > 0.16) {
                const py = baseY - barPeaks[i] * maxBarH - 2.5 * dpr;
                ctx.fillStyle = isNight ? 'rgba(255, 240, 200, 0.78)' : 'rgba(202, 120, 48, 0.72)';
                ctx.fillRect(x, py, barW, Math.max(1.5, 1.5 * dpr));
              }
            }
          };

          const syncBar = s => {
            if (!barEl) return;
            latestSnap = s;
            const curTrack = s.tracks[s.curIdx];
            const tid = curTrack ? curTrack.id : null;
            if (tid !== lastTrackId) {
              lastTrackId = tid;
              preferSpectrum = false;
            }
            barEl.classList.toggle('is-playing', s.playing);
            barEl.classList.toggle('is-buffering', s.buffering);
            if (lampEl) lampEl.classList.toggle('is-on', s.playing || s.buffering);
            if (statusEl) {
              statusEl.textContent = s.buffering
                ? 'BUFFERING · 正在落针…'
                : (s.playing ? 'ON AIR · 正在播放' : 'STANDBY · 音乐吧台');
            }
            if (albumTagEl) {
              if (s.curAlbumName) {
                albumTagEl.textContent = s.curAlbumName;
                albumTagEl.hidden = false;
              } else {
                albumTagEl.hidden = true;
              }
            }
            if (titleEl) {
              titleEl.textContent = curTrack ? curTrack.title : (s.tracks.length ? s.tracks[0].title : '等待点播一首海风旋律');
            }
            if (artistEl) {
              artistEl.textContent = s.buffering
                ? '正在缓冲海风旋律…'
                : (curTrack ? (curTrack.artist || '白日梦咖啡馆') : (s.tracks.length ? (s.tracks[0].artist || 'Daydream Café BGM') : 'Daydream Café BGM'));
            }
            if (playBtn) {
              playBtn.classList.toggle('is-buffering', s.buffering);
              playBtn.innerHTML = s.buffering ? '<span class="md-spin" aria-label="缓冲中"></span>' : (s.playing ? '⏸' : '▶');
            }
            if (modeBtn) {
              modeBtn.textContent = s.modeLabel || (s.shuffle ? '随机' : '循环');
              modeBtn.dataset.mode = s.playMode || 'list';
            }
            if (muteBtn) muteBtn.textContent = (s.muted || s.volume <= 0.01) ? '🔇' : (s.volume < 0.45 ? '🔉' : '🔊');
            if (volEl && document.activeElement !== volEl) {
              volEl.value = String(Math.round((s.muted ? 0 : s.volume) * 100));
            }
            if (curEl) curEl.textContent = s.curText;
            if (durEl) durEl.textContent = s.durText;
            if (seekEl && document.activeElement !== seekEl) seekEl.value = String(s.seekVal);
            paintDeckMode(s);
          };

          const handleToggle = () => { musicCtrl.togglePlay(); };
          if (playBtn) playBtn.addEventListener('click', handleToggle);
          if (tableEl) {
            tableEl.addEventListener('click', handleToggle);
            tableEl.addEventListener('keydown', e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleToggle(); }
            });
          }
          if (prevBtn) prevBtn.addEventListener('click', () => musicCtrl.prev());
          if (nextBtn) nextBtn.addEventListener('click', () => musicCtrl.next());
          if (modeBtn) modeBtn.addEventListener('click', () => musicCtrl.toggleShuffle());
          if (muteBtn) muteBtn.addEventListener('click', () => musicCtrl.toggleMute());
          if (volEl) volEl.addEventListener('input', () => musicCtrl.setVolume(Number(volEl.value) / 100));
          if (openBtn) openBtn.addEventListener('click', () => musicCtrl.openDrawer());
          if (seekEl) seekEl.addEventListener('input', () => musicCtrl.seekPct(Number(seekEl.value)));
          if (deckSwitch) {
            deckSwitch.addEventListener('click', () => {
              preferSpectrum = !preferSpectrum;
              paintDeckMode(latestSnap);
            });
          }
          [lrcCur, lrcNext].forEach(btn => {
            if (!btn) return;
            btn.addEventListener('click', () => {
              const sec = Number(btn.dataset.lrcSec);
              if (btn.dataset.lrcSec !== '' && Number.isFinite(sec)) musicCtrl.seekToSec(sec);
            });
          });

          unsubMusic = musicCtrl.subscribe(syncBar);
          musicCtrl.ensureLoaded();
          specRaf = requestAnimationFrame(drawSpectrum);
        }

        if (window.CafeFestival && window.CafeFestival.refreshDecor) {
          window.CafeFestival.refreshDecor();
        }

        state._cleanup = () => {
          if (calInst && calInst.destroy) calInst.destroy();
          if (unsubMusic) unsubMusic();
          if (specRaf) cancelAnimationFrame(specRaf);
        };
      },
    };
  }

  function isPrologueChapter(no, title) {
    const n = Number(no);
    if (!Number.isFinite(n) || n <= 0) return true;
    return /^\s*(序章|序言|序幕|序曲|楔子|引子|前言)/.test(String(title || ''));
  }

  /* ============================================================================
     视图 3：主线目录（方案 A · 手风琴书签廊 · 原地横展小节 · 无摘录极简卡片）
     ============================================================================ */
  async function renderMain(filterCh) {
    const m = await ensureMenu();
    const allChapters = m.main || [];
    const totalSecs = allChapters.reduce((acc, ch) => acc + (ch.sections || []).length, 0);
    const totalRead = allChapters.reduce((acc, ch) => acc + (ch.sections || []).filter(s => isRead(s.id)).length, 0);

    // 默认全部收起；仅当路由明确指定某章（#/main/1）时才展开该章
    let initialCh = '';
    if (filterCh != null && filterCh !== '') {
      const hit = allChapters.find(c => String(c.chapter_no) === String(filterCh));
      if (hit) initialCh = String(hit.chapter_no);
    }

    const html = `
      <div class="jp-page">
        <div class="jp-crumb"><a href="#/menu">主页</a> / 主线故事</div>
        <div class="jp-section-head">
          <div class="jsh-left">
            <span class="jsh-jp">MAIN STORY · メインストーリー</span>
            <h1>主线故事</h1>
          </div>
          ${totalSecs ? `<span class="bm-total-pill">已读 <b>${totalRead}</b> / ${totalSecs} 节</span>` : ''}
        </div>

        ${allChapters.length ? `
          <div class="bm-corridor" id="bmCorridor" role="region" aria-label="主线章节书签廊">
            ${allChapters.map(ch => {
              const secs = ch.sections || [];
              const readCnt = secs.filter(s => isRead(s.id)).length;
              const allRead = secs.length > 0 && readCnt === secs.length;
              const isPro = isPrologueChapter(ch.chapter_no, ch.chapter_title);
              const isOpen = initialCh !== '' && String(ch.chapter_no) === initialCh;
              const chLab = chapterLabel(ch.chapter_no, ch.chapter_title);
              return `
                <article class="bm-item${isPro ? ' is-prologue' : ''}${isOpen ? ' is-open' : ''}" data-ch="${esc(ch.chapter_no)}">
                  <button type="button" class="bm-spine" aria-expanded="${isOpen ? 'true' : 'false'}" aria-controls="bmDrawer-${esc(ch.chapter_no)}">
                    ${isPro ? '<span class="prologue-bg" aria-hidden="true"></span>' : ''}
                    <span class="bm-ribbon" aria-hidden="true"></span>
                    <span class="bm-hole" aria-hidden="true"></span>
                    <div class="bm-spine-text">
                      <span class="bm-ch-no">${esc(chLab)}</span>
                      <span class="bm-ch-title">${esc(ch.chapter_title)}</span>
                    </div>
                    <div class="bm-spine-foot">
                      ${allRead
                        ? '<span class="bm-seal-done" title="全卷已读">済</span>'
                        : `<span class="bm-prog">${readCnt}/${secs.length}</span>`}
                      <span class="bm-chevron" aria-hidden="true">›</span>
                    </div>
                  </button>

                  <div class="bm-drawer" id="bmDrawer-${esc(ch.chapter_no)}" aria-hidden="${isOpen ? 'false' : 'true'}">
                    <div class="bm-drawer-inner">
                      <div class="bm-drawer-head">
                        <div class="bm-dh-left">
                          <span class="bm-dh-no">${esc(chLab)}</span>
                          <h2 class="bm-dh-title">${esc(ch.chapter_title)}</h2>
                          <span class="bm-dh-meta">共 ${secs.length} 节</span>
                          ${allRead ? '<span class="stamp-read">済 全卷已读</span>' : ''}
                        </div>
                        <div class="bm-rail-nav" hidden>
                          <button type="button" class="bm-rail-btn" data-dir="-1" aria-label="向左浏览小节">‹</button>
                          <button type="button" class="bm-rail-btn" data-dir="1" aria-label="向右浏览小节">›</button>
                        </div>
                      </div>

                      <div class="bm-sec-rail${secs.length <= 3 ? ' is-single-row' : ''}">
                        ${secs.length ? secs.map(s => {
                          const read = isRead(s.id);
                          return `
                            <a class="bm-sec-card${isPro ? ' is-prologue-sec' : ''}${read ? ' is-read' : ''}" href="#/read/${s.id}">
                              ${isPro ? '<span class="prologue-sec-crack" aria-hidden="true"></span>' : ''}
                              <div class="bm-sec-top">
                                <span class="bm-sec-no">第 ${String(s.section_no || 1).padStart(2, '0')} 节</span>
                                ${read ? '<span class="stamp-read">済</span>' : ''}
                              </div>
                              <h3 class="bm-sec-title">${esc(s.section_title || s.title)}</h3>
                              <div class="bm-sec-foot">
                                <span class="bm-sec-go" aria-hidden="true">→</span>
                              </div>
                            </a>
                          `;
                        }).join('') : '<div class="bm-empty-sec">本卷小节整理中…</div>'}
                      </div>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        ` : '<div class="jp-card"><p style="margin:0;color:var(--ink-3)">暂无主线章节。</p></div>'}
      </div>
    `;

    return {
      html,
      navKey: 'main',
      bind() {
        const corridor = document.getElementById('bmCorridor');
        if (!corridor) return;

        const syncRailNav = item => {
          if (!item) return;
          const rail = item.querySelector('.bm-sec-rail');
          const nav = item.querySelector('.bm-rail-nav');
          if (!rail || !nav) return;
          const overflow = rail.scrollWidth - rail.clientWidth > 12;
          nav.hidden = !overflow;
        };

        const setOpenItem = (targetItem, shouldPlaySfx) => {
          const wasOpen = targetItem && targetItem.classList.contains('is-open');
          corridor.querySelectorAll('.bm-item').forEach(it => {
            const on = !wasOpen && it === targetItem;
            it.classList.toggle('is-open', on);
            const sp = it.querySelector('.bm-spine');
            const dr = it.querySelector('.bm-drawer');
            if (sp) sp.setAttribute('aria-expanded', on ? 'true' : 'false');
            if (dr) dr.setAttribute('aria-hidden', on ? 'false' : 'true');
          });
          if (shouldPlaySfx) playSfx('pageTurn');
          if (!wasOpen && targetItem) {
            setTimeout(() => {
              syncRailNav(targetItem);
              if (targetItem.scrollIntoView) {
                targetItem.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
              }
            }, 340);
          }
        };

        corridor.addEventListener('click', e => {
          const navBtn = e.target.closest('.bm-rail-btn');
          if (navBtn) {
            const item = navBtn.closest('.bm-item');
            const rail = item && item.querySelector('.bm-sec-rail');
            if (rail) {
              const dir = Number(navBtn.getAttribute('data-dir')) || 1;
              rail.scrollBy({ left: dir * Math.max(220, rail.clientWidth * 0.72), behavior: 'smooth' });
            }
            return;
          }
          const spine = e.target.closest('.bm-spine');
          if (spine) {
            const item = spine.closest('.bm-item');
            if (item) setOpenItem(item, true);
          }
        });

        // 桌面端在可横滚的小节轨道上，垂直滚轮自动顺滑转为横向滚动
        corridor.querySelectorAll('.bm-sec-rail').forEach(rail => {
          rail.addEventListener('wheel', e => {
            if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
            const max = rail.scrollWidth - rail.clientWidth;
            if (max <= 8) return;
            const atStart = rail.scrollLeft <= 1 && e.deltaY < 0;
            const atEnd = rail.scrollLeft >= max - 1 && e.deltaY > 0;
            if (atStart || atEnd) return;
            e.preventDefault();
            rail.scrollLeft += e.deltaY;
          }, { passive: false });
        });

        const activeOpen = corridor.querySelector('.bm-item.is-open');
        if (activeOpen) {
          requestAnimationFrame(() => {
            syncRailNav(activeOpen);
            if (filterCh != null && filterCh !== '' && activeOpen.scrollIntoView) {
              activeOpen.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
            }
          });
        }
        const onResize = () => {
          const cur = corridor.querySelector('.bm-item.is-open');
          if (cur) syncRailNav(cur);
        };
        window.addEventListener('resize', onResize);
        state._cleanup = () => window.removeEventListener('resize', onResize);
      },
    };
  }

  /* ============================================================================
     视图 4：文库本阅读器（横/竖排切换 + 悬浮书签工具条 + 本章目录抽屉 + 评论）
     ============================================================================ */
  async function renderRead(id) {
    const [article, m] = await Promise.all([
      getArticle(id).catch(() => null),
      ensureMenu(),
    ]);
    if (!article) {
      return { html: `<div class="jp-page"><div class="jp-card"><h2>文章不存在或已锁定</h2><p><a class="card-more" href="#/menu">← 返回书架</a></p></div></div>` };
    }

    markRead(article.id);
    rememberLastRead(article);

    // 计算上下篇与本章目录
    let prev = null, next = null, tocItems = [], tocTitle = '本章目录';
    if (article.category === 'main' && m.main) {
      const flat = [];
      m.main.forEach(ch => (ch.sections || []).forEach(s => flat.push(s)));
      const idx = flat.findIndex(x => Number(x.id) === Number(article.id));
      if (idx > 0) prev = flat[idx - 1];
      if (idx >= 0 && idx < flat.length - 1) next = flat[idx + 1];
      const curCh = m.main.find(c => Number(c.chapter_no) === Number(article.chapter_no));
      if (curCh) {
        tocTitle = `${chapterLabel(curCh.chapter_no, curCh.chapter_title)} · ${curCh.chapter_title}`;
        tocItems = curCh.sections || [];
      }
    } else if (article.category === 'personal' && m.personal) {
      const idx = m.personal.findIndex(x => Number(x.id) === Number(article.id));
      if (idx > 0) prev = m.personal[idx - 1];
      if (idx >= 0 && idx < m.personal.length - 1) next = m.personal[idx + 1];
      tocTitle = '个人章目录';
      tocItems = m.personal;
    }

    const heading = article.category === 'main' ? (article.section_title || article.title) : article.title;
    const kicker = article.category === 'main'
      ? `${chapterLabel(article.chapter_no, article.chapter_title)} · ${article.chapter_title || ''}`
      : (article.category === 'personal' ? '个人章 · 読み切り' : `世界观辞典 · ${article.chapter_title || '设定'}`);
    const charsCount = String(article.content || '').replace(/<[^>]+>/g, '').replace(/\s+/g, '').length;

    // 回到非设定正文页时，清理已失效的互链返回来源
    if (article.category !== 'settings') state.wikiBack = null;

    const wikiBackHtml = (article.category === 'settings' && state.wikiBack)
      ? `<a class="wiki-return-pill" id="wikiReturnBtn" href="#/read/${state.wikiBack.id}">← 回到《${esc(state.wikiBack.title)}》</a>`
      : '';

    const html = `
      <div class="jp-page">
        <div class="reader-layout">
          <div class="jp-crumb">
            <a href="#/menu">主页</a> /
            <a href="#/${article.category === 'main' ? 'main' : article.category}">${article.category === 'main' ? '主线故事' : (article.category === 'personal' ? '个人章' : '世界观辞典')}</a> /
            <span>${esc(heading)}</span>
          </div>

          <article class="reader-sheet">
            ${wikiBackHtml}
            <header class="reader-head">
              <span class="rh-kicker">${esc(kicker)}</span>
              <h1>${esc(heading)}</h1>
              <div class="rh-meta">
                <span>更新于 ${esc(fmtTime(article.updated_at || article.created_at))}</span>
              </div>
            </header>

            <div class="reader-prose" id="readerProse">
              ${article.content || ''}
            </div>

            <footer class="reader-nav-foot">
              ${prev
                ? `<a class="rnf-btn" href="#/read/${prev.id}">← 上一篇：${esc(prev.section_title || prev.title)}</a>`
                : `<span></span>`}
              <a class="rnf-btn" href="#/${article.category === 'main' ? 'main' : article.category}">回到目录</a>
              ${next
                ? `<a class="rnf-btn is-next" href="#/read/${next.id}">下一篇：${esc(next.section_title || next.title)} →</a>`
                : `<span></span>`}
            </footer>
          </article>

          <section class="comments-panel" id="commentsPanel">
            <div class="card-head">
              <h2>读者批注与留言 <span class="ch-jp">COMMENTS</span></h2>
              <span id="commentTotal" style="font-size:12.5px;color:var(--ink-3)">加载中…</span>
            </div>
            <div id="commentsBody"></div>
          </section>
        </div>
      </div>
    `;

    const portalHtml = `
      <!-- 右侧悬浮书签工具条（挂载在 #readerPortal 脱离 .jp-page 动画容器） -->
      <div class="reader-dock" role="toolbar" aria-label="阅读工具">
        <button class="rd-btn" id="rdSetBtn" type="button" title="排版与时光配色">Aa</button>
        ${tocItems.length ? '<button class="rd-btn" id="rdTocBtn" type="button" title="本章目录">目</button>' : ''}
        <button class="rd-btn" id="rdTopBtn" type="button" title="回到顶部">↑</button>
      </div>

      <!-- 阅读设置弹出面板 -->
      <div class="reader-popover" id="readerPopover">
        <div class="rp-row">
          <span class="rp-label">字号</span>
          <div class="rp-seg">
            <button type="button" data-font-step="-1">A-</button>
            <button type="button" data-font-step="reset">标准</button>
            <button type="button" data-font-step="1">A+</button>
          </div>
        </div>
        <div class="rp-row">
          <span class="rp-label">行距</span>
          <div class="rp-seg">
            <button type="button" data-lead-btn="compact">紧凑</button>
            <button type="button" data-lead-btn="normal">舒适</button>
            <button type="button" data-lead-btn="airy">疏朗</button>
          </div>
        </div>
        <div class="rp-row">
          <span class="rp-label">时光纸色</span>
          <div class="rp-seg">
            <button type="button" data-mood-btn="morning">朝</button>
            <button type="button" data-mood-btn="dusk">夕</button>
            <button type="button" data-mood-btn="night">夜</button>
          </div>
        </div>
      </div>

      <!-- 本章目录滑出抽屉 + 遮罩 -->
      <div class="toc-backdrop" id="tocBackdrop"></div>
      <aside class="toc-drawer" id="tocDrawer" aria-hidden="true">
        <div class="toc-head">
          <strong style="font-family:var(--font-serif)">${esc(tocTitle)}</strong>
          <button class="md-close" id="tocClose" type="button" aria-label="关闭目录">✕</button>
        </div>
        <div class="toc-list">
          ${tocItems.map(it => `
            <a class="toc-item${Number(it.id) === Number(article.id) ? ' is-cur' : ''}" href="#/read/${it.id}">
              <span>${esc(it.section_title || it.title)}</span>
              ${Number(it.id) === Number(article.id) ? '<span style="font-size:11px">在读</span>' : (isRead(it.id) ? '<span class="stamp-read">済</span>' : '')}
            </a>
          `).join('')}
        </div>
      </aside>

      <!-- 互链设定批注浮窗（原文内纯文本速览，零图片延迟，窗内禁止嵌套互链） -->
      <div class="wiki-modal-wrap" id="wikiModalWrap" role="dialog" aria-modal="true" aria-labelledby="wikiModalTitle" aria-hidden="true">
        <div class="wiki-modal-backdrop" id="wikiModalBackdrop"></div>
        <div class="wiki-modal-card">
          <div class="wiki-modal-head">
            <div class="wiki-modal-title-group">
              <span class="wiki-modal-kicker" id="wikiModalKicker">世界观辞典</span>
              <h3 class="wiki-modal-title" id="wikiModalTitle">辞典速览</h3>
            </div>
            <button class="md-close" id="wikiModalClose" type="button" aria-label="关闭设定浮窗">✕</button>
          </div>
          <div class="wiki-modal-body" id="wikiModalBody"></div>
          <div class="wiki-modal-foot">
            <span class="wiki-modal-meta" id="wikiModalMeta"></span>
            <div class="wiki-modal-actions">
              <a class="wiki-modal-btn" id="wikiModalFullBtn" href="#/settings" hidden>前往完整辞典页 →</a>
              <button type="button" class="wiki-modal-btn is-primary" id="wikiModalOk">继续阅读</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const navCategory = article.category === 'settings' ? 'settings' : (article.category === 'personal' ? 'personal' : 'main');

    return {
      html,
      navKey: navCategory,
      bind() {
        const portal = document.getElementById('readerPortal');
        if (portal) portal.innerHTML = portalHtml;

        const bar = document.getElementById('readProgressBar');
        const fill = document.getElementById('readProgressFill');
        if (bar) bar.classList.add('is-on');

        const onScroll = () => {
          const docH = document.documentElement.scrollHeight - window.innerHeight;
          const p = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
          if (fill) fill.style.width = p.toFixed(1) + '%';
        };
        let readerDisposed = false;
        let prefetchTimer = null;

        const onKey = (e) => {
          if (e.key === 'Escape') {
            const wm = document.getElementById('wikiModalWrap');
            if (wm && wm.classList.contains('is-open')) {
              closeWikiModal();
              return;
            }
            const d = document.getElementById('tocDrawer');
            const bd = document.getElementById('tocBackdrop');
            const p = document.getElementById('readerPopover');
            if (d) { d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true'); }
            if (bd) bd.classList.remove('is-open');
            if (p) p.classList.remove('is-open');
          }
        };

        // 互链设定批注浮窗控制（纯文本 0ms 速览，不拉配图、不离页、不丢进度、窗内禁嵌套）
        const wikiModalWrap = document.getElementById('wikiModalWrap');
        const wikiModalBackdrop = document.getElementById('wikiModalBackdrop');
        const wikiModalClose = document.getElementById('wikiModalClose');
        const wikiModalOk = document.getElementById('wikiModalOk');
        const wikiModalKicker = document.getElementById('wikiModalKicker');
        const wikiModalTitle = document.getElementById('wikiModalTitle');
        const wikiModalBody = document.getElementById('wikiModalBody');
        const wikiModalMeta = document.getElementById('wikiModalMeta');
        const wikiModalFullBtn = document.getElementById('wikiModalFullBtn');
        let wikiModalSeq = 0;

        function closeWikiModal() {
          wikiModalSeq++;
          if (!wikiModalWrap) return;
          wikiModalWrap.classList.remove('is-open');
          wikiModalWrap.setAttribute('aria-hidden', 'true');
        }

        async function openWikiModal(targetName) {
          if (!wikiModalWrap || !wikiModalBody) return;
          const seq = ++wikiModalSeq;
          const hit = findSettingByName(targetName);
          wikiModalWrap.classList.add('is-open');
          wikiModalWrap.setAttribute('aria-hidden', 'false');
          if (wikiModalFullBtn) wikiModalFullBtn.hidden = true;
          if (wikiModalMeta) wikiModalMeta.textContent = '';

          if (!hit) {
            if (wikiModalKicker) wikiModalKicker.textContent = '世界观辞典 · 暂未收录';
            if (wikiModalTitle) wikiModalTitle.textContent = targetName || '未知词条';
            wikiModalBody.innerHTML = `<div class="wiki-modal-state">词条「${esc(targetName)}」暂未收录到世界观辞典中。</div>`;
            return;
          }

          if (wikiModalKicker) wikiModalKicker.textContent = `世界观辞典 · ${hit.chapter_title || '设定'}`;
          if (wikiModalTitle) wikiModalTitle.textContent = hit.title || targetName;

          if (Number(hit.locked)) {
            playSfx('sealLock');
            wikiModalBody.innerHTML = `
              <div class="wiki-modal-state is-locked">
                <span class="wms-lock-icon" aria-hidden="true">🔒</span>
                <strong>剧透封印中</strong>
                <p>该设定涉及后续剧情，暂未开放，请先继续阅读主线故事。</p>
              </div>
            `;
            if (wikiModalMeta) wikiModalMeta.textContent = '继续推进主线即可解锁';
            return;
          }

          playSfx('paperPeek');
          if (wikiModalFullBtn) {
            wikiModalFullBtn.href = '#/read/' + hit.id;
            wikiModalFullBtn.hidden = false;
          }

          let full = state.articles.get(String(hit.id)) || null;
          if (!full) {
            wikiModalBody.innerHTML = '<div class="wiki-modal-state">正在翻阅辞典笺…</div>';
            try {
              full = await getArticle(hit.id);
            } catch (err) {
              full = null;
            }
          }
          if (seq !== wikiModalSeq || readerDisposed) return;
          if (!full) {
            wikiModalBody.innerHTML = '<div class="wiki-modal-state">词条加载失败，请稍后重试或前往完整辞典页查看。</div>';
            return;
          }

          // 使用惰性 <template> 先剥离配图与嵌套链接，挂载前不触发任何图片网络请求
          const tpl = document.createElement('template');
          tpl.innerHTML = full.content || '<p>暂无正文内容。</p>';
          const imgCount = tpl.content.querySelectorAll('img').length;
          tpl.content.querySelectorAll('figure').forEach(fig => {
            if (fig.querySelector('img, picture, video')) fig.remove();
          });
          tpl.content.querySelectorAll('img, picture, video').forEach(el => el.remove());

          let nestedCount = 0;
          tpl.content.querySelectorAll('a.wiki').forEach(link => {
            nestedCount++;
            const span = document.createElement('span');
            span.className = 'wiki-nested-term';
            while (link.firstChild) span.appendChild(link.firstChild);
            link.replaceWith(span);
          });

          const mProse = document.createElement('div');
          mProse.className = 'wiki-modal-prose';
          mProse.id = 'wikiModalProse';
          mProse.appendChild(tpl.content);
          wikiModalBody.innerHTML = '';
          wikiModalBody.appendChild(mProse);
          wikiModalBody.scrollTop = 0;

          mProse.querySelectorAll('.rc-redact').forEach(el => {
            el.addEventListener('click', () => {
              el.classList.toggle('is-open');
              playSfx('paperPeek');
            });
          });
          enhanceFx(mProse);

          const wChars = (mProse.textContent || '').replace(/\s+/g, '').length;
          if (wikiModalMeta) {
            const partsMeta = [`约 ${wChars.toLocaleString()} 字`];
            if (imgCount > 0) partsMeta.push(`含 ${imgCount} 张配图，点右侧查看完整页`);
            else if (nestedCount > 0) partsMeta.push('窗内互链已折叠防嵌套');
            else partsMeta.push('辞典速览');
            wikiModalMeta.textContent = partsMeta.join(' · ');
          }
        }

        if (wikiModalBackdrop) wikiModalBackdrop.addEventListener('click', closeWikiModal);
        if (wikiModalClose) wikiModalClose.addEventListener('click', closeWikiModal);
        if (wikiModalOk) wikiModalOk.addEventListener('click', closeWikiModal);
        if (wikiModalFullBtn) {
          wikiModalFullBtn.addEventListener('click', () => {
            // 仅在首次离开原文进入设定页时记录出处与滚动位置，避免设定页间跳转覆盖原出处
            if (article.category !== 'settings' || !state.wikiBack) {
              state.wikiBack = { id: article.id, title: heading, scrollY: Math.round(window.scrollY || 0) };
            }
            closeWikiModal();
          });
        }

        const backBtn = document.getElementById('wikiReturnBtn');
        if (backBtn && state.wikiBack) {
          backBtn.addEventListener('click', () => {
            state.pendingScroll = { id: state.wikiBack.id, y: Number(state.wikiBack.scrollY) || 0 };
            state.wikiBack = null;
          });
        }

        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('keydown', onKey);
        onScroll();
        state._cleanup = () => {
          readerDisposed = true;
          if (prefetchTimer) { clearTimeout(prefetchTimer); prefetchTimer = null; }
          window.removeEventListener('scroll', onScroll);
          window.removeEventListener('keydown', onKey);
          if (bar) bar.classList.remove('is-on');
          if (portal) portal.innerHTML = '';
        };

        // 涂黑点击显形 + wiki 互链记录返回出处 + /api/media 线上回退（preview-server 本地内存表为空时）
        const prose = document.getElementById('readerProse');
        if (prose) {
          prose.querySelectorAll('img').forEach(img => {
            img.addEventListener('error', () => {
              const s = img.getAttribute('src') || '';
              if (s.startsWith('/api/media/') && !img.dataset.retried) {
                img.dataset.retried = '1';
                img.src = 'https://daydream7.pages.dev' + s;
              }
            });
          });
          prose.querySelectorAll('.rc-redact').forEach(el => {
            el.addEventListener('click', () => {
              el.classList.toggle('is-open');
              playSfx('paperPeek');
            });
          });
          enhanceFx(prose);
          const prefetchIds = [];
          prose.querySelectorAll('a.wiki').forEach(a => {
            const raw = (a.getAttribute('href') || '').replace(/^#\/wiki\//, '');
            let target = raw;
            try { target = decodeURIComponent(raw); } catch (e) {}
            const hit = findSettingByName(target);
            if (!hit) a.classList.add('is-missing');
            else if (!Number(hit.locked) && Number(hit.id) !== Number(article.id) && !prefetchIds.includes(hit.id)) {
              prefetchIds.push(hit.id);
            }
            a.addEventListener('click', (e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              openWikiModal(target);
            });
          });

          // 空闲时高优先静默预热「下一篇 / 上一篇」+ 本章解锁互链词条纯文本 JSON（不加载配图），实现翻页 0ms 瞬开
          const adjacentIds = [];
          if (next && next.id && Number(next.id) !== Number(article.id)) adjacentIds.push(next.id);
          if (prev && prev.id && Number(prev.id) !== Number(article.id)) adjacentIds.push(prev.id);
          const mergedQueue = [...adjacentIds, ...prefetchIds.filter(id => !adjacentIds.includes(id))].slice(0, 10);
          if (mergedQueue.length) {
            const runPrefetch = async () => {
              for (const pid of mergedQueue) {
                if (readerDisposed) return;
                if (!state.articles.has(String(pid))) {
                  try { await getArticle(pid); } catch (e) {}
                }
              }
            };
            prefetchTimer = setTimeout(() => {
              if (readerDisposed) return;
              if (typeof window.requestIdleCallback === 'function') {
                window.requestIdleCallback(() => { if (!readerDisposed) runPrefetch(); }, { timeout: 1800 });
              } else {
                runPrefetch();
              }
            }, 550);
          }
        }

        // 工具条交互
        const pop = document.getElementById('readerPopover');
        const setBtn = document.getElementById('rdSetBtn');
        const tocBtn = document.getElementById('rdTocBtn');
        const tocDrawer = document.getElementById('tocDrawer');
        const tocBackdrop = document.getElementById('tocBackdrop');
        const tocClose = document.getElementById('tocClose');
        const topBtn = document.getElementById('rdTopBtn');

        const toggleToc = (open) => {
          if (!tocDrawer) return;
          const next = open != null ? open : !tocDrawer.classList.contains('is-open');
          if (next) playSfx('pageTurn');
          tocDrawer.classList.toggle('is-open', next);
          tocDrawer.setAttribute('aria-hidden', String(!next));
          if (tocBackdrop) tocBackdrop.classList.toggle('is-open', next);
        };

        if (setBtn && pop) {
          setBtn.addEventListener('click', () => {
            const on = pop.classList.toggle('is-open');
            setBtn.classList.toggle('is-on', on);
          });
        }
        if (tocBtn) tocBtn.addEventListener('click', () => toggleToc());
        if (tocClose) tocClose.addEventListener('click', () => toggleToc(false));
        if (tocBackdrop) tocBackdrop.addEventListener('click', () => toggleToc(false));
        if (topBtn) {
          topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        }

        // 字号与行距按钮
        document.querySelectorAll('[data-font-step]').forEach(b => {
          b.addEventListener('click', () => {
            const cur = Number(document.documentElement.getAttribute('data-font') || 2);
            const step = b.getAttribute('data-font-step');
            applyFont(step === 'reset' ? 2 : cur + Number(step));
          });
        });
        document.querySelectorAll('[data-lead-btn]').forEach(b => {
          const cur = document.documentElement.getAttribute('data-lead') || 'normal';
          b.classList.toggle('is-on', b.getAttribute('data-lead-btn') === cur);
          b.addEventListener('click', () => {
            applyLead(b.getAttribute('data-lead-btn'));
            document.querySelectorAll('[data-lead-btn]').forEach(x => x.classList.toggle('is-on', x === b));
          });
        });
        applyMood(document.documentElement.getAttribute('data-mood') || 'morning', false);

        // 异步加载本章留言 + 真实发评与删评
        const loadComments = async () => {
          const totalEl = document.getElementById('commentTotal');
          const bodyEl = document.getElementById('commentsBody');
          if (!bodyEl) return;
          let items = [], total = 0;
          try {
            const data = await apiGet(`/api/article/${article.id}/comments?limit=50`);
            items = (data && data.items) || [];
            total = (data && data.total) || items.length;
          } catch (e) {}
          if (totalEl) totalEl.textContent = `共 ${total} 条`;
          const me = state.user;
          const formHtml = me ? `
            <form id="articleCommentForm" style="margin-bottom:16px;display:flex;flex-direction:column;gap:8px">
              <textarea id="articleCommentInput" rows="3" maxlength="2000" placeholder="写下你对这一章的感受或批注…" style="width:100%;padding:11px 14px;border-radius:12px;border:1px solid var(--line-strong);background:var(--surface-solid);color:var(--ink);font-size:14px;resize:vertical"></textarea>
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span style="font-size:12px;color:var(--ink-3)">以「${esc(displayNameOf(me))}」的身份发表</span>
                <button type="submit" class="jp-btn is-primary is-sm" id="articleCommentSubmit">发表批注</button>
              </div>
            </form>
          ` : `<p style="margin:0 0 14px;font-size:13px;color:var(--ink-2)"><a style="color:var(--accent);font-weight:600" href="#/login">入座登录</a> 后即可在本章留下批注。</p>`;

          const listHtml = items.length ? items.map(c => {
            const canDel = me && (me.role === 'admin' || Number(me.id) === Number(c.user_id));
            return `
              <div class="comment-item" data-cid="${c.id}">
                <div class="ci-avatar">
                  <span>${esc((c.username || '客')[0])}</span>
                  ${c.avatar ? `<img src="${esc(c.avatar)}" alt="" loading="lazy">` : ''}
                </div>
                <div style="flex:1;min-width:0">
                  <div style="display:flex;gap:10px;align-items:baseline;margin-bottom:4px">
                    <strong style="font-size:13.5px">${esc(c.username)}</strong>
                    <span style="font-size:11.5px;color:var(--ink-3)">${esc(fmtTime(c.created_at))}</span>
                    ${canDel ? `<button type="button" class="pp-edit-link" style="margin-left:auto;color:#b5423a;font-size:11.5px" data-del-comment="${c.id}">删除</button>` : ''}
                  </div>
                  <div style="font-size:14px;line-height:1.75;white-space:pre-wrap">${esc(c.content)}</div>
                </div>
              </div>
            `;
          }).join('') : '<p style="font-size:13.5px;color:var(--ink-3)">还没有读者留下批注，来成为第一位吧。</p>';

          bodyEl.innerHTML = formHtml + listHtml;
          bindSafeImgs(bodyEl);

          const cf = document.getElementById('articleCommentForm');
          if (cf) cf.addEventListener('submit', async (e) => {
            e.preventDefault();
            const inp = document.getElementById('articleCommentInput');
            const btn = document.getElementById('articleCommentSubmit');
            const content = (inp && inp.value || '').trim();
            if (!content) { toast('留言不能为空'); return; }
            if (btn) btn.disabled = true;
            try {
              await apiSend('POST', `/api/article/${article.id}/comments`, { content });
              toast('批注已发布 ✓');
              await loadComments();
            } catch (err) {
              toast(err.message || '发表失败');
              if (btn) btn.disabled = false;
            }
          });
          bodyEl.querySelectorAll('[data-del-comment]').forEach(btn => {
            btn.addEventListener('click', async () => {
              if (!confirm('确定要删除这条留言吗？')) return;
              try {
                await apiSend('DELETE', `/api/article/${article.id}/comments/${btn.dataset.delComment}`);
                toast('已删除留言');
                await loadComments();
              } catch (err) { toast(err.message || '删除失败'); }
            });
          });
        };
        loadComments();
      },
    };
  }

  /* ============================================================================
     视图 5：个人章（角色绘卷 → 角色个人主页目录 → 选章节进正文）
     ============================================================================ */
  async function renderPersonal(slug) {
    const [m, chars] = await Promise.all([ensureMenu(), ensureCharacters(), ensureModule('tarot')]);
    const personalList = m.personal || [];
    const matchArticles = (c) => personalList.filter(a =>
      String(a.tags || '').split(/[,，]/).map(s => s.trim()).includes(c.slug)
    );

    if (slug) {
      const ch = (chars || []).find(c => String(c.slug) === String(slug));
      if (!ch) {
        return {
          html: `<div class="jp-page"><div class="jp-card"><h2>没有找到这位角色的主页</h2><p><a class="card-more" href="#/personal">← 返回角色绘卷</a></p></div></div>`,
        };
      }
      const list = matchArticles(ch);
      const chIdx = (chars || []).indexOf(ch);
      const chEmblem = window.TarotArt && window.TarotArt.emblemSvg
        ? window.TarotArt.emblemSvg(ch.slug, chIdx, ch.name, ch.mark)
        : esc(ch.initial || (ch.name || '夢')[0]);
      const html = `
        <div class="jp-page">
          <div class="jp-crumb"><a href="#/menu">主页</a> / <a href="#/personal">个人章</a> / ${esc(ch.name)}</div>

          <section class="char-hero stagger" style="--i:0;--c-accent:${esc(ch.accent || '#32749a')}">
            <div class="char-hero-seal">${chEmblem}</div>
            <div class="char-hero-info">
              <span class="jsh-jp" style="display:block;font-family:var(--font-serif);font-size:11px;letter-spacing:.22em;color:var(--accent);margin-bottom:4px">CHARACTER ANTHOLOGY · 角色个人主页</span>
              <h1>${esc(ch.name)}</h1>
              <p>${esc(ch.intro || '这个角色的故事正在酝酿中。')}</p>
            </div>
            <a class="card-more" href="#/personal" style="position:relative;z-index:1;flex:none">← 返回角色绘卷</a>
          </section>

          <section class="volume-card stagger" style="--i:1">
            <div class="volume-head">
              <div class="vh-left">
                <span class="vh-num">个人篇章</span>
                <div>
                  <h2 class="vh-title">目录</h2>
                </div>
              </div>
            </div>
            <div class="section-grid">
              ${list.length ? list.map((s, idx) => {
                const read = isRead(s.id);
                return `
                  <a class="sec-tile" href="#/read/${s.id}">
                    <div class="sec-top">
                      <span class="sec-no">第 ${String(idx + 1).padStart(2, '0')} 篇</span>
                      ${read ? '<span class="stamp-read">済 已读</span>' : ''}
                    </div>
                    <h3 class="sec-title">${esc(s.title)}</h3>
                    <p class="sec-excerpt">${esc(s.excerpt || '点开翻阅本篇物语…')}</p>
                    <div class="sec-foot">
                      <span>${s.comment_count ? (s.comment_count + ' 条留言') : fmtTime(s.updated_at)}</span>
                    </div>
                  </a>
                `;
              }).join('') : '<p style="padding:12px;color:var(--ink-3)">该角色的个人章尚未发布，敬请期待。</p>'}
            </div>
          </section>
        </div>
      `;
      return { html, navKey: 'personal' };
    }

    /* ---------- 圣物星仪 · 世界之种：纯净黑白星仪 + 外环七段圆弧角色徽记 ---------- */
    const allChars = (chars || []).slice();
    const orbitChars = allChars
      .filter(c => !(/？|\?/.test(String(c.name || '')) || String(c.slug) === 'NanaNo'))
      .slice(0, 7);

    const resolveCharAccent = (c, idx) => {
      if (c && c.accent) return c.accent;
      const mInfo = window.TarotArt ? window.TarotArt.meta(c && c.slug, idx, c && c.name, c && c.mark) : null;
      return (mInfo && mInfo.accent) || '#9380cd';
    };

    const buildTarotInner = (c, idx, unlocked) => {
      const mInfo = window.TarotArt ? window.TarotArt.meta(c.slug, idx, c.name, c.mark) : { roman: String(idx + 1), en: 'ARCANA' };
      const artSvg = window.TarotArt ? window.TarotArt.cardSvg(c.slug, resolveCharAccent(c, idx), c.name, c.mark) : '';
      return `
        <div class="tarot-inner">
          <div class="tarot-top-bar">
            <span>${esc(mInfo.roman)}</span>
            <span class="tarot-lock-dot">${unlocked ? '✦' : '·'}</span>
          </div>
          <div class="tarot-art-wrap">${artSvg}</div>
          <div class="tarot-cartouche">
            <span class="tarot-en-arcana">${esc(mInfo.en)}</span>
            <span class="tarot-zh-name">${esc(c.name)}</span>
          </div>
        </div>
      `;
    };

    const buildModalHtml = (item) => {
      const matched = matchArticles(item);
      const unlocked = !item.locked && matched.length > 0;
      const idx = orbitChars.indexOf(item);
      const accent = resolveCharAccent(item, idx);
      const mInfo = window.TarotArt ? window.TarotArt.meta(item.slug, idx, item.name, item.mark) : { roman: String(idx + 1), en: 'ARCANA', title: '星辰' };

      return `
        <div class="tarot-modal-backdrop is-open" id="tarotModalBackdrop" role="dialog" aria-modal="true" aria-label="${esc(item.name)}">
          <div class="tarot-modal${unlocked ? ' is-unlocked' : ' is-locked'}" style="--tc:${esc(accent)}">
            <button type="button" class="tm-close" id="tmCloseBtn" aria-label="关闭详情">✕</button>

            <div class="tm-visual">
              <div class="tm-big-tarot" id="tmBigTarot">
                ${buildTarotInner(item, idx, unlocked)}
              </div>
            </div>

            <div class="tm-info">
              <span class="tm-kicker">ARCANA ${esc(mInfo.roman)} · ${esc(mInfo.en)}</span>
              <h2 class="tm-name">${esc(item.name)}</h2>
              <div class="tm-status-row">
                ${unlocked ? '' : `<span class="tm-badge is-locked">尚未启封 · 封存中</span>`}
                <span class="tm-badge is-mono">${esc(mInfo.title)}</span>
              </div>

              <blockquote class="tm-quote">「${esc(item.intro || '这个角色的故事正在酝酿中。')}」</blockquote>

              ${unlocked && matched.length ? `
                <div class="tm-chapter-preview">
                  <div class="tm-cp-head">收录个人篇目</div>
                  ${matched.map((a, i) => `<div class="tm-cp-row"><span>${String(i + 1).padStart(2, '0')}. 《${esc(a.title)}》</span></div>`).join('')}
                </div>
              ` : ''}

              ${unlocked ? `
                <a class="tm-enter-btn" id="tmEnterBtn" href="#/personal/${encodeURIComponent(item.slug)}">
                  <span>进入个人主页</span>
                  <span>→</span>
                </a>
              ` : `
                <div class="tm-locked-note">
                  该角色的个人章尚未解封，敬请期待后续更新。
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    };

    const html = `
      <div class="jp-page personal-full-page">
        <div class="orrery-topbar">
          <div class="ot-left">
            <a class="ot-back" href="#/menu">← 主页</a>
          </div>
        </div>

        <section class="seed-observatory stagger" style="--i:0" id="seedObservatory" aria-label="个人章星仪">
          <div class="seed-stage" id="seedStage">
            <canvas id="worldSeedCanvas" class="seed-canvas" role="button" tabindex="0"
              aria-label="星仪。点击展开或收束，拖拽旋转观测。"></canvas>

            <div class="seed-arc-nodes" id="seedArcNodes" aria-label="七段圆弧角色徽记">
              ${orbitChars.map((c, idx) => {
                const matched = matchArticles(c);
                const unlocked = !c.locked && matched.length > 0;
                const accent = resolveCharAccent(c, idx);
                const emblem = window.TarotArt && window.TarotArt.emblemSvg
                  ? window.TarotArt.emblemSvg(c.slug, idx, c.name, c.mark)
                  : '';
                return `
                  <button type="button" class="seed-arc-node${unlocked ? ' is-unlocked' : ' is-locked'}"
                          data-arc-idx="${idx}" data-slug="${esc(c.slug)}"
                          style="--tc:${esc(accent)}"
                          aria-label="${esc(c.name)}${unlocked ? '（已解锁）' : '（未解锁）'}">
                    <span class="san-ring" aria-hidden="true"></span>
                    <span class="san-icon">${emblem}</span>
                    <span class="san-tip" aria-hidden="true">${esc(c.name)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </section>
      </div>
    `;

    return {
      html,
      navKey: 'personal',
      bind() {
        const stage = document.getElementById('seedStage');
        const canvas = document.getElementById('worldSeedCanvas');
        const portal = document.getElementById('readerPortal');
        const nodeEls = Array.from(document.querySelectorAll('#seedArcNodes .seed-arc-node'));
        if (!stage || !canvas) return;

        let modalOpen = false;
        let seedInst = null;

        const sectors = orbitChars.map((c, idx) => ({
          accent: resolveCharAccent(c, idx),
          unlocked: !c.locked && matchArticles(c).length > 0,
        }));

        const syncArcNodes = (points) => {
          if (!points || !nodeEls.length) return;
          for (let i = 0; i < nodeEls.length; i++) {
            const pt = points[i];
            if (!pt) continue;
            const el = nodeEls[i];
            el.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
            el.classList.add('is-positioned');
          }
        };

        if (window.WorldSeed && window.WorldSeed.mount) {
          seedInst = window.WorldSeed.mount(canvas, {
            sectors,
            onArcLayout: syncArcNodes,
            onToggleActivate: (isOpening) => playSfx(isOpening ? 'cosmosOpen' : 'cosmosClose'),
          });
        }

        // Keyboard accessibility on canvas (Enter / Space toggles World Seed)
        const onCanvasKey = (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (seedInst) {
              seedInst.toggleActivate();
              const st = seedInst.getState();
              playSfx(st && st.goal === 1 ? 'cosmosOpen' : 'cosmosClose');
            }
          }
        };
        canvas.addEventListener('keydown', onCanvasKey);

        const closeModal = () => {
          modalOpen = false;
          if (portal) portal.innerHTML = '';
          if (seedInst) seedInst.setPausedByHost(false);
        };

        const openModal = (slug) => {
          const obj = orbitChars.find(c => c.slug === slug) || orbitChars[0];
          if (!portal || !obj) return;
          modalOpen = true;
          if (seedInst) seedInst.setPausedByHost(true);
          portal.innerHTML = buildModalHtml(obj);
          const isUnlocked = !obj.locked && matchArticles(obj).length > 0;
          playSfx(isUnlocked ? 'cosmosTap' : 'cosmosLocked');

          const bd = document.getElementById('tarotModalBackdrop');
          const closeBtn = document.getElementById('tmCloseBtn');
          const bigCard = document.getElementById('tmBigTarot');
          if (closeBtn) closeBtn.addEventListener('click', closeModal);
          if (bd) bd.addEventListener('click', (e) => { if (e.target === bd) closeModal(); });
          if (bigCard) {
            bigCard.addEventListener('mousemove', (e) => {
              const r = bigCard.getBoundingClientRect();
              const rx = (0.5 - (e.clientY - r.top) / r.height) * 14;
              const ry = ((e.clientX - r.left) / r.width - 0.5) * 16;
              bigCard.style.transform = `rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) scale(1.03)`;
            });
            bigCard.addEventListener('mouseleave', () => { bigCard.style.transform = ''; });
          }
        };

        nodeEls.forEach((el) => {
          const idx = Number(el.dataset.arcIdx || 0);
          const onEnter = () => { if (seedInst && !modalOpen) seedInst.setHoveredSector(idx); };
          const onLeave = () => { if (seedInst) seedInst.setHoveredSector(-1); };
          el.addEventListener('pointerenter', onEnter);
          el.addEventListener('pointerleave', onLeave);
          el.addEventListener('focus', onEnter);
          el.addEventListener('blur', onLeave);
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            openModal(el.dataset.slug);
          });
        });

        const onKey = (e) => { if (e.key === 'Escape' && modalOpen) closeModal(); };
        window.addEventListener('keydown', onKey);

        state._cleanup = () => {
          canvas.removeEventListener('keydown', onCanvasKey);
          window.removeEventListener('keydown', onKey);
          closeModal();
          if (seedInst) {
            seedInst.destroy();
            seedInst = null;
          }
        };
      },
    };
  }

  /* ============================================================================
     视图 6：世界观辞典（方向 C：清爽流式词签墙 + 分组折叠 + 副标精排 + 仅看开放）
     ============================================================================ */
  const EXTRA_CAT_COLORS = [
    { color: '#c4833b', mark: '国' },
    { color: '#4576a8', mark: '器' },
    { color: '#9a5b7a', mark: '史' },
    { color: '#3b8c80', mark: '典' },
    { color: '#7a72b8', mark: '星' },
  ];

  function settingCatMeta(cat) {
    const name = String(cat || '其它').trim() || '其它';
    if (name === '人物') return { cls: 'cat-person', color: 'var(--cat-person)', mark: '人' };
    if (name === '地点') return { cls: 'cat-place', color: 'var(--cat-place)', mark: '地' };
    if (name === '组织') return { cls: 'cat-org', color: 'var(--cat-org)', mark: '織' };
    if (name === '其它' || name === '其他') return { cls: 'cat-other', color: 'var(--cat-other)', mark: '記' };
    if (/国家|势力|邦|政/.test(name)) return { cls: 'cat-custom', color: '#c4833b', mark: name[0] };
    if (/器物|道具|牌|物/.test(name)) return { cls: 'cat-custom', color: '#4576a8', mark: name[0] };
    if (/历史|事件|纪/.test(name)) return { cls: 'cat-custom', color: '#9a5b7a', mark: name[0] };
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % EXTRA_CAT_COLORS.length;
    return { cls: 'cat-custom', color: EXTRA_CAT_COLORS[h].color, mark: name[0] };
  }

  function splitCodexTitle(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/^(.+?)\s*[｜|]\s*(.+)$/);
    if (m) return { main: m[1].trim(), sub: m[2].trim() };
    return { main: s, sub: '' };
  }

  function parseSettingTags(s, catName) {
    return String((s && s.tags) || '')
      .split(/[,，、|｜]/)
      .map(t => t.trim())
      .filter(t => t && t !== catName && t !== String(s.title || '').trim());
  }

  async function renderSettings() {
    const [m, atlasCustom] = await Promise.all([ensureMenu(), ensureAtlasCustom(), ensureModule('atlas')]);
    const all = m.settings || [];
    const cats = ['全部', ...Array.from(new Set(all.map(x => x.setting_type || '其它')))];
    if (!cats.includes(state.settingsCat)) state.settingsCat = '全部';
    const showAtlas = () => state.settingsCat === '全部' && state.settingsView !== 'list' && Boolean(window.WorldAtlas);

    const buildSubTags = (catName) => {
      if (!catName || catName === '全部') return [];
      const inCat = all.filter(s => (s.setting_type || '其它') === catName);
      if (inCat.length < 10) return [];
      const freq = new Map();
      inCat.forEach(s => {
        const seen = new Set(parseSettingTags(s, catName));
        seen.forEach(t => freq.set(t, (freq.get(t) || 0) + 1));
      });
      const shared = [...freq.entries()]
        .filter(([, cnt]) => cnt >= 2)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([tag]) => tag);
      return shared.length >= 2 ? shared : [];
    };

    const renderTagPill = (s, meta, idx, animate) => {
      const { main, sub } = splitCodexTitle(s.title);
      const cls = animate ? ' stagger' : '';
      const style = `--i:${Math.min(idx, 10)};--codex-c:${meta.color}`;
      if (s.locked) {
        return `<span class="codex-tag ${meta.cls} is-locked${cls}" style="${style}" aria-label="${esc(main)}（未解封）">
          <span class="ct-lock" aria-hidden="true">🔒</span>
          <span class="ct-name">${esc(main)}</span>
          ${sub ? `<span class="ct-sub">${esc(sub)}</span>` : ''}
        </span>`;
      }
      return `<a class="codex-tag ${meta.cls}${cls}" style="${style}" href="#/read/${s.id}">
        <span class="ct-dot" aria-hidden="true"></span>
        <span class="ct-name">${esc(main)}</span>
        ${sub ? `<span class="ct-sub">${esc(sub)}</span>` : ''}
      </a>`;
    };

    const renderCards = (animate = true) => {
      const q = state.settingsQuery.trim().toLowerCase();
      const activeSub = state.settingsCat !== '全部' ? state.settingsSubTag : '';
      const filtered = all.filter(s => {
        const catName = s.setting_type || '其它';
        const catOk = state.settingsCat === '全部' || catName === state.settingsCat;
        if (!catOk) return false;
        if (state.settingsHideLocked && Number(s.locked)) return false;
        if (activeSub && !parseSettingTags(s, catName).includes(activeSub)) return false;
        if (!q) return true;
        return String(s.title || '').toLowerCase().includes(q)
          || String(s.excerpt || '').toLowerCase().includes(q)
          || String(s.tags || '').toLowerCase().includes(q);
      }).sort((a, b) => (Number(a.locked) ? 1 : 0) - (Number(b.locked) ? 1 : 0));

      if (!filtered.length) {
        return '<p class="codex-empty">未找到匹配词条</p>';
      }

      // 「全部 · 列表」视图下按分类优雅分组，每组可一键折叠/展开
      if (state.settingsCat === '全部') {
        const orderCats = cats.filter(c => c !== '全部');
        return orderCats.map(catName => {
          const items = filtered.filter(s => (s.setting_type || '其它') === catName);
          if (!items.length) return '';
          const meta = settingCatMeta(catName);
          const collapsed = !q && Boolean(state.settingsCollapsed[catName]);
          return `
            <section class="codex-group${collapsed ? ' is-collapsed' : ''}" data-cgroup="${esc(catName)}" style="--codex-c:${meta.color}">
              <button type="button" class="cg-head" data-toggle-group="${esc(catName)}" aria-expanded="${collapsed ? 'false' : 'true'}">
                <span class="cg-dot" aria-hidden="true"></span>
                <span class="cg-name">${esc(catName)}</span>
                <span class="cg-count">${items.length}</span>
                <span class="cg-line" aria-hidden="true"></span>
                <span class="cg-chev" aria-hidden="true">${collapsed ? '▸' : '▾'}</span>
              </button>
              <div class="codex-tag-flow"${collapsed ? ' hidden' : ''}>
                ${items.map((s, idx) => renderTagPill(s, meta, idx, animate)).join('')}
              </div>
            </section>
          `;
        }).join('');
      }

      // 单分类视图：直接呈现清爽流式词签墙（必要时顶部出现极简二级标签条）
      const meta = settingCatMeta(state.settingsCat);
      const subTags = buildSubTags(state.settingsCat);
      const subBar = subTags.length ? `
        <div class="codex-subtags" id="codexSubTags">
          <button type="button" class="cst-pill${!activeSub ? ' is-on' : ''}" data-subtag="">全部</button>
          ${subTags.map(t => `<button type="button" class="cst-pill${activeSub === t ? ' is-on' : ''}" data-subtag="${esc(t)}">${esc(t)}</button>`).join('')}
        </div>
      ` : '';
      return `
        ${subBar}
        <div class="codex-tag-flow">
          ${filtered.map((s, idx) => renderTagPill(s, meta, idx, animate)).join('')}
        </div>
      `;
    };

    const html = `
      <div class="jp-page">
        <div class="jp-crumb"><a href="#/menu">主页</a> / 世界观辞典</div>
        <div class="jp-section-head">
          <div class="jsh-left">
            <span class="jsh-jp">WORLD CODEX · 索格诺的现世</span>
            <h1>世界观辞典</h1>
          </div>
        </div>

        <div class="filter-bar">
          <div class="pill-tabs" id="codexTabs">
            ${cats.map(c => {
              const cnt = c === '全部' ? all.length : all.filter(s => (s.setting_type || '其它') === c).length;
              const tabColor = c === '全部' ? 'var(--accent)' : settingCatMeta(c).color;
              return `<button type="button" class="pill-tab${state.settingsCat === c ? ' is-on' : ''}" data-cat="${esc(c)}" style="--tab-c:${tabColor}">${c !== '全部' ? '<span class="cat-dot"></span>' : ''}${esc(c)}<span class="pt-cnt">${cnt}</span></button>`;
            }).join('')}
          </div>
          <div class="codex-tools-right">
            <div class="atlas-view-toggle" id="atlasViewToggle"${state.settingsCat !== '全部' ? ' hidden' : ''}>
              <button type="button" data-sview="atlas" class="${state.settingsView !== 'list' ? 'is-on' : ''}">🗺 海图</button>
              <button type="button" data-sview="list" class="${state.settingsView === 'list' ? 'is-on' : ''}">📇 列表</button>
            </div>
            <button type="button" class="codex-open-toggle${state.settingsHideLocked ? ' is-on' : ''}" id="codexOpenToggle" aria-pressed="${state.settingsHideLocked ? 'true' : 'false'}"${showAtlas() ? ' hidden' : ''}>仅看开放</button>
            <div class="quick-search-box codex-search-box">
              <span class="qs-icon">⌕</span>
              <input type="search" id="codexSearchInput" value="${esc(state.settingsQuery)}" placeholder="搜索词条…">
            </div>
          </div>
        </div>

        <div id="worldAtlasMount"${showAtlas() ? '' : ' hidden'}></div>
        <div class="codex-wall" id="codexGrid"${showAtlas() ? ' hidden' : ''}>${renderCards()}</div>
      </div>
    `;

    return {
      html,
      bind() {
        const grid = document.getElementById('codexGrid');
        const atlasMount = document.getElementById('worldAtlasMount');
        const viewToggle = document.getElementById('atlasViewToggle');
        const openToggle = document.getElementById('codexOpenToggle');
        const input = document.getElementById('codexSearchInput');

        let atlasInst = null;
        const ensureAtlasMounted = () => {
          if (atlasInst || !atlasMount || !window.WorldAtlas) return;
          atlasInst = window.WorldAtlas.mount(atlasMount, {
            isPreview: false,
            customConfig: atlasCustom || null,
            allSettings: all,
            getArticle,
            playSfx,
            articlesCache: state.articles,
          });
          if (atlasInst && state.settingsQuery) atlasInst.applySearch(state.settingsQuery);
        };

        const bindWallEvents = () => {
          if (!grid) return;
          grid.querySelectorAll('[data-toggle-group]').forEach(btn => {
            btn.addEventListener('click', () => {
              const g = btn.getAttribute('data-toggle-group');
              state.settingsCollapsed[g] = !state.settingsCollapsed[g];
              grid.innerHTML = renderCards(false);
              bindWallEvents();
            });
          });
          grid.querySelectorAll('[data-subtag]').forEach(btn => {
            btn.addEventListener('click', () => {
              state.settingsSubTag = btn.getAttribute('data-subtag') || '';
              grid.innerHTML = renderCards(false);
              bindWallEvents();
            });
          });
        };

        const syncMode = () => {
          const isAll = state.settingsCat === '全部';
          const useAtlas = showAtlas();
          if (viewToggle) viewToggle.hidden = !isAll;
          if (openToggle) openToggle.hidden = useAtlas;
          if (atlasMount) atlasMount.hidden = !useAtlas;
          if (grid) grid.hidden = useAtlas;
          if (useAtlas) {
            ensureAtlasMounted();
            if (atlasInst) atlasInst.applySearch(state.settingsQuery);
          } else if (grid) {
            grid.innerHTML = renderCards(false);
            bindWallEvents();
          }
        };

        syncMode();

        document.querySelectorAll('#codexTabs .pill-tab').forEach(btn => {
          btn.addEventListener('click', () => {
            state.settingsCat = btn.getAttribute('data-cat');
            state.settingsSubTag = '';
            document.querySelectorAll('#codexTabs .pill-tab').forEach(x => x.classList.toggle('is-on', x === btn));
            syncMode();
          });
        });

        if (viewToggle) {
          viewToggle.querySelectorAll('[data-sview]').forEach(btn => {
            btn.addEventListener('click', () => {
              state.settingsView = btn.getAttribute('data-sview') || 'atlas';
              viewToggle.querySelectorAll('[data-sview]').forEach(x => x.classList.toggle('is-on', x === btn));
              playSfx('paperPeek');
              syncMode();
            });
          });
        }

        if (openToggle) {
          openToggle.addEventListener('click', () => {
            state.settingsHideLocked = !state.settingsHideLocked;
            openToggle.classList.toggle('is-on', state.settingsHideLocked);
            openToggle.setAttribute('aria-pressed', state.settingsHideLocked ? 'true' : 'false');
            if (grid && !showAtlas()) {
              grid.innerHTML = renderCards(false);
              bindWallEvents();
            }
          });
        }

        if (input) {
          input.addEventListener('input', () => {
            state.settingsQuery = input.value;
            if (showAtlas() && atlasInst) {
              atlasInst.applySearch(state.settingsQuery);
            } else if (grid) {
              grid.innerHTML = renderCards(false);
              bindWallEvents();
            }
          });
        }

        state._cleanup = () => {
          if (atlasInst && atlasInst.destroy) atlasInst.destroy();
        };
      },
    };
  }

  /* ============================================================================
     视图 7：昼梦留言板（8 款咖啡馆信纸 + 5:3 矢量手绘 + 印章 + 自由摆放文字）
     ============================================================================ */
  async function renderBoard() {
    const cached = state.board || readSessionCache('board');
    const [b] = await Promise.all([cached ? Promise.resolve(cached) : ensureBoard(), ensureModule('board')]);
    const BS = window.BoardStudio;
    const me = state.user;
    let items = ((b && Array.isArray(b.items)) ? b.items : []).slice().reverse();

    const paintWall = () => {
      if (!BS) return '<p style="color:var(--ink-3)">留言板加载中…</p>';
      return items.map((it, idx) => {
        const canDel = Boolean(me && (me.role === 'admin' || Number(me.id) === Number(it.user_id)));
        return BS.renderWallCard(it, idx, canDel, fmtTime);
      }).join('') || '<p style="color:var(--ink-3)">还没有明信片，来贴上第一张吧。</p>';
    };

    const html = `
      <div class="jp-page">
        <div class="jp-crumb"><a href="#/menu">主页</a> / 留言板</div>
        <div class="jp-section-head board-hero-head">
          <div class="jsh-left">
            <span class="jsh-jp">CAFE MESSAGE WALL · 伝言板</span>
            <h1>昼梦留言板</h1>
            <p>大概是不知梦的缘故，流离之人追逐着幻影</p>
          </div>
          <div class="chalk-preview board-inline-chalk stagger" style="--i:0">
            <div class="cp-head" style="display:flex;justify-content:space-between;align-items:center;gap:12px">
              <span>店长小黑板 · TODAY'S CHALKBOARD</span>
              ${me && me.role === 'admin' ? '<a href="#/admin" style="font-size:11.5px;color:inherit;text-decoration:underline;flex:none">去后台编辑</a>' : ''}
            </div>
            <div id="boardNoteText" style="white-space:pre-wrap">${esc((b && b.note) || '欢迎光临白日梦咖啡馆。')}</div>
          </div>
        </div>

        <section class="cafe-pinboard stagger" style="--i:1">
          <div class="pinboard-head">
            <div class="pb-title-group">
              <h2>昼梦留言板</h2>
            </div>
            ${me
              ? '<button type="button" class="jp-btn is-primary" id="bsToggleStudioBtn">✎ 写一张手绘明信片</button>'
              : '<a class="jp-btn is-primary" href="#/login">入座后写留言 →</a>'}
          </div>

          ${me && BS ? BS.renderComposerHtml(displayNameOf(me)) : ''}

          <div class="bp-wall-grid" id="boardPostcards">
            ${paintWall()}
          </div>
        </section>
      </div>
    `;

    return {
      html,
      bind() {
        const gridEl = document.getElementById('boardPostcards');
        const studioEl = document.getElementById('bpStudio');
        const toggleBtn = document.getElementById('bsToggleStudioBtn');
        let closeModalFn = null;

        const setStudioOpen = (open) => {
          if (!studioEl) return;
          studioEl.hidden = !open;
          if (toggleBtn) toggleBtn.textContent = open ? '收起明信片工坊' : '✎ 写一张手绘明信片';
        };
        if (toggleBtn) {
          toggleBtn.addEventListener('click', () => setStudioOpen(studioEl ? studioEl.hidden : true));
        }

        const wireWall = () => {
          if (!gridEl || !BS) return;
          bindSafeImgs(gridEl);
          gridEl.querySelectorAll('.bp-wall-card').forEach(cardEl => {
            cardEl.addEventListener('click', async (e) => {
              const delBtn = e.target.closest('[data-del-card]');
              if (delBtn) {
                e.stopPropagation();
                if (!confirm('确定要撤下这张明信片吗？')) return;
                delBtn.disabled = true;
                try {
                  await apiSend('DELETE', `/api/board/comments/${delBtn.dataset.delCard}`);
                  toast('已撤下明信片');
                  const fresh = await refreshBoardBg();
                  if (fresh && Array.isArray(fresh.items)) {
                    items = fresh.items.slice().reverse();
                    gridEl.innerHTML = paintWall();
                    wireWall();
                  }
                } catch (err) {
                  toast(err.message || '删除失败');
                  delBtn.disabled = false;
                }
                return;
              }
              const idx = Number(cardEl.dataset.cardIdx);
              const item = items[idx];
              if (!item) return;
              cardEl.classList.remove('is-wiggle');
              void cardEl.offsetWidth;
              cardEl.classList.add('is-wiggle');
              setTimeout(() => {
                closeModalFn = BS.openCardModal(item, fmtTime, () => playSfx('cardPick'));
              }, 140);
            });
          });
        };
        wireWall();

        if (me && BS) {
          BS.bindComposer({
            toast,
            onClose: () => setStudioOpen(false),
            onSubmit: async ({ serialized }) => {
              try {
                await apiSend('POST', '/api/board/comments', { content: serialized });
                toast('明信片已贴上墙 ✓');
                playSfx('stamp');
                setStudioOpen(false);
                const fresh = await refreshBoardBg();
                if (fresh && Array.isArray(fresh.items) && gridEl) {
                  items = fresh.items.slice().reverse();
                  gridEl.innerHTML = paintWall();
                  wireWall();
                }
                return true;
              } catch (err) {
                toast(err.message || '发送失败');
                return false;
              }
            },
          });
        }

        const onKey = (e) => {
          if (e.key === 'Escape' && closeModalFn) { closeModalFn(); closeModalFn = null; }
        };
        window.addEventListener('keydown', onKey);
        state._cleanup = () => {
          window.removeEventListener('keydown', onKey);
          if (closeModalFn) { closeModalFn(); closeModalFn = null; }
        };

        const prevSig = JSON.stringify((b && b.items) || []);
        refreshBoardBg().then(fresh => {
          if (!fresh) return;
          const noteEl = document.getElementById('boardNoteText');
          if (noteEl && fresh.note) noteEl.textContent = fresh.note;
          if (Array.isArray(fresh.items) && JSON.stringify(fresh.items) !== prevSig) {
            items = fresh.items.slice().reverse();
            if (gridEl) { gridEl.innerHTML = paintWall(); wireWall(); }
          }
        });
      },
    };
  }

  /* ============================================================================
     视图 8：友链（杯垫收集册） & 游戏沙龙 & 登录
     ============================================================================ */
  async function renderLinks() {
    const list = await ensureLinks();
    const html = `
      <div class="jp-page">
        <div class="jp-crumb"><a href="#/menu">主页</a> / 友情链接</div>
        <div class="jp-section-head">
          <div class="jsh-left">
            <span class="jsh-jp">NEIGHBORING TABLES · 隣席の縁</span>
            <h1>邻桌友链 · 杯垫集</h1>
            <p>同样在海边亮着灯的创作者朋友们</p>
          </div>
        </div>
        <div class="coaster-grid">
          ${(list || []).map((lk, idx) => `
            <a class="coaster-card stagger" style="--i:${idx}" href="${esc(lk.url)}" target="_blank" rel="noopener">
              <div class="coaster-icon">
                ${lk.icon ? `<img src="${esc(lk.icon)}" alt="">` : esc((lk.name || '縁')[0])}
              </div>
              <div style="min-width:0;flex:1">
                <div style="font-family:var(--font-serif);font-size:17px;font-weight:700">${esc(lk.name)}</div>
                <div style="font-size:12.5px;color:var(--ink-2);margin-top:3px">${esc(lk.desc || lk.url)}</div>
              </div>
              <span style="color:var(--accent);font-size:18px">↗</span>
            </a>
          `).join('')}
        </div>
      </div>
    `;
    return { html };
  }

  async function renderGames(sub) {
    await ensureModule('games');
    if (window.GamesParlor) {
      const ctx = { state, esc, toast };
      if (sub === 'memory') return window.GamesParlor.renderMemory(ctx);
      if (sub === 'number') return window.GamesParlor.renderNumber(ctx);
      return window.GamesParlor.renderHub(ctx);
    }
    return { html: '<div class="jp-page"><div class="jp-card">游戏模块加载中…</div></div>', navKey: 'games' };
  }

  /* -------------------- 用户账户、外显 ID、登录天数与头像压缩工具 -------------------- */
  function calcRegDays(createdAt) {
    if (!createdAt) return 1;
    const d = new Date(String(createdAt).replace(' ', 'T').replace(/Z$/, '') + 'Z');
    if (isNaN(d.getTime())) return 1;
    const diff = Math.floor((Date.now() - d.getTime()) / 86400000);
    return Math.max(1, diff + 1);
  }

  function setCurrentUser(u) {
    state.user = u || null;
    syncUserChip();
  }

  function displayNameOf(u) {
    if (!u) return '入座';
    return (u.display_name && String(u.display_name).trim()) || u.username || '常客';
  }

  function renderAvatarHtml(u, cls) {
    const initial = esc((displayNameOf(u) || '夢')[0]);
    if (u && u.avatar) {
      return `<span class="${cls} has-img"><img src="${esc(u.avatar)}" alt="${esc(displayNameOf(u))}"><span>${initial}</span></span>`;
    }
    return `<span class="${cls}"><span>${initial}</span></span>`;
  }

  function syncUserChip() {
    const chip = document.getElementById('userChip');
    const adminChip = document.getElementById('adminChip');
    const u = state.user;
    if (adminChip) {
      adminChip.hidden = !(u && u.role === 'admin');
    }
    if (!chip) return;
    if (!u) {
      chip.href = '#/login';
      chip.title = '推门入座 / 登录账号';
      chip.classList.remove('is-signed');
      chip.innerHTML = `<span class="uc-dot"></span><span class="uc-name">入座</span>`;
      return;
    }
    const name = displayNameOf(u);
    chip.href = '#/profile';
    chip.title = `我的 · ${name}（@${u.username}）`;
    chip.classList.add('is-signed');
    chip.innerHTML = `${renderAvatarHtml(u, 'uc-avatar')}<span class="uc-name">${esc(name)}</span>`;
    bindSafeImgs(chip);
  }

  let turnstileSiteKeyCache = null;
  async function getTurnstileKey() {
    if (turnstileSiteKeyCache !== null) return turnstileSiteKeyCache;
    try {
      const cfg = await apiGet('/api/config');
      turnstileSiteKeyCache = (cfg && cfg.turnstile_site_key) || '';
    } catch (e) { turnstileSiteKeyCache = ''; }
    return turnstileSiteKeyCache;
  }

  function loadTurnstileScript() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    return new Promise((resolve) => {
      const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
      if (existing) {
        const wait = setInterval(() => { if (window.turnstile) { clearInterval(wait); resolve(window.turnstile); } }, 80);
        setTimeout(() => { clearInterval(wait); resolve(null); }, 6000);
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => resolve(window.turnstile || null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }

  function shrinkAvatarFile(file, size) {
    const maxDim = size || 128;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('无法解析该图片格式'));
        img.onload = () => {
          try {
            const side = Math.min(img.width, img.height);
            const sx = Math.floor((img.width - side) / 2);
            const sy = Math.floor((img.height - side) / 2);
            const canvas = document.createElement('canvas');
            canvas.width = maxDim;
            canvas.height = maxDim;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, sx, sy, side, side, 0, 0, maxDim, maxDim);
            let dataUrl = canvas.toDataURL('image/webp', 0.86);
            if (!dataUrl.startsWith('data:image/webp')) {
              dataUrl = canvas.toDataURL('image/jpeg', 0.86);
            }
            resolve(dataUrl);
          } catch (err) { reject(err); }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderLogin() {
    if (state.user) {
      location.hash = '#/profile';
      return { html: '' };
    }
    return {
      html: `
        <div class="jp-page">
          <div class="login-shell stagger" style="--i:0">
            <div class="login-logo-box"><span class="logo-mask-full" role="img" aria-label="Daydream Café"></span></div>
            <h1 id="authHeading" style="margin:0 0 6px;text-align:center;font-family:var(--font-serif);font-size:24px">在咖啡馆落座</h1>
            <p id="authSub" style="margin:0 0 16px;text-align:center;font-size:13px;color:var(--ink-2)">登录后可在右上角进入「我的」常客手账、发留言与记录游戏成绩。</p>

            <div class="pill-tabs" style="justify-content:center;margin-bottom:14px">
              <button type="button" class="pill-tab is-on" id="tabLoginMode">老客入座</button>
              <button type="button" class="pill-tab" id="tabRegMode">新客登记</button>
            </div>

            <form id="authForm">
              <label for="uName">登录账号</label>
              <input id="uName" type="text" autocomplete="username" placeholder="2-20 位中文、字母、数字或下划线" required>
              <label for="uPass">密码</label>
              <input id="uPass" type="password" autocomplete="current-password" maxlength="128" placeholder="至少 8 位密码" required>
              <p id="regHintNote" hidden style="margin:8px 0 0;font-size:12px;line-height:1.6;color:var(--ink-3)">温馨提示：本站为轻社区无邮箱找回，请牢记密码；若不慎遗忘可联系店长协助重置。</p>
              <div id="turnstileBox" style="margin-top:14px;display:flex;justify-content:center"></div>
              <button class="btn-bunko-primary" id="authSubmitBtn" style="width:100%;justify-content:center;margin-top:18px" type="submit">推门入座</button>
            </form>

            <p style="text-align:center;margin:18px 0 0;font-size:13px"><a style="color:var(--accent)" href="#/menu">← 以访客身份继续逛主页</a></p>
          </div>
        </div>
      `,
      bind() {
        let mode = 'login';
        let tsToken = '';
        let tsWidgetId = null;

        const tabL = document.getElementById('tabLoginMode');
        const tabR = document.getElementById('tabRegMode');
        const heading = document.getElementById('authHeading');
        const sub = document.getElementById('authSub');
        const submitBtn = document.getElementById('authSubmitBtn');
        const passInput = document.getElementById('uPass');
        const regHintNote = document.getElementById('regHintNote');

        const switchMode = (m) => {
          mode = m;
          if (tabL) tabL.classList.toggle('is-on', m === 'login');
          if (tabR) tabR.classList.toggle('is-on', m === 'register');
          if (heading) heading.textContent = m === 'login' ? '在咖啡馆落座' : '登记为咖啡馆常客';
          if (sub) sub.textContent = m === 'login'
            ? '登录后可在右上角进入「我的」常客手账、发留言与记录游戏成绩。'
            : '创建你的专属登录账号，入座后可随时自定义外显 ID 与头像。';
          if (submitBtn) submitBtn.textContent = m === 'login' ? '推门入座' : '登记并入座';
          if (passInput) passInput.autocomplete = m === 'login' ? 'current-password' : 'new-password';
          if (regHintNote) regHintNote.hidden = (m !== 'register');
        };
        if (tabL) tabL.addEventListener('click', () => switchMode('login'));
        if (tabR) tabR.addEventListener('click', () => switchMode('register'));

        getTurnstileKey().then(async (siteKey) => {
          const box = document.getElementById('turnstileBox');
          if (!siteKey || !box) return;
          const ts = await loadTurnstileScript();
          if (!ts || !document.getElementById('turnstileBox')) return;
          tsWidgetId = ts.render(box, {
            sitekey: siteKey,
            callback: (tok) => { tsToken = tok; },
            'expired-callback': () => { tsToken = ''; },
          });
        });

        const f = document.getElementById('authForm');
        if (f) f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const username = (document.getElementById('uName').value || '').trim();
          const password = document.getElementById('uPass').value || '';
          if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = mode === 'login' ? '入座中…' : '登记中…'; }
          try {
            const payload = { username, password };
            if (tsToken) payload.turnstile_token = tsToken;
            const res = await apiSend('POST', mode === 'login' ? '/api/login' : '/api/register', payload);
            if (res && res.user) {
              setCurrentUser(res.user);
              invalidateCache('menu');
              playSfx('cafeWelcome');
              toast(`欢迎入座，${displayNameOf(res.user)} ✓`);
              location.hash = '#/profile';
            }
          } catch (err) {
            toast(err.message || '操作失败，请检查账号密码');
            if (window.turnstile && tsWidgetId != null) {
              try { window.turnstile.reset(tsWidgetId); } catch (ex) {}
              tsToken = '';
            }
          } finally {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = mode === 'login' ? '推门入座' : '登记并入座';
            }
          }
        });
      },
    };
  }

  /* ============================================================================
     视图 9：我的 · 常客手账（外显 ID / 头像工坊 / 登录与注册天数 / 游戏战绩）
     ============================================================================ */
  async function renderProfile() {
    const u = state.user;
    if (!u) {
      location.hash = '#/login';
      return { html: '' };
    }

    const m = await ensureMenu();
    const allSecs = [
      ...((m.main || []).flatMap(c => c.sections || [])),
      ...(m.personal || []),
    ];
    const readCount = allSecs.filter(s => isRead(s.id)).length;
    const totalSecs = allSecs.length || 1;
    const readPct = Math.round((readCount / totalSecs) * 100);
    const regDays = calcRegDays(u.created_at);
    const loginDays = Number(u.login_days) || 1;
    const streakDays = Number(u.streak_days) || 1;
    const lastRead = getLastRead();

    let dreamRank = { tier: '浅眠初客', rating: 0, wins: 0, losses: 0, streak: 0 };
    let memRec = { best: 0, rank: 0 };
    let numRec = { best: 0, rank: 0 };
    try {
      const [rRes, memRes, numRes] = await Promise.all([
        apiGet('/api/games/rank').catch(() => null),
        apiGet('/api/games/scores?game=memory').catch(() => null),
        apiGet('/api/games/scores?game=number').catch(() => null),
      ]);
      if (rRes && typeof rRes.rating === 'number') {
        dreamRank = {
          tier: rRes.tier || '浅眠初客',
          rating: Number(rRes.rating) || 0,
          wins: Number(rRes.wins) || 0,
          losses: Number(rRes.losses) || 0,
          streak: Number(rRes.streak) || 0,
        };
      }
      const matchBoard = (res) => {
        const arr = (res && (res.tops || res.items || res.scores)) || (Array.isArray(res) ? res : []);
        const idx = arr.findIndex(x =>
          (x.user_id != null && String(x.user_id) === String(u.id)) ||
          String(x.username) === String(u.username) ||
          (u.display_name && String(x.username) === String(u.display_name))
        );
        if (idx >= 0) return { best: Number(arr[idx].score) || 0, rank: idx + 1 };
        return { best: 0, rank: 0 };
      };
      memRec = matchBoard(memRes);
      numRec = matchBoard(numRes);
    } catch (e) {}

    const totalMatches = (Number(dreamRank.wins) || 0) + (Number(dreamRank.losses) || 0);
    const winRate = totalMatches > 0 ? Math.round((Number(dreamRank.wins) / totalMatches) * 100) : 0;
    const dName = displayNameOf(u);

    const html = `
      <div class="jp-page">
        <div class="jp-crumb"><a href="#/menu">主页</a> / 我的</div>

        <!-- 1. 常客护照主卡（头像工坊 + 外显 ID + 登录账号） -->
        <section class="profile-passport stagger" style="--i:0">
          <div class="pp-main">
            <div class="pp-avatar-col">
              <div class="pp-avatar-ring" id="profileHeroAvatar">
                ${renderAvatarHtml(u, 'pp-avatar-box')}
              </div>
              <button type="button" class="jp-btn is-sm pp-avatar-btn" id="avatarToggleBtn">更换头像</button>
            </div>

            <div class="pp-identity">
              <div class="pp-badges">
                <span class="pp-role${u.role === 'admin' ? ' is-admin' : ''}">${u.role === 'admin' ? '✦ 店长 · ADMIN' : '☕ 咖啡馆常客'}</span>
                <span class="pp-seat">席位 No.${String(u.id || 1).padStart(3, '0')}</span>
              </div>

              <!-- 外显 ID 展示与行内修改 -->
              <div class="pp-name-row" id="displayNameView">
                <h1 class="pp-display-name" id="profileDisplayName">${esc(dName)}</h1>
                <button type="button" class="pp-edit-link" id="editDisplayNameBtn" title="修改对外展示的昵称 ID">✎ 修改外显 ID</button>
              </div>
              <form class="pp-name-editor" id="displayNameForm" hidden>
                <input type="text" id="displayNameInput" value="${esc(dName)}" maxlength="20" placeholder="输入 2~20 位外显 ID" required>
                <button type="submit" class="jp-btn is-primary is-sm" id="saveDisplayNameBtn">保存</button>
                <button type="button" class="jp-btn is-sm" id="cancelDisplayNameBtn">取消</button>
              </form>

              <!-- 不可更改的登录账号 -->
              <div class="pp-account-line">
                <span class="pp-acc-pill">登录账号：<code>@${esc(u.username)}</code></span>
                <span class="pp-acc-note">外显 ID 用于留言、评论与排行榜展示，登录账号保持不变</span>
              </div>

              <!-- 个人签名 -->
              <div class="pp-bio-row">
                <span id="profileBioText">「${esc(u.bio || '在白日梦咖啡馆小憩片刻。')}」</span>
                <button type="button" class="pp-edit-link" id="editBioBtn">编辑签名</button>
              </div>
              <form class="pp-bio-editor" id="bioForm" hidden>
                <input type="text" id="bioInput" value="${esc(u.bio || '')}" maxlength="60" placeholder="写一句给咖啡馆的话（最多 60 字）">
                <button type="submit" class="jp-btn is-primary is-sm" id="saveBioBtn">保存</button>
                <button type="button" class="jp-btn is-sm" id="cancelBioBtn">取消</button>
              </form>
            </div>

            <div class="pp-actions">
              ${u.role === 'admin' ? `<a class="jp-btn is-primary" href="#/admin">进入店长后台</a>` : ''}
              <button type="button" class="jp-btn" id="securityToggleBtn">🔒 账号安全</button>
              <button type="button" class="jp-btn is-danger-ghost" id="profileLogoutBtn">离座退出</button>
            </div>
          </div>

          <!-- 可展开账号安全抽屉：修改密码 + 全设备下线 -->
          <div class="security-drawer" id="securityDrawer" hidden>
            <form class="sec-pw-form" id="profilePwForm">
              <div class="sec-head">
                <strong>修改登录密码</strong>
                <span>改密后其他设备上的旧登录态将立即作废</span>
              </div>
              <div class="sec-pw-grid">
                <input type="password" id="pwOldInput" autocomplete="current-password" maxlength="128" placeholder="当前密码" required>
                <input type="password" id="pwNewInput" autocomplete="new-password" maxlength="128" placeholder="新密码（8~128 位）" required>
                <input type="password" id="pwConfirmInput" autocomplete="new-password" maxlength="128" placeholder="再次输入新密码" required>
              </div>
              <div class="sec-pw-actions">
                <button type="submit" class="jp-btn is-primary is-sm" id="profilePwSaveBtn">确认修改密码</button>
                <button type="button" class="jp-btn is-danger-ghost is-sm" id="profileLogoutAllBtn" title="使所有手机与电脑上的已登录会话立即失效">退出全部设备</button>
              </div>
            </form>
          </div>

          <!-- 可展开头像工坊：本地压缩上传 / 链接 / 恢复默认 -->
          <div class="avatar-workshop" id="avatarWorkshop" hidden>
            <div class="aw-preview-col">
              <div id="avatarWorkshopPreview">${renderAvatarHtml(u, 'pp-avatar-box is-sm')}</div>
              <span class="aw-tip">实时预览 · 128×128</span>
            </div>
            <div class="aw-controls">
              <div class="aw-row">
                <label class="jp-btn is-sm aw-file-btn">
                  选择本地图片
                  <input type="file" id="profileAvatarFile" accept="image/*" hidden>
                </label>
                <input type="url" class="aw-url-input" id="profileAvatarUrl" placeholder="或粘贴 https:// 图片链接" value="${esc(u.avatar && /^https:\/\//i.test(u.avatar) ? u.avatar : '')}">
              </div>
              <div class="aw-row">
                <button type="button" class="jp-btn is-primary is-sm" id="profileAvatarSave">保存头像</button>
                <button type="button" class="jp-btn is-sm" id="profileAvatarClear">恢复默认印章</button>
                <span class="aw-hint">本地图片会自动居中裁切并压缩为轻量化静态头像</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 2. 到访与陪伴数据卡（登录天数 / 注册天数 / 阅读足迹 / 段位概览） -->
        <section class="profile-stats-grid stagger" style="--i:1">
          <div class="pstat-card">
            <span class="pstat-jp">LOGIN DAYS</span>
            <div class="pstat-val"><strong>${loginDays}</strong><span>天</span></div>
            <div class="pstat-label">累计登录天数</div>
            <div class="pstat-sub">连续到访 ${streakDays} 天 · 今日已入座</div>
          </div>
          <div class="pstat-card">
            <span class="pstat-jp">MEMBER SINCE</span>
            <div class="pstat-val"><strong>${regDays}</strong><span>天</span></div>
            <div class="pstat-label">注册陪伴天数</div>
            <div class="pstat-sub">加入于 ${esc(fmtTime(u.created_at))}</div>
          </div>
          <div class="pstat-card">
            <span class="pstat-jp">READING LOG</span>
            <div class="pstat-val"><strong>${readCount}</strong><span>/ ${totalSecs} 篇</span></div>
            <div class="pstat-label">已读章节数</div>
            <div class="pstat-sub">全站阅读进度 ${readPct}%</div>
          </div>
          <div class="pstat-card is-accent">
            <span class="pstat-jp">DREAM CARD</span>
            <div class="pstat-val"><strong style="font-size:20px">${esc(dreamRank.tier || '浅眠初客')}</strong></div>
            <div class="pstat-label">幻梦牌当前段位</div>
            <div class="pstat-sub">排位积分 ${Number(dreamRank.rating) || 0} 分</div>
          </div>
        </section>

        <!-- 3. 游戏成绩档案（幻梦牌主推全幅 + 双栏小游戏战绩） -->
        <section class="jp-card profile-games-card stagger" style="--i:2">
          <div class="card-head">
            <h2>游戏成绩档案 <span class="ch-jp">GAME RECORDS</span></h2>
            <a class="card-more" href="#/games">前往游戏角 →</a>
          </div>

          <div class="pg-dream-banner">
            <div class="pgd-left">
              <span class="pgd-kicker">FEATURED · DREAM CARD RANK</span>
              <h3>幻梦牌 · Dream Card</h3>
              <div class="pgd-tier-line">
                <span class="pgd-tier-pill">✦ ${esc(dreamRank.tier || '浅眠初客')}</span>
                <span class="pgd-rating"><strong>${Number(dreamRank.rating) || 0}</strong> 积分</span>
              </div>
            </div>
            <div class="pgd-metrics">
              <div class="pgd-m"><span>胜 / 负</span><strong>${Number(dreamRank.wins) || 0} 胜 · ${Number(dreamRank.losses) || 0} 负</strong></div>
              <div class="pgd-m"><span>综合胜率</span><strong>${winRate}%</strong></div>
              <div class="pgd-m"><span>当前连胜</span><strong>${Number(dreamRank.streak) || 0} 连胜</strong></div>
            </div>
            <div class="pgd-bar-wrap">
              <div class="pgd-bar-track"><span class="pgd-bar-fill" style="width:${winRate}%"></span></div>
              <a class="jp-btn is-primary is-sm" href="#/games">去打一局 →</a>
            </div>
          </div>

          <div class="pg-mini-grid">
            <div class="pg-mini-card">
              <div class="pgm-top">
                <span class="pgm-icon">🎴</span>
                <div>
                  <h4>记忆翻牌 · Memory Match</h4>
                  <small>${memRec.rank ? '已登上全站前五榜' : '进入前五即可上榜展示'}</small>
                </div>
                <span class="pgm-rank">${memRec.rank === 1 ? '👑 第 1 名' : (memRec.rank ? `第 ${memRec.rank} 名` : '暂未上榜')}</span>
              </div>
              <div class="pgm-score-row">
                <span>榜上最高分</span>
                <strong>${memRec.best ? (memRec.best + ' 分') : '—'}</strong>
              </div>
            </div>

            <div class="pg-mini-card">
              <div class="pgm-top">
                <span class="pgm-icon">🔢</span>
                <div>
                  <h4>猜数字 · Number Guess</h4>
                  <small>${numRec.rank ? '已登上全站前五榜' : '进入前五即可上榜展示'}</small>
                </div>
                <span class="pgm-rank">${numRec.rank === 1 ? '👑 第 1 名' : (numRec.rank ? `第 ${numRec.rank} 名` : '暂未上榜')}</span>
              </div>
              <div class="pgm-score-row">
                <span>榜上最高分</span>
                <strong>${numRec.best ? (numRec.best + ' 分') : '—'}</strong>
              </div>
            </div>
          </div>
        </section>

        <!-- 4. 最近阅读足迹 + 快捷阅读偏好 -->
        <div class="profile-foot-grid stagger" style="--i:3">
          <section class="jp-card">
            <div class="card-head">
              <h2>最近阅读足迹 <span class="ch-jp">BOOKMARK</span></h2>
              <a class="card-more" href="#/main">全部章节 →</a>
            </div>
            ${lastRead ? `
              <div class="pf-bookmark">
                <div>
                  <span class="pfb-sub">${esc(lastRead.sub || '上次停留在')}</span>
                  <strong>${esc(lastRead.title)}</strong>
                </div>
                <a class="jp-btn is-primary is-sm" href="#/read/${lastRead.id}">继续阅读 →</a>
              </div>
            ` : `
              <div class="pf-bookmark">
                <div>
                  <span class="pfb-sub">尚无阅读记录</span>
                  <strong>从序章《梦幻泡影》开始翻阅吧</strong>
                </div>
                <a class="jp-btn is-sm" href="#/main">前往目录 →</a>
              </div>
            `}
          </section>

          <section class="jp-card">
            <div class="card-head">
              <h2>手账氛围偏好 <span class="ch-jp">PREFERENCE</span></h2>
            </div>
            <div class="pf-pref-row">
              <span>时光纸色</span>
              <div class="pf-mood-pills">
                <button type="button" class="jp-btn is-sm" data-mood-btn="morning">朝 · 晴海</button>
                <button type="button" class="jp-btn is-sm" data-mood-btn="dusk">夕 · 柑橘</button>
                <button type="button" class="jp-btn is-sm" data-mood-btn="night">夜 · 蓝调</button>
              </div>
            </div>
          </section>
        </div>
      </div>
    `;

    return {
      html,
      navKey: '',
      bind() {
        let pendingAvatar = null;

        // 1. 头像工坊展开与真实 /api/me/avatar 保存
        const avToggle = document.getElementById('avatarToggleBtn');
        const avShop = document.getElementById('avatarWorkshop');
        const avFile = document.getElementById('profileAvatarFile');
        const avUrl = document.getElementById('profileAvatarUrl');
        const avPreview = document.getElementById('avatarWorkshopPreview');
        const avHero = document.getElementById('profileHeroAvatar');
        const avSave = document.getElementById('profileAvatarSave');
        const avClear = document.getElementById('profileAvatarClear');

        if (avToggle && avShop) {
          avToggle.addEventListener('click', () => {
            avShop.hidden = !avShop.hidden;
            avToggle.textContent = avShop.hidden ? '更换头像' : '收起工坊';
          });
        }
        if (avFile) {
          avFile.addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            try {
              pendingAvatar = await shrinkAvatarFile(file, 128);
              if (avPreview) { avPreview.innerHTML = renderAvatarHtml({ ...state.user, avatar: pendingAvatar }, 'pp-avatar-box is-sm'); bindSafeImgs(avPreview); }
              toast('图片已裁切压缩，点击「保存头像」即可生效');
            } catch (err) {
              toast(err.message || '图片处理失败');
            }
          });
        }
        if (avUrl) {
          avUrl.addEventListener('input', () => {
            const val = avUrl.value.trim();
            if (/^https:\/\//i.test(val)) {
              pendingAvatar = val;
              if (avPreview) { avPreview.innerHTML = renderAvatarHtml({ ...state.user, avatar: val }, 'pp-avatar-box is-sm'); bindSafeImgs(avPreview); }
            }
          });
        }
        if (avSave) {
          avSave.addEventListener('click', async () => {
            const nextAv = pendingAvatar != null ? pendingAvatar : (avUrl ? avUrl.value.trim() : '');
            if (!nextAv) { toast('请先选择本地图片或粘贴 https:// 图片链接'); return; }
            avSave.disabled = true;
            try {
              const res = await apiSend('PUT', '/api/me/avatar', { avatar: nextAv });
              if (res && res.user) {
                setCurrentUser(res.user);
                pendingAvatar = null;
                if (avHero) { avHero.innerHTML = renderAvatarHtml(res.user, 'pp-avatar-box'); bindSafeImgs(avHero); }
                if (avPreview) { avPreview.innerHTML = renderAvatarHtml(res.user, 'pp-avatar-box is-sm'); bindSafeImgs(avPreview); }
                if (avShop) avShop.hidden = true;
                if (avToggle) avToggle.textContent = '更换头像';
                toast('头像已保存 ✓');
              }
            } catch (err) {
              toast(err.message || '保存头像失败');
            } finally {
              avSave.disabled = false;
            }
          });
        }
        if (avClear) {
          avClear.addEventListener('click', async () => {
            avClear.disabled = true;
            try {
              const res = await apiSend('PUT', '/api/me/avatar', { avatar: '' });
              if (res && res.user) {
                setCurrentUser(res.user);
                pendingAvatar = null;
                if (avUrl) avUrl.value = '';
                if (avHero) avHero.innerHTML = renderAvatarHtml(res.user, 'pp-avatar-box');
                if (avPreview) avPreview.innerHTML = renderAvatarHtml(res.user, 'pp-avatar-box is-sm');
                toast('已恢复默认印章头像');
              }
            } catch (err) {
              toast(err.message || '重置头像失败');
            } finally {
              avClear.disabled = false;
            }
          });
        }

        // 2. 修改外显 ID（真实 PUT /api/me/profile，不改登录账号）
        const dnView = document.getElementById('displayNameView');
        const dnForm = document.getElementById('displayNameForm');
        const dnInput = document.getElementById('displayNameInput');
        const dnText = document.getElementById('profileDisplayName');
        const editDnBtn = document.getElementById('editDisplayNameBtn');
        const cancelDnBtn = document.getElementById('cancelDisplayNameBtn');
        const saveDnBtn = document.getElementById('saveDisplayNameBtn');

        if (editDnBtn && dnView && dnForm && dnInput) {
          editDnBtn.addEventListener('click', () => {
            dnView.hidden = true;
            dnForm.hidden = false;
            dnInput.value = displayNameOf(state.user);
            dnInput.focus();
            dnInput.select();
          });
        }
        if (cancelDnBtn && dnView && dnForm) {
          cancelDnBtn.addEventListener('click', () => {
            dnForm.hidden = true;
            dnView.hidden = false;
          });
        }
        if (dnForm && dnInput) {
          dnForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const val = dnInput.value.trim();
            if (val.length < 2 || val.length > 20) {
              toast('外显 ID 长度需为 2~20 个字符');
              return;
            }
            if (saveDnBtn) saveDnBtn.disabled = true;
            try {
              const res = await apiSend('PUT', '/api/me/profile', { display_name: val });
              if (res && res.user) {
                setCurrentUser(res.user);
                if (dnText) dnText.textContent = displayNameOf(res.user);
                if (!res.user.avatar && avHero) avHero.innerHTML = renderAvatarHtml(res.user, 'pp-avatar-box');
                dnForm.hidden = true;
                dnView.hidden = false;
                toast(`外显 ID 已更新为「${displayNameOf(res.user)}」✓`);
              }
            } catch (err) {
              toast(err.message || '保存外显 ID 失败');
            } finally {
              if (saveDnBtn) saveDnBtn.disabled = false;
            }
          });
        }

        // 3. 编辑个人签名（真实 PUT /api/me/profile）
        const bioForm = document.getElementById('bioForm');
        const bioInput = document.getElementById('bioInput');
        const bioText = document.getElementById('profileBioText');
        const editBioBtn = document.getElementById('editBioBtn');
        const cancelBioBtn = document.getElementById('cancelBioBtn');
        const saveBioBtn = document.getElementById('saveBioBtn');
        if (editBioBtn && bioForm && bioInput) {
          editBioBtn.addEventListener('click', () => {
            bioForm.hidden = false;
            bioInput.focus();
          });
        }
        if (cancelBioBtn && bioForm) {
          cancelBioBtn.addEventListener('click', () => { bioForm.hidden = true; });
        }
        if (bioForm && bioInput) {
          bioForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const val = bioInput.value.trim().slice(0, 60);
            if (saveBioBtn) saveBioBtn.disabled = true;
            try {
              const res = await apiSend('PUT', '/api/me/profile', { bio: val });
              if (res && res.user) {
                setCurrentUser(res.user);
                if (bioText) bioText.textContent = `「${res.user.bio || '在白日梦咖啡馆小憩片刻。'}」`;
                bioForm.hidden = true;
                toast('签名已更新 ✓');
              }
            } catch (err) {
              toast(err.message || '保存签名失败');
            } finally {
              if (saveBioBtn) saveBioBtn.disabled = false;
            }
          });
        }

        // 4. 账号安全：修改密码 & 退出全部设备
        const secToggle = document.getElementById('securityToggleBtn');
        const secDrawer = document.getElementById('securityDrawer');
        const pwForm = document.getElementById('profilePwForm');
        const pwOld = document.getElementById('pwOldInput');
        const pwNew = document.getElementById('pwNewInput');
        const pwConfirm = document.getElementById('pwConfirmInput');
        const pwSaveBtn = document.getElementById('profilePwSaveBtn');
        const logoutAllBtn = document.getElementById('profileLogoutAllBtn');

        if (secToggle && secDrawer) {
          secToggle.addEventListener('click', () => {
            const open = secDrawer.hidden;
            secDrawer.hidden = !open;
            secToggle.textContent = open ? '收起安全设置' : '🔒 账号安全';
            if (open && pwOld) pwOld.focus();
          });
        }
        if (pwForm && pwOld && pwNew && pwConfirm) {
          pwForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const old_password = pwOld.value || '';
            const new_password = pwNew.value || '';
            if (new_password.length < 8 || new_password.length > 128) {
              toast('新密码长度需为 8~128 位');
              return;
            }
            if (new_password !== (pwConfirm.value || '')) {
              toast('两次输入的新密码不一致');
              return;
            }
            if (pwSaveBtn) pwSaveBtn.disabled = true;
            try {
              await apiSend('PUT', '/api/me/password', { old_password, new_password });
              pwOld.value = '';
              pwNew.value = '';
              pwConfirm.value = '';
              if (secDrawer) secDrawer.hidden = true;
              if (secToggle) secToggle.textContent = '🔒 账号安全';
              toast('密码已更新，其他设备旧会话已自动失效 ✓');
            } catch (err) {
              toast(err.message || '修改密码失败');
            } finally {
              if (pwSaveBtn) pwSaveBtn.disabled = false;
            }
          });
        }
        if (logoutAllBtn) {
          logoutAllBtn.addEventListener('click', async () => {
            if (!confirm('确定要退出全部已登录设备吗？当前设备也会一同退出，需要重新登录。')) return;
            logoutAllBtn.disabled = true;
            try {
              await apiSend('POST', '/api/logout-all', {});
              setCurrentUser(null);
              invalidateCache('menu');
              toast('已强制退出全部设备 ✓');
              location.hash = '#/login';
            } catch (err) {
              toast(err.message || '操作失败');
              logoutAllBtn.disabled = false;
            }
          });
        }

        // 5. 离座退出登录（真实 POST /api/logout）
        const logoutBtn = document.getElementById('profileLogoutBtn');
        if (logoutBtn) {
          logoutBtn.addEventListener('click', async () => {
            logoutBtn.disabled = true;
            try { await apiSend('POST', '/api/logout'); } catch (e) {}
            setCurrentUser(null);
            invalidateCache('menu');
            toast('已离座退出登录');
            location.hash = '#/menu';
          });
        }
      },
    };
  }

  /* ============================================================================
     迷你黑胶八音盒播放器（直连线上真实 /api/music & /api/albums）
     ============================================================================ */
  let musicCtrl = null;

  function initMusicBox() {
    // 双声道 CORS 安全设计：站内同源音频走 audio（直连 Web Audio AnalyserNode 真频谱），
    // 站外无 CORS 直链走 extAudio（永不因 CORS 静音，频谱优雅平滑降级为律动波）
    const audio = new Audio();
    audio.preload = 'metadata';
    const extAudio = new Audio();
    extAudio.preload = 'metadata';
    let activeAudio = audio;

    const preloader = new Audio();
    preloader.preload = 'metadata';
    let warmedSrc = '';
    const listeners = new Set();

    // Web Audio API 实时 FFT 分析器（懒加载）
    let audioCtx = null;
    let analyser = null;
    let freqBuf = null;
    let srcNodeReady = false;

    const isSameOriginSrc = (src) => {
      if (!src) return false;
      if (src.startsWith('/')) return true;
      try { return new URL(src, location.href).origin === location.origin; } catch (e) { return false; }
    };

    const ensureAnalyser = () => {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        if (!audioCtx) {
          audioCtx = new AC();
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.78;
          freqBuf = new Uint8Array(analyser.frequencyBinCount);
        }
        if (!srcNodeReady) {
          const srcNode = audioCtx.createMediaElementSource(audio);
          srcNode.connect(analyser);
          analyser.connect(audioCtx.destination);
          srcNodeReady = true;
        }
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        return true;
      } catch (e) {
        return false;
      }
    };

    // 标准 LRC 时间轴解析（支持 [mm:ss.xx] / [mm:ss.xxx] / 多时间标签 / 纯文本兜底）
    const parseLrc = (raw) => {
      const txt = String(raw || '').trim();
      if (!txt) return [];
      const timed = [];
      const plain = [];
      const tagRe = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
      const metaRe = /^\[(ti|ar|al|by|offset):/i;
      for (const lineRaw of txt.split(/\r?\n/)) {
        const line = lineRaw.trim();
        if (!line || metaRe.test(line)) continue;
        const times = [];
        let m;
        tagRe.lastIndex = 0;
        while ((m = tagRe.exec(line)) !== null) {
          const min = Number(m[1]) || 0;
          const sec = Number(m[2]) || 0;
          const fracStr = m[3] || '0';
          const frac = Number(fracStr) / Math.pow(10, fracStr.length);
          times.push(min * 60 + sec + frac);
        }
        const body = line.replace(tagRe, '').trim();
        if (times.length) {
          if (body) times.forEach(t => timed.push({ t, text: body }));
        } else if (body) {
          plain.push({ t: null, text: body });
        }
      }
      if (timed.length) {
        timed.sort((a, b) => a.t - b.t);
        return timed;
      }
      return plain;
    };

    const drawer = document.getElementById('musicDrawer');
    const trigger = document.getElementById('musicTrigger');
    const closeBtn = document.getElementById('musicClose');
    const vinylWrap = document.getElementById('vinylWrap');
    const songEl = document.getElementById('mdSong');
    const artistEl = document.getElementById('mdArtist');
    const albumPillEl = document.getElementById('mdAlbumPill');
    const miniSpecCanvas = document.getElementById('mdMiniSpec');
    const playBtn = document.getElementById('mdPlay');
    const prevBtn = document.getElementById('mdPrev');
    const nextBtn = document.getElementById('mdNext');
    const modeBtn = document.getElementById('mdMode');
    const muteBtn = document.getElementById('mdMute');
    const volEl = document.getElementById('mdVol');
    const seek = document.getElementById('mdSeek');
    const curEl = document.getElementById('mdCur');
    const durEl = document.getElementById('mdDur');
    const albumsEl = document.getElementById('mdAlbums');
    const listEl = document.getElementById('mdList');

    let tracks = [];
    let albums = [];
    let activeAlbum = 'all';
    let curIdx = -1;
    let playMode = 'list'; // 'list' | 'single' | 'shuffle'
    let loaded = false;
    let buffering = false;
    let curArtistLabel = 'Daydream Café BGM';
    let curLrcLines = [];
    let nextWarmTimer = null;
    let mdSpecRaf = 0;

    // 音量持久化
    let savedVol = Number(localStorage.getItem('cafe_bgm_vol'));
    if (!Number.isFinite(savedVol) || savedVol < 0 || savedVol > 1) savedVol = 0.78;
    let volume = savedVol;
    let muted = false;
    const applyVolume = () => {
      const v = muted ? 0 : volume;
      audio.volume = v;
      extAudio.volume = v;
      if (muteBtn) muteBtn.textContent = (muted || v <= 0.01) ? '🔇' : (v < 0.45 ? '🔉' : '🔊');
      if (volEl && document.activeElement !== volEl) volEl.value = String(Math.round(v * 100));
    };
    applyVolume();

    const modeMeta = () => {
      if (playMode === 'single') return { label: '单曲', title: '单曲循环（点击切换随机）' };
      if (playMode === 'shuffle') return { label: '随机', title: '随机播放（点击切换列表循环）' };
      return { label: '循环', title: '列表循环（点击切换单曲循环）' };
    };

    const ALBUM_PALETTE = ['#c4773e', '#5882a6', '#9b648f', '#4e8d77', '#b95848', '#7575a8', '#b88c3a'];
    const albumColor = (aid, fallbackIdx) => {
      if (aid === 'all') return 'var(--warm)';
      if (aid === 'none') return 'var(--ink-3)';
      const n = Number(aid);
      const idx = Number.isFinite(n) ? Math.abs(n) : (fallbackIdx || 0);
      return ALBUM_PALETTE[idx % ALBUM_PALETTE.length];
    };
    const albumNameOf = (aid) => {
      if (aid == null || aid === '') return '';
      const hit = albums.find(a => String(a.id) === String(aid));
      return hit ? hit.name : '';
    };

    const fmtSec = sec => {
      if (!isFinite(sec) || sec < 0) return '0:00';
      const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
      return `${m}:${String(s).padStart(2, '0')}`;
    };

    function warmTrack(src) {
      if (isSlowNetwork()) return;
      if (!src || src === warmedSrc || src === activeAudio.getAttribute('src')) return;
      warmedSrc = src;
      try {
        preloader.src = src;
        preloader.load();
      } catch (e) {}
    }

    function scheduleNextWarm() {
      clearTimeout(nextWarmTimer);
      if (isSlowNetwork() || tracks.length < 2 || curIdx < 0) return;
      nextWarmTimer = setTimeout(() => {
        if (activeAudio.paused || buffering) return;
        const nextIdx = (curIdx + 1) % tracks.length;
        if (tracks[nextIdx] && tracks[nextIdx].src) warmTrack(tracks[nextIdx].src);
      }, 8000);
    }

    function filteredTracks() {
      if (activeAlbum === 'all') return tracks;
      if (activeAlbum === 'none') return tracks.filter(t => t.album_id == null || t.album_id === '');
      return tracks.filter(t => String(t.album_id || '') === String(activeAlbum));
    }

    function findActiveLrcIdx() {
      if (!curLrcLines.length) return -1;
      if (curLrcLines[0].t == null) {
        if (!activeAudio.duration) return 0;
        const ratio = Math.max(0, Math.min(0.999, activeAudio.currentTime / activeAudio.duration));
        return Math.floor(ratio * curLrcLines.length);
      }
      const now = activeAudio.currentTime + 0.18;
      let hit = -1;
      for (let i = 0; i < curLrcLines.length; i++) {
        if (curLrcLines[i].t <= now) hit = i;
        else break;
      }
      return hit;
    }

    function paintList() {
      if (!listEl) return;
      const list = filteredTracks();
      const curTrack = tracks[curIdx];
      const isPlayingNow = !activeAudio.paused && !!activeAudio.src && !buffering;
      listEl.innerHTML = list.map((t, idx) => {
        const isCur = curTrack && curTrack.id === t.id;
        const isBuf = isCur && buffering;
        const isPlayRow = isCur && isPlayingNow;
        const aName = activeAlbum === 'all' ? albumNameOf(t.album_id) : '';
        const hasLrc = !!(t.lyrics && String(t.lyrics).trim());
        return `<button type="button" class="md-track${isCur ? ' is-cur' : ''}${isBuf ? ' is-buffering' : ''}${isPlayRow ? ' is-playing' : ''}" data-tid="${t.id}">
          <span class="md-tr-idx" aria-hidden="true">${
            isBuf
              ? '<span class="md-tr-spin"></span>'
              : (isPlayRow
                ? '<span class="md-eq-bars"><i></i><i></i><i></i></span>'
                : String(idx + 1).padStart(2, '0'))
          }</span>
          <span class="md-tr-main">
            <span class="md-tr-title-row">
              <span class="md-tr-title">${esc(t.title)}</span>
              ${hasLrc ? '<span class="md-tr-lrc" title="附同步歌词">词</span>' : ''}
            </span>
            <span class="md-tr-artist">${esc(t.artist || '白日梦咖啡馆')}</span>
          </span>
          ${isBuf
            ? '<span class="md-track-buf">缓冲中</span>'
            : (aName ? `<span class="md-tr-alb" style="--alb-c:${albumColor(t.album_id, idx)}">${esc(aName)}</span>` : '')}
        </button>`;
      }).join('') || '<div class="md-empty">这张唱片柜里还没有放入曲目</div>';

      listEl.querySelectorAll('.md-track').forEach(btn => {
        const tid = Number(btn.getAttribute('data-tid'));
        btn.addEventListener('click', () => {
          const i = tracks.findIndex(x => x.id === tid);
          if (i >= 0) playAt(i);
        });
      });
    }

    function paintAlbums() {
      if (!albumsEl) return;
      const curTrack = tracks[curIdx];
      const isPlayingNow = !activeAudio.paused && !!activeAudio.src && !buffering;
      const uncatCount = tracks.filter(t => t.album_id == null || t.album_id === '').length;
      const items = [
        { id: 'all', name: '全部曲目', count: tracks.length, color: 'var(--warm)', playing: isPlayingNow && curIdx >= 0 },
        ...albums.map((a, idx) => {
          const cnt = tracks.filter(t => String(t.album_id || '') === String(a.id)).length;
          const playingHere = isPlayingNow && curTrack && String(curTrack.album_id || '') === String(a.id);
          return { id: String(a.id), name: a.name, count: cnt, color: albumColor(a.id, idx), playing: playingHere };
        }),
      ];
      if (albums.length && uncatCount > 0) {
        const playingHere = isPlayingNow && curTrack && (curTrack.album_id == null || curTrack.album_id === '');
        items.push({ id: 'none', name: '未分辑', count: uncatCount, color: '#8e8880', playing: playingHere });
      }
      albumsEl.innerHTML = items.map(it => `
        <button type="button" class="md-alb-card${String(activeAlbum) === it.id ? ' is-on' : ''}${it.playing ? ' is-playing-alb' : ''}" data-aid="${esc(it.id)}" style="--alb-c:${it.color}">
          <span class="md-alb-disc" aria-hidden="true"></span>
          <span class="md-alb-name">${esc(it.name)}</span>
        </button>
      `).join('');
      albumsEl.querySelectorAll('button').forEach(b => {
        b.addEventListener('click', () => {
          activeAlbum = b.getAttribute('data-aid');
          paintAlbums();
          paintList();
        });
      });
    }

    function getSpectrum(outBars) {
      const n = outBars.length;
      const playing = !activeAudio.paused && !!activeAudio.src && !buffering;
      if (!playing) {
        outBars.fill(0);
        return false;
      }
      if (activeAudio === audio && analyser && freqBuf && audioCtx && audioCtx.state === 'running') {
        analyser.getByteFrequencyData(freqBuf);
        // 检查是否真有能量输出，防止刚唤醒的第一帧全 0
        let sum = 0;
        for (let k = 1; k < Math.min(44, freqBuf.length); k++) sum += freqBuf[k];
        if (sum > 0) {
          const usable = Math.min(46, freqBuf.length - 2);
          for (let i = 0; i < n; i++) {
            // 对数感分布：低频与中频多给一些空间，视觉更饱满耐看
            const ratio = Math.pow(i / Math.max(1, n - 1), 1.32);
            const idx = Math.min(usable, 1 + Math.floor(ratio * usable));
            const nextIdx = Math.min(usable, idx + 1);
            const v = (freqBuf[idx] * 0.72 + freqBuf[nextIdx] * 0.28) / 255;
            outBars[i] = Math.min(1, Math.pow(v, 1.08) * 1.08);
          }
          return true;
        }
      }
      // 站外无 CORS 直链或浏览器静音上下文兜底：柔和有机律动波
      const t = performance.now() * 0.0042;
      for (let i = 0; i < n; i++) {
        const p = i / Math.max(1, n - 1);
        const env = Math.sin(p * Math.PI) * 0.65 + 0.35;
        const w1 = 0.5 + 0.5 * Math.sin(t * 1.45 + i * 0.52);
        const w2 = 0.5 + 0.5 * Math.cos(t * 2.35 - i * 0.88);
        const w3 = 0.5 + 0.5 * Math.sin(t * 0.82 + i * 0.23);
        outBars[i] = Math.min(0.92, (0.14 + (w1 * 0.44 + w2 * 0.34 + w3 * 0.22) * 0.68) * env);
      }
      return false;
    }

    // 八音盒舞台底部的微型实时频谱（仅抽屉展开时运行）
    const mdRaw = new Float32Array(24);
    const mdSmooth = new Float32Array(24);
    const runMdMiniSpec = () => {
      if (!drawer || !drawer.classList.contains('is-open')) {
        mdSpecRaf = 0;
        return;
      }
      mdSpecRaf = requestAnimationFrame(runMdMiniSpec);
      if (!miniSpecCanvas) return;
      const rect = miniSpecCanvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 6) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(rect.width * dpr);
      const ch = Math.round(rect.height * dpr);
      if (miniSpecCanvas.width !== cw || miniSpecCanvas.height !== ch) {
        miniSpecCanvas.width = cw;
        miniSpecCanvas.height = ch;
      }
      const ctx = miniSpecCanvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, cw, ch);

      const playing = !activeAudio.paused && !!activeAudio.src && !buffering;
      getSpectrum(mdRaw);
      const mood = document.documentElement.getAttribute('data-mood') || 'morning';
      const step = cw / mdRaw.length;
      const bw = Math.max(2 * dpr, step * 0.54);
      ctx.fillStyle = mood === 'night' ? 'rgba(224, 180, 114, 0.36)' : 'rgba(196, 126, 58, 0.28)';
      for (let i = 0; i < mdRaw.length; i++) {
        const tgt = playing ? mdRaw[i] : 0.06;
        mdSmooth[i] += (tgt - mdSmooth[i]) * (tgt > mdSmooth[i] ? 0.35 : 0.14);
        const bh = Math.max(1.5 * dpr, mdSmooth[i] * ch * 0.92);
        const x = i * step + (step - bw) * 0.5;
        ctx.fillRect(x, ch - bh, bw, bh);
      }
    };
    const ensureMdSpecLoop = () => {
      if (!mdSpecRaf && drawer && drawer.classList.contains('is-open')) {
        mdSpecRaf = requestAnimationFrame(runMdMiniSpec);
      }
    };

    function syncPlayUI() {
      const playing = !activeAudio.paused && !!activeAudio.src && !buffering;
      const curTrack = tracks[curIdx];
      const curAlb = curTrack ? albumNameOf(curTrack.album_id) : '';
      if (vinylWrap) {
        vinylWrap.classList.toggle('is-playing', playing);
        vinylWrap.classList.toggle('is-buffering', buffering);
      }
      if (trigger) {
        trigger.classList.toggle('is-playing', playing);
        trigger.classList.toggle('is-buffering', buffering);
      }
      if (playBtn) {
        playBtn.classList.toggle('is-buffering', buffering);
        playBtn.innerHTML = buffering ? '<span class="md-spin" aria-label="缓冲中"></span>' : (playing ? '⏸' : '▶');
      }
      if (artistEl) {
        artistEl.classList.toggle('is-buffering', buffering);
        artistEl.textContent = buffering ? '正在缓冲旋律…' : curArtistLabel;
      }
      if (albumPillEl) {
        if (curAlb) {
          albumPillEl.textContent = curAlb;
          albumPillEl.hidden = false;
        } else {
          albumPillEl.hidden = true;
        }
      }
      if (modeBtn) {
        const mm = modeMeta();
        modeBtn.textContent = mm.label;
        modeBtn.title = mm.title;
        modeBtn.dataset.mode = playMode;
      }
      paintAlbums();
      paintList();
      emitMusic();
    }

    function snapshotMusic() {
      const playing = !activeAudio.paused && !!activeAudio.src && !buffering;
      const curTrack = tracks[curIdx] || null;
      const mm = modeMeta();
      return {
        tracks,
        albums,
        curIdx,
        curTrack,
        curAlbumName: curTrack ? albumNameOf(curTrack.album_id) : '',
        playing,
        buffering,
        shuffle: playMode === 'shuffle',
        playMode,
        modeLabel: mm.label,
        volume,
        muted,
        loaded,
        artistLabel: curArtistLabel,
        curTime: activeAudio.currentTime || 0,
        duration: activeAudio.duration || 0,
        curText: fmtSec(activeAudio.currentTime),
        durText: fmtSec(activeAudio.duration),
        seekVal: activeAudio.duration ? Math.round((activeAudio.currentTime / activeAudio.duration) * 100) : 0,
        hasLyrics: curLrcLines.length > 0,
        lrcLines: curLrcLines,
        activeLrcIdx: findActiveLrcIdx(),
      };
    }

    function emitMusic() {
      if (!listeners.size) return;
      const snap = snapshotMusic();
      listeners.forEach(fn => { try { fn(snap); } catch (e) {} });
    }

    function setBuffering(on) {
      if (buffering === on) return;
      buffering = on;
      syncPlayUI();
    }

    function playAt(idx) {
      if (!tracks[idx]) return;
      curIdx = idx;
      const t = tracks[idx];
      curArtistLabel = t.artist || '白日梦咖啡馆';
      curLrcLines = parseLrc(t.lyrics);
      if (songEl) songEl.textContent = t.title;
      if (curEl) curEl.textContent = '0:00';
      if (durEl) durEl.textContent = '0:00';
      if (seek) seek.value = '0';

      // 取消任何后台预热音频流，确保当前点播歌曲独享全部网络带宽
      clearTimeout(nextWarmTimer);
      try { preloader.pause(); preloader.removeAttribute('src'); preloader.load(); warmedSrc = ''; } catch (e) {}

      // 停掉另一声道
      const sameOrigin = isSameOriginSrc(t.src);
      const nextEl = sameOrigin ? audio : extAudio;
      const prevEl = sameOrigin ? extAudio : audio;
      try { prevEl.pause(); prevEl.removeAttribute('src'); prevEl.load(); } catch (e) {}
      activeAudio = nextEl;
      applyVolume();
      if (sameOrigin) ensureAnalyser();

      buffering = true;
      syncPlayUI();

      activeAudio.src = t.src;
      activeAudio.play().catch(err => {
        if (err && err.name === 'AbortError') return;
        setBuffering(false);
      });
    }

    async function ensureLoaded(force) {
      if (loaded && !force) return;
      loaded = true;
      try {
        const [ms, al] = await Promise.all([apiGet('/api/music'), apiGet('/api/albums')]);
        tracks = Array.isArray(ms) ? ms : [];
        albums = Array.isArray(al) ? al : [];
        if (activeAlbum !== 'all' && activeAlbum !== 'none' && !albums.some(a => String(a.id) === String(activeAlbum))) {
          activeAlbum = 'all';
        }
        if (curIdx >= 0 && tracks[curIdx]) {
          curLrcLines = parseLrc(tracks[curIdx].lyrics);
        }
      } catch (e) {}
      paintAlbums();
      paintList();
      emitMusic();
    }
    window.__reloadMusicBox = () => ensureLoaded(true);

    const togglePlayAction = async () => {
      if (!loaded) await ensureLoaded();
      if (!tracks.length) return;
      if (curIdx < 0) playAt(0);
      else if (activeAudio.paused) {
        if (activeAudio === audio) ensureAnalyser();
        if (activeAudio.readyState < 3) setBuffering(true);
        activeAudio.play().catch(() => setBuffering(false));
      } else {
        setBuffering(false);
        activeAudio.pause();
      }
    };

    const prevAction = async () => {
      if (!loaded) await ensureLoaded();
      if (!tracks.length) return;
      playAt((curIdx - 1 + tracks.length) % tracks.length);
    };

    const nextAction = async (fromEnded) => {
      if (!loaded) await ensureLoaded();
      if (!tracks.length) return;
      if (fromEnded && playMode === 'single' && curIdx >= 0) {
        activeAudio.currentTime = 0;
        activeAudio.play().catch(() => {});
        return;
      }
      if (playMode === 'shuffle' && tracks.length > 1) {
        let next = curIdx;
        for (let guard = 0; guard < 6 && next === curIdx; guard++) {
          next = Math.floor(Math.random() * tracks.length);
        }
        playAt(next);
        return;
      }
      playAt((curIdx + 1) % tracks.length);
    };

    const toggleModeAction = () => {
      playMode = playMode === 'list' ? 'single' : (playMode === 'single' ? 'shuffle' : 'list');
      syncPlayUI();
    };

    const setVolumeAction = (v) => {
      const clamped = Math.max(0, Math.min(1, Number(v)));
      if (!Number.isFinite(clamped)) return;
      volume = clamped;
      muted = clamped <= 0.005;
      if (!muted) {
        try { localStorage.setItem('cafe_bgm_vol', String(volume)); } catch (e) {}
      }
      applyVolume();
      emitMusic();
    };

    const toggleMuteAction = () => {
      if (muted || volume <= 0.005) {
        muted = false;
        if (volume <= 0.05) volume = 0.72;
      } else {
        muted = true;
      }
      applyVolume();
      emitMusic();
    };

    musicCtrl = {
      ensureLoaded,
      togglePlay: togglePlayAction,
      playAt: async idx => {
        if (!loaded) await ensureLoaded();
        if (tracks[idx]) playAt(idx);
      },
      prev: prevAction,
      next: () => nextAction(false),
      toggleShuffle: toggleModeAction,
      setVolume: setVolumeAction,
      toggleMute: toggleMuteAction,
      getSpectrum,
      seekPct: pct => {
        if (activeAudio.duration) activeAudio.currentTime = (Math.max(0, Math.min(100, pct)) / 100) * activeAudio.duration;
      },
      seekToSec: sec => {
        if (activeAudio.duration && Number.isFinite(sec)) {
          activeAudio.currentTime = Math.max(0, Math.min(activeAudio.duration, sec));
        }
      },
      openDrawer: () => {
        if (!drawer) return;
        drawer.classList.add('is-open');
        drawer.setAttribute('aria-hidden', 'false');
        ensureLoaded();
        ensureMdSpecLoop();
      },
      subscribe: fn => {
        listeners.add(fn);
        try { fn(snapshotMusic()); } catch (e) {}
        return () => listeners.delete(fn);
      },
    };

    if (trigger && drawer) {
      trigger.addEventListener('pointerenter', () => ensureLoaded());
      trigger.addEventListener('click', () => {
        const on = drawer.classList.toggle('is-open');
        drawer.setAttribute('aria-hidden', String(!on));
        if (on) {
          ensureLoaded();
          ensureMdSpecLoop();
          // 若当前有播放曲目，轻柔滚到视野中
          setTimeout(() => {
            const curRow = listEl && listEl.querySelector('.md-track.is-cur');
            if (curRow && curRow.scrollIntoView) curRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }, 120);
        }
      });
    }
    if (closeBtn && drawer) {
      closeBtn.addEventListener('click', () => {
        drawer.classList.remove('is-open');
        drawer.setAttribute('aria-hidden', 'true');
      });
    }
    if (playBtn) playBtn.addEventListener('click', togglePlayAction);
    if (prevBtn) prevBtn.addEventListener('click', prevAction);
    if (nextBtn) nextBtn.addEventListener('click', () => nextAction(false));
    if (modeBtn) modeBtn.addEventListener('click', toggleModeAction);
    if (muteBtn) muteBtn.addEventListener('click', toggleMuteAction);
    if (volEl) volEl.addEventListener('input', () => setVolumeAction(Number(volEl.value) / 100));
    if (albumsEl) {
      albumsEl.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && albumsEl.scrollWidth > albumsEl.clientWidth) {
          e.preventDefault();
          albumsEl.scrollLeft += e.deltaY;
        }
      }, { passive: false });
    }

    [audio, extAudio].forEach(el => {
      el.addEventListener('waiting', () => { if (el === activeAudio && !el.paused) setBuffering(true); });
      el.addEventListener('stalled', () => { if (el === activeAudio && !el.paused && el.readyState < 3) setBuffering(true); });
      el.addEventListener('playing', () => { if (el !== activeAudio) return; setBuffering(false); syncPlayUI(); scheduleNextWarm(); });
      el.addEventListener('canplay', () => { if (el === activeAudio && buffering && !el.paused && el.readyState >= 3) setBuffering(false); });
      el.addEventListener('play', () => { if (el === activeAudio) syncPlayUI(); });
      el.addEventListener('pause', () => { if (el === activeAudio) { setBuffering(false); syncPlayUI(); } });
      el.addEventListener('error', () => {
        if (el !== activeAudio) return;
        setBuffering(false);
        if (curIdx >= 0) toast('该曲目加载失败，请重试或切换下一首');
      });
      el.addEventListener('ended', () => { if (el === activeAudio) nextAction(true); });
      el.addEventListener('timeupdate', () => {
        if (el !== activeAudio) return;
        if (buffering && el.currentTime > 0) setBuffering(false);
        if (curEl) curEl.textContent = fmtSec(el.currentTime);
        if (durEl) durEl.textContent = fmtSec(el.duration);
        if (seek && el.duration && document.activeElement !== seek) seek.value = String(Math.round((el.currentTime / el.duration) * 100));
        emitMusic();
      });
    });
    if (seek) seek.addEventListener('input', () => {
      if (activeAudio.duration) activeAudio.currentTime = (Number(seek.value) / 100) * activeAudio.duration;
    });
  }

  /* ============================================================================
     视图 10：日系店长后台（Admin Studio — 全部 6 个管理模块，真实读写 D1 / R2）
     ============================================================================ */
  /* ============================================================================
     日系店长后台管理套件（全功能真实写入 D1 / R2）
     ============================================================================ */
  const adminDemo = {
    catFilter: 'all',
    query: '',
  };

  function requireAdminView() {
    if (state.user && state.user.role === 'admin') return null;
    return {
      html: `
        <div class="jp-page">
          <div class="jp-card" style="max-width:480px;margin:40px auto;text-align:center;padding:34px 28px">
            <h2 style="margin:0 0 8px;font-family:var(--font-serif)">需要店长权限</h2>
            <p style="margin:0 0 18px;font-size:13.5px;color:var(--ink-2)">此编辑室仅对站点管理员开放。请使用店长账号入座登录。</p>
            <div style="display:flex;gap:10px;justify-content:center">
              <a class="jp-btn is-primary" href="#/login">去登录</a>
              <a class="jp-btn" href="#/menu">返回主页</a>
            </div>
          </div>
        </div>
      `,
      navKey: '',
    };
  }

  function adminShell(activeTab, bodyHtml) {
    const tabs = [
      { id: 'articles', href: '#/admin', jp: '原稿', zh: '文章管理' },
      { id: 'new', href: '#/admin/new', jp: '執筆', zh: '写新文章' },
      { id: 'fx', href: '#/admin/fx', jp: '字効', zh: '特效工坊 ✦' },
      { id: 'atlas', href: '#/admin/atlas', jp: '海図', zh: '海图编排' },
      { id: 'calendar', href: '#/admin/calendar', jp: '星歴', zh: '星历编排' },
      { id: 'tea', href: '#/admin/tea', jp: '茶卓', zh: '星愿茶桌' },
      { id: 'users', href: '#/admin/users', jp: '常客', zh: '用户管理' },
      { id: 'music', href: '#/admin/music', jp: '音盒', zh: '八音盒' },
      { id: 'links', href: '#/admin/links', jp: '隣席', zh: '友链管理' },
      { id: 'characters', href: '#/admin/characters', jp: '絵巻', zh: '角色卡' },
    ];
    return `
      <div class="jp-page admin-page">
        <div class="jp-crumb"><a href="#/menu">主页</a> / 店长后台</div>
        <div class="admin-banner stagger" style="--i:0">
          <div class="ab-left">
            <div class="ab-seal"><span class="logo-mark-icon"></span></div>
            <div>
              <h1 class="ab-title">白日梦咖啡馆 · 店长编辑室</h1>
              <p class="ab-sub">管理全站章节、用户权限、八音盒曲目、友链与角色绘卷，所有修改实时同步至线上。</p>
            </div>
          </div>
          <div class="admin-actions">
            <a class="jp-btn is-sm" href="#/menu">← 返回主页</a>
            <a class="jp-btn is-primary is-sm" href="#/admin/new">＋ 写新文章</a>
          </div>
        </div>

        <nav class="admin-tabs stagger" style="--i:1" aria-label="后台模块导航">
          ${tabs.map(t => `
            <a class="admin-tab${activeTab === t.id ? ' is-on' : ''}" href="${t.href}">
              <span class="at-jp">${t.jp}</span><span>${t.zh}</span>
            </a>
          `).join('')}
        </nav>

        ${bodyHtml}
      </div>
    `;
  }

  function flattenMenuArticles(m) {
    const list = [];
    (m.main || []).forEach(ch => {
      (ch.sections || []).forEach(s => {
        list.push({
          ...s,
          category: 'main',
          chapter_no: ch.chapter_no,
          chapter_title: ch.chapter_title,
          displayTitle: `${chapterLabel(ch.chapter_no, ch.chapter_title)} ${ch.chapter_title} · ${s.section_title || s.title}`,
        });
      });
    });
    (m.personal || []).forEach(p => list.push({ ...p, category: 'personal', displayTitle: p.title }));
    (m.settings || []).forEach(s => list.push({ ...s, category: 'settings', displayTitle: s.title }));
    return list;
  }

  /* ---------- 后台 1.5：海图编排（所见即所得点图放点 + D1 云端持久化） ---------- */
  async function renderAdminAtlas() {
    const guard = requireAdminView();
    if (guard) return guard;
    const [m, atlasCustom] = await Promise.all([ensureMenu(), ensureAtlasCustom(true), ensureModule('atlas')]);
    const allSettings = (m && m.settings) || [];
    const body = `<div id="adminAtlasHost"></div>`;
    return {
      html: adminShell('atlas', body),
      bind() {
        const host = document.getElementById('adminAtlasHost');
        if (host && window.WorldAtlas) {
          window.WorldAtlas.mountAdminEditor(host, {
            allSettings,
            customConfig: atlasCustom || null,
            toast,
            playSfx,
            isPreview: false,
            async onSave(payload) {
              const res = await apiSend('PUT', '/api/admin/atlas', { custom: payload });
              state.atlasCustom = (res && res.custom) ? res.custom : payload;
              writeSessionCache('atlas', { custom: state.atlasCustom });
            },
            async onReset() {
              await apiSend('PUT', '/api/admin/atlas', { custom: null });
              state.atlasCustom = null;
              writeSessionCache('atlas', { custom: null });
            },
          });
        }
      },
    };
  }

  /* ---------- 后台 1.6：星历编排（所见即所得日期印章标记 + D1 云端持久化） ---------- */
  async function renderAdminCalendar() {
    const guard = requireAdminView();
    if (guard) return guard;
    const [m, calCustom] = await Promise.all([ensureMenu(), ensureCalendarCustom(true)]);
    const allMainSecs = [];
    ((m && m.main) || []).forEach(ch => (ch.sections || []).forEach(s => {
      allMainSecs.push({ id: s.id, title: s.section_title || s.title, cat: '主线' });
    }));
    const allArticles = [
      ...allMainSecs,
      ...((m && m.settings) || []).map(s => ({ id: s.id, title: s.title, cat: '设定' })),
    ];
    const body = `<div id="adminCalendarHost"></div>`;
    return {
      html: adminShell('calendar', body),
      bind() {
        const host = document.getElementById('adminCalendarHost');
        let edInst = null;
        if (host && window.StarCalendar && window.StarCalendar.mountAdminEditor) {
          edInst = window.StarCalendar.mountAdminEditor(host, {
            allArticles,
            customData: calCustom || null,
            toast,
            playSfx,
            isPreview: false,
            async onSave(payload) {
              const res = await apiSend('PUT', '/api/admin/calendar', { custom: payload });
              state.calendarCustom = (res && res.custom) ? res.custom : payload;
              writeSessionCache('calendar', { custom: state.calendarCustom });
            },
            async onReset() {
              await apiSend('PUT', '/api/admin/calendar', { custom: null });
              state.calendarCustom = null;
              writeSessionCache('calendar', { custom: null });
            },
          });
        }
        state._cleanup = () => {
          if (edInst && edInst.destroy) edInst.destroy();
        };
      },
    };
  }

  /* ---------- 后台 1.7：星愿茶话厅编排（角色专属音乐、卡片描述与台词 + D1 云端持久化） ---------- */
  async function renderAdminTeaTable() {
    const guard = requireAdminView();
    if (guard) return guard;
    const [musicRaw, teaCustom] = await Promise.all([
      apiGet('/api/music').catch(() => []),
      ensureTeaTableCustom(true),
      ensureModule('teaAdmin'),
    ]);
    const musicList = Array.isArray(musicRaw) ? musicRaw : [];
    const body = `<div id="adminTeaHost"></div>`;
    return {
      html: adminShell('tea', body),
      bind() {
        const host = document.getElementById('adminTeaHost');
        let edInst = null;
        if (host && window.TeaTableAdmin && window.TeaTableAdmin.mount) {
          edInst = window.TeaTableAdmin.mount(host, {
            musicList,
            customConfig: teaCustom || null,
            toast,
            playSfx,
            isPreview: false,
            previewSalonUrl: '/games/quality/?mode=tea',
            async onSave(payload) {
              const res = await apiSend('PUT', '/api/admin/tea-table', { custom: payload });
              state.teaTableCustom = (res && res.custom) ? res.custom : (payload || null);
              writeSessionCache('tea', { custom: state.teaTableCustom });
            },
            async onReset() {
              await apiSend('PUT', '/api/admin/tea-table', { custom: null });
              state.teaTableCustom = null;
              writeSessionCache('tea', { custom: null });
            },
          });
        }
        state._cleanup = () => {
          if (edInst && edInst.destroy) edInst.destroy();
        };
      },
    };
  }

  /* ---------- 后台 1：文章管理 + 小黑板 ---------- */
  async function renderAdminArticles() {
    const guard = requireAdminView();
    if (guard) return guard;
    const [m, board, chars] = await Promise.all([refreshMenuBg(), refreshBoardBg(), ensureCharacters()]);
    const charBySlug = new Map((chars || []).map(c => [String(c.slug), c]));
    let all = flattenMenuArticles(m);
    const totalChars = all.reduce((sum, x) => sum + Number(x.chars || 0), 0);
    const mainCount = all.filter(x => x.category === 'main').length;
    const personalCount = all.filter(x => x.category === 'personal').length;
    const settingsCount = all.filter(x => x.category === 'settings').length;

    const paintRows = () => {
      const q = adminDemo.query.trim().toLowerCase();
      const rows = all.filter(a => {
        const catOk = adminDemo.catFilter === 'all' || a.category === adminDemo.catFilter;
        const qOk = !q || String(a.displayTitle || '').toLowerCase().includes(q) || String(a.excerpt || '').toLowerCase().includes(q);
        return catOk && qOk;
      });
      return rows.map(a => {
        const pChar = a.category === 'personal'
          ? String(a.tags || '').split(/[,，]/).map(s => s.trim()).map(slug => charBySlug.get(slug)).find(Boolean)
          : null;
        const catLabel = a.category === 'main'
          ? '主线'
          : (a.category === 'personal' ? (pChar ? `个人章 · ${pChar.name}` : '个人章') : (a.setting_type || '设定'));
        const catCls = a.category === 'personal' ? ' is-personal' : (a.category === 'settings' ? ' is-settings' : '');
        return `
          <div class="admin-row" data-aid="${a.id}">
            <span class="ar-badge${catCls}">${esc(catLabel)}</span>
            <div class="ar-main">
              <div class="ar-title">${a.locked ? '🔒 ' : ''}${esc(a.displayTitle)}</div>
              <div class="ar-meta">ID #${a.id} · 更新于 ${esc(fmtTime(a.updated_at))}${a.tags ? ' · 标签：' + esc(a.tags) : ''}</div>
            </div>
            <div class="ar-stat">
              <div>约 ${Number(a.chars || 0).toLocaleString()} 字</div>
              <div style="font-size:11px;color:var(--ink-3)">${Number(a.comment_count || 0)} 条留言</div>
            </div>
            <div class="ar-ops">
              <a class="jp-btn is-sm" href="#/read/${a.id}">预览</a>
              <a class="jp-btn is-sm" href="#/admin/edit/${a.id}">编辑</a>
              <a class="jp-btn is-sm" href="/api/admin/export/txt/${a.id}" download>导出</a>
              <button class="jp-btn is-sm is-danger" type="button" data-del-art="${a.id}" data-del-title="${esc(a.displayTitle)}">删除</button>
            </div>
          </div>
        `;
      }).join('') || '<div class="jp-card" style="text-align:center;color:var(--ink-3)">没有找到符合条件的文章。</div>';
    };

    const body = `
      <div class="admin-kpi-grid stagger" style="--i:2">
        <div class="kpi-card">
          <div class="kpi-label">全站篇目</div>
          <div class="kpi-val">${all.length}</div>
          <div class="kpi-sub">主线 ${mainCount} · 个人 ${personalCount} · 设定 ${settingsCount}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">累计字数</div>
          <div class="kpi-val">${(totalChars / 10000).toFixed(1)}<span style="font-size:14px;font-weight:400"> 万字</span></div>
          <div class="kpi-sub">精确 ${totalChars.toLocaleString()} 字</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">主线卷数</div>
          <div class="kpi-val">${(m.main || []).length}</div>
          <div class="kpi-sub">含序章与正篇连载</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">剧透锁定词条</div>
          <div class="kpi-val">${all.filter(x => x.locked).length}</div>
          <div class="kpi-sub">仅店长可见正文</div>
        </div>
      </div>

      <!-- 节日彩蛋推送（后台一键控制前台彩蛋主题） -->
      ${window.CafeFestival ? window.CafeFestival.renderAdminCardHtml(esc, false) : ''}

      <!-- 店长小黑板快速编辑 -->
      <section class="jp-card stagger" style="--i:3;margin-bottom:20px;padding:18px 20px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px">
          <strong style="font-family:var(--font-serif);font-size:16px">店长小黑板文案（同步显示在书架与留言板）</strong>
          <button class="jp-btn is-sm is-primary" type="button" id="saveBoardBtn">保存黑板</button>
        </div>
        <textarea id="adminBoardInput" rows="2" style="width:100%;padding:10px 14px;border-radius:12px;border:1px solid var(--line-strong);background:var(--surface-solid);color:var(--ink);resize:vertical">${esc((board && board.note) || '')}</textarea>
      </section>

      <div class="admin-toolbar">
        <div class="pill-tabs" id="adminCatTabs">
          <button type="button" class="pill-tab${adminDemo.catFilter === 'all' ? ' is-on' : ''}" data-acat="all">全部 · ${all.length}</button>
          <button type="button" class="pill-tab${adminDemo.catFilter === 'main' ? ' is-on' : ''}" data-acat="main">主线 · ${mainCount}</button>
          <button type="button" class="pill-tab${adminDemo.catFilter === 'personal' ? ' is-on' : ''}" data-acat="personal">个人章 · ${personalCount}</button>
          <button type="button" class="pill-tab${adminDemo.catFilter === 'settings' ? ' is-on' : ''}" data-acat="settings">设定 · ${settingsCount}</button>
        </div>
        <div class="admin-actions">
          <div class="quick-search-box admin-search-box">
            <span class="qs-icon">⌕</span>
            <input type="search" id="adminArtSearch" value="${esc(adminDemo.query)}" placeholder="搜索标题或摘要…">
          </div>
          <a class="jp-btn is-sm" href="/api/admin/export/zip" download>导出 ZIP</a>
          <a class="jp-btn is-sm" href="/api/admin/export?format=json" download>备份 JSON</a>
        </div>
      </div>

      <div class="admin-list" id="adminArtList">${paintRows()}</div>
    `;

    return {
      html: adminShell('articles', body),
      navKey: '',
      bind() {
        const listEl = document.getElementById('adminArtList');
        const bindRowOps = () => {
          if (!listEl) return;
          listEl.querySelectorAll('[data-del-art]').forEach(btn => {
            btn.addEventListener('click', async () => {
              const id = btn.dataset.delArt;
              const title = btn.dataset.delTitle || ('#' + id);
              if (!confirm(`确定要永久删除《${title}》及其评论吗？`)) return;
              btn.disabled = true;
              try {
                await apiSend('DELETE', '/api/admin/articles/' + id);
                invalidateCache('menu');
                all = all.filter(x => String(x.id) !== String(id));
                listEl.innerHTML = paintRows();
                bindRowOps();
                toast(`已删除《${title}》`);
              } catch (err) {
                toast(err.message || '删除失败');
                btn.disabled = false;
              }
            });
          });
        };
        bindRowOps();
        if (window.CafeFestival) {
          window.CafeFestival.bindAdminCard({ toast, isPreview: false, apiSend });
        }

        document.querySelectorAll('#adminCatTabs .pill-tab').forEach(b => {
          b.addEventListener('click', () => {
            adminDemo.catFilter = b.dataset.acat;
            document.querySelectorAll('#adminCatTabs .pill-tab').forEach(x => x.classList.toggle('is-on', x === b));
            if (listEl) { listEl.innerHTML = paintRows(); bindRowOps(); }
          });
        });
        const sIn = document.getElementById('adminArtSearch');
        if (sIn) sIn.addEventListener('input', () => {
          adminDemo.query = sIn.value;
          if (listEl) { listEl.innerHTML = paintRows(); bindRowOps(); }
        });
        const saveB = document.getElementById('saveBoardBtn');
        const bIn = document.getElementById('adminBoardInput');
        if (saveB && bIn) saveB.addEventListener('click', async () => {
          saveB.disabled = true;
          try {
            await apiSend('PUT', '/api/admin/board', { note: bIn.value.trim() });
            invalidateCache('board');
            toast('店长小黑板已更新 ✓');
          } catch (err) {
            toast(err.message || '保存失败');
          } finally {
            saveB.disabled = false;
          }
        });
      },
    };
  }

  /* ---------- 后台 2：文章编辑器（左编右览 + 真 .docx 本地解析 + 真 Rich 实时预览 + 真写 D1） ---------- */
  async function renderAdminEditor(editId) {
    const guard = requireAdminView();
    if (guard) return guard;
    let init = {
      category: 'main',
      chapter_no: 1,
      chapter_title: '',
      section_no: 1,
      section_title: '',
      title: '',
      setting_type: '人物',
      summary: '',
      tags: '',
      locked: 0,
      source: '',
    };

    const [charsList, editArticle] = await Promise.all([
      ensureCharacters(),
      editId ? apiGet('/api/admin/articles/' + encodeURIComponent(editId)).catch(err => {
        toast(err.message || '载入文章失败');
        return null;
      }) : Promise.resolve(null),
    ]);
    const chars = Array.isArray(charsList) ? charsList : [];
    const charSlugSet = new Set(chars.map(c => String(c.slug)));

    if (editArticle) {
      const a = editArticle;
      init = {
        category: a.category || 'main',
        chapter_no: a.chapter_no != null ? a.chapter_no : 1,
        chapter_title: a.chapter_title || '',
        section_no: a.section_no != null ? a.section_no : 1,
        section_title: a.section_title || '',
        title: a.title || '',
        setting_type: a.chapter_title || '人物',
        summary: a.summary || '',
        tags: a.tags || '',
        locked: Number(a.locked) ? 1 : 0,
        source: a.source || a.content_text || '',
      };
    }

    const rawTagTokens = String(init.tags || '').split(/[,，]/).map(s => s.trim()).filter(Boolean);
    const initCharSlug = rawTagTokens.find(tok => charSlugSet.has(tok)) || '';
    const initDisplayTags = init.category === 'personal'
      ? rawTagTokens.filter(tok => tok !== initCharSlug).join(', ')
      : init.tags;

    const body = `
      <!-- 本地 .docx / .txt 拖拽导入区（真实接入 /js/docx.js） -->
      <div class="editor-dropzone stagger" style="--i:2" id="docxDropzone">
        <div class="ed-dz-text">
          <strong style="font-family:var(--font-serif);font-size:15px">📄 从 Word（.docx）或纯文本导入</strong>
          <div class="ed-dz-sub" style="font-size:12.5px;color:var(--ink-2);margin-top:2px">完全在浏览器本地解包，自动识别「第 N 章 / 第 N 节」并填入下方表单与正文</div>
        </div>
        <div class="admin-actions">
          <input type="file" id="docxFileInput" accept=".docx,.txt,.md" hidden>
          <button type="button" class="jp-btn is-sm is-primary" id="pickDocxBtn">选择本地文件</button>
        </div>
      </div>

      <!-- 移动端专属：编辑 / 预览分段切换（桌面端隐藏） -->
      <div class="ed-mobile-tabs" id="edMobileTabs" role="tablist" aria-label="编辑与预览切换">
        <div class="ed-mt-seg">
          <button type="button" class="ed-mt-btn is-on" data-ed-tab="edit" role="tab" aria-selected="true">编辑</button>
          <button type="button" class="ed-mt-btn" data-ed-tab="preview" role="tab" aria-selected="false">预览</button>
        </div>
        <span class="ed-mt-wc" id="edWordCountMob">0 字</span>
      </div>

      <div class="editor-grid stagger" style="--i:3" id="editorGrid" data-ed-view="edit">
        <!-- 左栏：元数据 + 富文本工具栏 + 标记编辑框 -->
        <section class="editor-panel ed-pane-write">
          <div class="form-grid is-meta-collapsed" id="edMetaGrid">
            <div class="form-field">
              <label for="edCat">所属分类</label>
              <select id="edCat">
                <option value="main"${init.category === 'main' ? ' selected' : ''}>主线故事</option>
                <option value="personal"${init.category === 'personal' ? ' selected' : ''}>个人章</option>
                <option value="settings"${init.category === 'settings' ? ' selected' : ''}>世界观设定</option>
              </select>
            </div>
            <div class="form-field" data-meta-extra="1">
              <label for="edLocked">公开状态</label>
              <select id="edLocked">
                <option value="0"${!init.locked ? ' selected' : ''}>公开可读</option>
                <option value="1"${init.locked ? ' selected' : ''}>🔒 剧透锁定（仅店长可读）</option>
              </select>
            </div>

            <div class="form-field" data-only="main">
              <label for="edChNo">章号（0 = 序章）</label>
              <input id="edChNo" type="number" min="0" value="${esc(init.chapter_no)}">
            </div>
            <div class="form-field" data-only="main">
              <label for="edChTitle">章标题</label>
              <input id="edChTitle" type="text" value="${esc(init.chapter_title)}" placeholder="如：如暖阳般和煦">
            </div>
            <div class="form-field" data-only="main">
              <label for="edSecNo">节号</label>
              <input id="edSecNo" type="number" min="1" value="${esc(init.section_no)}">
            </div>
            <div class="form-field" data-only="main">
              <label for="edSecTitle">节标题</label>
              <input id="edSecTitle" type="text" value="${esc(init.section_title)}" placeholder="如：新港来的青年">
            </div>

            <div class="form-field is-full" data-only="other">
              <label for="edTitle">文章 / 词条标题</label>
              <input id="edTitle" type="text" value="${esc(init.title)}" placeholder="输入篇名或词条名">
            </div>
            <div class="form-field" data-only="personal">
              <label for="edCharSlug">所属角色（归档至对应人物个人主页）</label>
              <select id="edCharSlug">
                <option value="">— 请选择对应角色 —</option>
                ${chars.map(c => {
                  const mark = c.mark ? `${c.mark} ` : '';
                  const lockHint = Number(c.locked) ? '（角色卡未解锁）' : '';
                  return `<option value="${esc(c.slug)}"${initCharSlug === String(c.slug) ? ' selected' : ''}>${esc(mark + c.name + ' · ' + c.slug + lockHint)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-field" data-only="settings">
              <label for="edType">设定分类 / 归属</label>
              <input id="edType" type="text" value="${esc(init.setting_type)}" placeholder="人物 / 地点 / 组织 / 其它">
            </div>
            <div class="form-field" data-only="other" data-meta-extra="1">
              <label for="edTags" id="edTagsLabel">标签 / 别名</label>
              <input id="edTags" type="text" value="${esc(initDisplayTags)}" placeholder="逗号分隔（选填）">
            </div>

            <div class="form-field is-full" data-meta-extra="1">
              <label for="edSummary">卡片简介（选填，填后替代正文摘录以防剧透）</label>
              <input id="edSummary" type="text" maxlength="300" value="${esc(init.summary)}" placeholder="留空则自动截取正文开头…">
            </div>
          </div>

          <button type="button" class="ed-meta-toggle" id="edMetaToggle" aria-expanded="false">更多选项 ▾</button>

          <div class="rich-toolbar" id="richToolbar">
            <div class="rt-group">
              <button type="button" class="rt-btn" data-act="bold" title="加粗（Ctrl+B）"><b>B</b> 加粗</button>
              <button type="button" class="rt-btn" data-act="h2" title="小标题">小标题</button>
              <button type="button" class="rt-btn" data-act="quote" title="引用">引用</button>
              <button type="button" class="rt-btn" data-act="hr" title="分隔线">分隔线</button>
              <button type="button" class="rt-btn" data-act="card" title="人物卡">人物卡</button>
              <button type="button" class="rt-btn" data-act="image" title="插入图片">图片</button>
            </div>
            <button type="button" class="rt-btn rt-more-btn" id="rtMoreBtn" aria-expanded="true">更多格式（39 种）▴</button>
          </div>

          <div class="rt-more-panel" id="rtMorePanel">
            <div class="rt-cat-row">
              <span class="rt-cat-cap">格式</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn" data-act="italic" title="斜体（Ctrl+I）"><i>I</i> 斜体</button>
                <button type="button" class="rt-btn" data-act="hl" title="高亮">高亮</button>
                <button type="button" class="rt-btn" data-act="del" title="划掉">划掉</button>
                <button type="button" class="rt-btn" data-act="zoom" title="行内相对放大">字大</button>
                <button type="button" class="rt-btn" data-act="center" title="整块居中">居中</button>
                <button type="button" class="rt-btn" data-act="big" title="整块放大">放大</button>
                <button type="button" class="rt-btn" data-act="small" title="整块缩小">缩小</button>
                <button type="button" class="rt-btn" data-act="hw" title="手写体 / 书信体">手写</button>
                <button type="button" class="rt-btn" data-act="kai" title="楷体">楷体</button>
              </div>
            </div>
            <div class="rt-cat-row">
              <span class="rt-cat-cap">颜色</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn c-r" data-act="c-r">红</button>
                <button type="button" class="rt-btn c-o" data-act="c-o">橙</button>
                <button type="button" class="rt-btn c-y" data-act="c-y">黄</button>
                <button type="button" class="rt-btn c-g" data-act="c-g">绿</button>
                <button type="button" class="rt-btn c-c" data-act="c-c">青</button>
                <button type="button" class="rt-btn c-b" data-act="c-b">蓝</button>
                <button type="button" class="rt-btn c-p" data-act="c-p">紫</button>
                <button type="button" class="rt-btn c-m" data-act="c-m">灰</button>
              </div>
            </div>
            <div class="rt-cat-row">
              <span class="rt-cat-cap">特殊字效</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn is-fx c-s" data-act="c-s" title="流金：关键设定出场，金色光带扫过">流金</button>
                <button type="button" class="rt-btn is-fx c-a" data-act="c-a" title="深渊：神明之名，暗红呼吸压迫感">深渊</button>
                <button type="button" class="rt-btn is-fx c-d" data-act="c-d" title="数码：隐世众之名，青色残影轻微抖动">数码</button>
                <button type="button" class="rt-btn is-fx c-v" data-act="c-v" title="幽影：梦与回忆，紫色薄雾轻飘">幽影</button>
                <button type="button" class="rt-btn is-fx" data-act="c-w" title="呓语：断续发虚的低语">呓语</button>
                <button type="button" class="rt-btn is-fx c-x" data-act="c-x" title="崩坏：信号故障错位切裂">崩坏</button>
                <button type="button" class="rt-btn is-fx" data-act="c-e" title="碑刻：凿进石槽下沉弹起">碑刻</button>
                <button type="button" class="rt-btn is-fx c-h" data-act="c-h" title="视界：黑洞引力吞噬色散">视界</button>
              </div>
            </div>
            <div class="rt-cat-row">
              <span class="rt-cat-cap">世界观</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn is-fx c-moon" data-act="c-moon" title="月华：月宫集团 / 月宫琉玥专属冷银月辉">月华</button>
                <button type="button" class="rt-btn is-fx c-veloria" data-act="c-veloria" title="镜湾：维洛利亚合众国 / 镜湾城区香槟棱镜倒影">镜湾</button>
                <button type="button" class="rt-btn is-fx c-aurea" data-act="c-aurea" title="天枢：奥里亚联邦 / 天枢城制式光学扫描">天枢</button>
                <button type="button" class="rt-btn is-fx c-chenhai" data-act="c-chenhai" title="烟雨：辰海共和国 / 云津青黛古墨朱砂印">烟雨</button>
                <button type="button" class="rt-btn is-fx c-tide" data-act="c-tide" title="汐光：汐凪双屿 / 主神『汐』澄海焦散波光">汐光</button>
                <button type="button" class="rt-btn is-fx c-star" data-act="c-star" title="双日：诺斯塔伽双恒星余晖与荧光星尘">双日</button>
                <button type="button" class="rt-btn is-fx c-amber" data-act="c-amber" title="暖萃：白日梦咖啡馆日常与手冲琥珀热气">暖萃</button>
              </div>
            </div>
            <div class="rt-cat-row">
              <span class="rt-cat-cap">结构</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn" data-act="h3">次级标题</button>
                <button type="button" class="rt-btn" data-act="scene">❧ 场景</button>
                <button type="button" class="rt-btn" data-act="epi">题记</button>
                <button type="button" class="rt-btn" data-act="time">时间标</button>
                <button type="button" class="rt-btn" data-act="beat">静默</button>
              </div>
            </div>
            <div class="rt-cat-row">
              <span class="rt-cat-cap">对白</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn" data-act="say">对白</button>
                <button type="button" class="rt-btn" data-act="whisper">低语</button>
                <button type="button" class="rt-btn" data-act="msg">消息气泡</button>
              </div>
            </div>
            <div class="rt-cat-row">
              <span class="rt-cat-cap">纸面</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn" data-act="letter">书信</button>
                <button type="button" class="rt-btn" data-act="doc">档案</button>
                <button type="button" class="rt-btn" data-act="memo">便签</button>
                <button type="button" class="rt-btn" data-act="seal">印章</button>
                <button type="button" class="rt-btn" data-act="redact">涂黑</button>
              </div>
            </div>
            <div class="rt-cat-row">
              <span class="rt-cat-cap">氛围</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn" data-act="log">日志</button>
                <button type="button" class="rt-btn" data-act="board">黑板</button>
                <button type="button" class="rt-btn" data-act="broadcast">广播</button>
                <button type="button" class="rt-btn" data-act="dream">梦境</button>
              </div>
            </div>
            <div class="rt-cat-row">
              <span class="rt-cat-cap">链接提示</span>
              <div class="rt-cat-btns">
                <button type="button" class="rt-btn" data-act="wiki">[[互链]]</button>
                <button type="button" class="rt-btn" data-act="wiki-alias">[[别名]]</button>
                <button type="button" class="rt-btn" data-act="note">提示块</button>
                <button type="button" class="rt-btn" data-act="spoiler">剧透折叠</button>
              </div>
            </div>
          </div>
          <textarea class="editor-textarea" id="edSource" placeholder="一行一段，支持上方全部 39 种原站排版与动态字效标记…">${esc(init.source)}</textarea>
        </section>

        <!-- 右栏：日系文库本纸感实时预览 -->
        <section class="editor-panel ed-pane-preview">
          <div class="card-head" style="margin-bottom:12px">
            <h2 style="font-size:17px">文库本实时预览 <span class="ch-jp">LIVE PREVIEW</span></h2>
            <span id="edWordCount" style="font-size:12px;color:var(--ink-3)">0 字</span>
          </div>
          <div class="editor-preview-box">
            <div class="reader-prose" id="edPreviewProse"></div>
          </div>
        </section>
      </div>

      <div class="editor-save-bar">
        <span class="esb-note" style="font-size:12.5px;color:var(--ink-2)">${editId ? `正在编辑文章 #${esc(editId)}` : '新建原稿草稿'} · 实时同步「朝 / 夕 / 夜」纸色</span>
        <div class="admin-actions esb-actions">
          <a class="jp-btn is-sm" href="#/admin">返回列表</a>
          <button type="button" class="jp-btn is-primary" id="edSaveBtn">${editId ? '保存修改' : '发布文章'}</button>
        </div>
      </div>
    `;

    return {
      html: adminShell('new', body),
      navKey: '',
      bind() {
        const catEl = document.getElementById('edCat');
        const srcEl = document.getElementById('edSource');
        const prevEl = document.getElementById('edPreviewProse');
        const wcEl = document.getElementById('edWordCount');
        const wcMobEl = document.getElementById('edWordCountMob');
        const edGrid = document.getElementById('editorGrid');
        const metaGrid = document.getElementById('edMetaGrid');
        const metaToggle = document.getElementById('edMetaToggle');

        const syncFields = () => {
          const cat = catEl ? catEl.value : 'main';
          const isMain = cat === 'main';
          const isPersonal = cat === 'personal';
          const isSettings = cat === 'settings';
          document.querySelectorAll('[data-only="main"]').forEach(el => { el.style.display = isMain ? '' : 'none'; });
          document.querySelectorAll('[data-only="other"]').forEach(el => { el.style.display = isMain ? 'none' : ''; });
          document.querySelectorAll('[data-only="personal"]').forEach(el => { el.style.display = isPersonal ? '' : 'none'; });
          document.querySelectorAll('[data-only="settings"]').forEach(el => { el.style.display = isSettings ? '' : 'none'; });
          const tagsLabel = document.getElementById('edTagsLabel');
          if (tagsLabel) {
            tagsLabel.textContent = isPersonal ? '额外标签（选填，已自动关联所选角色）' : '标签 / 别名（逗号分隔）';
          }
        };
        const syncPreview = () => {
          if (!srcEl || !prevEl) return;
          const html = window.Rich ? window.Rich.render(srcEl.value) : esc(srcEl.value).replace(/\n/g, '<br>');
          prevEl.innerHTML = html;
          prevEl.querySelectorAll('.rc-redact').forEach(el => {
            el.addEventListener('click', () => el.classList.toggle('is-open'));
          });
          enhanceFx(prevEl);
          const len = srcEl.value.replace(/\s+/g, '').length;
          const wcText = `约 ${len.toLocaleString()} 字`;
          if (wcEl) wcEl.textContent = wcText;
          if (wcMobEl) wcMobEl.textContent = wcText;
        };
        syncFields();
        syncPreview();
        if (catEl) catEl.addEventListener('change', syncFields);
        if (srcEl) srcEl.addEventListener('input', syncPreview);

        // 移动端专属：编辑 / 预览顶部切换 + 次要选项折叠
        document.querySelectorAll('#edMobileTabs [data-ed-tab]').forEach(btn => {
          btn.addEventListener('click', () => {
            const view = btn.getAttribute('data-ed-tab') || 'edit';
            if (edGrid) edGrid.setAttribute('data-ed-view', view);
            document.querySelectorAll('#edMobileTabs [data-ed-tab]').forEach(x => {
              const on = x === btn;
              x.classList.toggle('is-on', on);
              x.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            if (view === 'preview') syncPreview();
          });
        });

        if (metaToggle && metaGrid) {
          metaToggle.addEventListener('click', () => {
            const collapsed = metaGrid.classList.toggle('is-meta-collapsed');
            metaToggle.setAttribute('aria-expanded', String(!collapsed));
            metaToggle.textContent = collapsed ? '更多选项 ▾' : '收起选项 ▴';
          });
        }

        // 完整 39 种富文本工具栏 + 抽屉展开/收起（手机端默认收起，避免按钮海淹没输入框）
        const moreBtn = document.getElementById('rtMoreBtn');
        const morePanel = document.getElementById('rtMorePanel');
        if (moreBtn && morePanel) {
          if (window.innerWidth <= 960) {
            morePanel.hidden = true;
            moreBtn.setAttribute('aria-expanded', 'false');
            moreBtn.textContent = '更多格式 ▾';
          }
          moreBtn.addEventListener('click', () => {
            const hidden = morePanel.hidden = !morePanel.hidden;
            moreBtn.setAttribute('aria-expanded', String(!hidden));
            moreBtn.textContent = hidden
              ? (window.innerWidth <= 640 ? '更多格式 ▾' : '更多格式（39 种）▾')
              : (window.innerWidth <= 640 ? '收起格式 ▴' : '更多格式（39 种）▴');
          });
        }

        const runAct = (act) => {
          if (!srcEl || !window.Rich) return;
          const R = window.Rich;
          const colorMatch = /^c-([rybgocpmsadvwxeh]|moon|veloria|aurea|chenhai|tide|star|amber)$/.exec(act);
          if (colorMatch) {
            const k = colorMatch[1];
            const labels = {
              r:'红色', o:'橙色', y:'黄色', g:'绿色', c:'青色', b:'蓝色', p:'紫色', m:'灰色',
              s:'流金设定', a:'深渊之名', d:'数码残影', v:'幽影旧梦', w:'断续呓语', x:'崩坏信号', e:'石碑铭刻', h:'黑洞视界',
              moon:'月宫集团', veloria:'维洛利亚合众国', aurea:'奥里亚联邦', chenhai:'辰海共和国', tide:'汐凪双屿', star:'诺斯塔伽', amber:'白日梦咖啡馆',
            };
            R.surround(srcEl, `{{${k}|`, '}}', labels[k] || '文字');
          } else if (act === 'bold') R.surround(srcEl, '**', '**', '加粗文字');
          else if (act === 'italic') R.surround(srcEl, '*', '*', '斜体文字');
          else if (act === 'hl') R.surround(srcEl, '==', '==', '重点文字');
          else if (act === 'del') R.surround(srcEl, '~~', '~~', '删去的字');
          else if (act === 'zoom') R.surround(srcEl, '^^', '^^', '放大文字');
          else if (act === 'redact') R.surround(srcEl, '%%', '%%', '点一下显形');
          else if (act === 'wiki') R.surround(srcEl, '[[', ']]', '神代桐悠');
          else if (act === 'wiki-alias') R.surround(srcEl, '[[词条名|', ']]', '显示文字');
          else if (act === 'h2') R.prefixLines(srcEl, '## ');
          else if (act === 'h3') R.prefixLines(srcEl, '### ');
          else if (act === 'quote') R.prefixLines(srcEl, '> ');
          else if (act === 'hr') R.insertBlock(srcEl, '---');
          else if (act === 'scene') R.insertBlock(srcEl, ':::scene');
          else if (act === 'beat') R.insertBlock(srcEl, ':::beat ·');
          else if (act === 'time') R.insertBlock(srcEl, ':::time 汐凪岛 · 凌晨四点 · 细雨');
          else if (act === 'center') R.insertBlock(srcEl, ':::center\n居中文字\n:::');
          else if (act === 'big') R.insertBlock(srcEl, ':::big\n整块放大文字\n:::');
          else if (act === 'small') R.insertBlock(srcEl, ':::small\n注解或细小文字\n:::');
          else if (act === 'hw') R.insertBlock(srcEl, ':::hw\n手写体便条或信笺……\n:::');
          else if (act === 'kai') R.insertBlock(srcEl, ':::kai\n楷体引文或碑记……\n:::');
          else if (act === 'epi') R.insertBlock(srcEl, ':::epi 出处 / 署名\n放在章首的一句题记……\n:::');
          else if (act === 'say') R.insertBlock(srcEl, ':::say 潮見柒乃 | 咖啡师\n「台词内容」\n:::');
          else if (act === 'whisper') R.insertBlock(srcEl, ':::whisper\n几乎听不清的一句轻话……\n:::');
          else if (act === 'msg') R.insertBlock(srcEl, ':::msg 潮見柒乃\n- 14:02 系统提示\n来客：店长在吗？\n潮見柒乃：在的。\n:::');
          else if (act === 'letter') R.insertBlock(srcEl, ':::letter 一封来信 | 署名人\n信件正文……\n:::');
          else if (act === 'doc') R.insertBlock(srcEl, ':::doc 调研档案 · 编号 07\n档案记录内容……\n:::');
          else if (act === 'memo') R.insertBlock(srcEl, ':::memo 今日特调\n贴在吧台的一张黄纸便签……\n:::');
          else if (act === 'seal') R.insertBlock(srcEl, ':::seal 驳回\n:::');
          else if (act === 'log') R.insertBlock(srcEl, ':::log 监控日志\n03:12 东侧门禁触发\n03:14 画面恢复正常\n:::');
          else if (act === 'board') R.insertBlock(srcEl, ':::board 今日黑板\n晚潮将至，热拿铁半价\n:::');
          else if (act === 'broadcast') R.insertBlock(srcEl, ':::broadcast 港口广播\n各位旅客请注意，末班渡轮即将离港。\n:::');
          else if (act === 'dream') R.insertBlock(srcEl, ':::dream\n镜面海无风无浪，倒映着另一座天空……\n:::');
          else if (act === 'card') R.insertBlock(srcEl, ':::card 角色名 | 称号\n@ 一句话档案\n详细描述……\n:::');
          else if (act === 'note') R.insertBlock(srcEl, ':::note 提示标题\n提示块正文……\n:::');
          else if (act === 'spoiler') R.insertBlock(srcEl, ':::spoiler 剧透预警\n展开后可见的内容……\n:::');
          else if (act === 'image') {
            const pickImg = document.createElement('input');
            pickImg.type = 'file';
            pickImg.accept = 'image/png,image/jpeg,image/webp,image/gif';
            pickImg.onchange = async () => {
              const file = pickImg.files && pickImg.files[0];
              if (!file) return;
              toast('正在上传配图…');
              try {
                const dataUrl = await new Promise((resolve, reject) => {
                  const rd = new FileReader();
                  rd.onload = () => resolve(rd.result);
                  rd.onerror = () => reject(new Error('读取图片失败'));
                  rd.readAsDataURL(file);
                });
                const res = await apiSend('POST', '/api/media', { name: file.name, data: dataUrl });
                if (res && res.url) {
                  R.insertBlock(srcEl, `![${file.name.replace(/\.[^.]+$/, '')}](${res.url})`);
                  syncPreview();
                  toast('配图已上传并插入正文 ✓');
                }
              } catch (err) {
                toast(err.message || '图片上传失败');
              }
            };
            pickImg.click();
            return;
          }
          syncPreview();
        };

        const bindBar = (el) => {
          if (!el) return;
          el.addEventListener('click', e => {
            const b = e.target.closest('[data-act]');
            if (b) runAct(b.dataset.act);
          });
        };
        bindBar(document.getElementById('richToolbar'));
        bindBar(morePanel);

        if (srcEl) {
          srcEl.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); runAct('bold'); }
            else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') { e.preventDefault(); runAct('italic'); }
          });
        }

        // 真实 .docx / .txt 本地解析
        const dz = document.getElementById('docxDropzone');
        const fin = document.getElementById('docxFileInput');
        const pbtn = document.getElementById('pickDocxBtn');
        const handleFile = async (file) => {
          if (!file || !window.DocxImport) return;
          try {
            const parsed = await window.DocxImport.parseFile(file);
            if (parsed.plain && srcEl) { srcEl.value = parsed.plain; syncPreview(); }
            if (parsed.meta) {
              if (parsed.meta.chapter_no) document.getElementById('edChNo').value = parsed.meta.chapter_no;
              if (parsed.meta.chapter_title) document.getElementById('edChTitle').value = parsed.meta.chapter_title;
              if (parsed.meta.section_no) document.getElementById('edSecNo').value = parsed.meta.section_no;
              if (parsed.meta.section_title) document.getElementById('edSecTitle').value = parsed.meta.section_title;
              if (parsed.meta.title) document.getElementById('edTitle').value = parsed.meta.title;
            }
            toast(`已本地解析《${file.name}》（约 ${parsed.chars || 0} 字）✓`);
          } catch (err) {
            toast('解析失败：' + (err && err.message ? err.message : '格式不支持'));
          }
        };
        if (pbtn && fin) pbtn.addEventListener('click', () => fin.click());
        if (fin) fin.addEventListener('change', () => fin.files[0] && handleFile(fin.files[0]));
        if (dz) {
          dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('is-drag'); });
          dz.addEventListener('dragleave', () => dz.classList.remove('is-drag'));
          dz.addEventListener('drop', e => {
            e.preventDefault();
            dz.classList.remove('is-drag');
            if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
          });
        }

        const saveBtn = document.getElementById('edSaveBtn');
        if (saveBtn) saveBtn.addEventListener('click', async () => {
          const category = (document.getElementById('edCat').value || 'main');
          const locked = Number(document.getElementById('edLocked').value || 0);
          const source = srcEl ? srcEl.value : '';
          if (!source.trim()) { toast('正文不能为空'); return; }
          const payload = {
            category,
            locked,
            source,
            summary: (document.getElementById('edSummary').value || '').trim(),
            tags: (document.getElementById('edTags').value || '').trim(),
          };
          if (category === 'main') {
            payload.chapter_no = parseInt(document.getElementById('edChNo').value, 10);
            payload.chapter_title = (document.getElementById('edChTitle').value || '').trim();
            payload.section_no = parseInt(document.getElementById('edSecNo').value, 10);
            payload.section_title = (document.getElementById('edSecTitle').value || '').trim();
          } else if (category === 'personal') {
            const charSlugEl = document.getElementById('edCharSlug');
            const charSlug = (charSlugEl ? charSlugEl.value : '').trim();
            if (!charSlug) {
              toast('请先选择这篇个人章对应的角色');
              if (charSlugEl) charSlugEl.focus();
              return;
            }
            const extraTags = payload.tags
              .split(/[,，]/)
              .map(s => s.trim())
              .filter(tok => tok && !charSlugSet.has(tok));
            const pickedChar = chars.find(c => String(c.slug) === charSlug);
            payload.title = (document.getElementById('edTitle').value || '').trim();
            payload.tags = [charSlug, ...extraTags].join(',');
            payload.chapter_title = pickedChar ? pickedChar.name : '';
          } else {
            payload.title = (document.getElementById('edTitle').value || '').trim();
            payload.chapter_title = (document.getElementById('edType').value || '').trim();
          }
          saveBtn.disabled = true;
          try {
            const saved = editId
              ? await apiSend('PUT', '/api/admin/articles/' + encodeURIComponent(editId), payload)
              : await apiSend('POST', '/api/admin/articles', payload);
            invalidateCache('menu');
            toast(editId ? '文章已保存更新 ✓' : '新文章已发布 ✓');
            if (saved && saved.id) location.hash = '#/read/' + saved.id;
            else location.hash = '#/admin';
          } catch (err) {
            toast(err.message || '保存失败');
          } finally {
            saveBtn.disabled = false;
          }
        });
      },
    };
  }

  /* ---------- 后台 3：用户管理（常客名册，真实写库） ---------- */
  async function renderAdminUsers() {
    const guard = requireAdminView();
    if (guard) return guard;
    let users = [];
    try { users = await apiGet('/api/admin/users'); } catch (err) { toast(err.message || '读取用户列表失败'); }
    if (!Array.isArray(users)) users = [];

    const paintRoster = () => users.map(u => {
      const shown = (u.display_name && String(u.display_name).trim()) || u.username;
      const isMe = state.user && Number(state.user.id) === Number(u.id);
      return `
        <article class="roster-card" data-uid="${u.id}">
          <div class="rc-top">
            <div class="ci-avatar"><span>${esc((shown || '客')[0])}</span></div>
            <div style="min-width:0;flex:1">
              <strong style="font-family:var(--font-serif);font-size:16px">${esc(shown)}</strong>
              <div style="font-size:11.5px;color:var(--ink-3)">@${esc(u.username)} · UID #${u.id}</div>
            </div>
            <span class="rc-role${u.role === 'admin' ? ' is-admin' : ''}">${u.role === 'admin' ? '店长' : '常客'}</span>
          </div>
          <div style="font-size:12px;color:var(--ink-2)">注册：${esc(fmtTime(u.created_at))} · 累计登录 ${Number(u.login_days) || 1} 天</div>
          <div style="font-size:12px;color:var(--ink-3)">最近到访：${esc(fmtTime(u.last_login))}</div>
          <div class="admin-actions" style="margin-top:auto">
            ${isMe ? '<span style="font-size:12px;color:var(--ink-3)">当前账号</span>' : `
              <button type="button" class="jp-btn is-sm" data-toggle-role="${u.id}">${u.role === 'admin' ? '降为常客' : '设为店长'}</button>
              <button type="button" class="jp-btn is-sm" data-reset-pw="${u.id}">重置密码</button>
              <button type="button" class="jp-btn is-sm is-danger" data-del-user="${u.id}">注销账号</button>
            `}
          </div>
        </article>
      `;
    }).join('') || '<p style="color:var(--ink-3)">暂无注册用户。</p>';

    const body = `<div class="user-roster stagger" style="--i:2" id="adminUserRoster">${paintRoster()}</div>`;

    return {
      html: adminShell('users', body),
      navKey: '',
      bind() {
        const box = document.getElementById('adminUserRoster');
        const wire = () => {
          if (!box) return;
          box.querySelectorAll('[data-toggle-role]').forEach(btn => {
            btn.addEventListener('click', async () => {
              const uid = Number(btn.dataset.toggleRole);
              const u = users.find(x => Number(x.id) === uid);
              if (!u) return;
              const nextRole = u.role === 'admin' ? 'user' : 'admin';
              if (!confirm(`确定将「${u.username}」身份修改为${nextRole === 'admin' ? '店长' : '常客'}吗？`)) return;
              btn.disabled = true;
              try {
                await apiSend('PUT', '/api/admin/users/' + uid, { role: nextRole });
                u.role = nextRole;
                box.innerHTML = paintRoster();
                wire();
                toast(`已将「${u.username}」设为${nextRole === 'admin' ? '店长' : '常客'} ✓`);
              } catch (err) { toast(err.message || '修改失败'); btn.disabled = false; }
            });
          });
          box.querySelectorAll('[data-reset-pw]').forEach(btn => {
            btn.addEventListener('click', async () => {
              const uid = Number(btn.dataset.resetPw);
              const u = users.find(x => Number(x.id) === uid);
              const label = u ? u.username : ('#' + uid);
              const np = window.prompt(`为「${label}」设置临时新密码（8~128 位；设置后其旧设备登录态会立即失效）：`);
              if (np === null) return;
              const clean = String(np);
              if (clean.length < 8 || clean.length > 128) {
                toast('新密码长度需为 8~128 位');
                return;
              }
              btn.disabled = true;
              try {
                await apiSend('PUT', '/api/admin/users/' + uid + '/password', { new_password: clean });
                toast(`已重置「${label}」的密码并作废其旧会话 ✓`);
              } catch (err) {
                toast(err.message || '重置失败');
              } finally {
                btn.disabled = false;
              }
            });
          });
          box.querySelectorAll('[data-del-user]').forEach(btn => {
            btn.addEventListener('click', async () => {
              const uid = Number(btn.dataset.delUser);
              const u = users.find(x => Number(x.id) === uid);
              if (!confirm(`确定要永久注销账号「${u ? u.username : uid}」吗？其历史留言会保留为「已注销」。`)) return;
              btn.disabled = true;
              try {
                await apiSend('DELETE', '/api/admin/users/' + uid);
                users = users.filter(x => Number(x.id) !== uid);
                box.innerHTML = paintRoster();
                wire();
                toast(`已注销「${u ? u.username : uid}」`);
              } catch (err) { toast(err.message || '注销失败'); btn.disabled = false; }
            });
          });
        };
        wire();
      },
    };
  }

  /* ---------- 后台 4：八音盒曲目、专辑分类与 R2 音频资源清理 ---------- */
  async function renderAdminMusic() {
    const guard = requireAdminView();
    if (guard) return guard;
    let music = [], albums = [];
    try {
      const [ms, al] = await Promise.all([apiGet('/api/music'), apiGet('/api/albums')]);
      music = Array.isArray(ms) ? ms : [];
      albums = Array.isArray(al) ? al : [];
    } catch (e) {}

    const albumOptionsHtml = (selectedId) => [
      `<option value=""${selectedId == null || selectedId === '' ? ' selected' : ''}>未分辑</option>`,
      ...albums.map(a => `<option value="${a.id}"${Number(selectedId) === Number(a.id) ? ' selected' : ''}>${esc(a.name)}</option>`)
    ].join('');

    const fmtBytes = (b) => {
      const n = Number(b) || 0;
      if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
      if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
      return n + ' B';
    };

    const body = `
      <div class="admin-split stagger" style="--i:2">
        <section class="editor-panel">
          <div class="card-head" style="margin-bottom:14px">
            <h2 style="font-size:18px" id="msFormHeading">上传音频与新增曲目 <span class="ch-jp">R2 STORAGE</span></h2>
          </div>
          <div class="editor-dropzone" style="margin-bottom:14px">
            <div>
              <strong style="font-size:13.5px">🎵 上传 MP3 / M4A / OGG 到 R2 存储</strong>
              <div style="font-size:12px;color:var(--ink-2)">单首上限 20MB，上传完成后自动填入曲目地址</div>
            </div>
            <label class="jp-btn is-sm" style="cursor:pointer">
              选择音频
              <input type="file" id="audioUploadInput" accept="audio/*" hidden>
            </label>
          </div>

          <form id="adminMusicForm">
            <input type="hidden" id="msEditId" value="">
            <div class="form-grid">
              <div class="form-field is-full">
                <label>曲名</label>
                <input name="title" id="msTitle" type="text" placeholder="如：汐凪岛午后的雨" required>
              </div>
              <div class="form-field">
                <label>作曲 / 歌手</label>
                <input name="artist" id="msArtist" type="text" placeholder="选填">
              </div>
              <div class="form-field">
                <label>归属专辑</label>
                <select name="album_id" id="msAlbum">
                  ${albumOptionsHtml('')}
                </select>
              </div>
              <div class="form-field is-full">
                <label>音频直链 / R2 路径</label>
                <input name="src" id="msSrc" type="text" placeholder="/api/music/file/... 或 https://..." required>
              </div>
              <div class="form-field is-full">
                <label>LRC 同步歌词（选填 · 纯音乐留空即可）</label>
                <textarea name="lyrics" id="msLyrics" rows="4" placeholder="[00:12.50] 窗外海风轻拂过汐凪岛…&#10;[00:18.20] 留空时主页音乐吧台自动展示实时音频频谱" style="font-family:var(--font-mono,monospace);font-size:12px;line-height:1.6"></textarea>
              </div>
            </div>
            <div style="display:flex;gap:8px">
              <button type="submit" class="jp-btn is-primary" id="msSubmitBtn" style="flex:1">添加到八音盒</button>
              <button type="button" class="jp-btn" id="msCancelEditBtn" hidden>取消编辑</button>
            </div>
          </form>

          <div style="margin-top:20px;padding-top:16px;border-top:1px dashed var(--line-strong)">
            <div style="font-size:12.5px;font-weight:600;color:var(--ink-2);margin-bottom:8px">已有专辑（${albums.length}）</div>
            <div class="pill-tabs" style="margin-bottom:10px" id="adminAlbumPills">
              ${albums.map(a => `
                <span class="pill-tab ms-alb-pill">
                  <span>${esc(a.name)} · ${a.n || 0}首</span>
                  <button type="button" class="ms-alb-del" data-del-album="${a.id}" data-alb-name="${esc(a.name)}" title="删除专辑（曲目会保留为未分辑）">×</button>
                </span>
              `).join('') || '<span style="font-size:12px;color:var(--ink-3)">暂无专辑</span>'}
            </div>
            <form id="adminAlbumForm" style="display:flex;gap:8px">
              <input type="text" id="newAlbumName" placeholder="新建专辑名…" style="flex:1;padding:7px 12px;border-radius:10px;border:1px solid var(--line-strong);background:var(--surface-solid);color:var(--ink);font-size:13px" required>
              <button type="submit" class="jp-btn is-sm">＋ 新增专辑</button>
            </form>
          </div>
        </section>

        <section class="editor-panel">
          <div class="card-head" style="margin-bottom:14px">
            <h2 style="font-size:18px">播放列表（共 ${music.length} 首）</h2>
            <span style="font-size:12px;color:var(--ink-3)">下拉框可直接切换专辑</span>
          </div>
          <div class="admin-list" id="adminMusicList">
            ${music.map(t => `
              <div class="admin-row is-song-row">
                <div class="ar-main">
                  <div class="ar-title">${esc(t.title)}${t.lyrics && String(t.lyrics).trim() ? ' <span class="md-tr-lrc" title="已录入歌词">词</span>' : ''}</div>
                  <div class="ar-meta">${esc(t.artist || '未知作者')} · ${esc(t.src)}</div>
                </div>
                <select class="ms-alb-select" data-song-album="${t.id}" aria-label="切换《${esc(t.title)}》的归属专辑">
                  ${albumOptionsHtml(t.album_id)}
                </select>
                <div class="ar-ops">
                  <button type="button" class="jp-btn is-sm" data-edit-song="${t.id}">编辑</button>
                  <button type="button" class="jp-btn is-sm is-danger" data-del-song="${t.id}">移除</button>
                </div>
              </div>
            `).join('') || '<p style="color:var(--ink-3)">暂无曲目。</p>'}
          </div>
        </section>
      </div>

      <section class="editor-panel ms-storage-panel stagger" style="--i:3">
        <div class="card-head" style="margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <div>
            <h2 style="font-size:18px">已上传音频资源检测与清理 <span class="ch-jp">R2 AUDIT</span></h2>
            <div style="font-size:12px;color:var(--ink-3);margin-top:2px">扫描通过八音盒上传至 R2 的音频文件，自动识别未引用冗余及重复文件（同步核对八音盒曲库与茶话厅角色 BGM）</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <button type="button" class="jp-btn is-sm" id="msFilesScanBtn">重新检测</button>
            <button type="button" class="jp-btn is-sm is-danger" id="msFilesPurgeUnusedBtn" hidden>一键清理未引用音频</button>
          </div>
        </div>
        <div class="ms-storage-stats" id="msFilesStats">
          <span class="ms-stat-chip">正在扫描已上传音频资源…</span>
        </div>
        <div class="pill-tabs" id="msFilesFilterTabs" style="margin-bottom:10px" hidden>
          <button type="button" class="pill-tab is-on" data-fmode="all">全部文件</button>
          <button type="button" class="pill-tab" data-fmode="unused">仅看未引用冗余</button>
          <button type="button" class="pill-tab" data-fmode="dup">仅看疑似重复</button>
        </div>
        <div class="admin-list" id="msFilesList"></div>
      </section>
    `;

    return {
      html: adminShell('music', body),
      navKey: '',
      bind() {
        const editIdIn = document.getElementById('msEditId');
        const headingEl = document.getElementById('msFormHeading');
        const titleIn = document.getElementById('msTitle');
        const artistIn = document.getElementById('msArtist');
        const albumIn = document.getElementById('msAlbum');
        const srcIn = document.getElementById('msSrc');
        const lyricsIn = document.getElementById('msLyrics');
        const submitBtn = document.getElementById('msSubmitBtn');
        const cancelEditBtn = document.getElementById('msCancelEditBtn');

        const resetForm = () => {
          if (editIdIn) editIdIn.value = '';
          if (titleIn) titleIn.value = '';
          if (artistIn) artistIn.value = '';
          if (albumIn) albumIn.value = '';
          if (srcIn) srcIn.value = '';
          if (lyricsIn) lyricsIn.value = '';
          if (headingEl) headingEl.innerHTML = '上传音频与新增曲目 <span class="ch-jp">R2 STORAGE</span>';
          if (submitBtn) submitBtn.textContent = '添加到八音盒';
          if (cancelEditBtn) cancelEditBtn.hidden = true;
        };

        if (cancelEditBtn) cancelEditBtn.addEventListener('click', resetForm);

        const up = document.getElementById('audioUploadInput');
        if (up) up.addEventListener('change', async () => {
          const file = up.files && up.files[0];
          if (!file) return;
          toast(`正在上传《${file.name}》到 R2…`);
          try {
            const res = await fetch('/api/music/upload?name=' + encodeURIComponent(file.name), {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': file.type || 'audio/mpeg' },
              body: file,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || '上传失败');
            if (srcIn) srcIn.value = data.src || '';
            if (titleIn && !titleIn.value.trim()) titleIn.value = file.name.replace(/\.[^.]+$/, '');
            toast('音频上传成功 ✓');
            loadMusicFiles();
          } catch (err) { toast(err.message || '上传失败'); }
        });

        const form = document.getElementById('adminMusicForm');
        if (form) form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (submitBtn) submitBtn.disabled = true;
          const editId = editIdIn ? editIdIn.value.trim() : '';
          const payload = {
            title: titleIn.value.trim(),
            artist: artistIn.value.trim(),
            album_id: albumIn.value || null,
            src: srcIn.value.trim(),
            lyrics: lyricsIn ? lyricsIn.value : '',
          };
          try {
            if (editId) {
              await apiSend('PUT', '/api/music/' + editId, payload);
              toast('曲目修改已保存 ✓');
            } else {
              await apiSend('POST', '/api/music', payload);
              toast('曲目已添加到八音盒 ✓');
            }
            if (window.__reloadMusicBox) window.__reloadMusicBox();
            route();
          } catch (err) {
            toast(err.message || '保存失败');
            if (submitBtn) submitBtn.disabled = false;
          }
        });

        const af = document.getElementById('adminAlbumForm');
        if (af) af.addEventListener('submit', async (e) => {
          e.preventDefault();
          const name = (document.getElementById('newAlbumName').value || '').trim();
          if (!name) return;
          try {
            await apiSend('POST', '/api/albums', { name });
            toast(`已新增专辑「${name}」✓`);
            if (window.__reloadMusicBox) window.__reloadMusicBox();
            route();
          } catch (err) { toast(err.message || '新增专辑失败'); }
        });

        document.querySelectorAll('[data-del-album]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const albName = btn.getAttribute('data-alb-name') || '该专辑';
            if (!confirm(`确定删除专辑「${albName}」吗？专辑内的曲目不会删除，会自动归入「未分辑」。`)) return;
            btn.disabled = true;
            try {
              await apiSend('DELETE', '/api/albums/' + btn.dataset.delAlbum);
              toast(`已删除专辑「${albName}」`);
              if (window.__reloadMusicBox) window.__reloadMusicBox();
              route();
            } catch (err) { toast(err.message || '删除专辑失败'); btn.disabled = false; }
          });
        });

        /* 已有曲目：一键切换所属专辑 */
        document.querySelectorAll('[data-song-album]').forEach(sel => {
          sel.addEventListener('change', async () => {
            const sid = sel.dataset.songAlbum;
            const aid = sel.value || null;
            const prevVal = sel.getAttribute('data-prev') || '';
            sel.disabled = true;
            try {
              await apiSend('PUT', '/api/music/' + sid, { album_id: aid });
              const lbl = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : '未分辑';
              toast(`已移入「${lbl}」✓`);
              if (window.__reloadMusicBox) window.__reloadMusicBox();
              route();
            } catch (err) {
              sel.value = prevVal;
              sel.disabled = false;
              toast(err.message || '切换专辑失败');
            }
          });
          sel.setAttribute('data-prev', sel.value || '');
        });

        /* 已有曲目：载入左侧表单编辑 */
        document.querySelectorAll('[data-edit-song]').forEach(btn => {
          btn.addEventListener('click', () => {
            const t = music.find(x => String(x.id) === btn.dataset.editSong);
            if (!t) return;
            if (editIdIn) editIdIn.value = String(t.id);
            if (titleIn) titleIn.value = t.title || '';
            if (artistIn) artistIn.value = t.artist || '';
            if (albumIn) albumIn.value = t.album_id != null ? String(t.album_id) : '';
            if (srcIn) srcIn.value = t.src || '';
            if (lyricsIn) lyricsIn.value = t.lyrics || '';
            if (headingEl) headingEl.textContent = `编辑曲目 · ${t.title}`;
            if (submitBtn) submitBtn.textContent = '保存曲目修改';
            if (cancelEditBtn) cancelEditBtn.hidden = false;
            if (titleIn) titleIn.focus();
          });
        });

        document.querySelectorAll('[data-del-song]').forEach(b => {
          b.addEventListener('click', async () => {
            if (!confirm('确定移除这首曲目吗？（若无其它曲目或茶话厅引用，R2 音频文件也会同步清理）')) return;
            b.disabled = true;
            try {
              await apiSend('DELETE', '/api/music/' + b.dataset.delSong);
              toast('已移除曲目 ✓');
              if (window.__reloadMusicBox) window.__reloadMusicBox();
              route();
            } catch (err) { toast(err.message || '移除失败'); b.disabled = false; }
          });
        });

        /* R2 已上传音频资源扫描与清理 */
        const statsEl = document.getElementById('msFilesStats');
        const listEl = document.getElementById('msFilesList');
        const scanBtn = document.getElementById('msFilesScanBtn');
        const purgeBtn = document.getElementById('msFilesPurgeUnusedBtn');
        const filterTabs = document.getElementById('msFilesFilterTabs');
        let lastScan = null;
        let filterMode = 'all';

        const renderFiles = () => {
          if (!statsEl || !listEl || !lastScan) return;
          if (!lastScan.bound) {
            statsEl.innerHTML = '<span class="ms-stat-chip">当前环境未绑定 R2 存储（MUSIC），上线部署后可在此检测并清理音频资源。</span>';
            if (filterTabs) filterTabs.hidden = true;
            if (purgeBtn) purgeBtn.hidden = true;
            listEl.innerHTML = '';
            return;
          }
          const dupCnt = (lastScan.files || []).filter(f => f.duplicate).length;
          statsEl.innerHTML = `
            <span class="ms-stat-chip">已上传文件 <b>${lastScan.totalCount}</b> 个</span>
            <span class="ms-stat-chip">总占用 <b>${fmtBytes(lastScan.totalBytes)}</b></span>
            <span class="ms-stat-chip${lastScan.unusedCount > 0 ? ' is-warn' : ''}">未引用冗余 <b>${lastScan.unusedCount}</b> 个（${fmtBytes(lastScan.unusedBytes)}）</span>
            ${dupCnt > 0 ? `<span class="ms-stat-chip is-warn">疑似重复 <b>${dupCnt}</b> 个</span>` : ''}
          `;
          if (purgeBtn) {
            purgeBtn.hidden = lastScan.unusedCount <= 0;
            purgeBtn.textContent = `一键清理未引用音频（${lastScan.unusedCount} 个）`;
          }
          if (filterTabs) filterTabs.hidden = !lastScan.files.length;

          const rows = (lastScan.files || []).filter(f => {
            if (filterMode === 'unused') return !f.inUse;
            if (filterMode === 'dup') return !!f.duplicate;
            return true;
          });
          if (!rows.length) {
            listEl.innerHTML = `<p style="color:var(--ink-3);font-size:13px">${lastScan.totalCount === 0 ? 'R2 存储中暂无已上传音频文件。' : '当前筛选条件下没有音频文件。'}</p>`;
            return;
          }
          listEl.innerHTML = rows.map(f => {
            const refText = f.inUse
              ? f.refs.map(r => r.label).join('、')
              : '未在曲库或茶话厅中引用';
            const dt = f.uploaded ? f.uploaded.slice(0, 16).replace('T', ' ') : '未知时间';
            return `
              <div class="admin-row" style="grid-template-columns:minmax(0,1fr) auto;align-items:start" data-r2-row="${esc(f.key)}">
                <div class="ar-main">
                  <div class="ar-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <span class="ms-file-tag ${f.inUse ? 'is-used' : 'is-unused'}">${f.inUse ? '使用中' : '未引用 · 可清理'}</span>
                    ${f.duplicate ? '<span class="ms-file-tag is-dup">疑似重复</span>' : ''}
                    <code style="font-size:12px;color:var(--ink)">${esc(f.key)}</code>
                  </div>
                  <div class="ar-meta">${fmtBytes(f.size)} · 上传于 ${esc(dt)} · ${esc(refText)}</div>
                  <div class="ms-file-player-slot" hidden></div>
                </div>
                <div class="ar-ops">
                  <button type="button" class="jp-btn is-sm" data-r2-play="${esc(f.src)}">试听</button>
                  ${!f.inUse ? `<button type="button" class="jp-btn is-sm" data-r2-use="${esc(f.src)}">填入曲目</button>` : ''}
                  <button type="button" class="jp-btn is-sm is-danger" data-r2-del="${esc(f.key)}" data-r2-inuse="${f.inUse ? '1' : '0'}">删除资源</button>
                </div>
              </div>
            `;
          }).join('');

          listEl.querySelectorAll('[data-r2-play]').forEach(btn => {
            btn.addEventListener('click', () => {
              const row = btn.closest('[data-r2-row]');
              const slot = row && row.querySelector('.ms-file-player-slot');
              if (!slot) return;
              if (!slot.hidden) {
                slot.innerHTML = '';
                slot.hidden = true;
                btn.textContent = '试听';
                return;
              }
              slot.hidden = false;
              slot.innerHTML = `<audio class="ms-file-preview" controls autoplay preload="metadata" src="${esc(btn.dataset.r2Play)}"></audio>`;
              btn.textContent = '收起';
            });
          });

          listEl.querySelectorAll('[data-r2-use]').forEach(btn => {
            btn.addEventListener('click', () => {
              if (srcIn) srcIn.value = btn.dataset.r2Use || '';
              toast('已将音频路径填入上方曲目表单 ✓');
              if (titleIn) titleIn.focus();
            });
          });

          listEl.querySelectorAll('[data-r2-del]').forEach(btn => {
            btn.addEventListener('click', async () => {
              const key = btn.dataset.r2Del;
              const inUse = btn.dataset.r2Inuse === '1';
              const msg = inUse
                ? `⚠️ 文件「${key}」目前正在被曲库或茶话厅引用！强行删除会导致对应音乐无法播放，确定仍要删除吗？`
                : `确定永久删除未引用的 R2 音频资源「${key}」吗？`;
              if (!confirm(msg)) return;
              btn.disabled = true;
              try {
                await apiSend('POST', '/api/music/files/delete', { key, force: inUse });
                toast('已删除音频资源 ✓');
                await loadMusicFiles();
              } catch (err) {
                toast(err.message || '删除失败');
                btn.disabled = false;
              }
            });
          });
        };

        const loadMusicFiles = async () => {
          if (scanBtn) { scanBtn.disabled = true; scanBtn.textContent = '扫描中…'; }
          if (statsEl) statsEl.innerHTML = '<span class="ms-stat-chip">正在扫描 R2 音频资源…</span>';
          try {
            lastScan = await apiGet('/api/music/files');
            renderFiles();
          } catch (err) {
            if (statsEl) statsEl.innerHTML = `<span class="ms-stat-chip is-warn">扫描失败：${esc(err.message || '请稍后重试')}</span>`;
          } finally {
            if (scanBtn) { scanBtn.disabled = false; scanBtn.textContent = '重新检测'; }
          }
        };

        if (filterTabs) {
          filterTabs.querySelectorAll('[data-fmode]').forEach(tab => {
            tab.addEventListener('click', () => {
              filterMode = tab.dataset.fmode || 'all';
              filterTabs.querySelectorAll('[data-fmode]').forEach(x => x.classList.toggle('is-on', x === tab));
              renderFiles();
            });
          });
        }
        if (scanBtn) scanBtn.addEventListener('click', loadMusicFiles);
        if (purgeBtn) {
          purgeBtn.addEventListener('click', async () => {
            const cnt = lastScan ? lastScan.unusedCount : 0;
            if (!cnt) return;
            if (!confirm(`确定一键清理全部 ${cnt} 个未引用的 R2 音频文件（预计释放 ${fmtBytes(lastScan.unusedBytes)}）吗？正在使用的曲目与茶话厅 BGM 不会被影响。`)) return;
            purgeBtn.disabled = true;
            purgeBtn.textContent = '清理中…';
            try {
              const r = await apiSend('POST', '/api/music/files/delete', { unusedOnly: true });
              toast(`已清理 ${r.deleted || 0} 个未引用音频，释放 ${fmtBytes(r.freedBytes || 0)} ✓`);
              await loadMusicFiles();
            } catch (err) {
              toast(err.message || '清理失败');
            } finally {
              purgeBtn.disabled = false;
            }
          });
        }

        loadMusicFiles();
      },
    };
  }

  /* ---------- 后台 5：友链管理（真实写库） ---------- */
  async function renderAdminLinks() {
    const guard = requireAdminView();
    if (guard) return guard;
    invalidateCache('links');
    const links = await ensureLinks();
    const body = `
      <div class="admin-split stagger" style="--i:2">
        <section class="editor-panel">
          <div class="card-head" style="margin-bottom:14px">
            <h2 style="font-size:18px" id="lkFormHeading">新增邻桌友链</h2>
          </div>
          <form id="adminLinkForm">
            <input type="hidden" id="lkEditId" value="">
            <div class="form-grid">
              <div class="form-field is-full">
                <label>站点名称</label>
                <input id="lkName" type="text" placeholder="如：汐凪海滨日记" required>
              </div>
              <div class="form-field is-full">
                <label>网址（https://）</label>
                <div style="display:flex;gap:8px;align-items:center">
                  <input id="lkUrl" type="url" placeholder="https://example.com" required style="flex:1;min-width:0">
                  <button type="button" class="jp-btn is-sm" id="lkIconFetchBtn" title="尝试抓取该网站的头图或站点图标">抓取图标</button>
                </div>
              </div>
              <div class="form-field is-full">
                <label>一句话介绍</label>
                <input id="lkDesc" type="text" placeholder="短评或站点气质">
              </div>
              <div class="form-field is-full">
                <label>专属头像 / 图标（选填）</label>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                  <input id="lkIcon" type="text" maxlength="300000" placeholder="可点右侧上传头像、自动抓取官网图标，或留空使用首字印章" style="flex:1;min-width:180px">
                  <button type="button" class="jp-btn is-sm" id="lkIconPickBtn">上传头像</button>
                  <button type="button" class="jp-btn is-sm" id="lkIconClearBtn">清除</button>
                </div>
                <input type="file" id="lkIconFile" accept="image/*" hidden>
                <div id="lkIconHint" style="font-size:12px;color:var(--ink-3);margin-top:5px">输入网址后将自动尝试抓取对方网站 Logo；也可手动上传本地图片（自动裁切压缩）。</div>
              </div>
            </div>
            <div style="margin:12px 0">
              <div style="font-size:12px;color:var(--ink-3);margin-bottom:6px">实时杯垫预览</div>
              <div class="coaster-card" style="pointer-events:none">
                <div class="coaster-icon" id="lkPrevIcon">縁</div>
                <div>
                  <div id="lkPrevName" style="font-family:var(--font-serif);font-size:17px;font-weight:700">站点名称</div>
                  <div id="lkPrevDesc" style="font-size:12.5px;color:var(--ink-2);margin-top:3px">一句话介绍</div>
                </div>
              </div>
            </div>
            <div style="display:flex;gap:8px">
              <button type="submit" class="jp-btn is-primary" id="lkSubmitBtn" style="flex:1">保存友链</button>
              <button type="button" class="jp-btn" id="lkResetBtn">清空新建</button>
            </div>
          </form>
        </section>

        <section class="editor-panel">
          <div class="card-head" style="margin-bottom:14px">
            <h2 style="font-size:18px">已有友链（${links.length}）</h2>
          </div>
          <div class="admin-list">
            ${links.map(lk => `
              <div class="admin-row is-media-row">
                <div class="coaster-icon" style="width:40px;height:40px;font-size:16px">
                  ${lk.icon ? `<img src="${esc(lk.icon)}" alt="">` : esc((lk.name || '縁')[0])}
                </div>
                <div class="ar-main">
                  <div class="ar-title">${esc(lk.name)}</div>
                  <div class="ar-meta">${esc(lk.desc || lk.url)}</div>
                </div>
                <div class="ar-ops">
                  <button type="button" class="jp-btn is-sm" data-edit-lk="${lk.id}">编辑</button>
                  <button type="button" class="jp-btn is-sm is-danger" data-del-lk="${lk.id}">删除</button>
                </div>
              </div>
            `).join('') || '<p style="color:var(--ink-3)">暂无友链。</p>'}
          </div>
        </section>
      </div>
    `;

    return {
      html: adminShell('links', body),
      navKey: '',
      bind() {
        const idIn = document.getElementById('lkEditId');
        const heading = document.getElementById('lkFormHeading');
        const n = document.getElementById('lkName');
        const d = document.getElementById('lkDesc');
        const u = document.getElementById('lkUrl');
        const ic = document.getElementById('lkIcon');
        const icFile = document.getElementById('lkIconFile');
        const icPick = document.getElementById('lkIconPickBtn');
        const icClear = document.getElementById('lkIconClearBtn');
        const icFetch = document.getElementById('lkIconFetchBtn');
        const icHint = document.getElementById('lkIconHint');
        const prevIcon = document.getElementById('lkPrevIcon');
        const defaultHint = '输入网址后将自动尝试抓取对方网站 Logo；也可手动上传本地图片（自动裁切压缩）。';
        let lastAutoFetchedUrl = '';
        let fetchingIcon = false;

        const setHint = (msg, tone) => {
          if (!icHint) return;
          icHint.textContent = msg || defaultHint;
          icHint.style.color = tone === 'ok' ? 'var(--matcha, #3b7a52)' : tone === 'warn' ? 'var(--accent, #b54539)' : 'var(--ink-3)';
        };

        const renderPrevIcon = () => {
          if (!prevIcon) return;
          const nv = (n && n.value.trim()) || '友链';
          const fallbackChar = nv[0] || '縁';
          const raw = (ic && ic.value.trim()) || '';
          const valid = /^(data:image\/|https?:\/\/|\/)/i.test(raw);
          prevIcon.innerHTML = '';
          if (valid) {
            const img = document.createElement('img');
            img.alt = '';
            img.src = raw;
            img.addEventListener('error', () => {
              prevIcon.textContent = fallbackChar;
            });
            prevIcon.appendChild(img);
          } else {
            prevIcon.textContent = fallbackChar;
          }
        };

        const sync = () => {
          const nv = (n && n.value.trim()) || '友链';
          document.getElementById('lkPrevName').textContent = nv;
          document.getElementById('lkPrevDesc').textContent = (d && d.value.trim()) || (u && u.value.trim()) || '';
          renderPrevIcon();
        };

        const fetchSiteIcon = async (silent) => {
          const urlVal = (u && u.value.trim()) || '';
          if (!/^https?:\/\/.+\..+/i.test(urlVal)) {
            if (!silent) toast('请先输入有效的网站网址（以 http:// 或 https:// 开头）');
            return;
          }
          if (fetchingIcon) return;
          fetchingIcon = true;
          const origBtnText = icFetch ? icFetch.textContent : '';
          if (icFetch) { icFetch.disabled = true; icFetch.textContent = '抓取中…'; }
          setHint('正在抓取该网站的头图 / Logo…');
          try {
            const res = await apiSend('POST', '/api/links/fetch-icon', { url: urlVal });
            lastAutoFetchedUrl = urlVal;
            if (res && res.ok && res.icon) {
              if (ic) ic.value = res.icon;
              if (n && !n.value.trim() && res.title) n.value = res.title.slice(0, 40);
              sync();
              setHint('已自动抓取站点图标 ✓（保存友链后生效，也可继续手动替换）', 'ok');
              if (!silent) toast('已抓取到站点图标 ✓');
            } else {
              setHint((res && res.error) || '未能抓取到该站点图标，可点「上传头像」手动添加。', 'warn');
              if (!silent) toast((res && res.error) || '未抓取到可用图标');
            }
          } catch (err) {
            setHint(err.message || '抓取图标失败，可手动上传本地头像。', 'warn');
            if (!silent) toast(err.message || '抓取图标失败');
          } finally {
            fetchingIcon = false;
            if (icFetch) { icFetch.disabled = false; icFetch.textContent = origBtnText || '抓取图标'; }
          }
        };

        if (n) n.addEventListener('input', sync);
        if (d) d.addEventListener('input', sync);
        if (u) {
          u.addEventListener('input', sync);
          u.addEventListener('change', () => {
            const urlVal = u.value.trim();
            if (/^https?:\/\/.+\..+/i.test(urlVal) && (!ic || !ic.value.trim()) && urlVal !== lastAutoFetchedUrl) {
              fetchSiteIcon(true);
            }
          });
        }
        if (ic) ic.addEventListener('input', () => { renderPrevIcon(); });
        if (icFetch) icFetch.addEventListener('click', () => fetchSiteIcon(false));
        if (icPick && icFile) {
          icPick.addEventListener('click', () => {
            icFile.value = '';
            icFile.click();
          });
          icFile.addEventListener('change', async () => {
            const file = icFile.files && icFile.files[0];
            if (!file) return;
            const origText = icPick.textContent;
            icPick.disabled = true;
            icPick.textContent = '处理中…';
            try {
              const dataUrl = await shrinkAvatarFile(file, 128);
              if (ic) ic.value = dataUrl;
              sync();
              setHint('已上传专属头像（128×128 裁切压缩）✓，点击「保存友链」生效。', 'ok');
              toast('专属头像已就绪，保存后生效 ✓');
            } catch (err) {
              toast(err.message || '图片读取失败，请换一张试试');
              setHint('图片读取失败，请换一张常见格式图片。', 'warn');
            } finally {
              icPick.disabled = false;
              icPick.textContent = origText;
            }
          });
        }
        if (icClear) {
          icClear.addEventListener('click', () => {
            if (ic) ic.value = '';
            lastAutoFetchedUrl = '';
            sync();
            setHint('已清除图标，将回退为首字印章。');
          });
        }

        document.querySelectorAll('[data-edit-lk]').forEach(btn => {
          btn.addEventListener('click', () => {
            const lk = links.find(x => String(x.id) === btn.dataset.editLk);
            if (!lk) return;
            idIn.value = lk.id;
            n.value = lk.name || ''; u.value = lk.url || ''; d.value = lk.desc || ''; ic.value = lk.icon || '';
            lastAutoFetchedUrl = lk.url || '';
            if (heading) heading.textContent = `编辑友链 · ${lk.name}`;
            setHint(defaultHint);
            sync();
          });
        });
        const rst = document.getElementById('lkResetBtn');
        if (rst) rst.addEventListener('click', () => {
          idIn.value = ''; n.value = ''; u.value = ''; d.value = ''; ic.value = '';
          lastAutoFetchedUrl = '';
          if (heading) heading.textContent = '新增邻桌友链';
          setHint(defaultHint);
          sync();
        });
        document.querySelectorAll('[data-del-lk]').forEach(btn => {
          btn.addEventListener('click', async () => {
            if (!confirm('确定要删除这条友链吗？')) return;
            btn.disabled = true;
            try {
              await apiSend('DELETE', '/api/links/' + btn.dataset.delLk);
              invalidateCache('links');
              toast('已删除友链');
              route();
            } catch (err) { toast(err.message || '删除失败'); btn.disabled = false; }
          });
        });
        const f = document.getElementById('adminLinkForm');
        if (f) f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = document.getElementById('lkSubmitBtn');
          if (btn) btn.disabled = true;
          try {
            const payload = { name: n.value.trim(), url: u.value.trim(), desc: d.value.trim(), icon: ic.value.trim() };
            if (idIn.value) await apiSend('PUT', '/api/links/' + idIn.value, payload);
            else await apiSend('POST', '/api/links', payload);
            invalidateCache('links');
            toast('友链已保存 ✓');
            route();
          } catch (err) {
            toast(err.message || '保存失败');
            if (btn) btn.disabled = false;
          }
        });
      },
    };
  }

  /* ---------- 后台 6：角色卡管理（真实写库） ---------- */
  async function renderAdminCharacters() {
    const guard = requireAdminView();
    if (guard) return guard;
    invalidateCache('characters');
    const chars = await ensureCharacters();
    const swatches = ['#c64b3e', '#d97a38', '#cfa03c', '#538464', '#2e8b99', '#32749a', '#7c5ca6', '#2b3340', '#968776'];
    const body = `
      <div class="admin-split stagger" style="--i:2">
        <section class="editor-panel">
          <div class="card-head" style="margin-bottom:14px">
            <h2 style="font-size:18px" id="chFormHeading">新增角色卡</h2>
          </div>
          <form id="adminCharForm">
            <input type="hidden" id="chEditId" value="">
            <div class="form-grid">
              <div class="form-field">
                <label>角色名</label>
                <input id="chName" type="text" placeholder="如：月宫琉玥" required>
              </div>
              <div class="form-field">
                <label>首字印章</label>
                <input id="chInit" type="text" maxlength="2" placeholder="如：月">
              </div>
              <div class="form-field">
                <label>角色标识 slug（新建用）</label>
                <input id="chSlug" type="text" placeholder="英文标识，如 Lutsuki">
              </div>
              <div class="form-field">
                <label>公开状态</label>
                <select id="chLocked">
                  <option value="0">已解锁</option>
                  <option value="1">🔒 封印中（锁定）</option>
                </select>
              </div>
              <div class="form-field is-full">
                <label>主色调（九色板）</label>
                <div class="swatch-row" id="charSwatches">
                  ${swatches.map((hex, i) => `<button type="button" class="swatch-dot${i === 5 ? ' is-on' : ''}" data-hex="${hex}" style="background:${hex}" aria-label="${hex}"></button>`).join('')}
                </div>
              </div>
              <div class="form-field is-full">
                <label>角色简介 / 命运诗句</label>
                <textarea id="chIntro" rows="3" placeholder="将显示在星轨塔罗详情弹窗中…"></textarea>
              </div>
            </div>

            <div style="margin:12px 0">
              <div style="font-size:12px;color:var(--ink-3);margin-bottom:6px">实时角色卡预览</div>
              <div class="char-card" id="chPrevCard" style="--c-accent:#32749a;pointer-events:none">
                <span class="cc-initial" id="chPrevInit">夢</span>
                <h3 id="chPrevName" style="margin:4px 0 0;font-family:var(--font-serif);font-size:21px">角色名</h3>
                <p class="char-card-desc" id="chPrevIntro">角色简介</p>
              </div>
            </div>
            <div style="display:flex;gap:8px">
              <button type="submit" class="jp-btn is-primary" id="chSubmitBtn" style="flex:1">保存角色卡</button>
              <button type="button" class="jp-btn" id="chResetBtn">清空新建</button>
            </div>
          </form>
        </section>

        <section class="editor-panel">
          <div class="card-head" style="margin-bottom:14px">
            <h2 style="font-size:18px">已有角色卡（${chars.length}）</h2>
          </div>
          <div class="admin-list">
            ${chars.map(c => `
              <div class="admin-row is-media-row">
                <span class="cms-avatar" style="--c-accent:${esc(c.accent || '#32749a')}">${esc(c.initial || (c.name || '夢')[0])}</span>
                <div class="ar-main">
                  <div class="ar-title">${c.locked ? '🔒 ' : ''}${esc(c.name)} <span style="font-size:11.5px;font-weight:400;color:var(--ink-3)">(${esc(c.slug)})</span></div>
                  <div class="ar-meta">${esc(c.intro || '暂无简介')}</div>
                </div>
                <div class="ar-ops">
                  <button type="button" class="jp-btn is-sm" data-edit-ch="${c.id}">编辑</button>
                  <button type="button" class="jp-btn is-sm is-danger" data-del-ch="${c.id}">删除</button>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      </div>
    `;

    return {
      html: adminShell('characters', body),
      navKey: '',
      bind() {
        let curAccent = '#32749a';
        const idIn = document.getElementById('chEditId');
        const heading = document.getElementById('chFormHeading');
        const nm = document.getElementById('chName');
        const ini = document.getElementById('chInit');
        const slugIn = document.getElementById('chSlug');
        const lockSel = document.getElementById('chLocked');
        const intro = document.getElementById('chIntro');
        const prevCard = document.getElementById('chPrevCard');
        const sync = () => {
          document.getElementById('chPrevName').textContent = nm.value.trim() || '未命名';
          document.getElementById('chPrevInit').textContent = ini.value.trim() || (nm.value.trim()[0] || '夢');
          document.getElementById('chPrevIntro').textContent = intro.value.trim() || '暂无简介';
          prevCard.style.setProperty('--c-accent', curAccent);
        };
        [nm, ini, intro].forEach(el => el && el.addEventListener('input', sync));
        document.querySelectorAll('#charSwatches .swatch-dot').forEach(dot => {
          dot.addEventListener('click', () => {
            curAccent = dot.dataset.hex;
            document.querySelectorAll('#charSwatches .swatch-dot').forEach(x => x.classList.toggle('is-on', x === dot));
            sync();
          });
        });
        document.querySelectorAll('[data-edit-ch]').forEach(btn => {
          btn.addEventListener('click', () => {
            const c = chars.find(x => String(x.id) === btn.dataset.editCh);
            if (!c) return;
            idIn.value = c.id;
            nm.value = c.name || '';
            ini.value = c.initial || '';
            slugIn.value = c.slug || '';
            slugIn.disabled = true;
            lockSel.value = Number(c.locked) ? '1' : '0';
            intro.value = c.intro || '';
            if (c.accent) curAccent = c.accent;
            if (heading) heading.textContent = `编辑角色卡 · ${c.name}`;
            sync();
          });
        });
        const rst = document.getElementById('chResetBtn');
        if (rst) rst.addEventListener('click', () => {
          idIn.value = ''; nm.value = ''; ini.value = ''; slugIn.value = ''; slugIn.disabled = false;
          lockSel.value = '0'; intro.value = ''; curAccent = '#32749a';
          if (heading) heading.textContent = '新增角色卡';
          sync();
        });
        document.querySelectorAll('[data-del-ch]').forEach(btn => {
          btn.addEventListener('click', async () => {
            if (!confirm('确定要删除这张角色卡吗？')) return;
            btn.disabled = true;
            try {
              await apiSend('DELETE', '/api/characters/' + btn.dataset.delCh);
              invalidateCache('characters');
              toast('已删除角色卡');
              route();
            } catch (err) { toast(err.message || '删除失败'); btn.disabled = false; }
          });
        });
        const f = document.getElementById('adminCharForm');
        if (f) f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = document.getElementById('chSubmitBtn');
          if (btn) btn.disabled = true;
          try {
            const payload = {
              name: nm.value.trim(),
              initial: ini.value.trim(),
              slug: slugIn.value.trim(),
              locked: Number(lockSel.value) ? 1 : 0,
              accent: curAccent,
              intro: intro.value.trim(),
            };
            if (idIn.value) await apiSend('PUT', '/api/characters/' + idIn.value, payload);
            else await apiSend('POST', '/api/characters', payload);
            invalidateCache('characters');
            toast('角色卡已保存 ✓');
            route();
          } catch (err) {
            toast(err.message || '保存失败');
            if (btn) btn.disabled = false;
          }
        });
      },
    };
  }

  /* ============================================================================
     8 种差异化物理字效增强引擎（等宽不撑长 + 支持长句自然换行 + 阻断 text-indent 继承）
     ============================================================================ */
  const DIGI_FULL = '０１░▒▓◈◇ΨΞΔ∑≡＃％';
  const DIGI_HALF = '01/_#<>7*+';

  function runDigitalDecode(el) {
    if (!el || !el.dataset.orig) return;
    const orig = el.dataset.orig;
    const chars = Array.from(orig);
    clearInterval(el._digiTimer);
    el.classList.add('is-decoding');
    let step = 0;
    const total = chars.length * 4 + 6;
    el._digiTimer = setInterval(() => {
      step++;
      const locked = Math.floor((step - 4) / 4);
      let out = '';
      for (let i = 0; i < chars.length; i++) {
        if (i < locked) out += chars[i];
        else {
          // 保持全角对全角、半角对半角，解码全程总宽度与原字符 1:1 一致不抖动
          const isWide = chars[i].charCodeAt(0) > 255;
          const pool = isWide ? DIGI_FULL : DIGI_HALF;
          out += pool[(step * 7 + i * 13) % pool.length];
        }
      }
      el.textContent = out;
      if (step >= total) {
        clearInterval(el._digiTimer);
        el.textContent = orig;
        el.classList.remove('is-decoding');
      }
    }, 34);
  }

  function triggerAwaken(el) {
    if (!el) return;
    el.classList.remove('is-awake');
    void el.offsetWidth;
    el.classList.add('is-awake');
    if (el.classList.contains('t-digital')) runDigitalDecode(el);
    clearTimeout(el._awakeT);
    el._awakeT = setTimeout(() => el.classList.remove('is-awake'), 1600);
  }

  function enhanceFx(container) {
    if (!container) return;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fxEls = container.querySelectorAll('.t-shine, .t-abyss, .t-digital, .t-veil, .t-whisper, .t-corrupt, .t-stele, .t-void, .t-moon, .t-veloria, .t-aurea, .t-chenhai, .t-tide, .t-star, .t-amber');
    if (!fxEls.length) return;

    fxEls.forEach(el => {
      if (el.dataset.fxDone) return;
      el.dataset.fxDone = '1';
      el.classList.add('fx-host');
      const raw = el.textContent || '';
      const chars = Array.from(raw);
      el.dataset.orig = raw;
      el.setAttribute('data-text', raw);
      // 仅短词（≤ 10 字）启用 inline-block 残影/切片/星芒定位；长句自动保持 inline 自由换行，绝不破坏正文排版
      if (chars.length <= 10) el.classList.add('is-short');

      if (el.classList.contains('t-shine')) {
        el.innerHTML = `<span class="fx-foil">${esc(raw)}</span>`
          + (chars.length <= 10 ? '<i class="fx-star s1" aria-hidden="true">✦</i><i class="fx-star s2" aria-hidden="true">✦</i>' : '');
      } else if (el.classList.contains('t-moon')) {
        el.innerHTML = `<span class="fx-foil">${esc(raw)}</span>`
          + (chars.length <= 10 ? '<i class="fx-crescent" aria-hidden="true">☾</i>' : '');
      } else if (el.classList.contains('t-veloria')) {
        el.innerHTML = `<span class="fx-foil">${esc(raw)}</span>`
          + (chars.length <= 10 ? '<i class="fx-prism d1" aria-hidden="true">◆</i><i class="fx-prism d2" aria-hidden="true">◆</i>' : '');
      } else if (el.classList.contains('t-tide')) {
        el.innerHTML = chars.map((ch, idx) =>
          `<span class="fx-ch" style="--ci:${idx}">${esc(ch)}</span>`
        ).join('');
      } else if (el.classList.contains('t-star')) {
        el.innerHTML = `<span class="fx-foil">${esc(raw)}</span>`
          + (chars.length <= 10 ? '<i class="fx-spore p1" aria-hidden="true"></i><i class="fx-spore p2" aria-hidden="true"></i><i class="fx-spore p3" aria-hidden="true"></i>' : '');
      } else if (el.classList.contains('t-amber')) {
        el.innerHTML = `<span class="fx-foil">${esc(raw)}</span>`
          + (chars.length <= 10 ? '<i class="fx-steam w1" aria-hidden="true"></i><i class="fx-steam w2" aria-hidden="true"></i><i class="fx-steam w3" aria-hidden="true"></i>' : '');
      } else if (el.classList.contains('t-abyss')) {
        el.innerHTML = chars.map((ch, idx) =>
          `<span class="fx-ch" style="--ci:${idx}">${esc(ch)}</span>`
        ).join('');
      } else if (el.classList.contains('t-whisper')) {
        const rots = [-3.8, 2.4, -2.1, 3.4, -2.8, 1.8];
        const dys = [-1.5, 1.8, -0.8, 2.0, -1.8, 0.9];
        el.innerHTML = chars.map((ch, idx) =>
          `<span class="fx-ch" style="--ci:${idx};--rot:${rots[idx % rots.length]}deg;--dy:${dys[idx % dys.length]}px">${esc(ch)}</span>`
        ).join('');
      } else if (el.classList.contains('t-void')) {
        const mid = (chars.length - 1) / 2;
        el.innerHTML = chars.map((ch, idx) =>
          `<span class="fx-ch" style="--ci:${idx};--from-mid:${(idx - mid).toFixed(2)}">${esc(ch)}</span>`
        ).join('');
      }

      if (!reduced) {
        el.addEventListener('mouseenter', () => triggerAwaken(el));
        el.addEventListener('click', () => triggerAwaken(el));
      }
    });

    if (reduced) return;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(ent => {
          if (ent.isIntersecting) {
            triggerAwaken(ent.target);
            io.unobserve(ent.target);
          }
        });
      }, { threshold: 0.35 });
      fxEls.forEach(el => io.observe(el));
    } else {
      fxEls.forEach(el => triggerAwaken(el));
    }
  }

  /* ---------- 后台 7：特效字实验室（7 款世界观专属纹章字效 + 8 款通用物理动效） ---------- */
  function renderFxLab() {
    const loreItems = [
      {
        cls: 't-moon',
        code: '{{moon|...}}',
        name: '月华 · 月宫银辉',
        sample: '月宫集团',
        tags: ['月宫大厦', '月宫琉玥', '月宫家族'],
        desc: '冷银与月白丝绸高速扫光，底缘亮起清辉弧线，右上角冷银新月徽记轻盈脉动。',
      },
      {
        cls: 't-veloria',
        code: '{{veloria|...}}',
        name: '镜湾 · 维洛利亚华彩',
        sample: '维洛利亚合众国',
        tags: ['镜湾城区', 'U.S.V', '神岛日报社', '维洛利亚元'],
        desc: '香槟金 × 玫瑰铂金 × 镜面虹彩流动光泽，字底映出镜湾水波倒影并闪烁棱镜菱星，奢华摩登。',
      },
      {
        cls: 't-aurea',
        code: '{{aurea|...}}',
        name: '天枢 · 制式扫描',
        sample: '奥里亚联邦',
        tags: ['天枢城', '奥国大', '信息处理中心'],
        desc: '精密工业钢蓝配双侧瞄准竖标与刻度底纹，高亮青白光学扫描光束明快掠过，冷静高秩序。',
      },
      {
        cls: 't-chenhai',
        code: '{{chenhai|...}}',
        name: '烟雨 · 云津古墨',
        sample: '辰海共和国',
        tags: ['云津', '皇家庭院', '千岛神社', '泉崎'],
        desc: '青黛松烟古墨随斜落细雨持续轻拂呼吸，右下角朱砂方印醒目落款，自带古都礼乐书卷气。',
      },
      {
        cls: 't-tide',
        code: '{{tide|...}}',
        name: '汐光 · 澄海潮影',
        sample: '汐凪双屿',
        tags: ['鲸落屿', '守渊塔', '主神『汐』', '潮見柒乃'],
        desc: '晴海琉璃青焦散流光配轻快逐字潮波起伏，与暗红压迫的「深渊」形成明海与暗渊的双生对照。',
      },
      {
        cls: 't-star',
        code: '{{star|...}}',
        name: '双日 · 诺斯塔伽余烬',
        sample: '诺斯塔伽',
        tags: ['Nostalgia', '双恒星', '科研前沿小组'],
        desc: '暖金与星蓝双恒星光晕交替流转，3 颗荧光星尘源源不断升空消散，满溢跨越光年的怀旧感。',
      },
      {
        cls: 't-amber',
        code: '{{amber|...}}',
        name: '暖萃 · 昼梦琥珀',
        sample: '白日梦咖啡馆',
        tags: ['幻梦牌', '手冲特调', '午后日常'],
        desc: '温润焦糖琥珀暖光流转，字顶 3 缕清晰的手冲热气袅袅上升，适合轻松治愈的咖啡馆日常名词。',
      },
    ];

    const items = [
      { cls: 't-shine', code: '{{s|...}}', name: '流金 · 烫金箔星芒', sample: '白日梦咖啡馆', desc: '金属光泽扫过书名，边缘随机迸现四芒星微光；适合关键世界观名、精装标题。' },
      { cls: 't-abyss', code: '{{a|...}}', name: '深渊 · 逐字引力沉坠', sample: '旧日之海', desc: '每个字按错落时序被水底引力拽沉再微弹，底面扩散暗红心跳墨晕；适合神明与禁忌。' },
      { cls: 't-digital', code: '{{d|...}}', name: '数码 · 真乱码解码', sample: '隐世众协议', desc: '滚入视野或鼠标划过时，文字在终端符号中实时演算再逐字锁定还原，末尾带青色光标。' },
      { cls: 't-veil', code: '{{v|...}}', name: '幽影 · 灵魂残影漂离', sample: '镜面海的梦', desc: '本体清晰不费眼，背后的灵魂残影向斜上方慢慢漂离、拉宽雾化再收回；适合回忆与梦境。' },
      { cls: 't-whisper', code: '{{w|...}}', name: '呓语 · 逐字错落耳语', sample: '不要回头看', desc: '每个字拥有独立微小倾角、高低落差和异步虚实呼吸，仿佛贴在耳边飘忽的轻喃。' },
      { cls: 't-corrupt', code: '{{x|...}}', name: '崩坏 · 双切片 RGB 撕裂', sample: '记录已损毁', desc: '平时安静伪装成正常字，静默数秒后突然上下两半横向错裂 0.25 秒再猛然合拢。' },
      { cls: 't-stele', code: '{{e|...}}', name: '碑刻 · 石槽凿击震动', sample: '汐凪岛纪事', desc: '内嵌凹槽石面浮雕，每隔数秒干脆利落重锤下陷微震并划过一道石粉冷光。' },
      { cls: 't-void', code: '{{h|...}}', name: '视界 · 奇点向心坍缩', sample: '事件视界', desc: '文字向中心黑洞奇点物理收缩吞噬，随即伴随着冰蓝/灼红引力色散弹回原位。' },
    ];

    const body = `
      <div class="admin-toolbar stagger" style="--i:2">
        <div style="font-size:13.5px;color:var(--ink-2)">
          悬停或点击任意特效词可随时重新触发「觉醒演出」，切换右上角 <b>朝 / 夕 / 夜</b> 可同时核验三套纸色对比度。
        </div>
        <div class="admin-actions">
          <button type="button" class="jp-btn is-primary" id="awakenAllBtn">✦ 全员重新觉醒演出</button>
          <a class="jp-btn" href="#/admin/new">去编辑器试用 →</a>
        </div>
      </div>

      <div class="fx-lab-group-head is-first">
        <h3>世界观专属纹章字效 <span class="fx-lab-group-badge">新创作 · 7 款</span></h3>
        <span style="font-size:12px;color:var(--ink-3)">三国 + 月宫 + 汐凪 + 诺斯塔伽 + 咖啡馆全齐，语义短词标记更好记</span>
      </div>
      <div class="fx-lab-grid" id="fxLoreGrid">
        ${loreItems.map((it, idx) => `
          <article class="fx-lab-card stagger" style="--i:${Math.min(idx + 2, 6)}">
            <div class="fx-lab-top">
              <strong style="font-family:var(--font-serif);font-size:15.5px">${esc(it.name)}</strong>
              <span class="fx-lab-code">${esc(it.code)}</span>
            </div>
            <div class="fx-stage">
              <span class="${it.cls}">${esc(it.sample)}</span>
            </div>
            <div class="fx-lab-tags">${it.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>
            <p class="fx-lab-desc">${esc(it.desc)}</p>
          </article>
        `).join('')}
      </div>

      <section class="fx-lab-sentence stagger" style="--i:5" id="fxLoreSentenceBox">
        <div class="card-head" style="margin-bottom:10px">
          <h2 style="font-size:17px">世界观正文实景混排 <span class="ch-jp">WORLD LORE IN PROSE</span></h2>
        </div>
        <div class="reader-prose">
          <p>离开 <span class="t-veloria">维洛利亚合众国</span> <span class="t-veloria">镜湾城区</span> 与 <span class="t-moon">月宫集团</span> 高塔的那一夜，她只身渡海来到自治公海上的 <span class="t-tide">汐凪双屿</span>。推开 <span class="t-amber">白日梦咖啡馆</span> 的木门时，吧台后飘来手冲咖啡的暖香，桌上还摊着几张刚洗好的 <span class="t-amber">幻梦牌</span>。</p>
          <p>收音机里正播报着 <span class="t-aurea">奥里亚联邦</span> <span class="t-aurea">天枢城</span> 的最新科考简报，以及细雨连绵的 <span class="t-chenhai">辰海共和国</span> 首都 <span class="t-chenhai">云津</span> 传来的旧事；而窗外海风拂过 <span class="t-tide">守渊塔</span> 的灯火时，有人在恍惚间又想起了那个拥有两颗太阳的遥远故乡——<span class="t-star">诺斯塔伽</span>。</p>
        </div>
      </section>

      <div class="fx-lab-group-head">
        <h3>通用情绪与氛围字效 <span class="fx-lab-group-badge">原有 · 8 款</span></h3>
        <span style="font-size:12px;color:var(--ink-3)">单字母缩写，适用于梦境、禁忌、信号异常与碑刻</span>
      </div>
      <div class="fx-lab-grid" id="fxLabGrid">
        ${items.map((it, idx) => `
          <article class="fx-lab-card stagger" style="--i:${Math.min(idx + 2, 6)}">
            <div class="fx-lab-top">
              <strong style="font-family:var(--font-serif);font-size:15.5px">${esc(it.name)}</strong>
              <span class="fx-lab-code">${esc(it.code)}</span>
            </div>
            <div class="fx-stage">
              <span class="${it.cls}">${esc(it.sample)}</span>
            </div>
            <p class="fx-lab-desc">${esc(it.desc)}</p>
          </article>
        `).join('')}
      </div>

      <section class="fx-lab-sentence stagger" style="--i:6" id="fxSentenceBox">
        <div class="card-head" style="margin-bottom:10px">
          <h2 style="font-size:17px">通用氛围段落实景 <span class="ch-jp">ATMOSPHERE IN PROSE</span></h2>
        </div>
        <div class="reader-prose">
          <p>午后的阳光落在 <span class="t-shine">白日梦咖啡馆</span> 的木窗台上，远处海面浮起一层淡淡的 <span class="t-veil">镜面海旧梦</span>。收音机忽然发出一声杂音，屏幕闪过一行 <span class="t-digital">隐世众_07</span>，紧接着字迹像 <span class="t-corrupt">信号撕裂</span> 一样错位了半秒。</p>
          <p>石阶尽头的 <span class="t-stele">汐凪古碑</span> 静静矗立着，风里似乎夹着谁的 <span class="t-whisper">别忘了回来的路</span>；而在更深的水面之下，某种名为 <span class="t-abyss">旧日潮汐</span> 的存在，正把微光悄悄卷向 <span class="t-void">无名视界</span>。</p>
        </div>
      </section>

      <div class="fx-lab-group-head">
        <h3>咖啡馆场景短音效试听台 <span class="fx-lab-group-badge">新升级 · 15 种物理音效</span></h3>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span style="font-size:12px;color:var(--ink-3)">纯 Web Audio 实时合成，零下载零延迟，点击任意卡片即可试听</span>
          <button type="button" class="jp-btn is-sm" id="sfxMuteToggle">${window.CafeSFX && window.CafeSFX.isMuted() ? '🔇 音效已静音（点此开启）' : '🔊 站内音效：开启中'}</button>
        </div>
      </div>
      <div class="sfx-lab-grid" id="sfxLabGrid">
        ${((window.CafeSFX && window.CafeSFX.catalog) || []).map(it => `
          <button type="button" class="sfx-card" data-sfx-test="${esc(it.id)}">
            <div class="sfx-card-top">
              <strong>${esc(it.name)}</strong>
              <span class="sfx-wave" aria-hidden="true"><i></i><i></i><i></i></span>
            </div>
            <span class="sfx-scene">${esc(it.scene)}</span>
            <p class="sfx-desc">${esc(it.desc)}</p>
          </button>
        `).join('')}
      </div>
    `;

    return {
      html: adminShell('fx', body),
      navKey: '',
      bind() {
        const loreGrid = document.getElementById('fxLoreGrid');
        const loreBox = document.getElementById('fxLoreSentenceBox');
        const grid = document.getElementById('fxLabGrid');
        const box = document.getElementById('fxSentenceBox');
        enhanceFx(loreGrid);
        enhanceFx(loreBox);
        enhanceFx(grid);
        enhanceFx(box);
        const btn = document.getElementById('awakenAllBtn');
        if (btn) {
          btn.addEventListener('click', () => {
            const all = document.querySelectorAll('#fxLoreGrid .fx-host, #fxLoreSentenceBox .fx-host, #fxLabGrid .fx-host, #fxSentenceBox .fx-host');
            all.forEach((el, i) => setTimeout(() => triggerAwaken(el), i * 70));
            playSfx('starlight');
          });
        }
        const sfxGrid = document.getElementById('sfxLabGrid');
        if (sfxGrid) {
          sfxGrid.addEventListener('click', e => {
            const card = e.target.closest('[data-sfx-test]');
            if (!card) return;
            const id = card.getAttribute('data-sfx-test');
            if (window.CafeSFX) window.CafeSFX.play(id, true);
            card.classList.remove('is-playing');
            void card.offsetWidth;
            card.classList.add('is-playing');
            clearTimeout(card._t);
            card._t = setTimeout(() => card.classList.remove('is-playing'), 720);
          });
        }
        const muteBtn = document.getElementById('sfxMuteToggle');
        if (muteBtn && window.CafeSFX) {
          muteBtn.addEventListener('click', () => {
            const muted = window.CafeSFX.toggleMute();
            muteBtn.textContent = muted ? '🔇 音效已静音（点此开启）' : '🔊 站内音效：开启中';
            if (!muted) window.CafeSFX.play('chimeOk', true);
            toast(muted ? '已静音站内交互音效' : '已开启站内交互音效');
          });
        }
      },
    };
  }

  /* ============================================================================
     路由调度
     ============================================================================ */
  let routeSeq = 0;
  async function route() {
    const mySeq = ++routeSeq;
    // 切页动画期间暂停 440ms 背景粒子重绘，把全部 GPU 帧率让给页面过渡
    pauseParticlesUntil = performance.now() + 440;
    if (state._cleanup) { state._cleanup(); state._cleanup = null; }
    const hash = location.hash || '#/';
    const clean = hash.replace(/^#\/?/, '');
    const parts = clean ? clean.split('/') : [];
    const root = document.getElementById('app');
    if (!root) return;

    const rootRoute = parts[0] || 'menu';
    const isReadingView = rootRoute === 'read' || rootRoute === 'wiki';
    document.body.classList.remove('is-landing');
    document.body.classList.toggle('is-reading', isReadingView);
    document.getElementById('jpHeader').hidden = false;
    document.getElementById('mobileDock').hidden = isReadingView;
    if (window.CafeFestival) {
      window.CafeFestival.setRoute(rootRoute);
    }

    // 同步「店长后台」按钮高亮
    const adminChip = document.getElementById('adminChip');
    if (adminChip) adminChip.classList.toggle('is-on', rootRoute === 'admin');

    let res = null;
    let navKey = rootRoute;

    // 先把导航胶囊立刻滑过去，给用户 0ms 瞬时反馈
    if (rootRoute !== 'read' && rootRoute !== 'wiki' && rootRoute !== 'admin') {
      syncNavIndicator(navKey);
    } else if (rootRoute === 'admin') {
      syncNavIndicator('');
    }

    // 异步路由立即亮起顶部流光条；若网络耗时超过 140ms 自动浮现和纸翻页骨架屏（开场幕帘遮蔽期间不闪骨架屏）
    let skelTimer = null;
    const isReadMiss = rootRoute === 'read' && parts[1] && !state.articles.has(String(parts[1]));
    const isColdPage = rootRoute !== 'login' && rootRoute !== 'fx' && (
      isReadMiss ||
      (rootRoute === 'menu' && !state.menu) ||
      (rootRoute === 'main' && !state.menu) ||
      (rootRoute === 'settings' && !state.menu) ||
      (rootRoute === 'personal' && (!state.menu || !state.characters)) ||
      (rootRoute === 'board' && (!state.board || !window.BoardStudio)) ||
      (rootRoute === 'games' && !window.GamesParlor) ||
      (rootRoute === 'links' && !state.links) ||
      rootRoute === 'admin' || rootRoute === 'profile'
    );
    if (isColdPage && !document.body.classList.contains('is-intro-active')) {
      setRouteLoading(true);
      skelTimer = setTimeout(() => {
        if (mySeq !== routeSeq) return;
        if (rootRoute === 'read' && parts[1]) {
          window.scrollTo({ top: 0, behavior: 'instant' });
          root.innerHTML = renderReaderSkeleton(findArticleHintTitle(parts[1]));
        } else if (!root.querySelector('#jpBoot')) {
          const labels = {
            menu: '正在推开本馆木门…',
            main: '正在展开主线目录…',
            personal: '正在推开星轨之门…',
            settings: '正在翻阅世界观辞典…',
            board: '正在挂起昼梦留言板…',
            games: '正在布置午后游艺角…',
            links: '正在擦亮邻桌杯垫…',
            profile: '正在翻开常客手账…',
            admin: '正在进入店长编辑室…',
          };
          root.innerHTML = renderPageSkeleton(labels[rootRoute] || '正在加载页面…');
        }
      }, 140);
    }

    try {
      if (rootRoute === 'menu') {
        res = await renderMenu();
      } else if (rootRoute === 'main') {
        res = await renderMain(parts[1]);
      } else if (parts[0] === 'read' && parts[1]) {
        navKey = 'main';
        res = await renderRead(parts[1]);
      } else if (parts[0] === 'wiki' && parts[1]) {
        await ensureMenu();
        if (mySeq !== routeSeq) return;
        const target = decodeURIComponent(parts[1]);
        const hit = findSettingByName(target);
        if (hit) { location.hash = '#/read/' + hit.id; return; }
        navKey = 'settings';
        res = { html: `<div class="jp-page"><div class="jp-card"><h2>词条「${esc(target)}」暂未收录</h2><p><a class="card-more" href="#/settings">前往世界观辞典 →</a></p></div></div>` };
      } else if (parts[0] === 'personal') {
        res = await renderPersonal(parts[1] ? decodeURIComponent(parts[1]) : '');
      } else if (parts[0] === 'settings') {
        res = await renderSettings();
      } else if (parts[0] === 'board') {
        res = await renderBoard();
      } else if (parts[0] === 'links') {
        res = await renderLinks();
      } else if (parts[0] === 'games') {
        res = await renderGames(parts[1] || '');
      } else if (parts[0] === 'login') {
        navKey = '';
        res = renderLogin();
      } else if (parts[0] === 'profile') {
        navKey = '';
        if (state.mePromise) await state.mePromise;
        if (mySeq !== routeSeq) return;
        res = await renderProfile();
      } else if (parts[0] === 'fx') {
        navKey = '';
        res = renderFxLab();
      } else if (parts[0] === 'admin') {
        navKey = '';
        if (state.mePromise) await state.mePromise;
        if (mySeq !== routeSeq) return;
        const sub = parts[1] || '';
        if (sub === 'new') res = await renderAdminEditor();
        else if (sub === 'edit' && parts[2]) res = await renderAdminEditor(parts[2]);
        else if (sub === 'fx') res = renderFxLab();
        else if (sub === 'atlas') res = await renderAdminAtlas();
        else if (sub === 'calendar') res = await renderAdminCalendar();
        else if (sub === 'tea') res = await renderAdminTeaTable();
        else if (sub === 'users') res = await renderAdminUsers();
        else if (sub === 'music') res = await renderAdminMusic();
        else if (sub === 'links') res = await renderAdminLinks();
        else if (sub === 'characters') res = await renderAdminCharacters();
        else res = await renderAdminArticles();
      } else {
        res = await renderMenu();
        navKey = 'menu';
      }
    } finally {
      if (skelTimer) clearTimeout(skelTimer);
      if (mySeq === routeSeq) setRouteLoading(false);
    }

    if (mySeq !== routeSeq) return;
    root.innerHTML = res.html;
    bindSafeImgs(root);
    const restoreScroll = (parts[0] === 'read' && state.pendingScroll && Number(state.pendingScroll.id) === Number(parts[1]))
      ? state.pendingScroll
      : null;
    if (restoreScroll) state.pendingScroll = null;
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (res.bind) res.bind();
    if (parts[0] === 'admin' && window.innerWidth <= 960) {
      const curAdminTab = document.querySelector('.admin-tabs .admin-tab.is-on');
      if (curAdminTab && curAdminTab.scrollIntoView) {
        requestAnimationFrame(() => curAdminTab.scrollIntoView({ inline: 'center', block: 'nearest' }));
      }
    }
    if (restoreScroll && restoreScroll.y > 0) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        window.scrollTo({ top: restoreScroll.y, behavior: 'instant' });
      }));
    }
    const finalNav = res.navKey !== undefined ? res.navKey : navKey;
    requestAnimationFrame(() => syncNavIndicator(finalNav));
    if (siteIntroCtrl) siteIntroCtrl.markHomeReady();
  }

  /* -------------------- 动态挂载全局页面骨架（保持 index.html 极简轻盈） -------------------- */
  function mountShell() {
    const shell = document.getElementById('jpShell');
    const appEl = document.getElementById('app');
    const toastEl = document.getElementById('jpToast');
    if (appEl) appEl.classList.add('app-root');
    if (toastEl) toastEl.classList.add('jp-toast');
    if (!shell || shell.dataset.mounted) return;
    shell.dataset.mounted = '1';
    shell.innerHTML = `
      <div class="bg-stage" aria-hidden="true">
        <div class="bg-photo" id="bgPhoto"></div>
        <div class="bg-sea-layers" id="bgSeaLayers">
          <picture class="sea-layer" data-sea-key="morning">
            <source media="(max-aspect-ratio: 1/1)" data-srcset="/media/shore/morning-phone.webp">
            <img data-src="/media/shore/morning.webp" alt="" decoding="async">
          </picture>
          <picture class="sea-layer" data-sea-key="noon">
            <source media="(max-aspect-ratio: 1/1)" data-srcset="/media/shore/noon-phone.webp">
            <img data-src="/media/shore/noon.webp" alt="" decoding="async">
          </picture>
          <picture class="sea-layer" data-sea-key="dusk">
            <source media="(max-aspect-ratio: 1/1)" data-srcset="/media/shore/dusk-phone.webp">
            <img data-src="/media/shore/dusk.webp" alt="" decoding="async">
          </picture>
          <picture class="sea-layer" data-sea-key="night">
            <source media="(max-aspect-ratio: 1/1)" data-srcset="/media/shore/night-phone.webp">
            <img data-src="/media/shore/night.webp" alt="" decoding="async">
          </picture>
        </div>
        <div class="bg-wash"></div>
        <div class="bg-komorebi">
          <span class="sun-shaft s1"></span>
          <span class="sun-shaft s2"></span>
          <span class="sun-shaft s3"></span>
        </div>
        <canvas class="bg-particles" id="bgParticles"></canvas>
        <div class="bg-paper-grain"></div>
      </div>

      <div class="route-progress-bar" id="jpRouteBar" aria-hidden="true">
        <span class="route-progress-fill"></span>
      </div>

      <div class="read-progress-bar" id="readProgressBar" aria-hidden="true">
        <span class="read-progress-fill" id="readProgressFill"></span>
      </div>

      <div class="page-curtain" id="pageCurtain" aria-hidden="true">
        <div class="curtain-sheet"></div>
        <div class="curtain-emblem">
          <span class="logo-mask-full curtain-logo" role="img" aria-label="Daydream Café"></span>
          <span class="curtain-jp">絵空事</span>
        </div>
      </div>

      <header class="jp-header" id="jpHeader" hidden>
        <div class="jp-header-inner">
          <a class="brand-seal" href="#/menu" title="白日梦咖啡馆 · 回到主页">
            <span class="brand-logo-wrap" aria-hidden="true">
              <span class="logo-mark-icon"></span>
            </span>
            <span class="brand-texts">
              <strong class="brand-zh">白日梦咖啡馆</strong>
              <small class="brand-jp">Daydream Café · 汐凪島</small>
            </span>
          </a>

          <nav class="jp-nav" id="jpNav" aria-label="主导航">
            <span class="nav-pill-bg" id="navPillBg" aria-hidden="true"></span>
            <a class="nav-link" data-nav="menu" href="#/menu"><span class="nl-jp">本館</span><span class="nl-zh">主页</span></a>
            <a class="nav-link" data-nav="main" href="#/main"><span class="nl-jp">本編</span><span class="nl-zh">主线</span></a>
            <a class="nav-link" data-nav="personal" href="#/personal"><span class="nl-jp">人物</span><span class="nl-zh">个人章</span></a>
            <a class="nav-link" data-nav="settings" href="#/settings"><span class="nl-jp">辞典</span><span class="nl-zh">设定</span></a>
            <a class="nav-link" data-nav="board" href="#/board"><span class="nl-jp">伝言</span><span class="nl-zh">留言</span></a>
            <a class="nav-link" data-nav="games" href="#/games"><span class="nl-jp">遊戯</span><span class="nl-zh">游戏</span></a>
            <a class="nav-link" data-nav="links" href="#/links"><span class="nl-jp">縁</span><span class="nl-zh">友链</span></a>
          </nav>

          <div class="header-actions">
            <button class="egg-btn" id="eggBtn" type="button" title="切换彩蛋模式 / 普通模式" aria-label="切换彩蛋模式 / 普通模式" aria-pressed="true">
              <span class="egg-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 3l4.2 5.6h-2.1l3.6 4.8h-2.3l4.1 5.1H4.5l4.1-5.1H6.3l3.6-4.8H7.8L12 3z"/>
                  <path d="M12 18.5V21.5"/>
                </svg>
              </span>
            </button>

            <div class="mood-switch" id="moodSwitch" role="group" aria-label="时光配色">
              <button type="button" data-mood-btn="morning" title="朝 · 晴海和纸">朝</button>
              <button type="button" data-mood-btn="dusk" title="夕 · 柑橘黄昏">夕</button>
              <button type="button" data-mood-btn="night" title="夜 · 蓝调夜读">夜</button>
            </div>
            <button class="mood-cycle-btn" id="moodCycleBtn" type="button" title="切换时光（朝 / 夕 / 夜）" aria-label="切换时光配色">朝</button>

            <button class="music-trigger" id="musicTrigger" type="button" title="柒乃的八音盒" aria-label="柒乃的八音盒">
              <span class="mt-disc" aria-hidden="true"></span>
            </button>

            <a class="admin-chip" id="adminChip" href="#/admin" title="进入店长编辑室" hidden><span class="ac-full">店长</span>后台</a>
            <a class="room-chip" id="roomChip" href="/room/" title="推门进入 7の小屋 · 靠窗的海边避风港">
              <span class="rc-win" aria-hidden="true">
                <svg viewBox="0 0 18 18" fill="none">
                  <defs>
                    <linearGradient id="rcWinLamp" x1="9" y1="3" x2="9" y2="15" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stop-color="#fff4c4"/>
                      <stop offset="55%" stop-color="#ffd089"/>
                      <stop offset="100%" stop-color="#f29b72"/>
                    </linearGradient>
                  </defs>
                  <path class="rc-win-glow" d="M3.5 14.5V8.6a5.5 5.5 0 0 1 11 0v5.9Z" fill="url(#rcWinLamp)"/>
                  <path d="M3.5 14.5V8.6a5.5 5.5 0 0 1 11 0v5.9M2 14.8h14" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M9 3.2v11.3M3.6 9.6h10.8" stroke="currentColor" stroke-width="1" opacity="0.72"/>
                  <circle class="rc-win-star" cx="6.4" cy="6.8" r="0.95" fill="#fff7dc"/>
                </svg>
              </span>
              <span class="rc-label">7の小屋</span>
              <span class="rc-spark" aria-hidden="true">✦</span>
            </a>
            <a class="user-chip" id="userChip" href="#/login">
              <span class="uc-dot"></span>
              <span class="uc-name">入座</span>
            </a>
          </div>
        </div>
      </header>

      <nav class="mobile-dock" id="mobileDock" aria-label="移动导航" hidden>
        <a class="dock-item" data-nav="menu" href="#/menu"><span class="di-icon">館</span><span>主页</span></a>
        <a class="dock-item" data-nav="main" href="#/main"><span class="di-icon">本</span><span>主线</span></a>
        <a class="dock-item" data-nav="personal" href="#/personal"><span class="di-icon">星</span><span>个人</span></a>
        <a class="dock-item" data-nav="settings" href="#/settings"><span class="di-icon">辞</span><span>设定</span></a>
        <a class="dock-item" data-nav="board" href="#/board"><span class="di-icon">箋</span><span>留言</span></a>
        <a class="dock-item" data-nav="games" href="#/games"><span class="di-icon">遊</span><span>游戏</span></a>
        <a class="dock-item" data-nav="links" href="#/links"><span class="di-icon">縁</span><span>友链</span></a>
      </nav>

      <aside class="music-drawer" id="musicDrawer" aria-hidden="true">
        <div class="md-head">
          <div class="md-title">
            <span class="md-kicker">MUSIC BOX</span>
            <strong>柒乃的八音盒</strong>
          </div>
          <button class="md-close" id="musicClose" type="button" aria-label="收起八音盒">✕</button>
        </div>
        <div class="md-stage">
          <canvas class="md-mini-spec" id="mdMiniSpec" aria-hidden="true"></canvas>
          <div class="vinyl-wrap" id="vinylWrap">
            <div class="vinyl-disc">
              <div class="vinyl-label"><span class="logo-mark-icon vinyl-cat" aria-hidden="true"></span></div>
            </div>
            <div class="vinyl-arm"></div>
          </div>
          <div class="md-now">
            <div class="md-song" id="mdSong">等待点播一首海风旋律</div>
            <div class="md-sub-row">
              <span class="md-artist" id="mdArtist">Daydream Café BGM</span>
              <span class="md-album-pill" id="mdAlbumPill" hidden></span>
            </div>
            <div class="md-progress-wrap">
              <input type="range" id="mdSeek" min="0" max="100" value="0" aria-label="播放进度">
              <div class="md-times"><span id="mdCur">0:00</span><span id="mdDur">0:00</span></div>
            </div>
            <div class="md-controls">
              <button type="button" id="mdPrev" title="上一首">⏮</button>
              <button type="button" id="mdPlay" class="is-main" title="播放/暂停">▶</button>
              <button type="button" id="mdNext" title="下一首">⏭</button>
              <button type="button" id="mdMode" class="md-mode-btn" title="切换模式（循环 / 单曲 / 随机）">循环</button>
              <div class="md-vol-wrap">
                <button type="button" id="mdMute" class="md-mute-btn" title="静音 / 取消静音" aria-label="静音切换">🔊</button>
                <input type="range" id="mdVol" class="md-vol-range" min="0" max="100" value="78" aria-label="音量">
              </div>
            </div>
          </div>
        </div>
        <div class="md-albums" id="mdAlbums" aria-label="专辑分类"></div>
        <div class="md-list" id="mdList" aria-label="曲目列表"></div>
      </aside>
    `;
  }

  /* -------------------- 全局初始化 -------------------- */
  async function boot() {
    mountShell();
    applyMood(localStorage.getItem(LS.MOOD) || 'morning', false);
    applyFont(localStorage.getItem(LS.FONT) || '2', false);
    applyLead(localStorage.getItem(LS.LEAD) || 'normal', false);

    document.addEventListener('click', e => {
      const cycleBtn = e.target.closest('#moodCycleBtn');
      if (cycleBtn) {
        const cur = document.documentElement.getAttribute('data-mood') || 'morning';
        const next = cur === 'morning' ? 'dusk' : (cur === 'dusk' ? 'night' : 'morning');
        applyMood(next, true);
        playSfx('mood-' + next);
        const label = next === 'morning' ? '朝 · 晴海和纸' : (next === 'dusk' ? '夕 · 柑橘黄昏' : '夜 · 蓝调夜读');
        toast(`时光切换：${label}`);
        return;
      }
      const btn = e.target.closest('[data-mood-btn]');
      if (btn) {
        const m = btn.getAttribute('data-mood-btn');
        applyMood(m, true);
        playSfx('mood-' + m);
        const label = m === 'morning' ? '朝 · 晴海和纸' : (m === 'dusk' ? '夕 · 柑橘黄昏' : '夜 · 蓝调夜读');
        toast(`时光切换：${label}`);
        return;
      }
      // 点击上一篇 / 下一篇或章节卡片时，0ms 立即点亮按钮加载态并轻播和纸翻页声
      const navRead = e.target.closest('.rnf-btn[href^="#/read/"], .sec-tile[href^="#/read/"], .bm-sec-card[href^="#/read/"]');
      if (navRead && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        navRead.classList.add('is-loading');
        if (navRead.classList.contains('rnf-btn') || navRead.classList.contains('bm-sec-card')) playSfx('pageTurn');
      }
    });

    if (window.CafeFestival) {
      window.CafeFestival.init({ preview: false, toast });
    }

    initParticles();
    initMusicBox();
    syncUserChip();

    window.addEventListener('hashchange', route);
    window.addEventListener('resize', () => {
      const active = document.querySelector('.jp-nav .nav-link.is-active');
      if (active) syncNavIndicator(active.getAttribute('data-nav'));
    });

    // 不再阻塞首屏渲染：后台并行拉取登录态（仅后台/我的页按需 await），立即渲染当前视图
    state.mePromise = apiGet('/api/me')
      .then(meRes => { setCurrentUser(meRes && meRes.user ? meRes.user : null); })
      .catch(() => { setCurrentUser(null); });

    // 首次进入首页（/ 或 #/ 或 #/menu）时直接挂载海风掀纱开场幕，幕后并行渲染书架主页，幕散即入主页
    const initRoute = (location.hash || '').replace(/^#\/?/, '').split('/')[0] || 'menu';
    if (initRoute === 'menu') {
      playSiteIntro();
    }

    route();
    warmupCache();

    // 桌面正常网络下，鼠标悬停导航项时静默按需预加载对应模块（弱网完全跳过不抢带宽）
    const hoverPreloads = [
      ['personal', () => { ensureModule('tarot'); ensureCharacters(); }],
      ['settings', () => {
        ensureModule('atlas').then(() => {
          if (window.WorldAtlas && !isSlowNetwork()) window.WorldAtlas.preloadWorld();
        });
        ensureAtlasCustom();
      }],
      ['board', () => { ensureModule('board'); ensureBoard(); }],
      ['games', () => { ensureModule('games'); }],
    ];
    hoverPreloads.forEach(([navId, fn]) => {
      const el = document.querySelector(`.jp-nav [data-nav="${navId}"]`);
      if (!el) return;
      el.addEventListener('pointerenter', () => {
        if (!isSlowNetwork()) fn();
      }, { once: true, passive: true });
    });
  }

  boot();
})();
