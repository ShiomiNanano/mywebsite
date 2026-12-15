/* ============================================================================
   幻梦牌 · 梦境远征 Roguelike 完整流程控制 (rogue.js)
   ----------------------------------------------------------------------------
   · 严格与经典段位、星愿茶话厅隔离（独立存档 qc_rogue_v1 / qc_rogue_stats_v1）
   · 4 大关 × 7 固定节点（28 站）：战 / 战 / 赏 / 精 / 赏 / 精 / 王
   · 起手自选 [1彩 + 2金 + 2普]，卡包即生命与全局守恒控池保险箱
   · 奖励关三选一（含打破规则底层祝福 + 流派奇物 + 守恒补牌淬炼）
   ============================================================================ */
window.RogueMode = (function () {
  'use strict';

  const SAVE_KEY = 'qc_rogue_v1';
  const STATS_KEY = 'qc_rogue_stats_v1';

  /* ---------- 4 大关 × 7 节点配置（与世界观海图四大地域呼应） ---------- */
  const ACTS = [
    {
      act: 1,
      roman: 'I',
      name: '汐凪海雾',
      en: 'ACT I · SHIONAGI MIST',
      tagline: '薄雾海港与灯塔回响',
      dealWindow: 8,
      nodes: [
        { type: 'battle', label: '1-1', name: '雾港牌客',     ai: 'easy',      recipe: ['普', '普', '普', '普'] },
        { type: 'battle', label: '1-2', name: '潮汐旅人',     ai: 'easy',      recipe: ['普', '普', '普', '普'] },
        { type: 'reward', label: '1-3', name: '海雾神龛' },
        { type: 'elite',  label: '1-4', name: '守渊巡夜者',   ai: 'hard',      recipe: ['金', '普', '普', '普'] },
        { type: 'reward', label: '1-5', name: '灯塔赠礼' },
        { type: 'elite',  label: '1-6', name: '雾钟摆渡人',   ai: 'hard',      recipe: ['彩', '金', '普', '普'] },
        { type: 'boss',   label: '1-7', name: '汐凪潮主',     ai: 'nightmare', recipe: ['彩', '金', '金', '普'] }
      ]
    },
    {
      act: 2,
      roman: 'II',
      name: '维洛利亚霓虹港',
      en: 'ACT II · VELORIA HARBOR',
      tagline: '暮色海峡与鎏金筹码',
      dealWindow: 8,
      nodes: [
        { type: 'battle', label: '2-1', name: '镜湾霓虹客',   ai: 'easy',      recipe: ['金', '普', '普', '普'] },
        { type: 'battle', label: '2-2', name: '暮色筹码师',   ai: 'easy',      recipe: ['金', '金', '普', '普'] },
        { type: 'reward', label: '2-3', name: '霓虹典当行' },
        { type: 'elite',  label: '2-4', name: '云端执事官',   ai: 'hard',      recipe: ['彩', '金', '普', '普'] },
        { type: 'reward', label: '2-5', name: '镜湾秘藏' },
        { type: 'elite',  label: '2-6', name: '镀金赌徒',     ai: 'hard',      recipe: ['彩', '金', '金', '普'] },
        { type: 'boss',   label: '2-7', name: '霓虹幻影卿',   ai: 'nightmare', recipe: ['彩', '金', '金', '金'] }
      ]
    },
    {
      act: 3,
      roman: 'III',
      name: '辰海旧都',
      en: 'ACT III · CHENHAI CAPITAL',
      tagline: '枯山神社与天上宫阙',
      dealWindow: 6,
      nodes: [
        { type: 'battle', label: '3-1', name: '泉崎守灯人',   ai: 'normal',    recipe: ['金', '金', '普', '普'] },
        { type: 'battle', label: '3-2', name: '古庭棋客',     ai: 'normal',    recipe: ['金', '金', '金', '普'] },
        { type: 'reward', label: '3-3', name: '古社绘马架' },
        { type: 'elite',  label: '3-4', name: '枯山水剑客',   ai: 'hard',      recipe: ['彩', '金', '金', '普'] },
        { type: 'reward', label: '3-5', name: '清水雅集' },
        { type: 'elite',  label: '3-6', name: '天阙司礼官',   ai: 'hard',      recipe: ['彩', '金', '金', '金'] },
        { type: 'boss',   label: '3-7', name: '辰海宫阙主',   ai: 'nightmare', recipe: ['彩', '彩', '金', '金'] }
      ]
    },
    {
      act: 4,
      roman: 'IV',
      name: '奥里亚高塔与彼岸',
      en: 'ACT IV · AUREA SPIRE',
      tagline: '冷白钢塔与终末星环',
      dealWindow: 6,
      nodes: [
        { type: 'battle', label: '4-1', name: '银塔演算员',   ai: 'normal',    recipe: ['金', '金', '金', '普'] },
        { type: 'battle', label: '4-2', name: '钢铁哨兵',     ai: 'normal',    recipe: ['金', '金', '金', '金'] },
        { type: 'reward', label: '4-3', name: '高塔补给舱' },
        { type: 'elite',  label: '4-4', name: '高塔仲裁者',   ai: 'hard',      recipe: ['彩', '彩', '金', '金'] },
        { type: 'reward', label: '4-5', name: '彼岸星龛' },
        { type: 'elite',  label: '4-6', name: '灰烬巡礼者',   ai: 'hard',      recipe: ['彩', '彩', '金', '金'] },
        { type: 'boss',   label: '4-7', name: '终末守梦者',   ai: 'nightmare', recipe: ['彩', '彩', '彩', '金'] }
      ]
    }
  ];

  const TUTORIAL_ACT = {
    act: 0,
    roman: '序',
    name: '汐凪见习牌桌',
    en: 'TUTORIAL · 梦境远征教学关',
    tagline: '3 站快速熟悉卡包、弃牌与神龛',
    dealWindow: 3,
    nodes: [
      { type: 'battle', label: 'T-1', name: '见习牌客', ai: 'easy', recipe: ['普', '普'] },
      { type: 'reward', label: 'T-2', name: '教学神龛' },
      { type: 'elite',  label: 'T-3', name: '巡夜教官', ai: 'easy', recipe: ['金', '普', '普'] }
    ]
  };

  const AI_LABEL = { easy: '简单', normal: '普通', hard: '困难', nightmare: '噩梦' };
  const NODE_FULL = { battle: '普通战斗', reward: '奖励神龛', elite: '精英战', boss: '首领战' };
  const NODE_SHORT = { battle: '战斗', reward: '宝箱', elite: '精英', boss: '首领' };

  /* 精致矢量节点图标（普通=细剑 / 奖励=宝箱 / 精英=交叉双剑 / 首领=王冠 / 已通=对勾） */
  const NODE_ICON_SVG = {
    battle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 4.5l-1.4 4.8-7.1 7.1-2.4-2.4 7.1-7.1L19 4.5z"/><path d="M7.2 12.2l4.6 4.6"/><path d="M8.1 15.9L4.8 19.2"/><circle cx="4.5" cy="19.5" r="1.1" fill="currentColor" stroke="none"/></svg>',
    reward: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5V8.6C4 6.5 6.8 5 12 5s8 1.5 8 3.6v1.9"/><rect x="4" y="10.5" width="16" height="8.5" rx="2"/><path d="M4 11h16"/><rect x="10.2" y="9.1" width="3.6" height="4.2" rx="0.9" fill="currentColor" fill-opacity="0.16"/><circle cx="12" cy="11.2" r="0.7" fill="currentColor" stroke="none"/></svg>',
    elite: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5L15.8 15.3"/><path d="M19 4.5L8.2 15.3"/><path d="M5 4.5l3.2.6"/><path d="M19 4.5l-3.2.6"/><path d="M13.5 17.6l4.1-4.1"/><path d="M10.5 17.6l-4.1-4.1"/><path d="M15.8 15.8L19.2 19.2"/><path d="M8.2 15.8L4.8 19.2"/></svg>',
    boss: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 17.2L5.3 8.4l4.7 4L12 6l2 6.4 4.7-4 1.8 8.8H3.5z"/><path d="M4.2 19.8h15.6"/><circle cx="12" cy="4.2" r="1.1" fill="currentColor" stroke="none"/></svg>',
    done: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 7.8"/></svg>'
  };

  function nodeIconSvg(type) {
    return NODE_ICON_SVG[type] || NODE_ICON_SVG.battle;
  }

  /* 四幕地域小纹章 SVG */
  const ACT_ICON_SVG = {
    1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5v2"/><path d="M11 10h6l1.2 10H9.8L11 10z"/><path d="M10.5 10l3.5-3 3.5 3"/><path d="M4 22c2.5-1.5 5.5-1.5 8 0s5.5 1.5 8 0c1.4-.8 2.8-1.1 4-1"/><path d="M18.5 8.5l4-1.5"/><path d="M9.5 8.5l-4-1.5"/></svg>',
    2: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V11l4-3v13"/><path d="M18 21V8l4 3v10"/><path d="M10 15c2.2-2 5.8-2 8 0"/><path d="M4 21h20"/><path d="M14 5v3"/></svg>',
    3: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9.5c4.5 1.2 13.5 1.2 18 0"/><path d="M7 13h14"/><path d="M9.5 10v11"/><path d="M18.5 10v11"/><path d="M14 10v3"/></svg>',
    4: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4l3.2 17H10.8L14 4z"/><ellipse cx="14" cy="14" rx="10" ry="3.8" transform="rotate(-18 14 14)"/><path d="M8 22h12"/></svg>'
  };

  /* 远征主页规则小图标 */
  const PILLAR_ICON_SVG = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="11" height="14" rx="2"/><path d="M9 5V3.8A1.8 1.8 0 0 1 10.8 2h7.4A1.8 1.8 0 0 1 20 3.8v11.4a1.8 1.8 0 0 1-1.8 1.8H15"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="17" height="12.5" rx="2.2"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M12 11.5v3.5"/><circle cx="12" cy="11.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.3 5.7L20 11l-5.7 2.3L12 19l-2.3-5.7L4 11l5.7-2.3L12 3z"/></svg>'
  ];

  /* 15 种唯一祝福专属塔罗线绘 SVG 图标 */
  const RELIC_ICON_SVG = {
    pack_plus_2: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="20" height="13.5" rx="3"/><path d="M9.5 9V7A2.5 2.5 0 0 1 12 4.5h4A2.5 2.5 0 0 1 18.5 7v2"/><path d="M4 13.5h20"/><path d="M14 11.5v5"/><path d="M11.5 14h5"/></svg>',
    hand_plus_2: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="7" width="11" height="15.5" rx="2" transform="rotate(-8 10 14.5)"/><rect x="12.5" y="6" width="11" height="15.5" rx="2" transform="rotate(8 18 13.5)"/><path d="M18 11.5v4"/><path d="M16 13.5h4"/></svg>',
    enemy_hand_minus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 18.8A8.2 8.2 0 0 1 9.2 8.5a8.5 8.5 0 1 0 10.3 10.3z"/><path d="M16.5 9.5h5.5"/></svg>',
    enemy_ai_down: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12c2.5-2 5.5-2 8 0s5.5 2 8 0"/><path d="M4 17c2.8-2 6-2 8.8 0s6 2 8.8 0"/><circle cx="10" cy="7.5" r="2"/><circle cx="18.5" cy="8.5" r="1.4"/><path d="M14 20.5v3.5m0 0-2-2m2 2 2-2"/></svg>',
    gold_fast_cd: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4v20"/><path d="M5.3 9l17.4 10"/><path d="M22.7 9L5.3 19"/><path d="M11.5 6.2L14 8.5l2.5-2.3"/><path d="M11.5 21.8L14 19.5l2.5 2.3"/></svg>',
    cai_cd_minus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="14" cy="14" rx="10.5" ry="4.6" transform="rotate(-24 14 14)"/><path d="M14 6.5l1.6 4.9L20.5 13l-4.9 1.6L14 19.5l-1.6-4.9L7.5 13l4.9-1.6L14 6.5z"/></svg>',
    first_round_plus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.8 4L7.5 15.2h6.2L12.2 24l8.3-11.2h-6.2L15.8 4z"/></svg>',
    blank_plus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="2.2"/><path d="M14 5.5c2.2 0 3.2 2.4 2 4.3 2.1-.6 4.2.9 3.6 3.1-.5 1.9-2.7 2.2-4.2 1.1 1.5 1.4 1.2 3.8-.8 4.4-2.1.6-3.7-1.4-3.1-3.4-1.5 1.3-3.9.9-4.4-1.2-.5-2.1 1.5-3.6 3.5-2.9-1.2-1.9-.2-5.4 3.4-5.4z"/></svg>',
    sun_extra_draw: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="4.6"/><path d="M14 4.2v2.4M14 21.4v2.4M4.2 14h2.4M21.4 14h2.4M7.1 7.1l1.7 1.7M19.2 19.2l1.7 1.7M20.9 7.1l-1.7 1.7M8.8 19.2l-1.7 1.7"/></svg>',
    coffee_any_keep: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 12h13v5.5a5.5 5.5 0 0 1-5.5 5.5H11a5.5 5.5 0 0 1-5.5-5.5V12z"/><path d="M18.5 13.5h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M9.5 8.5c0-1.5 1.5-1.5 1.5-3"/><path d="M14 8.5c0-1.5 1.5-1.5 1.5-3"/></svg>',
    peek_two: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 14s4-6.2 10.5-6.2S24.5 14 24.5 14s-4 6.2-10.5 6.2S3.5 14 3.5 14z"/><circle cx="14" cy="14" r="3.2"/><circle cx="14" cy="14" r="1" fill="currentColor" stroke="none"/></svg>',
    revive_shield: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4.5c2.2 2.4 3.2 4.3 3.2 6a3.2 3.2 0 1 1-6.4 0c0-1.7 1-3.6 3.2-6z"/><rect x="10.5" y="14.5" width="7" height="9" rx="1.5"/><path d="M8 23.5h12"/></svg>',
    gain_gold_2: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="7" width="11" height="15" rx="2"/><path d="M12 7V5.5A1.5 1.5 0 0 1 13.5 4h7A1.5 1.5 0 0 1 22 5.5v13a1.5 1.5 0 0 1-1.5 1.5H17"/><path d="M11.5 12l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1 1-2.2z"/></svg>',
    gain_cai_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19a9 9 0 0 1 18 0"/><path d="M8.5 19a5.5 5.5 0 0 1 11 0"/><path d="M14 6.5l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2 1.2-2.8z"/></svg>',
    upgrade_pu_to_jin: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 5h7"/><path d="M11.5 5v5.2L6.8 19a3 3 0 0 0 2.6 4.5h9.2a3 3 0 0 0 2.6-4.5l-4.7-8.8V5"/><path d="M8.5 18h11"/><circle cx="14" cy="14.5" r="1" fill="currentColor" stroke="none"/></svg>'
  };

  function relicIconSvg(id) {
    return RELIC_ICON_SVG[id] || PILLAR_ICON_SVG[2];
  }

  /* ---------- 15 种唯一梦境祝福 & 打破规则底层奇物（全部不可重复选取） ---------- */
  const RELICS = [
    {
      id: 'pack_plus_2', cat: 'rule', catName: '打破规则', icon: '🧳', stackable: false,
      name: '扩容手提箱',
      desc: '卡包上限永久 +2（5 → 7），可储存更多保命火种，并从公共牌堆封印更多牌。'
    },
    {
      id: 'hand_plus_2', cat: 'rule', catName: '打破规则', icon: '🃏', stackable: false,
      name: '宽阔牌架',
      desc: '战斗中我方手牌上限永久 +2（12 → 14），夺牌滚雪球更从容。'
    },
    {
      id: 'enemy_hand_minus_1', cat: 'rule', catName: '打破规则', icon: '🌘', stackable: false,
      name: '梦境威压',
      desc: '除各关首领外，其余全部敌人的初始手牌数量 −1 张（最低 2 张）。'
    },
    {
      id: 'enemy_ai_down', cat: 'rule', catName: '打破规则', icon: '🫧', stackable: false,
      name: '微醺迷雾',
      desc: '除各关首领外，其余全部敌人的 AI 难度降低一级（困难→普通，普通→简单）。'
    },
    {
      id: 'gold_fast_cd', cat: 'bless', catName: '梦境祝福', icon: '❄️', stackable: false,
      name: '冰滴速冷',
      desc: '我方打出的全部「金卡」冷却 −1 回合（金卡零冷却连发！）。'
    },
    {
      id: 'cai_cd_minus_1', cat: 'bless', catName: '梦境祝福', icon: '✦', stackable: false,
      name: '星轨加速',
      desc: '我方「彩卡」基础冷却 −1 回合（2 → 1），高频释放绝招。'
    },
    {
      id: 'first_round_plus_1', cat: 'bless', catName: '梦境祝福', icon: '⚡', stackable: false,
      name: '先声夺人',
      desc: '每场战斗的第 1 回合，我方总点数额外 +1，抢占先手夺牌节奏。'
    },
    {
      id: 'blank_plus_1', cat: 'bless', catName: '梦境祝福', icon: '🌸', stackable: false,
      name: '留白生花',
      desc: '我方打出常驻「空白」牌的回合，我方总点数额外 +1 点。'
    },
    {
      id: 'sun_extra_draw', cat: 'bless', catName: '梦境祝福', icon: '☀️', stackable: false,
      name: '余晖共振',
      desc: '我方触发 ☀️ 朝晖彩卡或余晖效果时，额外多从牌堆抽 1 张牌。'
    },
    {
      id: 'coffee_any_keep', cat: 'bless', catName: '梦境祝福', icon: '☕', stackable: false,
      name: '双倍特调',
      desc: '我方 ☕️ 温杯彩卡即使搭配另一张彩卡，败局时依然保底回手。'
    },
    {
      id: 'peek_two', cat: 'bless', catName: '梦境祝福', icon: '🔍', stackable: false,
      name: '洞察镜片',
      desc: '每场战斗开局时，自动透视敌方初始手牌中的 2 张（直接记入已知牌）。'
    },
    {
      id: 'revive_shield', cat: 'rule', catName: '打破规则', icon: '🕯️', stackable: false,
      name: '不灭余烬',
      desc: '整趟远征生效 1 次：战败时不至于全灭，自动保住出战手牌中点数最高的 2 张带回营地。'
    },
    {
      id: 'gain_gold_2', cat: 'supply', catName: '牌库补给', icon: '✨', instant: true, stackable: false,
      name: '鎏金补给',
      desc: '立即从剩余 64 张牌池中随机获得 2 张「金卡」收入牌包，扩充战力与火种。'
    },
    {
      id: 'gain_cai_1', cat: 'supply', catName: '牌库补给', icon: '🌈', instant: true, stackable: false,
      name: '星虹馈赠',
      desc: '立即从剩余牌池中随机获得 1 张「彩卡」收入牌包（若 8 张彩卡已齐则改为 2 张金卡）。'
    },
    {
      id: 'upgrade_pu_to_jin', cat: 'supply', catName: '牌库淬炼', icon: '⚗️', instant: true, stackable: false,
      name: '炼金手冲',
      desc: '立即将牌包中随机 2 张「普卡」淬炼升级为同花色「金卡」（与剩余牌池守恒互换）。'
    }
  ];

  const RELIC_MAP = Object.create(null);
  RELICS.forEach((r) => { RELIC_MAP[r.id] = r; });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  /* ---------- 本地自动存档与远征生涯统计（绝不碰 qc_rank / qc_tea_v1） ---------- */
  function loadSave() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (raw && raw.ver === 1 && Array.isArray(raw.loadout) && Array.isArray(raw.pack)) {
        /* 兼容旧存档：把历史 surplus 合并进 pack，并校对 campPhase */
        if (Array.isArray(raw.surplus) && raw.surplus.length) {
          raw.pack = sortCardIds(raw.pack.concat(raw.surplus));
          raw.surplus = [];
        }
        if (!raw.campPhase) {
          const RE = window.RogueEngine;
          const mods = RE ? RE.compileMods(raw.relics) : { packCap: 5 };
          const totalCap = (RE ? RE.MAX_LOADOUT : 5) + mods.packCap;
          if (raw.loadout.length + raw.pack.length > totalCap) {
            raw.pack = sortCardIds(raw.pack.concat(raw.loadout));
            raw.loadout = [];
            raw.campPhase = 'discard';
          } else {
            raw.campPhase = 'equip';
          }
        }
        return raw;
      }
    } catch (e) {}
    return null;
  }

  function saveRun(run) {
    /* 教学关纯内存演练，绝不覆盖正式远征存档！ */
    if (run && run.isTutorial) return;
    try {
      if (run) localStorage.setItem(SAVE_KEY, JSON.stringify(run));
      else localStorage.removeItem(SAVE_KEY);
    } catch (e) {}
  }

  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || 'null');
      if (s && typeof s === 'object') {
        return { runs: s.runs | 0, clears: s.clears | 0, bestOrder: s.bestOrder | 0, bestLabel: s.bestLabel || '—' };
      }
    } catch (e) {}
    return { runs: 0, clears: 0, bestOrder: 0, bestLabel: '—' };
  }

  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function recordProgress(act, nodeIdx, clearedAll) {
    if ((act | 0) <= 0) return; // 教学关绝不污染正式生涯统计
    const st = loadStats();
    const order = clearedAll ? 29 : ((act - 1) * 7 + nodeIdx + 1);
    const label = clearedAll ? '全 4 幕通关' : (act + '-' + (nodeIdx + 1));
    if (order > st.bestOrder) {
      st.bestOrder = order;
      st.bestLabel = label;
    }
    if (clearedAll) st.clears++;
    saveStats(st);
  }

  function actOf(actNum) {
    if ((actNum | 0) === 0) return TUTORIAL_ACT;
    return ACTS[Math.max(0, Math.min(ACTS.length - 1, (actNum | 0) - 1))];
  }
  function nodeOf(actNum, nodeIdx) {
    const a = actOf(actNum);
    return a.nodes[Math.max(0, Math.min(a.nodes.length - 1, nodeIdx | 0))];
  }

  function allOwnedIds(run) {
    return [].concat(run.loadout || [], run.pack || [], run.surplus || []);
  }

  /* 将牌对象数组或 ID 数组按品质降序整理 */
  function sortCardIds(ids) {
    const RE = window.RogueEngine;
    return (ids || []).slice().sort((a, b) => {
      const ca = RE.cardFromId(a), cb = RE.cardFromId(b);
      if (!ca || !cb) return 0;
      if (cb.pts !== ca.pts) return cb.pts - ca.pts;
      return RE.TYPES.indexOf(ca.type) - RE.TYPES.indexOf(cb.type);
    });
  }

  function cardTileHtml(id, actionAttr, extraCls, badgeHtml) {
    const RE = window.RogueEngine;
    const c = RE.cardFromId(id);
    if (!c) return '';
    const m = window.CardArt ? CardArt.meta(c.type) : { key: 'blank', title: '' };
    const qCls = c.q === '彩' ? 'q-cai' : c.q === '金' ? 'q-jin' : 'q-pu';
    const sk = (c.q === '彩' && typeof SKILL_SHORT !== 'undefined' && SKILL_SHORT[c.type]) ? SKILL_SHORT[c.type] : '';
    return '<button type="button" class="rg-card ' + qCls + ' s-' + m.key + (extraCls ? ' ' + extraCls : '') + '" ' + actionAttr + ' data-cid="' + esc(id) + '">'
      + '<span class="rg-c-top"><b class="rg-c-pts">' + c.pts + '</b><i class="rg-c-q">' + c.q + '</i></span>'
      + (badgeHtml || '')
      + '<span class="rg-c-art">' + (window.CardArt ? CardArt.cardEmblemSvg(c.type, c.q) : '') + '</span>'
      + (sk ? '<span class="rg-c-sk">' + esc(sk) + '</span>' : '')
      + '</button>';
  }

  function recipeChipsHtml(recipe) {
    const cnt = { '彩': 0, '金': 0, '普': 0 };
    (recipe || []).forEach((q) => { if (cnt[q] !== undefined) cnt[q]++; });
    const parts = [];
    if (cnt['彩']) parts.push('<span class="rg-rec-chip is-cai">' + cnt['彩'] + ' 彩</span>');
    if (cnt['金']) parts.push('<span class="rg-rec-chip is-jin">' + cnt['金'] + ' 金</span>');
    if (cnt['普']) parts.push('<span class="rg-rec-chip is-pu">' + cnt['普'] + ' 普</span>');
    return parts.join('');
  }

  /* 抽取 3 个严格不重复、且从未选过的唯一奖励关选项 */
  function rollRewardChoices(run) {
    const RE = window.RogueEngine;
    const ownedSet = new Set([].concat(run.relics || [], run.claimedRewards || []));
    const basePool = RELICS.filter((r) => {
      if (ownedSet.has(r.id)) return false;
      if (r.id === 'upgrade_pu_to_jin') {
        const hasPu = allOwnedIds(run).some((id) => id.indexOf('|普|') >= 0);
        if (!hasPu) return false;
      }
      return true;
    });
    // 若剩余未获得祝福足够多，尽量避开上一座神龛刚展示过的项，保持新鲜感
    const prevSet = new Set(run.lastRewardChoices || []);
    const freshPool = basePool.filter((r) => !prevSet.has(r.id));
    const pool = freshPool.length >= 3 ? freshPool : basePool;

    const rng = RE.makeRng(((run.seed || 1) ^ ((run.act * 97 + run.nodeIdx * 31) * 2654435761)) >>> 0);
    const rulePool = RE.shuffle(pool.filter((r) => r.cat === 'rule'), rng);
    const blessPool = RE.shuffle(pool.filter((r) => r.cat === 'bless'), rng);
    const supPool = RE.shuffle(pool.filter((r) => r.cat === 'supply'), rng);
    const picked = [];
    const seen = new Set();
    const take = (arr) => {
      while (arr.length) {
        const item = arr.shift();
        if (!seen.has(item.id)) { seen.add(item.id); picked.push(item); return true; }
      }
      return false;
    };
    if (rulePool.length && rng() < 0.72) take(rulePool);
    if (blessPool.length) take(blessPool);
    if (supPool.length && rng() < 0.65) take(supPool);
    const rest = RE.shuffle(rulePool.concat(blessPool, supPool), rng);
    while (picked.length < 3 && rest.length) take(rest);
    // 兜底：若 freshPool 恰好少于 3 个有效项，从 basePool 补齐
    if (picked.length < 3) {
      const extra = RE.shuffle(basePool.filter((r) => !seen.has(r.id)), rng);
      while (picked.length < 3 && extra.length) take(extra);
    }
    const ids = picked.map((r) => r.id);
    run.lastRewardChoices = ids.slice();
    run.rewardRerolled = ids.map(() => false);
    run.rewardSeenThisShrine = ids.slice();
    return ids;
  }

  /* 单独刷新某 1 张祝福槽（每张限 1 次，且绝不出现本次神龛已出现过的项与已获得项） */
  function rerollRewardSlot(slotIdx) {
    if (!activeRun || !Array.isArray(activeRun.rewardChoices)) return;
    if (slotIdx < 0 || slotIdx >= activeRun.rewardChoices.length) return;
    if (!Array.isArray(activeRun.rewardRerolled)) activeRun.rewardRerolled = activeRun.rewardChoices.map(() => false);
    if (activeRun.rewardRerolled[slotIdx]) return;
    if (!Array.isArray(activeRun.rewardSeenThisShrine)) activeRun.rewardSeenThisShrine = activeRun.rewardChoices.slice();

    const blocked = new Set([].concat(
      activeRun.relics || [],
      activeRun.claimedRewards || [],
      activeRun.rewardChoices || [],
      activeRun.rewardSeenThisShrine || []
    ));
    const candidates = RELICS.filter((r) => {
      if (blocked.has(r.id)) return false;
      if (r.id === 'upgrade_pu_to_jin') {
        const hasPu = allOwnedIds(activeRun).some((id) => id.indexOf('|普|') >= 0);
        if (!hasPu) return false;
      }
      return true;
    });
    if (!candidates.length) return;
    const nextR = candidates[Math.floor(Math.random() * candidates.length)];
    activeRun.rewardChoices[slotIdx] = nextR.id;
    activeRun.rewardRerolled[slotIdx] = true;
    activeRun.rewardSeenThisShrine.push(nextR.id);
    activeRun.lastRewardChoices = activeRun.rewardChoices.slice();
    justRerolledSlot = slotIdx;
    saveRun(activeRun);
    playSfx('deal');
    renderReward();
  }

  /* ---------- UI 控制器 & FLIP 丝滑移牌动画 ---------- */
  let hostEl = null;
  let bridge = null; // { startBattle(opts), onPlaqueUpdate(run), sfx(name) }
  let activeRun = null;
  let view = 'title'; // 'title' | 'draft' | 'camp' | 'reward' | 'victory' | 'defeat'
  let draftSel = { '彩': [], '金': [], '普': [] };
  let discardSel = [];
  let voluntaryDiscard = false;
  let lastToggledDropId = '';
  let isVanishingDiscard = false;
  let justRerolledSlot = -1;

  /* FLIP：同步应用逆位移（杜绝 1 帧闪烁）→ 下一帧丝滑滑翔到目标卡槽 */
  function withCardFlip(mutateAndRender) {
    if (!hostEl) { mutateAndRender(); return; }
    const before = new Map();
    hostEl.querySelectorAll('.rg-card[data-cid]').forEach((el) => {
      before.set(el.getAttribute('data-cid'), el.getBoundingClientRect());
    });
    mutateAndRender();
    const moved = [];
    hostEl.querySelectorAll('.rg-card[data-cid]').forEach((el) => {
      const cid = el.getAttribute('data-cid');
      const oldR = before.get(cid);
      if (!oldR) return;
      const newR = el.getBoundingClientRect();
      const dx = oldR.left - newR.left;
      const dy = oldR.top - newR.top;
      if (Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5) return;
      el.style.transition = 'none';
      el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(1.03)';
      el.style.zIndex = '12';
      moved.push(el);
    });
    if (!moved.length) return;
    void hostEl.offsetHeight;
    requestAnimationFrame(() => {
      moved.forEach((el) => {
        el.style.transition = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = '';
        const cleanup = () => {
          el.style.transition = '';
          el.style.zIndex = '';
        };
        el.addEventListener('transitionend', cleanup, { once: true });
        setTimeout(cleanup, 340);
      });
    });
  }

  function notifyPlaque() {
    if (bridge && bridge.onPlaqueUpdate) {
      bridge.onPlaqueUpdate(activeRun && activeRun.isTutorial ? activeRun : (activeRun || loadSave()));
    }
  }

  function isInTutorial() {
    return !!(activeRun && activeRun.isTutorial);
  }

  function currentRun() {
    return activeRun;
  }

  /* 启动浓缩教学关（3 站畅快体验：跳过选牌直配 5 张 → T-1 战斗 → T-2 宝箱刷新 → 休整弃牌选牌 → T-3 精英结业） */
  function startTutorial() {
    discardSel = [];
    voluntaryDiscard = false;
    lastToggledDropId = '';
    isVanishingDiscard = false;
    activeRun = {
      ver: 1,
      isTutorial: true,
      screen: 'camp',
      campPhase: 'equip',
      act: 0,
      nodeIdx: 0,
      loadout: sortCardIds(['☀️|彩|1', '☘️|金|1', '☕️|金|1', '🌙|普|1', '༄|普|1']),
      pack: [],
      surplus: [],
      relics: [],
      claimedRewards: [],
      lastRewardChoices: [],
      reviveUsed: false,
      rewardChoices: null,
      rewardRerolled: null,
      rewardSeenThisShrine: null,
      pendingNotice: null,
      battlesWon: 0,
      battlesLost: 0,
      totalRounds: 0,
      seed: (Date.now() & 0x7fffffff) || 1
    };
    view = 'camp';
    playSfx('deal');
    render();
    notifyPlaque();
  }

  /* 随时安全退出教学关，回到远征主页且完全不伤正式存档 */
  function exitTutorial() {
    discardSel = [];
    voluntaryDiscard = false;
    lastToggledDropId = '';
    isVanishingDiscard = false;
    activeRun = loadSave();
    view = 'title';
    render();
    notifyPlaque();
  }

  function playSfx(name) {
    if (bridge && bridge.sfx) bridge.sfx(name);
  }

  function init(containerEl, callbacks) {
    hostEl = containerEl;
    bridge = callbacks || {};
    activeRun = loadSave();
    notifyPlaque();
  }

  function openTitle() {
    activeRun = loadSave();
    view = 'title';
    render();
    notifyPlaque();
  }

  function startNewDraft() {
    draftSel = { '彩': [], '金': [], '普': [] };
    view = 'draft';
    playSfx('pick');
    render();
  }

  function continueSaved() {
    activeRun = loadSave();
    if (!activeRun) { startNewDraft(); return; }
    discardSel = [];
    voluntaryDiscard = false;
    if (activeRun.screen === 'reward') view = 'reward';
    else if (activeRun.screen === 'victory') view = 'victory';
    else if (activeRun.screen === 'defeat') view = 'defeat';
    else view = 'camp';
    playSfx('pick');
    render();
    notifyPlaque();
  }

  /* 开局选完 [1彩 + 2金 + 2普] 正式建立远征存档 */
  function commitDraft() {
    if (draftSel['彩'].length !== 1 || draftSel['金'].length !== 2 || draftSel['普'].length !== 2) return;
    const st = loadStats();
    st.runs++;
    saveStats(st);
    const loadout = sortCardIds([].concat(draftSel['彩'], draftSel['金'], draftSel['普']));
    activeRun = {
      ver: 1,
      screen: 'camp',
      campPhase: 'equip',
      act: 1,
      nodeIdx: 0,
      loadout,
      pack: [],
      surplus: [],
      relics: [],
      claimedRewards: [],
      lastRewardChoices: [],
      reviveUsed: false,
      rewardChoices: null,
      pendingNotice: { kind: 'info', title: '远征启程 · 第一幕 汐凪海雾', body: '已携 5 张自选起始手牌入场（可点卡牌存入牌包留作火种）。点击下方「出战 1-1」打响第一战！' },
      battlesWon: 0,
      battlesLost: 0,
      totalRounds: 0,
      seed: (Date.now() & 0x7fffffff) || 1
    };
    discardSel = [];
    voluntaryDiscard = false;
    saveRun(activeRun);
    recordProgress(1, 0, false);
    view = 'camp';
    playSfx('deal');
    render();
    notifyPlaque();
  }

  /* 进入休整期：不自动帮玩家选牌，将全部持有牌（上局留存手牌 + 牌包 + 掉落/补给）统一收进「牌包」，
     若超出总上限（5 出战 + 卡包上限），强制先走步骤 ① 弃牌流程，再进入步骤 ② 挑选出战手牌！ */
  function enterCampPool(run, extraCardIds) {
    const RE = window.RogueEngine;
    const mods = RE.compileMods(run.relics);
    const seen = new Set();
    const combined = [].concat(run.loadout || [], run.pack || [], run.surplus || [], extraCardIds || []).filter((id) => {
      if (!RE.cardFromId(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    run.pack = sortCardIds(combined);
    run.loadout = [];
    run.surplus = [];
    const totalCap = RE.MAX_LOADOUT + mods.packCap;
    run.campPhase = run.pack.length > totalCap ? 'discard' : 'equip';
    discardSel = [];
    voluntaryDiscard = false;
  }

  /* 战斗结束回调：由 game.js 在肉鸽战斗分出胜负后调用 */
  function onBattleFinish(g) {
    const RE = window.RogueEngine;
    if (!activeRun || !g || !g._rogue) return null;
    const node = nodeOf(activeRun.act, activeRun.nodeIdx);
    activeRun.totalRounds += (g.round || 0);

    /* 1) 平局：全部手牌与牌包汇入休整牌包，由玩家重新整理与选牌后再战本节点 */
    if (g.winner === 'draw') {
      const kept = RE.specOf(g.me.hand).map((c) => c.id);
      activeRun.loadout = [];
      enterCampPool(activeRun, kept);
      activeRun.screen = 'camp';
      activeRun.pendingNotice = { kind: 'info', title: '平局休整', body: '双方势均力敌，手牌已全部收入牌包。请整理并重新挑选出战手牌后再战 ' + node.label + '。' };
      saveRun(activeRun);
      notifyPlaque();
      return { outcome: 'draw', summary: '平局休整 · 全部手牌归入牌包，重新整备后再战 ' + node.label };
    }

    /* 2) 战败：丢掉出战手牌进牌堆（若持有未用过的「不灭余烬」则保住点数最高 2 张！） */
    if (g.winner === 'ai') {
      activeRun.battlesLost++;
      const mods = RE.compileMods(activeRun.relics);
      let savedCards = [];
      if (mods.reviveShield && !activeRun.reviveUsed) {
        activeRun.reviveUsed = true;
        const sortedBattle = RE.specOf(g.me.hand).slice().sort((a, b) => b.pts - a.pts);
        savedCards = sortedBattle.slice(0, 2).map((c) => c.id);
      }
      // 原卡包 + 可能的余烬保底
      const survivingPack = sortCardIds((activeRun.pack || []).concat(savedCards));
      if (survivingPack.length > 0) {
        // 只要卡包有牌，绝不判失败！全部火种留在牌包中，让玩家手动挑选出战
        activeRun.loadout = [];
        activeRun.pack = survivingPack;
        activeRun.surplus = [];
        enterCampPool(activeRun, []);
        activeRun.screen = 'camp';
        activeRun.pendingNotice = {
          kind: 'warn',
          title: savedCards.length ? '🕯️ 不灭余烬发动 · 携火种重整旗鼓！' : '出战手牌散入梦海 · 启用卡包火种再战！',
          body: (savedCards.length ? '已保住出战手牌中最高点数的 ' + savedCards.length + ' 张牌。' : '本局带入的手牌已全部归还公共牌堆。')
            + '牌包尚余 ' + survivingPack.length + ' 张火种，请挑选下一战手牌再次挑战 ' + node.label + '！'
        };
        saveRun(activeRun);
        notifyPlaque();
        return {
          outcome: 'revive',
          surviving: survivingPack.length,
          shieldUsed: savedCards.length > 0,
          summary: '出战手牌回归牌堆 · 牌包尚余 ' + survivingPack.length + ' 张火种，返回营地重战 ' + node.label
        };
      } else if (activeRun.isTutorial) {
        // 教学关容错：即使意外战败也不强制中断，温柔补回 3 张演示牌方便重打或随时退出
        activeRun.loadout = [];
        activeRun.pack = sortCardIds(['☀️|彩|1', '☘️|金|1', '☕️|金|1']);
        activeRun.surplus = [];
        activeRun.campPhase = 'equip';
        activeRun.screen = 'camp';
        activeRun.pendingNotice = {
          kind: 'warn',
          title: '教学演练提示：卡包火种的重要性',
          body: '在正式远征中，若战败时牌包为空就会梦醒结束；教学关已为你补回 3 张演示牌，可点「出战」重试或随时点「退出教学」。'
        };
        notifyPlaque();
        return { outcome: 'revive', surviving: 3, shieldUsed: false, summary: '教学演示：战败会失去出战手牌，平时记得留几张火种在牌包里哦！' };
      } else {
        // 手牌全灭且卡包为空 → 本场远征彻底失败！
        activeRun.loadout = [];
        activeRun.pack = [];
        activeRun.surplus = [];
        activeRun.screen = 'defeat';
        saveRun(null); // 失败后清空活跃存档
        notifyPlaque();
        return {
          outcome: 'gameover',
          summary: '手牌与卡包火种皆已耗尽 · 止步于 ' + node.label + '（' + node.name + '）'
        };
      }
    }

    /* 3) 胜利：保留当局所有手牌 + 精英掉落，全部收入牌包等待休整整理 + 推进节点！ */
    activeRun.battlesWon++;
    const keptIds = RE.specOf(g.me.hand).map((c) => c.id);
    let dropCard = null;
    if (node.type === 'elite') {
      const ownedNow = keptIds.concat(activeRun.pack || []);
      dropCard = RE.rollEliteDrop(ownedNow);
      if (dropCard) keptIds.push(dropCard.id);
    }

    // 教学关第 3 站 (T-3 巡夜教官) 胜利 → 圆满结业！
    if (activeRun.isTutorial && activeRun.nodeIdx >= TUTORIAL_ACT.nodes.length - 1) {
      activeRun.loadout = [];
      enterCampPool(activeRun, keptIds);
      activeRun.screen = 'victory';
      notifyPlaque();
      return {
        outcome: 'tutorial_clear',
        dropCard,
        summary: '✦ 梦境远征教学关圆满结业！正式远征等你启程'
      };
    }

    // 检查是否通关最终 Boss (4-7)
    if (!activeRun.isTutorial && activeRun.act >= 4 && activeRun.nodeIdx >= 6) {
      activeRun.loadout = [];
      enterCampPool(activeRun, keptIds);
      activeRun.screen = 'victory';
      recordProgress(4, 6, true);
      saveRun(null); // 通关清空进行中存档，保留统计
      notifyPlaque();
      return {
        outcome: 'clear',
        dropCard,
        summary: '✦ 梦境远征全 4 幕通关！共历经 ' + activeRun.totalRounds + ' 回合'
      };
    }

    // 推进到下一节点
    let actCleared = false;
    if (activeRun.nodeIdx >= 6) {
      activeRun.act++;
      activeRun.nodeIdx = 0;
      actCleared = true;
    } else {
      activeRun.nodeIdx++;
    }
    recordProgress(activeRun.act, activeRun.nodeIdx, false);
    activeRun.loadout = [];
    enterCampPool(activeRun, keptIds);

    const modsNow = RE.compileMods(activeRun.relics);
    const totalCapNow = RE.MAX_LOADOUT + modsNow.packCap;
    const overCnt = Math.max(0, activeRun.pack.length - totalCapNow);

    const nextNode = nodeOf(activeRun.act, activeRun.nodeIdx);
    if (nextNode.type === 'reward') {
      activeRun.rewardChoices = rollRewardChoices(activeRun);
      activeRun.screen = 'reward';
    } else {
      activeRun.screen = 'camp';
    }

    const noticeParts = [];
    if (dropCard) {
      const m = window.CardArt ? CardArt.meta(dropCard.type) : { title: dropCard.type };
      noticeParts.push('精英战利品：获得「' + m.title + '·' + dropCard.q + dropCard.pts + '」');
    }
    if (actCleared) {
      const newAct = actOf(activeRun.act);
      noticeParts.push('迈入第 ' + newAct.roman + ' 幕 · ' + newAct.name + '（本幕补牌窗口 ' + newAct.dealWindow + ' 回合）');
    }
    if (overCnt > 0) {
      noticeParts.push('全部 ' + activeRun.pack.length + ' 张牌已收入牌包，超出总上限 ' + totalCapNow + ' 张，请先至少弃置 ' + overCnt + ' 张回公共牌堆');
    } else {
      noticeParts.push('全部 ' + activeRun.pack.length + ' 张牌已收入牌包，请手动挑选下一战的出战手牌');
    }
    activeRun.pendingNotice = {
      kind: 'win',
      title: node.type === 'boss' ? ('✦ 首领「' + node.name + '」已击破！') : (node.label + ' 胜利 · 带回 ' + keptIds.length + ' 张手牌'),
      body: noticeParts.join(' · ')
    };

    saveRun(activeRun);
    notifyPlaque();
    return {
      outcome: 'win',
      dropCard,
      nextIsReward: nextNode.type === 'reward',
      summary: (dropCard ? ('精英掉落「' + (window.CardArt ? CardArt.meta(dropCard.type).title : '') + '·' + dropCard.q + '」 · ') : '')
        + '保留 ' + keptIds.length + ' 张牌 → 前往 ' + nextNode.label + '（' + NODE_FULL[nextNode.type] + '）'
    };
  }

  /* 从战斗结算弹层点击「继续远征」进入下一屏幕（营地 / 奖励 / 通关 / 失败） */
  function proceedAfterBattle() {
    if (!activeRun) { openTitle(); return; }
    discardSel = [];
    voluntaryDiscard = false;
    if (activeRun.screen === 'reward') view = 'reward';
    else if (activeRun.screen === 'victory') view = 'victory';
    else if (activeRun.screen === 'defeat') view = 'defeat';
    else view = 'camp';
    render();
    notifyPlaque();
  }

  /* 领取奖励关三选一（严格唯一，领取后永不再出现） */
  function claimReward(relicId) {
    const RE = window.RogueEngine;
    const r = RELIC_MAP[relicId];
    if (!activeRun || !r) return;
    if (!Array.isArray(activeRun.claimedRewards)) activeRun.claimedRewards = [];
    if (activeRun.relics.indexOf(relicId) >= 0 || activeRun.claimedRewards.indexOf(relicId) >= 0) return;
    activeRun.claimedRewards.push(relicId);
    let bodyNote = '已生效：' + r.name + ' — ' + r.desc;

    if (r.instant) {
      const owned = allOwnedIds(activeRun);
      if (r.id === 'gain_gold_2') {
        const gained = RE.rollCardsFromRemaining(owned, ['金', '金']);
        const names = gained.map((c) => (window.CardArt ? CardArt.meta(c.type).title : c.type) + '·' + c.q);
        enterCampPool(activeRun, gained.map((c) => c.id));
        bodyNote = gained.length ? ('从剩余牌池获得：' + names.join('、') + '，已汇入牌包') : '牌池已空，无新牌可获';
      } else if (r.id === 'gain_cai_1') {
        const gained = RE.rollCardsFromRemaining(owned, ['彩']);
        const extra = (gained.length && gained[0].q !== '彩') ? RE.rollCardsFromRemaining(owned.concat(gained[0].id), ['金']) : [];
        const allG = gained.concat(extra);
        const names = allG.map((c) => (window.CardArt ? CardArt.meta(c.type).title : c.type) + '·' + c.q);
        enterCampPool(activeRun, allG.map((c) => c.id));
        bodyNote = allG.length ? ('从剩余牌池获得：' + names.join('、') + '，已汇入牌包') : '牌池已空';
      } else if (r.id === 'upgrade_pu_to_jin') {
        // 守恒升级：把牌包中最多 2 张普卡换为剩余牌池中的同花色金卡
        enterCampPool(activeRun, []);
        const usedSet = new Set(activeRun.pack);
        const remPool = RE.makePool64().filter((c) => !usedSet.has(c.id));
        let upgraded = 0;
        const upgradedNames = [];
        for (let i = 0; i < activeRun.pack.length && upgraded < 2; i++) {
          const c = RE.cardFromId(activeRun.pack[i]);
          if (!c || c.q !== '普') continue;
          const jinIdx = remPool.findIndex((x) => x.type === c.type && x.q === '金');
          const fallbackIdx = jinIdx >= 0 ? jinIdx : remPool.findIndex((x) => x.q === '金');
          if (fallbackIdx < 0) continue;
          const nextC = remPool.splice(fallbackIdx, 1)[0];
          activeRun.pack[i] = nextC.id;
          upgraded++;
          upgradedNames.push((window.CardArt ? CardArt.meta(nextC.type).title : nextC.type) + '·金');
        }
        activeRun.pack = sortCardIds(activeRun.pack);
        bodyNote = upgraded > 0 ? ('淬炼完成：' + upgradedNames.join('、') + ' 已加入牌包！') : '当前暂无可淬炼的普卡或剩余金卡。';
      }
    } else {
      activeRun.relics.push(r.id);
      enterCampPool(activeRun, []);
    }

    activeRun.rewardChoices = null;
    activeRun.rewardRerolled = null;
    activeRun.rewardSeenThisShrine = null;
    const maxNodeIdx = activeRun.isTutorial ? (TUTORIAL_ACT.nodes.length - 1) : 6;
    activeRun.nodeIdx = Math.min(maxNodeIdx, activeRun.nodeIdx + 1);
    activeRun.screen = 'camp';
    const modsAfter = RE.compileMods(activeRun.relics);
    const totalCapAfter = RE.MAX_LOADOUT + modsAfter.packCap;
    /* 教学关专属：若步入 T-3 营地前牌数未超上限，顺手补足至 totalCap + 2 张演示牌，保证玩家亲手体验一次「步骤 ① 强制弃牌 → 步骤 ② 手动挑牌」 */
    if (activeRun.isTutorial && activeRun.pack.length <= totalCapAfter) {
      const needDemo = (totalCapAfter + 2) - activeRun.pack.length;
      const demoRecipe = [];
      for (let di = 0; di < needDemo; di++) demoRecipe.push(di === 0 ? '金' : '普');
      const demoCards = RE.rollCardsFromRemaining(allOwnedIds(activeRun), demoRecipe);
      if (demoCards.length) enterCampPool(activeRun, demoCards.map((c) => c.id));
    }
    const overAfter = Math.max(0, activeRun.pack.length - totalCapAfter);
    if (overAfter > 0) {
      bodyNote += ' · 当前共 ' + activeRun.pack.length + ' 张牌（总上限 ' + totalCapAfter + ' 张），请先至少弃置 ' + overAfter + ' 张。';
    }
    activeRun.pendingNotice = activeRun.isTutorial
      ? null
      : { kind: 'win', title: r.icon + ' 获得「' + r.name + '」', body: bodyNote };
    recordProgress(activeRun.act, activeRun.nodeIdx, false);
    saveRun(activeRun);
    view = 'camp';
    playSfx('win');
    render();
    notifyPlaque();
  }

  /* 发起当前节点的战斗 */
  function launchCurrentBattle() {
    const RE = window.RogueEngine;
    if (!activeRun || !bridge || !bridge.startBattle) return;
    const mods = RE.compileMods(activeRun.relics);
    if (activeRun.campPhase === 'discard' || voluntaryDiscard) return;
    if (activeRun.loadout.length < 1 || activeRun.loadout.length > RE.MAX_LOADOUT) return;
    if (activeRun.pack.length > mods.packCap) return;

    const actObj = actOf(activeRun.act);
    const node = nodeOf(activeRun.act, activeRun.nodeIdx);
    if (node.type === 'reward') {
      activeRun.rewardChoices = activeRun.rewardChoices || rollRewardChoices(activeRun);
      activeRun.screen = 'reward';
      view = 'reward';
      saveRun(activeRun);
      render();
      return;
    }

    activeRun.pendingNotice = null;
    saveRun(activeRun);
    playSfx('deal');
    const tutTip = activeRun.isTutorial
      ? (activeRun.nodeIdx === 0
        ? '远征手牌上限高达 12 张，且牌包里的牌绝不会出现在对手手中。轻松赢下这局，就会带回全部手牌前往宝箱神龛！'
        : '你刚领取的唯一祝福已自动生效！打赢这位精英教官就能体验精英战利品掉落（15%普/80%金/5%彩）并圆满结业！')
      : '';

    bridge.startBattle({
      seed: (Date.now() & 0x7fffffff) || 1,
      act: activeRun.act,
      actName: actObj.name,
      nodeIdx: activeRun.nodeIdx,
      nodeType: node.type,
      nodeLabel: node.label,
      enemyName: node.name,
      enemyAi: node.ai,
      enemyRecipe: node.recipe,
      isBoss: node.type === 'boss',
      isTutorial: !!activeRun.isTutorial,
      tutorialTip: tutTip,
      dealWindow: actObj.dealWindow,
      loadoutIds: activeRun.loadout.slice(),
      packIds: activeRun.pack.slice(),
      relics: activeRun.relics.slice()
    });
  }

  /* 教学关顶部常驻导览横幅（清晰一步一步说明，且右上角随时可点「退出教学」） */
  function tutorialGuideHtml(run, stageKey, mustDrop) {
    if (!run || !run.isTutorial) return '';
    let stepTag = '教学 1 / 4';
    let title = '认识出战卡槽与「牌包 = 命条」';
    let body = '已为你配好 5 张教学起手牌！点击任意出战牌即可滑入下方 <b>牌包保险箱（上限 5 张）</b>：留在牌包里的牌绝不会出现在敌方手中；而且 <b>战败只会丢失出战手牌，只要牌包里还留有 ≥1 张火种就不会结束远征，可回营地重战</b>（牌尽包空才梦醒结束）。试着滑 1 张入包，或直接点左侧「出战 T-1」打响第一战吧！';
    if (stageKey === 'reward') {
      stepTag = '教学 2 / 4';
      title = '宝箱神龛 · 唯一祝福与单卡刷新';
      body = '每次抵达宝箱节点可三选一，所有祝福 <b>全局唯一、永不重复</b>。先试试点某张祝福卡右下角的 <b>「↻ 刷新 1/1」</b> 换一张没见过的祝福，再挑 1 张最合心意的收下吧！';
    } else if (stageKey === 'camp_discard') {
      stepTag = '教学 3 / 4';
      title = '休整第 ① 步：总牌数超上限时先弃牌';
      body = '每次战后所有牌都会统一汇入牌包（系统绝不代选）。这里为你补齐了演示牌：当总牌数超出「5 出战 + 牌包上限」时，请先点选至少 <b>' + (mustDrop || 1) + '</b> 张牌打上朱砂「弃」印（也可点「标选最低点」），确认放回公共牌堆后再进入选牌！';
    } else if (stageKey === 'camp_equip_final') {
      stepTag = '教学 4 / 4';
      title = '休整第 ② 步：挑下一战手牌 & 迎战精英';
      body = '弃牌完成！现在从下方牌包点选 1~5 张滑入出战卡槽，并留几张好牌在牌包里当作保命火种。整备完毕后点左侧 <b>「出战 T-3」</b>，带着刚选的祝福赢下精英教官即可结业！';
    }
    return '<aside class="rg-tut-banner" role="region" aria-label="远征新手教学导览">'
      + '<div class="rg-tb-top">'
      + '<span class="rg-tb-step">' + stepTag + '</span>'
      + '<strong>' + title + '</strong>'
      + '<button type="button" class="rg-tut-exit-btn" data-exit-tutorial="1">退出教学 ✕</button>'
      + '</div>'
      + '<p>' + body + '</p>'
      + '</aside>';
  }

  /* ---------- 渲染各屏 ---------- */
  function mapBarHtml(run) {
    const actObj = actOf(run.act);
    const mods = window.RogueEngine.compileMods(run.relics);
    const trackParts = [];
    actObj.nodes.forEach((n, i) => {
      const done = i < run.nodeIdx;
      const cur = i === run.nodeIdx;
      if (i > 0) {
        const lineDone = i <= run.nodeIdx;
        trackParts.push('<span class="rg-node-line' + (lineDone ? ' is-done' : '') + '" aria-hidden="true"></span>');
      }
      trackParts.push(
        '<div class="rg-node is-' + n.type + (done ? ' is-done' : cur ? ' is-cur' : '') + '" title="' + esc(n.label + ' ' + n.name + '（' + NODE_FULL[n.type] + '）') + '">'
        + '<span class="rg-node-dot">' + (done ? NODE_ICON_SVG.done : nodeIconSvg(n.type)) + '</span>'
        + '<span class="rg-node-lbl"><b>' + esc(n.label) + '</b><i>' + esc(NODE_SHORT[n.type]) + '</i></span>'
        + '</div>'
      );
    });

    return '<div class="rg-map-bar is-act-' + (run.isTutorial ? '1 is-tut-bar' : actObj.act) + '">'
      + '<div class="rg-map-head">'
      + '<div class="rg-map-title">'
      + '<span class="rg-act-crest" aria-hidden="true">' + (ACT_ICON_SVG[run.isTutorial ? 1 : actObj.act] || '') + '</span>'
      + '<div><span class="rg-kicker">' + esc(actObj.en) + '</span>'
      + '<h2>' + (run.isTutorial ? esc(actObj.name) : ('第 ' + actObj.roman + ' 幕 · ' + esc(actObj.name))) + '</h2></div>'
      + '</div>'
      + '<div class="rg-map-meta">'
      + '<span class="rg-meta-chip">补牌 <b>' + actObj.dealWindow + '</b> 回合</span>'
      + '<span class="rg-meta-chip">手牌上限 <b>' + mods.handCap + '</b></span>'
      + '<span class="rg-meta-chip">卡包上限 <b>' + mods.packCap + '</b></span>'
      + (run.isTutorial ? '' : '<button type="button" class="dc-link-btn" id="rgBackTitleBtn">返回远征首页</button>')
      + '</div></div>'
      + '<div class="rg-nodes-track">' + trackParts.join('') + '</div>'
      + '</div>';
  }

  function relicsStripHtml(relicIds) {
    const uniq = Array.from(new Set(relicIds || [])).filter((id) => !!RELIC_MAP[id]);
    if (!uniq.length) {
      return '<div class="rg-relics-empty">尚未获得梦境祝福（抵达宝箱节点即可三选一，全部唯一不重复）</div>';
    }
    return '<div class="rg-relics-list">' + uniq.map((id) => {
      const r = RELIC_MAP[id];
      return '<span class="rg-relic-pill is-' + r.cat + '" title="' + esc(r.desc) + '">'
        + '<i class="rg-rp-ico" aria-hidden="true">' + relicIconSvg(r.id) + '</i><b>' + esc(r.name) + '</b></span>';
    }).join('') + '</div>';
  }

  function renderTitle() {
    const saved = loadSave();
    const st = loadStats();
    const savedNode = saved ? nodeOf(saved.act, saved.nodeIdx) : null;
    const savedAct = saved ? actOf(saved.act) : null;

    const rulesData = [
      { no: '01', title: '64 张大牌池全局守恒', desc: '8 花色 ×（4 普 · 3 金 · 1 彩）；卡包里的牌物理封存，绝不会落入敌手。' },
      { no: '02', title: '牌包即命条与保险箱', desc: '战后全数入包整理，每战携 1~5 张出战、留存至多 5 张火种；牌尽包空方为梦醒。' },
      { no: '03', title: '唯一梦境祝福与破局奇物', desc: '宝箱神龛三选一且永不重复，精英掉落 15% 普 / 80% 金 / 5% 彩，构筑专属流派。' }
    ];
    const rulesListHtml = rulesData.map((p, i) =>
      '<div class="rg-ledger-item">'
      + '<span class="rg-ledger-ico" aria-hidden="true">' + PILLAR_ICON_SVG[i] + '</span>'
      + '<div class="rg-ledger-copy"><div class="rg-ledger-top"><b>' + p.title + '</b><em>' + p.no + '</em></div><span>' + p.desc + '</span></div>'
      + '</div>'
    ).join('');

    const actsHtml = ACTS.map((a, idx) => {
      const miniNodes = a.nodes.map((n) =>
        '<span class="rg-mini-n is-' + n.type + '" title="' + esc(n.label + ' ' + NODE_FULL[n.type]) + '">' + nodeIconSvg(n.type) + '</span>'
      ).join('');
      return (idx > 0 ? '<span class="rg-act-bridge" aria-hidden="true"></span>' : '')
        + '<article class="rg-act-card is-act-' + a.act + '">'
        + '<div class="rg-act-card-top">'
        + '<span class="rg-act-emblem" aria-hidden="true">' + (ACT_ICON_SVG[a.act] || '') + '</span>'
        + '<span class="rg-act-deal">补牌 ' + a.dealWindow + ' 回合</span>'
        + '</div>'
        + '<span class="rg-act-roman">ACT ' + a.roman + '</span>'
        + '<strong>' + esc(a.name) + '</strong>'
        + '<p class="rg-act-tag">' + esc(a.tagline || '') + '</p>'
        + '<div class="rg-mini-trail">' + miniNodes + '</div>'
        + '</article>';
    }).join('');

    const actionHtml = saved
      ? '<div class="rg-save-bookmark">'
        + '<div class="rg-sb-head">'
        + '<span class="rg-sb-crest is-' + savedNode.type + '" aria-hidden="true">' + nodeIconSvg(savedNode.type) + '</span>'
        + '<div class="rg-sb-meta">'
        + '<span class="rg-save-tag">续行书签 · 自动存档</span>'
        + '<strong>第 ' + savedAct.roman + ' 幕 · ' + esc(savedAct.name) + ' · ' + esc(savedNode.label) + '（' + esc(NODE_FULL[savedNode.type]) + '）</strong>'
        + '<small>行囊总计 ' + (saved.loadout.length + saved.pack.length) + ' 张牌 · 已持祝福 ' + saved.relics.length + ' 枚</small>'
        + '</div></div>'
        + '<div class="rg-save-btns">'
        + '<button type="button" class="dc-btn-primary rg-hero-btn" id="rgContinueBtn">继续远征 · ' + esc(savedNode.label) + ' →</button>'
        + '<button type="button" class="dc-btn-ghost" id="rgNewFromSaveBtn">重新启程</button>'
        + '</div></div>'
      : '<div class="rg-title-cta">'
        + '<button type="button" class="dc-btn-primary rg-hero-btn" id="rgStartBtn"><span>开启新远征</span><i aria-hidden="true">→</i></button>'
        + '<span class="rg-cta-note">自选 1 彩 · 2 金 · 2 普启程</span>'
        + '</div>';

    const rulesBookSvg = '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H16v14.5H6.5A2.5 2.5 0 0 0 4 19V4.5z"/><path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H16"/></svg>';
    const playTutSvg = '<svg viewBox="0 0 20 20" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M6.2 4.6a1 1 0 0 1 1.5-.86l8.1 4.9a1 1 0 0 1 0 1.72l-8.1 4.9A1 1 0 0 1 6.2 14.4V4.6z"/></svg>';

    hostEl.innerHTML = '<div class="rg-title-wrap rg-screen-enter">'
      + '<section class="rg-title-hero">'
      + '<div class="rg-hero-main">'
      + '<div class="rg-hero-top-row">'
      + '<div class="rg-hero-eyebrow"><span class="rg-star-dot" aria-hidden="true">✦</span><span>DREAM EXPEDITION</span></div>'
      + '<div class="rg-hero-pills">'
      + '<button type="button" class="rg-tut-pill' + (st.runs === 0 ? ' is-fresh' : '') + '" id="rgTutStartBtn" title="3 站浓缩教学关，随时可退出，不影响正式存档">' + playTutSvg + '<span>新手教学</span></button>'
      + '<button type="button" class="rg-rules-pill" id="rgRulesOpenBtn" title="查看梦境远征规则">' + rulesBookSvg + '<span>远征规则</span></button>'
      + '</div>'
      + '</div>'
      + '<h1>梦境远征</h1>'
      + '<p class="rg-title-sub">四幕二十八站 · 64 张守恒牌海 · 牌尽包空方为梦醒。</p>'
      + actionHtml
      + '<div class="rg-career-strip">'
      + '<div class="rg-stat-cell"><span>远征次数</span><b>' + st.runs + '</b></div>'
      + '<div class="rg-stat-cell"><span>通关次数</span><b>' + st.clears + '</b></div>'
      + '<div class="rg-stat-cell"><span>最远抵达</span><b>' + esc(st.bestLabel) + '</b></div>'
      + '</div>'
      + '</div>'
      + '<aside class="rg-hero-logo-stage" aria-hidden="true">'
      + '<div class="rg-logo-halo">'
      + '<span class="rg-logo-ring"></span>'
      + '<span class="rg-logo-emblem"></span>'
      + '</div>'
      + '</aside>'
      + '</section>'
      + '<section class="rg-atlas-sec">'
      + '<div class="rg-atlas-head"><span>FOUR-ACT VOYAGE</span><h3>四幕二十八站巡游航线</h3><small>前两幕补牌 8 回合 · 后两幕补牌 6 回合</small></div>'
      + '<div class="rg-acts-atlas">' + actsHtml + '</div>'
      + '</section>'
      + '<div class="rg-rules-modal" id="rgRulesModal" role="dialog" aria-modal="true" aria-labelledby="rgRulesTitle" hidden>'
      + '<div class="rg-rm-card">'
      + '<div class="rg-rm-head">'
      + '<div><span class="rg-kicker">EXPEDITION CODEX</span><h3 id="rgRulesTitle">梦境远征规则</h3></div>'
      + '<button type="button" class="rg-rm-close" id="rgRulesCloseBtn" aria-label="关闭规则">✕</button>'
      + '</div>'
      + '<div class="rg-ledger-list">' + rulesListHtml + '</div>'
      + '<div class="rg-rm-pace"><span>节奏说明</span><b>前两幕补牌 8 回合 · 后两幕补牌 6 回合 · 全部祝福全局唯一</b></div>'
      + '<div class="rg-rm-foot"><button type="button" class="dc-btn-primary" id="rgRulesOkBtn">我知道了</button></div>'
      + '</div></div>'
      + '</div>';

    const modal = hostEl.querySelector('#rgRulesModal');
    const openRules = () => {
      if (!modal) return;
      modal.hidden = false;
      requestAnimationFrame(() => modal.classList.add('is-open'));
      playSfx('pick');
    };
    const closeRules = () => {
      if (!modal || modal.hidden) return;
      modal.classList.remove('is-open');
      setTimeout(() => { if (modal && !modal.classList.contains('is-open')) modal.hidden = true; }, 180);
    };
    hostEl.querySelector('#rgRulesOpenBtn')?.addEventListener('click', openRules);
    hostEl.querySelector('#rgRulesCloseBtn')?.addEventListener('click', closeRules);
    hostEl.querySelector('#rgRulesOkBtn')?.addEventListener('click', closeRules);
    modal?.addEventListener('click', (e) => { if (e.target === modal) closeRules(); });

    hostEl.querySelector('#rgTutStartBtn')?.addEventListener('click', startTutorial);
    hostEl.querySelector('#rgStartBtn')?.addEventListener('click', startNewDraft);
    hostEl.querySelector('#rgContinueBtn')?.addEventListener('click', continueSaved);
    hostEl.querySelector('#rgNewFromSaveBtn')?.addEventListener('click', () => {
      if (!window.confirm('当前还有进行中的远征存档，开启新远征会覆盖它。确定重新出发吗？')) return;
      saveRun(null);
      activeRun = null;
      startNewDraft();
    });
  }

  function renderDraft() {
    const RE = window.RogueEngine;
    const allPicked = [].concat(draftSel['彩'], draftSel['金'], draftSel['普']);
    const ready = draftSel['彩'].length === 1 && draftSel['金'].length === 2 && draftSel['普'].length === 2;

    const pickedSlots = [];
    for (let i = 0; i < 5; i++) {
      const id = allPicked[i];
      pickedSlots.push(id
        ? cardTileHtml(id, 'data-unpick="1"', 'is-picked')
        : '<div class="rg-slot-empty">待选</div>');
    }

    const rowOf = (q, maxN, title, desc) => {
      const chosen = draftSel[q];
      const maxPerSuit = RE.PER_TYPE[q];
      const cards = RE.TYPES.map((t) => {
        const usedOfSuit = chosen.filter((id) => id.indexOf(t + '|' + q + '|') === 0).length;
        const m = window.CardArt ? CardArt.meta(t) : { key: 'blank', title: t };
        const qCls = q === '彩' ? 'q-cai' : q === '金' ? 'q-jin' : 'q-pu';
        const sk = (q === '彩' && typeof SKILL_SHORT !== 'undefined' && SKILL_SHORT[t]) ? SKILL_SHORT[t] : m.title;
        const canAdd = chosen.length < maxN && usedOfSuit < maxPerSuit;
        return '<button type="button" class="rg-card ' + qCls + ' s-' + m.key + (usedOfSuit > 0 ? ' is-selected' : '') + (!canAdd && !usedOfSuit ? ' is-dim' : '') + '" data-draft-q="' + q + '" data-draft-t="' + esc(t) + '">'
          + '<span class="rg-c-top"><b class="rg-c-pts">' + RE.QUAL[q] + '</b><i class="rg-c-q">' + q + '</i></span>'
          + (usedOfSuit > 0 ? '<span class="rg-c-cnt">×' + usedOfSuit + '</span>' : '')
          + '<span class="rg-c-art">' + (window.CardArt ? CardArt.cardEmblemSvg(t, q) : '') + '</span>'
          + '<span class="rg-c-sk">' + esc(sk) + '</span>'
          + '</button>';
      }).join('');
      return '<section class="rg-draft-sec">'
        + '<div class="rg-draft-sec-head"><h3>' + title + '</h3><span class="rg-draft-cnt' + (chosen.length === maxN ? ' is-ok' : '') + '">' + chosen.length + ' / ' + maxN + '</span><small>' + desc + '</small></div>'
        + '<div class="rg-card-grid">' + cards + '</div>'
        + '</section>';
    };

    hostEl.innerHTML = '<div class="rg-draft-wrap">'
      + '<div class="rg-draft-head">'
      + '<div><span class="rg-kicker">STARTING DECK · 构筑起始五牌</span><h2>挑选你的起始手牌（1 彩 · 2 金 · 2 普）</h2></div>'
      + '<div class="rg-draft-head-btns">'
      + '<button type="button" class="dc-btn-ghost" id="rgDraftRand">随机配一套</button>'
      + '<button type="button" class="dc-btn-ghost" id="rgDraftClear">清空</button>'
      + '<button type="button" class="dc-link-btn" id="rgDraftCancel">返回</button>'
      + '</div></div>'
      + '<div class="rg-draft-bar">'
      + '<div class="rg-picked-slots">' + pickedSlots.join('') + '</div>'
      + '<button type="button" class="dc-btn-primary rg-launch-btn" id="rgDraftGo"' + (ready ? '' : ' disabled') + '>'
      + (ready ? '启程 · 步入第一幕 →' : '还需选满 1 彩 2 金 2 普 (' + allPicked.length + '/5)')
      + '</button></div>'
      + rowOf('彩', 1, '① 选择 1 张彩卡（3 点核心绝招）', '点选即切换')
      + rowOf('金', 2, '② 选择 2 张金卡（2 点主力 · 可同花色叠加）', '再次点击可叠加同花色，点上方已选槽可撤回')
      + rowOf('普', 2, '③ 选择 2 张普卡（1 点零冷却润滑 · 可同花色叠加）', '零冷却灵活衔接')
      + '</div>';

    hostEl.querySelectorAll('[data-draft-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-draft-q');
        const t = btn.getAttribute('data-draft-t');
        const maxN = q === '彩' ? 1 : 2;
        const arr = draftSel[q];
        if (q === '彩') {
          const id = t + '|彩|1';
          draftSel['彩'] = (arr[0] === id) ? [] : [id];
        } else {
          if (arr.length >= maxN) {
            // 若点已选过的则撤掉 1 张，否则提示已满
            const revIdx = arr.map((x) => x.indexOf(t + '|' + q + '|') === 0).lastIndexOf(true);
            if (revIdx >= 0) arr.splice(revIdx, 1);
            else return;
          } else {
            let k = 1;
            while (arr.indexOf(t + '|' + q + '|' + k) >= 0 && k <= RE.PER_TYPE[q]) k++;
            if (k <= RE.PER_TYPE[q]) arr.push(t + '|' + q + '|' + k);
          }
        }
        playSfx('pick');
        renderDraft();
      });
    });

    hostEl.querySelectorAll('[data-unpick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.getAttribute('data-cid');
        for (const q of ['彩', '金', '普']) {
          const i = draftSel[q].indexOf(cid);
          if (i >= 0) { draftSel[q].splice(i, 1); break; }
        }
        playSfx('pick');
        renderDraft();
      });
    });

    hostEl.querySelector('#rgDraftRand')?.addEventListener('click', () => {
      const pool = RE.shuffle(RE.makePool64(), Math.random);
      draftSel = {
        '彩': pool.filter((c) => c.q === '彩').slice(0, 1).map((c) => c.id),
        '金': pool.filter((c) => c.q === '金').slice(0, 2).map((c) => c.id),
        '普': pool.filter((c) => c.q === '普').slice(0, 2).map((c) => c.id)
      };
      playSfx('deal');
      renderDraft();
    });
    hostEl.querySelector('#rgDraftClear')?.addEventListener('click', () => {
      draftSel = { '彩': [], '金': [], '普': [] };
      playSfx('pick');
      renderDraft();
    });
    hostEl.querySelector('#rgDraftCancel')?.addEventListener('click', openTitle);
    hostEl.querySelector('#rgDraftGo')?.addEventListener('click', commitDraft);
  }

  function renderCamp() {
    const RE = window.RogueEngine;
    const run = activeRun;
    if (!run) { openTitle(); return; }
    const mods = RE.compileMods(run.relics);
    const totalCap = RE.MAX_LOADOUT + mods.packCap;
    const actObj = actOf(run.act);
    const node = nodeOf(run.act, run.nodeIdx);
    const isBoss = node.type === 'boss';

    /* 兜底校验：仅当尚未进入步骤 ① 弃牌态（或 loadout 非空）且总牌数超限时，才汇入牌包切换至弃牌流程，避免重绘时清空当前弃牌勾选 */
    if (run.loadout.length + run.pack.length > totalCap && (run.campPhase !== 'discard' || run.loadout.length > 0)) {
      enterCampPool(run, []);
      saveRun(run);
    }
    if (!run.campPhase) run.campPhase = 'equip';

    const inDiscard = run.campPhase === 'discard' || voluntaryDiscard;
    const mustDrop = Math.max(0, run.pack.length - totalCap);
    /* 清理已不存在的弃牌勾选 */
    discardSel = discardSel.filter((id) => run.pack.indexOf(id) >= 0);

    // 计算祝福修正后的敌人预报
    let effRecipe = (node.recipe || []).slice();
    if (!isBoss && mods.enemyHandMinus > 0 && effRecipe.length > 2) {
      effRecipe = effRecipe.slice(0, effRecipe.length - Math.min(mods.enemyHandMinus, effRecipe.length - 2));
    }
    const ladder = ['easy', 'normal', 'hard', 'nightmare'];
    const baseIdx = ladder.indexOf(node.ai || 'easy');
    const effAi = (!isBoss && mods.enemyAiDown > 0 && baseIdx >= 0)
      ? ladder[Math.max(0, baseIdx - mods.enemyAiDown)]
      : (node.ai || 'easy');

    const packOver = run.pack.length > mods.packCap;
    const loadoutOver = run.loadout.length > RE.MAX_LOADOUT;
    const canLaunch = !inDiscard && run.loadout.length >= 1 && !loadoutOver && !packOver;

    const noticeHtml = run.pendingNotice
      ? '<div class="rg-notice is-' + esc(run.pendingNotice.kind || 'info') + '">'
        + '<strong>' + esc(run.pendingNotice.title) + '</strong>'
        + '<span>' + esc(run.pendingNotice.body) + '</span></div>'
      : '';

    const launchBtnText = inDiscard
      ? (mustDrop > 0 ? ('请先弃置至少 ' + mustDrop + ' 张牌 →') : '请先完成或退出右侧弃牌')
      : canLaunch
        ? ('出战 ' + esc(node.label) + '（携 ' + run.loadout.length + ' 张 · 留 ' + run.pack.length + ' 火种）→')
        : packOver
          ? ('请再选 ' + (run.pack.length - mods.packCap) + ' 张出战，或点主动弃牌')
          : '请从右侧牌包点选出战手牌（至少 1 张）';

    const enemyCardHtml = node.type === 'reward'
      ? '<div class="rg-enemy-card is-reward">'
        + '<div class="rg-ec-head-row">'
        + '<span class="rg-ec-crest is-reward" aria-hidden="true">' + nodeIconSvg('reward') + '</span>'
        + '<div class="rg-ec-head-txt"><span class="rg-ec-badge">宝箱神龛 · ' + esc(node.label) + '</span><h3>' + esc(node.name) + '</h3></div>'
        + '</div>'
        + '<p class="rg-ec-desc">免费从 3 项唯一梦境祝福、规则奇物或牌库补给中任选 1 项。</p>'
        + '<button type="button" class="dc-btn-primary rg-fight-btn" id="rgLaunchBtn">开启宝箱三选一 →</button>'
        + '</div>'
      : '<div class="rg-enemy-card is-' + node.type + '">'
        + '<div class="rg-ec-top">'
        + '<span class="rg-ec-badge">' + esc(node.label + ' · ' + NODE_FULL[node.type]) + '</span>'
        + '<span class="rg-ec-ai' + (effAi !== node.ai ? ' is-nerfed' : '') + '">'
        + (effAi !== node.ai ? ('<s>' + AI_LABEL[node.ai] + '</s> → ') : '') + AI_LABEL[effAi] + ' AI</span>'
        + '</div>'
        + '<div class="rg-ec-head-row">'
        + '<span class="rg-ec-crest is-' + node.type + '" aria-hidden="true">' + nodeIconSvg(node.type) + '</span>'
        + '<h3>' + esc(node.name) + '</h3>'
        + '</div>'
        + '<div class="rg-ec-meta">'
        + '<div class="rg-ec-row"><span>敌方初始手牌（' + effRecipe.length + ' 张）</span><div class="rg-rec-list">' + recipeChipsHtml(effRecipe) + '</div></div>'
        + '<div class="rg-ec-row"><span>本局补牌窗口</span><b>' + actObj.dealWindow + ' 回合</b></div>'
        + (node.type === 'elite' ? '<div class="rg-ec-row"><span>精英胜后掉落</span><b>15% 普 / 80% 金 / 5% 彩</b></div>' : '')
        + (node.type === 'boss' ? '<div class="rg-ec-row"><span>首领说明</span><b>标准噩梦 AI（无透视）</b></div>' : '')
        + '</div>'
        + '<button type="button" class="dc-btn-primary rg-fight-btn" id="rgLaunchBtn"' + (canLaunch ? '' : ' disabled') + '>'
        + launchBtnText
        + '</button></div>';

    /* 两步休整流程条 */
    const stepsBarHtml = '<div class="rg-camp-steps" role="status">'
      + '<span class="rg-cstep ' + (inDiscard ? 'is-active is-discard' : 'is-done') + '">'
      + '<i class="rg-cstep-num">' + (inDiscard ? '1' : '✓') + '</i>'
      + '<span>' + (inDiscard ? (mustDrop > 0 ? ('清理牌包（至少弃 ' + mustDrop + ' 张）') : '主动弃牌整理') : '牌包已整理') + '</span>'
      + '</span>'
      + '<span class="rg-cstep-arrow" aria-hidden="true">→</span>'
      + '<span class="rg-cstep ' + (!inDiscard ? 'is-active' : '') + '">'
      + '<i class="rg-cstep-num">2</i>'
      + '<span>挑选下一战出战手牌（1 ~ ' + RE.MAX_LOADOUT + ' 张）</span>'
      + '</span>'
      + '</div>';

    let rightMainHtml = '';
    if (inDiscard) {
      /* ---------- 步骤 ①：全部牌在牌包中，多选标弃 → 一键确认回公共牌堆 ---------- */
      const selSet = new Set(discardSel);
      const remainAfter = run.pack.length - discardSel.length;
      const needMore = Math.max(0, mustDrop - discardSel.length);
      const canConfirm = remainAfter >= 1 && (mustDrop > 0 ? discardSel.length >= mustDrop : discardSel.length > 0);

      const dropCardsHtml = run.pack.map((id) => {
        const picked = selSet.has(id);
        const justPop = picked && lastToggledDropId === id;
        return cardTileHtml(
          id,
          'data-drop-toggle="1" title="' + (picked ? '点击取消标弃' : '点击标选为放回公共牌堆') + '"',
          picked ? ('is-drop-sel' + (justPop ? ' is-just-marked' : '')) : '',
          picked ? '<span class="rg-drop-stamp">弃</span>' : ''
        );
      }).join('');
      lastToggledDropId = '';

      const statText = remainAfter < 1
        ? '至少需保留 <b>1</b> 张牌继续远征，请取消标选至少 1 张'
        : (mustDrop > 0
          ? (needMore > 0
            ? ('已标选 <b>' + discardSel.length + '</b> 张 · 本次还需至少再弃 <b>' + needMore + '</b> 张（弃后剩 ' + remainAfter + ' / ' + totalCap + ' 张）')
            : ('已标选 <b>' + discardSel.length + '</b> 张放回公共牌堆 · 弃后剩余 <b>' + remainAfter + '</b> 张，可进入下一战选牌'))
          : (discardSel.length > 0
            ? ('已标选 <b>' + discardSel.length + '</b> 张放回公共牌堆 · 弃后剩余 <b>' + remainAfter + '</b> 张')
            : '点选任意想放回公共牌堆的牌（可多选，至少留 1 张）'));

      const satchelBadgeHtml = '<div class="rg-satchel-vignette" aria-hidden="true">'
        + '<img src="./img/rogue-pack-satchel.webp" alt="" loading="eager" decoding="async">'
        + '</div>';

      rightMainHtml = '<section class="rg-camp-zone is-discard-stage">'
        + '<div class="rg-cz-head is-with-art">'
        + '<div class="rg-pack-head-left">'
        + satchelBadgeHtml
        + '<div><h3>牌包整理 <b class="rg-cnt is-over">' + run.pack.length + ' / ' + totalCap + '</b>'
        + (mustDrop > 0 ? '<span class="rg-drop-pill">至少弃置 ' + mustDrop + ' 张</span>' : '<span class="rg-drop-pill">主动弃牌</span>')
        + '</h3>'
        + '<small>' + (mustDrop > 0
          ? ('全部手牌已汇入牌包，超出总上限（' + RE.MAX_LOADOUT + ' 出战 + ' + mods.packCap + ' 卡包 = ' + totalCap + ' 张）。点选要放回公共牌堆的牌，完成后再挑选下一战手牌。')
          : '点选想放回 64 张公共牌堆的牌，确认后立即返回挑选出战手牌。') + '</small></div>'
        + '</div>'
        + '<div class="rg-cz-tools">'
        + (mustDrop > 0 ? '<button type="button" class="dc-link-btn" id="rgAutoMarkDropBtn">标选最低点 ' + mustDrop + ' 张</button>' : '')
        + (discardSel.length > 0 ? '<button type="button" class="dc-link-btn" id="rgClearDropBtn">清空所选</button>' : '')
        + (mustDrop === 0 ? '<button type="button" class="dc-link-btn" id="rgCancelDropBtn">取消返回选牌</button>' : '')
        + '</div></div>'
        + '<div class="rg-cz-cards">' + dropCardsHtml + '</div>'
        + '<div class="rg-discard-foot">'
        + '<span class="rg-discard-stat' + (canConfirm ? ' is-ok' : '') + '">' + statText + '</span>'
        + '<button type="button" class="dc-btn-primary rg-discard-go" id="rgConfirmDiscardBtn"' + (canConfirm ? '' : ' disabled') + '>'
        + (canConfirm
          ? ('确认弃置 ' + discardSel.length + ' 张 → 进入选牌')
          : (mustDrop > 0 ? ('至少还需选 ' + needMore + ' 张弃牌') : '请点选要弃置的牌'))
        + '</button>'
        + '</div></section>';
    } else {
      /* ---------- 步骤 ②：5 个罗马序号绒面卡槽 + 插画牌包保险箱（含 FLIP 零闪屏滑翔） ---------- */
      const ROMAN_SLOTS = ['I', 'II', 'III', 'IV', 'V'];
      const loadoutSlotItems = [];
      for (let s = 0; s < RE.MAX_LOADOUT; s++) {
        const cid = run.loadout[s];
        if (cid) {
          loadoutSlotItems.push(cardTileHtml(cid, 'data-move="to-pack" title="点击滑回牌包"', 'is-in-loadout'));
        } else {
          loadoutSlotItems.push('<div class="rg-loadout-slot" aria-hidden="true"><span>' + (ROMAN_SLOTS[s] || (s + 1)) + '</span></div>');
        }
      }
      const loadoutHtml = loadoutSlotItems.join('');

      const packHtml = run.pack.length
        ? run.pack.map((id) => cardTileHtml(id, 'data-move="to-loadout" title="点击滑入下一战出战手牌"', '')).join('')
        : '<div class="rg-zone-empty">牌包已空——若本场战败将直接结束远征；点击上方出战牌可滑回牌包作保命火种。</div>';

      const canVoluntaryDrop = (run.loadout.length + run.pack.length) > 1;
      const packHint = packOver
        ? ('牌包暂超上限 ' + (run.pack.length - mods.packCap) + ' 张：请再点选至少 ' + (run.pack.length - mods.packCap) + ' 张出战，或点右侧「主动弃牌」放回公共牌堆')
        : '点击卡牌滑入出战手牌 · 封存于牌包中的牌绝不会落入敌手，亦是复活火种';

      /* 牌包容量可视化圆点槽 */
      const pipTotal = Math.max(mods.packCap, run.pack.length);
      const packPips = [];
      for (let p = 0; p < pipTotal; p++) {
        const cls = p >= mods.packCap ? 'is-over' : (p < run.pack.length ? 'is-filled' : '');
        packPips.push('<i class="rg-cap-pip ' + cls + '"></i>');
      }

      const satchelBadgeHtml = '<div class="rg-satchel-vignette' + (run.pack.length === 0 ? ' is-empty' : '') + '" aria-hidden="true">'
        + '<img src="./img/rogue-pack-satchel.webp" alt="" loading="eager" decoding="async">'
        + '</div>';

      rightMainHtml = '<section class="rg-camp-zone is-loadout">'
        + '<div class="rg-cz-head">'
        + '<div><h3>下一战出战手牌 <b class="rg-cnt">' + run.loadout.length + ' / ' + RE.MAX_LOADOUT + '</b></h3>'
        + '<small>点选下方牌包卡牌填入五枚出战卡槽 · 战败将失去此处出战牌</small></div>'
        + '<div class="rg-cz-tools">'
        + (run.loadout.length > 0 ? '<button type="button" class="dc-link-btn" id="rgClearLoadoutBtn">全部放回牌包</button>' : '')
        + '<button type="button" class="dc-link-btn" id="rgAutoBestBtn">按高点快选</button>'
        + '</div></div>'
        + '<div class="rg-cz-cards is-velvet-tray">' + loadoutHtml + '</div>'
        + '</section>'
        + '<section class="rg-camp-zone is-pack' + (run.pack.length === 0 ? ' is-danger-empty' : '') + '">'
        + '<div class="rg-cz-head is-with-art">'
        + '<div class="rg-pack-head-left">'
        + satchelBadgeHtml
        + '<div class="rg-pack-head-copy">'
        + '<div class="rg-pack-title-row"><h3>牌包保险箱 <b class="rg-cnt' + (packOver ? ' is-over' : '') + '">' + run.pack.length + ' / ' + mods.packCap + '</b></h3>'
        + '<span class="rg-cap-pips" aria-hidden="true">' + packPips.join('') + '</span></div>'
        + '<small>' + packHint + '</small>'
        + '</div></div>'
        + (canVoluntaryDrop ? '<div class="rg-cz-tools"><button type="button" class="dc-link-btn" id="rgVoluntaryDropBtn">主动弃牌</button></div>' : '')
        + '</div>'
        + '<div class="rg-cz-cards" id="rgPackCards">' + packHtml + '</div>'
        + '</section>';
    }

    const tutBannerHtml = run.isTutorial
      ? tutorialGuideHtml(run, inDiscard ? 'camp_discard' : (run.nodeIdx === 0 ? 'camp_start' : 'camp_equip_final'), mustDrop)
      : '';

    hostEl.innerHTML = '<div class="rg-camp-wrap">'
      + mapBarHtml(run)
      + tutBannerHtml
      + noticeHtml
      + '<div class="rg-camp-grid">'
      + '<div class="rg-camp-side">'
      + enemyCardHtml
      + '<section class="rg-relics-box"><h4>已持梦境祝福（' + run.relics.length + '）</h4>' + relicsStripHtml(run.relics) + '</section>'
      + '</div>'
      + '<div class="rg-camp-main">'
      + stepsBarHtml
      + rightMainHtml
      + '</div></div></div>';

    if (inDiscard) {
      hostEl.querySelectorAll('[data-drop-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (isVanishingDiscard) return;
          const cid = btn.getAttribute('data-cid');
          const idx = discardSel.indexOf(cid);
          if (idx >= 0) {
            discardSel.splice(idx, 1);
            lastToggledDropId = '';
          } else {
            discardSel.push(cid);
            lastToggledDropId = cid;
          }
          playSfx('pick');
          renderCamp();
        });
      });

      hostEl.querySelector('#rgAutoMarkDropBtn')?.addEventListener('click', () => {
        if (isVanishingDiscard) return;
        const lowFirst = run.pack.slice().sort((a, b) => {
          const ca = RE.cardFromId(a), cb = RE.cardFromId(b);
          return (ca ? ca.pts : 0) - (cb ? cb.pts : 0);
        });
        discardSel = lowFirst.slice(0, mustDrop);
        lastToggledDropId = discardSel[discardSel.length - 1] || '';
        playSfx('pick');
        renderCamp();
      });

      hostEl.querySelector('#rgClearDropBtn')?.addEventListener('click', () => {
        if (isVanishingDiscard) return;
        discardSel = [];
        lastToggledDropId = '';
        playSfx('pick');
        renderCamp();
      });

      hostEl.querySelector('#rgCancelDropBtn')?.addEventListener('click', () => {
        if (isVanishingDiscard) return;
        withCardFlip(() => {
          voluntaryDiscard = false;
          discardSel = [];
          playSfx('pick');
          renderCamp();
        });
      });

      hostEl.querySelector('#rgConfirmDiscardBtn')?.addEventListener('click', () => {
        if (isVanishingDiscard) return;
        const dropSet = new Set(discardSel);
        const kept = run.pack.filter((id) => !dropSet.has(id));
        if (kept.length < 1 || kept.length > totalCap) return;
        const droppedCount = run.pack.length - kept.length;
        const commitDrop = () => {
          isVanishingDiscard = false;
          withCardFlip(() => {
            run.pack = sortCardIds(kept);
            run.loadout = [];
            run.campPhase = 'equip';
            run.pendingNotice = {
              kind: 'info',
              title: '已放回 ' + droppedCount + ' 张牌至公共牌堆',
              body: '牌包整理完成（剩余 ' + run.pack.length + ' 张）。请从牌包中挑选下一战的出战手牌！'
            };
            discardSel = [];
            voluntaryDiscard = false;
            saveRun(run);
            notifyPlaque();
            playSfx('deal');
            renderCamp();
          });
        };
        const markedEls = hostEl.querySelectorAll('.rg-card.is-drop-sel');
        if (markedEls && markedEls.length && typeof window.setTimeout === 'function') {
          isVanishingDiscard = true;
          markedEls.forEach((el) => el.classList.add('is-vanishing'));
          playSfx('pick');
          setTimeout(commitDrop, 230);
        } else {
          commitDrop();
        }
      });
    } else {
      hostEl.querySelectorAll('[data-move="to-pack"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cid = btn.getAttribute('data-cid');
          const i = run.loadout.indexOf(cid);
          if (i < 0) return;
          withCardFlip(() => {
            run.loadout.splice(i, 1);
            run.pack.push(cid);
            run.pack = sortCardIds(run.pack);
            saveRun(run);
            notifyPlaque();
            playSfx('pick');
            renderCamp();
          });
        });
      });

      hostEl.querySelectorAll('[data-move="to-loadout"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cid = btn.getAttribute('data-cid');
          const i = run.pack.indexOf(cid);
          if (i < 0 || run.loadout.length >= RE.MAX_LOADOUT) return;
          withCardFlip(() => {
            run.pack.splice(i, 1);
            run.loadout.push(cid);
            run.loadout = sortCardIds(run.loadout);
            saveRun(run);
            notifyPlaque();
            playSfx('pick');
            renderCamp();
          });
        });
      });

      hostEl.querySelector('#rgClearLoadoutBtn')?.addEventListener('click', () => {
        if (!run.loadout.length) return;
        withCardFlip(() => {
          run.pack = sortCardIds(run.pack.concat(run.loadout));
          run.loadout = [];
          saveRun(run);
          notifyPlaque();
          playSfx('pick');
          renderCamp();
        });
      });

      hostEl.querySelector('#rgAutoBestBtn')?.addEventListener('click', () => {
        withCardFlip(() => {
          const combined = sortCardIds(run.loadout.concat(run.pack));
          run.loadout = combined.slice(0, RE.MAX_LOADOUT);
          run.pack = combined.slice(RE.MAX_LOADOUT);
          saveRun(run);
          notifyPlaque();
          playSfx('deal');
          renderCamp();
        });
      });

      hostEl.querySelector('#rgVoluntaryDropBtn')?.addEventListener('click', () => {
        withCardFlip(() => {
          run.pack = sortCardIds(run.pack.concat(run.loadout));
          run.loadout = [];
          discardSel = [];
          voluntaryDiscard = true;
          saveRun(run);
          notifyPlaque();
          playSfx('pick');
          renderCamp();
        });
      });
    }

    hostEl.querySelector('#rgLaunchBtn')?.addEventListener('click', launchCurrentBattle);
    hostEl.querySelector('#rgBackTitleBtn')?.addEventListener('click', () => (run.isTutorial ? exitTutorial() : openTitle()));
    hostEl.querySelectorAll('[data-exit-tutorial]').forEach((b) => b.addEventListener('click', exitTutorial));
  }

  function renderReward() {
    const run = activeRun;
    if (!run) { openTitle(); return; }
    if (!run.rewardChoices || !run.rewardChoices.length) {
      run.rewardChoices = rollRewardChoices(run);
      saveRun(run);
    }
    if (!Array.isArray(run.rewardRerolled) || run.rewardRerolled.length !== run.rewardChoices.length) {
      run.rewardRerolled = run.rewardChoices.map(() => false);
    }
    if (!Array.isArray(run.rewardSeenThisShrine) || !run.rewardSeenThisShrine.length) {
      run.rewardSeenThisShrine = run.rewardChoices.slice();
    }

    const blockedNow = new Set([].concat(
      run.relics || [],
      run.claimedRewards || [],
      run.rewardChoices || [],
      run.rewardSeenThisShrine || []
    ));
    const hasRerollCandidates = RELICS.some((r) => {
      if (blockedNow.has(r.id)) return false;
      if (r.id === 'upgrade_pu_to_jin') return allOwnedIds(run).some((id) => id.indexOf('|普|') >= 0);
      return true;
    });

    const refreshSvg = '<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.2 10a6.2 6.2 0 1 1-1.6-4.2"/><path d="M16.5 3.8v3.6h-3.6"/></svg>';
    const node = nodeOf(run.act, run.nodeIdx);
    const cardsHtml = run.rewardChoices.map((id, idx) => {
      const r = RELIC_MAP[id];
      if (!r) return '';
      const usedReroll = !!run.rewardRerolled[idx];
      const canReroll = !usedReroll && hasRerollCandidates;
      const flipCls = justRerolledSlot === idx ? ' is-reroll-flip' : '';
      return '<article class="rg-rew-card is-' + r.cat + flipCls + '" data-relic="' + esc(r.id) + '" tabindex="0" role="button" aria-label="选择祝福：' + esc(r.name) + '">'
        + '<span class="rg-rew-corner tl" aria-hidden="true"></span>'
        + '<span class="rg-rew-corner tr" aria-hidden="true"></span>'
        + '<span class="rg-rew-corner bl" aria-hidden="true"></span>'
        + '<span class="rg-rew-corner br" aria-hidden="true"></span>'
        + '<div class="rg-rew-top">'
        + '<span class="rg-rew-cat">' + esc(r.catName) + '</span>'
        + '<span class="rg-rew-no">0' + (idx + 1) + '</span>'
        + '</div>'
        + '<div class="rg-rew-medallion">'
        + '<span class="rg-rew-halo" aria-hidden="true"></span>'
        + '<div class="rg-rew-ico" aria-hidden="true">' + relicIconSvg(r.id) + '</div>'
        + '</div>'
        + '<h3>' + esc(r.name) + '</h3>'
        + '<p>' + esc(r.desc) + '</p>'
        + '<div class="rg-rew-actions">'
        + '<button type="button" class="rg-rew-pick-btn" data-pick-relic="' + esc(r.id) + '">收下此祝福 →</button>'
        + '<button type="button" class="rg-rew-reroll-btn' + (usedReroll ? ' is-used' : '') + '" data-reroll="' + idx + '"' + (canReroll ? '' : ' disabled') + ' title="' + (usedReroll ? '本张祝福已刷新过' : (hasRerollCandidates ? '单独刷新此祝福（限 1 次，绝不重复本次已见项）' : '暂无可替换的未见祝福')) + '">'
        + (usedReroll ? '✓ 已刷新' : (hasRerollCandidates ? (refreshSvg + '<span>刷新 1/1</span>') : '无可换项'))
        + '</button>'
        + '</div>'
        + '</article>';
    }).join('');
    justRerolledSlot = -1;

    hostEl.innerHTML = '<div class="rg-reward-wrap">'
      + mapBarHtml(run)
      + (run.isTutorial ? tutorialGuideHtml(run, 'reward', 0) : '')
      + '<section class="rg-shrine-hero">'
      + '<div class="rg-shrine-art" aria-hidden="true"><img src="./img/rogue-shrine-banner.webp" alt="" loading="eager" decoding="async"></div>'
      + '<div class="rg-shrine-copy">'
      + '<span class="rg-kicker">REWARD SHRINE · ' + esc(node.label) + '</span>'
      + '<h2>' + esc(node.name) + ' · 梦境馈赠</h2>'
      + '<p>从三张唯一祝福中任选 1 张立即生效；每张祝福卡均可单独 <b>刷新 1 次</b>，且不会再刷出本次出现过的选项。</p>'
      + '</div>'
      + '</section>'
      + '<div class="rg-rew-grid">' + cardsHtml + '</div>'
      + '<section class="rg-relics-box"><h4>当前已持唯一祝福（' + run.relics.length + '）</h4>' + relicsStripHtml(run.relics) + '</section>'
      + '</div>';

    hostEl.querySelectorAll('[data-reroll]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        rerollRewardSlot(Number(btn.getAttribute('data-reroll')));
      });
    });
    hostEl.querySelectorAll('[data-pick-relic]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        claimReward(btn.getAttribute('data-pick-relic'));
      });
    });
    hostEl.querySelectorAll('.rg-rew-card[data-relic]').forEach((card) => {
      card.addEventListener('click', () => claimReward(card.getAttribute('data-relic')));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          claimReward(card.getAttribute('data-relic'));
        }
      });
    });
    hostEl.querySelector('#rgBackTitleBtn')?.addEventListener('click', () => (run.isTutorial ? exitTutorial() : openTitle()));
    hostEl.querySelectorAll('[data-exit-tutorial]').forEach((b) => b.addEventListener('click', exitTutorial));
  }

  function renderEnd(isVictory) {
    const run = activeRun;
    const isTutEnd = !!(run && run.isTutorial);
    const node = run ? nodeOf(run.act, run.nodeIdx) : { label: '—', name: '—' };
    hostEl.innerHTML = '<div class="rg-end-wrap">'
      + '<div class="rg-end-card ' + (isVictory ? 'is-win' : 'is-lose') + '">'
      + '<span class="rg-end-seal">' + (isTutEnd ? '畢' : isVictory ? '圓' : '醒') + '</span>'
      + '<span class="rg-kicker">' + (isTutEnd ? 'TUTORIAL COMPLETE' : isVictory ? 'EXPEDITION CLEARED' : 'DREAM ENDED') + '</span>'
      + '<h1>' + (isTutEnd ? '远征教学 · 圆满结业！' : isVictory ? '梦境远征 · 通关圆满！' : '火种燃尽 · 梦醒时分') + '</h1>'
      + '<p class="rg-end-sub">' + (isTutEnd
        ? '你已完整掌握「64 张守恒牌海」「休整两步弃牌与选牌」「牌包保命火种」与「宝箱单卡刷新」四大核心法则！现在去挑选你的起始 5 牌，开启真正的四幕远征吧~'
        : isVictory
          ? '你跨越了汐凪海雾、维洛利亚霓虹港、辰海旧都与奥里亚彼岸，击破了终末守梦者！'
          : ('出战手牌与卡包火种皆已耗尽，本趟远征止步于 ' + esc(node.label) + '（' + esc(node.name) + '）。'))
      + '</p>'
      + (run ? (
        '<div class="rg-end-stats">'
        + '<div><span>战胜场次</span><b>' + run.battlesWon + '</b></div>'
        + '<div><span>历经回合</span><b>' + run.totalRounds + '</b></div>'
        + '<div><span>收集祝福</span><b>' + run.relics.length + '</b></div>'
        + '<div><span>' + (isTutEnd ? '教学进度' : '最远节点') + '</span><b>' + (isTutEnd ? '3 / 3 完成' : isVictory ? '4-7 全通' : esc(node.label)) + '</b></div>'
        + '</div>'
        + '<div class="rg-end-relics">' + relicsStripHtml(run.relics) + '</div>'
      ) : '')
      + '<div class="rg-end-btns">'
      + '<button type="button" class="dc-btn-ghost" id="rgEndTitleBtn">返回远征首页</button>'
      + '<button type="button" class="dc-btn-primary" id="rgEndAgainBtn">' + (isTutEnd ? '开启正式远征 →' : '开启新远征 →') + '</button>'
      + '</div></div></div>';

    hostEl.querySelector('#rgEndTitleBtn')?.addEventListener('click', () => (isTutEnd ? exitTutorial() : openTitle()));
    hostEl.querySelector('#rgEndAgainBtn')?.addEventListener('click', () => {
      if (isTutEnd) {
        const realSave = loadSave();
        if (realSave && !window.confirm('你已有进行中的正式远征存档，开启新远征会覆盖它（点「返回远征首页」可继续原存档）。确定开启新远征吗？')) return;
        saveRun(null);
        activeRun = null;
      }
      startNewDraft();
    });
  }

  function render() {
    if (!hostEl) return;
    if (view === 'draft') renderDraft();
    else if (view === 'camp') {
      renderCamp();
      const wrap = hostEl.querySelector('.rg-camp-wrap');
      if (wrap) wrap.classList.add('rg-screen-enter');
    } else if (view === 'reward') renderReward();
    else if (view === 'victory') renderEnd(true);
    else if (view === 'defeat') renderEnd(false);
    else renderTitle();
  }

  return {
    ACTS, TUTORIAL_ACT, RELICS, RELIC_MAP, AI_LABEL, NODE_FULL,
    init, openTitle, continueSaved, startNewDraft, startTutorial, exitTutorial,
    isInTutorial, currentRun,
    onBattleFinish, proceedAfterBattle,
    loadSave, loadStats, actOf, nodeOf, relicsStripHtml, nodeIconSvg
  };
})();
