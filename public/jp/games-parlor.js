/* ============================================================================
   白日梦咖啡馆 · 午后游艺角 (games-parlor.js)
   三款游戏全部「新网页进出」：
   - 游艺角主页 (#/games)：展示幻梦牌段位前六榜 + 记忆翻牌/猜数字前三榜
   - 幻梦牌 (/games/quality/)：同标签平滑进入，牌桌左上角返回直接回到 #/games
   - 记忆翻牌 (#/games/memory)：站内原生 4×4 3D 翻牌，支持游客试玩 & 登录上榜
   - 猜数字   (#/games/number)：站内原生三连猜数，可视化收窄区间仪 & 登录上榜
   ============================================================================ */
(function () {
  'use strict';

  /* 答案与牌面私有存放，避免提前出现在未翻开的 DOM 里 */
  const SECRET = { mem: [], num: [] };

  const MEM_FACES = [
    { icon: '☕', label: '手冲' },
    { icon: '🥐', label: '可颂' },
    { icon: '🐈', label: '馆猫' },
    { icon: '🌙', label: '弦月' },
    { icon: '☂', label: '晴伞' },
    { icon: '🎐', label: '风铃' },
    { icon: '📖', label: '文库' },
    { icon: '🐋', label: '鲸座' },
  ];

  const MEDALS = ['👑', '②', '③', '④', '⑤', '⑥'];
  const LOCAL_BEST_KEY = 'daydream-jp-game-best-v1';

  function readLocalBest(game) {
    try {
      const all = JSON.parse(localStorage.getItem(LOCAL_BEST_KEY) || '{}');
      return Number(all[game]) || 0;
    } catch (e) { return 0; }
  }

  function writeLocalBest(game, score) {
    try {
      const all = JSON.parse(localStorage.getItem(LOCAL_BEST_KEY) || '{}');
      if (score > (Number(all[game]) || 0)) {
        all[game] = score;
        localStorage.setItem(LOCAL_BEST_KEY, JSON.stringify(all));
        return true;
      }
    } catch (e) {}
    return false;
  }

  function mmss(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  const BOARD_TTL = 60000;
  const boardCache = new Map();

  function getCachedBoard(key) {
    const hit = boardCache.get(key);
    if (!hit) return null;
    return { data: hit.data, fresh: (Date.now() - hit.at) < BOARD_TTL };
  }

  function setCachedBoard(key, data) {
    boardCache.set(key, { data: Array.isArray(data) ? data : [], at: Date.now() });
  }

  function invalidateBoard(key) {
    boardCache.delete(key);
  }

  async function apiReq(method, url, body, timeoutMs) {
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (body !== undefined) {
      opts.headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const ms = timeoutMs || (method === 'GET' ? 6000 : 12000);
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    if (ctrl) opts.signal = ctrl.signal;
    try {
      const res = await fetch(url, opts);
      let data = null;
      try { data = await res.json(); } catch (e) {}
      if (!res.ok) {
        const err = new Error((data && data.error) || ('请求失败 (' + res.status + ')'));
        err.status = res.status;
        throw err;
      }
      return data;
    } catch (e) {
      if (e && e.name === 'AbortError') {
        const err = new Error('网络较慢，请求已超时');
        err.status = 408;
        throw err;
      }
      throw e;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function fetchTops(game, force) {
    const key = 'scores:' + game;
    const cached = getCachedBoard(key);
    if (!force && cached && cached.fresh) return cached.data;
    try {
      const r = await apiReq('GET', '/api/games/scores?game=' + encodeURIComponent(game), undefined, 6000);
      const list = (r && Array.isArray(r.tops)) ? r.tops : [];
      setCachedBoard(key, list);
      return list;
    } catch (e) {
      return cached ? cached.data : [];
    }
  }

  async function fetchRankTops(force) {
    const key = 'rank:tops';
    const cached = getCachedBoard(key);
    if (!force && cached && cached.fresh) return cached.data;
    try {
      const r = await apiReq('GET', '/api/games/rank/tops', undefined, 6000);
      const list = (r && Array.isArray(r.tops)) ? r.tops : [];
      setCachedBoard(key, list);
      return list;
    } catch (e) {
      return cached ? cached.data : [];
    }
  }

  async function requestGameToken(game, holder) {
    try {
      const r = await apiReq('POST', '/api/games/start', { game }, 8000);
      const tk = (r && r.token) || null;
      if (tk && holder) holder.token = tk;
      return tk;
    } catch (e) { return null; }
  }

  function isAdmin(ctx) {
    return !!(ctx.state && ctx.state.user && ctx.state.user.role === 'admin');
  }

  function currentDisplayName(ctx) {
    const u = ctx.state && ctx.state.user;
    if (!u) return '';
    return (u.display_name && String(u.display_name).trim()) || u.username || '';
  }

  function miniBoardHtml(tops, esc, loading) {
    if (loading) {
      return '<div class="gp-mini-empty">榜单同步中…</div>';
    }
    if (!tops || !tops.length) {
      return '<div class="gp-mini-empty">虚位以待 · 快来留名</div>';
    }
    return '<ol class="gp-mini-board">' + tops.slice(0, 3).map((x, i) => `
      <li>
        <span>${MEDALS[i] || (i + 1)}</span>
        <span class="gp-mb-name">${esc(x.username || '旅人')}</span>
        <span class="gp-mb-score">${Number(x.score) || 0}</span>
      </li>
    `).join('') + '</ol>';
  }

  function tierBoardInnerHtml(tops, esc, loading) {
    if (loading) {
      return '<div class="gp-mini-empty">段位风云榜同步中…</div>';
    }
    if (!tops || !tops.length) {
      return '<div class="gp-mini-empty">段位风云榜虚位以待 · 打一局经典段位即可留名</div>';
    }
    return `
      <div class="gp-mini-rank-title">
        <span>段位风云榜 · TOP ${Math.min(6, tops.length)}</span>
        <span>七段位冲榜制</span>
      </div>
      <ol class="gp-tier-grid">
        ${tops.slice(0, 6).map((x, i) => `
          <li>
            <span class="gp-medal">${MEDALS[i] || (i + 1)}</span>
            <span class="gp-who">${esc(x.username || '无名')}</span>
            ${x.tier ? `<span class="gp-tier-badge">${esc(x.tier)}</span>` : ''}
            <span class="gp-pts">${Number(x.rating) || 0}</span>
          </li>
        `).join('')}
      </ol>
    `;
  }

  function tierBoardHtml(tops, esc, loading) {
    return `<div class="dc-rank-tray" id="dcRankTray" hidden>${tierBoardInnerHtml(tops, esc, loading)}</div>`;
  }

  function rankListHtml(tops, game, ctx) {
    const esc = ctx.esc;
    if (!tops || !tops.length) {
      return '<li class="gp-rank-empty">还没有人上榜，第一名正在等你。</li>';
    }
    const admin = isAdmin(ctx);
    const meName = currentDisplayName(ctx);
    return tops.slice(0, 5).map((x, i) => {
      const nm = x.username || '旅人';
      const mine = meName && nm === meName;
      return `
        <li class="${mine ? 'is-me' : ''}">
          <span class="gp-rk-no">${MEDALS[i] || (i + 1)}</span>
          <span class="gp-rk-name">${esc(nm)}</span>
          <span class="gp-rk-score">${Number(x.score) || 0}</span>
          ${admin ? `<button type="button" class="gp-rk-del" data-del-game="${esc(game)}" data-del-name="${esc(nm)}" title="删除此条成绩">✕</button>` : ''}
        </li>
      `;
    }).join('');
  }

  function bindRankAdmin(listEl, clearBtn, game, ctx, onRefresh) {
    if (listEl) {
      listEl.addEventListener('click', async e => {
        const btn = e.target.closest('.gp-rk-del');
        if (!btn) return;
        const name = btn.getAttribute('data-del-name') || '';
        if (!name || !window.confirm(`确定删掉「${name}」在榜单中的成绩吗？`)) return;
        try {
          const r = await apiReq('DELETE', '/api/admin/games/scores?game=' + encodeURIComponent(game) + '&name=' + encodeURIComponent(name));
          ctx.toast(r && r.removed ? `已删除 ${r.removed} 条成绩` : '未找到该成绩');
          invalidateBoard('scores:' + game);
          const next = await fetchTops(game, true);
          onRefresh(next);
        } catch (err) {
          ctx.toast('删除失败：' + (err.message || '稍后再试'));
        }
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', async () => {
        const label = game === 'number' ? '猜数字' : '记忆翻牌';
        if (!window.confirm(`确定清空「${label}」排行榜吗？此操作不可撤销。`)) return;
        try {
          const r = await apiReq('DELETE', '/api/admin/games/scores?game=' + encodeURIComponent(game));
          ctx.toast(r && r.removed ? `已清空 ${r.removed} 条成绩` : '榜单本来就是空的');
          setCachedBoard('scores:' + game, []);
          onRefresh([]);
        } catch (err) {
          ctx.toast('清榜失败：' + (err.message || '稍后再试'));
        }
      });
    }
  }

  /* ==========================================================================
     1. 游艺角主页 (#/games) — 0ms 秒开框架 + 后台异步水合榜单
     ========================================================================== */
  function renderHub(ctx) {
    const esc = ctx.esc;
    const rankHit = getCachedBoard('rank:tops');
    const memHit = getCachedBoard('scores:memory');
    const numHit = getCachedBoard('scores:number');
    const rankTops = rankHit ? rankHit.data : [];
    const memTops = memHit ? memHit.data : [];
    const numTops = numHit ? numHit.data : [];

    const isPrev = (location.pathname || '').indexOf('/.preview/') >= 0;
    const qualityBase = isPrev ? '/.preview/quality-redesign/' : '/games/quality/';

    const html = `
      <div class="jp-page">
        <div class="jp-crumb"><a href="#/menu">主页</a> / 咖啡馆游艺角</div>
        <div class="jp-section-head">
          <div class="jsh-left">
            <span class="jsh-jp">CAFE PARLOR · 午后游艺角</span>
            <h1>咖啡馆游艺角</h1>
            <p>读累了来打一局主推原创卡牌「幻梦牌」，或在站内随手玩两把午后轻游戏吧</p>
          </div>
        </div>

        <div class="games-layout">
          <!-- 主推游戏：幻梦牌 · 方案 B「三联塔罗牌门 · 沉浸展柜」 -->
          <section class="dc-showcase stagger" style="--i:0" aria-label="幻梦牌入口展柜">
            <header class="dc-head">
              <div class="dc-brand">
                <span class="dc-diamond" aria-hidden="true">✦</span>
                <h2><a href="${qualityBase}">幻梦牌</a></h2>
                <span class="dc-divider" aria-hidden="true"></span>
                <span class="dc-en">DREAM CARD</span>
              </div>
              <button type="button" class="dc-rank-btn" id="dcRankToggle" aria-expanded="false" aria-controls="dcRankTray">
                <span class="dcr-ico" aria-hidden="true">👑</span>
                <span>段位榜</span>
                <span class="dcr-count" id="dcRankCount"${rankTops.length ? '' : ' hidden'}>${rankTops.length ? ('TOP ' + Math.min(6, rankTops.length)) : ''}</span>
                <span class="dcr-caret" aria-hidden="true">▾</span>
              </button>
            </header>

            ${tierBoardHtml(rankTops, esc, !rankHit)}

            <div class="dc-tarot-trio" id="dcTarotTrio">
              <!-- I · 经典段位 -->
              <a class="dc-door is-classic" href="${qualityBase}" aria-label="进入幻梦牌 · 经典段位">
                <span class="dc-door-bg" aria-hidden="true"></span>
                <span class="dc-door-foil" aria-hidden="true"></span>
                <div class="dc-door-frame">
                  <div class="dc-door-top">
                    <span class="dc-roman">I</span>
                    <span class="dc-mode-en">CLASSIC</span>
                  </div>
                  <div class="dc-emblem" aria-hidden="true">
                    <svg viewBox="0 0 120 120" fill="none">
                      <circle cx="60" cy="60" r="44" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2.5 4" opacity="0.48"/>
                      <circle cx="60" cy="60" r="34" stroke="currentColor" stroke-width="1" opacity="0.32"/>
                      <rect x="36" y="34" width="32" height="46" rx="4.5" transform="rotate(-13 52 57)" stroke="currentColor" stroke-width="1.45" fill="rgba(232,202,138,0.08)"/>
                      <rect x="52" y="38" width="32" height="46" rx="4.5" transform="rotate(11 68 61)" stroke="currentColor" stroke-width="1.5" fill="rgba(116,180,216,0.14)"/>
                      <path d="M68 50l2.8 6.2 6.4 2.4-6.4 2.4-2.8 6.2-2.8-6.2-6.4-2.4 6.4-2.4z" fill="currentColor" opacity="0.92"/>
                      <path d="M60 15l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="currentColor" opacity="0.72"/>
                    </svg>
                  </div>
                  <div class="dc-door-foot">
                    <span class="dc-door-name">经典段位</span>
                    <span class="dc-door-sub" aria-hidden="true"><i>→</i></span>
                  </div>
                </div>
              </a>

              <!-- II · 星愿茶话厅 -->
              <a class="dc-door is-tea" href="${qualityBase}?mode=tea" aria-label="进入幻梦牌 · 星愿茶话厅">
                <span class="dc-door-bg" aria-hidden="true"></span>
                <span class="dc-door-foil" aria-hidden="true"></span>
                <div class="dc-door-frame">
                  <div class="dc-door-top">
                    <span class="dc-roman">II</span>
                    <span class="dc-mode-en">SALON</span>
                  </div>
                  <div class="dc-emblem" aria-hidden="true">
                    <svg viewBox="0 0 120 120" fill="none">
                      <circle cx="60" cy="60" r="44" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2.5 4" opacity="0.45"/>
                      <path d="M47 44c0-5 4-6 4-11M59 42c0-5 4-6 4-11M71 45c0-4 3-5 3-9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.78"/>
                      <path d="M35 53h44v10a22 22 0 0 1-22 22h0a22 22 0 0 1-22-22V53Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" fill="rgba(255,214,158,0.16)"/>
                      <path d="M79 56.5h7.5a7 7 0 0 1 0 14H77.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
                      <path d="M29 90.5h56" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
                      <path d="M39 95h36" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" opacity="0.52"/>
                    </svg>
                  </div>
                  <div class="dc-door-foot">
                    <span class="dc-door-name">星愿茶话厅</span>
                    <span class="dc-door-sub" aria-hidden="true"><i>→</i></span>
                  </div>
                </div>
              </a>

              <!-- III · 梦境远征 -->
              <a class="dc-door is-rogue" href="${qualityBase}?mode=rogue" aria-label="进入幻梦牌 · 梦境远征">
                <span class="dc-door-bg" aria-hidden="true"></span>
                <span class="dc-door-foil" aria-hidden="true"></span>
                <div class="dc-door-frame">
                  <div class="dc-door-top">
                    <span class="dc-roman">III</span>
                    <span class="dc-mode-en">EXPEDITION</span>
                  </div>
                  <div class="dc-emblem" aria-hidden="true">
                    <svg viewBox="0 0 120 120" fill="none">
                      <circle cx="60" cy="60" r="44" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2.5 4" opacity="0.46"/>
                      <path d="M60 22C62.4 43.2 76.8 57.6 98 60C76.8 62.4 62.4 76.8 60 98C57.6 76.8 43.2 62.4 22 60C43.2 57.6 57.6 43.2 60 22Z" fill="rgba(226,188,255,0.22)" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
                      <path d="M60 40C61.3 51.2 68.8 58.7 80 60C68.8 61.3 61.3 68.8 60 80C58.7 68.8 51.2 61.3 40 60C51.2 58.7 58.7 51.2 60 40Z" fill="currentColor" opacity="0.88"/>
                      <path d="M84 31c.7 3.6 2.9 5.8 6.5 6.5-3.6.7-5.8 2.9-6.5 6.5-.7-3.6-2.9-5.8-6.5-6.5 3.6-.7 5.8-2.9 6.5-6.5Z" fill="currentColor" opacity="0.78"/>
                      <circle cx="35" cy="83" r="1.8" fill="currentColor" opacity="0.65"/>
                    </svg>
                  </div>
                  <div class="dc-door-foot">
                    <span class="dc-door-name">梦境远征</span>
                    <span class="dc-door-sub" aria-hidden="true"><i>→</i></span>
                  </div>
                </div>
              </a>
            </div>
          </section>

          <!-- 下方两列轻休闲小游戏：直接站内平滑进出 -->
          <div class="games-sub-grid">
            <a class="gp-sub-card stagger" style="--i:1" href="#/games/memory">
              <div class="gp-sub-top">
                <div class="gp-sub-icon">翻</div>
                <div class="gp-sub-meta">
                  <h3>记忆翻牌 <span class="gp-sub-tag">4×4 翻牌</span></h3>
                  <p>8 对咖啡馆意象和纸卡牌，步数越少、用时越短，分数越高</p>
                </div>
              </div>
              <div id="gpMemMiniWrap">${miniBoardHtml(memTops, esc, !memHit)}</div>
              <div class="gp-sub-foot">
                <span>游客可直接试玩 · 登录计入前五榜</span>
                <span class="gp-sub-go">开始翻牌 →</span>
              </div>
            </a>

            <a class="gp-sub-card stagger" style="--i:2" href="#/games/number">
              <div class="gp-sub-top">
                <div class="gp-sub-icon is-matcha">数</div>
                <div class="gp-sub-meta">
                  <h3>猜数字 <span class="gp-sub-tag">三连推理</span></h3>
                  <p>连续猜中三个 1~100 的数字，压掉运气成分，比拼二分与直觉</p>
                </div>
              </div>
              <div id="gpNumMiniWrap">${miniBoardHtml(numTops, esc, !numHit)}</div>
              <div class="gp-sub-foot">
                <span>游客可直接试玩 · 登录计入前五榜</span>
                <span class="gp-sub-go">开始推理 →</span>
              </div>
            </a>
          </div>
        </div>
      </div>
    `;

    return {
      html,
      navKey: 'games',
      bind() {
        const rankBtn = document.getElementById('dcRankToggle');
        const rankTray = document.getElementById('dcRankTray');
        const rankCount = document.getElementById('dcRankCount');
        const memWrap = document.getElementById('gpMemMiniWrap');
        const numWrap = document.getElementById('gpNumMiniWrap');

        // 后台异步静默刷新榜单（不阻塞 0ms 首屏秒开，单条超时互不拖累）
        fetchRankTops(!rankHit || !rankHit.fresh).then(list => {
          if (rankTray && rankTray.isConnected) {
            rankTray.innerHTML = tierBoardInnerHtml(list, esc, false);
          }
          if (rankCount && rankCount.isConnected) {
            if (list.length) {
              rankCount.textContent = 'TOP ' + Math.min(6, list.length);
              rankCount.hidden = false;
            } else {
              rankCount.hidden = true;
            }
          }
        });
        fetchTops('memory', !memHit || !memHit.fresh).then(list => {
          if (memWrap && memWrap.isConnected) memWrap.innerHTML = miniBoardHtml(list, esc, false);
        });
        fetchTops('number', !numHit || !numHit.fresh).then(list => {
          if (numWrap && numWrap.isConnected) numWrap.innerHTML = miniBoardHtml(list, esc, false);
        });

        if (rankBtn && rankTray) {
          rankBtn.addEventListener('click', () => {
            const open = rankTray.hidden;
            rankTray.hidden = !open;
            rankBtn.setAttribute('aria-expanded', String(open));
            rankBtn.classList.toggle('is-open', open);
            if (window.CafeSFX) window.CafeSFX.play('paperPeek');
          });
        }

        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
        document.querySelectorAll('#dcTarotTrio .dc-door').forEach(door => {
          door.addEventListener('click', () => {
            if (window.CafeSFX) window.CafeSFX.play('cardPick');
          });
          if (reduced || !fine) return;
          door.addEventListener('pointermove', e => {
            const r = door.getBoundingClientRect();
            const px = (e.clientX - r.left) / Math.max(1, r.width);
            const py = (e.clientY - r.top) / Math.max(1, r.height);
            const rx = (0.5 - py) * 9;
            const ry = (px - 0.5) * 11;
            door.style.setProperty('--rx', rx.toFixed(2) + 'deg');
            door.style.setProperty('--ry', ry.toFixed(2) + 'deg');
            door.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
            door.style.setProperty('--my', (py * 100).toFixed(1) + '%');
          });
          door.addEventListener('pointerleave', () => {
            door.style.removeProperty('--rx');
            door.style.removeProperty('--ry');
            door.style.removeProperty('--mx');
            door.style.removeProperty('--my');
          });
        });
      },
    };
  }

  /* ==========================================================================
     2. 站内原生「记忆翻牌」(#/games/memory) — 0ms 秒开棋盘 + 异步榜单
     ========================================================================== */
  function renderMemory(ctx) {
    const memHit = getCachedBoard('scores:memory');
    let tops = memHit ? memHit.data : [];
    const localBest = readLocalBest('memory');

    const html = `
      <div class="jp-page">
        <div class="gp-topbar">
          <div class="jp-crumb"><a href="#/menu">主页</a> / <a href="#/games">游艺角</a> / 记忆翻牌</div>
          <a class="gp-back-btn" href="#/games">← 返回游艺角</a>
        </div>
        <div class="jp-section-head">
          <div class="jsh-left">
            <span class="jsh-jp">MEMORY CARDS · 记忆翻牌</span>
            <h1>记忆翻牌</h1>
            <p>翻开两张相同的咖啡馆意象，配齐全部 8 对即胜出</p>
          </div>
        </div>

        <div class="gp-workspace">
          <section class="gp-panel">
            <div class="gp-panel-head">
              <div class="gp-stats-row">
                <span class="gp-stat-pill">配对 <b id="gpMemMatched">0</b>/8</span>
                <span class="gp-stat-pill">步数 <b id="gpMemMoves">0</b></span>
                <span class="gp-stat-pill">用时 <b id="gpMemTime">0:00</b></span>
              </div>
              <button type="button" class="gp-btn" id="gpMemRestart">重新洗牌</button>
            </div>

            <div class="gp-mem-grid" id="gpMemGrid" aria-label="4乘4记忆翻牌棋盘"></div>

            <div class="gp-result-banner" id="gpMemResult" hidden>
              <div class="gp-result-top">
                <span class="gp-result-title" id="gpMemResultTitle">配对完成！</span>
                <span class="gp-result-score" id="gpMemResultScore">0 分</span>
              </div>
              <div class="gp-result-sub" id="gpMemResultSub"></div>
              <div class="gp-result-actions">
                <button type="button" class="gp-btn is-primary" id="gpMemAgain">再来一局</button>
                <a class="gp-btn" href="#/games">返回游艺角</a>
              </div>
            </div>
          </section>

          <aside class="gp-side">
            <section class="gp-panel">
              <div class="gp-rank-head">
                <h3>排行榜 · 前五名</h3>
                ${isAdmin(ctx) ? '<button type="button" class="gp-rank-clear" id="gpMemClear">清空本榜</button>' : ''}
              </div>
              <ol class="gp-rank-list" id="gpMemRanks">${rankListHtml(tops, 'memory', ctx)}</ol>
            </section>

            <section class="gp-panel gp-note-card">
              <h4>计分规则</h4>
              <p>每局从 <b>1000 分</b> 起算，每翻一对（1 步）扣 20 分，每过 1 秒扣 3 分，保底 100 分。</p>
              <p>游客可直接体验完整牌局；入座登录后成绩会自动写入云端排行榜。</p>
              <div class="gp-best-pill">
                <span>本机最佳记录</span>
                <b id="gpMemLocalBest">${localBest ? (localBest + ' 分') : '暂无'}</b>
              </div>
            </section>
          </aside>
        </div>
      </div>
    `;

    return {
      html,
      navKey: 'games',
      bind() {
        const grid = document.getElementById('gpMemGrid');
        const matchedEl = document.getElementById('gpMemMatched');
        const movesEl = document.getElementById('gpMemMoves');
        const timeEl = document.getElementById('gpMemTime');
        const resultBox = document.getElementById('gpMemResult');
        const resultTitle = document.getElementById('gpMemResultTitle');
        const resultScore = document.getElementById('gpMemResultScore');
        const resultSub = document.getElementById('gpMemResultSub');
        const ranksEl = document.getElementById('gpMemRanks');
        const clearBtn = document.getElementById('gpMemClear');
        const bestEl = document.getElementById('gpMemLocalBest');

        let game = null;
        let disposed = false;

        function stopTimer() {
          if (game && game.timer) {
            clearInterval(game.timer);
            game.timer = null;
          }
        }

        function refreshRanks(next) {
          tops = next || [];
          setCachedBoard('scores:memory', tops);
          if (ranksEl) ranksEl.innerHTML = rankListHtml(tops, 'memory', ctx);
        }

        fetchTops('memory', !memHit || !memHit.fresh).then(list => {
          if (!disposed && ranksEl && ranksEl.isConnected) refreshRanks(list);
        });

        function syncBoard() {
          if (!grid || !game) return;
          const cards = grid.querySelectorAll('.gp-flip-card');
          game.deck.forEach((c, i) => {
            const btn = cards[i];
            if (!btn) return;
            const show = !!(c.up || c.done);
            btn.classList.toggle('is-up', show);
            btn.classList.toggle('is-done', !!c.done);
            btn.setAttribute('aria-pressed', show ? 'true' : 'false');
            const emojiEl = btn.querySelector('.gp-fc-emoji');
            const labelEl = btn.querySelector('.gp-fc-label');
            const face = SECRET.mem[i];
            if (emojiEl) emojiEl.textContent = show && face ? face.icon : '';
            if (labelEl) labelEl.textContent = show && face ? face.label : '';
          });
        }

        function dealBoard() {
          if (!grid || !game) return;
          grid.innerHTML = game.deck.map((_, i) => `
            <button type="button" class="gp-flip-card" data-i="${i}" style="--i:${i}" aria-label="第 ${i + 1} 张牌" aria-pressed="false">
              <span class="gp-fc-inner">
                <span class="gp-fc-face"><span class="gp-fc-seal">昼</span></span>
                <span class="gp-fc-back">
                  <span class="gp-fc-emoji"></span>
                  <span class="gp-fc-label"></span>
                </span>
              </span>
            </button>
          `).join('');
          grid.classList.remove('is-dealing');
          void grid.offsetWidth;
          grid.classList.add('is-dealing');
          setTimeout(() => { if (!disposed && grid) grid.classList.remove('is-dealing'); }, 800);
        }

        function start() {
          stopTimer();
          const shuffled = MEM_FACES.concat(MEM_FACES).slice();
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = shuffled[i];
            shuffled[i] = shuffled[j];
            shuffled[j] = tmp;
          }
          SECRET.mem = shuffled;
          const g = {
            deck: shuffled.map(() => ({ up: false, done: false })),
            open: [],
            moves: 0,
            matched: 0,
            over: false,
            startAt: Date.now(),
            timer: null,
            token: null,
          };
          game = g;
          if (ctx.state && ctx.state.user) requestGameToken('memory', g);
          g.timer = setInterval(() => {
            if (!disposed && game === g && !g.over && timeEl) {
              timeEl.textContent = mmss(Date.now() - g.startAt);
            }
          }, 1000);
          if (matchedEl) matchedEl.textContent = '0';
          if (movesEl) movesEl.textContent = '0';
          if (timeEl) timeEl.textContent = '0:00';
          if (resultBox) resultBox.hidden = true;
          dealBoard();
        }

        async function finish(g) {
          if (g.over) return;
          g.over = true;
          stopTimer();
          const elapsed = Date.now() - g.startAt;
          const secs = Math.floor(elapsed / 1000);
          const score = Math.max(100, 1000 - g.moves * 20 - secs * 3);
          const isNewBest = writeLocalBest('memory', score);
          if (bestEl) bestEl.textContent = readLocalBest('memory') + ' 分';

          if (resultTitle) resultTitle.textContent = isNewBest ? '刷新本机纪录！' : '8 对全部配齐！';
          if (resultScore) resultScore.textContent = score + ' 分';
          if (resultSub) {
            resultSub.textContent = `共用 ${g.moves} 步 · 耗时 ${mmss(elapsed)}，正在同步成绩…`;
          }
          if (resultBox) resultBox.hidden = false;

          if (!(ctx.state && ctx.state.user)) {
            if (resultSub) {
              resultSub.innerHTML = `共用 ${g.moves} 步 · 耗时 ${mmss(elapsed)}。当前为游客试玩，<a href="#/login">入座登录</a> 后即可将成绩写入云端排行榜。`;
            }
            return;
          }

          try {
            const tk = g.token || await requestGameToken('memory', g);
            const r = await apiReq('POST', '/api/games/scores', { game: 'memory', score, token: tk });
            if (disposed) return;
            const nextTops = (r && Array.isArray(r.tops)) ? r.tops : await fetchTops('memory');
            refreshRanks(nextTops);
            if (resultSub) {
              resultSub.textContent = `共用 ${g.moves} 步 · 耗时 ${mmss(elapsed)}，成绩已计入云端排行榜！`;
            }
            ctx.toast('记忆翻牌 ' + score + ' 分，已上榜');
          } catch (err) {
            if (disposed) return;
            if (resultSub) {
              if (err && err.status === 401) {
                resultSub.innerHTML = `共用 ${g.moves} 步 · 耗时 ${mmss(elapsed)}（本地试玩已记录；正式 <a href="#/login">入座登录</a> 后自动上传云端榜）。`;
              } else {
                resultSub.textContent = `共用 ${g.moves} 步 · 耗时 ${mmss(elapsed)}（暂未写入云端榜：${err.message || '稍后再试'}）`;
              }
            }
          }
        }

        async function flipCard(idx) {
          const g = game;
          if (!g || g.over) return;
          const card = g.deck[idx];
          if (!card || card.up || card.done || g.open.length >= 2) return;
          card.up = true;
          g.open.push(idx);
          if (window.CafeSFX) window.CafeSFX.play('cardFlip');
          syncBoard();
          if (g.open.length < 2) return;

          g.moves++;
          if (movesEl) movesEl.textContent = String(g.moves);
          const [a, b] = g.open;
          if (SECRET.mem[a] && SECRET.mem[b] && SECRET.mem[a].icon === SECRET.mem[b].icon) {
            g.deck[a].done = true;
            g.deck[b].done = true;
            g.open = [];
            g.matched++;
            if (matchedEl) matchedEl.textContent = String(g.matched);
            syncBoard();
            if (g.matched === 8) {
              if (window.CafeSFX) window.CafeSFX.play('win');
              finish(g);
            } else if (window.CafeSFX) {
              window.CafeSFX.play('chimeOk');
            }
          } else {
            if (window.CafeSFX) window.CafeSFX.play('softTap');
            const cards = grid ? grid.querySelectorAll('.gp-flip-card') : [];
            [a, b].forEach(k => { if (cards[k]) cards[k].classList.add('is-wrong'); });
            await new Promise(r => setTimeout(r, 420));
            if (disposed || game !== g) return;
            [a, b].forEach(k => { if (cards[k]) cards[k].classList.remove('is-wrong'); });
            await new Promise(r => setTimeout(r, 140));
            if (disposed || game !== g) return;
            g.deck[a].up = false;
            g.deck[b].up = false;
            g.open = [];
            syncBoard();
          }
        }

        if (grid) {
          grid.addEventListener('click', e => {
            const btn = e.target.closest('.gp-flip-card');
            if (!btn) return;
            flipCard(Number(btn.getAttribute('data-i')));
          });
        }

        document.getElementById('gpMemRestart')?.addEventListener('click', start);
        document.getElementById('gpMemAgain')?.addEventListener('click', start);
        bindRankAdmin(ranksEl, clearBtn, 'memory', ctx, refreshRanks);

        start();

        ctx.state._cleanup = () => {
          disposed = true;
          stopTimer();
        };
      },
    };
  }

  /* ==========================================================================
     3. 站内原生「猜数字」(#/games/number) — 0ms 秒开面板 + 异步榜单
     ========================================================================== */
  function renderNumber(ctx) {
    const numHit = getCachedBoard('scores:number');
    let tops = numHit ? numHit.data : [];
    const localBest = readLocalBest('number');

    const html = `
      <div class="jp-page">
        <div class="gp-topbar">
          <div class="jp-crumb"><a href="#/menu">主页</a> / <a href="#/games">游艺角</a> / 猜数字</div>
          <a class="gp-back-btn" href="#/games">← 返回游艺角</a>
        </div>
        <div class="jp-section-head">
          <div class="jsh-left">
            <span class="jsh-jp">TRIPLE GUESS · 三连猜数字</span>
            <h1>猜数字</h1>
            <p>连续猜中三个 1 ~ 100 的神秘数字，用二分直觉打败运气</p>
          </div>
        </div>

        <div class="gp-workspace">
          <section class="gp-panel">
            <div class="gp-panel-head">
              <div class="gp-stats-row">
                <div class="gp-num-pips" id="gpNumPips" aria-label="三轮进度">
                  <span class="gp-pip is-now">1</span>
                  <span class="gp-pip">2</span>
                  <span class="gp-pip">3</span>
                </div>
                <span class="gp-stat-pill">共猜 <b id="gpNumGuesses">0</b> 次</span>
                <span class="gp-stat-pill">用时 <b id="gpNumTime">0:00</b></span>
              </div>
              <button type="button" class="gp-btn" id="gpNumRestart">重新开始</button>
            </div>

            <div class="gp-num-stage">
              <div class="gp-num-range-text">
                <span>答案就在</span>
                <span class="gp-num-range-val" id="gpNumRange">1 ~ 100</span>
                <span>之间</span>
              </div>
              <div class="gp-range-track" aria-hidden="true">
                <span class="gp-range-fill" id="gpNumFill"></span>
              </div>
              <div class="gp-range-ticks" aria-hidden="true">
                <span>1</span><span>25</span><span>50</span><span>75</span><span>100</span>
              </div>
              <div class="gp-num-readout" id="gpNumReadout">—</div>
              <div class="gp-num-hint" id="gpNumHint">输入一个 1 ~ 100 的整数开始</div>

              <form class="gp-num-form" id="gpNumForm" autocomplete="off">
                <input type="number" class="gp-num-input" id="gpNumInput" min="1" max="100" inputmode="numeric" placeholder="1 ~ 100" aria-label="输入 1 到 100 之间的整数">
                <button type="submit" class="gp-btn is-primary gp-num-submit" id="gpNumGo">猜一猜</button>
              </form>

              <p class="gp-num-log" id="gpNumLog">第一个数已经想好了，试试从 50 切入吧。</p>
              <div class="gp-num-history" id="gpNumHistory"></div>
            </div>

            <div class="gp-result-banner" id="gpNumResult" hidden>
              <div class="gp-result-top">
                <span class="gp-result-title" id="gpNumResultTitle">三连全中！</span>
                <span class="gp-result-score" id="gpNumResultScore">0 分</span>
              </div>
              <div class="gp-result-sub" id="gpNumResultSub"></div>
              <div class="gp-result-actions">
                <button type="button" class="gp-btn is-primary" id="gpNumAgain">再来一局</button>
                <a class="gp-btn" href="#/games">返回游艺角</a>
              </div>
            </div>
          </section>

          <aside class="gp-side">
            <section class="gp-panel">
              <div class="gp-rank-head">
                <h3>排行榜 · 前五名</h3>
                ${isAdmin(ctx) ? '<button type="button" class="gp-rank-clear" id="gpNumClear">清空本榜</button>' : ''}
              </div>
              <ol class="gp-rank-list" id="gpNumRanks">${rankListHtml(tops, 'number', ctx)}</ol>
            </section>

            <section class="gp-panel gp-note-card">
              <h4>计分规则</h4>
              <p>连出三个 1~100 的数，全部猜中才算完局，有效压掉单次蒙中的运气成分。</p>
              <p>得分公式：<b>1000 − 总次数×20 − 总秒数×3</b>（保底 100 分）。</p>
              <div class="gp-best-pill">
                <span>本机最佳记录</span>
                <b id="gpNumLocalBest">${localBest ? (localBest + ' 分') : '暂无'}</b>
              </div>
            </section>
          </aside>
        </div>
      </div>
    `;

    return {
      html,
      navKey: 'games',
      bind() {
        const pipsEl = document.getElementById('gpNumPips');
        const guessesEl = document.getElementById('gpNumGuesses');
        const timeEl = document.getElementById('gpNumTime');
        const rangeEl = document.getElementById('gpNumRange');
        const fillEl = document.getElementById('gpNumFill');
        const readoutEl = document.getElementById('gpNumReadout');
        const hintEl = document.getElementById('gpNumHint');
        const formEl = document.getElementById('gpNumForm');
        const inputEl = document.getElementById('gpNumInput');
        const goBtn = document.getElementById('gpNumGo');
        const logEl = document.getElementById('gpNumLog');
        const histEl = document.getElementById('gpNumHistory');
        const resultBox = document.getElementById('gpNumResult');
        const resultTitle = document.getElementById('gpNumResultTitle');
        const resultScore = document.getElementById('gpNumResultScore');
        const resultSub = document.getElementById('gpNumResultSub');
        const ranksEl = document.getElementById('gpNumRanks');
        const clearBtn = document.getElementById('gpNumClear');
        const bestEl = document.getElementById('gpNumLocalBest');

        let game = null;
        let disposed = false;

        function stopTimer() {
          if (game && game.timer) {
            clearInterval(game.timer);
            game.timer = null;
          }
        }

        function refreshRanks(next) {
          tops = next || [];
          setCachedBoard('scores:number', tops);
          if (ranksEl) ranksEl.innerHTML = rankListHtml(tops, 'number', ctx);
        }

        fetchTops('number', !numHit || !numHit.fresh).then(list => {
          if (!disposed && ranksEl && ranksEl.isConnected) refreshRanks(list);
        });

        function paint(lastGuess) {
          const g = game;
          if (!g) return;
          if (rangeEl) rangeEl.textContent = `${g.lo} ~ ${g.hi}`;
          if (fillEl) {
            const lo = Math.max(1, Math.min(100, g.lo));
            const hi = Math.max(lo, Math.min(100, g.hi));
            const leftPct = ((lo - 1) / 100) * 100;
            const widthPct = Math.max(2, ((hi - lo + 1) / 100) * 100);
            fillEl.style.left = leftPct.toFixed(2) + '%';
            fillEl.style.width = widthPct.toFixed(2) + '%';
            fillEl.classList.toggle('is-tight', (hi - lo + 1) <= 12);
          }
          if (readoutEl) {
            readoutEl.textContent = (lastGuess === undefined || lastGuess === null) ? '—' : String(lastGuess);
          }
          if (hintEl) {
            const labels = {
              low: '偏小了 ↑ 往大一点猜',
              high: '偏大了 ↓ 往小一点猜',
              hit: g.round >= 3 ? '三连全中 ✓' : `猜中第 ${g.round} 个 ✓ 继续下一个`,
            };
            hintEl.textContent = labels[g.lastHint] || '输入一个 1 ~ 100 的整数开始';
            hintEl.className = 'gp-num-hint' + (g.lastHint ? ' is-' + g.lastHint : '');
          }
          if (pipsEl) {
            const kids = pipsEl.querySelectorAll('.gp-pip');
            kids.forEach((p, i) => {
              const done = i < g.round;
              const now = !g.over && i === g.round;
              p.className = 'gp-pip' + (done ? ' is-done' : (now ? ' is-now' : ''));
              p.textContent = done ? '✓' : String(i + 1);
            });
          }
          if (histEl) {
            const arrow = { low: '↑', high: '↓', hit: '✓' };
            const cls = { low: 'is-low', high: 'is-high', hit: 'is-hit' };
            histEl.innerHTML = g.history.map(x =>
              `<span class="gp-num-chip ${cls[x.hint] || ''}">${x.v} ${arrow[x.hint] || ''}</span>`
            ).join('');
          }
        }

        function start() {
          stopTimer();
          SECRET.num = [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 100));
          const g = {
            round: 0,
            guesses: 0,
            over: false,
            startAt: Date.now(),
            timer: null,
            token: null,
            lo: 1,
            hi: 100,
            history: [],
            lastHint: '',
            solved: [],
          };
          game = g;
          if (ctx.state && ctx.state.user) requestGameToken('number', g);
          g.timer = setInterval(() => {
            if (!disposed && game === g && !g.over && timeEl) {
              timeEl.textContent = mmss(Date.now() - g.startAt);
            }
          }, 1000);
          if (guessesEl) guessesEl.textContent = '0';
          if (timeEl) timeEl.textContent = '0:00';
          if (logEl) logEl.textContent = '第一个数已经想好了，试试从 50 切入吧。';
          if (resultBox) resultBox.hidden = true;
          if (inputEl) { inputEl.disabled = false; inputEl.value = ''; }
          if (goBtn) goBtn.disabled = false;
          paint(null);
          if (inputEl) inputEl.focus();
        }

        async function finish(g) {
          if (g.over) return;
          g.over = true;
          stopTimer();
          if (inputEl) inputEl.disabled = true;
          if (goBtn) goBtn.disabled = true;

          const elapsed = Date.now() - g.startAt;
          const secs = Math.floor(elapsed / 1000);
          const score = Math.max(100, 1000 - g.guesses * 20 - secs * 3);
          const isNewBest = writeLocalBest('number', score);
          if (bestEl) bestEl.textContent = readLocalBest('number') + ' 分';

          const answersText = g.solved.join(' · ');
          if (resultTitle) resultTitle.textContent = isNewBest ? '三连全中 · 刷新纪录！' : '三连全中！';
          if (resultScore) resultScore.textContent = score + ' 分';
          if (resultSub) {
            resultSub.textContent = `谜底 [${answersText}] · 共猜 ${g.guesses} 次 · 用时 ${mmss(elapsed)}，正在同步成绩…`;
          }
          if (resultBox) resultBox.hidden = false;

          if (!(ctx.state && ctx.state.user)) {
            if (resultSub) {
              resultSub.innerHTML = `谜底 [${answersText}] · 共猜 ${g.guesses} 次 · 用时 ${mmss(elapsed)}。当前为游客试玩，<a href="#/login">入座登录</a> 后即可将成绩写入云端排行榜。`;
            }
            return;
          }

          try {
            const tk = g.token || await requestGameToken('number', g);
            const r = await apiReq('POST', '/api/games/scores', { game: 'number', score, token: tk });
            if (disposed) return;
            const nextTops = (r && Array.isArray(r.tops)) ? r.tops : await fetchTops('number');
            refreshRanks(nextTops);
            if (resultSub) {
              resultSub.textContent = `谜底 [${answersText}] · 共猜 ${g.guesses} 次 · 用时 ${mmss(elapsed)}，成绩已计入云端排行榜！`;
            }
            ctx.toast('猜数字 ' + score + ' 分，已上榜');
          } catch (err) {
            if (disposed) return;
            if (resultSub) {
              if (err && err.status === 401) {
                resultSub.innerHTML = `谜底 [${answersText}] · 共猜 ${g.guesses} 次 · 用时 ${mmss(elapsed)}（本地试玩已记录；正式 <a href="#/login">入座登录</a> 后自动上传云端榜）。`;
              } else {
                resultSub.textContent = `谜底 [${answersText}] · 共猜 ${g.guesses} 次 · 用时 ${mmss(elapsed)}（暂未写入云端榜：${err.message || '稍后再试'}）`;
              }
            }
          }
        }

        function submitGuess() {
          const g = game;
          if (!g || g.over || !inputEl) return;
          const raw = inputEl.value.trim();
          const v = Math.floor(Number(raw));
          if (!raw || !Number.isFinite(v) || v < 1 || v > 100 || String(v) !== raw.replace(/^0+(?=\d)/, '')) {
            if (logEl) logEl.innerHTML = '<span class="gp-num-warn">请输入 1 到 100 之间的整数。</span>';
            inputEl.focus();
            return;
          }

          g.guesses++;
          if (guessesEl) guessesEl.textContent = String(g.guesses);
          const secret = SECRET.num[g.round];
          let line = '';

          if (v === secret) {
            g.solved.push(v);
            g.lastHint = 'hit';
            g.history.push({ v, hint: 'hit' });
            g.round++;
            if (g.round >= 3) {
              g.lo = v; g.hi = v;
              if (logEl) logEl.innerHTML = `第 3 个：<b>${v}</b> —— 三连全中！`;
              if (window.CafeSFX) window.CafeSFX.play('win');
              paint(v);
              finish(g);
              return;
            }
            if (window.CafeSFX) window.CafeSFX.play('chimeOk');
            line = `第 ${g.round} 个：<b>${v}</b> 猜中！现在开始猜第 ${g.round + 1} 个数（1 ~ 100）。`;
            g.lo = 1;
            g.hi = 100;
            g.history = [{ v, hint: 'hit' }];
          } else if (v < secret) {
            if (window.CafeSFX) window.CafeSFX.play('softTap');
            line = `第 ${g.round + 1} 个：${v} 偏小了，答案更大`;
            g.lo = Math.max(g.lo, v + 1);
            g.lastHint = 'low';
            g.history.push({ v, hint: 'low' });
          } else {
            if (window.CafeSFX) window.CafeSFX.play('softTap');
            line = `第 ${g.round + 1} 个：${v} 偏大了，答案更小`;
            g.hi = Math.min(g.hi, v - 1);
            g.lastHint = 'high';
            g.history.push({ v, hint: 'high' });
          }

          if (g.history.length > 10) g.history.shift();
          if (logEl) logEl.innerHTML = line;
          paint(v);
          inputEl.value = '';
          inputEl.focus();
        }

        if (formEl) {
          formEl.addEventListener('submit', e => {
            e.preventDefault();
            submitGuess();
          });
        }
        document.getElementById('gpNumRestart')?.addEventListener('click', start);
        document.getElementById('gpNumAgain')?.addEventListener('click', start);
        bindRankAdmin(ranksEl, clearBtn, 'number', ctx, refreshRanks);

        start();

        ctx.state._cleanup = () => {
          disposed = true;
          stopTimer();
        };
      },
    };
  }

  window.GamesParlor = { renderHub, renderMemory, renderNumber };
})();
