/* =================================================== 工具函数 */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// 后端存的是 UTC 时间（YYYY-MM-DD HH:MM:SS），这里转成访客本地时间显示
function formatTime(s) {
  if (!s) return '—';
  const d = new Date(String(s).replace(' ', 'T').replace(/Z$/, '') + 'Z');
  if (isNaN(d.getTime())) return s;
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* 「今天 / 昨天 / 3 天前」——用户管理里比一长串日期更好读；超过 30 天就不显示了 */
function daysAgoText(s) {
  if (!s) return '';
  const d = new Date(String(s).replace(' ', 'T').replace(/Z$/, '') + 'Z');
  if (isNaN(d.getTime())) return '';
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return '今天';
  if (days === 1) return '昨天';
  if (days < 30) return days + ' 天前';
  return '';
}

function toast(msg, type = 'ok') {
  let box = document.getElementById('toast');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toast';
    document.body.appendChild(box);
  }
  box.textContent = msg;
  box.className = 'toast show ' + type;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => box.classList.remove('show'), 2400);
}

/* ============ 小游戏的「底牌」存放处 ============
   记忆翻牌的牌面、猜数字的答案都存在这里，而不是挂在 this.game 上。
   原因：之前 16 张牌的牌面全都写进了 DOM（<span class="fc-back">☕</span>），
   玩家一开「查看源代码」或审查元素就能看到整副牌，等于明牌在玩。
   现在没翻开的牌，DOM 里那个格子是空的，牌面只活在这个闭包里。
   （真想作弊还是能在控制台里翻到，但至少不再是「看一眼源码就会」的程度。） */
// 本地图片 → data URL。三条解码路（位图 / blob / dataURL）是手机兼容兜底：
// 不同机型卡在不同环节，多一条路多一条活路。两条调用方只管怎么画。
function shrinkCanvas(file, quality, draw) {
  const emit = (bmp) => {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';
    draw(c, ctx, bmp);
    let out = c.toDataURL('image/webp', quality);
    let type = 'image/webp';
    if (out.indexOf('data:image/webp') !== 0) { out = c.toDataURL('image/jpeg', quality); type = 'image/jpeg'; }
    if (out.indexOf('data:image/') !== 0) throw new Error('画布导出失败');
    return { dataUrl: out, type: type, width: c.width, height: c.height };
  };
  const viaImage = (src, cleanup) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try { resolve(emit(img)); } catch (e) { reject(new Error('画布:' + e.message)); }
      finally { cleanup && cleanup(); }
    };
    img.onerror = () => { cleanup && cleanup(); reject(new Error('解码失败')); };
    img.src = src;
  });
  const viaBlob = () => {
    const url = URL.createObjectURL(file);
    return viaImage(url, () => URL.revokeObjectURL(url));
  };
  const viaDataUrl = () => new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => viaImage(String(fr.result)).then(resolve, reject);
    fr.onerror = () => reject(new Error('读取文件失败'));
    fr.readAsDataURL(file);
  });
  const viaBitmap = () => {
    if (typeof createImageBitmap !== 'function') return Promise.reject(new Error('不支持'));
    return createImageBitmap(file).then((bmp) => {
      try { return emit(bmp); } catch (e) { throw new Error('画布:' + e.message); }
      finally { if (bmp && bmp.close) bmp.close(); }
    });
  };
  const errs = [];
  const tryOne = (name, fn) => fn().then(
    (v) => v,
    (e) => { errs.push(name + '=' + (e && e.message ? e.message : '失败')); throw e; }
  );
  return new Promise((resolve) => {
    tryOne('位图', viaBitmap)
      .catch(() => tryOne('blob', viaBlob))
      .catch(() => tryOne('dataURL', viaDataUrl))
      .then(resolve, () => {
        // 三条都失败：把每一步的原因拼进错误里，界面会显示出来
        const e = new Error(errs.join(' / '));
        e.detail = errs.join(' / ');
        throw e;
      });
  });
}

// 头像：裁成正方形缩略图（默认 128px webp，约 6KB）
function shrinkImage(file, size = 128) {
  return shrinkCanvas(file, 0.85, (c, ctx, bmp) => {
    c.width = c.height = size;
    const s = Math.min(bmp.width, bmp.height);
    ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  }).then((r) => r.dataUrl);
}

// 文章配图：保持原比例，只把长边压到 maxEdge（默认 1400），导出 webp
function shrinkPhoto(file, maxEdge = 1400, quality = 0.86) {
  return shrinkCanvas(file, quality, (c, ctx, bmp) => {
    const w0 = bmp.width || bmp.naturalWidth || 0;
    const h0 = bmp.height || bmp.naturalHeight || 0;
    if (!w0 || !h0) throw new Error('拿不到图片尺寸');
    const scale = Math.min(1, maxEdge / Math.max(w0, h0));
    c.width = Math.max(1, Math.round(w0 * scale));
    c.height = Math.max(1, Math.round(h0 * scale));
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
  });
}

function bindSwipe(el) {
  if (!el) return;
  let sx = null, sy = null;
  el.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    sx = null; sy = null;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const prev = el.dataset.prev, next = el.dataset.next;
      if (dx < 0 && next) location.hash = '#/read/' + next;
      else if (dx > 0 && prev) location.hash = '#/read/' + prev;
    }
  }, { passive: true });
}

const DEFAULT_TITLE = '白日梦咖啡馆 · 绘空事';

/* =================================================== 应用主体 */
/* ---- 设定别名：tags 里除「类型」以外的词，都能当 [[互链]] 的名字 ---- */
function settingAliasList(s) {
  const type = String((s && (s.setting_type || s.chapter_title)) || '').trim();
  const title = String((s && s.title) || '').trim();
  const out = [];
  String((s && s.tags) || '').split(/[,，、;；]+/).forEach((raw) => {
    const t = String(raw || '').trim();
    if (!t || t === type || t === title || out.indexOf(t) >= 0) return;
    out.push(t);
  });
  return out;
}

/* 名字 → 设定条目：标题优先，其次才是别名（别名撞车时先到先得）。 */
function settingNameIndex(settings) {
  const idx = new Map();
  const list = settings || [];
  list.forEach((s) => { const t = String((s && s.title) || '').trim(); if (t && !idx.has(t)) idx.set(t, s); });
  list.forEach((s) => { settingAliasList(s).forEach((a) => { if (!idx.has(a)) idx.set(a, s); }); });
  return idx;
}

