/* ============================================================================
   幻梦牌 · 融合版 8 彩卡技能特效引擎 (vfx.js)
   ----------------------------------------------------------------------------
   设计理念：方向 A（专属视觉切镜）+ 方向 B（牌桌实地演武）完全融合
   · 同回合触发多个技能时，严格按十层流水线生效优先级（①→⑧）只演出最高优先级 1 个
   · 全部使用纯 GPU transform / opacity 矢量 SVG 动画，60fps 零卡顿
   · 重点定制：
       ① 🐋 塔尔塔洛斯的瞥视 —— 序章级深空星海 + 高维度黑洞之眼凝视（无朱砂印）
       ⑧ 🌙 ༺弦月镰†终末断罪༺ —— 银紫孤月升起 + 精致细剑十字架自上而下斜插贯穿
       ②~⑦ ☂/☘️/༄/🌈/☕️/☀️ —— 日系和纸绘卷切镜 + 专属意象动效 + 牌桌实地反馈
   ============================================================================ */
window.DreamVfx = (function () {
  'use strict';

  /* 严格按十层流水线生效顺排序 ① → ⑧ */
  const PRIORITY = ['🐋', '☂', '☘️', '༄', '🌈', '☕️', '☀️', '🌙'];
  const TIMERS = [];

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function rankOf(type) {
    const i = PRIORITY.indexOf(type);
    return i >= 0 ? i : 99;
  }

  function clear() {
    while (TIMERS.length) clearTimeout(TIMERS.shift());
    const stage = document.getElementById('vfxStage');
    if (stage) {
      stage.className = 'vfx-stage';
      stage.innerHTML = '';
    }
    const field = document.getElementById('tableFieldFx');
    if (field) {
      field.className = 'dc-field-fx';
      field.innerHTML = '';
    }
    const arena = document.getElementById('battleArena');
    if (arena) arena.classList.remove('shake', 'fx-shake-heavy', 'fx-sin-vignette');
    const hand = document.getElementById('meHand');
    if (hand) hand.classList.remove('sealed', 'fx-hand-hit');
    const opp = document.getElementById('oppZone');
    if (opp) opp.classList.remove('fx-opp-hit');
    document.querySelectorAll('.slot.fx-slot-seal, .slot.fx-slot-wind, .slot.fx-slot-boost, .slot.fx-slot-coffee, .slot.fx-slot-sun, .slot.fx-slot-rainbow, .slot.fx-slot-rain, .slot.fx-slot-sin').forEach((el) => {
      el.classList.remove('fx-slot-seal', 'fx-slot-wind', 'fx-slot-boost', 'fx-slot-coffee', 'fx-slot-sun', 'fx-slot-rainbow', 'fx-slot-rain', 'fx-slot-sin');
    });
  }

  /* 挑出本回合触发列表中生效优先级最高的唯一 1 个 */
  function pickTopSkill(list) {
    if (!Array.isArray(list) || !list.length) return null;
    const sorted = list.slice().sort((a, b) => rankOf(a.type) - rankOf(b.type));
    return sorted[0];
  }

  /* 判断是否是高仪式感大演出（给予更从容的观赏留白） */
  function durationOf(type) {
    if (type === '🐋' || type === '🌙') return 1950;
    if (type === '☂' || type === '🌈') return 1650;
    return 1350;
  }

  /* 逐字包装标题（支持 † 高亮） */
  function titleChars(text) {
    const chars = Array.from(String(text || ''));
    const mid = (chars.length - 1) / 2;
    return chars.map((ch, i) => {
      const d = Math.round((i - mid) * 100) / 100;
      return '<span style="--i:' + i + ';--d:' + d + '"' + (ch === '†' ? ' data-dag="1"' : '') + '>' + esc(ch) + '</span>';
    }).join('');
  }

  /* ==================== ① 🐋 序章：深空星海 · 高维度黑洞之眼 ==================== */
  function buildWhaleScene(sideLabel, title) {
    /* 生成 54 颗错落深空星尘 + 隐约鲸座星连线 */
    let stars = '';
    for (let i = 0; i < 54; i++) {
      const x = ((i * 197 + 31) % 940) + 30;
      const y = ((i * 113 + 23) % 440) + 30;
      const r = i % 9 === 0 ? 2.1 : (i % 3 === 0 ? 1.35 : 0.85);
      const op = (0.35 + (i % 5) * 0.14).toFixed(2);
      stars += `<circle class="bh-star" cx="${x}" cy="${y}" r="${r}" opacity="${op}" style="--sd:${((i % 7) * 0.14).toFixed(2)}s"/>`;
    }
    return `
      <div class="vfx-backdrop vfx-bg-cosmos"></div>
      <div class="vfx-cosmos-wrap">
        <svg class="vfx-bh-svg" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMid meet">
          <defs>
            <radialGradient id="bhHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#020308" stop-opacity="1"/>
              <stop offset="32%" stop-color="#040712" stop-opacity="0.98"/>
              <stop offset="44%" stop-color="#7ec4ff" stop-opacity="0.88"/>
              <stop offset="51%" stop-color="#e8f6ff" stop-opacity="0.95"/>
              <stop offset="58%" stop-color="#4d84d6" stop-opacity="0.45"/>
              <stop offset="76%" stop-color="#2c3e7c" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="#050814" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="bhCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#000000"/>
              <stop offset="76%" stop-color="#020309"/>
              <stop offset="93%" stop-color="#2d5b9e" stop-opacity="0.72"/>
              <stop offset="100%" stop-color="#d6eeff" stop-opacity="0.95"/>
            </radialGradient>
            <linearGradient id="bhDisk" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#7dbbff" stop-opacity="0"/>
              <stop offset="22%" stop-color="#8ac8ff" stop-opacity="0.75"/>
              <stop offset="50%" stop-color="#fff4da" stop-opacity="0.98"/>
              <stop offset="78%" stop-color="#75a8f0" stop-opacity="0.75"/>
              <stop offset="100%" stop-color="#7dbbff" stop-opacity="0"/>
            </linearGradient>
            <clipPath id="bhEyeClip">
              <path class="bh-eyelid" d="M235 245 Q500 95 765 245 Q500 395 235 245 Z"/>
            </clipPath>
          </defs>

          <!-- 深空星海与隐约星轨 -->
          <g class="bh-starfield">
            ${stars}
            <polyline points="120,250 205,175 335,148 500,140 665,148 795,175 880,250" fill="none" stroke="#a6d2ff" stroke-width="0.75" opacity="0.22"/>
            <polyline points="120,250 245,328 500,362 755,328 880,250" fill="none" stroke="#a6d2ff" stroke-width="0.75" opacity="0.18"/>
          </g>

          <!-- 高维度引力透镜外环（缓慢逆向旋转的星盘刻度） -->
          <g class="bh-orbit-outer" transform="translate(500,245)">
            <circle r="196" fill="none" stroke="#96c9ff" stroke-width="0.9" stroke-dasharray="4 9" opacity="0.42"/>
            <circle r="168" fill="none" stroke="#e4f2ff" stroke-width="0.6" opacity="0.28"/>
            <ellipse rx="276" ry="44" fill="none" stroke="url(#bhDisk)" stroke-width="3.2" opacity="0.82" transform="rotate(-7)"/>
            <ellipse rx="242" ry="30" fill="none" stroke="url(#bhDisk)" stroke-width="1.4" opacity="0.58" transform="rotate(-7)"/>
          </g>

          <!-- 黑洞之眼本体（自中心窄缝骤然睁开的高维凝视） -->
          <g class="bh-eye-group">
            <!-- 眼眶高维星光轮廓 -->
            <path d="M222 245 Q500 84 778 245 Q500 406 222 245 Z" fill="rgba(5,9,22,0.88)" stroke="#bfe0ff" stroke-width="1.8" opacity="0.92"/>
            <path d="M248 245 Q500 108 752 245 Q500 382 248 245 Z" fill="none" stroke="#6aa6e8" stroke-width="0.9" stroke-dasharray="3 5" opacity="0.58"/>

            <!-- 眼内黑洞事件视界与光子环 -->
            <g clip-path="url(#bhEyeClip)">
              <circle cx="500" cy="245" r="146" fill="url(#bhHalo)"/>
              <!-- 旋转吸积星环 -->
              <g class="bh-accretion" transform="translate(500,245)">
                <circle r="102" fill="none" stroke="#9fd3ff" stroke-width="1.6" stroke-dasharray="28 14 8 18" opacity="0.72"/>
                <circle r="84" fill="none" stroke="#fff3d6" stroke-width="2.1" stroke-dasharray="44 16 12 10" opacity="0.88"/>
                <circle r="69" fill="none" stroke="#6ea8ec" stroke-width="1.2" stroke-dasharray="14 8" opacity="0.75"/>
              </g>
              <!-- 绝对漆黑的奇点瞳孔 + 锐利光子边缘 -->
              <circle class="bh-pupil" cx="500" cy="245" r="64" fill="url(#bhCore)"/>
              <circle cx="500" cy="245" r="65" fill="none" stroke="#eaf6ff" stroke-width="2" opacity="0.92"/>
              <!-- 奇点深处一丝极寒的高维竖光裂隙 -->
              <ellipse class="bh-slit" cx="500" cy="245" rx="3.4" ry="38" fill="#e6f4ff" opacity="0.92"/>
              <line x1="360" y1="245" x2="640" y2="245" stroke="url(#bhDisk)" stroke-width="1.8" opacity="0.85"/>
            </g>

            <!-- 眼角两枚锋利菱星 -->
            <path d="M222 245l6-3 6 3-6 3z M778 245l-6-3-6 3 6 3z" fill="#e6f4ff" opacity="0.9"/>
            <path d="M500 112l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#fff4d6" opacity="0.88"/>
          </g>
        </svg>

        <div class="vfx-caption-block is-cosmos">
          <span class="vfx-kicker">${esc(sideLabel)} · 封印全部特效</span>
          <div class="vfx-title is-whale">${titleChars(title)}</div>
          <div class="vfx-sub-rule"><i></i><b></b><i></i></div>
        </div>
      </div>
    `;
  }

  /* ==================== ⑧ 🌙 中二华丽：银紫孤月 + 细剑十字架自上而下斜插 ==================== */
  function buildMoonScene(sideLabel, title) {
    let stars = '';
    const coords = [
      [210,120,2.2],[270,210,1.4],[170,290,1.8],[320,90,1.6],[690,110,2.0],
      [770,190,1.5],[740,310,2.2],[640,360,1.4],[290,370,1.8],[810,270,1.3]
    ];
    coords.forEach(([x, y, r], i) => {
      stars += `<path class="mn-star" d="M${x} ${y - r * 3}l${r} ${r * 2} ${r * 2} ${r}-${r * 2} ${r}-${r} ${r * 2}-${r}-${r * 2}-${r * 2}-${r} ${r * 2}-${r}z" style="--sd:${(i * 0.08).toFixed(2)}s"/>`;
    });
    return `
      <div class="vfx-backdrop vfx-bg-moon"></div>
      <div class="vfx-moon-wrap">
        <svg class="vfx-moon-svg" viewBox="0 0 1000 520" preserveAspectRatio="xMidYMid meet">
          <defs>
            <radialGradient id="mnGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#c9b4ff" stop-opacity="0.34"/>
              <stop offset="56%" stop-color="#7556c2" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="#0b0818" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="mnMoonGrad" x1="20%" y1="10%" x2="80%" y2="90%">
              <stop offset="0%" stop-color="#fffbff"/>
              <stop offset="46%" stop-color="#dfd2ff"/>
              <stop offset="100%" stop-color="#967ee0"/>
            </linearGradient>
            <linearGradient id="mnBlade" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fff8e8"/>
              <stop offset="35%" stop-color="#f2eaff"/>
              <stop offset="76%" stop-color="#b6a0f5"/>
              <stop offset="100%" stop-color="#ffffff"/>
            </linearGradient>
            <linearGradient id="mnGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fff6d4"/>
              <stop offset="50%" stop-color="#e5c176"/>
              <stop offset="100%" stop-color="#a8803c"/>
            </linearGradient>
            <mask id="mnCrescentMask">
              <rect width="1000" height="520" fill="black"/>
              <circle cx="500" cy="245" r="118" fill="white"/>
              <circle cx="556" cy="212" r="98" fill="black"/>
            </mask>
          </defs>

          <!-- 哥特星盘暗环与月晕 -->
          <circle cx="500" cy="245" r="210" fill="url(#mnGlow)"/>
          <g class="mn-circle-ring" transform="translate(500,245)">
            <circle r="168" fill="none" stroke="#c8b6ff" stroke-width="1" stroke-dasharray="6 10" opacity="0.45"/>
            <circle r="144" fill="none" stroke="#e5c176" stroke-width="0.7" opacity="0.35"/>
          </g>
          <g class="mn-stars">${stars}</g>

          <!-- 银紫雕花弦月 -->
          <g class="mn-crescent-group">
            <circle cx="500" cy="245" r="118" fill="url(#mnMoonGrad)" mask="url(#mnCrescentMask)"/>
            <circle cx="500" cy="245" r="118" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.6" mask="url(#mnCrescentMask)"/>
          </g>

          <!-- 细剑十字架贯穿瞬间迸发的斜向斩光与星环 -->
          <g class="mn-impact" transform="translate(500,245)">
            <circle class="mn-shock" r="92" fill="none" stroke="#efe6ff" stroke-width="2.2"/>
            <line class="mn-slash-line" x1="-180" y1="90" x2="180" y2="-90" stroke="#fff7e2" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M0 -34l6 24 24 6-24 6-6 24-6-24-24-6 24-6z" fill="#fffaf0"/>
          </g>

          <!-- 精致细剑十字架（Rapier-Cross）：自右上向左下以 26° 斜插入月亮 -->
          <g transform="translate(500,245) rotate(26)">
            <g class="mn-rapier">
              <!-- 剑首宝石（Pommel） -->
              <polygon points="0,-212 8,-198 0,-184 -8,-198" fill="url(#mnGold)" stroke="#fff7dc" stroke-width="0.9"/>
              <circle cx="0" cy="-198" r="2.6" fill="#d4b8ff"/>
              <!-- 细长缠丝剑柄（Grip） -->
              <rect x="-3.4" y="-184" width="6.8" height="52" rx="3" fill="#2b2144" stroke="url(#mnGold)" stroke-width="1.2"/>
              <path d="M-3 -174 L3 -168 M-3 -162 L3 -156 M-3 -150 L3 -144" stroke="#e5c176" stroke-width="1" opacity="0.85"/>
              <!-- 华丽十字剑格（Ornate Crossguard + Twin Quillons） -->
              <path d="M-76 -128 C-56 -136 -26 -132 -10 -128 L0 -138 L10 -128 C26 -132 56 -136 76 -128 C60 -122 36 -119 12 -121 L0 -111 L-12 -121 C-36 -119 -60 -122 -76 -128 Z"
                    fill="url(#mnGold)" stroke="#fff8e0" stroke-width="1"/>
              <!-- 剑格两侧蕾丝护手环与尖刺 -->
              <path d="M-46 -128 C-34 -144 -18 -144 -9 -130 M46 -128 C34 -144 18 -144 9 -130" fill="none" stroke="#f0d594" stroke-width="1.3"/>
              <polygon points="0,-134 7,-125 0,-116 -7,-125" fill="#d9c2ff" stroke="#fff8e0" stroke-width="0.9"/>
              <circle cx="-76" cy="-128" r="2.8" fill="#fff6d4"/>
              <circle cx="76" cy="-128" r="2.8" fill="#fff6d4"/>
              <!-- 极细锐利的双刃细剑身（Slender Tapered Rapier Blade + 血槽星光） -->
              <polygon points="-7.5,-114 7.5,-114 2.4,126 0,192 -2.4,126" fill="url(#mnBlade)" stroke="#ffffff" stroke-width="0.8"/>
              <line x1="0" y1="-108" x2="0" y2="165" stroke="#7c5fd4" stroke-width="1.3" opacity="0.72"/>
              <line x1="0" y1="-108" x2="0" y2="148" stroke="#ffffff" stroke-width="0.65" opacity="0.95"/>
            </g>
          </g>
        </svg>

        <div class="vfx-caption-block is-moon">
          <span class="vfx-kicker">${esc(sideLabel)} · 终末弃牌裁决</span>
          <div class="vfx-title is-moon">${titleChars(title)}</div>
          <div class="vfx-sub-rule"><i></i><b></b><i></i></div>
        </div>
      </div>
    `;
  }

  /* ==================== ②~⑦ 6 张日系和纸绘卷书签切镜 ==================== */
  function buildScrollScene(type, side, sideLabel, title) {
    const m = CardArt.meta(type);
    const subMap = {
      '☂': '原始平局 · 净泉重抽双方手牌',
      '☘️': '彩卡共鸣 · 本回合总点数 +1',
      '༄': '清风拂桌 · 削减对方本回合点数',
      '🌈': '晴空逆转 · 落后改判为平局',
      '☕️': '特调护手 · 败局依然稳稳回手',
      '☀️': title === '余晖' ? '余晖共鸣 · 额外从牌堆抽牌' : '朝晖前路 · 结算额外从牌堆抽牌',
    };
    let motifExtra = '';
    if (type === '☂') {
      /* 细雨落下再回溯倒流 */
      let lines = '';
      for (let i = 0; i < 16; i++) {
        const x = 6 + i * 6;
        lines += `<i class="vs-raindrop" style="left:${x}%;--rd:${((i % 5) * 0.06).toFixed(2)}s;--rh:${(22 + (i % 4) * 9)}px"></i>`;
      }
      motifExtra = `<div class="vs-rain-layer">${lines}</div>`;
    } else if (type === '🌈') {
      motifExtra = `
        <svg class="vs-rainbow-arc" viewBox="0 0 600 180" preserveAspectRatio="none">
          <path d="M20 170 Q300 -10 580 170" fill="none" stroke="#e4806e" stroke-width="5" opacity="0.48"/>
          <path d="M40 170 Q300 8 560 170" fill="none" stroke="#e8b85a" stroke-width="5" opacity="0.46"/>
          <path d="M60 170 Q300 26 540 170" fill="none" stroke="#6db87f" stroke-width="5" opacity="0.46"/>
          <path d="M80 170 Q300 44 520 170" fill="none" stroke="#5b9bd6" stroke-width="5" opacity="0.46"/>
          <path d="M100 170 Q300 62 500 170" fill="none" stroke="#9b82d6" stroke-width="5" opacity="0.44"/>
        </svg>`;
    } else if (type === '☘️') {
      motifExtra = `
        <div class="vs-petals">
          <span style="--px:14%;--pd:0s"></span>
          <span style="--px:28%;--pd:.12s"></span>
          <span style="--px:74%;--pd:.08s"></span>
          <span style="--px:86%;--pd:.18s"></span>
        </div>`;
    } else if (type === '༄') {
      motifExtra = `
        <svg class="vs-wind-lines" viewBox="0 0 700 160" preserveAspectRatio="none">
          <path d="M-40 52 C140 20 320 82 540 42 C610 29 660 52 720 40" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M-20 108 C180 86 380 132 620 96 C665 89 695 104 740 94" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>
        </svg>`;
    } else if (type === '☕️') {
      motifExtra = `
        <svg class="vs-steam" viewBox="0 0 220 160">
          <path d="M76 142 C60 108 92 80 76 42" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M110 146 C92 104 128 74 110 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M144 142 C130 108 158 82 144 46" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>`;
    } else if (type === '☀️') {
      motifExtra = `<div class="vs-sunburst"></div>`;
    }

    return `
      <div class="vfx-backdrop vfx-bg-washi"></div>
      <div class="vfx-scroll s-${m.key} ${side === 'ai' ? 'is-opp' : 'is-me'} k-${m.key}">
        <div class="vs-band-top"></div>
        ${motifExtra}
        <div class="vs-inner">
          <div class="vs-emblem-ring s-${m.key}">
            ${CardArt.cardEmblemSvg(type, '彩')}
          </div>
          <div class="vs-text">
            <span class="vs-kicker">${esc(sideLabel)} · ${esc(m.title)}彩卡</span>
            <div class="vs-title">${titleChars(title)}</div>
            <span class="vs-desc">${esc(subMap[type] || '')}</span>
          </div>
        </div>
        <div class="vs-band-bot"></div>
      </div>
    `;
  }

  /* ==================== B 融合：牌桌实地演武（作用于卡槽/手牌/桌面） ==================== */
  function triggerTableField(type, side) {
    const field = document.getElementById('tableFieldFx');
    const arena = document.getElementById('battleArena');
    const targetSlots = document.querySelectorAll(side === 'me' ? '#aiSlots .slot.on' : '#meSlots .slot.on');
    const selfSlots = document.querySelectorAll(side === 'me' ? '#meSlots .slot.on' : '#aiSlots .slot.on');
    const allSlots = document.querySelectorAll('#aiSlots .slot.on, #meSlots .slot.on');

    if (type === '🐋') {
      /* 星海黑洞引力波锁住对方两张卡槽 */
      targetSlots.forEach((s) => s.classList.add('fx-slot-seal'));
      if (field) {
        field.className = 'dc-field-fx on is-whale ' + (side === 'me' ? 'to-ai' : 'to-me');
        field.innerHTML = '<div class="ff-bh-ring"></div><div class="ff-bh-ring r2"></div>';
      }
      if (side === 'ai') {
        const hand = document.getElementById('meHand');
        if (hand) hand.classList.add('sealed');
      }
      if (arena) { arena.classList.add('fx-shake-heavy'); }
    } else if (type === '🌙') {
      /* 细剑斜斩光痕划过目标手牌区 */
      if (field) {
        field.className = 'dc-field-fx on is-moon ' + (side === 'me' ? 'to-ai' : 'to-me');
        field.innerHTML = '<div class="ff-moon-slash"></div>';
      }
      TIMERS.push(setTimeout(() => {
        if (arena) arena.classList.add('shake');
        const targetZone = document.getElementById(side === 'me' ? 'oppZone' : 'meHand');
        if (targetZone) targetZone.classList.add(side === 'me' ? 'fx-opp-hit' : 'fx-hand-hit');
      }, 540));
    } else if (type === '☂') {
      allSlots.forEach((s) => s.classList.add('fx-slot-rain'));
      if (field) {
        field.className = 'dc-field-fx on is-umb';
        field.innerHTML = '<div class="ff-ripple"></div><div class="ff-ripple r2"></div>';
      }
    } else if (type === '☘️') {
      selfSlots.forEach((s) => s.classList.add('fx-slot-boost'));
      if (field) {
        field.className = 'dc-field-fx on is-clover ' + (side === 'me' ? 'to-me' : 'to-ai');
        field.innerHTML = '<span class="ff-float-num is-plus">+1</span>';
      }
    } else if (type === '༄') {
      targetSlots.forEach((s) => s.classList.add('fx-slot-wind'));
      if (field) {
        field.className = 'dc-field-fx on is-wind ' + (side === 'me' ? 'to-ai' : 'to-me');
        field.innerHTML = '<div class="ff-wind-sweep"></div>';
      }
    } else if (type === '🌈') {
      allSlots.forEach((s) => s.classList.add('fx-slot-rainbow'));
      if (field) {
        field.className = 'dc-field-fx on is-rainbow';
        field.innerHTML = '<div class="ff-rainbow-wash"></div>';
      }
    } else if (type === '☕️') {
      selfSlots.forEach((s) => s.classList.add('fx-slot-coffee'));
      if (field) {
        field.className = 'dc-field-fx on is-coffee ' + (side === 'me' ? 'to-me' : 'to-ai');
        field.innerHTML = '<div class="ff-coffee-halo"></div>';
      }
    } else if (type === '☀️') {
      selfSlots.forEach((s) => s.classList.add('fx-slot-sun'));
      if (field) {
        field.className = 'dc-field-fx on is-sun ' + (side === 'me' ? 'to-me' : 'to-ai');
        field.innerHTML = '<div class="ff-sun-beam"></div>';
      }
    }
  }

  /* ==================== 七原罪 · 暗黑塔罗切镜（简洁、高区分度、强压迫感） ==================== */
  const SIN_VFX_META = {
    pride:    { type: '傲慢', roman: 'I · SUPERBIA',  tag: '傲慢裁夺', desc: '反夺对方手牌最高点之牌', badge: '反夺', tone: 'pride' },
    greed:    { type: '贪婪', roman: 'II · AVARITIA', tag: '贪婪固守', desc: '本回合重置仅对自身无效', badge: '锁盘', tone: 'greed' },
    lust:     { type: '纵欲', roman: 'III · LUXURIA', tag: '纵欲攫取', desc: '平局强夺对方最高点出牌', badge: '夺牌', tone: 'lust' },
    envy:     { type: '嫉妒', roman: 'IV · INVIDIA',  tag: '嫉妒反噬', desc: '遭削点反击 · 对方总点 −7', badge: '−7',   tone: 'envy' },
    gluttony: { type: '暴食', roman: 'V · GULA',      tag: '暴食吞噬', desc: '吞噬增益 · 自身总点 +7',   badge: '+7',   tone: 'gluttony' },
    wrath:    { type: '愤怒', roman: 'VI · IRA',      tag: '愤怒燃刃', desc: '进入[暴怒] 2 回合 · 总点 +2', badge: '暴怒', tone: 'wrath' },
    sloth:    { type: '懒惰', roman: 'VII · ACEDIA',  tag: '懒惰沉锚', desc: '对方陷入[怠惰] 2 回合 · 禁获牌', badge: '怠惰', tone: 'sloth' },
  };

  function buildSinScene(sinFx) {
    const sm = SIN_VFX_META[sinFx.sinKey] || SIN_VFX_META.pride;
    const emblem = (window.CardArt && CardArt.cardEmblemSvg) ? CardArt.cardEmblemSvg(sm.type, '罪') : '';
    const detail = sinFx.detail || sm.desc;
    const kickerPrefix = sinFx.side === 'me' ? '我方破戒 · ORIGINAL SIN' : 'THE SEVEN DEADLY SINS';
    return `
      <div class="vfx-backdrop vfx-bg-sin is-${sm.tone}"></div>
      <div class="vfx-sin-card is-${sm.tone}${sinFx.side === 'me' ? ' is-me-sin' : ''}">
        <span class="vsin-corner tl"></span>
        <span class="vsin-corner tr"></span>
        <span class="vsin-corner bl"></span>
        <span class="vsin-corner br"></span>
        <div class="vsin-slash" aria-hidden="true"></div>
        <div class="vsin-inner">
          <div class="vsin-emblem-wrap">
            <span class="vsin-ring"></span>
            ${emblem}
          </div>
          <div class="vsin-copy">
            <span class="vsin-kicker">${kickerPrefix} · ${esc(sm.roman)}</span>
            <div class="vsin-title-row">
              <div class="vsin-title">${titleChars(sm.type)}</div>
              <span class="vsin-badge">${esc(sm.badge)}</span>
            </div>
            <span class="vsin-desc">${esc(detail)}</span>
          </div>
        </div>
      </div>
    `;
  }

  function triggerSinField(sinFx) {
    const sm = SIN_VFX_META[sinFx.sinKey] || SIN_VFX_META.pride;
    const field = document.getElementById('tableFieldFx');
    const arena = document.getElementById('battleArena');
    const aiSlots = document.querySelectorAll('#aiSlots .slot.on');
    aiSlots.forEach((s) => s.classList.add('fx-slot-sin'));
    if (arena) arena.classList.add('fx-shake-heavy', 'fx-sin-vignette');
    if (field) {
      field.className = 'dc-field-fx on is-sin is-sin-' + sm.tone;
      field.innerHTML = '<div class="ff-sin-pulse"></div><span class="ff-sin-tag">' + esc(sm.type + ' · ' + sm.badge) + '</span>';
    }
    if (sm.tone === 'pride' || sm.tone === 'lust' || sm.tone === 'sloth' || sm.tone === 'envy') {
      const hand = document.getElementById('meHand');
      if (hand) hand.classList.add('fx-hand-hit');
    }
  }

  /* 主入口：支持 彩卡单段 / 罪牌单段 / 彩卡 + 罪牌二段接力演出（罪牌严格在彩卡后播放），返回总时长(ms) */
  function play(list, playSfxFn, sinFx) {
    clear();
    const top = pickTopSkill(list);
    const hasSin = !!(sinFx && sinFx.sinKey);
    if ((!top || !top.type) && !hasSin) return 0;

    const runSinStage = () => {
      const stage = document.getElementById('vfxStage');
      const sinDur = 1480;
      if (stage) {
        stage.innerHTML = buildSinScene(sinFx);
        stage.className = 'vfx-stage k-sin s-ai';
        requestAnimationFrame(() => { stage.classList.add('on'); });
      }
      triggerSinField(sinFx);
      if (typeof playSfxFn === 'function') {
        playSfxFn('sin', sinFx.sinKey);
      }
      TIMERS.push(setTimeout(() => {
        if (stage) stage.classList.add('out');
      }, sinDur - 300));
      TIMERS.push(setTimeout(() => {
        clear();
      }, sinDur));
      return sinDur;
    };

    /* 仅罪牌触发 */
    if (!top || !top.type) {
      return runSinStage();
    }

    const stage = document.getElementById('vfxStage');
    const side = top.side === 'ai' ? 'ai' : 'me';
    const sideLabel = side === 'ai' ? '对方发动' : '我方发动';
    const title = top.name || (typeof SKILL !== 'undefined' && SKILL[top.type]) || '';
    const dur1 = durationOf(top.type);

    /* 第一段：彩卡切镜 + 牌桌演武 */
    if (stage) {
      let html = '';
      let kindCls = '';
      if (top.type === '🐋') {
        html = buildWhaleScene(sideLabel, title);
        kindCls = 'k-whale';
      } else if (top.type === '🌙') {
        html = buildMoonScene(sideLabel, title);
        kindCls = 'k-moon';
      } else {
        html = buildScrollScene(top.type, side, sideLabel, title);
        kindCls = 'k-scroll';
      }
      stage.innerHTML = html;
      stage.className = 'vfx-stage ' + kindCls + ' s-' + side;
      requestAnimationFrame(() => {
        stage.classList.add('on');
      });
    }
    triggerTableField(top.type, side);

    if (typeof playSfxFn === 'function') {
      const heavyMap = { '🐋': 'whale', '☂': 'umb', '🌈': 'rainbow', '🌙': 'moon' };
      if (heavyMap[top.type]) playSfxFn('heavy', heavyMap[top.type]);
      else playSfxFn('skill');
    }

    if (!hasSin) {
      TIMERS.push(setTimeout(() => { if (stage) stage.classList.add('out'); }, dur1 - 320));
      TIMERS.push(setTimeout(() => { clear(); }, dur1));
      return dur1;
    }

    /* 二段接力：先让第一段彩卡完整收束，间隔 80ms 后无缝切入第二段「罪牌」暗黑切镜！ */
    const sinStartAt = dur1 - 120;
    const sinDur = 1480;
    TIMERS.push(setTimeout(() => { if (stage) stage.classList.add('out'); }, Math.max(200, dur1 - 360)));
    TIMERS.push(setTimeout(() => {
      if (stage) { stage.className = 'vfx-stage'; stage.innerHTML = ''; }
      runSinStage();
    }, sinStartAt));

    return sinStartAt + sinDur;
  }

  return { PRIORITY, SIN_VFX_META, pickTopSkill, durationOf, play, clear };
})();
