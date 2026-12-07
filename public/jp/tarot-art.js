/* ============================================================================
   个人章 · 塔罗牌手绘矢量插画与星盘星球图谱 (tarot-art.js)
   为 7 位角色绘制各自专属的新艺术运动 / 塔罗牌风格 SVG 牌面 + 中央多环星球
   ============================================================================ */
window.TarotArt = (function () {
  'use strict';

  const META = {
    Lutsuki: { roman: 'I',   en: 'THE CRESCENT', title: '皎月' },
    Inori:   { roman: 'II',  en: 'THE ZEPHYR',   title: '惠风' },
    Aoba:    { roman: 'III', en: 'THE CLOVER',   title: '幸叶' },
    Noah:    { roman: 'IV',  en: 'THE SUN',      title: '朝晖' },
    Kaede:   { roman: 'V',   en: 'THE RAIN',     title: '泉雨' },
    Akine:   { roman: 'VI',  en: 'THE IRIS',     title: '虹尾' },
    yuu:     { roman: 'VII', en: 'THE CHALICE',  title: '温杯' },
  };

  function meta(slug, idx) {
    if (META[slug]) return META[slug];
    const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    return { roman: romans[idx] || '★', en: 'ARCANA', title: '星辰' };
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

    // 鲸鱼座（CETUS）主星坐标节点（左上方跃海星鲸构图）
    const cetusNodes = [
      [88, 126, 2.3, true],   // 吻尖
      [130, 102, 2.8, true],  // 额顶 / α Menkar
      [148, 124, 1.9, false], // 鲸目
      [196, 98, 2.5, true],   // 背脊前峰
      [258, 112, 2.9, true],  // 背脊主星 ο Mira
      [216, 152, 2.1, false], // 腹弧
      [192, 184, 2.2, false], // 胸鳍尖
      [314, 144, 2.2, false], // 尾柄
      [352, 126, 2.7, true],  // 上尾叶尖 β Diphda
      [364, 170, 2.4, true],  // 下尾叶尖
    ];
    const cetusStarsSvg = cetusNodes.map(([x, y, r, major], idx) => {
      const cls = twClasses[(idx + 1) % twClasses.length];
      return major
        ? `<g class="${cls}">
             <circle cx="${x}" cy="${y}" r="${(r * 3.1).toFixed(1)}" fill="#9fd2ff" opacity="0.18"/>
             <circle cx="${x}" cy="${y}" r="${r}" fill="#fff7e2"/>
             <path d="M${x} ${(y - r * 2.5).toFixed(1)} L${x} ${(y + r * 2.5).toFixed(1)} M${(x - r * 2.5).toFixed(1)} ${y} L${(x + r * 2.5).toFixed(1)} ${y}" stroke="#eaf4ff" stroke-width="0.65" opacity="0.72"/>
           </g>`
        : `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="#dcecff" opacity="0.92"/>`;
    }).join('');

    // 右下方伴生星图（帆座 VELA · 呼应汐凪岛海风航船）
    const velaNodes = [
      [942, 496, 2.4, true],
      [996, 444, 2.7, true],
      [1054, 466, 2.1, false],
      [1086, 520, 2.6, true],
      [1024, 548, 2.0, false],
      [1124, 456, 2.2, false],
    ];
    const velaStarsSvg = velaNodes.map(([x, y, r, major], idx) => {
      const cls = twClasses[(idx + 3) % twClasses.length];
      return major
        ? `<g class="${cls}">
             <circle cx="${x}" cy="${y}" r="${(r * 2.8).toFixed(1)}" fill="#f6dda6" opacity="0.16"/>
             <circle cx="${x}" cy="${y}" r="${r}" fill="#fff5dd"/>
           </g>`
        : `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="#dcecff" opacity="0.88"/>`;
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

        <!-- 星座星图 1：鲸鱼座 CETUS（精致古星图轮廓 + 星连线 + 闪烁主星） -->
        <g class="constellation-whale">
          <!-- 极淡的星云鲸鱼剪影轮廓（古星图手绘笔触） -->
          <path d="M74 132 C84 102 124 84 176 86 C230 88 274 106 312 134 C328 134 344 120 364 114 C354 134 344 144 334 148 C348 156 364 166 376 180 C350 176 326 164 310 154 C266 168 228 172 186 162 C194 178 198 192 182 198 C174 182 164 166 154 156 C118 156 84 148 74 132 Z"
                fill="rgba(130, 186, 240, 0.055)" stroke="rgba(164, 214, 255, 0.24)" stroke-width="0.95" stroke-linejoin="round"/>
          <!-- 胸腹细波纹线 -->
          <path d="M98 142 Q148 154 206 152" fill="none" stroke="rgba(164, 214, 255, 0.16)" stroke-width="0.7" stroke-dasharray="3 4"/>
          <!-- 星座主星连线 -->
          <g fill="none" stroke="rgba(206, 228, 255, 0.52)" stroke-width="0.85">
            <polyline points="88,126 130,102 196,98 258,112 314,144 352,126"/>
            <polyline points="88,126 148,124 216,152 258,112"/>
            <polyline points="148,124 130,102"/>
            <polyline points="216,152 192,184"/>
            <polyline points="216,152 314,144 364,170"/>
          </g>
          ${cetusStarsSvg}
          <text x="92" y="206" fill="#cde4ff" opacity="0.46" font-family="serif" font-size="9.5" letter-spacing="3.5">CETUS · 鯨座</text>
        </g>

        <!-- 星座星图 2：帆座 VELA（右下角呼应） -->
        <g class="constellation-vela">
          <path d="M942 496 Q976 446 996 444 Q1038 452 1054 466 Q1090 462 1124 456 Q1106 492 1086 520 Q1054 544 1024 548 Q980 526 942 496 Z"
                fill="rgba(232, 202, 146, 0.04)" stroke="rgba(232, 202, 146, 0.18)" stroke-width="0.8"/>
          <g fill="none" stroke="rgba(234, 216, 178, 0.44)" stroke-width="0.8">
            <polyline points="942,496 996,444 1054,466 1086,520 1024,548 942,496"/>
            <line x1="1054" y1="466" x2="1124" y2="456"/>
            <line x1="996" y1="444" x2="1024" y2="548" stroke-dasharray="2 3" opacity="0.65"/>
          </g>
          ${velaStarsSvg}
          <text x="984" y="572" fill="#f0d9a8" opacity="0.42" font-family="serif" font-size="9" letter-spacing="3.2">VELA · 帆座</text>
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

  function cardSvg(slug, accent) {
    const c = accent || '#9380cd';
    const gid = 'tc-' + String(slug || 'x').replace(/[^a-z0-9]/gi, '') + '-' + Math.abs(String(c).split('').reduce((a, b) => a + b.charCodeAt(0), 0));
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
        ${cardArtBody(slug, c)}
      </svg>
    `;
  }

  return { meta, astrolabeBg, planetSvg, cardSvg };
})();