const App = {
  state: { user: null, menu: null, config: { turnstile_site_key: '' } },
  authMode: 'login',
  pendingAvatar: null,
  pageTitle: DEFAULT_TITLE,

  /* 「数码」那一档要先把几个字换成乱码再抖一下 —— CSS 换不了文字，只有这里能做。
     只处理纯文本节点，只跑在可视区里的，系统要求减少动态时整段跳过。 */
  initSpecialFx() {
    if (this._fxOn) return;
    this._fxOn = true;
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    } catch (e) { return; }
    // 换字守两条：① 替身也占一个汉字宽（全角），行宽不变；
    // ② 只在「汉字/假名」「数字」之间换，标点一律不动 —— 否则断行位置会变，整段会重排。
    const kana = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン";
    const rnd = (s) => s.charAt(Math.floor(Math.random() * s.length));
    const mark = (el) => {
      if (el.children.length) return;
      if (el.getAttribute("data-fx-orig") == null) el.setAttribute("data-fx-orig", el.textContent);
    };
    const scramble = (el) => {
      const orig = el.getAttribute("data-fx-orig") || "";
      if (!orig) return;
      const chars = Array.from(orig);
      let frames = 0;
      const step = () => {
        if (frames >= 6) { el.textContent = orig; el.style.textShadow = ""; return; }
        const next = chars.slice();
        chars.forEach((ch, k) => {
          // 只换汉字/假名：换成的假名也是全角、跟汉字同宽，行宽和断行位置都不变；
          // 标点、数字、英文一律不动（它们宽度不同，换了整段就会重排）。
          if (Math.random() >= .62) return;
          if (/[\u4e00-\u9fff\u3040-\u30ff]/.test(ch)) next[k] = rnd(kana);
        });
        el.textContent = next.join("");
        el.style.textShadow = "3px 0 0 rgba(226, 102, 168, .75), -3px 0 0 rgba(104, 214, 232, .7)";
        frames += 1;
        setTimeout(step, 60);
      };
      step();
    };
    const tick = () => {
      if (document.hidden) return;
      const list = document.querySelectorAll(".t-digital");
      const live = [];
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        mark(el);
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > (window.innerHeight || 0)) continue;
        live.push(el);
      }
      live.forEach((el, i) => setTimeout(() => scramble(el), i * 80));
    };
    this._fxTimer = setInterval(tick, 2400);
  },

  async init() {
    /* 路由监听必须在任何 await 之前挂上 ——
       否则 init() 还在等 /api/me 与 /api/config 的那一两秒里，
       用户点到「登录」只会把地址改成 #/login，却没有任何代码响应，
       画面就一直停在封面（地址对、内容旧）。店长报的就是这个。 */
    window.addEventListener('hashchange', () => {
      if (this.game && this.game.timer) { clearInterval(this.game.timer); this.game = null; }
      this.cancelCoverTimer();
      this.route();
    });
    this.initSpecialFx();

    // 主题固定为「夜读」，已由 js/theme-boot.js 在首屏绘制前设好；这里只是兜底
    if (!document.documentElement.getAttribute('data-theme')) {
      document.documentElement.setAttribute('data-theme', 'night');
    }

    // 阅读字号（0 小 / 1 中 / 2 大）
    try {
    document.documentElement.setAttribute('data-font', localStorage.getItem('daydream-font-size') || '0');
    document.documentElement.setAttribute('data-line', localStorage.getItem('daydream-line') || 'normal');
    document.documentElement.setAttribute('data-readtheme', localStorage.getItem('daydream-theme') || 'night');
  } catch (e) {}

    // 字体延后注入：正文优先用系统字体，装饰/标题字体不再阻塞首屏。
    // （国内直连 fonts.googleapis.com 经常超时，放在这里加载失败也不影响阅读）
    try {
      const fontLink = document.createElement('link');
      fontLink.rel = 'stylesheet';
      fontLink.href = 'https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&family=Noto+Serif+SC:wght@600;700&display=swap';
      document.head.appendChild(fontLink);
    } catch (e) {}

    // 登录态与站点配置并行拉取，互不阻塞
    const [me, cfg] = await Promise.all([
      API.get('/api/me').catch(() => null),
      API.get('/api/config').catch(() => null),
    ]);
    this.state.user = (me && me.user) || null;
    this.state.config = { turnstile_site_key: (cfg && cfg.turnstile_site_key) || '' };

    /* 留言板的按钮用事件委派统一处理 —— 这样不必去猜各页面各自的绑定函数叫什么。
       黑板编辑只对管理员可见，后端 PUT /api/admin/board 也会再校验一次权限。 */
    /* 游戏页的点击：翻牌与重开。单独一个委派，不去动留言板那一个。 */
    document.addEventListener('click', (e) => {
      /* 点「幻梦牌」这类整页跳转的入口：浏览器要重新加载一整个页面，
         期间旧页面会一直停在原地 —— 先把遮罩盖上，别让人以为没点到。 */
      /* 顶栏的音符按钮 / 八音盒面板里的按钮与列表 */
      const mbBtn = e.target.closest && e.target.closest('#musicBtn');
      if (mbBtn) { e.preventDefault(); this.mbTogglePanel(); return; }
      const mbPick = e.target.closest && e.target.closest('.mb-panel [data-mbi]');
      if (!mbPick && e.target.closest && e.target.closest('.mb-panel')) return; // 面板内部其它点击不冒泡到页面
      const jump = e.target.closest && e.target.closest('a.hub-card[href^="/games/"]');
      if (jump) { this.veilShow(true); return; }
      const card = e.target.closest && e.target.closest('.flip-card');
      if (card) { this.flipCard(Number(card.getAttribute('data-i'))); return; }
      if (e.target.closest && e.target.closest('#gameRestart')) { this.startMemory(); }
      if (e.target.closest && e.target.closest('#numGuess')) { this.guessNumber(); return; }
      if (e.target.closest && e.target.closest('#numRestart')) { this.startNumber(); return; }
      if (e.key === 'Enter' && e.target && e.target.id === 'numInput') { this.guessNumber(); }
      /* 读者点互链去查设定时，先把"从哪一篇来的"记下来（存 sessionStorage：
         关掉标签页就没了，正好是"这一次阅读"的范围）。
         目的：看完设定能一键回到原文，而不是回主页重新点一遍。 */
      const wk = e.target.closest && e.target.closest('a.wiki');
      if (wk) {
        try {
          const cur = String(location.hash || '');
          const m = /^#\/read\/(\d+)$/.exec(cur);
          if (m) {
            const art = (this.state.readArticle && String(this.state.readArticle.id) === m[1]) ? this.state.readArticle : null;
            const title = art ? (art.title || art.section_title || '原文') : '原文';
            sessionStorage.setItem('daydream-wiki-back', JSON.stringify({ hash: cur, title: title, ts: Date.now(), y: window.scrollY }));
          }
        } catch (e) { /* 存不了就算了，不影响跳转 */ }
      }
      /* 切换分类时，让对应的字段行立刻显隐 ——
         主线要章号/节号，其它分类要标题，设定还要类型与标签。 */
      if (e.target && e.target.id === 'articleCategory') {
        this.syncEditorFields(e.target.value);
        return;
      }
      /* 头像设置平时收起来，点「更换头像」才展开 —— 见 renderProfile 的注释。 */
      const av = e.target.closest && e.target.closest('#avatarToggle');
      if (av) {
        const ed = document.getElementById('avatarEditor');
        if (ed) { ed.hidden = !ed.hidden; av.textContent = ed.hidden ? '更换头像' : '收起'; }
        return;
      }
      /* 登录入口的兜底导航 ——
         症状：点右上角「登录」或导航栏「我的」时没进登录页。
         依赖 hashchange 有两个风险：① 监听器是 init() 里 await 之后才挂的，
         太早点会没反应；② 地址已经是 #/login 时再点，hash 没变、事件不触发。
         所以这里拦住默认跳转，自己显式改地址并走一次路由。 */
      const wb = e.target.closest && e.target.closest('[data-wikiback]');
      /* 注意：这里【不能】删记录 —— afterRender 还要用它还原滚动位置。
         记录由还原那一步用完再删。 */
      const toLogin = e.target.closest && e.target.closest('a[href="#/login"]');
      if (toLogin) {
        e.preventDefault();
        try { if (location.hash !== '#/login') location.hash = '#/login'; } catch (err) {}
        this.route();
        return;
      }
      const st = e.target.closest && e.target.closest('.set-tab');
      if (st) {
        const v = st.getAttribute('data-settype') || '';
        this.settingFilter = v;
        this.route();
        return;
      }
      const one = e.target.closest && e.target.closest('.rank-del');
      if (one) {
        const gm1 = one.getAttribute('data-game');
        const nm1 = one.getAttribute('data-name') || '';
        const lab1 = gm1 === 'memory' ? '记忆翻牌' : '猜数字';
        if (!confirm('删掉「' + nm1 + '」在' + lab1 + '榜上的成绩？只删这一个人，别人的不动。')) return;
        this.removeScore(gm1, nm1);
        return;
      }
      const clr = e.target.closest && e.target.closest('.rank-clear');
      if (clr) {
        const gm = clr.getAttribute('data-game');
        const label = gm === 'memory' ? '记忆翻牌' : '猜数字';
        if (!confirm('清空「' + label + '」的排行榜？所有人的成绩都会没了，不可恢复。')) return;
        this.clearRank(gm);
      }
    });
    document.addEventListener('click', async (e) => {
      const t = e.target.closest && e.target.closest('#bbEdit, #bbCancel, #bbSave, #boardSend, #boardMore, .note-del, .comment-del, .set-tab');
      if (!t) return;
      const id = t.id;
      try {
        if (id === 'bbEdit') {
          document.getElementById('bbText').hidden = true;
          document.getElementById('bbEditor').hidden = false;
          const ta = document.getElementById('bbInput');
          if (ta) ta.focus();
        } else if (id === 'bbCancel') {
          document.getElementById('bbEditor').hidden = true;
          document.getElementById('bbText').hidden = false;
        } else if (id === 'bbSave') {
          const note = (document.getElementById('bbInput').value || '').trim();
          const hint = document.getElementById('bbHint');
          if (hint) hint.textContent = '保存中…';
          const done = this.busyOn(t, '保存中…');
          try {
            await API.put('/api/admin/board', { note });
            toast('黑板已更新');
            this.route();
          } catch (err) {
            toast(err.message, 'err');
            if (hint) hint.textContent = '';
          } finally {
            if (done) done();
          }
        } else if (id === 'boardSend') {
          const box = document.getElementById('boardInput');
          const content = (box.value || '').trim();
          const hint = document.getElementById('boardHint');
          if (t.dataset.busy === '1') return;
          if (!content) { if (hint) hint.textContent = '写点什么再贴吧'; return; }
          if (hint) hint.textContent = '贴上去…';
          const done = this.busyOn(t, '贴上中…');
          try {
            await API.post('/api/board/comments', { content });
            this.clearApiCache('/api/board');   // 自己刚贴的，别让本地旧缓存顶上去
            toast('便签贴好了');
            this.route();
          } catch (err) {
            toast(err.message, 'err');
            if (hint) hint.textContent = '';
          } finally {
            if (done) done();
          }
        } else if (t.classList.contains('note-del')) {
          const noteId = Number(t.getAttribute('data-note'));
          if (!confirm('删掉这张便签？删了就找不回来了。')) return;
          const done = this.busyOn(t, '删除中…');
          try {
            await API.del('/api/board/comments/' + noteId);
            this.clearApiCache('/api/board');
            toast('便签已撕掉');
            this.route();
          } catch (err) {
            toast(err.message, 'err');
          } finally {
            if (done) done();
          }
        } else if (t.classList.contains('comment-del')) {
          const cid = Number(t.getAttribute('data-cid'));
          const listEl = document.getElementById('commentList');
          const artId = listEl ? Number(listEl.dataset.article) : 0;
          if (!confirm('删掉这条留言？删了就找不回来了。')) return;
          const done = this.busyOn(t, '删除中…');
          try {
            await API.del('/api/article/' + artId + '/comments/' + cid);
            this.clearApiCache('/api/board');
            toast('留言已删除');
            if (listEl) await this.loadCommentsAsync(artId, listEl);
          } catch (err) {
            toast(err.message, 'err');
          } finally {
            if (done) done();
          }
        } else if (id === 'boardMore') {
          t.disabled = true;
          t.textContent = '加载中…';
          const before = this.board && this.board.next_before;
          const more = await API.get('/api/board?before=' + encodeURIComponent(before));
          const list = document.getElementById('boardList');
          const add = (more.items || []).length;
          this.board.items = (more.items || []).concat(this.board.items);
          this.board.has_more = !!more.has_more;
          this.board.next_before = more.next_before || null;
          if (list) list.innerHTML = this.boardNotes();
          if (!more.has_more && t.parentNode) t.remove(); else { t.disabled = false; t.textContent = '看更早的留言'; }
          if (!add) toast('没有更早的留言了');
        }
      } catch (err) {
        toast(err && err.message ? err.message : '操作失败，稍后再试');
        const hint = document.getElementById('bbHint');
        if (hint) hint.textContent = '';
        const h2 = document.getElementById('boardHint');
        if (h2) h2.textContent = '';
      }
    });

    this.route();
  },

  /* 行距：normal（默认 2.05）/ tight（1.78） */
  applyLine(v) {
    const val = v === 'tight' ? 'tight' : 'normal';
    document.documentElement.setAttribute('data-line', val);
    try { localStorage.setItem('daydream-line', val); } catch (e) {}
  },

  /* 阅读配色：night（默认）/ paper（纸白）/ green（护眼） */
  applyReadTheme(v) {
    const val = ['paper', 'green'].includes(v) ? v : 'night';
    document.documentElement.setAttribute('data-readtheme', val);
    try { localStorage.setItem('daydream-theme', val); } catch (e) {}
  },

  /* 「Aa 阅读设置」小面板 */
  openReadSet() {
    if (document.getElementById('readSet')) { this.closeReadSet(); return; }
    const font = parseInt(document.documentElement.getAttribute('data-font'), 10) || 0;
    const line = document.documentElement.getAttribute('data-line') || 'normal';
    const theme = document.documentElement.getAttribute('data-readtheme') || 'night';
    const box = document.createElement('div');
    box.id = 'readSet';
    box.className = 'readset';
    box.innerHTML = `
      <div class="readset-head"><b>阅读设置</b><button type="button" class="readset-x" aria-label="关闭">✕</button></div>
      <div class="readset-row">
        <span class="readset-label">字号</span>
        <button type="button" class="readset-btn" data-size="-1" aria-label="缩小">A－</button>
        <em class="readset-val" id="readSetSize">${font + 1} / 5</em>
        <button type="button" class="readset-btn" data-size="1" aria-label="放大">A＋</button>
      </div>
      <div class="readset-row">
        <span class="readset-label">行距</span>
        <button type="button" class="readset-pill${line === 'normal' ? ' is-on' : ''}" data-line="normal">舒适</button>
        <button type="button" class="readset-pill${line === 'tight' ? ' is-on' : ''}" data-line="tight">紧凑</button>
      </div>
      <div class="readset-row">
        <span class="readset-label">配色</span>
        <button type="button" class="readset-swatch sw-night${theme === 'night' ? ' is-on' : ''}" data-readtheme="night">夜读</button>
        <button type="button" class="readset-swatch sw-paper${theme === 'paper' ? ' is-on' : ''}" data-readtheme="paper">纸白</button>
        <button type="button" class="readset-swatch sw-green${theme === 'green' ? ' is-on' : ''}" data-readtheme="green">护眼</button>
      </div>`;
    document.body.appendChild(box);
    box.querySelector('.readset-x').onclick = () => this.closeReadSet();
    box.querySelectorAll('[data-size]').forEach((b) => {
      b.onclick = () => {
        this.applyFont((parseInt(document.documentElement.getAttribute('data-font'), 10) || 0) + Number(b.dataset.size));
        const cur = parseInt(document.documentElement.getAttribute('data-font'), 10) || 0;
        const val = box.querySelector('#readSetSize');
        if (val) val.textContent = (cur + 1) + ' / 5';
      };
    });
    box.querySelectorAll('[data-line]').forEach((b) => {
      b.onclick = () => {
        this.applyLine(b.dataset.line);
        box.querySelectorAll('[data-line]').forEach((x) => x.classList.toggle('is-on', x === b));
      };
    });
    box.querySelectorAll('[data-readtheme]').forEach((b) => {
      b.onclick = () => {
        this.applyReadTheme(b.dataset.readtheme);
        box.querySelectorAll('[data-readtheme]').forEach((x) => x.classList.toggle('is-on', x === b));
      };
    });
    setTimeout(() => {
      document.addEventListener('click', this._readSetOutside = (ev) => {
        if (!document.getElementById('readSet')) return;
        if (document.getElementById('readSet').contains(ev.target)) return;
        if (ev.target.closest && ev.target.closest('#openReadSet')) return;
        this.closeReadSet();
      });
    }, 0);
  },

  closeReadSet() {
    const box = document.getElementById('readSet');
    if (box) box.remove();
    if (this._readSetOutside) {
      document.removeEventListener('click', this._readSetOutside);
      this._readSetOutside = null;
    }
  },

  applyFont(n) {
    const v = String(Math.min(4, Math.max(0, parseInt(n, 10) || 0)));
    document.documentElement.setAttribute('data-font', v);
    try { localStorage.setItem('daydream-font-size', v); } catch (e) {}
  },

  /* ---------- 上次读到哪儿 ---------- */
  // 注意：书架的「继续阅读」卡片在这里渲染（旧版曾下线过，见 archive/continue-reading.js），
  // 但"上次读到哪"仍然在记录 —— 留着它，哪天想恢复那个模块，改回来就能直接用。
  /* ---------- 读过哪些篇（只存在本机，不上传） ---------- */
  readMap() {
    try { return JSON.parse(localStorage.getItem('daydream-read') || '{}'); } catch (e) { return {}; }
  },
  markRead(id) {
    if (!id) return;
    try {
      const m = this.readMap();
      m[id] = Date.now();
      // 只留最近 500 篇，免得 localStorage 无限涨
      const keys = Object.keys(m);
      if (keys.length > 500) {
        keys.sort((x, y) => m[x] - m[y]).slice(0, keys.length - 500).forEach(k => delete m[k]);
      }
      localStorage.setItem('daydream-read', JSON.stringify(m));
    } catch (e) {}
  },
  isRead(id) { return !!this.readMap()[id]; },
  // 一章的每一节都读过，才算这章读完
  isChapterRead(c) {
    const ss = (c && c.sections) || [];
    return ss.length > 0 && ss.every(s => this.isRead(s.id));
  },

  /* ---------- 按时段问好（咖啡馆的招牌问候不该只有"晚安"） ---------- */
  greet(u) {
    const h = new Date().getHours();
    const word = (h >= 5 && h < 11) ? '早安'
      : (h >= 11 && h < 14) ? '午安'
      : (h >= 14 && h < 18) ? '下午好'
      : (h >= 18 && h < 23) ? '晚上好'
      : '夜深了';
    return u ? (word + '，' + esc(u.username) + '。') : (word + '，欢迎来到白日梦咖啡馆。');
  },

  lastRead() {
    try { return JSON.parse(localStorage.getItem('daydream-last-read') || 'null'); } catch (e) { return null; }
  },
  rememberRead(a) {
    try { localStorage.setItem('daydream-last-read', JSON.stringify({ id: a.id, ts: Date.now() })); } catch (e) {}
  },

  /* ---------- 书架上那条「继续阅读」 ---------- */
  // 多久以前：不显示具体时间，只给一个粗略的相对时间（读者不需要知道秒）
  timeAgo(ts) {
    const t = Number(ts) || 0;
    if (!t) return '';
    const d = Date.now() - t;
    if (d < 0) return '';
    const mi = Math.floor(d / 60000);
    if (mi < 1) return '刚刚';
    if (mi < 60) return mi + ' 分钟前';
    const h = Math.floor(mi / 60);
    if (h < 24) return h + ' 小时前';
    const dd = Math.floor(h / 24);
    if (dd < 30) return dd + ' 天前';
    const dt = new Date(t);
    return (dt.getMonth() + 1) + ' 月 ' + dt.getDate() + ' 日';
  },
  // 这篇东西在目录里叫什么：主线给「第几章 · 第几节」，个人章/设定直接给标题
  resumeLabel(a) {
    if (!a) return '';
    if (a.category === 'main') {
      return this.chapterLabel(a.chapter_no, a.chapter_title)
        + ' · 第 ' + a.section_no + ' 节「' + esc(a.section_title || '') + '」';
    }
    if (a.category === 'personal') return '个人章「' + esc(a.title || '') + '」';
    return '设定「' + esc(a.title || '') + '」';
  },
  // 一条细长的横幅，不占版面；没读过、那篇被删了、或者那篇是锁着的设定，就什么都不显示
  resumeBar() {
    const lr = this.lastRead();
    if (!lr || !lr.id) return '';
    const a = this.findArticle(lr.id);
    if (!a || Number(a.locked)) return '';
    return `
      <div class="resume-wrap">
        <a class="resume-bar" href="#/read/${a.id}">
          <span class="resume-chip">继续阅读</span>
          <span class="resume-title">${this.resumeLabel(a)}</span>
          <span class="resume-time">${esc(this.timeAgo(lr.ts))}</span>
          <span class="resume-arrow" aria-hidden="true">→</span>
        </a>
      </div>`;
  },
  // 在已缓存的目录里按 id 找一篇文章
  findArticle(id) {
    const m = this.state.menu;
    if (!m) return null;
    const all = [];
    (m.main || []).forEach(ch => all.push(...(ch.sections || [])));
    (m.personal || []).forEach(a => all.push(a));
    (m.settings || []).forEach(a => all.push(a));
    return all.find(x => x.id === Number(id)) || null;
  },
  titleOf(a) {
    if (!a) return '';
    return a.category === 'main' ? (a.chapter_title + ' · ' + a.section_title) : a.title;
  },
  // 书架上显示的留言数不用整份重取，直接改缓存即可
  bumpCommentCount(id, d) {
    const a = this.findArticle(id);
    if (a) a.comment_count = Math.max(0, (a.comment_count || 0) + d);
  },

  // 取消封面那个"翻完再跳"的定时器（任何导航都该把它作废）
  cancelCoverTimer() {
    if (this._coverTimer) { clearTimeout(this._coverTimer); this._coverTimer = null; }
  },

  /* ---------- 加载遮罩 ----------
     目的只有一个：慢的时候让用户知道「点到了，正在来」。
     · 90ms 内画完就不出现 —— 快页面不该闪一下；
     · 一旦出现就至少留 220ms —— 否则刚亮就灭，比不亮更像卡住。 */
  veilShow(now) {
    if (!this._veil) this._veil = document.getElementById('pageVeil');
    const el = this._veil;
    if (!el) return;
    clearTimeout(this._veilShowT);
    clearTimeout(this._veilHideT);
    if (now) {
      el.classList.add('on');
      if (!this._veilAt) this._veilAt = Date.now();
      return;
    }
    this._veilAt = 0;
    this._veilShowT = setTimeout(() => {
      el.classList.add('on');
      this._veilAt = Date.now();
    }, 90);
  },
  veilHide() {
    if (!this._veil) this._veil = document.getElementById('pageVeil');
    const el = this._veil;
    if (!el) return;
    clearTimeout(this._veilShowT);
    const shown = el.classList.contains('on');
    const waited = shown && this._veilAt ? Date.now() - this._veilAt : 0;
    clearTimeout(this._veilHideT);
    this._veilHideT = setTimeout(() => {
      el.classList.remove('on');
      this._veilAt = 0;
    }, shown ? Math.max(0, 220 - waited) : 0);
  },

  async route() {
    this.stopMusicTest();
    this.resetReadingChrome();
    this.cancelCoverTimer();   // 换了页面，封面那个延时跳转立刻作废（否则会顶掉登录页）
    this.veilShow();           // 90ms 内画完就不出现，慢才亮
    const hash = location.hash.replace(/^#/, '') || '/';
    const parts = hash.split('/').filter(Boolean);
    // 需要加载数据的页面：这里**不能**提前 window.scrollTo(0, 0)。
    // 早先这么写过，结果是数据还没回来就先把旧文章滚回顶部 —— 读到底点「下一篇」时，
    // 看起来就是「先跳回本节开头 → 卡一下 → 再闪到下一节」。
    // 现在：0ms 先把旧页面压暗（马上有反馈），真正的滚动放在新内容插进去的那一帧。
    const heavy = ['menu', 'main', 'personal', 'settings', 'read', 'admin'].includes(parts[0]);
    const appEl = document.getElementById('app');
    if (heavy && appEl) appEl.classList.add('is-busy');
    this.pageTitle = DEFAULT_TITLE;
    let view = '';
    try {
      if (parts.length === 0) view = this.renderLanding();
      else if (parts[0] === 'login') view = this.renderLogin();
      else if (parts[0] === 'menu') view = await this.renderMenu();
      else if (parts[0] === 'main') view = parts.length >= 2
        ? await this.renderChapter(parts[1]) : await this.renderMainList();
      else if (parts[0] === 'personal') view = await this.renderPersonal(parts[1] || '');
    else if (parts[0] === 'board') view = await this.renderBoard();
    else if (parts[0] === 'links') view = await this.renderLinks();
    else if (parts[0] === 'wiki') view = await this.renderWiki(decodeURIComponent(parts[1] || ''));
    else if (parts[0] === 'games') view = parts[1] === 'memory' ? await this.renderMemory() : (parts[1] === 'number' ? await this.renderNumber() : await this.renderGames());
      else if (parts[0] === 'settings') view = await this.renderSettings();
      else if (parts[0] === 'read') view = await this.renderRead(parts[1]);
      // 咖啡馆前台（AI 对话）已下线：老链接直接送回书架
      else if (parts[0] === 'chat') { if (appEl) appEl.classList.remove('is-busy'); this.veilHide(); location.hash = '#/menu'; return ''; }
      else if (parts[0] === 'profile') view = await this.renderProfile();
      else if (parts[0] === 'admin') {
        const sub = parts[1];
        if (sub === 'new') view = await this.renderAdminForm();
        else if (sub === 'edit') view = await this.renderAdminForm(parts[2]);
        else if (sub === 'users') view = await this.renderAdminUsers();
        else if (sub === 'music') view = await this.renderAdminMusic();
      else if (sub === 'links') view = await this.renderAdminLinks();
        else if (sub === 'characters') view = await this.renderAdminCharacters();
        else view = await this.renderAdminArticles();
      }
      else view = this.renderLanding();
    } catch (e) {
      view = `<div class="page">${this.topbar()}<div class="notfound">${esc(e.message)}</div></div>`;
    }
    // 壁纸背景：封面页和文章页不用，其余主要页面都铺（配色在 CSS 里统一跟随壁纸）
    this.setWallpaper(this.wallpaperOnRoute(hash));
    this.setCloth(parts[0] === 'board' || parts[0] === 'games');   // 这两页铺金色桌布

    const isOutside = parts.length === 0 || parts[0] === 'login';
    // 游客也能看书，所以底部导航对所有人显示（登录/封面页除外）
    const showNav = !isOutside;
    // 底部导航有哪几格、哪一格高亮，都看这个列表 ——
    // 给导航增删格子时，记得同时改这里，否则新格子点了不会亮。
    // settings 已经没有对应的格子了（设定页仍可从书架进入），所以从列表里去掉。
    const active = !showNav ? '' : (['menu', 'board', 'games', 'profile'].includes(parts[0]) ? parts[0] : '');
    document.getElementById('app').innerHTML = view;
    this._navs = (this._navs || 0) + 1;
    if (this._navs > 1) {
      const pe = appEl && appEl.firstElementChild;
      if (pe && pe.classList.contains('page')) {
        pe.classList.add('page-in');
        clearTimeout(this._pageInT);
        this._pageInT = setTimeout(() => pe.classList.remove('page-in'), 760);
      }
    }
    this.syncBottomNav(active, showNav);
    this.markWiki();   // 正文渲染完，把没收录的名词标成红链
    this.prefetchTabs();   // 顺手把几个页签要用的数据预热好
    // 游戏页的棋盘要等 HTML 插进去之后才能画（上面那步先渲染，这里再开局）
    if (parts[0] === 'games' && parts[1] === 'memory') { this.startMemory(); }
    if (parts[0] === 'games' && parts[1] === 'number') { this.startNumber(); }
    document.title = this.pageTitle || DEFAULT_TITLE;
    if (appEl) appEl.classList.remove('is-busy');   // 新内容已就位，压暗撤掉
    window.scrollTo(0, 0);
    this.afterRender();
    // 等这一帧真的画出来再收遮罩，否则会出现「遮罩没了但页面还是白的」
    // 直接收（内部用 setTimeout 排程，天然在绘制之后）。
    // 别放 rAF：遮罩是不透明的静态层，没有重绘需求时 rAF 会被饿死，遮罩就一直挂着。
    this.veilHide();
  },

  // 底栏挂在 #app 外面，切页时不跟着重建 —— 重建会让整块玻璃层重新栅格化，
  // 用户看到的就是「点导航时闪一下、顿一下」。这里第一次写进去，之后只同步 active。
  syncBottomNav(active, show) {
    const el = document.getElementById('bottomNav');
    if (!el) return;
    if (!el.dataset.mounted) {
      // bottomNav() 返回的是整块 <nav>…</nav>，这里只取里面的格子，避免 nav 套 nav
      const tmp = document.createElement('div');
      tmp.innerHTML = this.bottomNav(active);
      const inner = tmp.querySelector('.bottom-nav');
      el.innerHTML = inner ? inner.innerHTML : tmp.innerHTML;
      el.dataset.mounted = '1';
      el.hidden = !show;
      return;
    }
    el.hidden = !show;
    el.querySelectorAll('.bn-item').forEach((a) => {
      const key = (a.getAttribute('href') || '').replace(/^#\//, '');
      const on = !!active && key === active;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  },

  bottomNav(active) {
    // 用矢量图标代替原来的 ☾☂✉❖ 文本符号
    const icons = {
      menu: '<path d="M4 5.2h5.2v13.6H4z"/><path d="M9.2 5.2h4.4v13.6H9.2z"/><path d="M15.4 6.6l3.9 1-3 12.2-3.9-1z"/>',
      main: '<path d="M12 7.2C10.4 5.9 8.4 5.2 5.8 5.2H3.5v13.6h2.3c2.6 0 4.6.7 6.2 2 1.6-1.3 3.6-2 6.2-2h2.3V5.2h-2.3c-2.6 0-4.6.7-6.2 2z"/><path d="M12 7.2v13.6"/>',
      personal: '<path d="M3.5 6.4h17v11.2h-17z"/><path d="M3.8 6.9l8.2 5.8 8.2-5.8"/>',
      boardIcon: '<path d="M3.5 6.4h17v11.2h-17z"/><path d="M3.8 6.9l8.2 5.8 8.2-5.8"/>',
      settings: '<path d="M12 3.4l8.4 4.7-8.4 4.7-8.4-4.7z"/><path d="M3.6 12.6l8.4 4.7 8.4-4.7"/><path d="M3.6 16.8l8.4 4.7 8.4-4.7"/>',
      /* 下面三枚是为底部导航的新规划准备的（图标先备好，换导航时就只改一行）。
         全部只用 path，和上面几枚写法一致 —— 这样自动继承现有图标的描边样式。
         注：personal 那枚本身就是信封，做「留言」比做「个人」更贴，所以留言复用它。 */
      profile: '<path d="M12 4.6a3.7 3.7 0 1 1 0 7.4 3.7 3.7 0 0 1 0-7.4z"/><path d="M4.9 20.4c0-3.7 3.2-5.8 7.1-5.8s7.1 2.1 7.1 5.8"/>',
      board: '<path d="M4.3 5.6h15.4v10.7h-9.6L5 19.5v-3.2H4.3z"/><path d="M8.2 9.5h7.6M8.2 12.4h4.6"/>',
      games: '<path d="M7.4 4.2h9.2a3.2 3.2 0 0 1 3.2 3.2v9.2a3.2 3.2 0 0 1-3.2 3.2H7.4a3.2 3.2 0 0 1-3.2-3.2V7.4a3.2 3.2 0 0 1 3.2-3.2z"/><path d="M9.2 8.4a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z"/><path d="M14.8 8.4a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z"/><path d="M9.2 13.1a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z"/><path d="M14.8 13.1a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z"/>',
      links: '<path d="M10.2 13.8a3.4 3.4 0 0 1 0-4.8l2-2a3.4 3.4 0 0 1 4.8 4.8l-1 1"/><path d="M13.8 10.2a3.4 3.4 0 0 1 0 4.8l-2 2a3.4 3.4 0 0 1-4.8-4.8l1-1"/>',
    };
    const item = (key, txt) => `
      <a class="bn-item ${active === key ? 'active' : ''}" href="#/${key}"${active === key ? ' aria-current="page"' : ''}>
        <span class="bn-ico"><svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg></span>
        <span class="bn-txt">${txt}</span>
      </a>`;
    return `
    <nav class="bottom-nav">
      ${item('menu', '书架')}
      ${item('board', '留言')}
      ${item('games', '游戏')}
      ${item('profile', '我的')}
      ${item('links', '友链')}
    </nav>`;
  },

  /* ---------- 通用片段 ---------- */
  /* 「更新时间 · 字数 · 留言数」这一行：列表页不放（2026-11-20 起挪到正文末尾） */
  cardMeta(it) {
    const day = String(it.updated_at || it.created_at || '').slice(0, 10);
    const chars = Number(it.chars) || 0;
    const bits = [];
    if (day) bits.push(day + ' 更新');
    if (chars > 0) bits.push('约 ' + chars.toLocaleString('en-US') + ' 字');
    const n = Number(it.comment_count) || 0;
    bits.push(n + ' 条留言');
    return bits.join(' · ');
  },

  avatarHtml(user, size = 38) {
    const cls = `avatar size-${size}`;
    // 有人把头像删了、或者 /api/avatar/<id> 404 时，img 自己移除，露出下面的首字母
    if (user && user.avatar) {
      const initial = esc((user.username || '?').charAt(0));
      return `<span class="${cls} avatar-initial">${initial}`
        + `<img src="${esc(user.avatar)}" alt="" width="38" height="38" loading="lazy" decoding="async" onerror="this.remove()"></span>`;
    }
    const initial = user ? (user.username || '?').charAt(0) : '?';
    return `<div class="${cls} avatar-initial">${esc(initial)}</div>`;
  },

  topbar() {
    const u = this.state.user;
    return `
    <header class="topbar">
      <a class="brand" href="#/menu">
        <span class="brand-mark" role="img" aria-label="白日梦咖啡馆"></span>
        <span class="brand-name">白日梦咖啡馆</span>
      </a>
      <div class="topbar-right">
        ${u ? `
          <button class="topbar-item topbar-music" id="musicBtn" type="button" aria-label="柒乃的八音盒" aria-expanded="false" title="柒乃的八音盒">
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false"><path d="M10 18.3a2.6 2.6 0 1 1-1.5-2.4V6.9l8.3-1.7v3l-6.3 1.3v8.8z" fill="currentColor"/></svg>
            <span class="mb-eq" aria-hidden="true"><i></i><i></i><i></i></span>
          </button>
          ${u.role === 'admin' ? `<a class="topbar-item" href="#/admin/articles">管理</a>` : ''}
          <a href="#/profile" class="topbar-avatar" title="${esc(u.username)}">${this.avatarHtml(u, 38)}</a>
        ` : `<button class="topbar-item topbar-music" id="musicBtn" type="button" aria-label="柒乃的八音盒" aria-expanded="false" title="柒乃的八音盒">
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false"><path d="M10 18.3a2.6 2.6 0 1 1-1.5-2.4V6.9l8.3-1.7v3l-6.3 1.3v8.8z" fill="currentColor"/></svg>
            <span class="mb-eq" aria-hidden="true"><i></i><i></i><i></i></span>
          </button>
          <a class="btn btn-small btn-ghost" href="#/login">登录</a>`}
      </div>
    </header>`;
  },

  /* ---------- 页签数据的预取 ----------
     问题：四个页签都是"点了才开始联网"，第一次点要等 1~2 秒（留言页最多，
     因为它除了 /api/board 还要取几篇 article）。做法：首页画完之后趁浏览器
     空闲，先把这几个只读接口悄悄取回来。

     关键设计：预取的数据【取用即消耗】——
     第一次渲染用它（省一次往返 ✓），之后任何重新渲染（比如发完留言 this.route()）
     都会重新联网 ✓ 所以不会出现"发完留言还看到旧列表"这种事，也不需要写失效逻辑。 */
  prefetchTabs() {
    if (this._prefetched) return;
    this._prefetched = true;
    const run = () => {
      const urls = ['/api/board', '/api/links', '/api/games/scores?game=memory', '/api/games/scores?game=number'];
      urls.forEach((u) => {
        // 单条失败不影响别的；这里是"顺手预热"，出错就当没做过
        // 存 promise 而不是结果：请求还在飞的时候点进页面，也能复用同一趟请求，不会发两遍
        this._pre = this._pre || {};
        this._pre[u] = { at: Date.now(), p: API.get(u) };
        this._pre[u].p.catch(() => { if (this._pre) delete this._pre[u]; });
      });
    };
    // 浏览器不支持 requestIdleCallback 时退化成延迟执行（预览的测试沙箱也没有它）
    const ric = (typeof window !== 'undefined' && window.requestIdleCallback)
      ? window.requestIdleCallback
      : (fn) => setTimeout(fn, 900);
    ric(run, { timeout: 2500 });
  },

  // 有预热就先用（并消耗掉），没有就正常请求
  /* 取数据：预取优先 → 25 秒短时缓存 → 都没有才联网。
     为什么要缓存：来回切页签每次都会重新联网，一次要一秒多（店长反馈的卡顿）。
     为什么只缓存游戏榜与「我的」：留言板写入最频繁，缓存它会出现"刚贴的便签看不到"，
     所以留言板那条路径不缓存（下面白名单里没有它）。
     游戏榜在"玩完一局 / 管理员清榜"时会 clearCache() 立刻作废，不会出现分数对不上。 */
  getCached(url) {
    this._pre = this._pre || {};
    const box = this._pre[url];
    if (box && Date.now() - box.at < 120000) {
      return box.p ? box.p : Promise.resolve(box.data);
    }
    const canCache = String(url).indexOf('/api/games/scores') === 0;
    const hit = canCache && this._cache && this._cache[url];
    if (hit && Date.now() - hit.at < 25000) return Promise.resolve(hit.data);

    const commit = (d, prevRaw) => {
      this.diskSet(url, d);
      this._pre[url] = { at: Date.now(), data: d };
      if (canCache) { this._cache = this._cache || {}; this._cache[url] = { at: Date.now(), data: d }; }
      // 只有内容真的变了才重画，否则来回切页会不停刷新（频闪）
      if (prevRaw !== undefined && JSON.stringify(d) === prevRaw) return d;
      this.afterApiRefresh(url);
      return d;
    };

    // 本地还留着上次的：先把旧数据交给页面（点导航立刻有画面），同时后台换新
    const disk = this.diskGet(url);
    if (disk) {
      const prevRaw = JSON.stringify(disk);
      const p = API.get(url).then((d) => commit(d, prevRaw)).catch(() => disk);
      this._pre[url] = { at: Date.now(), p };
      p.catch(() => {});
      return Promise.resolve(disk);
    }
    return API.get(url).then((d) => commit(d));
  },

  /* 接口数据的本地缓存：和书架目录一个思路 —— 先拿上次的顶上，后台再换新。
     目的是「点导航立刻有画面」，而不是等 /api/board 那 0.9~1.2 秒。 */
  diskKey(url) { return 'daydream-api:' + url; },
  diskGet(url) {
    try {
      const b = JSON.parse(localStorage.getItem(this.diskKey(url)) || 'null');
      if (!b || !b.data) return null;
      if (Date.now() - (b.at || 0) > 86400000) return null;   // 超过一天的不要，免得看到上古内容
      return b.data;
    } catch (e) { return null; }
  },
  diskSet(url, data) {
    try { localStorage.setItem(this.diskKey(url), JSON.stringify({ at: Date.now(), data })); } catch (e) {}
  },
  clearApiCache(url) {
    try { localStorage.removeItem(this.diskKey(url)); } catch (e) {}
    if (this._pre) delete this._pre[url];
    if (this._cache) delete this._cache[url];
  },
  // 正文单独一套缓存：命中最先出画面、后台不自动重画（免得读到一半被刷新），
  // 管理员改完文章时会清掉对应 id 的缓存。
  articleKey(id) { return 'daydream-article:' + id; },
  articlePeek(id) {
    try {
      const b = JSON.parse(localStorage.getItem(this.articleKey(id)) || 'null');
      if (!b || !b.data) return null;
      if (Date.now() - (b.at || 0) > 2592000000) return null;   // 30 天
      return b.data;
    } catch (e) { return null; }
  },
  articlePut(id, data) {
    try { localStorage.setItem(this.articleKey(id), JSON.stringify({ at: Date.now(), data })); } catch (e) {}
  },
  clearArticleCache(id) {
    try { localStorage.removeItem(this.articleKey(id)); } catch (e) {}
    if (this._art) delete this._art[id];
  },
  // 正文读取：内存 → 磁盘 → 网络；网络拿到后落盘
  async articleGet(id) {
    this._art = this._art || {};
    const key = String(id);
    if (this._art[key]) return this._art[key];
    const hit = this.articlePeek(key);
    if (hit) { this._art[key] = hit; return hit; }
    const data = await API.get('/api/article/' + key);
    if (data) { this._art[key] = data; this.articlePut(key, data); }
    return data;
  },
  // 预热：悬停/触摸到任何 #/read/<id> 链接时先把正文拉下来（在飞时复用同一个请求）
  prefetchArticle(id) {
    const key = String(id);
    this._art = this._art || {};
    if (this._art[key] || this.articlePeek(key)) return;
    if (this._prefArt && this._prefArt[key]) return;
    this._prefArt = this._prefArt || {};
    this._prefArt[key] = true;
    API.get('/api/article/' + key)
      .then((d) => { if (d) { this._art[key] = d; this.articlePut(key, d); } })
      .catch(() => {})
      .then(() => { if (this._prefArt) delete this._prefArt[key]; });
  },
  // 悬停/触摸到任何指向正文的链接时提前把正文拉下来（章节行、下一篇卡片、正文里的互链都算）
  bindArticlePrefetch() {
    if (this._prefBound) return;
    this._prefBound = true;
    const pick = (ev) => {
      const t = ev.target;
      if (!t || !t.closest) return;
      const a = t.closest('a[href^="#/read/"]');
      if (a) {
        const id = (a.getAttribute('href') || '').replace(/^#\/read\//, '').split(/[?&#]/)[0];
        if (id) this.prefetchArticle(id);
        return;
      }
      // 互链：[[词条]] 会先跳到 #/wiki/<词>，再按目录找到对应正文。
      // 悬停时就把词条翻成 id 预取，点下去同样是秒开。
      const w = t.closest('a.wiki[href^="#/wiki/"]');
      if (!w || !this.state.menu) return;
      let term = '';
      try { term = decodeURIComponent((w.getAttribute('href') || '').replace(/^#\/wiki\//, '')); } catch (e) { return; }
      const hit = settingNameIndex(this.state.menu.settings).get(term.trim());
      if (hit && hit.id) this.prefetchArticle(hit.id);
    };
    document.addEventListener('pointerover', pick, { passive: true });
    document.addEventListener('touchstart', pick, { passive: true });
    document.addEventListener('focusin', pick);
  },
  // 后台换到新数据后：只在还停在这个页面、没往下滚、没遮罩时静默重画一次
  afterApiRefresh(url) {
    const map = {
      '/api/board': '#/board', '/api/links': '#/links',
      '/api/games/scores?game=memory': '#/games', '/api/games/scores?game=number': '#/games',
    };
    const want = map[url];
    if (!want) return;
    if ((location.hash || '#/menu') !== want) return;
    if ((window.scrollY || 0) > 160) return;
    if (document.querySelector('#pageVeil.on')) return;
    this._refreshAt = this._refreshAt || {};
    if (Date.now() - (this._refreshAt[want] || 0) < 1500) return;
    this._refreshAt[want] = Date.now();
    this.route();
  },

  // 数据变了（玩完一局、清榜）就把短时缓存整锅倒掉
  clearCache() {
    this._cache = {};
    // 游戏相关的内存/磁盘缓存一起清（打完一局、清榜之后要立刻看到新分数）
    try {
      this.clearApiCache('/api/games/rank');
      this.clearApiCache('/api/games/rank/tops');
      Object.keys(localStorage)
        .filter((k) => k.indexOf('daydream-api:/api/games/scores') === 0)
        .forEach((k) => localStorage.removeItem(k));
    } catch (e) {}
  },
  async ensureMenu(force) {
    // 没有内存里的目录时，先用上次存本地的（冷启动能立刻出书架），再后台换新
    if (!force && !this.state.menu) {
      const cachedMenu = this.menuCached();
      if (cachedMenu) { this.state.menu = cachedMenu; this._menuStale = true; }
    }
    if (force || !this.state.menu) {
      const m = await API.get('/api/menu');
      // 落一份目录到本地，下次冷启动先用它画书架
      this.saveMenu({ main: m.main || [], personal: m.personal || [], settings: m.settings || [], latest: m.latest || null });
      this.state.menu = {
        main: m.main || [], personal: m.personal || [], settings: m.settings || [],
        latest: m.latest || null,   // 各分类最新一篇的时间，书架上的 New! 靠它判断
      };
      this._menuStale = false;
      this.saveMenu(this.state.menu);
      this._menuFp = this.menuFp(this.state.menu);
    } else if (this._menuStale) {
      this._menuStale = false;
      setTimeout(() => this.refreshMenuSoon(), 0);
    }
    if (!this._menuFp && this.state.menu) this._menuFp = this.menuFp(this.state.menu);
    return this.state.menu;
  },

  /* 目录内容的指纹：只是用来判断「要不要为了一次后台刷新把整页重建一遍」。
     目录没变还重建，用户看到的就是切页时闪一下。 */
  menuFp(m) {
    if (!m) return '';
    const pick = (list) => (list || []).map((x) => [
      x.chapter_no, x.chapter_title, x.section_no, x.section_title,
      x.id, x.title, x.locked, x.tags, x.updated_at,
      (x.sections || []).map((y) => [y.section_no, y.section_title, y.id, y.locked, y.updated_at]),
    ]);
    return JSON.stringify([pick(m.main), pick(m.personal), pick(m.settings), m.latest || null]);
  },

  /* 书架目录的本地缓存：先画上次的目录，再静默换新。
     为什么：冷启动 /api/menu 要 600ms 左右，这段时间书架是空的、只有遮罩。 */
  MENU_KEY: 'daydream-menu-v1',
  saveMenu(m) {
    try { localStorage.setItem(this.MENU_KEY, JSON.stringify({ at: Date.now(), data: m })); } catch (e) {}
  },
  menuCached() {
    try {
      const box = JSON.parse(localStorage.getItem(this.MENU_KEY) || 'null');
      if (!box || !box.data || !Array.isArray(box.data.main)) return null;
      return box.data;
    } catch (e) { return null; }
  },
  // 缓存先上屏后，后台换新；只在还停在书架、且没往下滚时重画，避免打断
  refreshMenuSoon() {
    // 刚从封面进来的那一秒里不要重画：入场动画正在跑，
    // 这时候整页重建会让人看到"浮起来之后又闪了一下"。
    const appEl = document.getElementById('app');
    if (appEl && appEl.classList.contains('app-enter')) {
      clearTimeout(this._menuSoonT);
      this._menuSoonT = setTimeout(() => this.refreshMenuSoon(), 600);
      return;
    }
    const fpBefore = this._menuFp || '';
    this.ensureMenu(true).then(() => {
      // 目录没变就别重建整页 —— 那一下重建正是「已经进了书架、又闪一下」的来源
      if (fpBefore && this._menuFp === fpBefore) return;
      const h = location.hash || '';
      if ((h === '' || h === '#/' || h === '#/menu') && (window.scrollY || 0) < 160) this.route();
    }).catch(() => {});
  },

  // 摘要由后端生成（目录接口不再返回全文）
  excerpt(a) {
    return (a && a.excerpt) || '';
  },

  /* ---------- 1. 书封面 ---------- */
  renderLanding() {
    return `
    <div class="landing">
      <!-- 动态壁纸：海报打底（首屏秒出），视频由 JS 视情况加载，蒙版保证文字可读 -->
      <div class="wp-shot" aria-hidden="true"></div>
      <video class="wp-video" id="wpVideo" muted loop playsinline preload="none"
             poster="/media/wallpaper-poster.webp" data-src="/media/wallpaper.mp4" aria-hidden="true"></video>
      <div class="wp-veil" aria-hidden="true"></div>
      <div class="cover-scene">
        <!-- 封面下面的一叠纸。放在封面之前，靠 DOM 顺序压在下面（不用负 z-index，
             也不依赖浏览器对封面背景的 3D 层排序 —— 那样有可能把纸画到封面正面上）。
             整本书翻开时它们依次翻过去，否则只有封面单独转走，看着像一张纸。 -->
        <div class="book-stack" id="bookStack" aria-hidden="true">
            <span class="bp"></span>
            <span class="bp"></span>
            <span class="bp"></span>
            <span class="bp"></span>
            <span class="bp"></span>
            <span class="bp"></span>
            <span class="bp"></span>
        </div>
        <div class="book-cover" id="bookCover" role="button" tabindex="0" aria-label="翻开这本书">
          <div class="cover-inner">
            <div class="cover-top">汐凪島 · 绘空事</div>
            <div class="cover-logo" role="img" aria-label="Daydream Café：咖啡杯里打盹的猫"></div>
            <h1 class="cover-title">绘空事</h1>
            <div class="cover-line"></div>
            <div class="cover-bottom">梦从此刻开始</div>
          </div>
        </div>
      </div>
    </div>`;
  },

  /* ---------- 2. 登录 / 注册 ---------- */
  renderLogin() {

    if (this.state.user) { location.hash = '#/menu'; return ''; }
    const siteKey = (this.state.config && this.state.config.turnstile_site_key) || '';
    return `
    <div class="page login-page">
      ${this.topbar()}
      <div class="login-wrap">
        <div class="login-card">
          <div class="login-head">
            <div class="login-cat"><img class="login-logo" src="/media/logo-mark.png" alt="" aria-hidden="true"></div>
            <h2>白日梦咖啡馆</h2>
            <p class="login-sub">欢迎回来 · 请选择你的座位</p>
          </div>
          <div class="login-tabs">
            <button class="tab active" data-tab="login">登 录</button>
            <button class="tab" data-tab="register">注 册</button>
          </div>
          <form id="loginForm">
            <label>用户名</label>
            <input name="username" type="text" placeholder="2-20位用户名" autocomplete="username" required>
            <label>密码</label>
            <input name="password" type="password" placeholder="至少8位" autocomplete="current-password" required>
            <div id="confirmRow">
              <label>确认密码</label>
              <input name="confirmPassword" type="password" placeholder="再次输入密码">
            </div>
            ${siteKey ? `<div class="turnstile-box" id="turnstileBox" data-sitekey="${esc(siteKey)}"></div>` : ''}
            <div class="login-error" id="loginError"></div>
            <button class="btn btn-primary btn-block" type="submit">进入咖啡馆</button>
          </form>
          <div class="login-guest">
            <a href="#/menu">只想看看书？以访客身份进入 →</a>
          </div>
        </div>
      </div>
    </div>`;
  },

  /* ---------- 3. 书架（三大入口 + 与柒乃聊聊） ---------- */
  async renderMenu() {
    try { sessionStorage.removeItem('daydream-wiki-back'); } catch (e) {}   // 回到书架时清掉互链出处
    if (!this.state.menu) {
      // 冷启动：先用上次缓存的目录把书架画出来，不等 600ms 的 /api/menu
      const cachedMenu = this.menuCached();
      if (cachedMenu) { this.state.menu = cachedMenu; this._menuStale = true; }
    }
    const m = await this.ensureMenu();
    if (this._menuStale) { this._menuStale = false; setTimeout(() => this.refreshMenuSoon(), 0); }
    const u = this.state.user;
    // 第一次来先静默记下当前进度（不弹 New!），之后靠时间戳比较决定要不要提示
    if (!this.mainSeenTs()) this.markMainSeen();
    const showNew = this.hasNewMain();
    const cc = m.main.length;
    const sc = m.main.reduce((s, c) => s + (c.sections || []).length, 0);
    return `
    <div class="page">
      ${this.topbar()}
      <div class="menu-hero">
        <p class="menu-greet"><span class="greet-logo" role="img" aria-label="白日梦咖啡馆"></span>${this.greet(u)}</p>
        <p class="menu-quote" id="menuQuote">“今日海风正好，书已为你翻开。”<span class="quote-author">—— 白日梦咖啡馆</span></p>
      </div>
      ${this.resumeBar()}
      <div class="menu-cards">
        <a class="menu-card menu-main" href="#/main">
          <div class="menu-card-badge">主 线</div>
          <span class="menu-main-mark" aria-hidden="true"></span>
          ${showNew ? '<span class="menu-new">NEW</span>' : ''}
          <div class="menu-card-icon">☂</div>
          <div class="menu-card-content">
            <h3>主线故事</h3>
            <p>梦从此刻开始</p>
            <span class="menu-card-meta">${cc} 章 · ${sc} 节</span>
          </div>
          <div class="menu-card-arrow">→</div>
        </a>
        <a class="menu-card menu-personal" href="#/personal">
          <div class="menu-card-icon">✉</div>
          <div class="menu-card-content">
            <h3>个人章</h3>
            <p>各自安放的心事</p>
            <span class="menu-card-meta">${m.personal.length} 篇</span>
          </div>
          <div class="menu-card-arrow">→</div>
        </a>
        <a class="menu-card menu-settings" href="#/settings">
          <div class="menu-card-icon">❖</div>
          <div class="menu-card-content">
            <h3>设定</h3>
            <p>索格诺的现世</p>
            <span class="menu-card-meta">${m.settings.length} 篇</span>
          </div>
          <div class="menu-card-arrow">→</div>
        </a>
      </div>
    </div>`;
  },

  /* ---------- 4. 主线：章列表 ---------- */
  async renderMainList() {
    const m = await this.ensureMenu();
    this.markMainSeen();   // 进了这个模块就算看过，New! 消失
    this.pageTitle = '主线故事 · 白日梦咖啡馆';
    return `
    <div class="page">
      ${this.topbar()}
      <div class="breadcrumb"><a href="#/menu">书架</a> / 主线故事</div>
      <div class="page-head">
        <span class="eyebrow">メインストーリー</span>
        <h1>主线故事</h1>
        <p>梦从此刻开始</p>
      </div>
      <div class="chapter-list">
        ${m.main.length ? m.main.map(c => `
          <a class="chapter-card${this.isChapterRead(c) ? ' is-read' : ''}${(Number(c.chapter_no) <= 0 || this.isPrologueTitle(c.chapter_title)) ? ' is-prologue' : ''}" href="#/main/${c.chapter_no}"><span class="read-tag" aria-label="已读">已读</span>${(Number(c.chapter_no) <= 0 || this.isPrologueTitle(c.chapter_title)) ? '<span class="chapter-bg" aria-hidden="true"></span>' : ''}
            <div class="chapter-num">${this.chapterLabel(c.chapter_no, c.chapter_title)}</div>
            <div class="chapter-body">
              <h3>${esc(c.chapter_title)}</h3>
              <p>共 ${(c.sections || []).length} 节</p>
            </div>
            <div class="chapter-arrow">→</div>
          </a>`).join('') : '<p class="empty-hint">主线还没有内容，等管理员更新吧。</p>'}
      </div>
    </div>`;
  },

  /* ---------- 5. 主线：某章的节列表 ---------- */
  async renderChapter(chapterNo) {
    const m = await this.ensureMenu();
    this.markMainSeen();   // 进了主线模块里的任一章节，同样算看过
    const c = m.main.find(x => String(x.chapter_no) === String(chapterNo));
    if (!c) return `<div class="page">${this.topbar()}<div class="notfound">这一章还不存在。</div></div>`;
    this.pageTitle = c.chapter_title + ' · 白日梦咖啡馆';
    const secs = c.sections || [];
    return `
    <div class="page">
      ${this.topbar()}
      <div class="breadcrumb"><a href="#/main">主线故事</a> / ${esc(c.chapter_title)}</div>
      <div class="page-head">
        <span class="eyebrow">${this.chapterLabel(c.chapter_no, c.chapter_title)}</span>
        <h1>${esc(c.chapter_title)}</h1>
      </div>
      <div class="section-list">
        ${secs.length ? secs.map(s => `
          <a class="section-card${this.isRead(s.id) ? ' is-read' : ''}" href="#/read/${s.id}"><span class="read-tag" aria-label="已读">已读</span>
            <span class="section-index">${String(s.section_no).padStart(2, '0')}</span>
            <div class="section-body">
              <h3>第 ${s.section_no} 节 · ${esc(s.section_title)}</h3>
            </div>
            <span class="section-arrow">→</span>
          </a>`).join('') : '<p class="empty-hint">这一章还没有小节。</p>'}
      </div>
    </div>`;
  },

  /* ---------- 6. 个人章 ---------- */
  /* ---------- 留言板 ----------
     顶部那块黑板只有管理员能改（内容存在 settings 表的 board_note，见后端 PUT /api/admin/board）；
     下面的便签就是 comments 表里 article_id = 0 的那些。
     游客能看不能写：can_post 由后端根据当前登录状态给出，前端据此显示「登录后可以留言」。
     取不到数据时显示一块空板，不让整页崩掉。 */
  /* ---------- 游戏页 ----------
     游客不能玩：一进来就跳登录（和 renderProfile 一样的处理）。
     游戏页对每款游戏给一个排行榜，只显示前五名，分数取每个用户的最高分。
     记忆翻牌的状态放在 this.game 里；翻牌只重画棋盘那一小块，
     整页不重渲染 —— 否则计时器会被打断、动画也会重来。 */
  /* ---------- 游戏主页 ----------
     底部导航点「游戏」进的是这一页（选择页），每款游戏有自己的路由：
     记忆翻牌是 #/games/memory。这里是游客也进不来的地方，
     所以一上来就跳登录（和 renderProfile / renderMemory 同一套做法）。 */
  /* ---------- 猜数字 ----------
     规则：连出三个 1~100 的数，猜中一个再猜下一个，三个都猜中才算完。
     这样设计是为了压掉运气 —— 单个数字可能一次蒙中，
     但连着三个都靠蒙几乎不可能，所以分数能反映真实水平。
     计分与记忆翻牌同一套：1000 − 次数×20 − 秒数×3，下限 100。 */
  async renderNumber() {
    const u = this.state.user;
    if (!u) { location.hash = '#/login'; setTimeout(() => this.route(), 0); return ''; }
    this.pageTitle = '猜数字 · 白日梦咖啡馆';
    if (this.num && this.num.timer) { clearInterval(this.num.timer); }
    this.num = null;
    try {
      const r = await this.getCached('/api/games/scores?game=number');
      this.numTops = (r && r.tops) || [];
    } catch (e) { this.numTops = []; }
    return `
    <div class="page game-page">
      ${this.topbar()}
      <div class="page-head">
        <h1>猜数字</h1>
        <p>连猜三个，别指望运气。</p>
      </div>

      <section class="game-card">
        <div class="game-head">
          <h2>猜数字</h2>
          <span class="game-stat">第 <b id="numRound">1</b>/3 个 · 共猜 <b id="numGuesses">0</b> 次 · <b id="numTime">0:00</b></span>
        </div>
        <p class="game-desc">我会连着出三个 1~100 的数。猜中一个，接着猜下一个；三个都猜中才算完。<b>分数看总次数和总时间</b>，所以蒙中一个没用。</p>

        <div class="num-pips" id="numPips" aria-label="三次进度">
          <span class="pip is-now"></span><span class="pip"></span><span class="pip"></span>
        </div>

        <div class="num-board">
          <div class="num-range-row">
            <span class="num-range-label">答案就在</span>
            <span class="num-range" id="numRange">1 ~ 100</span>
            <span class="num-range-label">之间</span>
          </div>
          <div class="num-track"><span class="num-fill" id="numFill"></span></div>
          <div class="num-readout" id="numReadout">—</div>
          <div class="num-hint" id="numHint"></div>
        </div>

        <div class="num-panel">
          <input type="number" id="numInput" min="1" max="100" inputmode="numeric" placeholder="1 ~ 100" aria-label="猜一个 1 到 100 的数">
          <button type="button" class="btn btn-primary num-go" id="numGuess">猜</button>
        </div>
        <div class="num-restart-row">
          <button type="button" class="num-restart" id="numRestart">重新开始</button>
        </div>
        <div class="num-history" id="numHistory"></div>
        <p class="num-log" id="numLog"></p>
        <p class="game-result" id="numResult">　</p>
      </section>

      <section class="game-rank">
        <div class="rank-head">
          <h3>排行榜 · 前五名</h3>
          ${this.state.user && this.state.user.role === 'admin' ? `<button type="button" class="rank-clear" data-game="number">清空本榜</button>` : ''}
        </div>
        <ol class="rank-list" id="numRanks">${this.numRankItems()}</ol>
        <p class="game-more"><a href="#/games">← 回到游戏主页</a></p>
      </section>
    </div>`;
  },

  numRankItems() {
    const tops = this.numTops || [];
    if (!tops.length) return '<li class="rank-empty">还没有人上榜，第一个就是你。</li>';
    const medal = ['👑', '②', '③', '④', '⑤'];
    const admin = !!(this.state.user && this.state.user.role === 'admin');
    return tops.map((x, i) =>
      `<li><span class="rank-no">${medal[i]}</span><span class="rank-name">${esc(x.username)}</span><span class="rank-score">${Number(x.score) || 0}</span>` +
      (admin ? `<button type="button" class="rank-del" data-game="number" data-name="${esc(x.username)}" title="删掉这条成绩">✕</button>` : '') +
      '</li>'
    ).join('');
  },

  startNumber() {
    if (this.num && this.num.timer) clearInterval(this.num.timer);
    SECRET.num = [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 100));   // 答案只留在这里
    const g = { round: 0, guesses: 0, over: false, startAt: Date.now(), timer: null, token: null,
                lo: 1, hi: 100, history: [], lastHint: '' };
    this.num = g;
    this.gameToken('number', g);   // 领这一局的凭证
    g.timer = setInterval(() => {
      const el = document.getElementById('numTime');
      if (el && this.num === g && !g.over) el.textContent = this.mmss(Date.now() - g.startAt);
    }, 1000);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('numRound', '1');
    set('numGuesses', '0');
    set('numTime', '0:00');
    set('numResult', '　');
    const log = document.getElementById('numLog');
    if (log) log.innerHTML = '开始吧 —— 第一个数已经想好了。';
    this.paintNumber();
    const box = document.getElementById('numInput');
    if (box) { box.value = ''; box.focus(); }
  },

  guessNumber() {
    const g = this.num;
    if (!g || g.over) return;
    const box = document.getElementById('numInput');
    const log = document.getElementById('numLog');
    const v = Math.floor(Number(box && box.value));
    if (!Number.isFinite(v) || v < 1 || v > 100) {
      if (log) log.innerHTML = '<span class="num-warn">要猜 1 到 100 之间的整数。</span>';
      return;
    }
    g.guesses++;
    const secret = SECRET.num[g.round];
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('numGuesses', String(g.guesses));
    let line = '';
    if (v === secret) {
      line = '第 ' + (g.round + 1) + ' 个：<b>' + v + '</b> —— 猜中了！';
      g.lastHint = 'hit';
      g.round++;
      g.lo = 1; g.hi = 100;                                  // 下一个数重新开一局范围
      if (g.round >= 3) {
        if (log) log.innerHTML = line + ' 三个全中。';
        this.paintNumber(v);
        this.finishNumber();
        return;
      }
      line += ' 接着猜第 ' + (g.round + 1) + ' 个。';
    } else if (v < secret) {
      line = '第 ' + (g.round + 1) + ' 个：' + v + ' —— 小了';
      g.lo = Math.max(g.lo, v + 1);
      g.lastHint = 'low';
    } else {
      line = '第 ' + (g.round + 1) + ' 个：' + v + ' —— 大了';
      g.hi = Math.min(g.hi, v - 1);
      g.lastHint = 'high';
    }
    g.history.push({ v: v, hint: v === secret ? 'hit' : (v < secret ? 'low' : 'high') });
    if (g.history.length > 8) g.history.shift();
    if (log) log.innerHTML = line;
    set('numRound', String(Math.min(g.round + 1, 3)));
    this.paintNumber(v);
    if (box) { box.value = ''; box.focus(); }
  },

  /* 猜数字的界面刷新集中在这里：范围条、进度点、大数字、提示、历史小签。
     逻辑与视觉分开，改样式时不用碰判断。 */
  paintNumber(lastGuess) {
    // 查表而不是拼字符串：检查器会把 'is-' 这种碎片当成一个类名
    const CHIP_CLASS = { low: 'is-low', high: 'is-high', hit: 'is-hit' };
    const g = this.num;
    if (!g) return;
    const el = (id) => document.getElementById(id);
    const range = el('numRange');
    if (range) range.textContent = g.lo + ' ~ ' + g.hi;
    const fill = el('numFill');
    if (fill) {
      const lo = Math.max(1, g.lo), hi = Math.min(100, g.hi);
      const pct = Math.max(2, Math.round(((hi - lo + 1) / 100) * 100));
      fill.style.width = pct + '%';
      fill.classList.toggle('is-tight', pct <= 12);
    }
    const read = el('numReadout');
    if (read) read.textContent = (lastGuess === undefined || lastGuess === null) ? '—' : String(lastGuess);
    const hint = el('numHint');
    if (hint) {
      const map = { low: '小了 ↑', high: '大了 ↓', hit: '猜中了 ✓' };
      hint.textContent = map[g.lastHint] || '';
      hint.className = 'num-hint' + (g.lastHint ? ' is-' + g.lastHint : '');
    }
    const pips = el('numPips');
    if (pips) {
      const kids = pips.querySelectorAll('.pip');
      kids.forEach((p, i) => {
        p.className = 'pip' + (i < g.round ? ' is-done' : (i === g.round ? ' is-now' : ''));
      });
    }
    const his = el('numHistory');
    if (his) {
      his.innerHTML = g.history.map(x =>
        `<span class="num-chip ${CHIP_CLASS[x.hint] || ''}">${x.v}</span>`).join('');
    }
  },

  /* 开一局先去服务端领一枚凭证（交卷时校验用）。
     异步发出去，不 await —— 玩家点「开始」不该等网络。
     万一系列丢包，交卷前还会再补领一次（见 finishMemory / finishNumber）。 */
  async gameToken(game, holder) {
    try {
      const r = await API.post('/api/games/start', { game: game });
      const tk = (r && r.token) || null;
      if (tk && holder) holder.token = tk;
      return tk;
    } catch (e) { return null; }
  },

  // 管理员删掉某个人的成绩（只删这一款游戏，别人的不动）
  async removeScore(game, name) {
    this.clearCache();   // 分数变了，短时缓存立刻作废
    try {
      const r = await API.del('/api/admin/games/scores?game=' + encodeURIComponent(game) + '&name=' + encodeURIComponent(name));
      const gone = (r && r.removed) || 0;
      if (!gone) toast('没找到这条成绩，可能已经刷新过了');
      else toast('删掉了 ' + gone + ' 条成绩');
      const t = await API.get('/api/games/scores?game=' + encodeURIComponent(game));
      const tops = (t && t.tops) || [];
      if (game === 'number') {
        this.numTops = tops;
        const b = document.getElementById('numRanks');
        if (b) b.innerHTML = this.numRankItems();
      } else {
        this.gameTops = tops;
        const b2 = document.getElementById('gameRanks');
        if (b2) b2.innerHTML = this.rankItems();
      }
    } catch (e) {
      toast('删除失败：' + (e && e.message ? e.message : '稍后再试'));
    }
  },

  // 管理员清榜：清完把当前页的榜也刷成空的
  async clearRank(game) {
    this.clearCache();   // 分数变了，短时缓存立刻作废
    try {
      const r = await API.del('/api/admin/games/scores?game=' + encodeURIComponent(game));
      const gone = (r && r.removed) || 0;
      if (game === 'number') {
        this.numTops = [];
        const b = document.getElementById('numRanks');
        if (b) b.innerHTML = this.numRankItems();
      } else {
        this.gameTops = [];
        const b2 = document.getElementById('gameRanks');
        if (b2) b2.innerHTML = this.rankItems();
      }
      toast(gone ? ('清掉了 ' + gone + ' 条成绩') : '这个榜本来就是空的');
    } catch (e) {
      toast('清榜失败：' + (e && e.message ? e.message : '稍后再试'));
    }
  },
  async finishNumber() {
    this.clearCache();   // 分数变了，短时缓存立刻作废
    const g = this.num;
    if (!g || g.over) return;
    g.over = true;
    if (g.timer) clearInterval(g.timer);
    const secs = Math.floor((Date.now() - g.startAt) / 1000);
    const score = Math.max(100, 1000 - g.guesses * 20 - secs * 3);
    const rs = document.getElementById('numResult');
    if (rs) rs.textContent = '三个全中！共猜 ' + g.guesses + ' 次 · ' + this.mmss(Date.now() - g.startAt) + ' · ' + score + ' 分';
    try {
      const tk = g.token || await this.gameToken('number', g);
      const r = await API.post('/api/games/scores', { game: 'number', score: score, token: tk });
      if (r && r.tops && r.tops.length) this.numTops = r.tops;
      else {
        const t = await API.get('/api/games/scores?game=number');
        this.numTops = (t && t.tops) || [];
      }
      const box = document.getElementById('numRanks');
      if (box) box.innerHTML = this.numRankItems();
      toast('得了 ' + score + ' 分，已上榜');
    } catch (e) {
      toast('分数没能上榜：' + (e && e.message ? e.message : '稍后再试'));
    }
  },

  async renderGames() {
    const u = this.state.user;
    if (!u) { location.hash = '#/login'; setTimeout(() => this.route(), 0); return ''; }
    this.pageTitle = '游戏 · 白日梦咖啡馆';
    let memoryTops = [], numberTops = [];
    try {
      const r = await this.getCached('/api/games/scores?game=memory');
      memoryTops = (r && r.tops) || [];
    } catch (e) { memoryTops = []; }
    try {
      const r2 = await this.getCached('/api/games/scores?game=number');
      numberTops = (r2 && r2.tops) || [];
    } catch (e) { numberTops = []; }
    // 幻梦牌的段位榜（公开接口，没登录也能看；取不到就退成空状态）
    let rankTops = [];
    try {
      const data3 = await this.getCached('/api/games/rank/tops');
      rankTops = (data3 && data3.tops) || [];
    } catch (e) { rankTops = []; }
    return `
    <div class="page game-page">
      ${this.topbar()}
      <div class="page-head">
        <h1>游戏</h1>
        <p>几款小游戏而已，赢个分数贴在榜上。</p>
      </div>

      <section class="game-hub">
        <a class="hub-card hub-main" href="/games/quality/">
        <h2 class="hub-title-art"><span class="hub-emoji">🂡</span><span class="hub-title-text">幻梦牌</span><span class="hub-tag hub-tag-main">主推</span></h2>
        <p>8 类品质牌的双人博弈：每回合各出两张，点数相加比大小，赢家夺走对手的牌。强牌用过要冷却，段位越高对手越难。</p>
        ${this.hubRankTier(rankTops)}
        </a>
        <a class="hub-card" href="#/games/memory">
            <span class="hub-ico">☕❧🐈</span>
            <span class="hub-tag">可玩</span>
          <h2>记忆翻牌</h2>
          <p>翻开两张一样的牌，八对全配对。步数越少、越快，分数越高。</p>
          ${this.hubRank(memoryTops)}
        </a>

        <a class="hub-card" href="#/games/number">
            <span class="hub-ico">1 2 3</span>
            <span class="hub-tag">可玩</span>
          <h2>猜数字</h2>
          <p>连着三个 1~100 的数，猜中一个再猜下一个。蒙中一个不算本事，三个都中才算。</p>
          ${this.hubRank(numberTops)}
        </a>
      </section>

    </div>`;
  },

  // 主页每张游戏卡上的迷你榜（取前三）
  hubRank(tops) {
    if (!tops || !tops.length) return '<p class="hub-rank-empty">还没有人上榜</p>';
    const medal = ['👑', '②', '③'];
    return '<ol class="hub-rank">' + tops.slice(0, 3).map((x, i) =>
      `<li><span>${medal[i]}</span><span class="hub-rank-name">${esc(x.username)}</span><b>${Number(x.score) || 0}</b></li>`
    ).join('') + '</ol>';
  },
  // 主推卡里的段位榜（前六，按段位分；电脑两列三行，手机逐行）
  hubRankTier(tops) {
    if (!tops || !tops.length) return '<p class="hub-rank-empty">段位制 · 打完一局涨段位分</p>';
    const medal = ['👑', '②', '③', '④', '⑤', '⑥'];
    return '<ol class="hub-rank-tier">' + tops.slice(0, 6).map((x, i) =>
      `<li><span class="hub-medal">${medal[i]}</span>`
      + `<span class="hub-who">${esc(x.username || '无名')}</span>`
      + `<span class="hub-tier">${esc(x.tier || '')}</span>`
      + `<span class="hub-score">${Number(x.rating) || 0}</span></li>`
    ).join('') + '</ol>';
  },
  async renderMemory() {
    const u = this.state.user;
    if (!u) { location.hash = '#/login'; setTimeout(() => this.route(), 0); return ''; }
    this.pageTitle = '记忆翻牌 · 白日梦咖啡馆';
    if (this.game && this.game.timer) { clearInterval(this.game.timer); }
    this.game = null;
    this.gameTops = [];
    try {
      const r = await this.getCached('/api/games/scores?game=memory');
      this.gameTops = (r && r.tops) || [];
    } catch (e) { this.gameTops = []; }
    return `
    <div class="page game-page">
      ${this.topbar()}
      <div class="page-head">
        <h1>游戏</h1>
        <p>小游戏而已，赢个分数贴在榜上。</p>
      </div>

      <section class="game-card" id="gameCard">
        <div class="game-head">
          <h2>记忆翻牌</h2>
          <span class="game-stat">步数 <b id="gameMoves">0</b> · 用时 <b id="gameTime">0:00</b></span>
        </div>
        <p class="game-desc">翻开两张一样的牌，八对全配对就赢。步数越少、越快，分数越高。</p>
        <div class="game-grid" id="gameGrid"></div>
        <div class="game-foot">
          <span class="game-result" id="gameResult">　</span>
          <button type="button" class="btn btn-small" id="gameRestart">重新开始</button>
        </div>
      </section>

      <section class="game-rank">
        <div class="rank-head">
          <h3>排行榜 · 前五名</h3>
          ${this.state.user && this.state.user.role === 'admin' ? `<button type="button" class="rank-clear" data-game="memory">清空本榜</button>` : ''}
        </div>
        <ol class="rank-list" id="gameRanks">${this.rankItems()}</ol>
      </section>
    </div>`;
  },

  // 排行榜（首次渲染与提交分数之后都走它）
  rankItems() {
    const tops = this.gameTops || [];
    if (!tops.length) return '<li class="rank-empty">还没有人上榜，第一个就是你。</li>';
    const medal = ['👑', '②', '③', '④', '⑤'];
    const admin = !!(this.state.user && this.state.user.role === 'admin');
    return tops.map((x, i) =>
      `<li><span class="rank-no">${medal[i]}</span><span class="rank-name">${esc(x.username)}</span><span class="rank-score">${Number(x.score) || 0}</span>` +
      (admin ? `<button type="button" class="rank-del" data-game="memory" data-name="${esc(x.username)}" title="删掉这条成绩">✕</button>` : '') +
      '</li>'
    ).join('');
  },

  // 开局：8 对牌洗好后铺上去
  startMemory() {
    const faces = ['\u2615', '\u2767', '\u{1F408}', '\u{1F319}', '\u2602', '\u{1F390}', '\u{1F4D6}', '\u26C4'];
    SECRET.mem = faces.concat(faces);                       // 牌面只留在这里，不进 DOM
    for (let i = SECRET.mem.length - 1; i > 0; i--) {      // 洗牌
      const j = Math.floor(Math.random() * (i + 1));
      const t = SECRET.mem[i]; SECRET.mem[i] = SECRET.mem[j]; SECRET.mem[j] = t;
    }
    if (this.game && this.game.timer) clearInterval(this.game.timer);
    const deck = SECRET.mem.map(() => ({ up: false, done: false }));
    const g = { deck: deck, open: [], moves: 0, matched: 0, over: false, startAt: Date.now(), timer: null, token: null };
    this.game = g;
    this.gameToken('memory', g);   // 领这一局的凭证（异步，交卷前一定到）
    g.timer = setInterval(() => {
      const el = document.getElementById('gameTime');
      if (el && this.game === g && !g.over) el.textContent = this.mmss(Date.now() - g.startAt);
    }, 1000);
    this.paintGame();
    const mv = document.getElementById('gameMoves');
    if (mv) mv.textContent = '0';
    const tm = document.getElementById('gameTime');
    if (tm) tm.textContent = '0:00';
    const rs = document.getElementById('gameResult');
    if (rs) rs.textContent = '　';
  },

  mmss(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  },

  /* 只在开局时整块重建棋盘（也只有这时该播放发牌动画）。
     之前每翻一张牌也走这里，于是 16 张牌全被重建、发牌动画跟着重播，
     看起来就是"每点一下整页闪一下"。 */
  paintGame() {
    const box = document.getElementById('gameGrid');
    if (!box || !this.game) return;
    box.innerHTML = this.game.deck.map((c, i) =>
      `<button type="button" class="flip-card${c.up || c.done ? ' is-up' : ''}${c.done ? ' is-done' : ''}" data-i="${i}" style="--i:${i}" aria-label="第 ${i + 1} 张">
         <span class="fc-inner"><span class="fc-face">?</span><span class="fc-back">${c.up || c.done ? (SECRET.mem[i] || '') : ''}</span></span>
       </button>`).join('');
    box.classList.add('is-dealing');                       // 只在这一刻允许播发牌动画
    setTimeout(() => box.classList.remove('is-dealing'), 760);
  },

  /* 翻牌专用：只把变化了的那几张牌的类名改一下，绝不重建 DOM。
     这样翻转过渡能正常播（重建的话会直接跳到位），也不会引发频闪。 */
  syncGame() {
    const box = document.getElementById('gameGrid');
    if (!box || !this.game) return;
    const bs = box.querySelectorAll('.flip-card');
    this.game.deck.forEach((c, i) => {
      const b = bs[i];
      if (!b) return;
      b.classList.toggle('is-up', !!(c.up || c.done));
      b.classList.toggle('is-done', !!c.done);
      const back = b.querySelector('.fc-back');
      if (back) {
        const want = (c.up || c.done) ? (SECRET.mem[i] || '') : '';
        if (back.textContent !== want) back.textContent = want;
      }
    });
  },

  // 翻开一张
  async flipCard(i) {
    const g = this.game;
    if (!g || g.over) return;
    const c = g.deck[i];
    if (!c || c.up || c.done || g.open.length >= 2) return;
    c.up = true;
    g.open.push(i);
    this.syncGame();
    if (g.open.length < 2) return;
    g.moves++;
    const mv = document.getElementById('gameMoves');
    if (mv) mv.textContent = String(g.moves);
    const [x, y] = g.open;
    if (SECRET.mem[x] === SECRET.mem[y]) {
      g.deck[x].done = g.deck[y].done = true;
      g.open = [];
      g.matched++;
      this.syncGame();
      if (g.matched === 8) this.finishMemory();
    } else {
      // 先让这两张抖一下，再翻回去
      const bs = document.querySelectorAll('.flip-card');
      [x, y].forEach(k2 => { if (bs[k2]) bs[k2].classList.add('is-wrong'); });
      await new Promise(r => setTimeout(r, 420));
      if (this.game !== g) return;                        // 中途重开过就别管了
      [x, y].forEach(k2 => { if (bs[k2]) bs[k2].classList.remove('is-wrong'); });
      await new Promise(r => setTimeout(r, 180));
      if (this.game !== g) return;
      g.deck[x].up = g.deck[y].up = false;
      g.open = [];
      this.syncGame();
    }
  },

  async finishMemory() {
    this.clearCache();   // 分数变了，短时缓存立刻作废
    const g = this.game;
    if (!g || g.over) return;
    g.over = true;
    if (g.timer) clearInterval(g.timer);
    const secs = Math.floor((Date.now() - g.startAt) / 1000);
    const score = Math.max(100, 1000 - g.moves * 20 - secs * 3);
    const rs = document.getElementById('gameResult');
    if (rs) rs.textContent = '配对完成！' + g.moves + ' 步 · ' + this.mmss(Date.now() - g.startAt) + ' · ' + score + ' 分';
    try {
      const tk = g.token || await this.gameToken('memory', g);
      const r = await API.post('/api/games/scores', { game: 'memory', score: score, token: tk });
      if (r && r.tops) this.gameTops = r.tops;
      else {
        const t = await API.get('/api/games/scores?game=memory');
        this.gameTops = (t && t.tops) || [];
      }
      const box = document.getElementById('gameRanks');
      if (box) box.innerHTML = this.rankItems();
      toast('得了 ' + score + ' 分，已上榜');
    } catch (e) {
      toast('分数没能上榜：' + (e && e.message ? e.message : '稍后再试'));
    }
  },

  /* 黑板正文里如果写了「友情链接：名字+网址」，就把它拆成按钮区，
     正文里不再显示这一行。想改友链，直接改黑板正文即可，不用动代码。 */
  boardFriends(note) {
    const raw = String(note || '');
    const at = raw.search(/友情链接\s*[：:]/);
    if (at < 0) return { text: raw, links: [] };
    const tail = raw.slice(at);
    const links = [];
    const re = /([^\s：:，、,；;]+)\s*(https?:\/\/[^\s，、,；;）)】]+)/g;
    let m;
    while ((m = re.exec(tail))) {
      const url = m[2].replace(/[.。,，]+$/, '');
      if (!url) continue;
      links.push({ name: m[1].replace(/^[-·・]+/, ''), url });
      if (links.length >= 4) break;   // 一行两个，最多收四个
    }
    if (!links.length) return { text: raw, links: [] };   // 没解析出网址就别动正文
    return { text: raw.slice(0, at).replace(/\s+$/, ''), links };
  },
  async renderBoard() {
    this.pageTitle = '留言板 · 白日梦咖啡馆';
    let data = { note: '', items: [], total: 0, has_more: false, next_before: null, can_post: false };
    try {
      data = await this.getCached('/api/board');
    } catch (e) {
      data.load_error = true;
    }
    this.board = { items: data.items || [], has_more: !!data.has_more, next_before: data.next_before || null };
    const u = this.state.user;
    const isAdmin = !!(u && u.role === 'admin');
    const rawNote = String(data.note || '');
    // 友链已经独立成一页（#/links），留言板不再显示、也不再从正文里认；
    // 正文里历史遗留的「友链」段落仍然会被截掉，免得露出一段旧数据。
    const note = this.boardFriends(rawNote).text;
    return `
    <div class="page board-page">
      ${this.topbar()}
      <div class="page-head">
        <h1>留言板</h1>
        <p>随便聊聊，或者给店长留句话。</p>
      </div>

      <section class="board-board${isAdmin ? ' is-editable' : ''}" id="boardBoard">
        <div class="bb-head">
          <span class="bb-label">今日推荐</span>
          ${isAdmin ? `<button type="button" class="bb-edit" id="bbEdit">编辑</button>` : ''}
        </div>
        <div class="bb-text" id="bbText">${note ? esc(note).replace(/\n/g, '<br>') : `<span class="bb-empty">${isAdmin ? '点右上角「编辑」，写下今天想说的话' : '店长还没写今天的推荐'}</span>`}</div>
        ${isAdmin ? `
        <div class="bb-editor" id="bbEditor" hidden>
          <textarea id="bbInput" rows="3" maxlength="500" placeholder="例如：今日推荐 · 榛果拿铁，第二杯半价">${esc(rawNote)}</textarea>
          <div class="bb-actions">
            <button type="button" class="btn btn-small" id="bbSave">保存</button>
            <button type="button" class="btn btn-small btn-ghost" id="bbCancel">取消</button>
            <span class="hint" id="bbHint"></span>
          </div>
        </div>` : ''}
      </section>

      <section class="board-notes">
        ${data.can_post && u ? `
        <div class="note-card note-compose">
          <div class="note-compose-head">${this.avatarHtml(u, 36)}<span>以「${esc((u && u.username) || '朋友')}」的身份留言</span></div>
          <textarea id="boardInput" rows="3" maxlength="500" placeholder="想说什么……"></textarea>
          <div class="note-compose-foot">
            <span class="hint" id="boardHint"></span>
            <button type="button" class="btn btn-small" id="boardSend">贴上便签</button>
          </div>
        </div>` : `
        <div class="note-card note-guest">
          <span>留言板上任何人都可以看，<a href="#/login">登录</a>之后就能贴自己的便签。</span>
        </div>`}
        <div class="board-list" id="boardList">${this.boardNotes()}</div>
        ${this.board.has_more ? `<button type="button" class="board-more" id="boardMore">看更早的留言</button>` : ''}
        ${data.total ? `<p class="board-count">一共 ${data.total} 张便签</p>` : ''}
      </section>
    </div>`;
  },

  // 谁能删这张便签：本人或管理员。这里只决定「显示不显示删除按钮」，
  // 真正的权限由后端 DELETE /api/board/comments/:id 再判一次。
  canDeleteNote(c) {
    const u = this.state.user;
    if (!u || !c) return false;
    return u.role === 'admin' || c.user_id === u.id;
  },

  // 便签列表（首次渲染与「看更早」之后都走它，避免两处各写一遍）
  boardNotes() {
    const items = (this.board && this.board.items) || [];
    if (!items.length) return `<p class="board-empty">还没有人留言，来做第一个吧。</p>`;
    return items.map(c => `
      <article class="note-card note-item">
        <header class="note-head">
          ${this.avatarHtml({ username: c.username, avatar: c.avatar }, 36)}
          <span class="note-name">${esc(c.username)}</span>
          <time class="note-time">${esc(formatTime(c.created_at))}</time>
          ${this.canDeleteNote(c) ? `<button type="button" class="note-del" data-note="${c.id}" title="删掉这张便签">删除</button>` : ''}
        </header>
        <p class="note-text">${esc(c.content).replace(/\n/g, '<br>')}</p>
      </article>`).join('');
  },

  /* ---------- 6.5 个人章：角色卡 ----------
     一篇个人章属于哪个角色，记在 articles.tags 的第一段（存角色卡的 slug）。
     列表页一张卡一个角色，点进去才是这个角色的所有篇目。 */
  async loadCharacters() {
    try {
      const rows = await API.get('/api/characters');
      this._characters = Array.isArray(rows) ? rows : [];
    } catch (e) { this._characters = this._characters || []; }
    return this._characters;
  },

  charOf(a) {
    return String((a && a.tags) || '').split(',')[0].trim();
  },

  /* 卡面颜色只给九种：彩虹七色 + 黑 + 白。
     存的是色值，老数据里已有的自定义色也照样认（正则兜底）。 */
  charPalette() {
    return [
      { key: '赤', hex: '#d8574f' }, { key: '橙', hex: '#dd8f3d' },
      { key: '黄', hex: '#d4b64c' }, { key: '绿', hex: '#5aa867' },
      { key: '青', hex: '#47a9a0' }, { key: '蓝', hex: '#5586d1' },
      { key: '紫', hex: '#9380cd' }, { key: '黑', hex: '#14181c' },
      { key: '白', hex: '#eef2f5' },
    ];
  },
  charColor(v, dft) {
    const raw = String(v || '').trim().toLowerCase();
    const hit = this.charPalette().find((x) => x.hex === raw);
    if (hit) return hit.hex;
    return /^#[0-9a-f]{6}$/.test(raw) ? raw : dft;
  },
  charStyle(c) {
    const accent = this.charColor(c && c.accent, '#d9c39a');
    const edge = this.charColor(c && c.edge, '');
    const font = ({ song: 'char-f-song', kai: 'char-f-kai', hw: 'char-f-hw', round: 'char-f-round' })[(c && c.font) || ''] || 'char-f-song';
    // 主色选到「黑」时，名字得换成亮色，不然字就看不见了
    const nameColor = accent === '#14181c' ? '#e6edf2' : accent;
    return { accent: accent, edge: edge, font: font, nameColor: nameColor };
  },

  charCardHtml(c, items) {
    const st = this.charStyle(c);
    const glyph = c.initial || String(c.name || '?').slice(0, 1);
    const locked = !!Number(c.locked);
    /* 上半部分：有上传的卡面图就用图，没有就退回「首字纹章」。
       锁定只在角落留一个小小的锁，卡面上的字和描述照常显示。 */
    const cover = String((c && c.cover) || '').trim();
    const hasCover = /^(data:image\/|https?:\/\/|\/)/.test(cover);
    const inner = `
        <span class="char-plate${hasCover ? ' has-cover' : ''}">
          ${hasCover
            ? `<img class="char-cover" src="${esc(cover)}" alt="" loading="lazy" decoding="async">`
            : `<span class="char-glyph ${st.font}">${esc(glyph)}</span>`}
          <span class="char-plate-mark">${esc(c.mark || '')}</span>
          ${locked ? '<span class="char-lock" aria-hidden="true">🔒</span>' : ''}
        </span>
        <span class="char-body">
          <span class="char-name ${st.font}">${esc(c.name)}</span>
          <span class="char-desc">${c.intro ? esc(c.intro) : '这个角色的故事还没有开始。'}</span>
        </span>`;
    const tex = /^(grain|lines|vignette|glass)$/.test(String(c.texture || '')) ? ' char-tex-' + String(c.texture) : '';
    const style = `style="--char-accent:${esc(st.accent)};--char-name:${esc(st.nameColor)}${st.edge ? ';--char-edge:' + esc(st.edge) : ''}"`;
    return locked
      ? `<span class="char-card is-locked${tex}" ${style} aria-disabled="true">${inner}</span>`
      : `<a class="char-card${tex}" href="#/personal/${encodeURIComponent(c.slug)}" ${style}>${inner}</a>`;
  },

  async renderPersonal(slug) {
    const m = await this.ensureMenu();
    const chars = await this.loadCharacters();
    const items = (m && m.personal) || [];
    const key = decodeURIComponent(slug || '');
    const byChar = {};
    items.forEach((a) => { const k = this.charOf(a); (byChar[k] = byChar[k] || []).push(a); });

    /* ---- 角色页：这个人的所有个人篇 ---- */
    if (key) {
      const c = chars.find((x) => x.slug === key);
      if (!c) {
        this.pageTitle = '个人章 · 白日梦咖啡馆';
        return `<div class="page">${this.topbar()}<div class="breadcrumb"><a href="#/menu">书架</a> / <a href="#/personal">个人章</a></div><div class="notfound">这张角色卡不在了。</div></div>`;
      }
      const own = byChar[key] || [];
      const st = this.charStyle(c);
      this.pageTitle = c.name + ' · 个人章';
      if (Number(c.locked)) {
        /* 锁定只是「现在不给看篇目」，卡面上的介绍照常放出来。 */
        return `
      <div class="page char-page is-locked" style="--char-accent:${esc(st.accent)};--char-name:${esc(st.nameColor)}${st.edge ? ';--char-edge:' + esc(st.edge) : ''}">
        ${this.topbar()}
        <div class="breadcrumb"><a href="#/menu">书架</a> / <a href="#/personal">个人章</a> / ${esc(c.name)}</div>
        <header class="char-hero">
          ${/^(data:image\/|https?:\/\/|\/)/.test(String(c.cover || '').trim())
            ? `<span class="char-hero-glyph has-cover"><img src="${esc(c.cover)}" alt=""></span>`
            : `<span class="char-hero-glyph ${st.font}">${esc(c.initial || String(c.name || '').slice(0, 1))}</span>`}
          <div class="char-hero-body">
            <h1 class="${st.font}">${esc(c.name)}${c.mark ? `<i class="char-mark">${esc(c.mark)}</i>` : ''}</h1>
            ${c.intro ? `<p>${esc(c.intro)}</p>` : ''}
          </div>
        </header>
        <div class="char-chapters"><p class="empty-hint">这里还空着。</p></div>
      </div>`;
      }
      return `
      <div class="page char-page" style="--char-accent:${esc(st.accent)};--char-name:${esc(st.nameColor)}${st.edge ? ';--char-edge:' + esc(st.edge) : ''}">
        ${this.topbar()}
        <div class="breadcrumb"><a href="#/menu">书架</a> / <a href="#/personal">个人章</a> / ${esc(c.name)}</div>
        <header class="char-hero">
          ${/^(data:image\/|https?:\/\/|\/)/.test(String(c.cover || '').trim())
            ? `<span class="char-hero-glyph has-cover"><img src="${esc(c.cover)}" alt=""></span>`
            : `<span class="char-hero-glyph ${st.font}">${esc(c.initial || String(c.name || '').slice(0, 1))}</span>`}
          <div class="char-hero-body">
            <h1 class="${st.font}">${esc(c.name)}${c.mark ? `<i class="char-mark">${esc(c.mark)}</i>` : ''}</h1>
            ${c.intro ? `<p>${esc(c.intro)}</p>` : ''}
            <span class="char-hero-count">${own.length} 篇 · 个人章</span>
          </div>
        </header>
        <div class="char-chapters">
          ${own.length ? own.map((a, n) => `
            <a class="char-chapter" href="#/read/${a.id}">
              <span class="char-chapter-no">${String(n + 1).padStart(2, '0')}</span>
              <span class="char-chapter-body">
                <b>${esc(a.title)}</b>
                <em>${esc(a.excerpt || '')}</em>
              </span>
              <span class="char-chapter-meta">${a.chars ? this.plainLenWord(a.chars) : ''}</span>
            </a>`).join('') : '<p class="empty-hint">这个角色的个人篇还在路上。</p>'}
        </div>
      </div>`;
    }

    /* ---- 列表页：一人一张横卡 ---- */
    const cards = chars.slice().sort((x, y) => (Number(x.sort) || 0) - (Number(y.sort) || 0) || x.id - y.id);
    const stray = byChar[''] || [];
    this.pageTitle = '个人章 · 白日梦咖啡馆';
    return `
    <div class="page char-list-page">
      ${this.topbar()}
      <div class="breadcrumb"><a href="#/menu">书架</a> / 个人章</div>
      <div class="page-head">
        <span class="eyebrow">読み切り</span>
        <h1>个人章</h1>
        <p>梦是灵魂的私语，有人酣睡，亦有人无眠</p>
      </div>
      <div class="char-deck">
        <div class="char-track" id="charTrack">
          ${cards.map((c) => this.charCardHtml(c, byChar[c.slug] || [])).join('')}
        </div>
        ${cards.length > 4 ? `
        <div class="char-pager" id="charPager">
          <button type="button" class="char-page-btn" data-dir="-1" aria-label="上一页">‹</button>
          <span class="char-dots" id="charDots"></span>
          <button type="button" class="char-page-btn" data-dir="1" aria-label="下一页">›</button>
        </div>` : ''}
        ${cards.length ? '' : '<p class="empty-hint">还没有角色卡。到管理后台「角色卡」里建第一张。</p>'}
      </div>
      ${stray.length ? `
      <div class="char-stray">
        <h3>未归档 <span>${stray.length}</span></h3>
        <div class="char-stray-list">
          ${stray.map((a) => `<a href="#/read/${a.id}">${esc(a.title)}</a>`).join('')}
        </div>
      </div>` : ''}
    </div>`;
  },

  // 字数那行的说法（和阅读页一致：约 1.2k 字）
  plainLenWord(n) {
    const v = Number(n) || 0;
    if (v < 1000) return v + ' 字';
    return '约 ' + (Math.round(v / 100) / 10) + 'k 字';
  },

  /* ---------- 6.6 后台：角色卡 ---------- */
  /* 角色卡翻页：一行四张，放不下就左右翻（手机上直接横滑）。
     数的是「一屏能站几张」，所以窗口变宽变窄时会重新算，滚到哪就更新圆点。 */
  bindCharDeck() {
    const track = document.getElementById('charTrack');
    if (!track || track.dataset.bound) return;
    track.dataset.bound = '1';
    const pager = document.getElementById('charPager');
    const dots = document.getElementById('charDots');
    const cards = Array.from(track.children || track.querySelectorAll('.char-card'));
    if (!cards.length) return;
    const gap = () => parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 18;
    const cardW = () => (cards[0] && cards[0].offsetWidth) || 200;
    const perPage = () => Math.max(1, Math.min(cards.length, Math.round(((track.clientWidth || 1) + gap()) / (cardW() + gap()))));
    const pages = () => Math.max(1, Math.ceil(cards.length / perPage()));
    const maxScroll = () => Math.max(0, (track.scrollWidth || 0) - (track.clientWidth || 0));
    /* 每页落点：按整页的卡片宽度前进；最后一页贴到最右，这样滚回来时能算得回上一页 */
    const targets = () => {
      const n = pages();
      const stride = perPage() * (cardW() + gap());
      const out = [];
      for (let i = 0; i < n; i++) out.push(Math.min(maxScroll(), Math.round(i * stride)));
      return out;
    };
    const indexAt = (list) => {
      let cur = 0;
      for (let i = 0; i < list.length; i++) if (track.scrollLeft >= list[i] - 6) cur = i;
      return Math.min(list.length - 1, cur);
    };
    const paint = (cur, n) => {
      if (!pager) return;
      if (dots) dots.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" class="char-dot${i === cur ? ' is-on' : ''}" data-page="${i}" aria-label="第 ${i + 1} 页"><span></span></button>`).join('');
      pager.querySelectorAll('[data-dir]').forEach((b) => {
        const off = Number(b.dataset.dir) < 0 ? cur <= 0 : cur >= n - 1;
        b.disabled = off;
        b.setAttribute('aria-disabled', off ? 'true' : 'false');
      });
      pager.dataset.cur = String(cur);
    };
    const sync = () => {
      const list = targets();
      paint(indexAt(list), list.length);
    };
    if (pager) {
      pager.addEventListener('click', (e) => {
        const dot = e.target.closest('[data-page]');
        if (dot) {
          const list0 = targets();
          const to = Math.max(0, Math.min(list0.length - 1, Number(dot.dataset.page)));
          track.scrollTo({ left: list0[to], behavior: 'smooth' });
          paint(to, list0.length);
          return;
        }
        const b = e.target.closest('[data-dir]');
        if (!b || b.disabled) return;
        const list = targets();
        const cur = indexAt(list);
        const nxt = Math.max(0, Math.min(list.length - 1, cur + Number(b.dataset.dir)));
        track.scrollTo({ left: list[nxt], behavior: 'smooth' });
        paint(nxt, list.length);
      });
      track.addEventListener('scroll', () => { clearTimeout(track._t); track._t = setTimeout(sync, 90); });
      window.addEventListener('resize', () => { clearTimeout(track._r); track._r = setTimeout(sync, 150); });
      sync();
    }
  },


  async renderAdminCharacters() {
    const u = this.state.user;
    if (!u || u.role !== 'admin') { location.hash = '#/menu'; return ''; }
    this.pageTitle = '角色卡 · 白日梦咖啡馆';
    const chars = await this.loadCharacters();
    const pal = this.charPalette();
    let items = [];
    try { const m = await this.ensureMenu(); items = (m && m.personal) || []; } catch (e) { items = []; }
    const count = (slug) => items.filter((a) => this.charOf(a) === slug).length;
    const ed = this._charEdit || null;
    const fonts = [['song', '宋体 · 端正'], ['kai', '楷体 · 手记'], ['hw', '手写 · 随笔'], ['round', '圆体 · 温柔']]
      .map(([v, label]) => `<option value="${v}" ${(ed ? ed.font : 'song') === v ? 'selected' : ''}>${label}</option>`).join('');
    const list = chars.length ? chars.map((c) => {
      const st = this.charStyle(c);
      return `
        <li class="char-row" data-id="${c.id}">
          <span class="char-row-glyph ${st.font}" style="--char-accent:${esc(st.accent)}">${esc(c.initial || String(c.name || '').slice(0, 1))}</span>
          <span class="char-row-main">
            <b class="${st.font}">${esc(c.name)}${Number(c.locked) ? ' 🔒' : ''}</b>
            <em>${esc(c.slug)} · ${count(c.slug)} 篇${Number(c.locked) ? ' · 已锁定' : ''}</em>
          </span>
          <span class="char-row-actions">
            <button type="button" class="btn btn-small btn-ghost" data-char-edit="${c.id}">编辑</button>
            <button type="button" class="btn btn-small btn-danger" data-char-del="${c.id}">删除</button>
          </span>
        </li>`;
    }).join('') : '<li class="empty-hint">还没有角色卡。</li>';

    return `
    <div class="page admin-page">
      ${this.topbar()}
      ${this.adminNav('characters')}
      <div class="admin-shell">
        <div class="admin-title">
          <div class="admin-editor-head-main">
            <h1>角色卡</h1>
            <p class="admin-sub">共 ${chars.length} 张 · 列表页按这里的顺序排，一行放几张看屏幕宽度</p>
          </div>
          ${ed ? '<button type="button" class="btn btn-small btn-ghost" id="charNew">＋ 新建一张</button>' : ''}
        </div>
        <form class="char-form" id="charForm" data-id="${ed ? ed.id : ''}">
          <div class="char-form-head">
            <h3>${ed ? '编辑「' + esc(ed.name) + '」' : '新建角色卡'}</h3>
            ${ed ? `<span class="char-form-tip">标识 ${esc(ed.slug)} 不可改（已挂的文章靠它认人）</span>` : ''}
          </div>
          <div class="char-form-grid">
            <label>名字<input name="name" maxlength="40" required value="${ed ? esc(ed.name) : ''}" placeholder="如：桐谷诺艾"></label>
            <label>标识<input name="slug" maxlength="60" ${ed ? 'disabled' : ''} value="${ed ? esc(ed.slug) : ''}" placeholder="留空按名字生成"></label>
            <label>首字 / 纹章<input name="initial" maxlength="4" value="${ed ? esc(ed.initial || '') : ''}" placeholder="诺"></label>
            <label>装饰符号<input name="mark" maxlength="8" value="${ed ? esc(ed.mark || '') : ''}" placeholder="✦ · ❋ · 空着也行"></label>
            <label>名字字体<select name="font">${fonts}</select></label>
            <label class="char-form-wide">卡面主色
              <span class="char-swatches" data-swatch="accent">${pal.map((p) => `<button type="button" class="char-swatch${p.hex === (ed ? this.charStyle(ed).accent : '#d9c39a') ? ' is-on' : ''}" data-hex="${p.hex}" style="--sw:${p.hex}" title="${p.key}" aria-label="${p.key}"></button>`).join('')}</span>
              <input type="hidden" name="accent" value="${ed ? esc(this.charStyle(ed).accent) : '#d9c39a'}">
            </label>
            <label class="char-form-wide">边框色
              <span class="char-swatches" data-swatch="edge">${[{ key: '默认', hex: '' }].concat(pal).map((p) => `<button type="button" class="char-swatch${p.hex === (ed ? this.charStyle(ed).edge : '') ? ' is-on' : ''}${p.hex ? '' : ' is-none'}" data-hex="${p.hex}" style="--sw:${p.hex || 'transparent'}" title="${p.key}" aria-label="${p.key}"></button>`).join('')}</span>
              <input type="hidden" name="edge" value="${ed ? esc(this.charStyle(ed).edge) : ''}">
            </label>
            <label>卡面底纹<select name="texture">${[['', '无'], ['grain', '细砂'], ['lines', '竖纹'], ['vignette', '暗角'], ['glass', '玻璃']].map(([v, t]) => `<option value="${v}"${(ed ? String(ed.texture || '') : '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
            <label class="char-form-wide">卡面上半部分
              <span class="char-cover-edit">
                <span class="char-cover-prev" id="charCoverPrev">${ed && /^(data:image\/|https?:\/\/|\/)/.test(String(ed.cover || '').trim()) ? `<img src="${esc(ed.cover)}" alt="">` : '<em>文字纹章</em>'}</span>
                <label class="btn btn-small btn-ghost btn-file">选图片<input type="file" id="charCoverFile" accept="image/*" hidden></label>
                <button type="button" class="btn btn-small btn-ghost" id="charCoverClear">清除图片</button>
              </span>
              <input type="hidden" name="cover" id="charCover" value="${ed ? esc(ed.cover || '') : ''}">
            </label>
            <label>排序<input name="sort" type="number" step="10" value="${ed ? (ed.sort || 0) : (chars.reduce((a, c) => Math.max(a, Number(c.sort) || 0), 0) + 10)}"></label>
            <label class="char-form-wide">一句话描述<textarea name="intro" rows="2" maxlength="400" placeholder="卡面上那句介绍；列表页最多显示两行">${ed ? esc(ed.intro || '') : ''}</textarea></label>
            <label class="char-form-wide char-check"><input name="locked" type="checkbox"${ed && Number(ed.locked) ? ' checked' : ''}> 锁定这张卡<span>列表里只露名字、点不开；和设定词条的锁一样</span></label>
          </div>
          <div class="char-form-actions">
            <button class="btn btn-primary btn-small" type="submit">${ed ? '保存修改' : '建这张卡'}</button>
            ${ed ? '<button type="button" class="btn btn-small btn-ghost" id="charCancel">取消</button>' : ''}
            <span class="char-form-hint">卡面上的名字用的是「名字字体」，颜色是「主色」。</span>
          </div>
        </form>
        <ul class="char-rows" id="charRows">${list}</ul>
        <p class="music-note">个人章挂在哪个角色上，在文章编辑器里选（分类「个人章」→ 归属角色）。</p>
      </div>
    </div>`;
  },

  bindCharAdmin() {
    const form = document.getElementById('charForm');
    if (form && !form.dataset.bound) {
      form.dataset.bound = '1';
      /* 九色板：点一下就换隐藏字段的值 */
      form.addEventListener('click', (e) => {
        const sw = e.target.closest && e.target.closest('.char-swatch');
        if (!sw) return;
        const wrap = sw.closest('[data-swatch]');
        if (!wrap) return;
        wrap.querySelectorAll('.char-swatch').forEach((b) => b.classList.toggle('is-on', b === sw));
        const field = form.querySelector('input[name="' + wrap.dataset.swatch + '"]');
        if (field) field.value = sw.dataset.hex || '';
      });
      /* 卡面图：本地压到 320px 再存成 data URL（和头像同一套 shrinkImage） */
      const coverFile = document.getElementById('charCoverFile');
      if (coverFile) coverFile.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (file.size > 40 * 1024 * 1024) return toast('图片太大了（超过 40MB），换一张吧', 'err');
        try {
          const data = await shrinkImage(file, 320);
          const hid = document.getElementById('charCover');
          if (hid) hid.value = data;
          const prev = document.getElementById('charCoverPrev');
          if (prev) prev.innerHTML = '<img src="' + esc(data) + '" alt="">';
          toast('卡面图已压缩，提交后生效');
        } catch (err) {
          toast('图片处理失败（' + ((err && err.message) || '未知') + '）', 'err');
        }
      });
      const coverClear = document.getElementById('charCoverClear');
      if (coverClear) coverClear.addEventListener('click', () => {
        const hid = document.getElementById('charCover');
        if (hid) hid.value = '';
        const prev = document.getElementById('charCoverPrev');
        if (prev) prev.innerHTML = '<em>文字纹章</em>';
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const id = form.dataset.id || '';
        const body = {
          name: String(fd.get('name') || '').trim(),
          slug: String(fd.get('slug') || '').trim(),
          initial: String(fd.get('initial') || '').trim(),
          mark: String(fd.get('mark') || '').trim(),
          font: String(fd.get('font') || 'song'),
          accent: String(fd.get('accent') || ''),
          edge: String(fd.get('edge') || ''),
          cover: String(fd.get('cover') || ''),
          texture: String(fd.get('texture') || ''),
          sort: parseInt(fd.get('sort'), 10) || 0,
          intro: String(fd.get('intro') || '').trim(),
          locked: fd.get('locked') ? 1 : 0,
        };
        if (!body.name) return toast('先给角色起个名字');
        const done = this.busyOn(form.querySelector('button[type="submit"]'), '保存中…');
        try {
          if (id) await API.put('/api/characters/' + id, body);
          else await API.post('/api/characters', body);
          this._charEdit = null;
          this.state.menu = null;
          toast(id ? '角色卡已更新' : '角色卡建好了');
          this.route();
        } catch (err) { toast(err.message, 'err'); }
        finally { if (done) done(); }
      });
    }
    const rows = document.getElementById('charRows');
    if (rows && !rows.dataset.bound) {
      rows.dataset.bound = '1';
      rows.addEventListener('click', async (e) => {
        const edBtn = e.target.closest('[data-char-edit]');
        const delBtn = e.target.closest('[data-char-del]');
        if (edBtn) {
          const id = Number(edBtn.dataset.charEdit);
          const c = (this._characters || []).find((x) => Number(x.id) === id);
          if (c) { this._charEdit = c; this.route(); }
          return;
        }
        if (delBtn) {
          const id = Number(delBtn.dataset.charDel);
          const c = (this._characters || []).find((x) => Number(x.id) === id);
          if (!confirm('删掉「' + (c ? c.name : '') + '」这张卡？已挂在这张卡下的文章会变成「未归档」。')) return;
          try {
            await API.del('/api/characters/' + id);
            this._charEdit = null;
            this.state.menu = null;
            toast('已删除');
            this.route();
          } catch (err) { toast(err.message, 'err'); }
        }
      });
    }
    const cancel = document.getElementById('charCancel');
    if (cancel) cancel.addEventListener('click', () => { this._charEdit = null; this.route(); });
    const fresh = document.getElementById('charNew');
    if (fresh) fresh.addEventListener('click', () => { this._charEdit = null; this.route(); });
  },

  /* ---------- 7. 设定 ---------- */
  /* 设定的类型筛选行。类型存在 chapter_title 里（设定类文章本来不用章标题），
     所以这里不用额外的数据结构，菜单里已经带着 setting_type 了。 */
  settingFilterRow(items) {
    const types = this.settingTypes(items);
    const cur = this.settingFilter || '';
    const btn = (v, label) => `<button type="button" class="set-tab${cur === v ? ' is-on' : ''}" data-settype="${esc(v)}">${esc(label)}<b>${v ? items.filter(x => (x.setting_type || '其它') === v).length : items.length}</b></button>`;
    return `<div class="set-tabs">${btn('', '全部')}${types.map(t => btn(t, t)).join('')}</div>`;
  },

  // 有哪些类型（按固定顺序，没出现过的就不显示）
  settingTypes(items) {
    const order = ['地点', '人物', '组织', '名词', '其它'];
    const has = {};
    (items || []).forEach(x => { has[x.setting_type || '其它'] = true; });
    return order.filter(t => has[t]);
  },

  // 按类型分组渲染
  settingGroups(items) {
    const cur = this.settingFilter || '';
    const list = (items || []).filter(x => !cur || (x.setting_type || '其它') === cur);
    if (!list.length) return '<p class="empty-hint">这一类还没有内容。</p>';
    const types = this.settingTypes(items);
    // 设定卡片做成小方块：只留名字，不要简介 —— 一行能塞下更多，
    // 类型靠颜色区分（data-type 给 CSS 用），一眼就能看出这页有哪几类。
const card = (x) => {
      // 锁定的设定：只给胶囊 + 名字，点不开、没有悬停文案（🔒 代替彩色光点）
      if (Number(x.locked)) {
        return `
          <span class="set-card locked" data-type="locked" aria-disabled="true">
            <span class="set-lock">🔒</span><span class="set-name">${esc(x.title)}</span>
          </span>`;
      }
      return `
          <a class="set-card" data-type="${esc(x.setting_type || '其它')}" href="#/read/${x.id}" title="${esc(this.excerpt(x))}">
            <span class="set-dot"></span><span class="set-name">${esc(x.title)}</span>
          </a>`;
    };
    if (cur) return `<div class="article-grid grid-settings">${list.map(card).join('')}</div>`;
    return types.map(t => `
        <section class="setting-group" data-group="${esc(t)}">
          <h2 class="set-group-title">${esc(t)}<span>${list.filter(x => (x.setting_type || '其它') === t).length}</span></h2>
          <div class="article-grid grid-settings">${list.filter(x => (x.setting_type || '其它') === t).map(card).join('')}</div>
        </section>`).join('');
  },

  /* #/wiki/名字 —— 互链的落点。
     按名字在设定里查（名字就是 title），查到就跳到那一篇；
     查不到就显示「这个词条还没写」，管理员可以直接去新建（名字已经带过去）。 */
  async renderWiki(name) {
    const m = await this.ensureMenu();
    const want = String(name || '').trim();
    const hit = settingNameIndex(m.settings).get(want);
    if (hit) { location.hash = '#/read/' + hit.id; return ''; }
    const u = this.state.user;
    const isAdmin = !!(u && u.role === 'admin');
    this.pageTitle = want + ' · 还没有这个词条';
    return `
    <div class="page">
      ${this.topbar()}
      <div class="breadcrumb"><a href="#/menu">书架</a> / <a href="#/settings">设定</a> / ${esc(want)}</div>
      <div class="page-head">
        <span class="eyebrow">未收录</span>
        <h1>${esc(want)}</h1>
        <p>这个词条还没有写。正文里写了 <code>[[${esc(want)}]]</code> 的地方，就会连到这里。</p>
      </div>
      ${isAdmin
        ? `<p class="wiki-make"><a class="btn btn-small btn-primary" href="#/admin/new?setting=${encodeURIComponent(want)}">去新建「${esc(want)}」</a></p>`
        : `<p class="wiki-make">等店长补上。可以先去 <a href="#/settings">设定</a> 看看别的。</p>`}
    </div>`;
  },

  /* 正文渲染之后走一遍：把指向不存在词条的链接标成「红链」。
     渲染器本身不知道哪些词条存在（它要保持是纯函数），所以这件事放在这里做。 */
  markWiki(root) {
    const box = root || document.getElementById('app');
    if (!box) return;
    const m = this.state.menu;
    /* 菜单还没加载就先取一次，取完再标记。少了这一步，预览会把所有互链
       都当成"没写过"而显示成灰色 —— 误报比不报更糟。 */
    if (!m || !m.settings) {
      this.ensureMenu().then(() => this.markWiki(box)).catch(() => {});
      return;
    }
    const names = settingNameIndex(m.settings);
    box.querySelectorAll('a.wiki').forEach(a => {
      const href = a.getAttribute('href') || '';
      const raw = href.replace(/^#\/wiki\//, '');
      let name = raw;
      try { name = decodeURIComponent(raw); } catch (e) {}
      a.classList.toggle('is-missing', !names.has(String(name).trim()));
    });
  },

  async renderSettings() {
    const m = await this.ensureMenu();
    this.pageTitle = '设定 · 白日梦咖啡馆';
    return `
    <div class="page">
      ${this.topbar()}
      <div class="breadcrumb"><a href="#/menu">书架</a> / 设定</div>
      <div class="page-head">
        <span class="eyebrow">世界観設定</span>
        <h1>设定</h1>
        <p>人物 · 岛屿 · 咖啡馆的来客。</p>
      </div>
      ${this.settingFilterRow(m.settings)}
      <div class="setting-groups">${this.settingGroups(m.settings)}</div>
    </div>`;
  },

  /* ---------- 8. 阅读页 + 留言（文章只等1次查询，留言异步加载） ---------- */
  catCrumb(a) {
    if (a.category === 'main') return `<a href="#/main">主线故事</a> / <a href="#/main/${a.chapter_no}">${esc(a.chapter_title)}</a> / ${esc(a.section_title)}`;
    if (a.category === 'personal') return `<a href="#/personal">个人章</a> / ${esc(a.title)}`;
    return `<a href="#/settings">设定</a> / ${esc(a.title)}`;
  },
  eyebrow(a) {
    if (a.category === 'main') return `主线 · ${this.chapterLabel(a.chapter_no, a.chapter_title)} · 第 ${a.section_no} 节`;
    if (a.category === 'personal') return '个人章 · 独立篇目';
    return '设定 · 世界档案';
  },

  /* 「回到原文」那一条。只有当读者是【从另一篇正文点互链过来的】才显示，
     而且不在原文自己那一页显示。存的是 sessionStorage，关标签页即清。 */
  wikiBackBar(article) {
    let rec = null;
    try { rec = JSON.parse(sessionStorage.getItem('daydream-wiki-back') || 'null'); } catch (e) { rec = null; }
    if (!rec || !rec.hash) return '';
    if (Date.now() - (rec.ts || 0) > 30 * 60 * 1000) {
      try { sessionStorage.removeItem('daydream-wiki-back'); } catch (e) {}
      return '';
    }
    if (String(rec.hash) === String(location.hash || '')) return '';
    /* 只显示一次：读者看到胶囊、或者自己翻到别的文章之后，这条出处就作废。
       否则回到原文再点「上一篇/下一篇」，换一篇又会冒出这个胶囊（店长报的 bug）。 */
    if (rec.shown) return '';
    try { rec.shown = true; sessionStorage.setItem('daydream-wiki-back', JSON.stringify(rec)); } catch (e) {}
    return `<p class="wiki-back"><a href="${esc(rec.hash)}" data-wikiback="1">← 回到《${esc(rec.title || '原文')}》</a></p>`;
  },
  /* ---------- 阅读页：目录与结尾 ---------- */
  // 目录数据全部取自本地缓存的 menu，不额外请求
  tocData(a) {
    const m = this.state.menu || {};
    const wrap = (x, extra) => Object.assign({
      id: x.id,
      current: x.id === a.id,
      locked: Number(x.locked) ? 1 : 0,
      read: x.id !== a.id && this.isRead(x.id),
    }, extra || {});
    if (a.category === 'main') {
      const chs = m.main || [];
      const ch = chs.find(c => c.chapter_no === a.chapter_no) || chs[0] || { sections: [] };
      return {
        title: ch.chapter_title || '本章目录',
        href: '#/main/' + (a.chapter_no || 0),
        items: (ch.sections || []).map(x => wrap(x, { label: '第 ' + x.section_no + ' 节', title: x.section_title })),
      };
    }
    const isPersonal = a.category === 'personal';
    const list = isPersonal ? (m.personal || []) : (m.settings || []);
    return {
      title: isPersonal ? '个人章' : '设定',
      href: isPersonal ? '#/personal' : '#/settings',
      items: list.map((x, i) => wrap(x, { label: String(i + 1).padStart(2, '0'), title: x.title })),
    };
  },

  findAnywhere(id) {
    if (!id) return null;
    const m = this.state.menu || {};
    const all = [];
    (m.main || []).forEach(ch => (ch.sections || []).forEach(x => all.push(Object.assign({ category: 'main' }, x))));
    (m.personal || []).forEach(x => all.push(Object.assign({ category: 'personal' }, x)));
    (m.settings || []).forEach(x => all.push(Object.assign({ category: 'settings' }, x)));
    return all.find(x => x.id === Number(id)) || null;
  },

  // 结尾：本节完 → 下一篇卡片 → 小导航（设定不写「本节完」）
  readingEnd(a, prevId, nextId) {
    // 设定是词条，不是连载：不给上一篇/下一篇，也不给「继续阅读」卡片，
    // 否则锁定的词条会从这些入口被翻开（列表页那里是灰的、点不动）。
    if (a.category === 'settings') {
      // 设定是词条：不给上下篇、不给继续阅读卡，也不给末尾的「目录」
      // （标题下面已经有一枚「目录」按钮，短词条再来一枚很怪）
      return '';
    }
    const next = this.findAnywhere(nextId);
    const prev = this.findAnywhere(prevId);
    const endMark = a.category === 'settings' ? '' : '<p class="reading-end-mark">— 本节完 —</p>';
    const nextSub = next ? (next.category === 'main' ? ('第 ' + next.section_no + ' 节') : (next.category === 'personal' ? '个人章' : '设定')) : '';
    const card = next ? `<a class="read-next" href="#/read/${next.id}">
        <span class="read-next-side">
          <i>${esc(nextSub)}</i>
          <b>${esc(next.section_title || next.title || '下一篇')}</b>
        </span>
        <span class="read-next-go">${a.category === 'main' ? '继续读 →' : '查看 →'}</span>
      </a>` : '<p class="read-next-none">这一篇已经是最后一篇了。</p>';
    return `<div class="reading-end">
          ${endMark}
          ${card}
          <div class="reading-nav">
            ${prev ? `<a class="btn btn-small btn-ghost" href="#/read/${prev.id}">← 上一篇</a>` : '<span class="reading-nav-hole"></span>'}
            <button class="btn btn-small btn-ghost" id="openTocEnd" type="button">目录</button>
          </div>
        </div>
        <p class="reading-foot-meta">${esc(this.cardMeta(a))}</p>`;
  },

  openToc(a) {
    let box = document.getElementById('tocDrawer');
    if (!box) {
      box = document.createElement('div');
      box.id = 'tocDrawer';
      box.className = 'toc';
      document.body.appendChild(box);
    }
    const data = this.tocData(a);
    box.innerHTML = `<div class="toc-mask" data-toc-close></div>
      <aside class="toc-panel" role="dialog" aria-label="本章目录">
        <header class="toc-head">
          <b class="toc-title">${esc(data.title)}</b>
          <a class="toc-all" href="${data.href}">全部 →</a>
          <button class="toc-x" type="button" data-toc-close aria-label="关闭">✕</button>
        </header>
        <ol class="toc-list">${data.items.map(it => (it.locked && !it.current)
          ? `<li class="is-locked" aria-disabled="true">
            <span>
              <i>${esc(it.label)}</i>
              <b>${esc(it.title || '')}</b>
              <em class="toc-lock">未解锁</em>
            </span></li>`
          : `<li class="${it.current ? 'is-on' : ''}">
          <a href="#/read/${it.id}">
            <i>${esc(it.label)}</i>
            <b>${esc(it.title || '')}</b>
            ${it.read ? '<s title="读过">✓</s>' : ''}
            ${it.current ? '<em>在读</em>' : ''}
          </a></li>`).join('')}</ol>
      </aside>`;
    // 强制 reflow 再加 on，保证过渡能跑
    void box.offsetWidth;
    box.classList.add('on');
    document.body.classList.add('toc-open');
    const cur = box.querySelector('.toc-list .is-on');
    if (cur) cur.scrollIntoView({ block: 'center' });
    box.querySelectorAll('[data-toc-close]').forEach(el => { el.onclick = () => this.closeToc(); });
    box.querySelectorAll('.toc-list a').forEach(el => { el.onclick = () => this.closeToc(); });
    this._tocEsc = (e) => { if (e.key === 'Escape') this.closeToc(); };
    document.addEventListener('keydown', this._tocEsc);
  },

  closeToc() {
    const box = document.getElementById('tocDrawer');
    if (box) box.classList.remove('on');
    document.body.classList.remove('toc-open');
    if (this._tocEsc) { document.removeEventListener('keydown', this._tocEsc); this._tocEsc = null; }
  },

  async renderRead(id) {
    // 直接深链进来时目录还是空的，和正文并行加载，这样上下篇按钮不会消失
    const [article] = await Promise.all([
      this.articleGet(id),
      this.ensureMenu().catch(() => null),
    ]);
    if (!article) return `<div class="page">${this.topbar()}<div class="notfound">文章不存在。</div></div>`;

    // 上下篇用前端已缓存的目录计算，不额外请求数据库
    let prev_id = null, next_id = null;
    const m = this.state.menu;
    if (m && article.category === 'settings') {
      // 设定是词条，不给上下篇（否则键盘 ← → 与左右滑动会绕过锁定）
    } else if (m) {
      if (article.category === 'main') {
        const all = [];
        m.main.forEach(ch => all.push(...(ch.sections || [])));
        const i = all.findIndex(x => x.id === article.id);
        if (i > 0) prev_id = all[i - 1].id;
        if (i > -1 && i < all.length - 1) next_id = all[i + 1].id;
      } else {
        const list = article.category === 'personal' ? m.personal : m.settings;
        const i = list.findIndex(x => x.id === article.id);
        if (i > 0) prev_id = list[i - 1].id;
        if (i > -1 && i < list.length - 1) next_id = list[i + 1].id;
      }
    }

    const heading = article.category === 'main' ? article.section_title : article.title;
    // 词条别名：正文里已经写到的不再重复显示（有的卡片自己在正文里写了罗马音）
    const aliases = article.category === 'settings'
      ? settingAliasList(article).filter((a) => String(article.content || '').indexOf(a) < 0)
      : [];
    // 正文字数（去掉标签和空白），阅读页显示"约 N 字"
    const plainLen = String(article.content || '').replace(/<[^>]+>/g, '').replace(/\s+/g, '').length;
    // 正文末尾那行「更新时间 · 字数 · 留言数」用这一份（列表页从 2026-11-20 起不显示了）
    article.chars = plainLen;
    const menuRow = this.findAnywhere(article.id);
    article.comment_count = Number((menuRow && menuRow.comment_count) || article.comment_count || 0);
    // 进正文就算读过了（书架上的「已读」标记靠这个）
    this.markRead(article.id);
    this.pageTitle = heading + ' · 白日梦咖啡馆';
    this.rememberRead(article);
    this._readArticle = article;
    // 正文已经出来了，空闲时把「上一篇 / 下一篇」也先拉好，点过去就不用再等
    if (next_id || prev_id) {
      const warm = () => { if (next_id) this.prefetchArticle(next_id); if (prev_id) this.prefetchArticle(prev_id); };
      if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 1200 }); else setTimeout(warm, 400);
    }

    return `
    <div class="page">
      ${this.topbar()}
      <div class="read-tools-float" role="group" aria-label="阅读工具">
        <button class="btn btn-small btn-ghost" id="openReadSet" title="字号 / 行距 / 配色">阅读设置</button>
        <button class="btn btn-small btn-ghost" id="openToc" title="本章目录">目录</button>
      </div>
      <div class="breadcrumb">${this.catCrumb(article)}</div>
      <article class="reading reading-cat-${article.category}" data-id="${article.id}" data-chars="${plainLen}" data-prev="${prev_id || ''}" data-next="${next_id || ''}">
        <header class="reading-head">
          <h1>${esc(heading)}</h1>
          <div class="reading-divider"><span>❧</span></div>
          ${aliases.length
            ? `<p class="reading-alias" aria-label="别名">${aliases.map((a) => `<span>${esc(a)}</span>`).join('')}</p>`
            : ''}
        </header>
        ${this.wikiBackBar(article)}
        <div class="reading-content">${article.content}</div>
        ${this.readingEnd(article, prev_id, next_id)}
      </article>

      <section class="comments">
        <h2 class="comments-title">留言 <span class="comments-count" id="commentCount">…</span></h2>
        ${this.commentForm(article.id)}
        <div class="comments-list" id="commentList" data-article="${article.id}">
          <p class="comments-empty">留言加载中……</p>
        </div>
        <div class="comments-more-wrap" id="commentMoreWrap"></div>
      </section>
    </div>`;
  },

  // 文章留言谁能删：本人或管理员。这里只决定按钮显不显示，
  // 真正的权限由后端 DELETE /api/article/:id/comments/:cid 再判一次。
  canDeleteComment(c) {
    const u = this.state.user;
    if (!u || !c) return false;
    return u.role === 'admin' || c.user_id === u.id;
  },

  commentHtml(c) {
    return `
      <div class="comment" data-id="${c.id}">
        ${this.avatarHtml({ username: c.username, avatar: c.avatar }, 36)}
        <div class="comment-body">
          <div class="comment-head">
            <span class="comment-name">${esc(c.username)}</span>
            <span class="comment-time">${esc(formatTime(c.created_at))}</span>
            ${this.canDeleteComment(c) ? `<button type="button" class="comment-del" data-cid="${c.id}" title="删掉这条留言">删除</button>` : ''}
          </div>
          <div class="comment-content">${esc(c.content)}</div>
        </div>
      </div>`;
  },

  async loadCommentsAsync(articleId, listEl) {
    try {
      const data = await API.get('/api/article/' + articleId + '/comments?limit=20');
      const items = (data && data.items) || [];
      const countEl = document.getElementById('commentCount');
      if (countEl) countEl.textContent = (data && typeof data.total === 'number') ? data.total : items.length;
      // 正文末尾那行也带着「N 条留言」，增删留言后一起更新
      const metaEl = document.querySelector('.reading-foot-meta');
      if (metaEl && data && typeof data.total === 'number') {
        metaEl.textContent = metaEl.textContent.replace(/\d+ 条留言\s*$/, data.total + ' 条留言');
      }
      listEl.innerHTML = items.length === 0
        ? '<p class="comments-empty">还没有留言，来占个位置吧。</p>'
        : items.map(c => this.commentHtml(c)).join('');
      const wrap = document.getElementById('commentMoreWrap');
      if (wrap) {
        wrap.innerHTML = (data && data.has_more)
          ? '<button class="btn btn-small btn-ghost" id="loadMoreComments">加载更早的留言</button>'
          : '';
      }
    } catch (e) {
      listEl.innerHTML = '<p class="comments-empty">留言加载失败，请刷新重试。</p>';
    }
  },

  async loadMoreComments(btn) {
    const listEl = document.getElementById('commentList');
    if (!listEl) return;
    const first = listEl.querySelector('.comment');
    const before = first ? first.dataset.id : '';
    btn.disabled = true;
    btn.textContent = '加载中…';
    try {
      const data = await API.get('/api/article/' + listEl.dataset.article + '/comments?limit=20&before=' + encodeURIComponent(before));
      const items = (data && data.items) || [];
      if (items.length) listEl.insertAdjacentHTML('afterbegin', items.map(c => this.commentHtml(c)).join(''));
      if (data && data.has_more) {
        btn.disabled = false;
        btn.textContent = '加载更早的留言';
      } else {
        btn.remove();
      }
    } catch (e) {
      btn.disabled = false;
      btn.textContent = '加载失败，点击重试';
    }
  },

  commentForm(articleId) {
    const u = this.state.user;
    if (!u) return `<div class="comment-login-tip">请 <a href="#/login">登录</a> 后留言。</div>`;
    return `
    <form class="comment-form" data-article="${articleId}">
      <div class="comment-form-head">${this.avatarHtml(u, 36)}<span>以「${esc((u && u.username) || '朋友')}」的身份留言</span></div>
      <textarea name="content" placeholder="写下你的感受……" rows="3" maxlength="2000" required></textarea>
      <div class="comment-form-foot"><button class="btn btn-small btn-primary" type="submit">发布留言</button></div>
    </form>`;
  },

  /* ---------- 9. 个人中心 ---------- */
  /* 「我的」：一张名片 + 收起来的头像设置 + 一点属于读者的记录。
     头像是一年改一次的事，不该常驻占据整页，所以默认只看得到按钮；
     游戏成绩来自现成的接口，取不到就整块不显示（不让它拖累页面）。 */
  /* 「我的」：一张名片 + 收起来的头像设置 + 游戏成绩。
     全部内容都在同一张卡片里；头像是一年改一次的事，默认只露出一个按钮。
     成绩来自现成的两个榜接口（只有前五），取不到就写「暂无」。 */
  async renderProfile() {
    const u = this.state.user;
    if (!u) { location.hash = '#/login'; setTimeout(() => this.route(), 0); return ''; }
    this.pageTitle = '个人中心 · 白日梦咖啡馆';

    let myRanks = [];
    let myRank = null;   // 幻梦牌段位（服务端为准；没打过也返回 0 分，所以基本总是有）
    try {
      const [mem, num, rankRes] = await Promise.all([
        this.getCached('/api/games/scores?game=memory'),
        this.getCached('/api/games/scores?game=number'),
        this.getCached('/api/games/rank').catch(() => null),
      ]);
      if (rankRes && typeof rankRes.rating === 'number') myRank = rankRes;
      const pick = (label, res) => {
        const d = res && res.data ? res.data : res;
        const arr = Array.isArray(d) ? d : ((d && (d.tops || d.items || d.scores)) || []);
        const i = arr.findIndex(x => String(x.user_id) === String(u.id) || String(x.username) === String(u.username));
        if (i >= 0) myRanks.push({ label: label, rank: i + 1, score: Number(arr[i].score) || 0 });
      };
      pick('记忆翻牌', mem);
      pick('猜数字', num);
    } catch (e) { myRanks = []; }

    return `
    <div class="page">
      ${this.topbar()}
      <div class="profile-card">
        <div class="profile-avatar">${this.avatarHtml(u, 96)}</div>
        <h2>${esc(u.username)}</h2>
        <p class="profile-line">${u.role === 'admin' ? '管理员' : '普通会员'} · 加入于 ${esc(formatTime(u.created_at))}</p>
        <button type="button" class="btn btn-small btn-ghost" id="avatarToggle">更换头像</button>

        <div class="profile-avatar-edit" id="avatarEditor" hidden>
          <div class="avatar-edit-row">
            <input type="text" id="avatarUrl" placeholder="粘贴图片链接（https://…）" value="${esc(u.avatar && u.avatar.startsWith('http') ? u.avatar : '')}">
          </div>
          <div class="avatar-edit-row">
            <label class="btn btn-small btn-ghost btn-file">选择本地图片<input type="file" id="avatarFile" accept="image/*" hidden></label>
          </div>
          <div class="avatar-edit-row">
            <button class="btn btn-small btn-primary" id="saveAvatar">保存</button>
            ${u.avatar ? `<button class="btn btn-small btn-ghost" id="clearAvatar">恢复默认</button>` : ''}
          </div>
          <div class="avatar-preview"><span id="avatarPreview">${this.avatarHtml(u, 56)}</span></div>
        </div>

        <section class="profile-ranks">
          <h3>游戏成绩</h3>
          ${myRank ? `
            <div class="profile-rank-row profile-rank-tier">
              <span class="profile-rank-game">幻梦牌 · 段位</span>
              <span class="profile-rank-no">${esc(myRank.tier || '浅眠初客')}</span>
              <b>${Number(myRank.rating) || 0} 分</b>
            </div>` : ''}
          ${myRanks.length ? myRanks.map(r => `
            <div class="profile-rank-row">
              <span class="profile-rank-game">${esc(r.label)}</span>
              <span class="profile-rank-no">${r.rank === 1 ? '👑' : '第 ' + r.rank + ' 名'}</span>
              <b>${r.score}</b>
            </div>`).join('') : (myRank ? '' : `
            <p class="profile-rank-none">暂无</p>
            <p class="profile-rank-tip">进了某个游戏排行榜的前五名，成绩就会显示在这里。</p>`)}
        </section>

        <div class="profile-actions">
          ${u.role === 'admin' ? `<a class="btn btn-ghost" href="#/admin/articles">进入后台</a>` : ''}
          <button class="btn btn-ghost profile-logout" id="logoutBtn">退出登录</button>
        </div>
      </div>
    </div>`;
  },
  /* ---------- 10. 管理后台 ---------- */
  adminNav(active) {
    return `<div class="admin-nav">
      <div class="admin-nav-tabs">
        <a class="${active === 'articles' ? 'active' : ''}" href="#/admin/articles">文章管理</a>
        <a class="${active === 'users' ? 'active' : ''}" href="#/admin/users">用户管理</a>
        <a class="${active === 'music' ? 'active' : ''}" href="#/admin/music">八音盒</a>
        <a class="${active === 'links' ? 'active' : ''}" href="#/admin/links">友链</a>
        <a class="${active === 'characters' ? 'active' : ''}" href="#/admin/characters">角色卡</a>
      </div>
      <div class="admin-nav-tools">
        <a class="admin-export" href="/api/admin/export/zip" download>导出全部（ZIP）</a>
        <a class="admin-export" href="/api/admin/export?format=json" download>备份 JSON</a>
      </div>
    </div>`;
  },

  /* 管理页的接口缓存：30 秒内重复进同一个页面不再等接口，回退回来是瞬开。
     改完数据要记得 apiForget，否则会看到旧列表。 */
  apiCachedGet(url, ttl = 30000) {
    if (!this._apiCache) this._apiCache = new Map();
    const hit = this._apiCache.get(url);
    if (hit && Date.now() - hit.t < ttl) return hit.v;
    return null;
  },

  async apiFetch(url) {
    if (!this._apiCache) this._apiCache = new Map();
    const v = await API.get(url);
    this._apiCache.set(url, { t: Date.now(), v });
    return v;
  },

  apiForget(url) {
    if (this._apiCache) this._apiCache.delete(url);
    if (this._pre) delete this._pre[url];   // 预取/页面缓存也要失效，否则改完立刻回看还是旧内容
  },

  /* 骨架行：接口还没回来时先把版式占住，页面不会是一片空白 */
  adminSkelRows(n = 6) {
    let out = '';
    for (let i = 0; i < n; i++) out += '<li class="admin-skel" aria-hidden="true"><span></span><span></span><span></span></li>';
    return out;
  },

  async hydrateArticles() {
    try {
      const rows = await this.apiFetch('/api/admin/articles');
      this._adminAll = Array.isArray(rows) ? rows : [];
    } catch (e) { this._adminAll = this._adminAll || []; }
    this._adminStale = false;
    if (document.getElementById('adminList')) this.refreshAdminList();
  },

  async hydrateUsers() {
    try {
      const rows = await this.apiFetch('/api/admin/users');
      this._usersAll = Array.isArray(rows) ? rows : [];
    } catch (e) { this._usersAll = this._usersAll || []; }
    this._userStale = false;
    if (document.getElementById('userList')) this.refreshUserList();
  },

  async renderAdminArticles() {
    const u = this.state.user;
    if (!u || u.role !== 'admin') { location.hash = '#/menu'; return ''; }
    this.pageTitle = '文章管理 · 白日梦咖啡馆';
    const cached = this.apiCachedGet('/api/admin/articles');
    this._adminAll = Array.isArray(cached) ? cached : [];
    this._adminStale = !cached;
    this._adminFilter = Object.assign({ q: '', cat: 'all', ch: 'all', sort: 'order' }, this._adminFilter || {});
    if (this._adminFilter.cat !== 'main') this._adminFilter.ch = 'all';
    return `
    <div class="page admin-page">
      ${this.topbar()}
      ${this.adminNav('articles')}
      <div class="admin-shell">
        <header class="admin-title">
          <div>
            <h2>文章管理</h2>
            <p class="admin-sub" id="adminStats">${this._adminStale ? '<span class="admin-loading">正在读取文章列表…</span>' : this.adminStatsHtml()}</p>
          </div>
          <div class="admin-title-actions">
            <a class="btn btn-small btn-primary" href="#/admin/new">＋ 新增文章</a>
          </div>
        </header>
        <div class="admin-bar" id="adminBar">
          <label class="admin-search">
            <span class="admin-search-ico" aria-hidden="true"></span>
            <input type="search" id="adminSearch" placeholder="搜索标题、节名或 ID" autocomplete="off" value="${esc(this._adminFilter.q)}">
          </label>
          <div class="admin-tabs" id="adminTabs" role="tablist">${this.adminTabsHtml()}</div>
          <div class="admin-bar-tail">
            <div class="admin-ch" id="adminChWrap">${this.adminChHtml()}</div>
            <label class="admin-sort" title="排序方式">
              <select id="adminSort">${this.adminSortHtml()}</select>
            </label>
          </div>
        </div>
        ${this.adminFilterBar()}
        <div class="admin-list${this._adminStale ? ' is-loading' : ''}" id="adminList" aria-live="polite" aria-busy="${this._adminStale ? 'true' : 'false'}">${this._adminStale ? this.adminSkelRows(7) : this.adminRowsHtml()}</div>
      </div>
    </div>`;
  },

  /* 顶部那行统计：总数 / 主线几章几节 / 个人章 / 设定，筛选时补一条「当前显示」 */
  adminStatsHtml() {
    const all = this._adminAll || [];
    const n = (c) => all.filter((a) => a.category === c).length;
    const mainN = n('main');
    const chapters = new Set(all.filter((a) => a.category === 'main').map((a) => a.chapter_no)).size;
    const shown = this.adminFiltered().length;
    const bits = ['共 <b>' + all.length + '</b> 篇'];
    if (mainN) bits.push('主线 <b>' + chapters + '</b> 章 <b>' + mainN + '</b> 节');
    bits.push('个人章 <b>' + n('personal') + '</b>');
    bits.push('设定 <b>' + n('settings') + '</b>');
    if (shown !== all.length) bits.push('当前显示 <b>' + shown + '</b> 篇');
    return bits.join(' · ');
  },

  adminTabsHtml() {
    const f = this._adminFilter || {};
    const all = this._adminAll || [];
    const count = (c) => (c === 'all' ? all.length : all.filter((a) => a.category === c).length);
    const tabs = [['all', '全部'], ['main', '主线'], ['personal', '个人章'], ['settings', '设定']];
    const stale = !!this._adminStale;
    return tabs.map(([k, label]) =>
      `<button type="button" role="tab" data-cat="${k}" class="${f.cat === k ? 'on' : ''} ${stale ? 'is-pending' : ''}" aria-selected="${f.cat === k}">${label}<b>${stale ? '·' : count(k)}</b></button>`
    ).join('');
  },

  /* 只在「主线」页签下出现的章节下拉 */
  adminChHtml() {
    const f = this._adminFilter || {};
    if (f.cat !== 'main') return '';
    const seen = {};
    const chs = [];
    (this._adminAll || []).forEach((a) => {
      if (a.category !== 'main') return;
      const k = String(a.chapter_no);
      if (seen[k]) return;
      seen[k] = 1;
      chs.push({ no: a.chapter_no, title: a.chapter_title || '' });
    });
    chs.sort((x, y) => x.no - y.no);
    return `<label>章
      <select id="adminChFilter">
        <option value="all" ${f.ch === 'all' ? 'selected' : ''}>全部</option>
        ${chs.map((c) => `<option value="${c.no}" ${String(f.ch) === String(c.no) ? 'selected' : ''}>${c.no === 0 ? '序章' : '第 ' + c.no + ' 章'}${c.title ? ' · ' + esc(c.title) : ''}</option>`).join('')}
      </select>
    </label>`;
  },

  adminSortHtml() {
    const cur = (this._adminFilter || {}).sort || 'updated';
    return [['order', '阅读顺序'], ['updated', '最近更新'], ['created', '最近创建'], ['id', '按 ID'], ['title', '按标题']]
      .map(([k, label]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${label}</option>`).join('');
  },

  adminFilterBar() {
    const f = this._adminFilter || {};
    const chips = [];
    const catName = { main: '主线', personal: '个人章', settings: '设定' };
    if (f.cat && f.cat !== 'all') chips.push(catName[f.cat] || f.cat);
    if (f.cat === 'main' && f.ch && f.ch !== 'all') {
      const a = (this._adminAll || []).find((x) => x.category === 'main' && String(x.chapter_no) === String(f.ch));
      chips.push(a ? (Number(a.chapter_no) === 0 ? '序章' : '第 ' + a.chapter_no + ' 章') + ' · ' + (a.chapter_title || '') : '第 ' + f.ch + ' 章');
    }
    if (f.q) chips.push('「' + f.q + '」');
    if (!chips.length) return '';
    return `
      <div class="admin-active">
        <span class="admin-active-lead">当前筛选</span>
        ${chips.map((c) => `<b class="admin-active-chip">${esc(c)}</b>`).join('<i>›</i>')}
        <button type="button" class="admin-act admin-act-strong" data-action="clear-admin-filter">清除筛选</button>
      </div>`;
  },

  syncFilterBar() {
    const html = this.adminFilterBar();
    const prev = document.querySelector('.admin-active');
    if (html) {
      if (prev) prev.outerHTML = html;
      else {
        const l = document.getElementById('adminList');
        if (l) l.insertAdjacentHTML('beforebegin', html);
      }
    } else if (prev) prev.remove();
  },

  adminFiltered() {
    const f = this._adminFilter || {};
    const q = String(f.q || '').trim().toLowerCase();
    let list = (this._adminAll || []).slice();
    if (f.cat && f.cat !== 'all') list = list.filter((a) => a.category === f.cat);
    if (f.cat === 'main' && f.ch && f.ch !== 'all') list = list.filter((a) => String(a.chapter_no) === String(f.ch));
    if (q) {
      list = list.filter((a) => {
        const hay = [a.id, a.title, a.section_title, a.chapter_title].filter(Boolean).join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }
    const by = f.sort || 'order';
    if (by !== 'order') list.sort((x, y) => {
      if (by === 'id') return x.id - y.id;
      if (by === 'title') return String(x.section_title || x.title || '').localeCompare(String(y.section_title || y.title || ''), 'zh');
      const kx = by === 'created' ? x.created_at : x.updated_at;
      const ky = by === 'created' ? y.created_at : y.updated_at;
      return String(ky || '').localeCompare(String(kx || ''));
    });
    return list;
  },

  adminRowsHtml() {
    const list = this.adminFiltered();
    const all = this._adminAll || [];
    if (!list.length) {
      return `<div class="admin-empty">
        <p class="admin-empty-title">${all.length ? '没有符合条件的文章' : '还没有文章'}</p>
        <p class="admin-empty-hint">${all.length ? '换个关键词，或者点上面的「全部」看全量。' : '点右上角「＋ 新增文章」发布第一篇吧。'}</p>
        ${all.length ? '<button class="btn btn-small btn-ghost" type="button" data-action="clear-admin-filter">清除筛选</button>' : ''}
      </div>`;
    }
    const main = list.filter((a) => a.category === 'main');
    const personal = list.filter((a) => a.category === 'personal');
    const settings = list.filter((a) => a.category === 'settings');
    let html = '';
    if (main.length) {
      const groups = [];
      const index = {};
      main.forEach((a) => {
        const k = String(a.chapter_no);
        if (!index[k]) { index[k] = { no: a.chapter_no, title: a.chapter_title || '', items: [] }; groups.push(index[k]); }
        if (!index[k].title && a.chapter_title) index[k].title = a.chapter_title;
        index[k].items.push(a);
      });
      groups.sort((x, y) => x.no - y.no);
      html += groups.map((g) => `
        <section class="admin-group">
          <header class="admin-group-head">
            <span class="admin-group-title">${g.no === 0 ? '序章' : '第 ' + g.no + ' 章'}${g.title ? ' · ' + esc(g.title) : ''}</span>
            <span class="admin-group-count">${g.items.length} 节</span>
          </header>
          <ul class="admin-rows">${g.items.map((a) => this.adminRowHtml(a)).join('')}</ul>
        </section>`).join('');
    }
    if (personal.length) html += this.adminFlatGroup('个人章', personal);
    if (settings.length) html += this.adminFlatGroup('设定', settings);
    return html;
  },

  adminFlatGroup(title, list) {
    return `<section class="admin-group">
      <header class="admin-group-head"><span class="admin-group-title">${title}</span><span class="admin-group-count">${list.length} 篇</span></header>
      <ul class="admin-rows">${list.map((a) => this.adminRowHtml(a)).join('')}</ul>
    </section>`;
  },

  adminRowHtml(a) {
    const isMain = a.category === 'main';
    const no = isMain ? String(a.section_no == null ? '' : a.section_no).padStart(2, '0') : '';
    const title = isMain ? (a.section_title || '（未命名这一节）') : (a.title || '（未命名）');
    const sub = isMain ? '' : (a.summary || '');
    const len = a.src_len ? Number(a.src_len).toLocaleString('en-US') + ' 字' : '';
    const meta = [len, formatTime(a.updated_at)].filter(Boolean).join(' · ');
    const tag = isMain ? '' : `<span class="tag tag-${a.category}">${a.category === 'personal' ? '个人章' : '设定'}</span>`;
    return `<li class="admin-row" data-id="${a.id}">
      <span class="admin-row-no">${no || '·'}</span>
      <div class="admin-row-main">
        <div class="admin-row-line">
          <b class="admin-row-title">${esc(title)}</b>
          ${tag}
        </div>
        ${sub ? `<p class="admin-row-sum">${esc(sub)}</p>` : ''}
        <span class="admin-row-meta">${esc(meta || '—')}</span>
      </div>
      <div class="admin-row-actions">
        <a class="admin-act" href="#/read/${a.id}" target="_blank" rel="noopener" title="在新标签打开读者视角">预览</a>
        <button class="admin-act" type="button" data-action="copy-article" data-id="${a.id}" title="复制这篇文章的链接">复制</button>
        <a class="admin-act" href="/api/admin/export/txt/${a.id}" download title="导出为 txt">导出</a>
        <a class="admin-act admin-act-strong" href="#/admin/edit/${a.id}">编辑</a>
        <button class="admin-act admin-act-danger" type="button" data-action="delete-article" data-id="${a.id}">删除</button>
      </div>
    </li>`;
  },

  /* 只重画列表区，不动输入框 —— 否则搜索到一半焦点就丢了 */
  refreshAdminList() {
    this.syncFilterBar();
    const list = document.getElementById('adminList');
    if (list) list.innerHTML = this.adminRowsHtml();
    const stats = document.getElementById('adminStats');
    if (stats) stats.innerHTML = this.adminStatsHtml();
    const tabs = document.getElementById('adminTabs');
    if (tabs) tabs.innerHTML = this.adminTabsHtml();
    const chWrap = document.getElementById('adminChWrap');
    if (chWrap) chWrap.innerHTML = this.adminChHtml();
  },

  initEditorChrome() {
    // 工具栏到底有几种插入：按实际按钮数写，加了按钮不用再手改文案
    const actHint = document.getElementById('actHint');
    if (actHint) actHint.textContent = document.querySelectorAll('#adminForm [data-act]').length + ' 种插入';
    const bar = document.getElementById('editorToolbar');
    const more = document.getElementById('wsMore');
    const grip = document.getElementById('wsGrip');
    const work = document.getElementById('wsWork');
    const pane = document.getElementById('wsPane');
    /* 「更多」是一层抽屉：常驻按钮只留一行，其余按格式 / 结构 / 对白 / 纸面 / 氛围 / 链接分组。
       面板用 position:fixed（.ws 是 overflow:hidden，放里面会被裁掉），
       所以打开时按工具栏的 rect 定位，滚动与改窗口时重新贴上去。 */
    if (bar && more) {
      const panel = document.getElementById('wsMorePanel');
      const place = () => {
        if (!panel || panel.hidden) return;
        const r = bar.getBoundingClientRect();
        // 手机上一行放不下几组，干脆铺成整屏浮层：宽度拉满，从顶上排，能一次看完七组
        const narrow = window.innerWidth < 640;
        const w = narrow ? window.innerWidth - 16 : Math.min(620, Math.max(280, r.width - 16));
        panel.style.width = w + 'px';
        panel.style.left = (narrow ? 8 : Math.max(8, Math.min(r.left + 8, window.innerWidth - w - 8))) + 'px';
        // 先按"塞得下多少"算：下面放不下、上面放得下时翻到工具栏上方（下拉菜单的常见做法）
        const gap = narrow ? 8 : 6;
        const roomBelow = window.innerHeight - (r.bottom + gap) - (narrow ? 16 : 12);
        const roomAbove = r.top - gap - 12;
        const want = Math.min(panel.scrollHeight || 320, 420);
        const flip = narrow ? false : (roomBelow < want && roomAbove > roomBelow);
        let top;
        if (narrow) {
          top = 8;
        } else if (flip) {
          top = Math.max(8, r.top - gap - Math.min(panel.scrollHeight || 320, roomAbove));
        } else {
          top = Math.max(8, r.bottom + gap);
        }
        panel.style.top = top + 'px';
        // 屏幕矮的时候别让浮层顶出可视区：按剩余高度收短，内部自己滚
        const room = flip ? (r.top - gap - top) : (window.innerHeight - top - (narrow ? 16 : 12));
        panel.style.maxHeight = Math.max(180, room) + 'px';
      };
      const setOpen = (open) => {
        if (!panel) return;
        panel.hidden = !open;
        more.classList.toggle('is-on', open);
        more.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) place();
      };
      App.wsMorePlace = place;
      more.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setOpen(!!panel && panel.hidden);
      });
      if (panel && !App.wsMoreBound) {
        App.wsMoreBound = true;
        const close = () => {
          const p = document.getElementById('wsMorePanel');
          if (!p || p.hidden) return;
          p.hidden = true;
          const b = document.getElementById('wsMore');
          if (b) { b.classList.remove('is-on'); b.setAttribute('aria-expanded', 'false'); }
        };
        document.addEventListener('click', (ev) => {
          const p = document.getElementById('wsMorePanel');
          const b = document.getElementById('wsMore');
          if (!p || p.hidden) return;
          if (p.contains(ev.target) || (b && b.contains(ev.target))) return;
          close();
        });
        document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
        window.addEventListener('resize', () => { if (App.wsMorePlace) App.wsMorePlace(); });
        window.addEventListener('scroll', () => { if (App.wsMorePlace) App.wsMorePlace(); }, true);
      }
    }
    if (grip && pane && work) {
      let dragging = false;
      let startX = 0;
      let startW = 0;
      const clamp = (w) => Math.max(240, Math.min(w, Math.max(280, work.clientWidth - 340)));
      try {
        const saved = Number(localStorage.getItem('daydream-preview-w'));
        if (saved > 0) work.style.setProperty('--ws-prev', clamp(saved) + 'px');
      } catch (e) {}
      grip.addEventListener('pointerdown', (e) => {
        dragging = true;
        startX = e.clientX;
        startW = pane.getBoundingClientRect().width;
        grip.setPointerCapture(e.pointerId);
        document.body.style.cursor = 'col-resize';
        e.preventDefault();
      });
      grip.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const w = clamp(startW - (e.clientX - startX));
        work.style.setProperty('--ws-prev', w + 'px');
      });
      const stop = () => {
        if (!dragging) return;
        dragging = false;
        document.body.style.cursor = '';
        try { localStorage.setItem('daydream-preview-w', String(Math.round(pane.getBoundingClientRect().width))); } catch (e) {}
      };
      grip.addEventListener('pointerup', stop);
      grip.addEventListener('pointercancel', stop);
    }

    /* 分类分段按钮 */
    const catSeg = document.getElementById('catSeg');
    if (catSeg) {
      catSeg.addEventListener('click', (ev) => {
        const b = ev.target.closest('.cat-seg-btn');
        if (!b) return;
        this.syncEditorFields(b.dataset.cat);
        if (this.docImport) {
          this.applyDocToForm(this.docImport);
          this.renderDocSummary();
          this.updateParaHint();
        }
      });
    }

    /* 节号步进器 */
    document.querySelectorAll('.step-btn[data-step]').forEach((b) => {
      b.addEventListener('click', () => {
        const box = document.getElementById('sectionNo');
        if (!box) return;
        const cur = parseInt(box.value, 10);
        const d = parseInt(b.dataset.step, 10) || 0;
        box.value = Math.max(1, (Number.isFinite(cur) && cur > 0 ? cur : 0) + d);
        if (this._refreshInfo) this._refreshInfo();
      });
    });

    /* 章：从现有章节里选，允许新开一章 */
    const chSel = document.getElementById('chapterPick');
    if (chSel) {
      this.fillChapterOptions(chSel);
      chSel.addEventListener('change', () => {
        const newRow = document.getElementById('newChapterRow');
        if (chSel.value === '__new') {
          if (newRow) newRow.hidden = false;
          const ni = document.getElementById('newChapterNo');
          if (ni) { ni.value = ''; ni.focus(); }
          return;
        }
        if (newRow) newRow.hidden = true;
        const ch = (this._chapters || []).find((c) => String(c.chapter_no) === String(chSel.value));
        const ct = document.querySelector('#adminForm [name="chapter_title"]');
        if (ct && ch && !ct.value) ct.value = ch.chapter_title || '';
        const sn = document.getElementById('sectionNo');
        if (sn && !sn.value && this.state.menu) sn.value = this.nextSectionNo(chSel.value, this.state.menu);
        if (this._refreshInfo) this._refreshInfo();
      });
      const newNo = document.getElementById('newChapterNo');
      if (newNo) {
        newNo.addEventListener('input', () => {
          const n = parseInt(newNo.value, 10);
          if (!Number.isFinite(n) || n < 0) return;
          this.setChapterNo(chSel, n, true);
          if (this._refreshInfo) this._refreshInfo();
        });
      }
    }

    /* 卡片简介字数 */
    const sumBox = document.getElementById('cardSummary');
    const sumCount = document.getElementById('sumCount');
    if (sumBox && sumCount) {
      const upd = () => { sumCount.textContent = sumBox.value.length + ' / 300'; };
      sumBox.addEventListener('input', upd);
      upd();
    }

    /* 进页面先按当前分类把字段摆正 */
    const catEl = document.getElementById('articleCategory');
    if (catEl) this.syncEditorFields(catEl.value);
  },

  /* 分类联动：主线要章 / 节，其它分类要标题，设定还要类型与标签。
     分段按钮、深链（#/admin/new?setting=X）、导入识别都走这一个口子。 */
  syncEditorFields(cat) {
    const form = document.getElementById('adminForm');
    const hidden = document.getElementById('articleCategory');
    let v = cat;
    if (!v) v = hidden ? hidden.value : 'main';
    if (hidden) hidden.value = v;
    const show = (id, on) => { const el = document.getElementById(id); if (el) el.hidden = !on; };
    show('mainFields', v === 'main');
    show('sectionFields', v === 'main');
    show('settingFields', v === 'settings');
    show('charFields', v === 'personal');
    show('secTitleRow', v === 'main');
    show('titleRow', v !== 'main');
    document.querySelectorAll('#catSeg .cat-seg-btn').forEach((b) => {
      const on = b.dataset.cat === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const note = document.getElementById('catNote');
    if (note) note.textContent = v === 'main' ? '按章分节' : (v === 'personal' ? '按角色归档' : '词条');
    const tnote = document.getElementById('titleNote');
    if (tnote) tnote.textContent = v === 'main' ? '节 · 篇' : '篇名';


    const sub = document.getElementById('edSub');
    if (sub) {
      if (v === 'main') {
        const cn = form && form.chapter_no ? String(form.chapter_no.value) : '';
        const sn = form && form.section_no ? String(form.section_no.value) : '';
        sub.textContent = '主线' + (cn !== '' && sn !== '' ? ' · 第 ' + cn + ' 章 · 第 ' + sn + ' 节' : '');
      } else {
        sub.textContent = v === 'personal' ? '个人章' : '设定词条';
      }
    }
    if (form) form.dataset.cat = v;
    if (form && form.isConnected && this._refreshInfo) this._refreshInfo();
  },

  // 章下拉：用目录里的现有章节，末尾永远留一个「新的一章」
  async fillChapterOptions(sel) {
    if (!sel) return;
    const keep = sel.value;
    let menu = this.state.menu;
    if (!menu) { try { menu = await this.ensureMenu(false); } catch (e) { menu = null; } }
    const chs = ((menu && menu.main) || []).slice().sort((x, y) => Number(x.chapter_no) - Number(y.chapter_no));
    this._chapters = chs;
    const seen = {};
    const rows = [];
    if (!keep) rows.push('<option value="" selected>选择章…</option>');
    const push = (no, title) => {
      const key = String(no);
      if (seen[key]) return;
      seen[key] = 1;
      const label = Number(no) === 0 ? '序章' : ('第 ' + no + ' 章' + (title ? ' · ' + title : ''));
      rows.push('<option value="' + esc(key) + '">' + esc(label) + '</option>');
    };
    chs.forEach((c) => { if (c && c.chapter_no !== undefined && c.chapter_no !== null) push(c.chapter_no, c.chapter_title); });
    if (keep && keep !== '__new' && !seen[String(keep)]) push(keep, '');
    rows.push('<option value="__new">＋ 新的一章…</option>');
    sel.innerHTML = rows.join('');
    if (keep) sel.value = keep;
    if (sel.value !== keep) sel.value = '';
  },

  // 把任意章号放进下拉：没有就造一个，避免导入的章号被静默丢掉
  setChapterNo(sel, no, selectIt) {
    if (!sel) return;
    const v = String(no);
    // 真实 <select> 就走 DOM；单元测试里传的是 { value } 假节点，直接写值即可
    const isDom = typeof sel.querySelector === 'function';
    if (isDom) {
      let opt = sel.querySelector('option[value="' + v + '"]');
      if (!opt) {
        opt = document.createElement('option');
        opt.value = v;
        opt.textContent = Number(v) === 0 ? '序章' : ('第 ' + v + ' 章（新）');
        const anchor = sel.querySelector('option[value="__new"]');
        if (anchor) sel.insertBefore(opt, anchor); else sel.appendChild(opt);
      }
    }
    if (selectIt) {
      sel.value = no;
      const nr = document.getElementById('newChapterRow');
      if (nr) nr.hidden = true;
    }
  },

  async renderAdminForm(id) {
    const u = this.state.user;
    if (!u || u.role !== 'admin') { location.hash = '#/menu'; return ''; }
    this.pageTitle = (id ? '编辑文章' : '新增文章') + ' · 白日梦咖啡馆';
    this.docImport = null;      // 每次进表单都清掉上一次导入的文件
    let a = null;
    if (id) a = await API.get('/api/admin/articles/' + id);
    try { this._characters = await API.get('/api/characters'); } catch (e) { this._characters = []; }
    const category = a ? a.category : 'main';
    const isMain = category === 'main';
    const rich = false;   // 原始 HTML 模式已移除：一律先给纯文本，标记原文随后异步覆盖
    const body = a ? (rich ? a.content : a.content_text) : '';
    return this.adminFormHtml({ id: id, a: a, category: category, body: body });
  },

  /* 新增 / 编辑文章：写作台占左边，右栏三张卡（归属 / 标题 / 导入），
     分类用分段按钮，章从现有章节里选 —— 2026-11-22 改版。 */
  adminFormHtml(v) {
    const id = v.id;
    const a = v.a;
    const category = v.category;
    const isMain = category === 'main';
    const body = v.body;
    const catText = isMain ? '主线' : (category === 'personal' ? '个人章' : '设定');
    const typeOpts = ['地点', '人物', '组织', '名词', '其它']
      .map((t) => `<option value="${t}" ${a && a.chapter_title === t ? 'selected' : ''}>${t}</option>`).join('');
    // 个人章的「归属角色」：值就是角色卡的 slug，落在 articles.tags 里
    const charList = Array.isArray(this._characters) ? this._characters : [];
    const myTag = a && a.tags ? String(a.tags).split(',')[0].trim() : '';
    const charOpts = ['<option value="">未归档</option>']
      .concat(charList.map((c) => `<option value="${esc(c.slug)}" ${myTag === c.slug ? 'selected' : ''}>${esc(c.name)}</option>`))
      .concat(myTag && !charList.some((c) => c.slug === myTag) ? [`<option value="${esc(myTag)}" selected>${esc(myTag)}（卡片已删）</option>`] : [])
      .join('');
    return `
    <div class="page admin-page">
      ${this.topbar()}
      <div class="admin-form-wrap">
        <form id="adminForm" data-id="${id || ''}" class="admin-form">
          <div class="breadcrumb"><a href="#/admin/articles">管理后台</a> / ${id ? '编辑文章' : '新增文章'}</div>
          <header class="admin-editor-head">
            <div class="admin-editor-head-main">
              <h2>${id ? '编辑文章' : '新增文章'}</h2>
              <p class="admin-sub" id="edSub">${isMain ? ('主线' + (a ? ' · 第 ' + a.chapter_no + ' 章 · 第 ' + a.section_no + ' 节' : '')) : (category === 'personal' ? '个人章' : '设定词条')}</p>
            </div>
            <div class="admin-editor-head-side">
              <span class="admin-head-state" id="edState">${id ? '编辑中' : '新文章'}</span>
              ${id ? `<a class="btn btn-small btn-ghost" href="#/read/${id}" target="_blank" rel="noopener">在站内看</a>` : ''}
              <a class="btn btn-small btn-ghost" href="#/admin/articles">取消</a>
              <button class="btn btn-primary" type="submit">${id ? '保存修改' : '发布文章'}</button>
            </div>
          </header>
          <div class="admin-editor-shell">
            <section class="admin-editor-main">
              <div class="form-row ws-field">
                <div class="field-head">
                  <label for="wsText">正文</label>
                  <span class="field-hint" title="一行就是一段；工具栏除了人物卡 / 图片 / 互链，还能插题记、档案、便签、低语、印章、时间标、静默、消息、日志、黑板、广播、梦">一行一段 · <span id="actHint">39 种插入</span></span>
                </div>
                <div class="ws" id="wsWork">
                  <div class="ws-main">
                    <div class="ws-info" id="wsInfo"></div>
                    <div id="wsRestore"></div>
                    <div class="ws-bar editor-toolbar" id="editorToolbar">
                      <div class="ws-grp">
                        <button type="button" class="et-btn" data-act="bold" title="加粗（Ctrl+B）"><b>B</b></button>
                        <button type="button" class="et-btn" data-act="h2" title="小标题">小标题</button>
                        <button type="button" class="et-btn" data-act="quote" title="引用">引用</button>
                        <button type="button" class="et-btn" data-act="hr" title="分隔线">分隔线</button>
                        <button type="button" class="et-btn" data-act="card" title="人物卡：一张人物小卡">人物卡</button>
                        <button type="button" class="et-btn" data-act="image" title="图片：插入图片地址">图片</button>
                      </div>
                      <div class="ws-grp ws-grp-more">
                        <button type="button" class="et-btn et-more" id="wsMore" aria-expanded="false" aria-controls="wsMorePanel" title="其余插入能力，按类分组">更多 ▾</button>
                      </div>
                    </div>
                    <div class="ws-more" id="wsMorePanel" hidden>
                      <div class="ws-more-grp">
                        <p class="ws-more-cap">格式</p>
                        <div class="ws-more-row">
                          <button type="button" class="et-btn" data-act="italic" title="斜体（Ctrl+I）"><i>I</i></button>
                          <button type="button" class="et-btn" data-act="hl" title="高亮：像用荧光笔划一道">高亮</button>
                          <button type="button" class="et-btn" data-act="del" title="划掉：表示作废 / 删去的字">划掉</button>
                          <button type="button" class="et-btn" data-act="zoom" title="相对放大：选中的这几个字比正文大一号">字大</button>
                          <button type="button" class="et-btn" data-act="center" title="这一块整体居中">居中</button>
                          <button type="button" class="et-btn" data-act="big" title="这一块整体放大一号">放大</button>
                          <button type="button" class="et-btn" data-act="small" title="这一块整体缩小一号（像注解）">缩小</button>
                          <button type="button" class="et-btn" data-act="hw" title="手写体 / 书信体：信、便条、题字">手写</button>
                          <button type="button" class="et-btn" data-act="kai" title="楷体：比正文更古雅一点">楷体</button>
                        </div>
                      </div>
                      <div class="ws-more-grp">
                        <p class="ws-more-cap">颜色</p>
                        <div class="ws-more-row ws-swatch-row">
                          <button type="button" class="et-btn et-color c-red" data-act="c-r" title="红色">红</button>
                          <button type="button" class="et-btn et-color c-orange" data-act="c-o" title="橙色">橙</button>
                          <button type="button" class="et-btn et-color c-yellow" data-act="c-y" title="黄色">黄</button>
                          <button type="button" class="et-btn et-color c-green" data-act="c-g" title="绿色">绿</button>
                          <button type="button" class="et-btn et-color c-cyan" data-act="c-c" title="青色">青</button>
                          <button type="button" class="et-btn et-color c-blue" data-act="c-b" title="蓝色">蓝</button>
                          <button type="button" class="et-btn et-color c-purple" data-act="c-p" title="紫色">紫</button>
                                                    <button type="button" class="et-btn et-color c-mute" data-act="c-m" title="灰色：旁白 / 回忆">灰</button>
                        </div>
                      </div>
                      <div class="ws-more-grp">
                        <p class="ws-more-cap">特殊</p>
                        <div class="ws-more-row ws-swatch-row ws-special-row">
                          <button type="button" class="et-btn et-color c-shine" data-act="c-s" title="流金：关键设定出场，字面有光走过去">流金</button>
                          <button type="button" class="et-btn et-color c-abyss" data-act="c-a" title="深渊：神明之名，暗红呼吸，压迫感">深渊</button>
                          <button type="button" class="et-btn et-color c-digital" data-act="c-d" title="数码：隐世众之名，青色残影与轻微抖动">数码</button>
                          <button type="button" class="et-btn et-color c-veil" data-act="c-v" title="幽影：梦与回忆，紫色薄雾">幽影</button>
                          <button type="button" class="et-btn et-color c-whisper" data-act="c-w" title="呓语：听不清的低语，字会断续发虚">呓语</button>
                          <button type="button" class="et-btn et-color c-corrupt" data-act="c-x" title="崩坏：信号坏了，字会被切错位">崩坏</button>
                          <button type="button" class="et-btn et-color c-e" data-act="c-e" title="碑刻：字像凿进石头里，隔一阵被按下去一次">碑刻</button>
                          <button type="button" class="et-btn et-color c-h" data-act="c-h" title="视界：字被黑洞一点点吞掉，扫过时左右扯出色散">视界</button>
                        </div>
                      </div>
                      <div class="ws-more-grp">
                        <p class="ws-more-cap">结构</p>
                        <div class="ws-more-row">
                          <button type="button" class="et-btn" data-act="h3" title="次级标题">次级标题</button>
                          <button type="button" class="et-btn" data-act="scene" title="章节内换场的一行分隔">场景</button>
                          <button type="button" class="et-btn" data-act="epi" title="题记：放在章首的一句引文">题记</button>
                          <button type="button" class="et-btn" data-act="time" title="时间 / 场景标">时间标</button>
                          <button type="button" class="et-btn" data-act="beat" title="静默：留白里只放一个点">静默</button>
                        </div>
                      </div>
                      <div class="ws-more-grp">
                        <p class="ws-more-cap">对白</p>
                        <div class="ws-more-row">
                          <button type="button" class="et-btn" data-act="say" title="对白：一行一句台词，名字后面可以加 | 旁注">对白</button>
                          <button type="button" class="et-btn" data-act="whisper" title="低语：小一号、发灰的轻话">低语</button>
                          <button type="button" class="et-btn" data-act="msg" title="消息：一来一回的气泡。「名字：内容」一行一条；- 开头的一行是系统提示">消息</button>
                        </div>
                      </div>
                      <div class="ws-more-grp">
                        <p class="ws-more-cap">纸面</p>
                        <div class="ws-more-row">
                          <button type="button" class="et-btn" data-act="letter" title="书信：信纸，最后一行可以写 | 落款">书信</button>
                          <button type="button" class="et-btn" data-act="doc" title="档案：一张米色纸片（调研说明 / 报告 / 通缉）">档案</button>
                          <button type="button" class="et-btn" data-act="memo" title="便签：斜贴的一张黄纸（菜单 / 留言）">便签</button>
                          <button type="button" class="et-btn" data-act="seal" title="印章：斜盖上去的一方红印">印章</button>
                          <button type="button" class="et-btn" data-act="redact" title="涂黑：读的时候点一下才显形">涂黑</button>
                        </div>
                      </div>
                      <div class="ws-more-grp">
                        <p class="ws-more-cap">氛围</p>
                        <div class="ws-more-row">
                          <button type="button" class="et-btn" data-act="log" title="日志：监控 / 系统记录，行首的时间会自动对齐">日志</button>
                          <button type="button" class="et-btn" data-act="board" title="黑板：店门口那一块，粉笔字">黑板</button>
                          <button type="button" class="et-btn" data-act="broadcast" title="广播：城里到处都在响的那种公告">广播</button>
                          <button type="button" class="et-btn" data-act="dream" title="梦：镜面海、泡影之类的一段">梦</button>
                        </div>
                      </div>
                      <div class="ws-more-grp">
                        <p class="ws-more-cap">链接与提示</p>
                        <div class="ws-more-row">
                          <button type="button" class="et-btn et-wiki" data-act="wiki" title="插入指向某个设定的互链（写 [[名字]]）">互链</button>
                          <button type="button" class="et-btn et-wiki" data-act="wiki-alias" title="别名互链：显示成别的文字，但指向那个设定">别名</button>
                          <button type="button" class="et-btn" data-act="note">提示块</button>
                          <button type="button" class="et-btn" data-act="spoiler">剧透</button>
                        </div>
                      </div>
                    </div>
                    <textarea name="content" id="wsText" class="ws-text" rows="18" placeholder="在此写正文……">${a ? esc(body) : ''}</textarea>
                    <div class="ws-foot">
                      <span id="wsPos">第 1 段</span>
                      <span id="wsCount">0 字</span>
                      <span id="paraHint">正文还是空的</span>
                      <span id="wsSaved" class="is-clean">未改动</span>
                    </div>
                  </div>
                  <aside class="ws-pane" id="wsPane">
                    <span class="ws-grip" id="wsGrip" role="separator" aria-orientation="vertical" title="拖动调整预览宽度"></span>
                    <div class="ws-tabs" id="wsTabs">
                      <button type="button" class="ws-tab is-on" data-panel="preview">预览</button>
                      <button type="button" class="ws-tab" data-panel="check">检查<em id="wsCheckNum" hidden></em></button>
                      <button type="button" class="ws-tab" data-panel="hist">版本</button>
                    </div>
                    <div class="ws-panel is-on" id="wsPanel-preview"><div class="reading-content editor-preview" id="editorPreview"></div></div>
                    <div class="ws-panel" id="wsPanel-check"><ul class="ws-checks" id="wsChecks"></ul></div>
                    <div class="ws-panel" id="wsPanel-hist"><ul class="ws-hist" id="wsHist"></ul></div>
                  </aside>
                </div>
              </div>
            </section>
            <aside class="admin-editor-side">
              <section class="admin-side-card">
                <div class="asc-head">
                  <h3 class="admin-side-title">归属</h3>
                  <span class="asc-note" id="catNote">${catText}</span>
                </div>
                <div class="cat-seg" id="catSeg" role="group" aria-label="文章分类">
                  <button type="button" class="cat-seg-btn" data-cat="main" aria-pressed="${isMain ? 'true' : 'false'}">主线</button>
                  <button type="button" class="cat-seg-btn" data-cat="personal" aria-pressed="${category === 'personal' ? 'true' : 'false'}">个人章</button>
                  <button type="button" class="cat-seg-btn" data-cat="settings" aria-pressed="${category === 'settings' ? 'true' : 'false'}">设定</button>
                </div>
                <input type="hidden" name="category" id="articleCategory" value="${category}">
                <div class="asc-body">
                  <div id="mainFields" ${isMain ? '' : 'hidden'}>
                    <div class="field-list">
                      <div class="field">
                        <label for="chapterPick">章</label>
                        <select name="chapter_no" id="chapterPick">
                          ${a ? `<option value="${a.chapter_no}" selected>第 ${a.chapter_no} 章</option>` : '<option value="" selected>选择章…</option>'}
                          <option value="__new">＋ 新的一章…</option>
                        </select>
                      </div>
                      <div class="field" id="newChapterRow" hidden>
                        <label for="newChapterNo">新章号</label>
                        <input id="newChapterNo" type="number" min="0" step="1" placeholder="如 5；0 是序章">
                      </div>
                      <div class="field">
                        <label for="chapterTitle">章节标题</label>
                        <input id="chapterTitle" name="chapter_title" placeholder="如：如暖阳般和煦" value="${a ? esc(a.chapter_title) : ''}">
                      </div>
                      <div class="field" id="sectionFields">
                        <label for="sectionNo">节号</label>
                        <div class="stepper">
                          <button type="button" class="step-btn" data-step="-1" aria-label="节号减一">−</button>
                          <input id="sectionNo" name="section_no" type="number" min="1" step="1" placeholder="1" value="${a ? a.section_no : ''}">
                          <button type="button" class="step-btn" data-step="1" aria-label="节号加一">＋</button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div id="charFields" ${category === 'personal' ? '' : 'hidden'}>
                    <div class="field-list">
                      <div class="field">
                        <label for="charPick">归属角色</label>
                        <select id="charPick" name="charKey">${charOpts}</select>
                        <p class="field-hint">这篇属于谁的个人篇；角色卡（名字 / 卡面）在 <a href="#/admin/characters" target="_blank" rel="noopener">角色卡</a> 里改</p>
                      </div>
                    </div>
                  </div>
                  <div id="settingFields" ${category === 'settings' ? '' : 'hidden'}>
                    <div class="field-list">
                      <div class="field">
                        <label for="settingType">类型</label>
                        <select id="settingType" name="setting_type">${typeOpts}</select>
                      </div>
                      <div class="field">
                        <label for="settingTags">标签 <span class="field-hint">别名 · 逗号分隔</span></label>
                        <input id="settingTags" name="tags" placeholder="奥国大,AUREA" value="${a && a.tags ? esc(a.tags) : ''}">
            <p class="field-hint set-tags-hint">填了别名，正文里 [[别名]] 也能连回来</p>
                      </div>
                      <div class="field">
                        <label for="settingLock">公开性</label>
                        <select id="settingLock" name="locked">
                          <option value="0" ${a && Number(a.locked) ? '' : 'selected'}>公开</option>
                          <option value="1" ${a && Number(a.locked) ? 'selected' : ''}>锁定</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
              <section class="admin-side-card">
                <div class="asc-head">
                  <h3 class="admin-side-title">标题</h3>
                  <span class="asc-note" id="titleNote">${isMain ? '节 · 篇' : '篇名'}</span>
                </div>
                <div class="form-row field-lg" id="secTitleRow" ${isMain ? '' : 'hidden'}>
                  <label for="sectionTitle">节标题</label>
                  <input id="sectionTitle" name="section_title" class="input-lg" placeholder="如：新港来的青年" value="${a ? esc(a.section_title) : ''}">
                </div>
                <div class="form-row field-lg" id="titleRow" ${isMain ? 'hidden' : ''}>
                  <label for="articleTitle">标题</label>
                  <input id="articleTitle" name="title" class="input-lg" placeholder="请输入文章标题" value="${a ? esc(a.title) : ''}">
                </div>
                <div class="form-row">
                  <label for="cardSummary">卡片简介</label>
                  <textarea id="cardSummary" name="summary" rows="3" maxlength="300" placeholder="一句话概括这一节 / 这一篇，显示在书架上">${a && a.summary ? esc(a.summary) : ''}</textarea>
                  <div class="field-foot"><span>留空自动截取正文开头</span><span id="sumCount">0 / 300</span></div>
                </div>
              </section>
              <details class="admin-side-card side-fold" id="importCard">
                <summary class="asc-head">
                  <span class="admin-side-title">导入</span>
                  <span class="asc-note">docx / txt / md</span>
                </summary>
                <div class="form-row">
                  <div class="doc-import">
                    <label class="btn btn-small btn-ghost btn-file">选择文件<input type="file" id="docFile" accept=".docx,.txt,.md,.doc" hidden></label>
                    <span class="doc-import-state" id="docState">也可以把文件直接拖到这个页面</span>
                  </div>
                  <div class="doc-summary" id="docSummary" hidden></div>
                </div>
              </details>
            </aside>
          </div>
        </form>
      </div>
    </div>`;
  },

  /* ================= 柒乃的八音盒 =================
     列表存在 D1 的 music 表（GET /api/music 公开读），播放器是一个挂在 body 上的
     <audio>，不在 #app 里 —— 所以换页、点进文章、后退都不会打断播放。 */
  mbEl() {
    if (this._mbAudio && document.body.contains(this._mbAudio)) return this._mbAudio;
    const a = document.createElement('audio');
    a.id = 'mbAudio';
    a.preload = 'none';
    a.volume = Number(localStorage.getItem('daydream-music-vol') || 0.8);
    document.body.appendChild(a);
    a.addEventListener('timeupdate', () => this.mbPaint());
    a.addEventListener('ended', () => this.mbStep(1, true));
    a.addEventListener('play', () => this.mbPaint());
    a.addEventListener('pause', () => this.mbPaint());
    a.addEventListener('error', () => {
      const m = this._mbList && this._mbList[this._mbIndex];
      if (m) toast('这首曲子放不出来：' + (m.title || '') + '（地址可能失效）');
      this._mbPlaying = false;
      this.mbPaint();
    });
    this._mbAudio = a;
    return a;
  },

  /* 播放模式：loop = 列表循环，shuffle = 全八音盒随机，single = 单曲循环 */
  mbModeGet() {
    if (!this._mbMode) {
      let v = 'loop';
      try { v = localStorage.getItem('daydream-mb-mode') || 'loop'; } catch (e) {}
      this._mbMode = (v === 'shuffle' || v === 'single') ? v : 'loop';
    }
    return this._mbMode;
  },

  mbModeNext() {
    const order = ['loop', 'shuffle', 'single'];
    const i = order.indexOf(this.mbModeGet());
    this._mbMode = order[(i + 1) % order.length];
    try { localStorage.setItem('daydream-mb-mode', this._mbMode); } catch (e) {}
    this.mbPaint();
  },

  /* 某个专辑里的歌（'all' 全部 / null 未分辑 / 数字 id） */
  mbQueueOf(key, all) {
    const songs = all || this._mbAll || [];
    if (key === 'all') return songs.slice();
    if (key == null) return songs.filter((x) => !x.album_id);
    return songs.filter((x) => Number(x.album_id) === Number(key));
  },

  async mbLoad(force) {
    if (this._mbAll && !force) return this._mbAll;
    try {
      const res = await Promise.all([
        API.get('/api/music'),
        API.get('/api/albums').catch(() => []),
      ]);
      this._mbAll = Array.isArray(res[0]) ? res[0] : [];
      this._mbAlbums = Array.isArray(res[1]) ? res[1] : [];
    } catch (e) {
      this._mbAll = this._mbAll || [];
      this._mbAlbums = this._mbAlbums || [];
    }
    const prev = this.mbCurrent();
    if (!this._mbQueue) this._mbQueue = this._mbAll.slice();
    this._mbList = this._mbQueue;
    const at = prev ? this._mbQueue.findIndex((x) => x.id === prev.id) : -1;
    if (at >= 0) this._mbIndex = at;
    else this._mbIndex = Math.min(this._mbIndex || 0, Math.max(0, this._mbQueue.length - 1));
    return this._mbAll;
  },

  mbCurrent() {
    const list = this._mbList || [];
    return list[this._mbIndex] || null;
  },

  /* 真正在放（或上一次点过）的那首：浏览别的专辑时，头部不该跟着变 */
  mbNow() {
    const id = this._mbCurId;
    if (id != null) {
      const hit = (this._mbAll || []).find((x) => String(x.id) === String(id));
      if (hit) return hit;
    }
    return this.mbCurrent();
  },

  /* 进入某个专辑；不自动播放，等读者点歌 */
  mbOpenAlbum(key, name) {
    this._mbAlbumId = key;
    this._mbAlbumName = name || '';
    this._mbQueue = this.mbQueueOf(key, this._mbAll);
    this._mbList = this._mbQueue;
    const cur = this.mbCurrent();
    const at = cur ? this._mbQueue.findIndex((x) => x.id === cur.id) : -1;
    this._mbIndex = at >= 0 ? at : 0;
    this._mbListSig = null;
    this._mbShown = null;
    this.mbPaint();
  },

  mbBackAlbums() {
    this._mbAlbumId = undefined;
    this._mbAlbumName = '';
    this._mbListSig = null;
    this._mbAlbSig = null;
    this.mbPaint();
  },

  async mbPlay(i) {
    const list = this._mbList || [];
    if (!list.length) return;
    if (typeof i === 'number') this._mbIndex = (i + list.length) % list.length;
    const m = this.mbCurrent();
    if (!m) return;
    this._mbCurId = m.id;
    const a = this.mbEl();
    if (a.getAttribute('src') !== m.src) a.setAttribute('src', m.src);
    try { a.currentTime = 0; } catch (e) {}
    const pr = a.play();
    if (pr && pr.catch) pr.catch(() => { this._mbPlaying = false; this.mbPaint(); });
    this._mbPlaying = true;
    this.mbPaint();
  },

  mbPause() {
    const a = this.mbEl();
    try { a.pause(); } catch (e) {}
    this._mbPlaying = false;
    this.mbPaint();
  },

  mbToggle() {
    if (this._mbPlaying) this.mbPause();
    else this.mbPlay();
  },

  /* dir = 1 下一首 / -1 上一首；auto = 播完自动切（单曲循环只对 auto 生效） */
  mbStep(dir, auto) {
    const list = this._mbList || [];
    const all = this._mbAll || [];
    const mode = this.mbModeGet();
    if (!list.length) return;
    if (auto && mode === 'single') { this.mbPlay(this._mbIndex || 0); return; }
    if (mode === 'shuffle' && all.length > 1) {
      const cur = this.mbNow();
      const pool = cur ? all.filter((x) => x.id !== cur.id) : all;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const at = list.findIndex((x) => x.id === pick.id);
      if (at >= 0) { this.mbPlay(at); return; }
      /* 随机到了别的专辑：切到「全部歌曲」视图，列表和面包屑才对得上 */
      this._mbAlbumId = 'all';
      this._mbAlbumName = '全部歌曲';
      this._mbQueue = all.slice();
      this._mbList = this._mbQueue;
      this._mbIndex = all.findIndex((x) => x.id === pick.id);
      this._mbListSig = null;
      this._mbAlbSig = null;
      this.mbPlay(this._mbIndex);
      return;
    }
    if (list.length < 2) { this.mbPlay(this._mbIndex || 0); return; }
    this.mbPlay((this._mbIndex || 0) + dir);
  },

  mbSeek(ratio) {
    const a = this.mbEl();
    if (!a || !isFinite(a.duration) || !a.duration) return;
    a.currentTime = Math.max(0, Math.min(1, ratio)) * a.duration;
    this.mbPaint();
  },

  mbVolume(v) {
    const a = this.mbEl();
    a.volume = Math.max(0, Math.min(1, v));
    try { localStorage.setItem('daydream-music-vol', String(a.volume)); } catch (e) {}
    this.mbPaint();
  },

  mbFmt(sec) {
    if (!sec || !isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  },

  mbPanel() {
    let el = document.getElementById('mbPanel');
    if (el) return el;
    el = document.createElement('div');
    el.className = 'mb-panel';
    el.id = 'mbPanel';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '柒乃的八音盒');
    el.innerHTML = `
      <div class="mb-head">
        <span class="mb-mark" aria-hidden="true">♪</span>
        <b>柒乃的八音盒</b>
        <span class="mb-count" id="mbCount"></span>
        <button type="button" class="mb-x" data-mb="close" aria-label="收起八音盒"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg></button>
      </div>
      <div class="mb-now">
        <i class="mb-disc" aria-hidden="true"><span class="mb-hole"></span></i>
        <div class="mb-meta">
          <b id="mbTitle">还没有曲子</b>
          <span id="mbArtist"></span>
          <span class="mb-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </div>
      </div>
      <div class="mb-progress" id="mbProgress" role="slider" tabindex="0" aria-label="播放进度"><i id="mbBar"></i></div>
      <div class="mb-times"><span id="mbNow">0:00</span><span id="mbDur">0:00</span></div>
      <div class="mb-ctl">
        <button type="button" class="mb-btn" data-mb="prev" aria-label="上一首"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M8 6h2v12H8zm3.2 6 8-6v12z" fill="currentColor"/></svg></button>
        <button type="button" class="mb-btn mb-play" data-mb="toggle" aria-label="播放或暂停"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path class="mb-i-play" d="M8 5.5 19 12 8 18.5z" fill="currentColor"/><g class="mb-i-pause"><rect x="7.5" y="6" width="3.2" height="12" rx="1" fill="currentColor"/><rect x="13.3" y="6" width="3.2" height="12" rx="1" fill="currentColor"/></g></svg></button>
        <button type="button" class="mb-btn" data-mb="next" aria-label="下一首"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M14 6h2v12h-2zM4.8 6 12.8 12l-8 6z" fill="currentColor"/></svg></button>
        <button type="button" class="mb-mode" data-mb="mode" id="mbMode" aria-label="切换播放模式"><i class="mb-mode-i" aria-hidden="true"></i><span id="mbModeText">列表循环</span></button>
        <label class="mb-vol"><span aria-hidden="true">♪</span><input type="range" min="0" max="100" step="1" id="mbVol" aria-label="音量"></label>
      </div>
      <div class="mb-sep" aria-hidden="true"></div>
      <div class="mb-crumb" id="mbCrumb" hidden>
        <button type="button" class="mb-back" data-mb="back" aria-label="回到专辑列表">‹</button>
        <b id="mbCrumbName"></b>
        <span id="mbCrumbN"></span>
      </div>
      <ul class="mb-albums" id="mbAlbums"></ul>
      <ol class="mb-list" id="mbList" hidden></ol>
    `;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mb]');
      if (btn) {
        const act = btn.getAttribute('data-mb');
        if (act === 'close') this.mbClosePanel();
        else if (act === 'toggle') this.mbToggle();
        else if (act === 'prev') this.mbStep(-1);
        else if (act === 'next') this.mbStep(1);
        else if (act === 'mode') this.mbModeNext();
        else if (act === 'back') this.mbBackAlbums();
        return;
      }
      const alb = e.target.closest('[data-album]');
      if (alb) {
        const k = alb.getAttribute('data-album');
        const key = k === 'all' ? 'all' : (k === 'none' ? null : Number(k));
        this.mbOpenAlbum(key, alb.getAttribute('data-album-name') || '');
        return;
      }
      const row = e.target.closest('[data-mbi]');
      if (row) { this.mbPlay(Number(row.getAttribute('data-mbi'))); return; }
    });
    const prog = el.querySelector('#mbProgress');
    prog.addEventListener('click', (e) => {
      const r = prog.getBoundingClientRect();
      this.mbSeek((e.clientX - r.left) / Math.max(1, r.width));
    });
    el.querySelector('#mbVol').addEventListener('input', (e) => this.mbVolume(Number(e.target.value) / 100));
    return el;
  },

  async mbOpenPanel() {
    await this.mbLoad();
    const el = this.mbPanel();
    this._mbListSig = null;   // 每次打开都重画一遍
    this._mbAlbSig = null;
    this._mbShown = null;
    el.classList.add('on');
    const btn = document.getElementById('musicBtn');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    this.mbPaint();
  },

  mbClosePanel() {
    const el = document.getElementById('mbPanel');
    if (el) el.classList.remove('on');
    const btn = document.getElementById('musicBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  },

  mbTogglePanel() {
    const el = document.getElementById('mbPanel');
    if (el && el.classList.contains('on')) this.mbClosePanel();
    else this.mbOpenPanel();
  },

  mbPaint() {
    const list = this._mbList || [];
    const m = this.mbNow();
    const at = list.findIndex((x) => String(x.id) === String(this._mbCurId));
    const a = this._mbAudio;
    const btn = document.getElementById('musicBtn');
    const inAlbum = this._mbAlbumId !== undefined;
    if (btn) {
      btn.classList.toggle('is-playing', !!this._mbPlaying);
      if (!list.length) btn.classList.add('is-empty'); else btn.classList.remove('is-empty');
    }
    const el = document.getElementById('mbPanel');
    if (!el) return;
    const set = (id, txt) => { const n = el.querySelector('#' + id); if (n) n.textContent = txt; };
    set('mbCount', inAlbum
      ? (list.length ? (at >= 0 ? (at + 1) + ' / ' + list.length : list.length + ' 首') : '空专辑')
      : ((this._mbAll || []).length + ' 首'));
    set('mbTitle', m ? m.title : '还没有曲子');
    set('mbArtist', m ? (m.artist || '柒乃') : (this.state.user && this.state.user.role === 'admin' ? '在「管理 · 八音盒」里添加' : ''));
    const cur = a ? a.currentTime : 0;
    const dur = a && isFinite(a.duration) ? a.duration : 0;
    set('mbNow', this.mbFmt(cur));
    set('mbDur', this.mbFmt(dur));
    const bar = el.querySelector('#mbBar');
    if (bar) bar.style.width = (dur ? Math.min(100, (cur / dur) * 100) : 0).toFixed(2) + '%';
    el.classList.toggle('is-playing', !!this._mbPlaying);
    const vol = el.querySelector('#mbVol');
    if (vol && a) vol.value = String(Math.round(a.volume * 100));

    /* 播放模式 */
    const mode = this.mbModeGet();
    el.setAttribute('data-mode', mode);
    set('mbModeText', mode === 'shuffle' ? '全随机' : (mode === 'single' ? '单曲循环' : '列表循环'));

    /* 底部：专辑列表 / 专辑内曲目 二选一 */
    const crumb = el.querySelector('#mbCrumb');
    const albumsEl = el.querySelector('#mbAlbums');
    const listEl = el.querySelector('#mbList');
    if (crumb) crumb.hidden = !inAlbum;
    if (albumsEl) albumsEl.hidden = inAlbum;
    if (listEl) listEl.hidden = !inAlbum;

    if (inAlbum) {
      set('mbCrumbName', this._mbAlbumName || '专辑');
      set('mbCrumbN', list.length + ' 首');
      const sig = list.map((x) => x.id).join(',') + '|' + this._mbCurId + '|' + at;
      if (listEl && this._mbListSig !== sig) {
        this._mbListSig = sig;
        listEl.innerHTML = list.length
          ? list.map((x, i) => `<li data-mbi="${i}" class="${String(x.id) === String(this._mbCurId) ? 'on' : ''}"><i class="mb-idx">${String(i + 1).padStart(2, '0')}</i><b>${esc(x.title)}</b><span>${esc(x.artist || '柒乃')}</span></li>`).join('')
          : '<li class="mb-empty">这张专辑还是空的</li>';
        if (this._mbShown !== at) {
          this._mbShown = at;
          const on = listEl.querySelector('li.on');
          if (on && el.classList.contains('on')) on.scrollIntoView({ block: 'nearest' });
        }
      }
    } else if (albumsEl) {
      const albums = this._mbAlbums || [];
      const stray = (this._mbAll || []).filter((x) => !x.album_id).length;
      const asig = albums.map((x) => x.id + ':' + x.name + ':' + x.n).join(',') + '|' + stray + '|' + (this._mbAll || []).length;
      if (this._mbAlbSig !== asig) {
        this._mbAlbSig = asig;
        const rows = [];
        rows.push(`<li class="mb-album" data-album="all" data-album-name="全部歌曲">
          <i class="mb-alb-cup" aria-hidden="true"></i>
          <b>全部歌曲</b><span>${(this._mbAll || []).length} 首</span><i class="mb-alb-go" aria-hidden="true">›</i>
        </li>`);
        albums.forEach((al) => {
          rows.push(`<li class="mb-album" data-album="${al.id}" data-album-name="${esc(al.name)}">
            <i class="mb-alb-cup" aria-hidden="true"></i>
            <b>${esc(al.name)}</b><span>${al.n || 0} 首</span><i class="mb-alb-go" aria-hidden="true">›</i>
          </li>`);
        });
        if (stray) {
          rows.push(`<li class="mb-album" data-album="none" data-album-name="未分辑">
            <i class="mb-alb-cup" aria-hidden="true"></i>
            <b>未分辑</b><span>${stray} 首</span><i class="mb-alb-go" aria-hidden="true">›</i>
          </li>`);
        }
        if (!albums.length && !stray) rows.push('<li class="mb-empty">还没有歌，去「管理 · 八音盒」加一首</li>');
        albumsEl.innerHTML = rows.join('');
      }
    }
  },

  /* ---------- 后台：八音盒页 ---------- */
  /* 后台列表里点「试听」：用一个独立的 audio 试，不动读者那边的播放器 */
  async testMusic(id, src, btn) {
    const old = document.getElementById('mbTestAudio');
    const again = old && old.dataset.mid === String(id) && !old.paused;
    this.stopMusicTest();
    if (again) return;                       // 再点一次就是停
    const a = new Audio();
    a.id = 'mbTestAudio';
    a.dataset.mid = String(id);
    a.preload = 'auto';
    a.volume = 0.85;
    a.src = src;
    a.addEventListener('loadedmetadata', () => {
      const d = a.duration;
      if (!Number.isFinite(d) || d <= 0) return;
      const mmss = Math.floor(d / 60) + ':' + String(Math.round(d % 60)).padStart(2, '0');
      const row = btn.closest('[data-id]');
      const tag = row && row.querySelector('.mr-dur');
      if (tag) tag.textContent = ' · ' + mmss;
    });
    a.addEventListener('error', () => {
      toast('这个地址放不出来，检查一下是不是直链', 'err');
      this.stopMusicTest();
    });
    a.addEventListener('ended', () => this.stopMusicTest());
    document.body.appendChild(a);
    const start = () => {
      btn.classList.add('is-on');
      btn.textContent = '■';
      const row = btn.closest('.mba-row');
      if (row) row.classList.add('is-playing');
    };
    a.play().then(start).catch((err) => {
      // 区分「自动播放被拦」和「这个地址本来就放不出来」
      const name = (err && err.name) || '';
      toast(name === 'NotAllowedError'
        ? '浏览器拦住了自动播放，再点一次「试听」'
        : '这个地址放不出来，检查一下是不是直链', 'err');
      this.stopMusicTest();
    });
  },

  stopMusicTest() {
    const a = document.getElementById('mbTestAudio');
    if (a) { try { a.pause(); } catch (e) {} a.remove(); }
    document.querySelectorAll('[data-mbact="test"].is-on').forEach((b) => {
      b.classList.remove('is-on');
      b.textContent = '▶';
    });
    document.querySelectorAll('.mba-row.is-playing').forEach((r) => r.classList.remove('is-playing'));
  },

  /* ---------- 友链（独立页面） ---------- */
  friendTint(idx) {
    const tints = ['#d6b678', '#7fb8c5', '#c98f93', '#a58fc9', '#8fae8b', '#c9a06a'];
    return tints[idx % tints.length];
  },

  friendIcon(l) {
    const raw = String(l && l.icon || '').trim();
    if (raw && /^(data:image\/|https?:\/\/|\/)/i.test(raw)) return raw;
    // 没自定义：只试对方站点自己的 favicon；失败就退回首字印章（不请求第三方服务）
    return 'https://' + this.friendHost(l.url) + '/favicon.ico';
  },

  attrUrl(u) {
    // 只转义会破坏属性的字符，别动单引号：data:image/svg+xml 里的单引号是有效字符
    return String(u == null ? '' : u).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  },

  bindFriendIcons() {
    if (this._fcIconBound) return;
    this._fcIconBound = 1;
    document.addEventListener('error', (e) => {
      const img = e.target;
      if (!img || !img.classList || !img.classList.contains('fc-logo')) return;
      // 只试对方站点自己的 favicon；拿不到就交给首字印章，不再请求第三方
      img.classList.add('is-bad');
    }, true);
    document.addEventListener('load', (e) => {
      const img = e.target;
      if (img && img.classList && img.classList.contains('fc-logo')) img.classList.add('is-ok');
    }, true);
  },

  friendHost(u) {
    try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return String(u || ''); }
  },

  async renderLinks() {
    this.pageTitle = '友情链接 · 白日梦咖啡馆';
    this.bindFriendIcons();
    let rows = [];
    try { rows = await this.getCached('/api/links'); } catch (e) { rows = []; }
    rows = Array.isArray(rows) ? rows : [];
    const isAdmin = !!(this.state.user && this.state.user.role === 'admin');
    const cards = rows.map((l, i) => `
      <a class="friend-card" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="--fc-tint:${this.friendTint(i)}">
        <span class="fc-mark">
          <span class="fc-initial" aria-hidden="true">${esc(String(l.name || '友').trim().charAt(0))}</span>
          <img class="fc-logo" alt="" loading="lazy" referrerpolicy="no-referrer"
               src="${this.attrUrl(this.friendIcon(l))}">
        </span>
        <span class="fc-main">
          <span class="fc-top">
            <b class="fc-name">${esc(l.name)}</b>
            <em class="fc-host">${esc(this.friendHost(l.url))}</em>
          </span>
          ${l.desc ? `<span class="fc-desc">${esc(l.desc)}</span>` : ''}
        </span>
        <span class="fc-go" aria-hidden="true">↗</span>
      </a>`).join('');

    return `
    <div class="page friends-page">
      ${this.topbar()}
      <div class="page-head">
        <h1>友情链接</h1>
        <p>去其它的世界看看吧。</p>
      </div>
      ${isAdmin ? '<div class="friends-meta"><a href="#/admin/links">去管理</a></div>' : ''}
      ${rows.length
        ? `<div class="friends-list">${cards}</div>`
        : `<div class="friends-empty"><span>还没有友链</span><em>${isAdmin ? '去「管理 · 友链」加第一位朋友' : '店长还没认识新朋友，过阵子再来看看'}</em></div>`}
    </div>`;
  },

  /* ---------- 后台：友情链接 ---------- */
  linkRowsHtml() {
    const rows = this._linkRows || [];
    if (!rows.length) return '<li class="mba-empty"><span>✦</span>还没有友链，上面加一位吧。</li>';
    return rows.map((l, i) => `
      <li class="mba-row${this._linkEdit === l.id ? ' is-playing' : ''}" data-id="${l.id}">
        <span class="mba-idx">${String(i + 1).padStart(2, '0')}</span>
        <div class="mba-meta">
          <b>${esc(l.name)}</b>
          <span>${esc(l.url)}${l.desc ? ' · ' + esc(l.desc) : ''}</span>
        </div>
        <div class="mba-act">
          <button type="button" class="mba-btn" data-lact="edit" title="编辑这一条" aria-label="编辑">✎</button>
          <button type="button" class="mba-btn" data-lact="up" ${i === 0 ? 'disabled' : ''} title="上移" aria-label="上移">↑</button>
          <button type="button" class="mba-btn" data-lact="down" ${i === rows.length - 1 ? 'disabled' : ''} title="下移" aria-label="下移">↓</button>
          <button type="button" class="mba-btn mba-del" data-lact="del" title="删除" aria-label="删除">✕</button>
        </div>
      </li>`).join('');
  },

  async renderAdminLinks() {
    const u = this.state.user;
    if (!u || u.role !== 'admin') { location.hash = '#/menu'; return ''; }
    this.pageTitle = '友链管理 · 白日梦咖啡馆';
    let rows = [];
    try { rows = await API.get('/api/links'); } catch (e) { rows = []; }
    this._linkRows = Array.isArray(rows) ? rows : [];
    this._linkEdit = null;
    return `
    <div class="page admin-page">
      ${this.topbar()}
      ${this.adminNav('links')}
      <div class="admin-shell">
        <div class="admin-title">
          <div class="admin-editor-head-main">
            <h1>友情链接</h1>
            <p class="admin-sub" id="linkSub">共 <b id="linkCount">${this._linkRows.length}</b> 条 · 显示在「友链」页，一行一张卡，顺序就是这里的顺序</p>
          </div>
        </div>

        <div class="mba-grid">
          <form class="mba-upload" id="linkForm">
            <div class="mba-fields">
              <label>名称<input name="name" id="linkName" maxlength="40" required placeholder="例：糖渍旧蜜"></label>
              <label>网址<input name="url" id="linkUrl" maxlength="300" required placeholder="https://example.pages.dev/"></label>
            </div>
            <div class="mba-fields">
              <label style="grid-column: 1 / -1;">描述<textarea name="desc" id="linkDesc" maxlength="300" rows="3" placeholder="几句话介绍这位朋友，可以换行（可留空）"></textarea></label>
            </div>
            <div class="mba-fields mba-icon-row">
              <label style="grid-column: 1 / -1;">图标
                <span class="mba-icon-edit">
                  <span class="mba-icon-prev" id="linkIconPrev"><i>字</i></span>
                  <input name="icon" id="linkIcon" maxlength="300000" placeholder="留空会自动抓取对方网站的图标；也可以填图片地址">
                  <button type="button" class="btn btn-small btn-ghost" id="linkIconPick">选图片</button>
                  <button type="button" class="btn btn-small btn-ghost" id="linkIconClear">清除</button>
                </span>
              </label>
            </div>
            <input type="file" id="linkIconFile" accept="image/*" hidden>
            <div class="mba-submit">
              <button class="btn btn-primary btn-small" type="submit" id="linkSubmit">添加友链</button>
              <button class="btn btn-small btn-ghost" type="button" id="linkCancel" hidden>取消编辑</button>
              <span>网址要 http:// 或 https:// 开头</span>
            </div>
          </form>

          <section class="mba-card">
            <header class="mba-card-head">
              <b>友链列表</b>
              <span>点 ✎ 直接改名称、网址、描述</span>
            </header>
            <ul class="mba-list" id="linkList">${this.linkRowsHtml()}</ul>
          </section>
        </div>
      </div>
    </div>`;
  },

  async refreshLinkList() {
    try {
      const rows = await API.get('/api/links');
      this._linkRows = Array.isArray(rows) ? rows : [];
    } catch (e) {}
    const box = document.getElementById('linkList');
    if (box) box.innerHTML = this.linkRowsHtml();
    const n = document.getElementById('linkCount');
    if (n) n.textContent = (this._linkRows || []).length;
  },

  updateLinkIconPreview(src) {
    const box = document.getElementById('linkIconPrev');
    if (!box) return;
    const bad = !src || !/^(data:image\/|https?:\/\/|\/)/i.test(String(src).trim());
    box.classList.toggle('has-img', !bad);
    box.innerHTML = bad
      ? '<i>字</i>'
      : '<img alt="" src="' + esc(src) + '" onerror="this.style.display=\'none\'">';
  },

  linkFormReset() {
    const form = document.getElementById('linkForm');
    if (!form) return;
    this._linkEdit = null;
    form.reset();
    this.updateLinkIconPreview('');
    const b = document.getElementById('linkSubmit');
    if (b) b.textContent = '添加友链';
    const c = document.getElementById('linkCancel');
    if (c) c.hidden = true;
  },

  bindLinkAdmin() {
    const form = document.getElementById('linkForm');
    if (form && !form.dataset.bound) {
      form.dataset.bound = '1';
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = String(form.name.value || '').trim();
        const url = String(form.url.value || '').trim();
        const desc = String(form.desc.value || '').trim();
        const icon = String(form.icon && form.icon.value || '').trim();
        if (!name) return toast('先给它起个名字');
        if (!/^https?:\/\//i.test(url)) return toast('网址要 http:// 或 https:// 开头');
        const editing = this._linkEdit;
        const done = this.busyOn(document.getElementById('linkSubmit'), editing ? '保存中…' : '添加中…');
        let ok = false;
        try {
          if (editing) {
            await API.put('/api/links/' + editing, { name: name, url: url, desc: desc, icon: icon });
            toast('已保存');
          } else {
            await API.post('/api/links', { name: name, url: url, desc: desc, icon: icon });
            toast('已添加');
          }
          ok = true;
        } catch (err) {
          toast(err.message || '保存失败');
        } finally {
          if (done) done();          // 先还原按钮，再重置表单（顺序反了会被还原函数盖回「保存修改」）
        }
        if (!ok) return;
        this.apiForget('/api/links');
        if (editing) this.linkFormReset();
        else form.reset();
        await this.refreshLinkList();
      });
      const cancel = document.getElementById('linkCancel');
      if (cancel) cancel.addEventListener('click', () => this.linkFormReset());
      const iconInput = document.getElementById('linkIcon');
      if (iconInput && !iconInput.dataset.bound) {
        iconInput.dataset.bound = '1';
        iconInput.addEventListener('input', () => this.updateLinkIconPreview(iconInput.value));
      }
      const iconFile = document.getElementById('linkIconFile');
      const iconPick = document.getElementById('linkIconPick');
      if (iconPick && !iconPick.dataset.bound) {
        iconPick.dataset.bound = '1';
        iconPick.addEventListener('click', () => {
          if (!iconFile) return;
          iconFile.value = '';
          iconFile.click();
        });
      }
      if (iconFile && !iconFile.dataset.bound) {
        iconFile.dataset.bound = '1';
        iconFile.addEventListener('change', async () => {
          const f = iconFile.files && iconFile.files[0];
          if (!f) return;
          const done = this.busyOn(iconPick, '处理中…');
          try {
            const dataUrl = await shrinkImage(f, 96);
            if (iconInput) iconInput.value = dataUrl;
            this.updateLinkIconPreview(dataUrl);
            toast('图标已经带上，保存后生效');
          } catch (e) {
            toast('这张图读不了，换一张试试');
          } finally { if (done) done(); }
        });
      }
      const iconClear = document.getElementById('linkIconClear');
      if (iconClear && !iconClear.dataset.bound) {
        iconClear.dataset.bound = '1';
        iconClear.addEventListener('click', () => {
          if (iconInput) iconInput.value = '';
          this.updateLinkIconPreview('');
        });
      }
    }
    const list = document.getElementById('linkList');
    if (list && !list.dataset.bound) {
      list.dataset.bound = '1';
      list.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-lact]');
        if (!btn) return;
        const row = btn.closest('[data-id]');
        if (!row) return;
        const id = Number(row.getAttribute('data-id'));
        const rows = this._linkRows || [];
        const i = rows.findIndex((r) => r.id === id);
        const act = btn.getAttribute('data-lact');
        if (i < 0) return;
        if (act === 'edit') {
          const l = rows[i];
          this._linkEdit = l.id;
          const f = document.getElementById('linkForm');
          if (!f) return;
          f.name.value = l.name || '';
          f.url.value = l.url || '';
          f.desc.value = l.desc || '';
          if (f.icon) f.icon.value = l.icon || '';
          this.updateLinkIconPreview(l.icon || '');
          const b = document.getElementById('linkSubmit');
          if (b) b.textContent = '保存修改';
          const c = document.getElementById('linkCancel');
          if (c) c.hidden = false;
          list.innerHTML = this.linkRowsHtml();
          f.name.focus();
          f.scrollIntoView({ block: 'center' });
          return;
        }
        try {
          if (act === 'del') {
            if (!confirm('删掉「' + (rows[i] ? rows[i].name : '') + '」这条友链？')) return;
            await API.del('/api/links/' + id);
            this.apiForget('/api/links');
            if (this._linkEdit === id) this.linkFormReset();
            toast('已删除');
            await this.refreshLinkList();
            return;
          }
          const j2 = act === 'up' ? i - 1 : i + 1;
          if (j2 < 0 || j2 >= rows.length) return;
          const x = rows[i], y = rows[j2];
          await API.put('/api/links/' + x.id, { sort: y.sort });
          await API.put('/api/links/' + y.id, { sort: x.sort });
          this.apiForget('/api/links');
          await this.refreshLinkList();
        } catch (err) {
          toast(err.message || '操作失败');
        }
      });
    }
  },

  musicRowsHtml() {
    const rows = this._musicRows || [];
    if (!rows.length) {
      return '<li class="mba-empty"><span>♪</span>列表还是空的，拖一首进来吧。</li>';
    }
    return rows.map((m, i) => `
      <li class="mba-row" data-id="${m.id}">
        <span class="mba-idx">${String(i + 1).padStart(2, '0')}</span>
        <div class="mba-meta">
          <b>${esc(m.title)}<em class="mr-dur" data-dur=""></em></b>
          <span>${esc(m.artist || '柒乃')} · ${esc(m.src)}</span>
        </div>
        <label class="mba-album-pick">
          <select data-mbset="album" aria-label="把这首放进哪个专辑">
            <option value=""${m.album_id ? '' : ' selected'}>未分辑</option>
            ${(this._mbAlbums || []).map((al) => `<option value="${al.id}"${Number(m.album_id) === Number(al.id) ? ' selected' : ''}>${esc(al.name)}</option>`).join('')}
          </select>
        </label>
        <div class="mba-act">
          <button type="button" class="mba-btn mba-play" data-mbact="test" title="试听这一首" aria-label="试听">▶</button>
          <button type="button" class="mba-btn" data-mbact="up" ${i === 0 ? 'disabled' : ''} title="上移" aria-label="上移">↑</button>
          <button type="button" class="mba-btn" data-mbact="down" ${i === rows.length - 1 ? 'disabled' : ''} title="下移" aria-label="下移">↓</button>
          <button type="button" class="mba-btn mba-del" data-mbact="del" title="删除" aria-label="删除">✕</button>
        </div>
      </li>`).join('');
  },

  async renderAdminMusic() {
    const u = this.state.user;
    if (!u || u.role !== 'admin') { location.hash = '#/menu'; return ''; }
    this.pageTitle = '八音盒 · 白日梦咖啡馆';
    let rows = [];
    try { rows = await API.get('/api/music'); } catch (e) { rows = []; }
    this._musicRows = Array.isArray(rows) ? rows : [];
    try { this._mbAlbums = await API.get('/api/albums'); } catch (e) { this._mbAlbums = []; }
    if (!Array.isArray(this._mbAlbums)) this._mbAlbums = [];
    return `
    <div class="page admin-page">
      ${this.topbar()}
      ${this.adminNav('music')}
      <div class="admin-shell">
        <div class="admin-title">
          <div class="admin-editor-head-main">
            <h1>柒乃的八音盒</h1>
            <p class="admin-sub">共 <b id="mbCountNum">${this._musicRows.length}</b> 首 · 读者点顶栏那个音符按钮打开；先选专辑，再点歌</p>
          </div>
        </div>

        <div class="mba-albums-card">
          <header class="mba-card-head">
            <b>专辑</b>
            <span>读者点开八音盒时先看到这些；名字随手改，改完自动保存</span>
          </header>
          <form class="mba-album-add" id="albumForm">
            <input name="name" maxlength="40" placeholder="新专辑名，例如：汐凪岛的日常" aria-label="新专辑名">
            <button class="btn btn-small btn-primary" type="submit">添加专辑</button>
          </form>
          <ul class="mba-album-list" id="albumList">${this.albumRowsHtml()}</ul>
        </div>

        <div class="mba-grid">
          <form class="mba-upload" id="musicForm">
            <div class="mba-drop" id="mbDrop" tabindex="0" role="button" aria-label="选择或拖入音频文件">
              <span class="mba-drop-ico" aria-hidden="true">♪</span>
              <b>把音频拖进来</b>
              <span class="mba-drop-sub">或点这里选文件 · mp3 / m4a / ogg / wav · 单个 ≤ 20MB</span>
              <em class="mba-file" id="mbFileName">还没有选文件</em>
              <input type="file" name="file" id="mbFile" accept="audio/*,.mp3,.m4a,.ogg,.wav">
            </div>
            <div class="mba-fields">
              <label>曲名<input name="title" maxlength="120" required placeholder="例：海边的咖啡馆"></label>
              <label>歌手<input name="artist" maxlength="80" placeholder="例：柒乃"></label>
            </div>
            <div class="mba-submit">
              <button class="btn btn-primary btn-small" type="submit">上传并添加</button>
              <span>传完自动进播放列表；要换歌就删掉那条再加。</span>
            </div>
          </form>

          <section class="mba-card">
            <header class="mba-card-head">
              <b>播放列表</b>
              <span>右边的下拉改专辑；顺序就是读者那边的播放顺序，用 ↑ ↓ 挪</span>
            </header>
            <ul class="mba-list" id="musicList">${this.musicRowsHtml()}</ul>
          </section>
        </div>
      </div>
    </div>`;
  },

  albumRowsHtml() {
    const list = this._mbAlbums || [];
    const all = this._musicRows || [];
    if (!list.length) return '<li class="mba-empty"><span>♪</span>还没有专辑，先建一张。</li>';
    return list.map((al, i) => {
      const n = all.filter((x) => Number(x.album_id) === Number(al.id)).length;
      return `<li class="mba-album-item" data-alid="${al.id}">
        <input class="mba-album-name" value="${esc(al.name)}" maxlength="40" aria-label="专辑名">
        <span class="mba-album-n">${n} 首</span>
        <button type="button" class="mba-btn" data-albact="up" ${i === 0 ? 'disabled' : ''} aria-label="上移">↑</button>
        <button type="button" class="mba-btn" data-albact="down" ${i === list.length - 1 ? 'disabled' : ''} aria-label="下移">↓</button>
        <button type="button" class="mba-btn mba-del" data-albact="del" aria-label="删除专辑">✕</button>
      </li>`;
    }).join('');
  },

  async refreshAlbumList() {
    try { this._mbAlbums = await API.get('/api/albums'); } catch (e) {}
    if (!Array.isArray(this._mbAlbums)) this._mbAlbums = [];
    const box = document.getElementById('albumList');
    if (box) box.innerHTML = this.albumRowsHtml();
    const list = document.getElementById('musicList');
    if (list) list.innerHTML = this.musicRowsHtml();
  },

  async refreshMusicList() {
    try {
      const rows = await API.get('/api/music');
      this._musicRows = Array.isArray(rows) ? rows : [];
    } catch (e) {}
    const box = document.getElementById('musicList');
    if (box) box.innerHTML = this.musicRowsHtml();
    try { this._mbAlbums = await API.get('/api/albums'); } catch (e) {}
    const alBox = document.getElementById('albumList');
    if (alBox) alBox.innerHTML = this.albumRowsHtml();
    const num = document.getElementById('mbCountNum');
    if (num) num.textContent = (this._musicRows || []).length;
    this.mbLoad(true).then(() => this.mbPaint());
  },

  bindMusicAdmin() {
    const form = document.getElementById('musicForm');
    if (form && !form.dataset.bound) {
      form.dataset.bound = '1';
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const artist = String(fd.get('artist') || '').trim();
        const file = fd.get('file');
        if (!title) return toast('先给它起个名字');
        if (!file || !file.size) return toast('先选一个音频文件');
        if (file.size > 20 * 1024 * 1024) return toast('超过 20MB 了，换短一点的或先压一下');
        const btn = form.querySelector('button[type="submit"]');
        const doneUp = this.busyOn(btn, '上传中…');
        try {
          const up = await fetch('/api/music/upload?name=' + encodeURIComponent(file.name || 'song.mp3'), {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'application/octet-stream' },
            body: file,
            credentials: 'same-origin'
          });
          const r = await up.json().catch(() => ({}));
          if (!up.ok || !r || !r.src) throw new Error((r && r.error) || '上传失败');
          await API.post('/api/music', { title: title, artist: artist, src: r.src });
          form.reset();
          toast('已上传并加入八音盒');
          await this.refreshMusicList();
        } catch (err) {
          toast(err.message || '上传失败');
        } finally {
          if (doneUp) doneUp();
        }
      });
    }
    const drop = document.getElementById('mbDrop');
    const input = document.getElementById('mbFile');
    const nameTag = document.getElementById('mbFileName');
    if (drop && input && !drop.dataset.bound) {
      drop.dataset.bound = '1';
      const showName = () => {
        const f = input.files && input.files[0];
        if (!nameTag) return;
        nameTag.textContent = f ? f.name + ' · ' + (f.size / 1048576).toFixed(1) + 'MB' : '还没有选文件';
        nameTag.classList.toggle('is-set', !!f);
      };
      drop.addEventListener('click', (e) => { if (e.target !== input) input.click(); });
      drop.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
      });
      input.addEventListener('change', showName);
      ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => {
        e.preventDefault(); drop.classList.add('is-over');
      }));
      ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => {
        e.preventDefault(); drop.classList.remove('is-over');
      }));
      drop.addEventListener('drop', (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!f) return;
        const dt = new DataTransfer();
        dt.items.add(f);
        input.files = dt.files;
        showName();
      });
      const form = document.getElementById('musicForm');
      if (form) form.addEventListener('reset', () => setTimeout(showName, 0));
    }
    /* 每首歌的「专辑」下拉：改完立刻存 */
    const listEl = document.getElementById('musicList');
    if (listEl && !listEl.dataset.albBound) {
      listEl.dataset.albBound = '1';
      listEl.addEventListener('change', async (e) => {
        const sel = e.target.closest('[data-mbset="album"]');
        if (!sel) return;
        const row = sel.closest('[data-id]');
        if (!row) return;
        const id = Number(row.getAttribute('data-id'));
        const prev = sel.getAttribute('data-prev') || '';
        const val = sel.value;
        sel.disabled = true;
        try {
          await API.put('/api/music/' + id, { album_id: val === '' ? null : Number(val) });
          const it = (this._musicRows || []).find((x) => x.id === id);
          if (it) it.album_id = val === '' ? null : Number(val);
          sel.setAttribute('data-prev', val);
          toast('已挪到「' + (val === '' ? '未分辑' : (sel.options[sel.selectedIndex] || {}).text) + '」');
          await this.refreshAlbumList();
          this.mbLoad(true).then(() => this.mbPaint());
        } catch (err) {
          sel.value = prev;
          toast(err.message || '改专辑失败');
        } finally {
          sel.disabled = false;
        }
      });
    }

    /* 新建专辑 */
    const aForm = document.getElementById('albumForm');
    if (aForm && !aForm.dataset.bound) {
      aForm.dataset.bound = '1';
      aForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = String(new FormData(aForm).get('name') || '').trim();
        if (!name) return toast('先给专辑起个名字');
        const btn = aForm.querySelector('button[type="submit"]');
        const done = this.busyOn(btn, '添加中…');
        try {
          await API.post('/api/albums', { name: name });
          aForm.reset();
          toast('专辑建好了');
          await this.refreshAlbumList();
        } catch (err) {
          toast(err.message || '建专辑失败');
        } finally {
          if (done) done();
        }
      });
    }

    /* 改名 / 排序 / 删除 */
    const aList = document.getElementById('albumList');
    if (aList && !aList.dataset.bound) {
      aList.dataset.bound = '1';
      aList.addEventListener('change', async (e) => {
        const inp = e.target.closest('.mba-album-name');
        if (!inp) return;
        const li = inp.closest('[data-alid]');
        const id = Number(li.getAttribute('data-alid'));
        const val = String(inp.value || '').trim();
        if (!val) { inp.value = (this._mbAlbums || []).find((x) => x.id === id).name; return; }
        try {
          await API.put('/api/albums/' + id, { name: val });
          const it = (this._mbAlbums || []).find((x) => x.id === id);
          if (it) it.name = val;
          toast('专辑名改好了');
          await this.refreshAlbumList();
        } catch (err) { toast(err.message || '改名失败'); }
      });
      aList.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-albact]');
        if (!btn) return;
        const li = btn.closest('[data-alid]');
        const id = Number(li.getAttribute('data-alid'));
        const act = btn.getAttribute('data-albact');
        const list = this._mbAlbums || [];
        const i = list.findIndex((x) => x.id === id);
        if (i < 0) return;
        if (act === 'del') {
          if (!confirm('删掉专辑「' + list[i].name + '」？里面的歌会回到「未分辑」。')) return;
          try { await API.del('/api/albums/' + id); toast('专辑已删'); await this.refreshAlbumList(); }
          catch (err) { toast(err.message || '删除失败'); }
          return;
        }
        const j = act === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= list.length) return;
        const a = list[i], b = list[j];
        try {
          await API.put('/api/albums/' + a.id, { sort: b.sort });
          await API.put('/api/albums/' + b.id, { sort: a.sort });
          await this.refreshAlbumList();
        } catch (err) { toast(err.message || '调整顺序失败'); }
      });
    }

    const list = document.getElementById('musicList');
    if (list && !list.dataset.bound) {
      list.dataset.bound = '1';
      list.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-mbact]');
        if (!btn) return;
        const row = btn.closest('[data-id]');
        if (!row) return;
        const id = Number(row.getAttribute('data-id'));
        const act = btn.getAttribute('data-mbact');
        const rows = this._musicRows || [];
        const idx = rows.findIndex((x) => x.id === id);
        if (idx < 0) return;
        if (act === 'test') { this.testMusic(id, rows[idx].src, btn); return; }
        if (act === 'del') {
          if (!confirm('把《' + rows[idx].title + '》从八音盒里删掉？')) return;
          try { await API.del('/api/music/' + id); toast('已删除'); await this.refreshMusicList(); }
          catch (err) { toast(err.message || '删除失败'); }
          return;
        }
        const swapWith = act === 'up' ? idx - 1 : idx + 1;
        if (swapWith < 0 || swapWith >= rows.length) return;
        const a = rows[idx];
        const b = rows[swapWith];
        try {
          await API.put('/api/music/' + a.id, { sort: b.sort });
          await API.put('/api/music/' + b.id, { sort: a.sort });
          await this.refreshMusicList();
        } catch (err) {
          toast(err.message || '调整顺序失败');
        }
      });
    }
  },

  async renderAdminUsers() {
    const u = this.state.user;
    if (!u || u.role !== 'admin') { location.hash = '#/menu'; return ''; }
    this.pageTitle = '用户管理 · 白日梦咖啡馆';
    const cached = this.apiCachedGet('/api/admin/users');
    this._usersAll = Array.isArray(cached) ? cached : [];
    this._userStale = !cached;
    this._userFilter = Object.assign({ q: '', role: 'all' }, this._userFilter || {});
    return `
    <div class="page admin-page">
      ${this.topbar()}
      ${this.adminNav('users')}
      <div class="admin-shell">
        <header class="admin-title">
          <div>
            <h2>用户管理</h2>
            <p class="admin-sub" id="userStats">${this._userStale ? '<span class="admin-loading">正在读取用户列表…</span>' : this.userStatsHtml()}</p>
          </div>
        </header>
        <div class="admin-bar" id="userBar">
          <label class="admin-search">
            <span class="admin-search-ico" aria-hidden="true"></span>
            <input type="search" id="userSearch" placeholder="搜索用户名" autocomplete="off" value="${esc(this._userFilter.q)}">
          </label>
          <div class="admin-tabs" id="userTabs" role="tablist">${this.userTabsHtml()}</div>
        </div>
        <div class="admin-list${this._userStale ? ' is-loading' : ''}" id="userList" aria-live="polite" aria-busy="${this._userStale ? 'true' : 'false'}">${this._userStale ? this.adminSkelRows(6) : this.userRowsHtml()}</div>
      </div>
    </div>`;
  },

  userStatsHtml() {
    const all = this._usersAll || [];
    const admins = all.filter((x) => x.role === 'admin').length;
    const shown = this.userFiltered().length;
    const week = all.filter((u) => {
      if (!u.last_login) return false;
      const d = new Date(String(u.last_login).replace(' ', 'T').replace(/Z$/, '') + 'Z');
      return !isNaN(d.getTime()) && Date.now() - d.getTime() < 7 * 86400000;
    }).length;
    const bits = ['共 <b>' + all.length + '</b> 位', '管理员 <b>' + admins + '</b>', '近 7 天登录 <b>' + week + '</b> 人'];
    if (shown !== all.length) bits.push('当前显示 <b>' + shown + '</b> 位');
    return bits.join(' · ');
  },

  userTabsHtml() {
    const f = this._userFilter || {};
    const all = this._usersAll || [];
    const count = (r) => (r === 'all' ? all.length : all.filter((x) => x.role === r).length);
    return [['all', '全部'], ['admin', '管理员'], ['user', '普通用户']].map(([k, label]) =>
      `<button type="button" role="tab" data-role-tab="${k}" class="${f.role === k ? 'on' : ''}" aria-selected="${f.role === k}">${label}<b>${count(k)}</b></button>`
    ).join('');
  },

  userFiltered() {
    const f = this._userFilter || {};
    const q = String(f.q || '').trim().toLowerCase();
    let list = (this._usersAll || []).slice();
    if (f.role && f.role !== 'all') list = list.filter((x) => x.role === f.role);
    if (q) list = list.filter((x) => String(x.username || '').toLowerCase().indexOf(q) !== -1);
    list.sort((x, y) => {
      if (x.role !== y.role) return x.role === 'admin' ? -1 : 1;
      return String(y.created_at || '').localeCompare(String(x.created_at || ''));
    });
    return list;
  },

  userRowsHtml() {
    const list = this.userFiltered();
    if (!list.length) {
      return `<div class="admin-empty">
        <p class="admin-empty-title">没有匹配的用户</p>
        <p class="admin-empty-hint">换个关键词，或者点上面的「全部」。</p>
      </div>`;
    }
    return `<ul class="admin-rows">${list.map((x) => this.userRowHtml(x)).join('')}</ul>`;
  },

  userRowHtml(x) {
    const me = !!(this.state.user && (this.state.user.id === x.id || this.state.user.username === x.username));
    return `<li class="admin-row admin-row-user" data-id="${x.id}">
      <span class="admin-row-avatar">${this.avatarHtml(x, 34)}</span>
      <div class="admin-row-main">
        <div class="admin-row-line">
          <b class="admin-row-title">${esc(x.username)}</b>
          ${x.role === 'admin' ? '<span class="tag tag-main">管理员</span>' : '<span class="tag tag-personal">用户</span>'}
        </div>
        <span class="admin-row-meta">加入于 ${esc(formatTime(x.created_at))} · ${x.last_login ? '最后登录 ' + esc(formatTime(x.last_login)) + (daysAgoText(x.last_login) ? '（' + daysAgoText(x.last_login) + '）' : '') : '从未登录'}</span>
      </div>
      <div class="admin-row-actions">
        ${me ? '<span class="admin-self">当前账号</span>' : `
          <button class="admin-act" type="button" data-action="set-role" data-id="${x.id}" data-role="${x.role === 'admin' ? 'user' : 'admin'}">${x.role === 'admin' ? '设为用户' : '设为管理员'}</button>
          <button class="admin-act admin-act-danger" type="button" data-action="delete-user" data-id="${x.id}">删除</button>`}
      </div>
    </li>`;
  },

  refreshUserList() {
    const list = document.getElementById('userList');
    if (list) list.innerHTML = this.userRowsHtml();
    const stats = document.getElementById('userStats');
    if (stats) stats.innerHTML = this.userStatsHtml();
    const tabs = document.getElementById('userTabs');
    if (tabs) tabs.innerHTML = this.userTabsHtml();
  },

  /* ---------- 卡片跟随鼠标的 3D 倾斜 ---------- */
  /* ---------- 「主线故事」有新章节的小提示 ---------- */
  // SQLite 存的是 UTC 的 "YYYY-MM-DD HH:MM:SS"。不补 Z 的话 Date.parse 会按本地时间算，
  // 时区一偏就会把"刚更新"判成"早看过了"（或者反过来一直显示 New!）。
  tsOf(s) {
    // 只接受字符串：传数字 0 进来会变成 Date.parse('0Z')，
    // 那在 Chrome 里是 2000-01-01 而不是 0 —— 假值判断会被它骗过去。
    const t = typeof s === 'string' ? s.trim() : '';
    if (!t) return 0;
    const norm = t.indexOf('T') > -1 ? t : t.replace(' ', 'T');
    const ms = Date.parse(/[Zz]$|[+-]\d\d:?\d\d$/.test(norm) ? norm : norm + 'Z');
    return Number.isFinite(ms) ? ms : 0;
  },
  mainLatest() {
    const m = this.state.menu;
    return this.tsOf(m && m.latest ? m.latest.main : 0);
  },
  mainSeenTs() {
    try {
      const v = Number(localStorage.getItem('daydream-main-seen') || 0);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (e) { return 0; }
  },
  // 首次访问（还没有记录）不提示，否则每个新访客一进书架就看到 New!
  hasNewMain() {
    const cur = this.mainLatest(), seen = this.mainSeenTs();
    return cur > 0 && seen > 0 && cur > seen;
  },
  // 点进「主线故事」模块就算看过了 —— 不需要特地去看具体是哪一章
  markMainSeen() {
    const cur = this.mainLatest();
    if (!cur) return;
    try { localStorage.setItem('daydream-main-seen', String(cur)); } catch (e) {}
  },

  // 哪些页面铺壁纸背景：封面页和文章页不铺，其余主要页面都铺。
  // 未知路由会回落到封面页，所以也按"不铺"处理。
  wallpaperOnRoute(route) {
    const h = String(route == null ? location.hash : route).replace(/^#/, '').replace(/^\//, '');
    const first = h.split('/').filter(Boolean)[0] || '';
    return ['login', 'menu', 'main', 'personal', 'settings', 'profile', 'admin', 'links'].indexOf(first) >= 0;
  },

  /* 「金色桌布」主题：留言板 / 游戏页。只切一个 html[data-cloth]，
     配色全在 CSS 里换，逻辑不用跟着改。 */
  setCloth(on) {
    const root = document.documentElement;
    if (!this._cloth) {
      const el = document.createElement('div');
      el.id = 'cloth';
      el.className = 'cloth';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<span class="cloth-mark"></span>';
      document.body.appendChild(el);
      this._cloth = el;
    }
    this._cloth.classList.toggle('on', !!on);
    if (on) root.setAttribute('data-cloth', 'on'); else root.removeAttribute('data-cloth');
  },
  setWallpaper(on) {
    const root = document.documentElement;
    if (on) { this.ensureWallpaperLayer(); root.setAttribute('data-wallpaper', 'on'); }
    else root.removeAttribute('data-wallpaper');
  },

  // 壁纸层只建一次，之后靠 <html data-wallpaper> 切换显隐，避免每次翻页都重建
  ensureWallpaperLayer() {
    if (this._wpLayer || !document.body) return this._wpLayer;
    const el = document.createElement('div');
    el.className = 'wp-bg';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    this._wpLayer = el;
    return el;
  },

  // 主页动态壁纸：只有"宽屏 + 允许动效 + 不省流量 + 网络不差"时才真的去下视频，
  // 其余情况（手机、3G、省流量模式、系统开了减少动态效果）就停在海报图上，不浪费流量。
  /* 把"为什么没加载动态壁纸"集中成一处：控制台能报出来，测试也能断言 */
  /* ---------- 点击封面时的风铃音效（浏览器实时合成，0 KB 下载） ----------
     风铃是「有音高的金属敲击声」，物理很干净：一根金属管的振动是几个非谐分音
     （频率比 1 : 2.756 : 5.404 : 8.933），高次分音衰减更快。照这个叠加，再加
     6ms 的击打噪声和几拍衰减延迟当混响 —— 和 tools/make-chime.py 是同一套算法。
     想换风格只改下面的 CHIME_VOICING（单声 / 三声 / 摇曳）。 */
  /* 翻开封面时的一层光：一张透明的动态 WebP，铺满视口、不挡点击，
     0.7 秒后自己淡出并移除。 */
  coverBurst() {
    if (document.getElementById('coverBurst')) return;
    const el = document.createElement('div');
    el.id = 'coverBurst';
    el.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.src = '/img/cover-burst.webp';
    img.alt = '';
    el.append(img);
    document.body.append(el);
    setTimeout(() => el.classList.add('is-out'), 620);
    setTimeout(() => el.remove(), 980);
  },

  chime(voicing) {
    // 默认音型：一声清响（参数可覆盖，便于预览里 A/B 对比）
    const V = voicing || [[1046.5, 0, 1]];
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;                        // 老浏览器直接静音，绝不耽误点书
    try {
      if (!this._ac) this._ac = new Ctx();
      const ac = this._ac;
      if (ac.state === 'suspended' && ac.resume) ac.resume();   // iOS 必须在用户手势里恢复
      const RATIOS = [1, 2.756, 5.404, 8.933];
      const TAUS = [1.7, 0.85, 0.48, 0.26];   // 衰减更长：拖尾更久，像真的金属管
      const AMPS = [1, 0.42, 0.20, 0.09];
      const t0 = ac.currentTime + 0.02;
      const master = ac.createGain();
      master.gain.value = 0.09;              // 很轻：它是点缀，绝不能盖过阅读
      master.connect(ac.destination);
      // 几拍衰减延迟当混响，给一点空间感（干声会显得很电子）
      [[0.055, 0.24], [0.098, 0.17], [0.163, 0.12], [0.242, 0.085], [0.341, 0.055]].forEach(function (pair) {
        const dl = ac.createDelay(0.5);
        dl.delayTime.value = pair[0];
        const gg = ac.createGain();
        gg.gain.value = pair[1];
        master.connect(dl); dl.connect(gg); gg.connect(ac.destination);
      });
      // 敲响一根管子
      const ping = function (f0, at, amp) {
        for (let i = 0; i < RATIOS.length; i++) {
          const o = ac.createOscillator();
          o.type = 'sine';
          o.frequency.value = f0 * RATIOS[i];
          const g = ac.createGain();
          const dur = TAUS[i] * 3.2;
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(AMPS[i] * amp, at + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
          o.connect(g); g.connect(master);
          o.start(at); o.stop(at + dur + 0.02);
        }
        // 击打瞬间那 6ms 的金属噪声，没有它就不像敲出来的
        const n = Math.max(1, Math.floor(ac.sampleRate * 0.006));
        const buf = ac.createBuffer(1, n, ac.sampleRate);
        const ch = buf.getChannelData(0);
        for (let k = 0; k < n; k++) {
          ch[k] = (Math.random() * 2 - 1) * Math.exp(-k / (ac.sampleRate * 0.0018));
        }
        const src = ac.createBufferSource();
        src.buffer = buf;
        const ng = ac.createGain();
        ng.gain.value = 0.30 * amp;
        src.connect(ng); ng.connect(master);
        src.start(at);
      };
      (V || [[1046.5, 0, 1]]).forEach(function (v) { ping(v[0], t0 + v[1], v[2]); });
    } catch (e) { /* 出不了声也绝不能影响看书 */ }
  },

  wallpaperBlockers() {
    const out = [];
    try { if (!window.matchMedia('(min-width: 900px)').matches) out.push('窗口不足 900px'); } catch (e) {}
    try {
      const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (c) {
        if (c.saveData) out.push('浏览器开了省流量');
        const t = c.effectiveType || '';
        if (/(^|-)2g$/.test(t) || t === 'slow-2g' || t === '3g') out.push('网络 ' + t);
      }
    } catch (e) {}
    try { if (this.reduceMotion()) out.push('系统要求减少动态效果'); } catch (e) {}
    return out;
  },

  /* 浏览器拦下自动播放时的兜底：等一次点击（点页面任意处或那枚按钮）再播 */
  armWallpaperTap(v) {
    if (this._wpTapArmed) return;
    this._wpTapArmed = true;
    console.info('[壁纸] 浏览器拦下了自动播放：点一下页面任意处即可播放');
    const go = () => {
      document.removeEventListener('pointerdown', go, true);
      const q = v.play();
      if (q && q.catch) q.catch(() => {});
    };
    document.addEventListener('pointerdown', go, true);
  },

  initWallpaper() {
    const v = document.getElementById('wpVideo');
    if (!v || v.dataset.loaded) return;
    let wide = false, saveData = false, conn = '';
    try {
      wide = window.matchMedia('(min-width: 900px)').matches;
      const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (c) { saveData = !!c.saveData; conn = c.effectiveType || ''; }
    } catch (e) {}
    const slow = /(^|-)2g$/.test(conn) || conn === 'slow-2g' || conn === '3g';
    if (!wide || saveData || slow || this.reduceMotion()) {
      // 以前这里是静默 return：出问题时页面上一点线索都没有，只能靠猜。
      // 现在把原因说出来，并且监听窗口变化 —— 条件变好了就自动补上。
      console.info('[壁纸] 暂不加载动态壁纸：' + this.wallpaperBlockers().join('、'));
      if (wide && !this._wpRetry) {
        this._wpRetry = true;
        const retry = () => {
          if (!this.wallpaperBlockers().length) { window.removeEventListener('resize', retry); this.initWallpaper(); }
        };
        window.addEventListener('resize', retry, { passive: true });
      }
      return;
    }
    const src = v.dataset.src;
    if (!src) return;
    v.dataset.loaded = '1';
    v.addEventListener('canplay', () => v.classList.add('on'), { once: true });
    v.addEventListener('error', () => v.classList.remove('on'), { once: true });
    v.src = src;
    const p = v.play();
    // 被浏览器拦下（省电模式、自动播放策略）时不再静默放弃：等一次点击就播
    if (p && p.catch) p.catch(() => this.armWallpaperTap(v));
  },

  // 段落计数：必须和后台 plainToHtml 的规则一致（测试会逐条比对两边结果，防跑偏）
  countParagraphs(text) {
    const src = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
    if (!src) return 0;
    const blocks = /\n[ \t]*\n/.test(src) ? src.split(/\n[ \t]*\n+/) : src.split('\n');
    return blocks.filter(b => b.trim()).length;
  },

  /* ---------- 后台正文编辑器：写作台（左结构 / 中正文 / 右预览·检查·版本） ----------
     仍然是同一个 <textarea> + 标记语法，只是把「写」这件事周围的脚手架补齐了：
       · 实时预览、检查、版本三个抽屉（手机上排在正文下面）
       · 本机自动保存 + 草稿恢复（换设备不跟手，所以只叫「本机快照」）
       · [[ 自动补全设定名
       · 左侧结构树，随时跳到别的一节
     所有状态都挂在闭包里，不污染 App.state。 */
  initEditor() {
    const box = document.querySelector('textarea[name="content"]');
    if (!box || !window.Rich) return;
    const R = window.Rich;
    const byId = (id) => document.getElementById(id);
    const bar = byId('editorToolbar');
    const pane = byId('editorPreview');
    const tabs = byId('wsTabs');
    const checkList = byId('wsChecks');
    const histList = byId('wsHist');
    const checkNum = byId('wsCheckNum');
    const footPos = byId('wsPos');
    const footCount = byId('wsCount');
    const footSaved = byId('wsSaved');
    const hint = byId('paraHint');
    const info = byId('wsInfo');
    const restore = byId('wsRestore');
    const wsWrap = byId('wsWork');
    if (!bar || !pane) return;

    const editId = (location.hash.match(/admin\/edit\/(\d+)/) || [])[1] || 'new';
    const K_DRAFT = 'dream-edit:' + editId;
    const K_HIST = 'dream-edit-hist:' + editId;
    const LIMIT_HIST = 12;

    /* ---------- 小工具 ---------- */
    const hhmm = (ts) => {
      const d = new Date(ts || Date.now());
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    };
    const store = {
      get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
      del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    };
    // 字数：去掉标记符号与空白，比“字符数”更接近作者心里的字数
    const plainLen = (t) => String(t || '')
      .replace(/^\s*:::[a-z]+.*$/gm, '')
      .replace(/[#*>\[\]{}|=~:_`\-]/g, '')
      .replace(/\s+/g, '').length;

    /* ---------- 预览 ---------- */
    const paint = () => {
      const html = R.render(box.value);
      pane.innerHTML = html || '<p class="ph">（写完左边，这里就会出现）</p>';
      this.markWiki(pane);
    };
    let paintTimer = 0;
    const lazyPaint = () => { clearTimeout(paintTimer); paintTimer = setTimeout(paint, 120); };

    /* ---------- 底部状态 ---------- */
    const caretPara = () => {
      const before = box.value.slice(0, box.selectionStart);
      const n = before.split('\n').length;
      return Math.max(1, n);
    };
    const refreshStats = () => {
      const n = this.countParagraphs(box.value);
      if (hint) hint.textContent = n === 0 ? '正文还是空的' : '共 ' + n + ' 段';
      if (footCount) footCount.textContent = plainLen(box.value).toLocaleString() + ' 字';
      if (footPos) footPos.textContent = '第 ' + caretPara() + ' 段';
    };

    /* ---------- 抽屉：预览 / 检查 / 版本 ---------- */
    const showPanel = (name) => {
      if (!tabs) return;
      [...tabs.querySelectorAll('[data-panel]')].forEach((b) => b.classList.toggle('is-on', b.dataset.panel === name));
      [...document.querySelectorAll('.ws-panel')].forEach((p) => p.classList.toggle('is-on', p.id === 'wsPanel-' + name));
      if (name === 'check') runChecks();
      if (name === 'hist') paintHist();
    };

    /* ---------- 检查 ---------- */
    let wikiNames = [];
    const runChecks = () => {
      if (!checkList) return;
      const text = box.value;
      const items = [];
      const lines = text.split('\n');

      // 1. ::: 块没关
      let depth = 0, openAt = 0;
      lines.forEach((l, i) => {
        const t = l.trim();
        if (/^:::(epi|doc|memo|whisper|seal|say|letter|spoiler|card|note)\b/.test(t)) {
          if (!depth) openAt = i + 1;
          depth++;
        } else if (t === ':::') {
          depth = Math.max(0, depth - 1);
        }
      });
      if (depth) items.push({ lv: 'bad', text: '第 ' + openAt + ' 行的 ::: 块没收尾，补一行 :::', line: openAt });

      // 2. 空块（:::note 下面一行都没有）；印章的内容就在开头那一行，不算空块
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^:::(epi|doc|memo|whisper|say|letter|spoiler|card|note)\b/.test(lines[i].trim())
          && lines[i + 1].trim() === ':::') {
          items.push({ lv: 'warn', text: '第 ' + (i + 1) + ' 行的块是空的', line: i + 1 });
        }
      }

      // 3. [[名字]] 指向的设定不存在
      const missing = [];
      const reWiki = /\[\[([^\[\]|]+)(?:\|[^\[\]]+)?\]\]/g;
      let mm;
      while ((mm = reWiki.exec(text))) {
        const name = mm[1].trim();
        if (wikiNames.length && !wikiNames.includes(name) && !missing.includes(name)) missing.push(name);
      }
      if (missing.length) items.push({ lv: 'warn', text: '这些互链没有对应的设定：' + missing.slice(0, 4).join('、') });

      // 4. 超长段（一段两百多字，手机上就是一大坨）
      lines.forEach((l, i) => {
        const t = l.trim();
        if (!t || /^:::|^#{2,3}\s|^!\[|^>/.test(t)) return;
        if (t.length > 220) items.push({ lv: 'warn', text: '第 ' + (i + 1) + ' 段有 ' + t.length + ' 字，考虑断开', line: i + 1 });
      });

      // 5. 行尾空格 / 全角空格 / 连续空行
      lines.forEach((l, i) => {
        if (/[ \t]+$/.test(l) && !/ {2}$/.test(l)) items.push({ lv: 'ok', text: '第 ' + (i + 1) + ' 行行尾多了空格', line: i + 1 });
        if (/[\u3000]/.test(l)) items.push({ lv: 'ok', text: '第 ' + (i + 1) + ' 行有全角空格', line: i + 1 });
      });
      if (/\n{3,}/.test(text)) items.push({ lv: 'warn', text: '有连续三行以上的空行' });

      // 6. 引号配对
      const open = (text.match(/「/g) || []).length;
      const close = (text.match(/」/g) || []).length;
      if (open !== close) items.push({ lv: 'warn', text: '「」数量对不上（' + open + ' 个「 / ' + close + ' 个」）' });
      const lq = (text.match(/“/g) || []).length;
      const rq = (text.match(/”/g) || []).length;
      if (lq !== rq) items.push({ lv: 'warn', text: '“”数量对不上（' + lq + ' / ' + rq + '）' });

      // 7. 简介
      const sum = document.querySelector('#adminForm input[name="summary"]');
      if (sum && !sum.value.trim()) items.push({ lv: 'ok', text: '还没写卡片简介（留空会自动截取正文开头）' });

      const bad = items.filter((x) => x.lv === 'bad').length;
      const warn = items.filter((x) => x.lv === 'warn').length;
      if (checkNum) {
        checkNum.hidden = !(bad + warn);
        checkNum.textContent = String(bad + warn);
      }
      checkList.innerHTML = items.length
        ? items.map((x) => `<li class="ws-check ${x.lv}"><i>${x.lv === 'bad' ? '！' : x.lv === 'warn' ? '·' : '·'}</i>`
          + `<span>${esc(x.text)}</span>${x.line ? `<em data-line="${x.line}">定位</em>` : ''}</li>`).join('')
        : '<li class="ws-check ok"><i>✓</i><span>没发现明显问题，可以发了</span></li>';
      return { bad, warn };
    };

    // 点「定位」跳到那一行
    checkList && checkList.addEventListener('click', (ev) => {
      const em = ev.target.closest('[data-line]');
      if (!em) return;
      const ln = Number(em.dataset.line) - 1;
      const lines = box.value.split('\n');
      let pos = 0;
      for (let i = 0; i < ln && i < lines.length; i++) pos += lines[i].length + 1;
      box.focus();
      box.setSelectionRange(pos, pos + (lines[ln] || '').length);
      const lh = parseFloat(getComputedStyle(box).lineHeight) || 26;
      box.scrollTop = Math.max(0, ln * lh - box.clientHeight / 2);
    });

    /* ---------- 版本（本机快照） ---------- */
    const snapList = () => store.get(K_HIST, []);
    const paintHist = () => {
      if (!histList) return;
      const list = snapList();
      histList.innerHTML = list.length
        ? list.map((s, i) => `<li><b>${esc(s.t)}</b><span>${esc(s.label || '自动')}</span>`
          + `<span>${plainLen(s.v).toLocaleString()} 字</span><button type="button" data-hist="${i}">恢复</button></li>`).join('')
        : '<li><span>还没有快照。改动满两分钟或手动保存时会自动留一份。</span></li>';
    };
    const snap = (label) => {
      const v = box.value;
      if (!v.trim()) return;
      const list = snapList();
      if (list[0] && list[0].v === v) return;
      if (label === '自动' && list[0] && Date.now() - (list[0].at || 0) < 120000) return;
      list.unshift({ t: hhmm(), at: Date.now(), label, v });
      store.set(K_HIST, list.slice(0, LIMIT_HIST));
      paintHist();
    };
    histList && histList.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-hist]');
      if (!b) return;
      const s = snapList()[Number(b.dataset.hist)];
      if (!s || !confirm('把这版内容恢复进编辑框？当前内容会先存成一份快照。')) return;
      snap('恢复前');
      box.value = s.v;
      box.dispatchEvent(new Event('input'));
      paint();
    });

    /* ---------- 本机自动保存 ---------- */
    const markSaved = (t) => {
      if (!footSaved) return;
      footSaved.textContent = '已保存 ' + t;
      footSaved.className = 'is-clean';
    };
    let saveTimer = 0;
    const autoSave = () => {
      const t = hhmm();
      if (store.set(K_DRAFT, { t, at: Date.now(), v: box.value })) markSaved(t);
      snap('自动');
    };
    const lazySave = () => {
      if (footSaved) { footSaved.textContent = '未保存…'; footSaved.className = 'is-dirty'; }
      clearTimeout(saveTimer);
      saveTimer = setTimeout(autoSave, 2200);
    };

    // 打开时若本机有更新的草稿，给一条可恢复的提示（不自动覆盖）
    const draft = store.get(K_DRAFT, null);
    if (restore && draft && typeof draft.v === 'string' && draft.v !== box.value && draft.v.trim()) {
      restore.innerHTML = `<div class="ws-hint-bar"><span>本机还有一份 ${esc(draft.t || '')} 的草稿（${plainLen(draft.v).toLocaleString()} 字）</span>`
        + '<button type="button" data-r="use">用这份草稿</button>'
        + '<button type="button" data-r="drop" class="ghost">丢掉</button></div>';
      restore.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-r]');
        if (!b) return;
        if (b.dataset.r === 'use') {
          box.value = draft.v;
          box.dispatchEvent(new Event('input'));
          paint();
        } else {
          store.del(K_DRAFT);
        }
        restore.innerHTML = '';
      });
    }
    if (draft && draft.v === box.value) markSaved(draft.t || hhmm());

    /* ---------- 工具栏 ---------- */
    const PH = { bold: '加粗文字', italic: '斜体文字', hl: '要highlight的文字', del: '作废的字' };
    /* 版式块开关：光标在某个版式块里就切换它的修饰词（:::center big 叠着用），
       不在块里就新插一个。这样「居中 + 放大」「手写 + 居中」都能叠出来。 */
    const LAYOUT_KINDS = ['center', 'big', 'small', 'hw', 'kai'];
    const LAYOUT_PLACE = { center: '这一行居中显示。', big: '放大的一行。', small: '缩小的一行。', hw: '手写的字，信封背面的那种。', kai: '楷体的一行。' };
    const layoutBlockAt = () => {
      const v = box.value;
      const at = box.selectionStart;
      const lines = v.split('\n');
      const cur = v.slice(0, at).split('\n').length - 1;
      for (let k = cur; k >= 0; k--) {
        const m = /^:::\s*(.*)$/.exec(lines[k].trim());
        if (!m) continue;
        const words = m[1].split(/\s+/).filter(Boolean);
        if (!words.length) return null;                       // 碰到收尾的 :::
        if (LAYOUT_KINDS.indexOf(words[0]) < 0) return null;  // 不是版式块
        return { line: k, words: words };
      }
      return null;
    };
    const toggleLayout = (kind) => {
      const hit = layoutBlockAt();
      if (!hit) {
        const body = ':::' + kind + '\n' + LAYOUT_PLACE[kind] + '\n:::';
        const start = box.selectionStart;
        const head = ':::' + kind + '\n';
        R.insertBlock(box, body, start + head.length, start + head.length + LAYOUT_PLACE[kind].length);
        return;
      }
      const lines = box.value.split('\n');
      const words = hit.words.slice();
      let lineStart = 0;
      for (let k = 0; k < hit.line; k++) lineStart += lines[k].length + 1;
      const j = words.indexOf(kind);
      if (j >= 0) words.splice(j, 1);
      else words.push(kind);
      let caret = lineStart;
      if (words.length) {
        lines[hit.line] = ':::' + words.join(' ');
        caret = lineStart + lines[hit.line].length;   // 光标停在开头行末尾，方便接着叠下一个
      } else {
        let end = -1;
        for (let k = hit.line + 1; k < lines.length; k++) {
          if (lines[k].trim() === ':::') { end = k; break; }
        }
        if (end > 0) { lines.splice(end, 1); lines.splice(hit.line, 1); }
        else lines[hit.line] = '';
      }
      box.value = lines.join('\n');
      box.focus();
      box.selectionStart = box.selectionEnd = Math.min(caret, box.value.length);
      box.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const doAct = (act) => {
      if (act === 'bold') R.surround(box, '**', '**', PH.bold);
      else if (act === 'italic') R.surround(box, '*', '*', PH.italic);
      else if (act === 'hl') R.surround(box, '==', '==', '高亮的话');
      else if (act === 'del') R.surround(box, '~~', '~~', '划掉的字');
      else if (act === 'zoom') R.surround(box, '^^', '^^', '大一点的字');
      else if (act === 'center' || act === 'big' || act === 'small' || act === 'hw' || act === 'kai') toggleLayout(act);
      else if (act === 'h2') R.prefixLines(box, '## ');
      else if (act === 'h3') R.prefixLines(box, '### ');
      else if (act === 'quote') R.prefixLines(box, '> ');
      else if (act === 'hr') R.insertBlock(box, '---');
      else if (act === 'scene') R.insertBlock(box, ':::scene');
      else if (act === 'beat') R.insertBlock(box, ':::beat');
      else if (act === 'time') R.insertBlock(box, ':::time 04:12 · 雨', 8, 16);
      else if (act === 'epi') R.insertBlock(box, ':::epi 出自哪里\n一句放在章首的引文。\n:::', 7, 15);
      else if (act === 'doc') R.insertBlock(box, ':::doc 档案标题\n正文按照档案的口吻写……\n:::', 7, 12);
      else if (act === 'memo') R.insertBlock(box, ':::memo 便签标题\n一行一行写上去。\n:::', 8, 13);
      else if (act === 'whisper') R.insertBlock(box, ':::whisper\n声音很轻的一句话。\n:::', 11, 19);
      else if (act === 'seal') R.insertBlock(box, ':::seal 驳回\n:::', 8, 11);
      else if (act === 'msg') R.insertBlock(box, ":::msg 我\n对方：在吗。\n我：在。\n- 已读状态：未读\n:::", 7, 8);
      else if (act === 'log') R.insertBlock(box, ":::log 走廊 · 监控\n03:41 摄像头自己转了一个角度。\n03:44 消防通道的门开着。\n:::", 7, 14);
      else if (act === 'board') R.insertBlock(box, ":::board 今日黑板\n晚潮\n:::", 9, 13);
      else if (act === 'broadcast') R.insertBlock(box, ":::broadcast 城市广播\n今日 18:00 起，全域进入静默。\n:::", 13, 17);
      else if (act === 'dream') R.insertBlock(box, ":::dream\n船没有开，只是浮在海面上。\n:::", 9, 22);
      else if (act === 'redact') R.surround(box, '%%', '%%', '被涂掉的字');
      else if (act === 'note') R.insertBlock(box, ':::note 提示标题\n写在这里\n:::', 8, 12);
      else if (act === 'image') {
        // 本地上传：选文件 → 压到长边 1400 → 传到 /api/media → 插入 ![](/api/media/<id>)
        // 插入发生在异步回调里，所以这里提前 return，不走下面那套立即 paint。
        App.pickArticleImage(box, (url) => {
          R.insertBlock(box, '![图片说明](' + url + ')', 2, 6);
          paint();
          refreshStats();
          lazySave();
        });
        return;
      }
      else if (act === 'say') R.insertBlock(box, ':::say 角色名\n「台词……」\n:::', 4, 7);
      else if (act === 'letter') R.insertBlock(box, ':::letter 标题\n内容……\n:::', 8, 10);
      else if (act === 'spoiler') R.insertBlock(box, ':::spoiler 后文剧透\n这里写不能提前看的内容……\n:::', 10, 14);
      else if (act.indexOf('c-') === 0) R.surround(box, '{{' + act.slice(2) + '|', '}}', '文字');
      else if (act === 'wiki') R.surround(box, '[[', ']]', '名字');
      else if (act === 'wiki-alias') R.surround(box, '[[', '|显示文字]]', '名字');
      else if (act === 'card') R.insertBlock(box, ':::card 名字 | 别名\n@ 一句话简介（年龄 / 身份 之类）\n正文……\n:::', 8, 10);
      paint();
      refreshStats();
      lazySave();
    };

    const onToolAct = (ev) => {
      const btn = ev.target.closest('[data-act]');
      if (!btn) return;
      ev.preventDefault();
      const st = box.scrollTop, sl = box.scrollLeft;   // 记住视野，别让长文跳回顶部
      const panel = document.getElementById('wsMorePanel');
      if (panel) panel.hidden = true;
      const mb = document.getElementById('wsMore');
      if (mb) { mb.classList.remove('is-on'); mb.setAttribute('aria-expanded', 'false'); }
      doAct(btn.dataset.act);
      box.focus();
      box.scrollTop = st;
      box.scrollLeft = sl;
    };
    bar.addEventListener('click', onToolAct);
    const morePanel = document.getElementById('wsMorePanel');
    if (morePanel) morePanel.addEventListener('click', onToolAct);

    tabs && tabs.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-panel]');
      if (b) showPanel(b.dataset.panel);
    });

    box.addEventListener('input', () => { lazyPaint(); refreshStats(); lazySave(); closeComplete(); });
    box.addEventListener('keyup', (ev) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(ev.key)) refreshStats();
    });
    box.addEventListener('click', refreshStats);
    box.addEventListener('blur', () => setTimeout(closeComplete, 150));

    // Ctrl/Cmd + B / I / K
    box.addEventListener('keydown', (ev) => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      const k = (ev.key || '').toLowerCase();
      if (k === 'b' || k === 'i') { ev.preventDefault(); doAct(k === 'b' ? 'bold' : 'italic'); return; }
      if (k === 's') { ev.preventDefault(); autoSave(); return; }
      if (k === 'enter') { ev.preventDefault(); const c = pickComplete(); if (c != null) applyComplete(c); }
    });

    /* ---------- [[ 自动补全 ---------- */
    let completeEl = null;
    let completeItems = [];
    const closeComplete = () => { if (completeEl) { completeEl.remove(); completeEl = null; } };
    const pickComplete = () => (completeEl ? completeEl.querySelector('button.is-on') : null);
    const applyComplete = (btn) => {
      if (!btn) return;
      const name = btn.dataset.name;
      const pos = box.selectionStart;
      const before = box.value.slice(0, pos);
      const m = /\[\[([^\[\]\n|]{0,20})$/.exec(before);
      if (!m) return;
      const start = pos - m[0].length;
      box.value = box.value.slice(0, start) + '[[' + name + ']]' + box.value.slice(pos);
      const caret = start + name.length + 4;
      box.setSelectionRange(caret, caret);
      closeComplete();
      box.dispatchEvent(new Event('input'));
    };
    const showComplete = (kw) => {
      const pool = wikiNames.filter((n) => !kw || n.indexOf(kw) === 0 || n.indexOf(kw) >= 0).slice(0, 8);
      if (!pool.length) { closeComplete(); return; }
      if (!completeEl) {
        completeEl = document.createElement('div');
        completeEl.className = 'ws-complete';
        bar.after(completeEl);
      }
      completeItems = pool;
      completeEl.innerHTML = pool.map((n, i) => `<button type="button" data-name="${esc(n)}" class="${i === 0 ? 'is-on' : ''}">${esc(n)}</button>`).join('');
    };
    completeEl && null;
    document.addEventListener('click', (ev) => {
      if (!completeEl) return;
      if (ev.target.closest('.ws-complete')) {
        const b = ev.target.closest('[data-name]');
        if (b) { ev.preventDefault(); applyComplete(b); }
        return;
      }
      if (!ev.target.closest('#editorToolbar')) closeComplete();
    });
    box.addEventListener('input', () => {
      if (!wikiNames.length) return;
      const m = /\[\[([^\[\]\n|]{0,20})$/.exec(box.value.slice(0, box.selectionStart));
      if (m) showComplete(m[1].trim()); else closeComplete();
    });

    /* ---------- 设定名（给 [[ 补全 用，结构树已经去掉） ---------- */
    API.get('/api/menu').then((m) => {
      const seen = {};
      const list = ((m && m.settings) || []);
      const names = [];
      list.forEach((s) => { const t = String(s.title || '').trim(); if (t && !seen[t]) { seen[t] = 1; names.push(t); } });
      list.forEach((s) => { settingAliasList(s).forEach((a) => { if (!seen[a]) { seen[a] = 1; names.push(a); } }); });
      wikiNames = names;
    }).catch(() => {});

    /* ---------- 顶部信息条 ---------- */
    const refreshInfo = () => {
      if (!info) return;
      const cat = document.querySelector('#adminForm [name="category"]');
      const chNo = document.querySelector('#adminForm [name="chapter_no"]');
      const chTitle = document.querySelector('#adminForm [name="chapter_title"]');
      const secNo = document.querySelector('#adminForm [name="section_no"]');
      const secTitle = document.querySelector('#adminForm [name="section_title"]');
      const bits = [];
      if (cat && cat.value === 'main') {
        if (chNo && chNo.value !== '') bits.push(this.chapterLabel(chNo.value, chTitle && chTitle.value));
        else bits.push('未定章');
        if (secNo && secNo.value) bits.push('第 ' + secNo.value + ' 节');
        if (secTitle && secTitle.value) bits.push(secTitle.value);
      } else if (cat && cat.value === 'personal') {
        bits.push('个人章');
        if (secTitle && secTitle.value) bits.push(secTitle.value);
      } else {
        bits.push('设定');
      }
      bits.push(editId === 'new' ? '新建（还没保存过）' : '编号 #' + editId);
      info.innerHTML = bits.map((x) => `<b>${esc(x)}</b>`).join('<span>·</span>');
    };
    ['category', 'chapter_no', 'chapter_title', 'section_no', 'section_title'].forEach((n) => {
      const el = document.querySelector('#adminForm [name="' + n + '"]');
      if (el) el.addEventListener('input', refreshInfo);
      if (el) el.addEventListener('change', refreshInfo);
    });
    this._refreshInfo = refreshInfo;

    /* ---------- 老文章：异步取回标记原文 ---------- */
    const m = location.hash.match(/admin\/edit\/(\d+)/);
    if (m) {
      const initial = box.value;
      API.get('/api/admin/articles/' + m[1]).then((r) => {
        if (r && r.source && box.value === initial) {
          box.value = r.source;
          paint();
          refreshStats();
          refreshInfo();
          snap('打开');   // 原文是异步回来的，快照要等它落地再存一份
          paintHist();
        }
      }).catch(() => {});
    }

    /* ---------- 收尾 ---------- */
    document.getElementById('adminForm') && document.getElementById('adminForm').addEventListener('submit', () => {
      snap('提交前');
      autoSave();
    });
    window.addEventListener('beforeunload', () => { if (saveTimer) autoSave(); });

    paint();
    refreshStats();
    refreshInfo();
    snap('打开');
    paintHist();
    showPanel('preview');
  },

  // 正文框下面的提示：让作者当场看到"会被识别成几段"
  updateParaHint() {
    const el = document.querySelector('textarea[name="content"]');
    const hint = document.getElementById('paraHint');
    if (!el || !hint) return;
    const n = this.countParagraphs(el.value);
    hint.textContent = n === 0
      ? '正文还是空的'
      : '共 ' + n + ' 段（一行就是一段）';
  },

  // 标题像"序章/楔子/引子"的，都按序章对待
  isPrologueTitle(title) {
    return /^\s*(序章|序言|序幕|序曲|楔子|引子|前言)/.test(String(title || ''));
  },

  // 列表与页眉标统一用这个：章号 0（或标题像序章）显示成「序章」
  chapterLabel(no, title) {
    const n = Number(no);
    if (!Number.isFinite(n) || n <= 0) return '序章';
    if (this.isPrologueTitle(title)) return '序章';
    return '第 ' + String(n).padStart(2, '0') + ' 章';
  },

  // 表单里填的章号优先（填 0 就是序章，不能被当成"没填"）；
  // 没填时用导入解析出来的（0 视为"没解析到"），最后兜底第 1 章。
  pickChapterNo(typed, meta) {
    if (Number.isFinite(typed)) return typed;
    const m = Number(meta && meta.chapter_no);
    return (Number.isFinite(m) && m > 0) ? m : 1;
  },

  reduceMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  },

  // 只有"精确指针 + 允许动效"时才启用：触摸设备完全不参与，也不会有额外开销
  /* ---------- 书架页的 3D 氛围：指针视差 + 空气中的尘埃 ----------
     只在书架页生效（找不到招牌就退出），不碰壁纸、不改单列排布。
     系统要求减少动态效果时只加类名、不做视差，尘埃也不生成。
     指针位置写进 --px / --py，由 CSS 去算倾斜 —— 每帧只改两个变量，开销极小。 */
  initShelf3D() {
    const hero = document.querySelector('.menu-hero');
    const wrap = hero && hero.parentElement;
    if (!hero || !wrap) return;
    wrap.classList.add('menu-3d');
    if (this.reduceMotion()) return;
    // 尘埃：十几颗小光点缓慢上浮，跟着指针有视差
    const d = document.createElement('div');
    d.className = 'dust';
    d.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 16; i++) {
      const s = document.createElement('i');
      s.style.left = Math.round(Math.random() * 100) + '%';
      s.style.top = (55 + Math.round(Math.random() * 45)) + '%';
      s.style.animationDuration = (9 + Math.random() * 12).toFixed(1) + 's';
      s.style.animationDelay = (-Math.random() * 14).toFixed(1) + 's';
      s.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 90) + 'px');
      s.style.transform = 'scale(' + (0.6 + Math.random() * 1.1).toFixed(2) + ')';
      d.appendChild(s);
    }
    wrap.insertBefore(d, wrap.firstChild);
    if (!this._shelfMove) {
      this._shelfMove = true;
      window.addEventListener('pointermove', (e) => {
        const W = window.innerWidth || 1, H = window.innerHeight || 1;
        document.documentElement.style.setProperty('--px', ((e.clientX / W) * 2 - 1).toFixed(3));
        document.documentElement.style.setProperty('--py', ((e.clientY / H) * 2 - 1).toFixed(3));
      }, { passive: true });
    }
  },

  /* ---------- 封面那本书：跟着鼠标轻微歪一下 ----------
     只有"精确指针 + 允许动效"才启用，触摸设备完全跳过。
     每帧只写 4 个自定义属性（两个角度、两个光斑坐标），
     实际合成全部交给 CSS 的 transform —— 不碰布局，也不重绘背景。 */
  initCoverTilt() {
    /* 2026-11-22 取消：鼠标移到书上整本书会 3D 歪一下，读起来像"一张卡片"，
       厚度感和光影已经够，这里不再挂任何指针监听（顺带省掉一份 per-move 回调）。 */
  },

  initTilt() {
    let fine = false;
    try { fine = window.matchMedia('(pointer: fine)').matches; } catch (e) {}
    if (!fine || this.reduceMotion()) return;
    const cards = document.querySelectorAll('.menu-card, .article-card, .chapter-card, .section-card');
    if (!cards.length) return;
    const MAX = 7;                       // 最大倾斜角度（度）

    Array.prototype.forEach.call(cards, (el) => {
      let raf = 0;
      el.classList.add('js-tilt');
      el.addEventListener('pointermove', (e) => {
        if (raf) return;                 // rAF 节流，避免每次移动都算布局
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const px = (e.clientX - r.left) / r.width;    // 0..1
          const py = (e.clientY - r.top) / r.height;
          el.style.setProperty('--ry', ((px - 0.5) * MAX * 2).toFixed(2) + 'deg');
          el.style.setProperty('--rx', ((0.5 - py) * MAX * 2).toFixed(2) + 'deg');
          // 高光位置用 px，让它靠 transform 移动（不触发重绘）
          el.style.setProperty('--mx', (px * r.width).toFixed(0) + 'px');
          el.style.setProperty('--my', (py * r.height).toFixed(0) + 'px');
        });
      });
      el.addEventListener('pointerleave', () => {
        ['--rx', '--ry', '--mx', '--my'].forEach((k) => {
          try { el.style.removeProperty(k); } catch (err) {}
        });
      });
    });
  },

  /* ---------- 事件绑定 ---------- */
  afterRender() {
    if (this._adminStale && document.getElementById('adminList')) this.hydrateArticles();
    /* 进了后台就顺手把两个慢接口预热掉：等真的点过去时命中缓存，直接出内容 */
    if (this.state.user && this.state.user.role === 'admin' && /^#\/admin\//.test(location.hash)) {
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
      if (!this._adminPrewarmed) {
        this._adminPrewarmed = true;
        idle(() => {
          if (!this.apiCachedGet('/api/admin/articles')) this.apiFetch('/api/admin/articles').catch(() => {});
          if (!this.apiCachedGet('/api/admin/users')) this.apiFetch('/api/admin/users').catch(() => {});
        });
      }
    }
    if (this._userStale && document.getElementById('userList')) this.hydrateUsers();
    this.bindMusicAdmin();
    this.bindLinkAdmin();
    this.bindCharAdmin();
    this.bindCharDeck();
    this.bindArticlePrefetch();

    /* 从互链跳走再点「回到原文」回来时，还原当时的滚动位置 ——
       否则读者会被弹回文章开头，还得自己往下找刚才读到哪 ✗。
       只在"回来的正是当初那篇文章"时生效一次，不影响正常翻页。 */
    try {
      const rec = JSON.parse(sessionStorage.getItem('daydream-wiki-back') || 'null');
      if (rec && rec.hash && rec.y > 0 && !rec.restored && String(rec.hash) === String(location.hash || '')) {
        rec.restored = true;
        sessionStorage.setItem('daydream-wiki-back', JSON.stringify(rec));
        requestAnimationFrame(() => { window.scrollTo(0, rec.y); });
        try { sessionStorage.removeItem('daydream-wiki-back'); } catch (e2) {}   // 用过就删
      }
    } catch (e) {}
    // 整本书都能点（原来的「翻开这本书」按钮已去掉）。
    // 去掉可见按钮后，键盘和读屏用户会打不开 —— 所以补 role=button + tabindex + 回车/空格
    const book = document.getElementById('bookCover');
    if (book) {
      const stack = document.getElementById('bookStack');
      // 有的环境（老浏览器、简化过的测试 DOM）没有 closest，别让整页崩在绑事件上
      const scene = (typeof book.closest === 'function' && book.closest('.cover-scene')) || null;
      const openBook = () => {
        if (book.classList.contains('turning')) return;        // 连点不要触发两次
        this.chime();                                          // 风铃（点书就在手势里，不会被拦）
        book.classList.add('turning');
        if (stack) stack.classList.add('turning');
        if (scene) scene.classList.add('opening');             // 书口透出的那道光
        this.coverBurst();                                      // 一层暖光 + 纸屑，翻页时扫过整屏
        // 书架从后面浮上来（手机解锁那一下）：加个类跑一次入场动画，跑完就摘掉
        const appEl = document.getElementById('app');
        if (appEl) {
          appEl.classList.add('app-enter');
          setTimeout(() => appEl.classList.remove('app-enter'), 1100);
        }
        /* 等书页翻完再进书架。这个定时器【必须可取消】——
           以前它是不取消的：在封面上点一下书、随即去点「登录」，
           登录页刚要显示就被它强行改成 #/menu 顶掉了，
           未登录用户因此进不去注册/登录页（店长报的那个严重 bug）。 */
        this._coverTimer = setTimeout(() => { this._coverTimer = null; location.hash = '#/menu'; }, 360);
      };
      book.onclick = openBook;
      book.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          openBook();
        }
      };
      this.initCoverTilt();
    }

    // 书架页的「今日一句」：从正文里随机取一句填进去。
    // 取不到就保留上面那句写死的话，页面永远不会空着。
    const quoteEl = document.getElementById('menuQuote');
    if (quoteEl && !quoteEl.dataset.loaded) {
      API.get('/api/quote').then(r => {
        if (!r || !r.text) return;
        quoteEl.dataset.loaded = '1';
        quoteEl.innerHTML = '“' + esc(r.text) + '”' +
          (r.from ? '<span class="quote-author">—— ' + esc(r.from) + '</span>' : '');
      }).catch(() => {});
    }

    document.querySelectorAll('[data-tab]').forEach(t => {
      t.onclick = () => this.switchAuthTab(t.dataset.tab);
    });
    const loginForm = document.getElementById('loginForm');
    if (loginForm) loginForm.onsubmit = (e) => this.handleLogin(e);
    const turnstileBox = document.getElementById('turnstileBox');
    if (turnstileBox) this.ensureTurnstile(turnstileBox);

    /* 后台列表：搜索 / 分类页签 / 章节 / 排序（只重画列表区，保住输入焦点） */
    const adminBar = document.getElementById('adminBar');
    if (adminBar) {
      const search = document.getElementById('adminSearch');
      if (search) {
        let qTimer = 0;
        search.oninput = () => {
          this._adminFilter.q = search.value;
          clearTimeout(qTimer);
          qTimer = setTimeout(() => this.refreshAdminList(), 120);
        };
        search.onkeydown = (e) => {
          if (e.key === 'Escape') { search.value = ''; this._adminFilter.q = ''; this.refreshAdminList(); }
        };
      }
      adminBar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        this._adminFilter.cat = b.dataset.cat;
        if (b.dataset.cat !== 'main') this._adminFilter.ch = 'all';
        this.refreshAdminList();
      });
      adminBar.addEventListener('change', (e) => {
        const t = e.target;
        if (t.id === 'adminSort') { this._adminFilter.sort = t.value; this.refreshAdminList(); }
        else if (t.id === 'adminChFilter') { this._adminFilter.ch = t.value; this.refreshAdminList(); }
      });
    }
    const userBar = document.getElementById('userBar');
    if (userBar) {
      const us = document.getElementById('userSearch');
      if (us) {
        let uTimer = 0;
        us.oninput = () => {
          this._userFilter.q = us.value;
          clearTimeout(uTimer);
          uTimer = setTimeout(() => this.refreshUserList(), 120);
        };
      }
      userBar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-role-tab]');
        if (!b) return;
        this._userFilter.role = b.dataset.roleTab;
        this.refreshUserList();
      });
    }

    // 后台正文编辑器（工具栏 + 实时预览）；不在后台页会自动跳过
    this.initEditor();
    this.initEditorChrome();

    const commentForm = document.querySelector('.comment-form');
    if (commentForm) commentForm.onsubmit = (e) => this.handleComment(e);
    const moreBtn = document.getElementById('loadMoreComments');
    if (moreBtn) moreBtn.onclick = () => this.loadMoreComments(moreBtn);

    const readSetBtn = document.getElementById('openReadSet');
    if (readSetBtn) readSetBtn.onclick = () => this.openReadSet();

    const saveAvatar = document.getElementById('saveAvatar');
    if (saveAvatar) saveAvatar.onclick = () => this.handleSaveAvatar();
    const clearAvatar = document.getElementById('clearAvatar');
    if (clearAvatar) clearAvatar.onclick = () => this.handleClearAvatar();
    /* 从「红链」点「去新建」过来时，地址是 #/admin/new?setting=名字 ——
       把分类切到设定，并把名字填进标题，省得再打一遍。 */
    const af = document.getElementById('adminForm');
    if (af && location.hash.indexOf('setting=') > 0) {
      let name = '';
      try { name = decodeURIComponent(location.hash.split('setting=')[1].split('&')[0]); } catch (e) { name = ''; }
      const catSel = document.getElementById('articleCategory');
      const titleBox = document.querySelector('#adminForm input[name="title"]');
      if (name && catSel && titleBox && !titleBox.value) {
        titleBox.value = name;
        this.syncEditorFields('settings');
      }
    }
    const avatarFile = document.getElementById('avatarFile');
    if (avatarFile) avatarFile.onchange = (e) => this.handleAvatarFile(e);
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.onclick = () => this.handleLogout();

    const adminForm = document.getElementById('adminForm');
    if (adminForm) {
      adminForm.onsubmit = (e) => this.handleAdminForm(e);
      // 文件直接拖到表单上也能导入
      adminForm.ondragover = (e) => { e.preventDefault(); adminForm.classList.add('dragging'); };
      adminForm.ondragleave = () => adminForm.classList.remove('dragging');
      adminForm.ondrop = (e) => {
        e.preventDefault();
        adminForm.classList.remove('dragging');
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) this.handleDocFile(f);
      };
    }
    const docFile = document.getElementById('docFile');
    if (docFile) {
      docFile.onchange = (e) => {
        const f = e.target.files && e.target.files[0];
        e.target.value = '';        // 清掉才能重复选同一个文件
        if (f) this.handleDocFile(f);
      };
    }
    // 分类切换由右栏的分段按钮驱动（见 initEditorChrome 里的 #catSeg）。

    const readingEl = document.querySelector('.reading');
    bindSwipe(readingEl);
    this.updateReadingChrome(readingEl);
    ['openToc', 'openTocEnd'].forEach((tid) => {
      const b = document.getElementById(tid);
      if (b) b.onclick = () => { if (this._readArticle) this.openToc(this._readArticle); };
    });
    // 桌面端键盘翻页（用 onkeydown 赋值，避免每次渲染都往 document 上叠加监听）
    document.onkeydown = readingEl ? (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft' && readingEl.dataset.prev) location.hash = '#/read/' + readingEl.dataset.prev;
      else if (e.key === 'ArrowRight' && readingEl.dataset.next) location.hash = '#/read/' + readingEl.dataset.next;
    } : null;

    // 留言异步加载：文章先出，留言后到，互不阻塞
    const commentList = document.getElementById('commentList');
    if (commentList) this.loadCommentsAsync(commentList.dataset.article, commentList);

    // 卡片跟随鼠标的 3D 倾斜（触摸设备和"减少动态效果"下会自动跳过）
    this.initTilt();
    this.initShelf3D();     // 书架页的 3D 氛围（别的页面会自动跳过）

    // 主页动态壁纸（不是主页会自动跳过）
    this.initWallpaper();
  },

  /* 离开阅读页时把挂在 body 上的阅读态全部清掉。
     典型 bug：沉浸阅读把顶栏/底栏收起来后，用浏览器「后退」回书架，
     body.immersive 还留着 → 书架页也没有导航栏。/toc-open 会让整页不能滚动。 */
  resetReadingChrome() {
    // 单元测试里 document.body 可能不存在（只 stub 了最小 DOM），先挡一下
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    const b = document.body;
    b.classList.remove('immersive');
    b.classList.remove('toc-open');
    this._lastScrollY = 0;
    if (typeof document.getElementById !== 'function') return;
    ['tocDrawer', 'readSet', 'posBack'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    const gauge = document.getElementById('readingGauge');
    if (gauge) gauge.classList.remove('on');
    const bar = document.getElementById('readingProgress');
    if (bar) bar.classList.remove('on');
    const top = document.getElementById('toTop');
    if (top) top.classList.remove('on');
    window.onscroll = null;
  },

  /* ---------- 阅读页的滚动装饰：顶部进度条 + 回到顶部 ---------- */
  readingChrome() {
    if (this._chrome) return this._chrome;
    const bar = document.createElement('div');
    bar.id = 'readingProgress';
    bar.className = 'reading-progress';
    const top = document.createElement('button');
    top.type = 'button';
    top.id = 'toTop';
    top.className = 'to-top';
    top.setAttribute('aria-label', '回到顶部');
    top.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6.5 11.5L12 6l5.5 5.5"/></svg>';
    top.onclick = () => {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    };
    document.body.appendChild(bar);
    document.body.appendChild(top);
    this._chrome = { bar, top };
    return this._chrome;
  },

  updateReadingChrome(readingEl) {
    const chrome = this.readingChrome();
    const reading = readingEl || document.querySelector('.reading');
    if (!reading) {
      chrome.bar.classList.remove('on');
      chrome.top.classList.remove('on');
      const g = document.getElementById('readingGauge');
      if (g) g.classList.remove('on');
      window.onscroll = null;
      return;
    }
    chrome.bar.classList.add('on');

    // 右下角的进度浮标：只显示百分比
    let gauge = document.getElementById('readingGauge');
    if (!gauge) {
      gauge = document.createElement('div');
      gauge.id = 'readingGauge';
      gauge.className = 'reading-gauge';
      gauge.innerHTML = '<b>0%</b>';
      document.body.appendChild(gauge);
    }
    // 「回顶」和进度浮标装进同一个右下角竖列：沉浸态只移动这个容器，
    // 保证两者永远同一竖线、只有纵向位移。
    let stack = document.getElementById('rvFloat');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'rvFloat';
      stack.className = 'rv-float';
      document.body.appendChild(stack);
    }
    if (chrome.top.parentNode !== stack) stack.appendChild(chrome.top);
    if (gauge.parentNode !== stack) stack.appendChild(gauge);

    const gaugeNum = gauge.querySelector('b');
    const totalChars = Number(reading.dataset.chars || 0);
    const articleId = Number(reading.dataset.id || 0);
    let hideTimer = null;
    let lastSave = 0;

    // 用 onscroll 赋值而不是 addEventListener，避免每次渲染都叠加监听
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const y = window.scrollY || 0;
      // 位置记忆用「整页」的比例（留言也在一页里，恢复时才落得准）
      const pDoc = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      // 进度百分比用「本章」的比例：滚到「本节完 / 下一篇」那块露出来就算 100%，
      // 不再等把下面的留言也翻完。
      const endEl = reading.querySelector('.reading-end');
      let p = pDoc;
      if (endEl) {
        const endAbs = endEl.getBoundingClientRect().top + y;
        const denom = endAbs + 48 - window.innerHeight;
        p = denom > 60 ? Math.min(1, Math.max(0, y / denom)) : 1;
      }
      chrome.bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      chrome.top.classList.toggle('on', y > 560);

      const pct = Math.round(p * 100);
      gaugeNum.textContent = pct + '%';
      gauge.classList.add('on');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => gauge.classList.remove('on'), 2200);

      // 沉浸阅读：往下读时收起顶栏与底部导航，往上滑或回到顶部就恢复
      const last = this._lastScrollY || 0;
      const down = y > last + 4;
      const up = y < last - 4;
      this._lastScrollY = y;
      if (!document.body.classList.contains('toc-open')) {
        if (y < 120 || up) document.body.classList.remove('immersive');
        else if (down && y > 220) document.body.classList.add('immersive');
      }

      // 位置记忆：离开再回来能落回原处（每篇单独存，最多留 200 篇）
      const now = Date.now();
      if (articleId && pDoc > 0.02 && now - lastSave > 400) {
        lastSave = now;
        try {
          const all = JSON.parse(localStorage.getItem('daydream-pos') || '{}');
          all[articleId] = { p: Number(pDoc.toFixed(4)), ts: now };
          const keys = Object.keys(all);
          if (keys.length > 200) {
            keys.sort((a, b) => all[a].ts - all[b].ts).slice(0, keys.length - 200).forEach(k => delete all[k]);
          }
          localStorage.setItem('daydream-pos', JSON.stringify(all));
        } catch (e) {}
      }
    };
    window.onscroll = onScroll;
    onScroll();

    // 落回上次的位置（只在同一篇、且位置不在开头时）
    if (!this._posRestored || this._posRestored !== articleId) {
      this._posRestored = articleId;
      let saved = null;
      try { saved = (JSON.parse(localStorage.getItem('daydream-pos') || '{}'))[articleId]; } catch (e) {}
      if (saved && saved.p > 0.06 && saved.p < 0.985) {
        requestAnimationFrame(() => {
          const max = document.documentElement.scrollHeight - window.innerHeight;
          window.scrollTo(0, Math.round(max * saved.p));
          onScroll();
          let hint = document.getElementById('posBack');
          if (!hint) {
            hint = document.createElement('div');
            hint.id = 'posBack';
            hint.className = 'pos-back';
            hint.innerHTML = '<span>已回到上次读到的地方</span><button type="button">回到开头</button>';
            document.body.appendChild(hint);
          }
          hint.querySelector('button').onclick = () => {
            try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
            hint.classList.remove('on');
          };
          hint.classList.add('on');
          setTimeout(() => hint.classList.remove('on'), 6000);
        });
      }
    }
  },

  /* ---------- 人机验证（仅在配置了 TURNSTILE_SITE_KEY 时启用） ---------- */
  ensureTurnstile(el) {
    const sitekey = el.dataset.sitekey;
    if (!sitekey) return;
    const render = () => {
      try { window.turnstile.render(el, { sitekey }); } catch (e) {}
    };
    if (window.turnstile) { render(); return; }
    if (!document.getElementById('cfTurnstileScript')) {
      const s = document.createElement('script');
      s.id = 'cfTurnstileScript';
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.defer = true;
      s.onload = render;
      document.head.appendChild(s);
    } else {
      let tries = 0;
      const timer = setInterval(() => {
        if (window.turnstile) { clearInterval(timer); render(); }
        else if (++tries > 50) clearInterval(timer);
      }, 200);
    }
  },
  turnstileToken() {
    const input = document.querySelector('[name="cf-turnstile-response"]');
    return input ? input.value : '';
  },
  turnstileReset() {
    try { if (window.turnstile) window.turnstile.reset(); } catch (e) {}
  },

  switchAuthTab(tab) {
    this.authMode = tab;
    document.querySelectorAll('[data-tab]').forEach(t =>
      t.classList.toggle('active', t.dataset.tab === tab));
    const form = document.getElementById('loginForm');
    form.classList.toggle('register-mode', tab === 'register');
    form.querySelector('button[type=submit]').textContent =
      tab === 'register' ? '创建账号，进入咖啡馆' : '进入咖啡馆';
    document.getElementById('loginError').textContent = '';
  },

  /* ---------- 按钮「在忙」 ----------
     点了之后要立刻有反应：禁用 + 转圈 + 换文案，
     结束（成功或失败）再恢复，避免「以为没点上」而连点刷屏。 */
  busyOn(btn, label) {
    if (!btn || btn.dataset.busy === '1') return null;
    const html = btn.innerHTML;
    const text = (btn.textContent || '').trim();
    btn.dataset.busy = '1';
    btn.classList.add('is-busy');
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = '<i class="btn-spin" aria-hidden="true"></i>' + esc(label || text);
    return () => {
      if (btn.dataset.busy !== '1') return;
      delete btn.dataset.busy;
      btn.classList.remove('is-busy');
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      btn.innerHTML = html;
    };
  },

  async handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    if (form.dataset.sending === '1') return;
    form.dataset.sending = '1';
    const done = this.busyOn(form.querySelector('button[type="submit"]'),
      this.authMode === 'register' ? '创建中…' : '登录中…');
    const username = form.username.value.trim();
    const password = form.password.value;
    const errEl = document.getElementById('loginError');
    try {
      const payload = { username, password };
      const token = this.turnstileToken();
      if (token) payload.turnstile_token = token;
      if (this.authMode === 'register') {
        if (password !== form.confirmPassword.value) throw new Error('两次输入的密码不一致');
        if (password.length < 8) throw new Error('密码至少8位');
        await API.post('/api/register', payload);
        toast('账号已创建，欢迎来到白日梦咖啡馆');
      } else {
        await API.post('/api/login', payload);
        toast('欢迎回来，' + username);
      }
      // 获取登录用户信息（带自动重试，避免偶发的响应异常导致登录失败）
      let me = null;
      for (let i = 0; i < 3; i++) {
        try {
          me = await API.get('/api/me');
          if (me && me.user) break;
        } catch (err) { /* 重试 */ }
        await new Promise(r => setTimeout(r, 600));
      }
      if (!me || !me.user) throw new Error('登录状态异常，请再试一次');
      this.state.user = me.user;
      // 如果是从别处被"请先登录"赶过来的（比如双人对局的邀请链接），登完回原页面
      let next = null;
      try { next = sessionStorage.getItem('web-next'); } catch (e) { /* 隐私模式 */ }
      if (next) {
        try { sessionStorage.removeItem('web-next'); } catch (e) {}
        location.href = next;
        return;
      }
      location.hash = '#/menu';
    } catch (err) {
      errEl.textContent = err.message;
      this.turnstileReset();
    } finally {
      if (done) done();
      delete form.dataset.sending;
    }
  },

  async handleComment(e) {
    e.preventDefault();
    const form = e.target;
    if (form.dataset.sending === '1') return;
    const content = form.content.value.trim();
    if (!content) { toast('写点什么再发吧', 'err'); return; }
    const btn = form.querySelector('button[type="submit"]');
    form.dataset.sending = '1';
    const done = this.busyOn(btn, '发布中…');
    if (btn) btn.dataset.wasText = '发布留言';
    try {
      await API.post('/api/article/' + form.dataset.article + '/comments', { content });
      toast('留言已发布');
      // 只改缓存里的计数，不整份重取目录
      this.bumpCommentCount(Number(form.dataset.article), 1);
      this.route();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      if (done) done();
      delete form.dataset.sending;
    }
  },

  /* ---------- 编辑器插图：选本地文件 → 压缩 → 上传 → 插入 markdown ---------- */
  pickArticleImage(box, done) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    const clean = () => { try { input.remove(); } catch (e) {} };
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      clean();
      if (file) this.uploadArticleImage(file, box, done);
    });
    input.addEventListener('cancel', clean);
    input.click();
  },

  async uploadArticleImage(file, box, done) {
    if (file.size > 40 * 1024 * 1024) {
      toast('图片太大了（超过 40MB），换一张吧', 'err');
      return;
    }
    toast('正在压缩图片…');
    let shot;
    try {
      shot = await shrinkPhoto(file, 1400, 0.86);
    } catch (err) {
      const detail = (err && (err.detail || err.message)) || '未知';
      console.warn('[插图] 压缩失败：' + detail + ' · ' + (file.size / 1024 / 1024).toFixed(1) + 'MB');
      toast('图片处理失败（' + detail + '）', 'err');
      return;
    }
    const kb = Math.round(shot.dataUrl.length * 0.75 / 1024);
    if (kb > 620) {
      // 再压一档：长边 1000、质量 0.78，仍然超就放弃，别让接口 413
      try { shot = await shrinkPhoto(file, 1000, 0.78); } catch (e) { /* 用上一步的结果 */ }
    }
    toast('正在上传（约 ' + kb + 'KB）…');
    try {
      const r = await API.post('/api/media', {
        type: shot.type,
        data: shot.dataUrl.replace(/^data:[^,]*,/, ''),
        width: shot.width,
        height: shot.height,
        name: file.name || '',
      });
      if (!r || !r.url) throw new Error('服务器没有返回图片地址');
      toast('图片已插入 · ' + shot.width + '×' + shot.height + ' · ' + Math.round((r.bytes || 0) / 1024) + 'KB');
      if (done) done(r.url);
    } catch (err) {
      toast('上传失败：' + ((err && err.message) || '未知') + '（可以先截图再试，或临时用图片链接）', 'err');
    }
  },

  async handleAvatarFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    // 上限只是防呆：反正后面会压缩成 128px，十几 MB 的手机照片完全能处理。
    // 原来卡在 8MB，而现在的手机随手一拍就超 —— 这是手机上「一直失败」的原因之一。
    if (file.size > 40 * 1024 * 1024) { toast('图片太大了（超过 40MB），换一张吧', 'err'); return; }
    try {
      // 压缩后再上传：2MB 的原图 → 约 10KB 的 128×128 webp
      this.pendingAvatar = await shrinkImage(file, 128);
      const box = document.getElementById('avatarPreview');
      if (box) box.innerHTML = `<img class="avatar size-56" src="${esc(this.pendingAvatar)}" alt="">`;
      toast('图片已压缩，点击“保存头像”生效');
    } catch (err) {
      /* 诊断优先：把「哪一步失败、什么原因」直接显示出来。
         手机上不同机型/浏览器卡住的地方不一样，看提示才能对症。
         同时给一条一定走得通的后备：先用截图，或直接用图片链接。 */
      const detail = (err && (err.detail || err.message)) || '未知';
      const mb = (file.size / 1024 / 1024).toFixed(1);
      console.warn('[头像] 压缩失败：' + detail + ' · ' + mb + 'MB · ' + (file.type || '未知类型'));
      toast('图片处理失败（' + detail + '）· ' + mb + 'MB。可以先截图再上传，或直接用图片链接', 'err');
    }
  },

  async handleSaveAvatar() {
    let avatar = (document.getElementById('avatarUrl').value || '').trim();
    if (this.pendingAvatar) avatar = this.pendingAvatar;
    const done = this.busyOn(document.getElementById('saveAvatar'), '保存中…');
    try {
      const { user } = await API.put('/api/me/avatar', { avatar });
      this.state.user = user;
      this.pendingAvatar = null;
      toast('头像已更新');
      this.route();
    } catch (err) { toast(err.message, 'err'); }
    finally { if (done) done(); }
  },

  async handleClearAvatar() {
    try {
      const { user } = await API.put('/api/me/avatar', { avatar: '' });
      this.state.user = user;
      this.pendingAvatar = null;
      toast('已恢复默认头像');
      this.route();
    } catch (err) { toast(err.message, 'err'); }
  },

  async handleLogout() {
    await API.post('/api/logout');
    this.state.user = null;
    this.state.menu = null;
    toast('已退出，期待下次见面');
    location.hash = '#/';
  },

  /* ---------- 后台：从 Word / 文本文件导入 ---------- */
  async handleDocFile(file) {
    const stateEl = document.getElementById('docState');
    const say = (t) => { if (stateEl) stateEl.textContent = t; };
    if (!file) return;
    const D = window.DocxImport;
    if (!D) { say('解析脚本没加载成功，刷新页面再试'); return; }
    this.docImport = null;
    say('正在解析 ' + file.name + ' …');
    try {
      const r = await D.parseFile(file);
      this.docImport = r;
      this.applyDocToForm(r);
      this.renderDocSummary();
      say(file.name + ' 解析完成');
      toast('已识别 ' + r.chars.toLocaleString('zh-CN') + ' 字，确认后点发布');
    } catch (err) {
      say(err.message || '解析失败');
      toast(err.message || '解析失败', 'err');
    }
  },

  // 填进表单：结构字段只填空着的，正文总是覆盖
  applyDocToForm(r) {
    const form = document.getElementById('adminForm');
    if (!form || !r) return;
    const m = r.meta || {};
    if (form.category.value === 'main') {
      if (!form.chapter_no.value) {
        // 标题是序章/楔子/引子的，章号自动填 0；否则用文件名里解析到的章号
        if (this.isPrologueTitle(m.chapter_title)) this.setChapterNo(form.chapter_no, 0, true);
        else if (m.chapter_no) this.setChapterNo(form.chapter_no, m.chapter_no, true);
      }
      if (m.chapter_title && !form.chapter_title.value) form.chapter_title.value = m.chapter_title;
      if (m.section_no && !form.section_no.value) form.section_no.value = m.section_no;
      if (m.section_title && !form.section_title.value) form.section_title.value = m.section_title;
    } else if (m.title && !form.title.value) {
      form.title.value = m.title;
    }
    form.content.value = r.plain;
  },

  // 导入摘要：显示识别结果，并给出「按节拆分」选项
  renderDocSummary() {
    const box = document.getElementById('docSummary');
    if (!box) return;
    const D = window.DocxImport;
    const r = this.docImport;
    if (!D || !r) { box.hidden = true; box.innerHTML = ''; return; }
    const form = document.getElementById('adminForm');
    const isMain = !!(form && form.category.value === 'main');
    const groups = isMain ? D.splitSections(r.blocks) : [];
    const canSplit = groups.length > 1;
    box.hidden = false;
    box.innerHTML = `
      <div class="doc-summary-line">已识别 <b>${r.chars.toLocaleString('zh-CN')}</b> 字 · ${r.blocks.length} 段${r.headings ? ' · ' + r.headings + ' 个标题' : ''}</div>
      ${canSplit ? `<label class="switch-row"><input type="checkbox" id="docSplit" ${r.hasSectionMarkers ? 'checked' : ''}> 按「第 N 节」拆成 ${groups.length} 篇分别发布</label>` : ''}
      <div class="doc-summary-hint">${canSplit ? '勾选拆分时，下面正文输入框的内容会被忽略，每篇的正文直接从文件里取。' : '正文已经填到下面的输入框，可以再改，确认后点发布。'}</div>`;
  },

  // 这一章里目前最大的节号，用来给没写节号的篇目续号
  nextSectionNo(chapterNo, menu) {
    let max = 0;
    if (menu && menu.main) {
      const ch = menu.main.find(c => String(c.chapter_no) === String(chapterNo));
      if (ch) (ch.sections || []).forEach(s => { if (Number(s.section_no) > max) max = Number(s.section_no); });
    }
    return max + 1;
  },

  // 按标题拆成多篇，依次发布
  async publishSplit(form, groups, meta) {
    if (!confirm('将按标题拆成 ' + groups.length + ' 篇文章依次发布，确定吗？')) return;
    const cn = this.pickChapterNo(parseInt(form.chapter_no.value, 10), meta);
    const ct = String(form.chapter_title.value || '').trim() || meta.chapter_title || (cn === 0 ? '序章' : ('第' + cn + '章'));
    const menu = await this.ensureMenu(true).catch(() => null);
    let next = this.nextSectionNo(cn, menu);
    let done = 0;
    const failed = [];
    for (const g of groups) {
      const no = g.no || next++;
      const title = g.title || ('第' + no + '节');
      try {
        await API.post('/api/admin/articles', {
          category: 'main', chapter_no: cn, chapter_title: ct,
          section_no: no, section_title: title, content: g.text,
        });
        done++;
      } catch (err) {
        failed.push(title + '（' + err.message + '）');
      }
    }
    this.state.menu = null;
    this.docImport = null;
    if (failed.length) toast('发布完成：成功 ' + done + ' 篇，失败 ' + failed.length + ' 篇', 'err');
    else toast('已发布 ' + done + ' 篇文章');
    location.hash = '#/admin/articles';
  },

  async handleAdminForm(e) {
    e.preventDefault();
    const form = e.target;
    if (form.dataset.sending === '1') return;
    const id = form.dataset.id || null;
    const category = form.category.value;
    if (category === 'main' && (!form.chapter_no.value || !form.section_no.value)) {
      toast('先选好章、填上节号，再发布');
      if (!form.chapter_no.value) form.chapter_no.focus();
      else form.section_no.focus();
      return;
    }
    // 从文件导入、并且勾了「按节拆分」→ 走批量发布
    const splitBox = document.getElementById('docSplit');
    if (!id && category === 'main' && splitBox && splitBox.checked && this.docImport) {
      const groups = window.DocxImport.splitSections(this.docImport.blocks);
      if (groups.length > 1) return this.publishSplit(form, groups, this.docImport.meta || {});
    }
    const payload = { category, content: form.content.value.trim(), raw_html: false,
      summary: form.summary ? form.summary.value.trim() : '' };
    // 富文本模式：把标记原文交给后端，由后端统一渲染成正文（前端那份只用来做预览）
      // RAW 模式已移除：永远作为标记原文提交（原来读 rawHtml，删掉那一行后会抛 ReferenceError）
      payload.source = form.content.value;
      if (form.tags) payload.tags = form.tags.value.trim();
      // 个人章：归属角色（角色卡 slug）也写进 tags —— 后端只有这一个可自由存标记的列
      if (category === 'personal' && form.charKey) payload.tags = form.charKey.value.trim();
      // 设定的「类型」写进 chapter_title —— 复用现成字段，后端无需改动
      if (category === 'settings' && form.setting_type) payload.chapter_title = form.setting_type.value;
      // 设定的公开性：0 公开 / 1 锁定（锁定后别人读不到正文 ✓）
      if (category === 'settings' && form.locked) payload.locked = Number(form.locked.value) ? 1 : 0;
    if (category === 'main') {
      payload.chapter_no = parseInt(form.chapter_no.value, 10);
      payload.chapter_title = form.chapter_title.value.trim();
      payload.section_no = parseInt(form.section_no.value, 10);
      payload.section_title = form.section_title.value.trim();
    } else {
      payload.title = form.title.value.trim();
    }
    form.dataset.sending = '1';
    const done = this.busyOn(form.querySelector('button[type="submit"]'),
      id ? '保存中…' : '发布中…');
    try {
      if (id) { await API.put('/api/admin/articles/' + id, payload); toast('文章已更新'); }
      else { await API.post('/api/admin/articles', payload); toast('文章已发布'); }
      this.state.menu = null;   // 目录变了，重新拉一次
      this.apiForget('/api/admin/articles');   // 列表缓存也作废，回到文章管理才是新数据
      if (id) this.clearArticleCache(id);   // 正文缓存也要作废，否则读者会看到旧文字
      location.hash = '#/admin/articles';
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      if (done) done();
      delete form.dataset.sending;
    }
  },
};

