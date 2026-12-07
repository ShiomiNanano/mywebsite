/* ============================================================================
   白日梦咖啡馆 · 绘空事 — 手绘明信片留言板引擎 (board-studio.js)
   特性：
   - 8 款日系海边咖啡馆专属信纸底纹（纯 SVG/CSS，零外链图片，视网膜级锐利）
   - 600×360 (5:3) 矢量手绘画板（平滑贝塞尔笔迹、8 色墨水、3 档粗细、撤销/清空）
   - 8 枚咖啡馆纪念印章（可点盖、可随撤销退回）
   - 图文自由结合（留言文字可自由拖拽摆放于画布任意位置，支持便签底/无底直写与字号切换）
   - 兼容原有纯文本留言，点击任意明信片弹出大图赏析灯箱
   ============================================================================ */
window.BoardStudio = (function () {
  'use strict';

  const PREFIX = 'DC_POSTCARD_V1:';
  const MAX_STROKES = 60;
  const MAX_STAMPS = 8;

  const PAPERS = [
    { id: 'washi',  name: '和纸原色', dark: false, pin: 'tape-blue' },
    { id: 'tide',   name: '汐凪海潮', dark: false, pin: 'pin-blue' },
    { id: 'sunlit', name: '窗边阳光', dark: false, pin: 'tape-gold' },
    { id: 'starry', name: '星夜鲸语', dark: true,  pin: 'pin-star' },
    { id: 'latte',  name: '手冲拿铁', dark: false, pin: 'pin-coffee' },
    { id: 'sakura', name: '樱落风铃', dark: false, pin: 'pin-sakura' },
    { id: 'grid',   name: '方格手账', dark: false, pin: 'tape-mint' },
    { id: 'mint',   name: '青柠薄荷', dark: false, pin: 'pin-green' },
  ];

  const INKS = [
    { color: '#3b2b23', name: '深焙咖啡' },
    { color: '#275c7a', name: '汐凪海蓝' },
    { color: '#c14b3e', name: '朱砂印泥' },
    { color: '#d47a2f', name: '柑橘黄昏' },
    { color: '#785ca8', name: '藤花微紫' },
    { color: '#3f7653', name: '宇治抹茶' },
    { color: '#c9992e', name: '流金麦穗' },
    { color: '#f7f4ea', name: '星光雪白' },
  ];

  const STAMPS = [
    { id: 'cup',     label: '咖啡杯', icon: '☕' },
    { id: 'moon',    label: '新月',   icon: '☾' },
    { id: 'clover',  label: '三叶草', icon: '☘' },
    { id: 'furin',   label: '风铃',   icon: '🎐' },
    { id: 'cat',     label: '店猫',   icon: '🐱' },
    { id: 'whale',   label: '鲸尾',   icon: '🐳' },
    { id: 'star',    label: '星芒',   icon: '✦' },
    { id: 'sakura',  label: '樱花',   icon: '✿' },
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function paperById(id) {
    return PAPERS.find(p => p.id === id) || PAPERS[0];
  }

  function hashNum(v) {
    const str = String(v || '');
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  /* 将点序列转为平滑的 SVG 路径（中点二次贝塞尔曲线） */
  function pointsToPath(pts) {
    if (!pts || !pts.length) return '';
    if (pts.length === 1) return '';
    if (pts.length === 2) {
      return `M${pts[0][0]} ${pts[0][1]} L${pts[1][0]} ${pts[1][1]}`;
    }
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = ((pts[i][0] + pts[i + 1][0]) / 2).toFixed(1);
      const my = ((pts[i][1] + pts[i + 1][1]) / 2).toFixed(1);
      d += ` Q${pts[i][0]} ${pts[i][1]} ${mx} ${my}`;
    }
    const last = pts[pts.length - 1];
    d += ` L${last[0]} ${last[1]}`;
    return d;
  }

  /* 精致矢量咖啡馆纪念印章 SVG（用于画布与成卡渲染） */
  function stampSvg(st) {
    const x = Number(st.x) || 300;
    const y = Number(st.y) || 180;
    const col = esc(st.color || '#c14b3e');
    const rot = Number(st.rot || 0);
    let shape = '';
    switch (st.id) {
      case 'cup':
        shape = `
          <path d="M-14 -6 L10 -6 C9 10 3 16 -2 16 C-8 16 -13 10 -14 -6 Z" fill="${col}" fill-opacity="0.16" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M10 -2 C18 -2 18 10 8 11" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M-16 18 L12 18" stroke="${col}" stroke-width="2" stroke-linecap="round"/>
          <path d="M-6 -12 Q-9 -17 -5 -21 M2 -12 Q-1 -17 3 -21" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>`;
        break;
      case 'moon':
        shape = `
          <path d="M8 -16 A17 17 0 1 0 14 14 A13 13 0 1 1 8 -16 Z" fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>
          <path d="M12 -10 l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z" fill="${col}"/>`;
        break;
      case 'clover':
        shape = `
          <g fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="1.9" stroke-linejoin="round">
            <path d="M0 0 C-9 -6 -12 -20 -3 -20 C-0.5 -20 0 -17 0 -16 C0 -17 0.5 -20 3 -20 C12 -20 9 -6 0 0 Z"/>
            <path d="M0 0 C-9 -6 -12 -20 -3 -20 C-0.5 -20 0 -17 0 -16 C0 -17 0.5 -20 3 -20 C12 -20 9 -6 0 0 Z" transform="rotate(-115)"/>
            <path d="M0 0 C-9 -6 -12 -20 -3 -20 C-0.5 -20 0 -17 0 -16 C0 -17 0.5 -20 3 -20 C12 -20 9 -6 0 0 Z" transform="rotate(115)"/>
          </g>
          <path d="M0 2 C0 12 -3 19 -8 23" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round"/>`;
        break;
      case 'furin':
        shape = `
          <line x1="0" y1="-22" x2="0" y2="-15" stroke="${col}" stroke-width="1.8"/>
          <path d="M-13 -3 A13 13 0 0 1 13 -3 C13 2 8 5 0 5 C-8 5 -13 2 -13 -3 Z" fill="${col}" fill-opacity="0.18" stroke="${col}" stroke-width="2"/>
          <line x1="0" y1="5" x2="2" y2="11" stroke="${col}" stroke-width="1.6"/>
          <path d="M-3 11 L7 10 L9 24 L-1 25 Z" fill="${col}" fill-opacity="0.2" stroke="${col}" stroke-width="1.6"/>`;
        break;
      case 'cat':
        shape = `
          <path d="M-14 4 C-14 -4 -12 -10 -12 -17 L-4 -10 C-1 -11 1 -11 4 -10 L12 -17 C12 -10 14 -4 14 4 C14 13 8 18 0 18 C-8 18 -14 13 -14 4 Z" fill="${col}" fill-opacity="0.18" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>
          <circle cx="-5" cy="3" r="1.8" fill="${col}"/><circle cx="5" cy="3" r="1.8" fill="${col}"/>
          <path d="M-3 8 Q0 11 3 8" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>`;
        break;
      case 'whale':
        shape = `
          <path d="M0 16 C0 4 -2 -4 -16 -12 C-8 -16 -2 -10 0 -2 C2 -10 8 -16 16 -12 C2 -4 0 4 0 16 Z" fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>
          <path d="M-15 16 Q0 12 15 16" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>`;
        break;
      case 'sakura':
        shape = `
          <g fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="1.7">
            <path d="M0 -3 C-7 -10 -6 -21 0 -17 C6 -21 7 -10 0 -3 Z"/>
            <path d="M0 -3 C-7 -10 -6 -21 0 -17 C6 -21 7 -10 0 -3 Z" transform="rotate(72)"/>
            <path d="M0 -3 C-7 -10 -6 -21 0 -17 C6 -21 7 -10 0 -3 Z" transform="rotate(144)"/>
            <path d="M0 -3 C-7 -10 -6 -21 0 -17 C6 -21 7 -10 0 -3 Z" transform="rotate(216)"/>
            <path d="M0 -3 C-7 -10 -6 -21 0 -17 C6 -21 7 -10 0 -3 Z" transform="rotate(288)"/>
          </g>
          <circle cx="0" cy="0" r="3" fill="${col}"/>`;
        break;
      default:
        shape = `<path d="M0 -18 L4 -4 L18 0 L4 4 L0 18 L-4 4 L-18 0 L-4 -4 Z" fill="${col}" fill-opacity="0.24" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"/>`;
    }
    return `<g class="bp-stamp-node" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot})">${shape}</g>`;
  }

  /* 将单条留言解析为统一明信片数据（自动兼容普通纯文本留言） */
  function parseEntry(rawItem) {
    const content = String((rawItem && rawItem.content) || '');
    if (content.startsWith(PREFIX)) {
      try {
        const payload = JSON.parse(content.slice(PREFIX.length));
        if (payload && typeof payload === 'object') {
          return {
            isRich: true,
            paper: paperById(payload.paper).id,
            text: String(payload.text || ''),
            tx: Number.isFinite(Number(payload.tx)) ? Number(payload.tx) : 300,
            ty: Number.isFinite(Number(payload.ty)) ? Number(payload.ty) : 180,
            textStyle: payload.textStyle === 'plain' ? 'plain' : 'pill',
            textSize: ['sm', 'md', 'lg'].includes(payload.textSize) ? payload.textSize : 'md',
            textColor: payload.textColor || '',
            strokes: Array.isArray(payload.strokes) ? payload.strokes : [],
            stamps: Array.isArray(payload.stamps) ? payload.stamps : [],
          };
        }
      } catch (e) {}
    }
    // 纯文本旧留言：自动按 ID 稳定匹配一款温和的咖啡馆信纸
    const plainPapers = ['washi', 'tide', 'sunlit', 'latte', 'sakura', 'grid', 'mint'];
    const pid = plainPapers[hashNum(rawItem && (rawItem.id || rawItem.created_at || content)) % plainPapers.length];
    return {
      isRich: false,
      paper: pid,
      text: content,
      tx: 300,
      ty: 180,
      textStyle: 'plain',
      textSize: 'md',
      textColor: '',
      strokes: [],
      stamps: [],
    };
  }

  function serializeCard(card) {
    return PREFIX + JSON.stringify({
      paper: card.paper || 'washi',
      text: String(card.text || '').trim().slice(0, 500),
      tx: Math.round(Number(card.tx) || 300),
      ty: Math.round(Number(card.ty) || 180),
      textStyle: card.textStyle === 'plain' ? 'plain' : 'pill',
      textSize: ['sm', 'md', 'lg'].includes(card.textSize) ? card.textSize : 'md',
      textColor: card.textColor || '',
      strokes: (card.strokes || []).slice(0, MAX_STROKES),
      stamps: (card.stamps || []).slice(0, MAX_STAMPS),
    });
  }

  /* 渲染 600×360 矢量艺术层（笔迹 + 印章 + 摆放文字） */
  function renderArtworkHtml(card, interactive) {
    const strokesSvg = (card.strokes || []).map(st => {
      const col = esc(st.c || st.color || '#3b2b23');
      const w = Number(st.w || st.width || 6);
      const pts = st.p || st.points || [];
      if (!pts.length) return '';
      if (pts.length === 1) {
        return `<circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="${(w / 2).toFixed(1)}" fill="${col}"/>`;
      }
      return `<path d="${pointsToPath(pts)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');

    const stampsSvg = (card.stamps || []).map(stampSvg).join('');
    const pInfo = paperById(card.paper);
    const leftPct = Math.max(18, Math.min(82, (Number(card.tx || 300) / 600) * 100)).toFixed(2);
    const topPct = Math.max(16, Math.min(84, (Number(card.ty || 180) / 360) * 100)).toFixed(2);
    const txt = String(card.text || '').trim();
    const sizeCls = 'sz-' + (card.textSize || 'md');
    const styleCls = card.textStyle === 'plain' ? 'is-plain' : 'is-pill';
    const customColor = card.textColor ? `color:${esc(card.textColor)};` : '';

    return `
      <div class="bp-canvas-stage paper-${esc(pInfo.id)}${pInfo.dark ? ' is-dark-paper' : ''}"${interactive ? ' id="bsCanvasStage"' : ''}>
        <div class="bp-paper-deco" aria-hidden="true"></div>
        <svg class="bp-svg" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid meet"${interactive ? ' id="bsSvg"' : ''}>
          <g${interactive ? ' id="bsStrokeLayer"' : ''}>${strokesSvg}</g>
          <g${interactive ? ' id="bsStampLayer"' : ''}>${stampsSvg}</g>
        </svg>
        ${txt ? `
          <div class="bp-placed-text ${styleCls} ${sizeCls}" style="left:${leftPct}%;top:${topPct}%;${customColor}"${interactive ? ' id="bsTextNode"' : ''}>${esc(txt)}</div>
        ` : (interactive ? `<div class="bp-placed-text ${styleCls} ${sizeCls}" id="bsTextNode" style="left:${leftPct}%;top:${topPct}%;display:none"></div>` : '')}
      </div>
    `;
  }

  /* 预览演示用：3 张精美手绘示例明信片（直观展示图文结合 + 多款信纸 + 印章） */
  function demoSamplePosts() {
    return [
      {
        id: 'demo-p1',
        username: '汐见柒乃',
        created_at: '2026-12-06 16:40:00',
        isDemo: true,
        content: serializeCard({
          paper: 'starry',
          text: '今晚海面很静，鲸鱼座正从窗外游过。\n记得来喝一杯温热的手冲呀。',
          tx: 298,
          ty: 232,
          textStyle: 'pill',
          textSize: 'md',
          strokes: [
            { c: '#f7f4ea', w: 4, p: [[148,142],[184,108],[242,96],[308,104],[364,126],[414,148],[452,118]] },
            { c: '#f7f4ea', w: 4, p: [[148,142],[214,162],[288,166],[368,154],[414,148],[454,174]] },
            { c: '#c9992e', w: 3, p: [[212,126],[214,126]] },
            { c: '#c9992e', w: 2.5, p: [[112,78],[122,78]] },
            { c: '#c9992e', w: 2.5, p: [[117,73],[117,83]] },
            { c: '#f7f4ea', w: 2.5, p: [[492,76],[502,76]] },
            { c: '#f7f4ea', w: 2.5, p: [[497,71],[497,81]] },
          ],
          stamps: [
            { id: 'moon', x: 516, y: 82, color: '#f2d492', rot: -10 },
            { id: 'star', x: 96, y: 84, color: '#dcebff', rot: 12 },
          ],
        }),
      },
      {
        id: 'demo-p2',
        username: '青叶旅人',
        created_at: '2026-12-05 14:15:00',
        isDemo: true,
        content: serializeCard({
          paper: 'tide',
          text: '午后听着玻璃风铃读完序章，\n海风的味道好像真的透出屏幕了！',
          tx: 344,
          ty: 176,
          textStyle: 'pill',
          textSize: 'md',
          strokes: [
            { c: '#275c7a', w: 4, p: [[44,296],[110,278],[178,296],[246,278],[314,296],[382,278],[450,296],[536,282]] },
            { c: '#275c7a', w: 3, p: [[72,320],[146,306],[220,320],[298,306],[376,320],[458,308],[524,318]] },
            { c: '#d47a2f', w: 5, p: [[94,74],[114,74]] },
            { c: '#275c7a', w: 4, p: [[104,74],[104,102]] },
            { c: '#275c7a', w: 4, p: [[78,136],[84,110],[104,100],[124,110],[130,136],[104,146],[78,136]] },
            { c: '#c14b3e', w: 4, p: [[104,146],[112,174],[102,226],[122,222],[128,172],[112,174]] },
          ],
          stamps: [
            { id: 'clover', x: 518, y: 274, color: '#3f7653', rot: 14 },
          ],
        }),
      },
      {
        id: 'demo-p3',
        username: '窗边猫猫',
        created_at: '2026-12-04 20:08:00',
        isDemo: true,
        content: serializeCard({
          paper: 'latte',
          text: '点一杯焦糖拿铁，\n在这里偷藏一个白日梦 ☕',
          tx: 266,
          ty: 186,
          textStyle: 'plain',
          textSize: 'lg',
          strokes: [
            { c: '#3b2b23', w: 5, p: [[428,144],[434,218],[458,238],[496,238],[518,218],[524,144],[428,144]] },
            { c: '#3b2b23', w: 5, p: [[524,162],[546,166],[548,196],[520,206]] },
            { c: '#c14b3e', w: 4, p: [[462,184],[472,172],[482,184],[472,198],[462,184]] },
            { c: '#d47a2f', w: 3.5, p: [[454,126],[448,104],[460,86]] },
            { c: '#d47a2f', w: 3.5, p: [[484,124],[478,98],[492,78]] },
            { c: '#3b2b23', w: 4, p: [[412,248],[538,248]] },
          ],
          stamps: [
            { id: 'cat', x: 96, y: 282, color: '#8f5832', rot: -12 },
          ],
        }),
      },
    ];
  }

  /* 渲染贴在明信片墙上的单张明信片 */
  function renderWallCard(item, idx, canDel, fmtTime) {
    const card = parseEntry(item);
    const pInfo = paperById(card.paper);
    const tilts = [-1.5, 1.2, -0.9, 1.6, -1.1, 0.8];
    const tilt = tilts[idx % tilts.length];
    const pinKind = pInfo.pin || 'tape-blue';
    const hasArt = (card.strokes && card.strokes.length > 0) || (card.stamps && card.stamps.length > 0);
    return `
      <article class="bp-wall-card paper-frame-${esc(pInfo.id)} stagger" data-card-idx="${idx}" data-card-id="${esc(item.id)}" style="--i:${Math.min(idx + 1, 8)};--tilt:${tilt}deg" tabindex="0" role="button" aria-label="查看 ${esc(item.username)} 的明信片">
        <span class="bp-pin pin-${esc(pinKind)}" aria-hidden="true"></span>
        <div class="bp-card-head">
          <span class="bp-date">${esc(fmtTime(item.created_at))}</span>
          <span class="bp-kind-tag">${hasArt ? '✦ 手绘明信片' : '✉ 咖啡馆便签'}</span>
        </div>
        ${renderArtworkHtml(card, false)}
        <div class="bp-card-foot">
          <div class="bp-author">
            <span class="bp-mini-av">${esc((item.username || '客')[0])}</span>
            <strong>${esc(item.username || '匿名旅人')}</strong>
          </div>
          <div class="bp-foot-right">
            ${canDel ? `<button type="button" class="bp-del-btn" data-del-card="${esc(item.id)}" title="撤下明信片">撤下</button>` : ''}
            <span class="bp-zoom-hint">展开 ↗</span>
          </div>
        </div>
      </article>
    `;
  }

  /* 渲染可折叠的手绘明信片工坊 HTML */
  function renderComposerHtml(authorName) {
    return `
      <section class="bp-studio" id="bpStudio" hidden>
        <div class="bp-studio-top">
          <div>
            <span class="bp-studio-kicker">POSTCARD STUDIO · 手绘明信片工坊</span>
            <h3>挑一张信纸，画一点涂鸦，再把想说的话贴上去</h3>
          </div>
          <button type="button" class="jp-btn is-sm" id="bsCloseStudioBtn">收起工坊 ✕</button>
        </div>

        <div class="bp-studio-grid">
          <!-- 左：实时交互 5:3 明信片画布 -->
          <div class="bp-studio-canvas-col">
            <div class="bp-mode-bar" role="tablist" aria-label="创作模式">
              <button type="button" class="bp-mode-btn is-on" data-bs-mode="draw">✒ 自由手绘</button>
              <button type="button" class="bp-mode-btn" data-bs-mode="text">✎ 摆放文字</button>
              <button type="button" class="bp-mode-btn" data-bs-mode="stamp">❀ 盖咖啡印章</button>
              <span class="bp-stroke-counter" id="bsCounter">0 / ${MAX_STROKES} 笔</span>
            </div>

            <div class="bp-canvas-frame" id="bsCanvasFrame">
              ${renderArtworkHtml({ paper: 'washi', text: '', tx: 300, ty: 180, textStyle: 'pill', textSize: 'md', strokes: [], stamps: [] }, true)}
            </div>

            <div class="bp-canvas-actions">
              <span class="bp-mode-tip" id="bsModeTip">在信纸上拖动鼠标或手指即可自由手绘</span>
              <div style="display:flex;gap:8px">
                <button type="button" class="jp-btn is-sm" id="bsUndoBtn">↶ 撤销一笔</button>
                <button type="button" class="jp-btn is-sm" id="bsClearBtn">清空涂鸦</button>
              </div>
            </div>
          </div>

          <!-- 右：信纸、画笔/印章面板、文字输入与发布 -->
          <div class="bp-studio-tools-col">
            <!-- 1. 选一张信纸 -->
            <div class="bp-tool-block">
              <div class="bp-tool-label">① 选一张明信片底纸（8 款）</div>
              <div class="bp-paper-grid" id="bsPaperGrid">
                ${PAPERS.map((p, i) => `
                  <button type="button" class="bp-paper-chip paper-${p.id}${p.dark ? ' is-dark-paper' : ''}${i === 0 ? ' is-on' : ''}" data-bs-paper="${p.id}" aria-pressed="${i === 0 ? 'true' : 'false'}">
                    <span>${p.name}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- 2. 画笔墨水与粗细（手绘/印章共用色板） -->
            <div class="bp-tool-block" id="bsBrushBlock">
              <div class="bp-tool-label">② 墨水颜色与笔尖粗细</div>
              <div class="bp-ink-row">
                <div class="bp-swatches" id="bsInkSwatches">
                  ${INKS.map((ink, i) => `
                    <button type="button" class="bp-ink-dot${i === 0 ? ' is-on' : ''}" data-bs-ink="${ink.color}" title="${ink.name}" style="background:${ink.color}" aria-label="${ink.name}"></button>
                  `).join('')}
                </div>
                <div class="bp-width-seg" id="bsWidthSeg">
                  <button type="button" data-bs-width="3">细</button>
                  <button type="button" class="is-on" data-bs-width="6">中</button>
                  <button type="button" data-bs-width="12">粗</button>
                </div>
              </div>
            </div>

            <!-- 2b. 印章面板（切到印章模式时高亮） -->
            <div class="bp-tool-block" id="bsStampBlock" hidden>
              <div class="bp-tool-label">② 选择印章后，在左侧信纸任意位置点击盖章</div>
              <div class="bp-stamp-grid" id="bsStampGrid">
                ${STAMPS.map((st, i) => `
                  <button type="button" class="bp-stamp-chip${i === 0 ? ' is-on' : ''}" data-bs-stamp="${st.id}">
                    <span>${st.icon}</span><small>${st.label}</small>
                  </button>
                `).join('')}
              </div>
            </div>

            <!-- 3. 留言文字 + 摆放风格（可只画不写、只写不画，或图文结合） -->
            <div class="bp-tool-block">
              <div class="bp-tool-label">
                <span>③ 写一句留言（可与手绘叠加，选填）</span>
                <div class="bp-text-opts">
                  <button type="button" class="bp-mini-opt is-on" data-bs-tstyle="pill" title="半透明便签衬底">便签底</button>
                  <button type="button" class="bp-mini-opt" data-bs-tstyle="plain" title="直接印在信纸上">直写</button>
                  <button type="button" class="bp-mini-opt" data-bs-tsize="sm">小</button>
                  <button type="button" class="bp-mini-opt is-on" data-bs-tsize="md">中</button>
                  <button type="button" class="bp-mini-opt" data-bs-tsize="lg">大</button>
                </div>
              </div>
              <textarea id="bsTextInput" rows="3" maxlength="300" placeholder="写下今天在汐凪岛遇到的风与心情…（输入后切到「摆放文字」可自由拖动位置）"></textarea>
            </div>

            <div class="bp-studio-submit-row">
              <span style="font-size:12px;color:var(--ink-3)">署名：<strong>${esc(authorName || '咖啡馆访客')}</strong></span>
              <button type="button" class="jp-btn is-primary" id="bsSubmitBtn">✦ 贴上明信片墙</button>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  /* 绑定工坊交互（手绘平滑曲线、印章、拖拽文字、选纸、发布回调） */
  function bindComposer(opts) {
    const onSubmit = opts && opts.onSubmit;
    const onToast = (opts && opts.toast) || (() => {});
    const onClose = opts && opts.onClose;

    const stage = document.getElementById('bsCanvasStage');
    const svg = document.getElementById('bsSvg');
    const strokeLayer = document.getElementById('bsStrokeLayer');
    const stampLayer = document.getElementById('bsStampLayer');
    const textNode = document.getElementById('bsTextNode');
    const textInput = document.getElementById('bsTextInput');
    const counterEl = document.getElementById('bsCounter');
    const modeTipEl = document.getElementById('bsModeTip');
    const brushBlock = document.getElementById('bsBrushBlock');
    const stampBlock = document.getElementById('bsStampBlock');
    if (!stage || !svg) return;

    const draft = {
      paper: 'washi',
      text: '',
      tx: 300,
      ty: 180,
      textStyle: 'pill',
      textSize: 'md',
      textColor: '',
      strokes: [],
      stamps: [],
    };
    const history = []; // 'stroke' | 'stamp'
    let mode = 'draw';
    let ink = INKS[0].color;
    let width = 6;
    let curStamp = STAMPS[0].id;
    let drawing = false;
    let draggingText = false;
    let activeStroke = null;
    let activePathEl = null;

    const toSvgPt = (e) => {
      const r = svg.getBoundingClientRect();
      const x = Math.max(0, Math.min(600, ((e.clientX - r.left) / r.width) * 600));
      const y = Math.max(0, Math.min(360, ((e.clientY - r.top) / r.height) * 360));
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    };

    const syncLayers = () => {
      if (strokeLayer) {
        strokeLayer.innerHTML = draft.strokes.map(st => {
          const pts = st.p;
          if (!pts.length) return '';
          if (pts.length === 1) return `<circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="${(st.w / 2).toFixed(1)}" fill="${esc(st.c)}"/>`;
          return `<path d="${pointsToPath(pts)}" fill="none" stroke="${esc(st.c)}" stroke-width="${st.w}" stroke-linecap="round" stroke-linejoin="round"/>`;
        }).join('');
      }
      if (stampLayer) {
        stampLayer.innerHTML = draft.stamps.map(stampSvg).join('');
      }
      if (counterEl) {
        counterEl.textContent = `${draft.strokes.length} / ${MAX_STROKES} 笔` + (draft.stamps.length ? ` · ${draft.stamps.length} 印` : '');
      }
    };

    const syncTextNode = () => {
      if (!textNode) return;
      const t = draft.text.trim();
      textNode.style.display = t ? '' : 'none';
      textNode.textContent = t;
      textNode.className = `bp-placed-text ${draft.textStyle === 'plain' ? 'is-plain' : 'is-pill'} sz-${draft.textSize}`;
      textNode.style.left = `${Math.max(18, Math.min(82, (draft.tx / 600) * 100)).toFixed(2)}%`;
      textNode.style.top = `${Math.max(16, Math.min(84, (draft.ty / 360) * 100)).toFixed(2)}%`;
    };

    const setMode = (m) => {
      mode = m;
      stage.dataset.mode = m;
      document.querySelectorAll('[data-bs-mode]').forEach(b => b.classList.toggle('is-on', b.dataset.bsMode === m));
      if (stampBlock) stampBlock.hidden = m !== 'stamp';
      if (brushBlock) brushBlock.hidden = m === 'text';
      if (modeTipEl) {
        modeTipEl.textContent = m === 'draw'
          ? '在信纸上拖动鼠标或手指即可自由手绘'
          : (m === 'text' ? '在信纸上点击或拖动，把留言文字摆到喜欢的位置' : '点一下信纸即可盖上一枚咖啡馆印章（随当前墨色）');
      }
    };
    setMode('draw');

    document.querySelectorAll('[data-bs-mode]').forEach(b => {
      b.addEventListener('click', () => {
        if (b.dataset.bsMode === 'text' && !draft.text.trim()) {
          onToast('先在右侧写一句留言，再切来摆放位置吧');
          if (textInput) textInput.focus();
          return;
        }
        setMode(b.dataset.bsMode);
      });
    });

    // 选信纸
    document.querySelectorAll('[data-bs-paper]').forEach(b => {
      b.addEventListener('click', () => {
        const pid = b.dataset.bsPaper;
        const pInfo = paperById(pid);
        draft.paper = pid;
        stage.className = `bp-canvas-stage paper-${pInfo.id}${pInfo.dark ? ' is-dark-paper' : ''}`;
        stage.dataset.mode = mode;
        document.querySelectorAll('[data-bs-paper]').forEach(x => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        // 切到深色星夜信纸时贴心自动切换亮色雪白墨水，避免黑笔看不清
        if (pInfo.dark && ink === INKS[0].color) {
          ink = '#f7f4ea';
          document.querySelectorAll('[data-bs-ink]').forEach(x => x.classList.toggle('is-on', x.dataset.bsInk === ink));
        } else if (!pInfo.dark && ink === '#f7f4ea') {
          ink = INKS[0].color;
          document.querySelectorAll('[data-bs-ink]').forEach(x => x.classList.toggle('is-on', x.dataset.bsInk === ink));
        }
      });
    });

    // 选墨色与粗细
    document.querySelectorAll('[data-bs-ink]').forEach(b => {
      b.addEventListener('click', () => {
        ink = b.dataset.bsInk;
        document.querySelectorAll('[data-bs-ink]').forEach(x => x.classList.toggle('is-on', x === b));
      });
    });
    document.querySelectorAll('[data-bs-width]').forEach(b => {
      b.addEventListener('click', () => {
        width = Number(b.dataset.bsWidth) || 6;
        document.querySelectorAll('[data-bs-width]').forEach(x => x.classList.toggle('is-on', x === b));
      });
    });
    document.querySelectorAll('[data-bs-stamp]').forEach(b => {
      b.addEventListener('click', () => {
        curStamp = b.dataset.bsStamp;
        document.querySelectorAll('[data-bs-stamp]').forEach(x => x.classList.toggle('is-on', x === b));
      });
    });

    // 文字输入与样式
    if (textInput) {
      textInput.addEventListener('input', () => {
        draft.text = textInput.value;
        syncTextNode();
      });
    }
    document.querySelectorAll('[data-bs-tstyle]').forEach(b => {
      b.addEventListener('click', () => {
        draft.textStyle = b.dataset.bsTstyle;
        document.querySelectorAll('[data-bs-tstyle]').forEach(x => x.classList.toggle('is-on', x === b));
        syncTextNode();
      });
    });
    document.querySelectorAll('[data-bs-tsize]').forEach(b => {
      b.addEventListener('click', () => {
        draft.textSize = b.dataset.bsTsize;
        document.querySelectorAll('[data-bs-tsize]').forEach(x => x.classList.toggle('is-on', x === b));
        syncTextNode();
      });
    });

    // 画布 Pointer 交互（手绘 / 盖章 / 拖拽文字）
    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      try { stage.setPointerCapture(e.pointerId); } catch (ex) {}
      const pt = toSvgPt(e);

      if (mode === 'text') {
        draggingText = true;
        draft.tx = pt[0];
        draft.ty = pt[1];
        syncTextNode();
        return;
      }
      if (mode === 'stamp') {
        if (draft.stamps.length >= MAX_STAMPS) {
          onToast(`每张明信片最多盖 ${MAX_STAMPS} 枚印章，可以撤销再换位置`);
          return;
        }
        const rot = Math.round((Math.random() - 0.5) * 26);
        draft.stamps.push({ id: curStamp, x: pt[0], y: pt[1], color: ink, rot });
        history.push('stamp');
        syncLayers();
        return;
      }
      // draw mode
      if (draft.strokes.length >= MAX_STROKES) {
        onToast(`已达到 ${MAX_STROKES} 笔上限，可撤销最后一笔继续画`);
        return;
      }
      drawing = true;
      activeStroke = { c: ink, w: width, p: [pt] };
      draft.strokes.push(activeStroke);
      history.push('stroke');
      const ns = 'http://www.w3.org/2000/svg';
      activePathEl = document.createElementNS(ns, 'path');
      activePathEl.setAttribute('fill', 'none');
      activePathEl.setAttribute('stroke', ink);
      activePathEl.setAttribute('stroke-width', String(width));
      activePathEl.setAttribute('stroke-linecap', 'round');
      activePathEl.setAttribute('stroke-linejoin', 'round');
      activePathEl.setAttribute('d', `M${pt[0]} ${pt[1]} L${pt[0] + 0.1} ${pt[1]}`);
      if (strokeLayer) strokeLayer.appendChild(activePathEl);
      if (counterEl) counterEl.textContent = `${draft.strokes.length} / ${MAX_STROKES} 笔` + (draft.stamps.length ? ` · ${draft.stamps.length} 印` : '');
    });

    stage.addEventListener('pointermove', (e) => {
      if (draggingText) {
        const pt = toSvgPt(e);
        draft.tx = pt[0];
        draft.ty = pt[1];
        syncTextNode();
        return;
      }
      if (!drawing || !activeStroke) return;
      const pt = toSvgPt(e);
      const prev = activeStroke.p[activeStroke.p.length - 1];
      if (Math.abs(pt[0] - prev[0]) + Math.abs(pt[1] - prev[1]) < 2.2) return;
      activeStroke.p.push(pt);
      // 过长单笔温和抽稀，控制体积
      if (activeStroke.p.length > 220) {
        activeStroke.p = activeStroke.p.filter((_, idx) => idx === 0 || idx === activeStroke.p.length - 1 || idx % 2 === 0);
      }
      if (activePathEl) activePathEl.setAttribute('d', pointsToPath(activeStroke.p));
    });

    const endPtr = () => {
      if (drawing) {
        drawing = false;
        activeStroke = null;
        activePathEl = null;
        syncLayers();
      }
      draggingText = false;
    };
    stage.addEventListener('pointerup', endPtr);
    stage.addEventListener('pointercancel', endPtr);

    // 撤销与清空
    const undoBtn = document.getElementById('bsUndoBtn');
    const clearBtn = document.getElementById('bsClearBtn');
    if (undoBtn) undoBtn.addEventListener('click', () => {
      const last = history.pop();
      if (!last) { onToast('画布上还没有笔迹或印章'); return; }
      if (last === 'stamp') draft.stamps.pop();
      else draft.strokes.pop();
      syncLayers();
    });
    if (clearBtn) clearBtn.addEventListener('click', () => {
      draft.strokes = [];
      draft.stamps = [];
      history.length = 0;
      syncLayers();
      onToast('已清空涂鸦与印章');
    });

    const closeBtn = document.getElementById('bsCloseStudioBtn');
    if (closeBtn && onClose) closeBtn.addEventListener('click', onClose);

    // 提交明信片（支持异步接口，只有服务端保存成功后才清空画布，避免误丢手绘）
    const submitBtn = document.getElementById('bsSubmitBtn');
    if (submitBtn) submitBtn.addEventListener('click', async () => {
      const hasContent = draft.text.trim().length > 0 || draft.strokes.length > 0 || draft.stamps.length > 0;
      if (!hasContent) {
        onToast('请至少画一笔、盖一枚印章，或写一句留言吧');
        return;
      }
      const serialized = serializeCard(draft);
      submitBtn.disabled = true;
      try {
        const res = onSubmit ? await onSubmit({ serialized, card: { ...draft } }) : true;
        if (res === false) return;
        draft.text = '';
        draft.strokes = [];
        draft.stamps = [];
        draft.tx = 300;
        draft.ty = 180;
        history.length = 0;
        if (textInput) textInput.value = '';
        syncLayers();
        syncTextNode();
        setMode('draw');
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  /* 打开明信片大图赏析灯箱 */
  function openCardModal(item, fmtTime, onPlaySound) {
    const portal = document.getElementById('readerPortal');
    if (!portal || !item) return;
    const card = parseEntry(item);
    const pInfo = paperById(card.paper);
    if (onPlaySound) onPlaySound();

    portal.innerHTML = `
      <div class="bp-modal-backdrop is-open" id="bpModalBackdrop" role="dialog" aria-modal="true" aria-label="${esc(item.username)}的明信片">
        <div class="bp-modal-card paper-frame-${esc(pInfo.id)}">
          <button type="button" class="tm-close" id="bpModalClose" aria-label="关闭明信片">✕</button>
          <div class="bp-modal-meta">
            <span class="bp-mini-av">${esc((item.username || '客')[0])}</span>
            <div>
              <strong>${esc(item.username || '匿名旅人')}</strong>
              <small>${esc(fmtTime(item.created_at))} · 信纸「${esc(pInfo.name)}」</small>
            </div>
          </div>
          <div class="bp-modal-stage-wrap">
            ${renderArtworkHtml(card, false)}
          </div>
          ${card.text ? `
            <details class="bp-plain-fallback">
              <summary>查看留言纯文本原文</summary>
              <p>${esc(card.text)}</p>
            </details>
          ` : ''}
        </div>
      </div>
    `;
    const close = () => { portal.innerHTML = ''; };
    const bd = document.getElementById('bpModalBackdrop');
    const cb = document.getElementById('bpModalClose');
    if (cb) cb.addEventListener('click', close);
    if (bd) bd.addEventListener('click', (e) => { if (e.target === bd) close(); });
    return close;
  }

  return {
    PAPERS,
    INKS,
    STAMPS,
    parseEntry,
    serializeCard,
    demoSamplePosts,
    renderWallCard,
    renderComposerHtml,
    bindComposer,
    openCardModal,
  };
})();
