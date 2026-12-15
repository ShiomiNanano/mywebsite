/* ============================================================================
   幻梦牌 · 塔罗和纸牌面纹章系统 (card-art.js)
   ----------------------------------------------------------------------------
   · 7 种角色花色直接承袭主站个人章（tarot-art.js）的新艺术线绘意象，
     并针对扑克/卡牌小尺寸（46px–104px）做了线条提纯与高辨识度重绘：
       🌙 皎月（月宫琉玥）· ༄ 惠风（白波伊祈）· ☘️ 幸叶（朝仓青葉·三叶草）
       ☀️ 朝晖（桐谷诺艾）· ☂ 泉雨（冷泉朔枫）· 🌈 虹尾（羽生曉音）· ☕️ 温杯（神代桐悠）
   · 第 8 种 🐋 鲸渊（Cetus）全新设计：星海巨鲸流线剪影 + 脊背鲸座星轨 + 深渊星漪
   · 同时提供 18×18 精简花色徽章（用于战报、记牌、战术预演与图鉴），彻底告别杂乱系统 Emoji。
   ============================================================================ */
window.CardArt = (function () {
  'use strict';

  const SUITS = {
    '🐋': {
      key: 'whale',
      title: '鲸渊',
      en: 'THE CETUS',
      roman: '0',
      order: 1,
      charHint: '深海星鲸 · 封印',
    },
    '☂': {
      key: 'umb',
      title: '泉雨',
      en: 'THE RAIN',
      roman: 'V',
      order: 2,
      charHint: '冷泉朔枫 · 重置',
    },
    '☘️': {
      key: 'clover',
      title: '幸叶',
      en: 'THE CLOVER',
      roman: 'III',
      order: 3,
      charHint: '朝仓青葉 · 加点',
    },
    '༄': {
      key: 'wind',
      title: '惠风',
      en: 'THE ZEPHYR',
      roman: 'II',
      order: 4,
      charHint: '白波伊祈 · 削点',
    },
    '🌈': {
      key: 'rainbow',
      title: '虹尾',
      en: 'THE IRIS',
      roman: 'VI',
      order: 5,
      charHint: '羽生曉音 · 改判',
    },
    '☕️': {
      key: 'coffee',
      title: '温杯',
      en: 'THE CHALICE',
      roman: 'VII',
      order: 6,
      charHint: '神代桐悠 · 回手',
    },
    '☀️': {
      key: 'sun',
      title: '朝晖',
      en: 'THE SUN',
      roman: 'IV',
      order: 7,
      charHint: '桐谷诺艾 · 抽牌',
    },
    '🌙': {
      key: 'moon',
      title: '皎月',
      en: 'THE CRESCENT',
      roman: 'I',
      order: 8,
      charHint: '月宫琉玥 · 弃牌',
    },
  };

  function meta(type) {
    return SUITS[type] || { key: 'blank', title: '留白', en: 'BLANK', roman: '—', order: 9, charHint: '常驻空白' };
  }

  /* ---------- 80×80 主卡面纹章 SVG（简洁清晰、自动继承 currentColor 与品阶微饰） ---------- */
  function emblemInner(type, isCaiCard) {
    switch (type) {
      /* 🐋 全新原创：鲸渊（Cetus）—— 流线星海巨鲸 + 脊背鲸座星轨 + 深渊星漪 */
      case '🐋':
        return `
          <circle cx="40" cy="39" r="27" fill="currentColor" opacity="0.09"/>
          <!-- 深渊星轨外弧（仅半环留白，简洁不闷） -->
          <path d="M14 48 A28 28 0 0 1 62 22" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2.4 3.4" opacity="0.46"/>
          <!-- 优雅游弋的巨鲸主体剪影 -->
          <path d="M13 42 C13 28 27 20 43 22 C54 23.5 60 30 63 36 C67 31 71 27 73 24 C73.5 30 70 36 66 39 C70 42 73 46 72 50 C68 48 64 45 60 42 C53 48 41 51 28 50 C19 49 13 46.5 13 42 Z"
                fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
          <!-- 优雅胸鳍 -->
          <path d="M33 47 C30 54 25 57 22 57 C26 53 27 49 27 46" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          <!-- 腹部细流线纹理 -->
          <path d="M16 44.5 C24 46.5 34 46.5 43 44.5" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" opacity="0.65"/>
          <!-- 鲸背鲸座星轨连线（呼应个人章星盘） -->
          <polyline points="23,33 34,27.5 46,28.5 57,35.5" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.88"/>
          <circle cx="23" cy="33" r="2.1" fill="currentColor"/>
          <circle cx="34" cy="27.5" r="1.8" fill="currentColor"/>
          <circle cx="46" cy="28.5" r="2.1" fill="currentColor"/>
          <circle cx="57" cy="35.5" r="1.5" fill="currentColor"/>
          <!-- 顶部星芒与深渊水漪 -->
          <path d="M40 9l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z" fill="currentColor" opacity="0.9"/>
          <path d="M16 63 Q40 57 64 63" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.62"/>
          <path d="M25 69 Q40 65.5 55 69" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" opacity="0.4"/>
        `;

      /* 🌙 皎月（月宫琉玥）：雕花新月 + 垂落星芒 + 夜潮波纹 */
      case '🌙':
        return `
          <circle cx="40" cy="40" r="25" fill="currentColor" opacity="0.09"/>
          <!-- 顶部星链 -->
          <line x1="40" y1="9" x2="40" y2="21" stroke="currentColor" stroke-width="1.1" opacity="0.65"/>
          <path d="M40 12l1.6 3.6 3.6 1.6-3.6 1.6-1.6 3.6-1.6-3.6-3.6-1.6 3.6-1.6z" fill="currentColor" opacity="0.85"/>
          <!-- 雕花新月 -->
          <path d="M48 21 A20 20 0 1 0 53 55 A15.5 15.5 0 1 1 48 21 Z"
                fill="currentColor" fill-opacity="0.86" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
          <!-- 垂挂流苏星芒 -->
          <line x1="46" y1="49" x2="46" y2="61" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" opacity="0.78"/>
          <path d="M46 57l2.2 5 5 2.2-5 2.2-2.2 5-2.2-5-5-2.2 5-2.2z" fill="currentColor"/>
          <!-- 左右月相小点 -->
          <circle cx="15" cy="40" r="2.2" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.7"/>
          <circle cx="65" cy="40" r="2.2" fill="currentColor" opacity="0.65"/>
          <!-- 镜面夜潮 -->
          <path d="M16 66 Q28 62 40 66 T64 66" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" opacity="0.58"/>
        `;

      /* ༄ 惠风（白波伊祈）：玻璃风铃与短册 + 卷舒海风丝带 */
      case '༄':
        return `
          <circle cx="40" cy="42" r="25" fill="currentColor" opacity="0.08"/>
          <!-- 玻璃风铃穹顶与挂绳 -->
          <line x1="40" y1="9" x2="40" y2="18" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M27 33 A13 13 0 0 1 53 33 C53 38 48 41 40 41 C32 41 27 38 27 33 Z"
                fill="currentColor" fill-opacity="0.20" stroke="currentColor" stroke-width="1.9"/>
          <circle cx="40" cy="36.5" r="2.2" fill="currentColor"/>
          <!-- 随风轻摆短册 -->
          <line x1="40" y1="39" x2="43" y2="46" stroke="currentColor" stroke-width="1.2"/>
          <path d="M38.5 46 L48.5 44.5 L51.5 63 L41.5 64.5 Z"
                fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/>
          <!-- 卷舒清风涡纹 -->
          <path d="M11 53 C22 44 31 50 38 54 C46 59 59 59 68 47 C71 43 67 37 62 40 C58 42 59 47 63 47.5"
                fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          <path d="M15 65 C29 59 45 69 61 63" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.65"/>
          <path d="M62 21l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="currentColor" opacity="0.75"/>
        `;

      /* ☘️ 幸叶（朝仓青葉）：工笔三叶草（严格三片心形嫩叶 + 叶脉 + 曲茎晨露） */
      case '☘️':
        return `
          <circle cx="40" cy="40" r="26" fill="currentColor" opacity="0.09"/>
          <circle cx="40" cy="40" r="22" fill="none" stroke="currentColor" stroke-width="0.85" stroke-dasharray="2.5 3.5" opacity="0.45"/>
          <g transform="translate(40,42)">
            <g>
              <path d="M0 0 C-10.5 -7.5 -14.5 -23 -3.5 -24 C-0.6 -24 0 -20.5 0 -19 C0 -20.5 0.6 -24 3.5 -24 C14.5 -23 10.5 -7.5 0 0 Z"
                    fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
              <path d="M0 -3 L0 -17.5" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" opacity="0.82"/>
            </g>
            <g transform="rotate(-116)">
              <path d="M0 0 C-10.5 -7.5 -14.5 -23 -3.5 -24 C-0.6 -24 0 -20.5 0 -19 C0 -20.5 0.6 -24 3.5 -24 C14.5 -23 10.5 -7.5 0 0 Z"
                    fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
              <path d="M0 -3 L0 -17.5" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" opacity="0.82"/>
            </g>
            <g transform="rotate(116)">
              <path d="M0 0 C-10.5 -7.5 -14.5 -23 -3.5 -24 C-0.6 -24 0 -20.5 0 -19 C0 -20.5 0.6 -24 3.5 -24 C14.5 -23 10.5 -7.5 0 0 Z"
                    fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"/>
              <path d="M0 -3 L0 -17.5" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" opacity="0.82"/>
            </g>
            <circle cx="0" cy="0" r="3.2" fill="currentColor"/>
          </g>
          <!-- 弯曲茎与嫩芽 -->
          <path d="M40 45 C40.5 57 37 66 30 72" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M39 59 C47 55 54 57 55 61.5 C48.5 64.5 42 63 39 59 Z"
                fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.35"/>
          <path d="M40 9l1.7 4 4 1.7-4 1.7-1.7 4-1.7-4-4-1.7 4-1.7z" fill="currentColor" opacity="0.85"/>
        `;

      /* ☀️ 朝晖（桐谷诺艾）：经典塔罗太阳（12 道直/焰交替芒 + 太阳盘 + 地平晨路） */
      case '☀️': {
        let rays = '';
        for (let i = 0; i < 12; i++) {
          const deg = i * 30;
          if (i % 2 === 0) {
            rays += `<polygon points="40,10 42.6,23 37.4,23" fill="currentColor" opacity="0.92" transform="rotate(${deg} 40 38)"/>`;
          } else {
            rays += `<path d="M40 14 Q43 19 40 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity="0.72" transform="rotate(${deg} 40 38)"/>`;
          }
        }
        return `
          <circle cx="40" cy="38" r="26" fill="currentColor" opacity="0.09"/>
          ${rays}
          <circle cx="40" cy="38" r="12.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2"/>
          <circle cx="40" cy="38" r="7.2" fill="currentColor" opacity="0.88"/>
          <!-- 地平线与行路 -->
          <line x1="14" y1="64" x2="66" y2="64" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.65"/>
          <path d="M35 64 L26 73 M45 64 L54 73" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/>
        `;
      }

      /* ☂ 泉雨（冷泉朔枫）：斜撑细骨和伞 + 星幕细雨 + 涌泉涟漪 */
      case '☂':
        return `
          <circle cx="40" cy="40" r="25" fill="currentColor" opacity="0.08"/>
          <!-- 斜雨细丝 -->
          <g stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity="0.48">
            <line x1="19" y1="12" x2="15" y2="23"/><line x1="33" y1="9" x2="29" y2="19"/>
            <line x1="56" y1="11" x2="52" y2="22"/><line x1="66" y1="22" x2="62" y2="33"/>
          </g>
          <!-- 微倾细骨和伞 -->
          <g transform="rotate(-10 40 40)">
            <path d="M14 41 Q40 13 66 41 Q58 37 52 41 Q46 37 40 41 Q34 37 28 41 Q22 37 14 41 Z"
                  fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
            <path d="M40 23 Q30 31 28 41 M40 23 Q50 31 52 41" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.62"/>
            <line x1="40" y1="20" x2="40" y2="61" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <path d="M40 61 C40 66 33.5 66 33.5 62" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            <circle cx="40" cy="20" r="2.2" fill="currentColor"/>
          </g>
          <!-- 泉水涟漪 -->
          <ellipse cx="40" cy="68.5" rx="23" ry="5" fill="none" stroke="currentColor" stroke-width="1.35" opacity="0.65"/>
          <ellipse cx="40" cy="68.5" rx="11" ry="2.4" fill="currentColor" opacity="0.26"/>
        `;

      /* 🌈 虹尾（羽生曉音）：彩虹重弧 + 盛放鸢尾花 + 棱镜菱星 */
      case '🌈': {
        const c1 = isCaiCard ? '#e07a68' : 'currentColor';
        const c2 = isCaiCard ? '#5aa867' : 'currentColor';
        const c3 = isCaiCard ? '#5586d1' : 'currentColor';
        const c4 = isCaiCard ? '#9380cd' : 'currentColor';
        return `
          <!-- 彩虹多环光弧 -->
          <path d="M11 47 A29 29 0 0 1 69 47" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" opacity="0.9"/>
          <path d="M16 47 A24 24 0 0 1 64 47" fill="none" stroke="${c1}" stroke-width="1.65" stroke-linecap="round" opacity="${isCaiCard ? '0.88' : '0.68'}"/>
          <path d="M21 47 A19 19 0 0 1 59 47" fill="none" stroke="${c2}" stroke-width="1.5" stroke-linecap="round" opacity="${isCaiCard ? '0.84' : '0.52'}"/>
          <path d="M26 47 A14 14 0 0 1 54 47" fill="none" stroke="${c3}" stroke-width="1.4" stroke-linecap="round" opacity="${isCaiCard ? '0.84' : '0.38'}"/>
          <path d="M31 47 A9 9 0 0 1 49 47" fill="none" stroke="${c4}" stroke-width="1.2" stroke-linecap="round" opacity="${isCaiCard ? '0.8' : '0.26'}"/>
          <!-- 中央盛放鸢尾花 -->
          <g transform="translate(40,51)">
            <path d="M0 -18 C6 -10 7 -2 0 3 C-7 -2 -6 -10 0 -18 Z" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.6"/>
            <path d="M0 1 C9 -9 18 -5 14 5 C9.5 8 4 6 0 1 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.45"/>
            <path d="M0 1 C-9 -9 -18 -5 -14 5 C-9.5 8 -4 6 0 1 Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.45"/>
            <line x1="0" y1="3" x2="0" y2="21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
          </g>
          <!-- 顶部棱镜星芒 -->
          <path d="M40 8l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z" fill="currentColor" opacity="0.9"/>
        `;
      }

      /* ☕️ 温杯（神代桐悠）：雕花咖啡圣杯 + 温热蒸汽 + 星碟 */
      case '☕️':
        return `
          <circle cx="40" cy="43" r="25" fill="currentColor" opacity="0.09"/>
          <!-- 升腾蒸汽丝带 -->
          <path d="M31 32 C27 25 35 20 31 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.72"/>
          <path d="M40 31 C36 22 45 18 40 10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
          <path d="M49 32 C46 25 53 21 49 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.65"/>
          <!-- 咖啡杯身与耳柄 -->
          <path d="M19 37 L57 37 C55.5 55 48.5 62 38 62 C27.5 62 20.5 55 19 37 Z"
                fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
          <path d="M56 41 C66 41 66 55 54 56" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
          <!-- 杯身菱星徽记 -->
          <path d="M38 44l1.9 4.2 4.2 1.9-4.2 1.9-1.9 4.2-1.9-4.2-4.2-1.9 4.2-1.9z" fill="currentColor" opacity="0.9"/>
          <!-- 星碟 -->
          <ellipse cx="38" cy="65.5" rx="24" ry="4.6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.75"/>
        `;

      /* BLANK 空白卡：和纸留白星环 */
      default:
        return `
          <circle cx="40" cy="40" r="22" fill="none" stroke="currentColor" stroke-width="1.35" stroke-dasharray="3.2 4" opacity="0.58"/>
          <circle cx="40" cy="40" r="12" fill="none" stroke="currentColor" stroke-width="1" opacity="0.42"/>
          <path d="M40 29l2.6 8.4 8.4 2.6-8.4 2.6-2.6 8.4-2.6-8.4-8.4-2.6 8.4-2.6z" fill="currentColor" opacity="0.65"/>
        `;
    }
  }

  function cardEmblemSvg(type, quality) {
    const isCai = quality === '彩';
    const isBlank = !type || type === 'BLANK';
    const arch = isCai
      ? `<path d="M7 75 L7 34 A33 33 0 0 1 73 34 L73 75" fill="none" stroke="currentColor" stroke-width="0.9" opacity="0.34"/>`
      : '';
    return `<svg class="dc-emblem-svg" viewBox="0 0 80 80" aria-hidden="true">${arch}${emblemInner(isBlank ? '' : type, isCai)}</svg>`;
  }

  /* ---------- 18×18 精简矢量小图标（用于战报、记牌、战术预演与图鉴） ---------- */
  function miniInner(type) {
    switch (type) {
      case '🐋':
        return `<path d="M2 10.5C2 6.8 5.5 4.8 9.8 5.3C12.3 5.6 13.7 7 14.3 8.5C15.5 7.3 16.4 6.2 16.9 5.3C17 7.1 16 8.8 14.9 9.5C16 10.3 16.8 11.4 16.5 12.6C15.3 12 14.2 11.2 13.3 10.4C11.5 12 8.4 12.8 5.2 12.5C3.1 12.3 2 11.6 2 10.5Z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><circle cx="6.2" cy="8.2" r="1" fill="currentColor"/>`;
      case '🌙':
        return `<path d="M11.8 3.2A6.2 6.2 0 1 0 13.6 13.8A4.8 4.8 0 1 1 11.8 3.2Z" fill="currentColor"/>`;
      case '༄':
        return `<path d="M2.5 11.5C5.5 8.8 8 10.6 10.2 11.8C12.5 13 15.2 12.2 16 9.5C16.4 8 15 6.8 13.7 7.6C12.7 8.2 13 9.4 14 9.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M4 6.5C6.5 4.5 9.8 4.8 11.5 6.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>`;
      case '☘️':
        return `<g transform="translate(9,8.8)"><circle cx="0" cy="-3.4" r="2.7" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.25"/><circle cx="-3.1" cy="1.8" r="2.7" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.25"/><circle cx="3.1" cy="1.8" r="2.7" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.25"/><path d="M0 2.5C0 5.2-.8 7-2.2 8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></g>`;
      case '☀️':
        return `<circle cx="9" cy="9" r="3.6" fill="currentColor"/><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><line x1="9" y1="2" x2="9" y2="3.8"/><line x1="9" y1="14.2" x2="9" y2="16"/><line x1="2" y1="9" x2="3.8" y2="9"/><line x1="14.2" y1="9" x2="16" y2="9"/><line x1="4" y1="4" x2="5.3" y2="5.3"/><line x1="12.7" y1="12.7" x2="14" y2="14"/><line x1="14" y1="4" x2="12.7" y2="5.3"/><line x1="5.3" y1="12.7" x2="4" y2="14"/></g>`;
      case '☂':
        return `<path d="M2.5 9.8Q9 2.5 15.5 9.8Q13 8.6 11.2 9.8Q9 8.6 6.8 9.8Q5 8.6 2.5 9.8Z" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M9 4.5V14.2C9 15.5 7.2 15.5 7.2 14.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>`;
      case '🌈':
        return `<path d="M2.2 13A6.8 6.8 0 0 1 15.8 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M4.6 13A4.4 4.4 0 0 1 13.4 13" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" opacity=".72"/><path d="M7 13A2 2 0 0 1 11 13" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".46"/>`;
      case '☕️':
        return `<path d="M3.2 7.5H12.5C12.2 12 10.6 13.8 7.8 13.8C5 13.8 3.5 12 3.2 7.5Z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.3 8.5C15 8.5 15 11.8 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M6.2 5.2C5.6 4 7 3.4 6.4 2.2M9.2 5.2C8.6 4 10 3.4 9.4 2.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`;
      default:
        return `<circle cx="9" cy="9" r="5.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 2"/><circle cx="9" cy="9" r="1.5" fill="currentColor"/>`;
    }
  }

  function miniIconSvg(type, cls) {
    const m = meta(type);
    return `<svg class="dc-mini-ico s-${m.key}${cls ? ' ' + cls : ''}" viewBox="0 0 18 18" aria-hidden="true">${miniInner(type)}</svg>`;
  }

  /* 将诸如 "🐋彩" / "☕️金2" / "空白" 的卡片串渲染成带矢量花色小标的清爽 HTML */
  function chipHtml(type, q, pts) {
    if (!type || type === 'BLANK' || q === '空白') {
      return `<span class="dc-chip q-blank">${miniIconSvg('BLANK')}<span>空白</span></span>`;
    }
    const m = meta(type);
    const qCls = q === '彩' ? 'q-cai' : q === '金' ? 'q-jin' : 'q-pu';
    const ptsStr = pts !== undefined && pts !== null && pts !== '' ? String(pts) : '';
    return `<span class="dc-chip ${qCls} s-${m.key}">${miniIconSvg(type)}<span>${m.title}·${q}${ptsStr}</span></span>`;
  }

  /* 把 "🐋彩 ☀️金" 或 "空白 ☕️普1" 拆解并渲染成小花色徽章（供战报与 PvP 历史复用） */
  function parseCardStrToChips(str) {
    const raw = String(str || '').trim();
    if (!raw) return '';
    const tokens = raw.split(/\s+/);
    const suitKeys = Object.keys(SUITS);
    return tokens.map((tok) => {
      if (tok === '空白') return chipHtml('BLANK', '空白');
      const found = suitKeys.find((k) => tok.indexOf(k) === 0);
      if (!found) return `<span class="dc-chip">${tok}</span>`;
      const rest = tok.slice(found.length);
      const q = rest.charAt(0) || '';
      const pts = rest.slice(1);
      return chipHtml(found, q, pts);
    }).join('');
  }

  return {
    SUITS,
    meta,
    cardEmblemSvg,
    miniIconSvg,
    chipHtml,
    parseCardStrToChips,
  };
})();