/* 全局委托：管理后台的编辑 / 删除 / 角色按钮 */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id;
  if (action === 'edit-article') { location.hash = '#/admin/edit/' + id; return; }
  if (action === 'delete-article') {
    if (confirm('确定删除这篇文章吗？')) {
      const done = App.busyOn(el, '删除中…');
      try {
        await API.del('/api/admin/articles/' + id);
        App.state.menu = null;
        App.apiForget('/api/admin/articles');
        App.clearArticleCache(id);
        toast('已删除');
        location.hash = '#/admin/articles';
      } catch (err) {
        toast(err.message, 'err');
      } finally {
        if (done) done();
      }
    }
    return;
  }
  if (action === 'copy-article') {
    const url = location.origin + '/#/read/' + id;
    try { await navigator.clipboard.writeText(url); toast('链接已复制'); }
    catch (err) { window.prompt('复制这个链接：', url); }
    return;
  }
  if (action === 'clear-admin-filter') {
    App._adminFilter = { q: '', cat: 'all', ch: 'all', sort: 'order' };
    const box = document.getElementById('adminSearch');
    if (box) box.value = '';
    App.refreshAdminList();
    return;
  }
  if (action === 'set-role') {
    const role = el.dataset.role;
    if (confirm('确定将该用户角色设为「' + (role === 'admin' ? '管理员' : '普通用户') + '」吗？')) {
      try {
        await API.put('/api/admin/users/' + id, { role: el.dataset.role });
        App.apiForget('/api/admin/users');
        toast('已更新');
        location.hash = '#/admin/users';
      } catch (err) { toast(err.message, 'err'); }
    }
    return;
  }
  if (action === 'delete-user') {
    if (confirm('确定删除该用户吗？其留言将保留并标记为“已注销”。')) {
      try {
        await API.del('/api/admin/users/' + id);
        App.apiForget('/api/admin/users');
        toast('已删除');
        location.hash = '#/admin/users';
      } catch (err) { toast(err.message, 'err'); }
    }
    return;
  }
});

document.addEventListener('DOMContentLoaded', () => App.init());



