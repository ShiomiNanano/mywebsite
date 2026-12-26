/* ============================================================================
   个人章 · 塔罗牌手绘矢量插画与星盘星球图谱 (tarot-art.js)
   为 7 位角色绘制各自专属的新艺术运动 / 塔罗牌风格 SVG 牌面 + 中央多环星球
   ============================================================================ */
window.TarotArt = (function () {
  'use strict';

  const META = {
    Lutsuki: { roman: 'I',   en: 'THE CRESCENT', title: '皎月', accent: '#9380cd' },
    Inori:   { roman: 'II',  en: 'THE ZEPHYR',   title: '惠风', accent: '#47a9a0' },
    Aoba:    { roman: 'III', en: 'THE CLOVER',   title: '幸叶', accent: '#5aa867' },
    Noah:    { roman: 'IV',  en: 'THE SUN',      title: '朝晖', accent: '#d8574f' },
    Kaede:   { roman: 'V',   en: 'THE RAIN',     title: '泉雨', accent: '#5586d1' },
    Akine:   { roman: 'VI',  en: 'THE IRIS',     title: '虹尾', accent: '#d4b64c' },
    yuu:     { roman: 'VII', en: 'THE CHALICE',  title: '温杯', accent: '#dd8f3d' },
  };

  const EMBLEM_ORDER = ['Lutsuki', 'Inori', 'Aoba', 'Noah', 'Kaede', 'Akine', 'yuu'];

  function resolveKey(slug, idx, name, mark) {
    const s = String(slug || '').trim();
    if (META[s]) return s;
    const sl = s.toLowerCase();
    for (const k of EMBLEM_ORDER) {
      if (k.toLowerCase() === sl) return k;
    }
    // 优先按角色正式姓名精准匹配，避免被测试/自定义 mark 覆盖
    const n = String(name || '');
    if (/琉玥|月宫/.test(n)) return 'Lutsuki';
    if (/伊祈|白波/.test(n)) return 'Inori';
    if (/青葉|青叶|朝仓/.test(n)) return 'Aoba';
    if (/诺艾|桐谷/.test(n) || sl === 'noelle') return 'Noah';
    if (/朔枫|冷泉/.test(n)) return 'Kaede';
    if (/曉音|晓音|羽生/.test(n)) return 'Akine';
    if (/桐悠|神代/.test(n) || sl === 'kiyu') return 'yuu';
    // 其次按角色符号匹配
    const m = String(mark || '');
    if (m.includes('☾')) return 'Lutsuki';
    if (m.includes('༄')) return 'Inori';
    if (m.includes('☘')) return 'Aoba';
    if (m.includes('☀')) return 'Noah';
    if (m.includes('☂')) return 'Kaede';
    if (m.includes('🌈')) return 'Akine';
    if (m.includes('☕')) return 'yuu';
    return typeof idx === 'number' && idx >= 0 ? (EMBLEM_ORDER[idx % EMBLEM_ORDER.length] || 'Lutsuki') : '';
  }

  function meta(slug, idx, name, mark) {
    const key = resolveKey(slug, -1, name, mark);
    if (key && META[key]) return META[key];
    const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    return { roman: romans[idx] || '★', en: 'ARCANA', title: '星辰', accent: '#9380cd' };
  }

  /* ---------- 深空宇宙星盘全幅背景 SVG（鲸鱼座星图、多层次闪烁繁星、偶现流星、黄道刻度环） ---------- */
  function astrolabeBg() {
    let ticks = '';
    for (let i = 0; i < 72; i++) {
      const a = (i * 5) * Math.PI / 180;
      const major = i % 6 === 0;
      const r1 = major ? 268 : 276;
      const r2 = 286;
      const x1 = (600 + Math.cos(a) * r1).toFixed(1);
      const y1 = (320 + Math.sin(a) * r1).toFixed(1);
      const x2 = (600 + Math.cos(a) * r2).toFixed(1);
      const y2 = (320 + Math.sin(a) * r2).toFixed(1);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${major ? 1.15 : 0.55}" opacity="${major ? 0.34 : 0.15}"/>`;
    }
    // 96 颗多层次深空闪烁繁星（微尘星点 + 中星 + 十字亮星芒，6 组错峰节奏）
    const palette = ['#ffffff', '#dbe9ff', '#f7e4b6', '#c5dfff', '#eef4ff', '#ffe9c8'];
    const twClasses = ['star-twinkle', 'star-twinkle d1', 'star-twinkle d2', 'star-twinkle d3', 'star-twinkle d4', 'star-twinkle d5'];
    let stars = '';
    for (let i = 0; i < 96; i++) {
      const sx = (((i * 223 + 47) % 1164) + 18).toFixed(1);
      const sy = (((i * 137 + 29) % 604) + 18).toFixed(1);
      const col = palette[i % palette.length];
      const cls = twClasses[i % twClasses.length];
      if (i % 11 === 0) {
        // 闪烁十字星芒 + 柔光晕
        const sz = (i % 22 === 0) ? 5.2 : 3.6;
        const inner = (sz * 0.28).toFixed(2);
        stars += `<g class="${cls}">
          <circle cx="${sx}" cy="${sy}" r="${(sz * 1.4).toFixed(1)}" fill="${col}" opacity="0.16"/>
          <path d="M${sx} ${(Number(sy) - sz).toFixed(1)} L${(Number(sx) + Number(inner)).toFixed(1)} ${(Number(sy) - Number(inner)).toFixed(1)} L${(Number(sx) + sz).toFixed(1)} ${sy} L${(Number(sx) + Number(inner)).toFixed(1)} ${(Number(sy) + Number(inner)).toFixed(1)} L${sx} ${(Number(sy) + sz).toFixed(1)} L${(Number(sx) - Number(inner)).toFixed(1)} ${(Number(sy) + Number(inner)).toFixed(1)} L${(Number(sx) - sz).toFixed(1)} ${sy} L${(Number(sx) - Number(inner)).toFixed(1)} ${(Number(sy) - Number(inner)).toFixed(1)} Z" fill="${col}"/>
        </g>`;
      } else {
        const r = (i % 5 === 0 ? 1.65 : (i % 2 === 0 ? 1.15 : 0.72)).toFixed(2);
        const op = (0.38 + (i % 5) * 0.14).toFixed(2);
        stars += `<circle class="${cls}" cx="${sx}" cy="${sy}" r="${r}" fill="${col}" opacity="${op}"/>`;
      }
    }

    // 鲸鱼座主星坐标节点（以星盘正中 600,320 为腹心铺展，纯星点与星连线，不画鲸鱼轮廓与文字）
    const cetusNodes = [
      [210, 330, 2.6, true],  // 吻尖
      [298, 224, 3.0, true],  // 额顶
      [354, 286, 2.0, false], // 鲸目
      [458, 178, 2.7, true],  // 背脊前峰
      [622, 168, 3.1, true],  // 背脊主星
      [770, 232, 2.2, false], // 背脊后倾
      [388, 396, 2.2, false], // 腹前弧
      [536, 444, 2.4, false], // 腹中弧
      [474, 514, 2.6, true],  // 胸鳍尖
      [748, 378, 2.1, false], // 腹后收束
      [858, 316, 2.6, true],  // 尾柄
      [972, 212, 3.0, true],  // 上尾叶尖
      [998, 398, 2.7, true],  // 下尾叶尖
    ];
    const cetusStarsSvg = cetusNodes.map(([x, y, r, major], idx) => {
      const cls = twClasses[(idx + 1) % twClasses.length];
      return major
        ? `<g class="${cls}">
             <circle cx="${x}" cy="${y}" r="${(r * 3.2).toFixed(1)}" fill="#9fd2ff" opacity="0.18"/>
             <circle cx="${x}" cy="${y}" r="${r}" fill="#fff7e2"/>
             <path d="M${x} ${(y - r * 2.6).toFixed(1)} L${x} ${(y + r * 2.6).toFixed(1)} M${(x - r * 2.6).toFixed(1)} ${y} L${(x + r * 2.6).toFixed(1)} ${y}" stroke="#eaf4ff" stroke-width="0.7" opacity="0.75"/>
           </g>`
        : `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="#dcecff" opacity="0.92"/>`;
    }).join('');

    return `
      <svg class="astrolabe-svg" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="astro-neb-a" cx="22%" cy="24%" r="48%">
            <stop offset="0%" stop-color="#5d84d6" stop-opacity="0.24"/>
            <stop offset="52%" stop-color="#2e4484" stop-opacity="0.09"/>
            <stop offset="100%" stop-color="#070b17" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="astro-neb-b" cx="78%" cy="74%" r="46%">
            <stop offset="0%" stop-color="#9e74b8" stop-opacity="0.20"/>
            <stop offset="55%" stop-color="#39527e" stop-opacity="0.08"/>
            <stop offset="100%" stop-color="#070b17" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="meteor-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
            <stop offset="70%" stop-color="#d8ecff" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#fff8e6" stop-opacity="0.95"/>
          </linearGradient>
        </defs>

        <!-- 深空星云薄雾 -->
        <rect x="0" y="0" width="1200" height="640" fill="url(#astro-neb-a)"/>
        <rect x="0" y="0" width="1200" height="640" fill="url(#astro-neb-b)"/>

        <!-- 96 颗闪烁繁星与星芒 -->
        <g>${stars}</g>

        <!-- 偶现深空流星 -->
        <g class="astro-meteor m1">
          <line x1="0" y1="0" x2="72" y2="26" stroke="url(#meteor-grad)" stroke-width="1.3" stroke-linecap="round"/>
          <circle cx="72" cy="26" r="1.8" fill="#fffaf0"/>
        </g>
        <g class="astro-meteor m2">
          <line x1="0" y1="0" x2="58" y2="22" stroke="url(#meteor-grad)" stroke-width="1.1" stroke-linecap="round"/>
          <circle cx="58" cy="22" r="1.5" fill="#e6f2ff"/>
        </g>

        <!-- 中央背景鲸座星图（仅星点与连线，铺展于中央星球背后） -->
        <g class="constellation-whale">
          <g fill="none" stroke="rgba(206, 228, 255, 0.44)" stroke-width="0.95" stroke-linejoin="round">
            <polyline points="210,330 298,224 458,178 622,168 770,232 858,316 972,212"/>
            <polyline points="210,330 388,396 536,444 748,378 858,316 998,398"/>
            <polyline points="210,330 354,286 298,224"/>
            <polyline points="388,396 474,514 536,444"/>
          </g>
          <g fill="none" stroke="rgba(196, 220, 255, 0.24)" stroke-width="0.75" stroke-dasharray="3 4">
            <line x1="354" y1="286" x2="388" y2="396"/>
            <line x1="354" y1="286" x2="458" y2="178"/>
            <line x1="622" y1="168" x2="536" y2="444"/>
            <line x1="770" y1="232" x2="748" y2="378"/>
          </g>
          ${cetusStarsSvg}
        </g>

        <g style="color:#e2ca98">
          <!-- 轨道椭圆投影 -->
          <ellipse cx="600" cy="320" rx="455" ry="174" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="5 7" opacity="0.30"/>
          <ellipse cx="600" cy="320" rx="420" ry="156" fill="none" stroke="currentColor" stroke-width="0.7" opacity="0.18"/>
          <ellipse cx="600" cy="320" rx="255" ry="96" fill="none" stroke="currentColor" stroke-width="0.8" stroke-dasharray="3 6" opacity="0.22"/>

          <!-- 缓慢旋转的天体刻度环 -->
          <g class="astrolabe-rot">
            <circle cx="600" cy="320" r="286" fill="none" stroke="currentColor" stroke-width="0.7" opacity="0.20"/>
            ${ticks}
          </g>
          <g class="astrolabe-rot-rev">
            <circle cx="600" cy="320" r="205" fill="none" stroke="currentColor" stroke-width="0.6" stroke-dasharray="2 9" opacity="0.22"/>
          </g>

          <!-- 十字星盘经纬线 -->
          <line x1="80" y1="320" x2="1120" y2="320" stroke="currentColor" stroke-width="0.55" opacity="0.12"/>
          <line x1="600" y1="30" x2="600" y2="610" stroke="currentColor" stroke-width="0.55" opacity="0.12"/>
        </g>
      </svg>
    `;
  }

  /* ---------- 中央高精度多环秘境星球 SVG（？ ？ ？ ？ · NanaNo） ---------- */
  function planetSvg(uid) {
    const id = 'pl-' + (uid || 'main');
    return `
      <svg class="planet-svg-art" viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <radialGradient id="${id}-aura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#c8d6f0" stop-opacity="0.34"/>
            <stop offset="52%" stop-color="#8b7ec8" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#8b7ec8" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="${id}-body" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stop-color="#4e5d75"/>
            <stop offset="22%" stop-color="#273144"/>
            <stop offset="56%" stop-color="#141a26"/>
            <stop offset="86%" stop-color="#0a0e16"/>
            <stop offset="100%" stop-color="#29364f"/>
          </radialGradient>
          <radialGradient id="${id}-rim" cx="28%" cy="24%" r="72%">
            <stop offset="68%" stop-color="#ffffff" stop-opacity="0"/>
            <stop offset="90%" stop-color="#dce7fa" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.62"/>
          </radialGradient>
          <linearGradient id="${id}-ring" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#b8c9e6" stop-opacity="0.18"/>
            <stop offset="25%" stop-color="#eef4ff" stop-opacity="0.82"/>
            <stop offset="50%" stop-color="#e3c891" stop-opacity="0.92"/>
            <stop offset="78%" stop-color="#c9d9f5" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#b8c9e6" stop-opacity="0.15"/>
          </linearGradient>
          <clipPath id="${id}-clip">
            <circle cx="120" cy="120" r="64"/>
          </clipPath>
          <clipPath id="${id}-ring-back">
            <rect x="0" y="0" width="240" height="120"/>
          </clipPath>
          <clipPath id="${id}-ring-front">
            <rect x="0" y="120" width="240" height="120"/>
          </clipPath>
        </defs>

        <!-- 外层星云大气光晕 -->
        <circle cx="120" cy="120" r="108" fill="url(#${id}-aura)"/>

        <!-- 星环（后半弧：位于球体背后） -->
        <g transform="rotate(-16 120 120)" clip-path="url(#${id}-ring-back)">
          <ellipse cx="120" cy="120" rx="112" ry="30" fill="none" stroke="url(#${id}-ring)" stroke-width="9" opacity="0.34"/>
          <ellipse cx="120" cy="120" rx="102" ry="26" fill="none" stroke="url(#${id}-ring)" stroke-width="2.4" opacity="0.75"/>
          <ellipse cx="120" cy="120" rx="90" ry="22" fill="none" stroke="#e6eefc" stroke-width="1" stroke-dasharray="4 5" opacity="0.48"/>
        </g>

        <!-- 星球本体 -->
        <circle cx="120" cy="120" r="64" fill="url(#${id}-body)"/>

        <!-- 球面缓慢流动的大气云带 + 细密星盘经纬与陨石微光 -->
        <g clip-path="url(#${id}-clip)">
          <g class="planet-cloud-band" opacity="0.48">
            <path d="M20 94 Q80 78 140 92 T250 86" fill="none" stroke="#b9ccef" stroke-width="9" stroke-linecap="round" opacity="0.28"/>
            <path d="M10 116 Q90 132 160 114 T260 124" fill="none" stroke="#9e8fd8" stroke-width="13" stroke-linecap="round" opacity="0.32"/>
            <path d="M18 144 Q88 134 156 146 T255 138" fill="none" stroke="#e2c896" stroke-width="6.5" stroke-linecap="round" opacity="0.26"/>
            <circle cx="96" cy="102" r="7" fill="#c9dbfa" opacity="0.12"/>
            <circle cx="136" cy="136" r="11" fill="#8b7ec8" opacity="0.14"/>
          </g>
          <!-- 细微经纬星盘暗纹 -->
          <ellipse cx="120" cy="120" rx="34" ry="64" fill="none" stroke="#dce7fa" stroke-width="0.6" opacity="0.18"/>
          <ellipse cx="120" cy="120" rx="64" ry="24" fill="none" stroke="#dce7fa" stroke-width="0.6" opacity="0.18"/>
          <!-- 暗面弦月阴影 -->
          <circle cx="146" cy="136" r="62" fill="#05080f" opacity="0.46"/>
          <!-- 边缘菲涅尔星光 -->
          <circle cx="120" cy="120" r="64" fill="url(#${id}-rim)"/>
        </g>
        <circle cx="120" cy="120" r="64" fill="none" stroke="rgba(232,240,255,0.48)" stroke-width="1.1"/>

        <!-- 星环（前半弧：从球体前方优雅掠过） -->
        <g transform="rotate(-16 120 120)" clip-path="url(#${id}-ring-front)">
          <ellipse cx="120" cy="120" rx="112" ry="30" fill="none" stroke="url(#${id}-ring)" stroke-width="10" opacity="0.45"/>
          <ellipse cx="120" cy="120" rx="102" ry="26" fill="none" stroke="url(#${id}-ring)" stroke-width="2.8" opacity="0.95"/>
          <ellipse cx="120" cy="120" rx="90" ry="22" fill="none" stroke="#fff6e0" stroke-width="1.1" stroke-dasharray="3 6" opacity="0.68"/>
        </g>

        <!-- 伴行微光卫星与星芒 -->
        <g class="planet-moonlet">
          <circle cx="0" cy="0" r="3.4" fill="#fff7e2"/>
          <circle cx="0" cy="0" r="7" fill="#e6c88a" opacity="0.28"/>
        </g>
        <path class="star-twinkle" d="M44 58l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#eef4ff"/>
        <path class="star-twinkle d2" d="M196 176l2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4 6-2.4z" fill="#f0d7a0"/>
      </svg>
    `;
  }

  /* ---------- 7 张定制新艺术塔罗牌面插画 SVG（完全基于角色图标与诗句绘制） ---------- */
  function cardArtBody(slug, c) {
    switch (slug) {
      /* I. 月宫琉玥（☾）：哥特星拱 + 雕花新月 + 垂落星链 + 镜面夜潮 */
      case 'Lutsuki':
        return `
          <circle cx="70" cy="76" r="42" fill="${c}" opacity="0.13"/>
          <!-- 顶部垂落星链 -->
          <line x1="70" y1="16" x2="70" y2="42" stroke="${c}" stroke-width="1" opacity="0.7"/>
          <path d="M70 26l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5z" fill="${c}"/>
          <!-- 雕花新月 -->
          <path d="M84 48 A30 30 0 1 0 92 98 A23 23 0 1 1 84 48 Z" fill="${c}" opacity="0.92"/>
          <path d="M79 53 A25 25 0 1 0 85 93" fill="none" stroke="#fffdf8" stroke-width="1" opacity="0.55"/>
          <!-- 新月垂挂流苏星芒 -->
          <line x1="78" y1="98" x2="78" y2="122" stroke="${c}" stroke-width="0.9" stroke-dasharray="2 2"/>
          <path d="M78 119l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="${c}" opacity="0.95"/>
          <!-- 左右月相轨道 -->
          <circle cx="32" cy="74" r="3.5" fill="none" stroke="${c}" stroke-width="1.1"/>
          <circle cx="108" cy="74" r="3.5" fill="${c}" opacity="0.7"/>
          <path d="M36 44l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="${c}" opacity="0.75"/>
          <path d="M104 106l1.8 4.5 4.5 1.8-4.5 1.8-1.8 4.5-1.8-4.5-4.5-1.8 4.5-1.8z" fill="${c}" opacity="0.8"/>
          <!-- 底部折入夜色的海面波纹 -->
          <path d="M22 152 Q46 144 70 152 T118 152" fill="none" stroke="${c}" stroke-width="1.3" opacity="0.75"/>
          <path d="M30 162 Q50 156 70 162 T110 162" fill="none" stroke="${c}" stroke-width="1" opacity="0.48"/>
          <path d="M44 171 Q57 167 70 171 T96 171" fill="none" stroke="${c}" stroke-width="0.9" opacity="0.32"/>
        `;

      /* II. 白波伊祈（༄）：卷舒清风漩涡 + 玻璃风铃与短册 + 风向星盘 */
      case 'Inori':
        return `
          <circle cx="70" cy="86" r="40" fill="${c}" opacity="0.11"/>
          <!-- 顶部风铃挂绳与玻璃穹顶 -->
          <line x1="70" y1="16" x2="70" y2="34" stroke="${c}" stroke-width="1.2"/>
          <path d="M50 58 A20 20 0 0 1 90 58 C90 66 83 71 70 71 C57 71 50 66 50 58 Z" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="1.6"/>
          <path d="M56 50 A14 14 0 0 1 70 42" fill="none" stroke="#fffdf8" stroke-width="1.2" opacity="0.7"/>
          <circle cx="70" cy="64" r="3" fill="${c}"/>
          <!-- 随风轻摆的风铃纸签（短册） -->
          <line x1="70" y1="67" x2="75" y2="80" stroke="${c}" stroke-width="1"/>
          <path d="M68 80 L83 78 L88 118 L73 120 Z" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.3"/>
          <line x1="76" y1="88" x2="79" y2="110" stroke="${c}" stroke-width="0.9" opacity="0.7"/>
          <!-- 卷舒的长风与海浪丝带 -->
          <path d="M18 114 C36 96 52 104 62 114 C72 124 94 128 116 106 C122 100 116 90 107 94 C101 97 102 105 108 106" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M22 136 C44 124 68 144 94 134 C106 129 114 138 106 144 C101 148 95 144 97 139" fill="none" stroke="${c}" stroke-width="1.4" stroke-linecap="round" opacity="0.82"/>
          <path d="M28 158 C52 148 86 164 114 152" fill="none" stroke="${c}" stroke-width="1.1" stroke-linecap="round" opacity="0.55"/>
          <!-- 随风飞舞的微羽与星点 -->
          <path d="M32 62 Q40 54 46 60 Q39 66 32 62 Z" fill="${c}" opacity="0.65"/>
          <path d="M106 52l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="${c}" opacity="0.8"/>
        `;

      /* III. 朝仓青葉（☘️）：工笔三叶草纹章（三片心形嫩叶 + 细密叶脉 + 晨露与曲茎） */
      case 'Aoba':
        return `
          <circle cx="70" cy="86" r="44" fill="${c}" opacity="0.12"/>
          <circle cx="70" cy="86" r="36" fill="none" stroke="${c}" stroke-width="0.75" stroke-dasharray="2.5 4" opacity="0.52"/>
          <!-- 三片工笔对称心形三叶草叶片（0° / -115° / +115°） -->
          <g transform="translate(70,88)">
            <g>
              <path d="M0 0 C-15 -11 -21 -35 -5 -36 C-1 -36 0 -31 0 -29 C0 -31 1 -36 5 -36 C21 -35 15 -11 0 0 Z" fill="${c}" fill-opacity="0.30" stroke="${c}" stroke-width="1.55" stroke-linejoin="round"/>
              <path d="M0 -3 L0 -26 M0 -13 L-6 -19 M0 -13 L6 -19" fill="none" stroke="${c}" stroke-width="0.95" stroke-linecap="round" opacity="0.85"/>
            </g>
            <g transform="rotate(-115)">
              <path d="M0 0 C-15 -11 -21 -35 -5 -36 C-1 -36 0 -31 0 -29 C0 -31 1 -36 5 -36 C21 -35 15 -11 0 0 Z" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="1.55" stroke-linejoin="round"/>
              <path d="M0 -3 L0 -26 M0 -13 L-6 -19 M0 -13 L6 -19" fill="none" stroke="${c}" stroke-width="0.95" stroke-linecap="round" opacity="0.85"/>
            </g>
            <g transform="rotate(115)">
              <path d="M0 0 C-15 -11 -21 -35 -5 -36 C-1 -36 0 -31 0 -29 C0 -31 1 -36 5 -36 C21 -35 15 -11 0 0 Z" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="1.55" stroke-linejoin="round"/>
              <path d="M0 -3 L0 -26 M0 -13 L-6 -19 M0 -13 L6 -19" fill="none" stroke="${c}" stroke-width="0.95" stroke-linecap="round" opacity="0.85"/>
            </g>
            <circle cx="0" cy="0" r="4.2" fill="${c}"/>
            <circle cx="0" cy="0" r="1.8" fill="#fffdf8" opacity="0.72"/>
          </g>
          <!-- 优雅弯曲叶茎与晨露微叶 -->
          <path d="M70 92 C71 124 65 150 53 170" fill="none" stroke="${c}" stroke-width="1.85" stroke-linecap="round"/>
          <path d="M67 138 C79 131 92 134 94 142 C84 148 73 146 67 138 Z" fill="${c}" fill-opacity="0.34" stroke="${c}" stroke-width="1.2"/>
          <path d="M64 152 C52 146 41 149 39 156 C49 162 59 159 64 152 Z" fill="${c}" fill-opacity="0.24" stroke="${c}" stroke-width="1.1"/>
          <!-- 顶部露珠星芒与晨光微尘 -->
          <path d="M70 22l2.8 7 7 2.8-7 2.8-2.8 7-2.8-7-7-2.8 7-2.8z" fill="${c}"/>
          <circle cx="31" cy="54" r="2.2" fill="${c}" opacity="0.65"/>
          <circle cx="109" cy="54" r="2.2" fill="${c}" opacity="0.65"/>
          <circle cx="84" cy="118" r="1.8" fill="#fffdf8" stroke="${c}" stroke-width="0.9"/>
        `;

      /* IV. 桐谷诺艾（☀️）：经典塔罗太阳（16道火焰与直线光芒 + 晨曦行路） */
      case 'Noah': {
        let rays = '';
        for (let i = 0; i < 16; i++) {
          const deg = i * 22.5;
          const long = i % 2 === 0;
          rays += long
            ? `<polygon points="70,22 73,46 67,46" fill="${c}" opacity="0.88" transform="rotate(${deg} 70 78)"/>`
            : `<path d="M70 30 Q74 38 70 46" fill="none" stroke="${c}" stroke-width="1.5" opacity="0.72" transform="rotate(${deg} 70 78)"/>`;
        }
        return `
          <circle cx="70" cy="78" r="46" fill="${c}" opacity="0.11"/>
          ${rays}
          <circle cx="70" cy="78" r="22" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/>
          <circle cx="70" cy="78" r="14" fill="${c}" opacity="0.88"/>
          <circle cx="70" cy="78" r="7" fill="#fffdf8" opacity="0.45"/>
          <!-- 远方行进之路与晨曦地平线 -->
          <line x1="18" y1="142" x2="122" y2="142" stroke="${c}" stroke-width="1.2" opacity="0.7"/>
          <path d="M62 142 L34 174 M78 142 L106 174" stroke="${c}" stroke-width="1.3" opacity="0.75"/>
          <line x1="53" y1="154" x2="87" y2="154" stroke="${c}" stroke-width="0.9" opacity="0.45"/>
          <line x1="44" y1="165" x2="96" y2="165" stroke="${c}" stroke-width="0.9" opacity="0.35"/>
        `;
      }

      /* V. 冷泉朔枫（☂）：斜撑细骨和伞 + 星幕细雨 + 泉水涟漪 + 飘落枫叶 */
      case 'Kaede':
        return `
          <circle cx="70" cy="86" r="42" fill="${c}" opacity="0.11"/>
          <!-- 斜雨细丝 -->
          <g stroke="${c}" stroke-width="0.9" stroke-linecap="round" opacity="0.45">
            <line x1="30" y1="24" x2="24" y2="44"/><line x1="54" y1="18" x2="48" y2="38"/>
            <line x1="94" y1="22" x2="88" y2="42"/><line x1="112" y1="36" x2="106" y2="56"/>
            <line x1="26" y1="106" x2="22" y2="122"/><line x1="114" y1="102" x2="110" y2="118"/>
          </g>
          <!-- 细骨和伞（微倾优雅构图） -->
          <g transform="rotate(-12 70 86)">
            <path d="M26 86 Q70 38 114 86 Q102 80 92 86 Q80 80 70 86 Q60 80 48 86 Q38 80 26 86 Z" fill="${c}" fill-opacity="0.24" stroke="${c}" stroke-width="1.6"/>
            <line x1="70" y1="54" x2="70" y2="132" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M70 132 C70 140 60 140 60 134" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M70 60 Q52 72 48 86 M70 60 Q88 72 92 86" fill="none" stroke="${c}" stroke-width="0.9" opacity="0.65"/>
            <circle cx="70" cy="54" r="2.5" fill="${c}"/>
          </g>
          <!-- 涌泉涟漪汇入大海 -->
          <ellipse cx="70" cy="156" rx="44" ry="11" fill="none" stroke="${c}" stroke-width="1.3" opacity="0.72"/>
          <ellipse cx="70" cy="156" rx="28" ry="6.5" fill="none" stroke="${c}" stroke-width="1" opacity="0.5"/>
          <ellipse cx="70" cy="156" rx="12" ry="3" fill="${c}" opacity="0.32"/>
          <!-- 一枚雨滴与微星 -->
          <path d="M102 126 C102 126 107 134 102 137 C97 134 102 126 102 126 Z" fill="${c}" opacity="0.8"/>
        `;

      /* VI. 羽生曉音（🌈）：彩虹七重光弧 + 盛放金色鸢尾花 + 棱镜菱星 */
      case 'Akine':
        return `
          <!-- 彩虹细线多环光弧 -->
          <path d="M22 106 A48 48 0 0 1 118 106" fill="none" stroke="${c}" stroke-width="1.8" opacity="0.85"/>
          <path d="M28 106 A42 42 0 0 1 112 106" fill="none" stroke="#e07a68" stroke-width="1.2" opacity="0.65"/>
          <path d="M34 106 A36 36 0 0 1 106 106" fill="none" stroke="#5aa867" stroke-width="1.2" opacity="0.6"/>
          <path d="M40 106 A30 30 0 0 1 100 106" fill="none" stroke="#5586d1" stroke-width="1.2" opacity="0.62"/>
          <path d="M46 106 A24 24 0 0 1 94 106" fill="none" stroke="#9380cd" stroke-width="1.1" opacity="0.62"/>
          <!-- 中央盛放的金色鸢尾花 -->
          <g transform="translate(70,110)">
            <path d="M0 -34 C10 -20 12 -6 0 4 C-12 -6 -10 -20 0 -34 Z" fill="${c}" fill-opacity="0.34" stroke="${c}" stroke-width="1.5"/>
            <path d="M0 2 C16 -16 32 -10 26 8 C18 14 8 10 0 2 Z" fill="${c}" fill-opacity="0.26" stroke="${c}" stroke-width="1.4"/>
            <path d="M0 2 C-16 -16 -32 -10 -26 8 C-18 14 -8 10 0 2 Z" fill="${c}" fill-opacity="0.26" stroke="${c}" stroke-width="1.4"/>
            <path d="M0 4 C10 14 14 28 0 34 C-14 28 -10 14 0 4 Z" fill="${c}" fill-opacity="0.4" stroke="${c}" stroke-width="1.4"/>
            <line x1="0" y1="34" x2="0" y2="62" stroke="${c}" stroke-width="1.7" stroke-linecap="round"/>
            <path d="M0 54 C14 44 24 44 26 52" fill="none" stroke="${c}" stroke-width="1.2"/>
            <path d="M0 56 C-14 46 -24 46 -26 54" fill="none" stroke="${c}" stroke-width="1.2"/>
          </g>
          <!-- 棱镜星芒 -->
          <path d="M70 20l2.8 7 7 2.8-7 2.8-2.8 7-2.8-7-7-2.8 7-2.8z" fill="${c}"/>
          <polygon points="28,46 32,52 28,58 24,52" fill="none" stroke="${c}" stroke-width="1.1" opacity="0.75"/>
          <polygon points="112,46 116,52 112,58 108,52" fill="none" stroke="${c}" stroke-width="1.1" opacity="0.75"/>
        `;

      /* VII. 神代桐悠（☕️）：圣杯塔罗变奏——星盘咖啡杯 + 温暖蒸汽星轨 + 暖灯星芒 */
      case 'yuu':
        return `
          <circle cx="70" cy="96" r="42" fill="${c}" opacity="0.12"/>
          <!-- 顶部垂挂咖啡馆暖灯星芒 -->
          <line x1="70" y1="16" x2="70" y2="30" stroke="${c}" stroke-width="1"/>
          <path d="M70 26l3 7.5 7.5 3-7.5 3-3 7.5-3-7.5-7.5-3 7.5-3z" fill="${c}"/>
          <!-- 缠绕升腾的温热蒸汽 -->
          <path d="M58 92 C50 78 66 70 58 56" fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round" opacity="0.78"/>
          <path d="M72 90 C64 74 82 66 72 50" fill="none" stroke="${c}" stroke-width="1.7" stroke-linecap="round"/>
          <path d="M84 92 C78 80 90 72 84 60" fill="none" stroke="${c}" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>
          <!-- 雕花咖啡圣杯与碟盘 -->
          <path d="M36 98 L100 98 C98 128 86 140 68 140 C50 140 38 128 36 98 Z" fill="${c}" fill-opacity="0.24" stroke="${c}" stroke-width="1.8"/>
          <path d="M98 104 C114 104 114 126 95 128" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>
          <!-- 杯身复古几何星纹 -->
          <path d="M46 112 Q68 120 90 112" fill="none" stroke="${c}" stroke-width="1" opacity="0.75"/>
          <path d="M68 118l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2z" fill="${c}" opacity="0.88"/>
          <!-- 星盘底座与茶碟 -->
          <ellipse cx="68" cy="144" rx="44" ry="8" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="1.6"/>
          <path d="M42 162 Q68 154 94 162" fill="none" stroke="${c}" stroke-width="1.1" opacity="0.55"/>
          <circle cx="68" cy="166" r="2.2" fill="${c}"/>
        `;

      default:
        return `
          <circle cx="70" cy="96" r="34" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="1.5"/>
          <path d="M70 68l5 16 16 5-16 5-5 16-5-16-16-5 16-5z" fill="${c}"/>
        `;
    }
  }

  function cardSvg(slug, accent, name, mark) {
    const key = resolveKey(slug, -1, name, mark) || slug;
    const c = accent || (META[key] && META[key].accent) || '#9380cd';
    const gid = 'tc-' + String(key || 'x').replace(/[^a-z0-9]/gi, '') + '-' + Math.abs(String(c).split('').reduce((a, b) => a + b.charCodeAt(0), 0));
    return `
      <svg class="tarot-art-svg" viewBox="0 0 140 190" aria-hidden="true">
        <defs>
          <radialGradient id="${gid}-bg" cx="50%" cy="42%" r="60%">
            <stop offset="0%" stop-color="${c}" stop-opacity="0.16"/>
            <stop offset="68%" stop-color="${c}" stop-opacity="0.05"/>
            <stop offset="100%" stop-color="${c}" stop-opacity="0.01"/>
          </radialGradient>
        </defs>
        <!-- 凹嵌拱门底色晕染（营造压印浮雕景深） -->
        <path d="M12 182 L12 66 A58 58 0 0 1 128 66 L128 182 Z" fill="url(#${gid}-bg)"/>
        <!-- 双层烫金新艺术拱门花框 -->
        <path d="M10 184 L10 66 A60 60 0 0 1 130 66 L130 184 Z" fill="none" stroke="#c8a769" stroke-width="0.85" opacity="0.62"/>
        <path d="M13 181 L13 66 A57 57 0 0 1 127 66 L127 181 Z" fill="none" stroke="${c}" stroke-width="1.25" opacity="0.68"/>
        <path d="M18 176 L18 68 A52 52 0 0 1 122 68 L122 176 Z" fill="none" stroke="${c}" stroke-width="0.6" stroke-dasharray="2 3" opacity="0.46"/>
        <!-- 拱顶菱形宝石锁石 -->
        <polygon points="70,3 73.5,8.5 70,14 66.5,8.5" fill="#d9b97a" stroke="${c}" stroke-width="0.7" opacity="0.9"/>
        <!-- 四角新艺术雕花卷角 -->
        <g fill="none" stroke="#c8a769" stroke-width="1" opacity="0.72" stroke-linecap="round">
          <path d="M7 22 L7 8 L21 8 M11 16 L11 12 L15 12"/>
          <path d="M133 22 L133 8 L119 8 M129 16 L129 12 L125 12"/>
          <path d="M7 170 L7 184 L21 184 M11 176 L11 180 L15 180"/>
          <path d="M133 170 L133 184 L119 184 M129 176 L129 180 L125 180"/>
        </g>
        <!-- 左右中腰星芒刻度 -->
        <circle cx="10" cy="120" r="1.6" fill="#d9b97a" opacity="0.75"/>
        <circle cx="130" cy="120" r="1.6" fill="#d9b97a" opacity="0.75"/>
        ${cardArtBody(key, c)}
      </svg>
    `;
  }

  /* ---------- 7 枚极简角色纹章 Logo（镶嵌于世界之种最外圈七段圆弧之上） ---------- */
  function emblemSvg(slug, idx, name, mark) {
    const key = resolveKey(slug, idx, name, mark) || 'Lutsuki';
    let body = '';
    switch (key) {
      case 'Lutsuki': // 皎月：雕花新月 + 微星
        body = `
          <path d="M18.6 7.4 A8.6 8.6 0 1 0 21.8 19.6 A6.8 6.8 0 1 1 18.6 7.4 Z" fill="currentColor"/>
          <path d="M19.8 11.4l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z" fill="currentColor"/>
        `;
        break;
      case 'Inori': // 惠风：卷舒清风漩涡
        body = `
          <path d="M5.5 13.5 C9.5 10.5 13 11.2 16 12.6 C19.5 14.2 23 12.4 22.6 9.6 C22.2 7.4 19.6 7.2 18.8 9" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
          <path d="M6.5 18 C11 16.2 15.5 19.2 20.8 17.4 C22.5 16.8 23.2 18.8 21.6 19.8" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" opacity="0.88"/>
          <path d="M8.5 9.2 Q11.5 7 14 8.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.72"/>
          <circle cx="20.2" cy="14.2" r="1.2" fill="currentColor"/>
        `;
        break;
      case 'Aoba': // 幸叶：三叶草纹章
        body = `
          <g transform="translate(14,13.6)">
            <path d="M0 0 C-3.6 -2.6 -5 -7.8 -1.2 -8 C-0.2 -8 0 -6.8 0 -6.4 C0 -6.8 0.2 -8 1.2 -8 C5 -7.8 3.6 -2.6 0 0 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/>
            <path d="M0 0 C-3.6 -2.6 -5 -7.8 -1.2 -8 C-0.2 -8 0 -6.8 0 -6.4 C0 -6.8 0.2 -8 1.2 -8 C5 -7.8 3.6 -2.6 0 0 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" transform="rotate(-118)"/>
            <path d="M0 0 C-3.6 -2.6 -5 -7.8 -1.2 -8 C-0.2 -8 0 -6.8 0 -6.4 C0 -6.8 0.2 -8 1.2 -8 C5 -7.8 3.6 -2.6 0 0 Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" transform="rotate(118)"/>
            <circle cx="0" cy="0" r="1.4" fill="currentColor"/>
          </g>
          <path d="M14 15.2 C14.1 19 13.1 21.6 11.4 23.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        `;
        break;
      case 'Noah': // 朝晖：八芒太阳
        body = `
          <circle cx="14" cy="14" r="4.2" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.65"/>
          <circle cx="14" cy="14" r="1.8" fill="currentColor"/>
          <g stroke="currentColor" stroke-width="1.55" stroke-linecap="round">
            <line x1="14" y1="4.6" x2="14" y2="7.2"/>
            <line x1="14" y1="20.8" x2="14" y2="23.4"/>
            <line x1="4.6" y1="14" x2="7.2" y2="14"/>
            <line x1="20.8" y1="14" x2="23.4" y2="14"/>
            <line x1="7.4" y1="7.4" x2="9.2" y2="9.2"/>
            <line x1="18.8" y1="18.8" x2="20.6" y2="20.6"/>
            <line x1="20.6" y1="7.4" x2="18.8" y2="9.2"/>
            <line x1="9.2" y1="18.8" x2="7.4" y2="20.6"/>
          </g>
        `;
        break;
      case 'Kaede': // 泉雨：细骨和伞 + 雨滴
        body = `
          <g transform="rotate(-12 14 14)">
            <path d="M5.4 13.8 Q14 5.8 22.6 13.8 Q19.8 12.6 17 13.8 Q14 12.6 11 13.8 Q8.2 12.6 5.4 13.8 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
            <line x1="14" y1="8.2" x2="14" y2="20.6" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/>
            <path d="M14 20.6 C14 22.4 11.4 22.4 11.4 20.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </g>
          <path d="M21 17.2 C21 17.2 22.6 19.6 21 20.7 C19.4 19.6 21 17.2 21 17.2 Z" fill="currentColor"/>
        `;
        break;
      case 'Akine': // 虹尾：三重虹弧 + 棱镜星
        body = `
          <path d="M5.4 18.8 A8.6 8.6 0 0 1 22.6 18.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
          <path d="M8 18.8 A6 6 0 0 1 20 18.8" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" opacity="0.78"/>
          <path d="M10.6 18.8 A3.4 3.4 0 0 1 17.4 18.8" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" opacity="0.56"/>
          <path d="M14 6.2l1.2 2.7 2.7 1.2-2.7 1.2-1.2 2.7-1.2-2.7-2.7-1.2 2.7-1.2z" fill="currentColor"/>
        `;
        break;
      case 'yuu': // 温杯：星盘咖啡杯 + 蒸汽
        body = `
          <path d="M11.6 10.6 C10.6 8.8 12.6 7.8 11.6 6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.82"/>
          <path d="M15.4 10.4 C14.4 8.4 16.4 7.4 15.4 5.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M7.2 12.6 L19.2 12.6 C18.8 17.8 16.6 20 13.2 20 C9.8 20 7.6 17.8 7.2 12.6 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"/>
          <path d="M19 13.8 C22.2 13.8 22.2 17.8 18.4 18" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/>
          <line x1="6.4" y1="21.6" x2="20" y2="21.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        `;
        break;
      default:
        body = `<path d="M14 6l2.4 5.6L22 14l-5.6 2.4L14 22l-2.4-5.6L6 14l5.6-2.4z" fill="currentColor"/>`;
    }
    return `<svg class="arc-emblem-svg" viewBox="0 0 28 28" aria-hidden="true">${body}</svg>`;
  }

  return { meta, astrolabeBg, planetSvg, cardSvg, emblemSvg };
})();
