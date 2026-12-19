/* ============================================================================
   幻梦牌 · 梦境远征 Roguelike 完整流程控制 (rogue.js)
   ----------------------------------------------------------------------------
   · 严格与经典段位、星愿茶话厅隔离（独立存档 qc_rogue_v1 / qc_rogue_stats_v1）
   · 4 大关 × 7 固定节点（28 站）：战 / 赏 / 战 / 工坊 / 精 / 赏 / 王
   · 起手自选 [3金 + 2普]，卡包即生命与全局守恒控池保险箱
   · 织梦工坊：祝福重铸(1次·流派整系转职) + 同品质卡牌重洗(5次) + 秘酿淬炼(3次)
   ============================================================================ */
window.RogueMode = (function () {
  'use strict';

  const SAVE_KEY = 'qc_rogue_v1';
  const STATS_KEY = 'qc_rogue_stats_v1';

  /* ---------- 4 大关 × 7 节点配置（战 → 赏 → 战 → 工坊 → 精 → 赏 → 王） ---------- */
  const ACTS = [
    {
      act: 1,
      roman: 'I',
      name: '汐凪海雾',
      en: 'ACT I · SHIONAGI MIST',
      tagline: '薄雾海港与灯塔回响',
      dealWindow: 5,
      nodes: [
        { type: 'battle',   label: '1-1', name: '雾港牌客',     ai: 'easy',      recipe: ['普', '普', '普', '普'] },
        { type: 'reward',   label: '1-2', name: '海雾神龛' },
        { type: 'battle',   label: '1-3', name: '潮汐旅人',     ai: 'easy',      recipe: ['普', '普', '普', '普'] },
        { type: 'workshop', label: '1-4', name: '雾港调梦亭' },
        { type: 'elite',    label: '1-5', name: '守渊巡夜者',   ai: 'hard',      recipe: ['金', '金', '普', '普'] },
        { type: 'reward',   label: '1-6', name: '灯塔赠礼' },
        { type: 'boss',     label: '1-7', name: '千岛神社 · 神尾雪', ai: 'nightmare', recipe: ['金', '金', '金', '金'] }
      ]
    },
    {
      act: 2,
      roman: 'II',
      name: '维洛利亚霓虹港',
      en: 'ACT II · VELORIA HARBOR',
      tagline: '暮色海峡与鎏金筹码',
      dealWindow: 6,
      nodes: [
        { type: 'battle',   label: '2-1', name: '镜湾霓虹客',   ai: 'easy',      recipe: ['金', '普', '普', '普'] },
        { type: 'reward',   label: '2-2', name: '霓虹典当行' },
        { type: 'battle',   label: '2-3', name: '暮色筹码师',   ai: 'easy',      recipe: ['金', '金', '普', '普'] },
        { type: 'workshop', label: '2-4', name: '霓虹精炼阁' },
        { type: 'elite',    label: '2-5', name: '云端执事官',   ai: 'hard',      recipe: ['彩', '金', '普', '普'] },
        { type: 'reward',   label: '2-6', name: '镜湾秘藏' },
        { type: 'boss',     label: '2-7', name: '霓虹幻影卿',   ai: 'nightmare', recipe: ['金', '金', '金', '金'] }
      ]
    },
    {
      act: 3,
      roman: 'III',
      name: '辰海旧都',
      en: 'ACT III · CHENHAI CAPITAL',
      tagline: '枯山神社与天上宫阙',
      dealWindow: 7,
      nodes: [
        { type: 'battle',   label: '3-1', name: '泉崎守灯人',   ai: 'normal',    recipe: ['金', '金', '普', '普'] },
        { type: 'reward',   label: '3-2', name: '古社绘马架' },
        { type: 'battle',   label: '3-3', name: '古庭棋客',     ai: 'normal',    recipe: ['金', '金', '金', '普'] },
        { type: 'workshop', label: '3-4', name: '泉崎锻印社' },
        { type: 'elite',    label: '3-5', name: '枯山水剑客',   ai: 'hard',      recipe: ['彩', '金', '金', '普'] },
        { type: 'reward',   label: '3-6', name: '清水雅集' },
        { type: 'boss',     label: '3-7', name: '辰海宫阙主',   ai: 'nightmare', recipe: ['彩', '彩', '金', '金'] }
      ]
    },
    {
      act: 4,
      roman: 'IV',
      name: '奥里亚高塔与彼岸',
      en: 'ACT IV · AUREA SPIRE',
      tagline: '冷白钢塔与终末星环',
      dealWindow: 8,
      nodes: [
        { type: 'battle',   label: '4-1', name: '银塔演算员',   ai: 'normal',    recipe: ['金', '金', '金', '普'] },
        { type: 'reward',   label: '4-2', name: '高塔补给舱' },
        { type: 'battle',   label: '4-3', name: '钢铁哨兵',     ai: 'normal',    recipe: ['金', '金', '金', '金'] },
        { type: 'workshop', label: '4-4', name: '银塔重构室' },
        { type: 'elite',    label: '4-5', name: '高塔仲裁者',   ai: 'hard',      recipe: ['彩', '彩', '金', '金'] },
        { type: 'reward',   label: '4-6', name: '彼岸星龛' },
        { type: 'boss',     label: '4-7', name: '终末守梦者',   ai: 'nightmare', recipe: ['彩', '彩', '彩', '金'] }
      ]
    }
  ];

  /* ---------- 困难难度 7 大关 × 7 节点配置（49 站；1~4幕 5/6张，5~7幕 6/7张；补牌 5/6/7/8/8/9/9） ---------- */
  const HARD_ACTS = [
    {
      act: 1, roman: 'I', name: '汐凪海雾', en: 'ACT I · SHIONAGI MIST',
      tagline: '薄雾海港与灯塔回响', dealWindow: 5,
      nodes: [
        { type: 'battle',   label: '1-1', name: '雾港牌客',     ai: 'easy',      recipe: ['金', '普', '普', '普', '普'] },
        { type: 'reward',   label: '1-2', name: '海雾神龛' },
        { type: 'battle',   label: '1-3', name: '潮汐旅人',     ai: 'easy',      recipe: ['金', '金', '普', '普', '普'] },
        { type: 'workshop', label: '1-4', name: '雾港调梦亭' },
        { type: 'elite',    label: '1-5', name: '守渊巡夜者',   ai: 'hard',      recipe: ['金', '金', '金', '普', '普'] },
        { type: 'reward',   label: '1-6', name: '灯塔赠礼' },
        { type: 'boss',     label: '1-7', name: '千岛神社 · 神尾雪', ai: 'nightmare', recipe: ['金', '金', '金', '金', '普', '普'] }
      ]
    },
    {
      act: 2, roman: 'II', name: '维洛利亚霓虹港', en: 'ACT II · VELORIA HARBOR',
      tagline: '暮色海峡与鎏金筹码', dealWindow: 6,
      nodes: [
        { type: 'battle',   label: '2-1', name: '镜湾霓虹客',   ai: 'easy',      recipe: ['金', '金', '普', '普', '普'] },
        { type: 'reward',   label: '2-2', name: '霓虹典当行' },
        { type: 'battle',   label: '2-3', name: '暮色筹码师',   ai: 'normal',    recipe: ['金', '金', '金', '普', '普'] },
        { type: 'workshop', label: '2-4', name: '霓虹精炼阁' },
        { type: 'elite',    label: '2-5', name: '云端执事官',   ai: 'hard',      recipe: ['彩', '金', '金', '普', '普'] },
        { type: 'reward',   label: '2-6', name: '镜湾秘藏' },
        { type: 'boss',     label: '2-7', name: '霓虹幻影卿',   ai: 'nightmare', recipe: ['彩', '金', '金', '金', '金', '普'] }
      ]
    },
    {
      act: 3, roman: 'III', name: '辰海旧都', en: 'ACT III · CHENHAI CAPITAL',
      tagline: '枯山神社与天上宫阙', dealWindow: 7,
      nodes: [
        { type: 'battle',   label: '3-1', name: '泉崎守灯人',   ai: 'normal',    recipe: ['金', '金', '金', '普', '普'] },
        { type: 'reward',   label: '3-2', name: '古社绘马架' },
        { type: 'battle',   label: '3-3', name: '古庭棋客',     ai: 'normal',    recipe: ['金', '金', '金', '金', '普'] },
        { type: 'workshop', label: '3-4', name: '泉崎锻印社' },
        { type: 'elite',    label: '3-5', name: '枯山水剑客',   ai: 'hard',      recipe: ['彩', '金', '金', '金', '普'] },
        { type: 'reward',   label: '3-6', name: '清水雅集' },
        { type: 'boss',     label: '3-7', name: '辰海宫阙主',   ai: 'nightmare', recipe: ['彩', '彩', '金', '金', '金', '普'] }
      ]
    },
    {
      act: 4, roman: 'IV', name: '奥里亚银白高塔', en: 'ACT IV · AUREA SPIRE',
      tagline: '冷白钢铁森林与秩序中枢', dealWindow: 8,
      nodes: [
        { type: 'battle',   label: '4-1', name: '银塔演算员',   ai: 'normal',    recipe: ['金', '金', '金', '金', '普'] },
        { type: 'reward',   label: '4-2', name: '高塔补给舱' },
        { type: 'battle',   label: '4-3', name: '钢铁哨兵',     ai: 'normal',    recipe: ['金', '金', '金', '金', '金'] },
        { type: 'workshop', label: '4-4', name: '银塔重构室' },
        { type: 'elite',    label: '4-5', name: '高塔仲裁者',   ai: 'hard',      recipe: ['彩', '彩', '金', '金', '金'] },
        { type: 'reward',   label: '4-6', name: '天穹藏匣' },
        { type: 'boss',     label: '4-7', name: '银塔执律官',   ai: 'nightmare', recipe: ['彩', '彩', '彩', '金', '金', '金'] }
      ]
    },
    {
      act: 5, roman: 'V', name: '裂隙海峡 · 观测回廊', en: 'ACT V · RIFT STRAIT',
      tagline: '现世与旧世的时空断层', dealWindow: 8,
      nodes: [
        { type: 'battle',   label: '5-1', name: '裂隙巡航者',   ai: 'normal',    recipe: ['金', '金', '金', '金', '普', '普'] },
        { type: 'reward',   label: '5-2', name: '观测星龛' },
        { type: 'battle',   label: '5-3', name: '残响译码师',   ai: 'normal',    recipe: ['彩', '金', '金', '金', '普', '普'] },
        { type: 'workshop', label: '5-4', name: '裂隙校准坊' },
        { type: 'elite',    label: '5-5', name: '时序执法官',   ai: 'hard',      recipe: ['彩', '彩', '金', '金', '金', '普'] },
        { type: 'reward',   label: '5-6', name: '断层秘藏' },
        { type: 'boss',     label: '5-7', name: '裂隙观测主',   ai: 'nightmare', recipe: ['彩', '彩', '彩', '金', '金', '金', '普'] }
      ]
    },
    {
      act: 6, roman: 'VI', name: '诺斯塔伽 · 灰烬双日', en: 'ACT VI · ASHES OF NOSTALGIA',
      tagline: '破碎双日与被擦除的旧世繁华', dealWindow: 9,
      nodes: [
        { type: 'battle',   label: '6-1', name: '灰烬拾荒者',   ai: 'normal',    recipe: ['彩', '金', '金', '金', '金', '普'] },
        { type: 'reward',   label: '6-2', name: '双日祭坛' },
        { type: 'battle',   label: '6-3', name: '废轨守站人',   ai: 'normal',    recipe: ['彩', '彩', '金', '金', '金', '普'] },
        { type: 'workshop', label: '6-4', name: '余烬锻造炉' },
        { type: 'elite',    label: '6-5', name: '焦土骑卫',     ai: 'hard',      recipe: ['彩', '彩', '金', '金', '金', '金'] },
        { type: 'reward',   label: '6-6', name: '旧世遗珍' },
        { type: 'boss',     label: '6-7', name: '归墟旧恨',     ai: 'nightmare', recipe: ['彩', '彩', '彩', '金', '金', '金', '金'] }
      ]
    },
    {
      act: 7, roman: 'VII', name: '星海深渊 · 视界之眼', en: 'ACT VII · HORIZON EYE',
      tagline: '星海巨鲸与黑洞之眼的高维彼岸', dealWindow: 9,
      nodes: [
        { type: 'battle',   label: '7-1', name: '星尘巡礼者',   ai: 'normal',    recipe: ['彩', '彩', '金', '金', '金', '金'] },
        { type: 'reward',   label: '7-2', name: '视界星龛' },
        { type: 'battle',   label: '7-3', name: '引力司仪',     ai: 'hard',      recipe: ['彩', '彩', '彩', '金', '金', '金'] },
        { type: 'workshop', label: '7-4', name: '终末织梦炉' },
        { type: 'elite',    label: '7-5', name: '渊海代行者',   ai: 'hard',      recipe: ['彩', '彩', '彩', '金', '金', '金'] },
        { type: 'reward',   label: '7-6', name: '彼岸终赠' },
        { type: 'boss',     label: '7-7', name: '塔尔塔洛斯',   ai: 'nightmare', recipe: ['彩', '彩', '彩', '彩', '金', '金', '金'] }
      ]
    }
  ];

  const TUTORIAL_ACT = {
    act: 0,
    roman: '序',
    name: '汐凪见习牌桌',
    en: 'TUTORIAL · 梦境远征教学关',
    tagline: '4 站快速熟悉卡包、神龛、工坊与词条',
    dealWindow: 3,
    nodes: [
      { type: 'battle',   label: 'T-1', name: '见习牌客', ai: 'easy', recipe: ['普', '普'] },
      { type: 'reward',   label: 'T-2', name: '教学神龛' },
      { type: 'workshop', label: 'T-3', name: '教学工坊' },
      { type: 'elite',    label: 'T-4', name: '巡夜教官', ai: 'easy', recipe: ['金', '普', '普'] }
    ]
  };

  const AI_LABEL = { easy: '简单', normal: '普通', hard: '困难', nightmare: '噩梦' };
  const NODE_FULL = { battle: '普通战斗', reward: '奖励神龛', workshop: '织梦工坊', elite: '精英战', boss: '首领战' };
  const NODE_SHORT = { battle: '战斗', reward: '宝箱', workshop: '工坊', elite: '精英', boss: '首领' };

  /* 精致矢量节点图标（普通=细剑 / 奖励=宝箱 / 工坊=星纹虹吸炉 / 精英=交叉双剑 / 首领=王冠 / 已通=对勾） */
  const NODE_ICON_SVG = {
    battle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 4.5l-1.4 4.8-7.1 7.1-2.4-2.4 7.1-7.1L19 4.5z"/><path d="M7.2 12.2l4.6 4.6"/><path d="M8.1 15.9L4.8 19.2"/><circle cx="4.5" cy="19.5" r="1.1" fill="currentColor" stroke="none"/></svg>',
    reward: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5V8.6C4 6.5 6.8 5 12 5s8 1.5 8 3.6v1.9"/><rect x="4" y="10.5" width="16" height="8.5" rx="2"/><path d="M4 11h16"/><rect x="10.2" y="9.1" width="3.6" height="4.2" rx="0.9" fill="currentColor" fill-opacity="0.16"/><circle cx="12" cy="11.2" r="0.7" fill="currentColor" stroke="none"/></svg>',
    workshop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 4h5"/><path d="M10.5 4v4.4L6.3 15.6A2.6 2.6 0 0 0 8.5 19.5h7a2.6 2.6 0 0 0 2.2-3.9L13.5 8.4V4"/><path d="M8.2 14.4h7.6" opacity="0.72"/><circle cx="11" cy="16.5" r="0.8" fill="currentColor" stroke="none"/><circle cx="14.2" cy="15.9" r="0.65" fill="currentColor" stroke="none"/><path d="M18.6 5.2l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6.6-1.5z" fill="currentColor" stroke="none"/></svg>',
    elite: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5L15.8 15.3"/><path d="M19 4.5L8.2 15.3"/><path d="M5 4.5l3.2.6"/><path d="M19 4.5l-3.2.6"/><path d="M13.5 17.6l4.1-4.1"/><path d="M10.5 17.6l-4.1-4.1"/><path d="M15.8 15.8L19.2 19.2"/><path d="M8.2 15.8L4.8 19.2"/></svg>',
    boss: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 17.2L5.3 8.4l4.7 4L12 6l2 6.4 4.7-4 1.8 8.8H3.5z"/><path d="M4.2 19.8h15.6"/><circle cx="12" cy="4.2" r="1.1" fill="currentColor" stroke="none"/></svg>',
    done: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 7.8"/></svg>'
  };

  function nodeIconSvg(type) {
    return NODE_ICON_SVG[type] || NODE_ICON_SVG.battle;
  }

  /* 七幕地域小纹章 SVG */
  const ACT_ICON_SVG = {
    1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5v2"/><path d="M11 10h6l1.2 10H9.8L11 10z"/><path d="M10.5 10l3.5-3 3.5 3"/><path d="M4 22c2.5-1.5 5.5-1.5 8 0s5.5 1.5 8 0c1.4-.8 2.8-1.1 4-1"/><path d="M18.5 8.5l4-1.5"/><path d="M9.5 8.5l-4-1.5"/></svg>',
    2: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V11l4-3v13"/><path d="M18 21V8l4 3v10"/><path d="M10 15c2.2-2 5.8-2 8 0"/><path d="M4 21h20"/><path d="M14 5v3"/></svg>',
    3: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9.5c4.5 1.2 13.5 1.2 18 0"/><path d="M7 13h14"/><path d="M9.5 10v11"/><path d="M18.5 10v11"/><path d="M14 10v3"/></svg>',
    4: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4l3.2 17H10.8L14 4z"/><ellipse cx="14" cy="14" rx="10" ry="3.8" transform="rotate(-18 14 14)"/><path d="M8 22h12"/></svg>',
    5: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4l2.2 6.8L23 14l-6.8 3.2L14 24l-2.2-6.8L5 14l6.8-3.2L14 4z"/><path d="M7 7l14 14" stroke-dasharray="2.4 2.4" opacity="0.7"/></svg>',
    6: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="12" r="5"/><circle cx="18.2" cy="14.5" r="4.2" stroke-dasharray="2.5 2"/><path d="M4 22h20"/><path d="M9 19l3-3 3.5 3.5 2.5-2.5"/></svg>',
    7: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 14s4.2-6.5 10.5-6.5S24.5 14 24.5 14s-4.2 6.5-10.5 6.5S3.5 14 3.5 14z"/><circle cx="14" cy="14" r="3.4"/><circle cx="14" cy="14" r="1.2" fill="currentColor" stroke="none"/></svg>'
  };

  /* ---------- 14 项敌方随机词条词典（营地提前预报 + 牌桌敌方名下实时展示） ---------- */
  const ENEMY_AFFIXES = [
    { id: 'first_strike',    cat: 'atk',    icon: '⚡', name: '先声夺势', desc: '战斗第 1 回合，敌方总点数额外 +1。' },
    { id: 'endgame_surge',   cat: 'atk',    icon: '🌊', name: '残局狂潮', desc: '当敌方特殊手牌 ≤ 4 张时，敌方每回合总点数 +1。' },
    { id: 'charge_rhythm',   cat: 'atk',    icon: '⏱', name: '蓄力节拍', desc: '每在3n回合时，敌方本回合总点数+2。' },
    { id: 'void_form',       cat: 'atk',    icon: '◌', name: '虚空赋形', desc: '敌方打出的「空白」牌本回合额外提供 +1 点。' },
    { id: 'fast_gold_cd',    cat: 'tempo',  icon: '✦', name: '速冷压制', desc: '敌方打出的「金卡」基础冷却 −1 回合。' },
    { id: 'frost_counter',   cat: 'tempo',  icon: '❄', name: '霜冻回击', desc: '敌方每次赢下回合时，随机冻结我方 1 张未冷却特殊牌额外冷却 1 回合。' },
    { id: 'short_tide',      cat: 'tempo',  icon: '⌛', name: '急促潮汐', desc: '本场补牌窗口 −2 回合。', excludes: ['long_mist'] },
    { id: 'long_mist',       cat: 'tempo',  icon: '🌫', name: '漫长雾夜', desc: '本场补牌窗口 +3 回合。', excludes: ['short_tide'] },
    { id: 'silent_open',     cat: 'rule',   icon: '🔇', name: '静默序幕', desc: '第 1 回合双方所有「彩卡」技能暂时失效。' },
    { id: 'iron_guard',      cat: 'rule',   icon: '🛡', name: '护心障壁', desc: '每场前 1 次（首领前 2 次），敌方仅差 1 点落败时强行改判平局。' },
    { id: 'mist_veil',       cat: 'rule',   icon: '👁', name: '迷雾遮蔽', desc: '本场战斗无法观测敌方的「已知牌」。', noBoss: true },
    { id: 'greedy_loot',     cat: 'rule',   icon: '♠', name: '贪婪夺势', desc: '敌方每次赢下回合时，额外从公共牌堆多摸 1 张牌。' },
    { id: 'star_delay',      cat: 'danger', icon: '🌘', name: '星轨迟滞', desc: '我方手牌中全部「彩卡」基础冷却 +1 回合。', danger: true },
    { id: 'abyss_reinforce', cat: 'danger', icon: '👑', name: '渊海增援', desc: '敌方的初始手牌数+1。', danger: true }
  ];
  const AFFIX_MAP = Object.create(null);
  ENEMY_AFFIXES.forEach((a) => { AFFIX_MAP[a.id] = a; });

  /* 远征主页规则小图标 */
  const PILLAR_ICON_SVG = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="11" height="14" rx="2"/><path d="M9 5V3.8A1.8 1.8 0 0 1 10.8 2h7.4A1.8 1.8 0 0 1 20 3.8v11.4a1.8 1.8 0 0 1-1.8 1.8H15"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="17" height="12.5" rx="2.2"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M12 11.5v3.5"/><circle cx="12" cy="11.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.3 5.7L20 11l-5.7 2.3L12 19l-2.3-5.7L4 11l5.7-2.3L12 3z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l7.5 3.2v5.8c0 4.6-3.1 8.2-7.5 9.8-4.4-1.6-7.5-5.2-7.5-9.8V6.7L12 3.5z"/><path d="M9.5 12l2 2 3.5-4"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><polygon points="12,5.5 17.6,15.2 6.4,15.2" fill="none"/><polygon points="12,18.5 17.6,8.8 6.4,8.8" fill="none"/></svg>'
  ];

  /* 唯一祝福专属塔罗线绘 SVG 图标 */
  const RELIC_ICON_SVG = {
    pack_plus_2: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="20" height="13.5" rx="3"/><path d="M9.5 9V7A2.5 2.5 0 0 1 12 4.5h4A2.5 2.5 0 0 1 18.5 7v2"/><path d="M4 13.5h20"/><path d="M14 11.5v5"/><path d="M11.5 14h5"/></svg>',
    hand_plus_2: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="7" width="11" height="15.5" rx="2" transform="rotate(-8 10 14.5)"/><rect x="12.5" y="6" width="11" height="15.5" rx="2" transform="rotate(8 18 13.5)"/><path d="M18 11.5v4"/><path d="M16 13.5h4"/></svg>',
    enemy_hand_minus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 18.8A8.2 8.2 0 0 1 9.2 8.5a8.5 8.5 0 1 0 10.3 10.3z"/><path d="M16.5 9.5h5.5"/></svg>',
    enemy_ai_down: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12c2.5-2 5.5-2 8 0s5.5 2 8 0"/><path d="M4 17c2.8-2 6-2 8.8 0s6 2 8.8 0"/><circle cx="10" cy="7.5" r="2"/><circle cx="18.5" cy="8.5" r="1.4"/><path d="M14 20.5v3.5m0 0-2-2m2 2 2-2"/></svg>',
    shrine_reroll_plus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4.5h12M8 23.5h12"/><path d="M9.5 4.5v3.5c0 2.5 2.2 4.3 4.5 6 2.3-1.7 4.5-3.5 4.5-6V4.5"/><path d="M9.5 23.5V20c0-2.5 2.2-4.3 4.5-6 2.3 1.7 4.5 3.5 4.5 6v3.5"/><path d="M12 20.5h4"/></svg>',
    shrine_extra_pick: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4.2l1.6 4.2 4.2 1.6-4.2 1.6L14 15.8l-1.6-4.2-4.2-1.6 4.2-1.6L14 4.2z"/><path d="M7.4 16.4l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5z"/><path d="M20.6 16.4l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5z"/></svg>',
    ws_brew_99: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 4.5h7M11.5 4.5v5.2L6.8 18.8A3 3 0 0 0 9.4 23.2h9.2a3 3 0 0 0 2.6-4.4l-4.7-9.1V4.5"/><path d="M9.6 17.8c1.1-1.6 3.1-1.6 4.4 0 1.3 1.6 3.3 1.6 4.4 0"/><path d="M9.6 17.8c1.1 1.6 3.1 1.6 4.4 0 1.3-1.6 3.3-1.6 4.4 0"/></svg>',
    ws_hermes_cai: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4v20"/><path d="M5 10.5c3-2.6 6-2 9 0 3-2 6-2.6 9 0-2.5 2.4-5.5 3.1-9 2-3.5 1.1-6.5.4-9-2z"/><path d="M10.5 16.2c2.2-1.4 4.8-1.4 7 0-2.2 1.8-4.8 1.8-7 0z"/><path d="M11 20.4c1.9-1.2 4.1-1.2 6 0"/></svg>',
    ws_card_plus_5: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="7.5" width="10.5" height="14.5" rx="2" transform="rotate(-10 9.8 14.8)"/><rect x="12.5" y="6.2" width="10.5" height="14.5" rx="2" transform="rotate(9 17.8 13.5)"/><path d="M19.8 4.4l2.2 2-2.2 2"/><path d="M8.2 23.6l-2.2-2 2.2-2"/></svg>',
    ws_relic_plus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="9.2"/><circle cx="14" cy="14" r="5.2" stroke-dasharray="2.6 2.6"/><path d="M14 4.8v2.6M14 20.6v2.6M4.8 14h2.6M20.6 14h2.6"/><circle cx="14" cy="14" r="1.5" fill="currentColor" stroke="none"/></svg>',
    the_world: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="10.5"/><ellipse cx="14" cy="14" rx="10.5" ry="4.2" transform="rotate(-28 14 14)"/><ellipse cx="14" cy="14" rx="10.5" ry="4.2" transform="rotate(28 14 14)"/><path d="M14 6.8l1.6 4.6 4.6 1.6-4.6 1.6-1.6 4.6-1.6-4.6-4.6-1.6 4.6-1.6L14 6.8z" fill="currentColor" fill-opacity="0.22"/></svg>',
    gold_fast_cd: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4v20"/><path d="M5.3 9l17.4 10"/><path d="M22.7 9L5.3 19"/><path d="M11.5 6.2L14 8.5l2.5-2.3"/><path d="M11.5 21.8L14 19.5l2.5 2.3"/></svg>',
    cai_cd_minus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="14" cy="14" rx="10.5" ry="4.6" transform="rotate(-24 14 14)"/><path d="M14 6.5l1.6 4.9L20.5 13l-4.9 1.6L14 19.5l-1.6-4.9L7.5 13l4.9-1.6L14 6.5z"/></svg>',
    first_round_plus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.8 4L7.5 15.2h6.2L12.2 24l8.3-11.2h-6.2L15.8 4z"/></svg>',
    blank_plus_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="2.2"/><path d="M14 5.5c2.2 0 3.2 2.4 2 4.3 2.1-.6 4.2.9 3.6 3.1-.5 1.9-2.7 2.2-4.2 1.1 1.5 1.4 1.2 3.8-.8 4.4-2.1.6-3.7-1.4-3.1-3.4-1.5 1.3-3.9.9-4.4-1.2-.5-2.1 1.5-3.6 3.5-2.9-1.2-1.9-.2-5.4 3.4-5.4z"/></svg>',
    peek_two: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 14s4-6.2 10.5-6.2S24.5 14 24.5 14s-4 6.2-10.5 6.2S3.5 14 3.5 14z"/><circle cx="14" cy="14" r="3.2"/><circle cx="14" cy="14" r="1" fill="currentColor" stroke="none"/></svg>',
    revive_shield: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4.5c2.2 2.4 3.2 4.3 3.2 6a3.2 3.2 0 1 1-6.4 0c0-1.7 1-3.6 3.2-6z"/><rect x="10.5" y="14.5" width="7" height="9" rx="1.5"/><path d="M8 23.5h12"/></svg>',
    relative_equality: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5v18M8.5 23h11M5.5 9.5h17"/><path d="M7.5 9.5L4.5 16h6l-3-6.5z"/><path d="M20.5 9.5L17.5 16h6l-3-6.5z"/><circle cx="14" cy="5.2" r="1.4" fill="currentColor" stroke="none"/></svg>',
    gods_glimpse: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 14s4.2-6.6 10.8-6.6S24.8 14 24.8 14s-4.2 6.6-10.8 6.6S3.2 14 3.2 14z"/><circle cx="14" cy="14" r="3.6"/><path d="M14 4.2v2M14 21.8v2M6.4 6.4l1.5 1.5M20.1 20.1l1.5 1.5M21.6 6.4l-1.5 1.5M7.9 20.1l-1.5 1.5"/></svg>',
    gain_gold_2: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="7" width="11" height="15" rx="2"/><path d="M12 7V5.5A1.5 1.5 0 0 1 13.5 4h7A1.5 1.5 0 0 1 22 5.5v13a1.5 1.5 0 0 1-1.5 1.5H17"/><path d="M11.5 12l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1 1-2.2z"/></svg>',
    gain_cai_1: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19a9 9 0 0 1 18 0"/><path d="M8.5 19a5.5 5.5 0 0 1 11 0"/><path d="M14 6.5l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2 1.2-2.8z"/></svg>',
    upgrade_pu_to_jin: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 5h7"/><path d="M11.5 5v5.2L6.8 19a3 3 0 0 0 2.6 4.5h9.2a3 3 0 0 0 2.6-4.5l-4.7-8.8V5"/><path d="M8.5 18h11"/><circle cx="14" cy="14.5" r="1" fill="currentColor" stroke="none"/></svg>',
    sin_forbidden_cast: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5.5c4.5 0 7.5 3.6 7.5 8.5 0 5-3.2 9.2-7.5 9.2S6.5 19 6.5 14c0-4.9 3-8.5 7.5-8.5z"/><path d="M14 5.5c.6-1.8 2-2.8 3.6-2.5"/><path d="M9 12.2l10 3.6M19 12.2l-10 3.6"/></svg>',
    sin_purify_swap: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3.8c3.4 4.2 6.8 7.5 6.8 12.2a6.8 6.8 0 1 1-13.6 0c0-3 1.4-5.7 3.6-8 .2 2 1.2 3.1 2.4 3.6-.7-2.8-.2-5.4.8-7.8z" fill="currentColor" fill-opacity="0.16"/><path d="M14 13.2l1.2 2.7 2.7 1.2-2.7 1.2-1.2 2.7-1.2-2.7-2.7-1.2 2.7-1.2 1.2-2.7z"/></svg>',
    sin_pact_draw: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 14s3.8-6.4 9.8-6.4 9.8 6.4 9.8 6.4-3.8 6.4-9.8 6.4S4.2 14 4.2 14z"/><circle cx="14" cy="14" r="3.4"/><path d="M14 11.4v5.2M11.4 14h5.2"/><path d="M7.2 6.2l2 1.8M20.8 6.2l-2 1.8"/></svg>',
    sin_blood_tithe: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 5.5h11l-1.2 6.8a4.4 4.4 0 0 1-8.6 0L8.5 5.5z"/><path d="M14 15.8v7.4M9.6 23.2h8.8"/><path d="M14 7.6c1.2 1.5 1.8 2.6 1.8 3.5a1.8 1.8 0 1 1-3.6 0c0-.9.6-2 1.8-3.5z" fill="currentColor" fill-opacity="0.22"/></svg>',
    sin_weight_power: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.8 19.5L7.2 9.5l4.4 4.5L14 6.5l2.4 7.5 4.4-4.5 2.4 10H4.8z" fill="currentColor" fill-opacity="0.14"/><path d="M5.5 22.8h17"/><path d="M9.5 15.6l4.5-2.6 4.5 2.6"/></svg>',
    sin_reliquary: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="8.5" width="19" height="14" rx="2.8"/><path d="M4.5 13.2h19"/><path d="M9.2 8.5V6.6A2.2 2.2 0 0 1 11.4 4.4h5.2a2.2 2.2 0 0 1 2.2 2.2v1.9"/><path d="M14 10.8l2.2 2.4-2.2 2.4-2.2-2.4 2.2-2.4z" fill="currentColor" fill-opacity="0.24"/></svg>',
    original_sin: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="10.4"/><polygon points="14,4.2 17.4,10.2 23.6,11.6 19.2,16.6 20.1,22.8 14,19.8 7.9,22.8 8.8,16.6 4.4,11.6 10.6,10.2" fill="currentColor" fill-opacity="0.16"/><circle cx="14" cy="14" r="3.1"/><circle cx="14" cy="14" r="1.1" fill="currentColor" stroke="none"/></svg>'
  };

  const TIER_ROMAN = ['', 'I', 'II', 'III', 'IV'];

  /* 八花色四阶流派元数据与 32 枚逐阶衍生祝福（严格 I → II → III → IV 顺序解锁，自由混搭不限数量） */
  const SUIT_META = {
    '☕️': { key: 'coffee',  label: '温杯', accent: '#b8702e' },
    '☘️': { key: 'clover',  label: '幸叶', accent: '#3f8a52' },
    '༄':  { key: 'wind',    label: '惠风', accent: '#288d86' },
    '☀️': { key: 'sun',     label: '朝晖', accent: '#cf8c22' },
    '☂':  { key: 'rain',    label: '泉雨', accent: '#2b6cb8' },
    '🌈': { key: 'rainbow', label: '虹尾', accent: '#c45b7d' },
    '🌙': { key: 'moon',    label: '皎月', accent: '#6e52a8' },
    '🐋': { key: 'whale',   label: '鲸渊', accent: '#455068' }
  };

  const SUIT_TIER_DEFS = [
    /* ☕️ 温杯 */
    { suit: '☕️', tier: 1, name: '温杯微醺', desc: '我方的「☕️普」或「☕️金」搭配「空白」使用时，☕️总会回到手牌；我方打出☕️取得平局时，我方下回合的总点数额外+1。' },
    { suit: '☕️', tier: 2, name: '咖啡锁香', desc: '我方「☕️金」与非「彩卡」搭档使用时，☕️总会回到手牌；任意☕️因回手效果回到手牌时，清除☕️的冷却回合数。' },
    { suit: '☕️', tier: 3, name: '双倍特调', desc: '我方「☕️彩」与「彩卡」搭档使用时，☕️也能回到手牌；每场战斗限2次：触发☕️的回手效果时，与☕️搭档的牌一同回手。' },
    { suit: '☕️', tier: 4, name: '白日梦私藏', desc: '我方全部的☕️均可触发回手效果；每次触发☕️的回手效果时，我方从牌堆额外获得1张牌且下回合的总点数额外+2。' },
    /* ☘️ 幸叶 */
    { suit: '☘️', tier: 1, name: '三叶萌芽', desc: '我方同时打出任意两张☘️时，本回合的总点数额外+1。' },
    { suit: '☘️', tier: 2, name: '翠叶连击', desc: '我方打出「☘️金」时，本回合总点数额外+1。' },
    { suit: '☘️', tier: 3, name: '机遇爆发', desc: '消除我方「☘️彩」与「彩卡」搭档使用时的冷却回合数增加的惩罚；当本回合打出☘️且回合总点数净胜对手 ≥ 2 点时，下回合总点数延续 +1。' },
    { suit: '☘️', tier: 4, name: '幸运满溢', desc: '我方所有☘️的点数额外+1；我方同时打出两张☘️时，清除☘️的冷却回合数。' },
    /* ༄ 惠风 */
    { suit: '༄', tier: 1, name: '拂面微风', desc: '我方打出「༄ 金」时，使对方本回合的总点数额外-1。' },
    { suit: '༄', tier: 2, name: '穿林清风', desc: '我方同时打出两张༄时，使对方本回合的总点数额外-1；我方打出的「༄ 金」冷却回合数-1。' },
    { suit: '༄', tier: 3, name: '顺风窃息', desc: '每当我方打出༄并赢下该回合时，使对方随机1张未冷却的手牌进入冷却。' },
    { suit: '༄', tier: 4, name: '蒙福飓风', desc: '我方打出的任意༄都会使对方本回合的总点数额外-1。' },
    /* ☀️ 朝晖 */
    { suit: '☀️', tier: 1, name: '晨光初照', desc: '我方打出「☀️金」且本回合未落败时，立刻从牌堆中额外获得1张牌。' },
    { suit: '☀️', tier: 2, name: '暖阳微晖', desc: '我方手牌中有冷却中的「☀️金」时，打出「☀️普」也能触发[余晖]的效果，且我方本回合的总点数+1。' },
    { suit: '☀️', tier: 3, name: '烈日共鸣', desc: '我方所有的☀️触发的抽牌额外抽牌数+1；通过☀️触发的抽牌抽到「金卡」或「彩卡」时，下回合我方的总点数+1。' },
    { suit: '☀️', tier: 4, name: '不息白昼', desc: '我方手牌拥有任意☀️时，本场的补牌回合数+3；我方每回合打出的☀️总会触发抽牌效果，并会使全部的☀️冷却回合数-1。' },
    /* ☂ 泉雨 */
    { suit: '☂', tier: 1, name: '细雨润牌', desc: '我方打出「☂普」或「☂金」出现平局时，将我方手牌中随机一张最低点的牌放回牌堆并重抽。' },
    { suit: '☂', tier: 2, name: '听雨绵延', desc: '每场战斗限1次：我方打出「☂金」且原始点数落后对方1点时，将本回合强行改为原始平局；每场战斗限3次：我方打出☂未落败且剩余补牌回合数≤2时，本场的补牌回合数+1。' },
    { suit: '☂', tier: 3, name: '净泉淬新', desc: '我方通过☂触发重抽或重置手牌时，至少会抽到1张「金卡」或「彩卡」，并清除我方全部手牌的冷却回合数。' },
    { suit: '☂', tier: 4, name: '无染天雨', desc: '触发「☂彩」的重置效果时，我方保留全部「金卡」与「彩卡」，仅重置「普卡」；每次回合平局时，我方从牌堆中额外获得1张牌。' },
    /* 🌈 虹尾 */
    { suit: '🌈', tier: 1, name: '微虹轻拥', desc: '我方打出「🌈普」或「🌈金」时，与🌈搭档使用的牌的冷却回合数-1。' },
    { suit: '🌈', tier: 2, name: '晴空借势', desc: '每场战斗限2次：我方打出「🌈金」且点数落后对方1点时，将本回合结果改为平局；每次回合平局时，我方下回合的总点数额外+1。' },
    { suit: '🌈', tier: 3, name: '虹桥蓄反', desc: '我方通过「🌈金」或「🌈彩」将回合结果改为平局时，我方下回合的总点数额外+2，且对方本回合打出的牌的冷却回合数+1。' },
    { suit: '🌈', tier: 4, name: '七彩奇迹', desc: '我方通过🌈将回合结果改为平局且点数落后对方≤2点时，改为我方获胜；我方所有🌈的基础冷却回合数变为0。' },
    /* 🌙 皎月 */
    { suit: '🌙', tier: 1, name: '新月冷辉', desc: '我方打出「🌙金」并赢下该回合时，使对方随机1张未冷却的手牌进入冷却；当对方手牌数≤4张时，我方打出「🌙普」使本回合的总点数额外+1。' },
    { suit: '🌙', tier: 2, name: '弦月削锋', desc: '每场战斗限2次：我方打出「🌙金」并赢下该回合时，使对方弃置1张手牌。' },
    { suit: '🌙', tier: 3, name: '蚀月绝境', desc: '我方通过🌙使对方弃置手牌时，优先弃置对方点数最高的非「彩卡」；当对方下回合可用牌≤1张时，我方下回合的总点数额外+2。' },
    { suit: '🌙', tier: 4, name: '终末断罪', desc: '我方打出任意🌙并赢下该回合时，使对方弃置1张手牌；我方打出「🌙彩」时，使对方额外多弃置1张手牌。' },
    /* 🐋 鲸渊 */
    { suit: '🐋', tier: 1, name: '渊海微澜', desc: '我方打出「🐋普」或「🐋金」时，若对方本回合打出了「金卡」或「彩卡」，我方本回合的总点数额外+1。' },
    { suit: '🐋', tier: 2, name: '静默潮汐', desc: '我方打出「🐋金」时，也会使对方本回合的特效全部失效；我方「🐋彩」与「金卡」或「彩卡」搭档使用时，冷却回合数-1。' },
    { suit: '🐋', tier: 3, name: '吞星威压', desc: '我方通过「🐋金」或「🐋彩」成功使对方特效失效时，我方本回合的总点数额外+2，且对方被失效的牌冷却回合数+1。' },
    { suit: '🐋', tier: 4, name: '视界凝视', desc: '我方打出任意🐋均使对方本回合特效失效且对方的加点效果归零；我方所有🐋的冷却回合数固定为1；打出🐋并赢下该回合时，立刻清除我方冷却回合数最长手牌的冷却。' }
  ];

  const SUIT_RELICS = SUIT_TIER_DEFS.map((d) => {
    const sm = SUIT_META[d.suit];
    return {
      id: 'suit_' + sm.key + '_' + d.tier,
      cat: 'suit',
      catName: sm.label + '流派 · ' + TIER_ROMAN[d.tier] + ' 阶',
      icon: d.suit,
      suit: d.suit,
      suitKey: sm.key,
      suitLabel: sm.label,
      suitAccent: sm.accent,
      tier: d.tier,
      stackable: false,
      name: d.name,
      desc: d.desc
    };
  });

  function relicIconSvg(id) {
    const r = RELIC_MAP[id];
    if (r && r.cat === 'suit' && window.CardArt) {
      const q = r.tier >= 4 ? '彩' : r.tier >= 2 ? '金' : '普';
      return CardArt.cardEmblemSvg(r.suit, q);
    }
    return RELIC_ICON_SVG[id] || PILLAR_ICON_SVG[2];
  }

  /* ---------- 15 种基础奇物/祝福 + 32 种八花色四阶流派衍生祝福（共 47 种，全部全局唯一） ---------- */
  const RELICS = [
    {
      id: 'pack_plus_2', cat: 'rule', catName: '超越规则', icon: '🧳', stackable: false,
      name: '扩容手提箱',
      desc: '在休整时，我方卡包的上限数+2。'
    },
    {
      id: 'hand_plus_2', cat: 'rule', catName: '超越规则', icon: '🃏', stackable: false,
      name: '宽阔牌架',
      desc: '在战斗中，我方手牌的上限数+2。'
    },
    {
      id: 'enemy_hand_minus_1', cat: 'rule', catName: '超越规则', icon: '🌘', stackable: false,
      name: '梦境威压',
      desc: '除各关首领节点外，敌人的初始手牌数-1。'
    },
    {
      id: 'enemy_ai_down', cat: 'rule', catName: '超越规则', icon: '🫧', stackable: false,
      name: '微醺迷雾',
      desc: '除各关首领节点外，敌人的难度降低。'
    },
    {
      id: 'shrine_reroll_plus_1', cat: 'rule', catName: '超越规则', icon: '⏳', stackable: false,
      name: '重铸沙漏',
      desc: '在奖励节点中，每个祝福的单独刷新次数+1。'
    },
    {
      id: 'shrine_extra_pick', cat: 'rule', catName: '超越规则', icon: '✦', stackable: false,
      name: '星辰之愿',
      desc: '单次生效：在下一个奖励节点时，可挑选的祝福数+2。'
    },
    {
      id: 'ws_brew_99', cat: 'rule', catName: '超越规则', icon: '⚗️', stackable: false, isWorkshopRelic: true,
      name: '全款梭哈',
      desc: '在工坊节点的「秘酿淬炼」中，可淬炼次数提高至99次！'
    },
    {
      id: 'ws_hermes_cai', cat: 'rule', catName: '超越规则', icon: '🪽', stackable: false, isWorkshopRelic: true,
      name: '赫尔墨斯之赐',
      desc: '在工坊节点的「秘酿淬炼」中，淬炼出「彩卡」的概率提升5倍！'
    },
    {
      id: 'ws_card_plus_5', cat: 'rule', catName: '超越规则', icon: '🃏', stackable: false, isWorkshopRelic: true,
      name: '万象洗牌手',
      desc: '在工坊节点的「卡牌重洗」中，重洗次数+5。'
    },
    {
      id: 'ws_relic_plus_1', cat: 'rule', catName: '超越规则', icon: '❖', stackable: false, isWorkshopRelic: true,
      name: '命轨双铸印',
      desc: '在工坊节点的「祝福重铸」中，重铸次数+1。'
    },
    {
      id: 'gold_fast_cd', cat: 'bless', catName: '梦境祝福', icon: '❄️', stackable: false,
      name: '冰滴速冷',
      desc: '在战斗中，我方打出的「金卡」冷却回合数-1。'
    },
    {
      id: 'cai_cd_minus_1', cat: 'bless', catName: '梦境祝福', icon: '✦', stackable: false,
      name: '星轨加速',
      desc: '在战斗中，我方打出的「彩卡」冷却回合数-1。'
    },
    {
      id: 'first_round_plus_1', cat: 'bless', catName: '梦境祝福', icon: '⚡', stackable: false,
      name: '先声夺人',
      desc: '在战斗中的第1回合时，我方的总点数额外+1。'
    },
    {
      id: 'blank_plus_1', cat: 'bless', catName: '梦境祝福', icon: '🌸', stackable: false,
      name: '留白生花',
      desc: '在战斗中，我方打出「空白」时，我方的总点数额外+1。'
    },
    {
      id: 'peek_two', cat: 'bless', catName: '梦境祝福', icon: '🔍', stackable: false,
      name: '洞察镜片',
      desc: '在战斗开始时，将敌方手牌中点数最高的两张牌计入已知牌。'
    },
    {
      id: 'revive_shield', cat: 'rule', catName: '超越规则', icon: '🕯️', stackable: false,
      name: '不灭余烬',
      desc: '单次生效：在战斗失败时，保留手牌中点数最高的两张牌。'
    },
    {
      id: 'relative_equality', cat: 'rule', catName: '超越规则', icon: '⚖️', stackable: false,
      name: '相对平等',
      desc: '在战斗开始时，随机使敌方的一个词条失效。'
    },
    {
      id: 'gods_glimpse', cat: 'bless', catName: '梦境祝福', icon: '👁️', stackable: false,
      name: '神明的瞥视',
      desc: '单次生效：在下一场战斗中，我方每回合的总点数额外+2。'
    },
    {
      id: 'gain_gold_2', cat: 'supply', catName: '牌库补给', icon: '✨', instant: true, stackable: false,
      name: '鎏金补给',
      desc: '立刻随机获取两张「金卡」进入牌包。'
    },
    {
      id: 'gain_cai_1', cat: 'supply', catName: '牌库补给', icon: '🌈', instant: true, stackable: false, weight: 0.12,
      name: '星虹馈赠',
      desc: '立刻随机获取一张「彩卡」进入牌包。'
    },
    {
      id: 'upgrade_pu_to_jin', cat: 'supply', catName: '牌库淬炼', icon: '⚗️', instant: true, stackable: false,
      name: '炼金手冲',
      desc: '立刻随机将行囊中的两张「普卡」升级为同色「金卡」。'
    },
    /* ---------- 6 枚原罪专属祝福（仅在困难模式第 V 幕起的神龛/工坊重铸中出现） ---------- */
    {
      id: 'sin_forbidden_cast', cat: 'rule', catName: '原罪法则 · V幕+', icon: '❖', stackable: false, isSinRelic: true, weight: 0.45,
      name: '禁果破戒',
      desc: '在战斗中，解除手中「罪牌」的封印，但打出「罪牌」的回合结束后，需弃置一张牌，且本回合打出的「罪牌」的冷却回合数+1。'
    },
    {
      id: 'sin_purify_swap', cat: 'supply', catName: '原罪净炼 · V幕+', icon: '🔥', instant: true, stackable: false, isSinRelic: true, weight: 0.12,
      name: '赎罪圣火',
      desc: '立刻随机将行囊中的一张「罪牌」置换为「彩卡」；若已集齐「彩卡」，则置换为一张「金卡」。'
    },
    {
      id: 'sin_pact_draw', cat: 'rule', catName: '原罪法则 · V幕+', icon: '👁️', stackable: false, isSinRelic: true, weight: 0.12,
      name: '深渊契约',
      desc: '立刻随机获取一张「罪牌」进入牌包；在战斗开始时，将敌方手牌中的「罪牌」计入已知牌。'
    },
    {
      id: 'sin_blood_tithe', cat: 'rule', catName: '原罪法则 · V幕+', icon: '🍷', stackable: false, isSinRelic: true, weight: 0.12,
      name: '七宗献祭',
      desc: '立刻随机获取一张「罪牌」进入牌包；在下一个奖励节点时，可挑选的祝福数+1，若已无下一个奖励节点，则立即随机获取一张「金卡」。'
    },
    {
      id: 'sin_weight_power', cat: 'bless', catName: '原罪祝福 · V幕+', icon: '♛', stackable: false, isSinRelic: true, weight: 0.45,
      name: '负罪冠冕',
      desc: '在战斗中，行囊中每持有3张「罪牌」，我方每回合的总点数额外+1。'
    },
    {
      id: 'sin_reliquary', cat: 'rule', catName: '原罪法则 · V幕+', icon: '🧰', stackable: false, isSinRelic: true, weight: 0.45,
      name: '原罪圣匣',
      desc: '在战斗中，行囊中每持有2张「罪牌」，我方手牌的上限数额外+1。'
    }
  ].concat(SUIT_RELICS);

  /* 终极条件隐藏彩蛋祝福「世界」（仅在单局集齐 8 种花色流派时自动触发合成，绝不进入常规神龛/重铸池） */
  const THE_WORLD_RELIC = {
    id: 'the_world',
    cat: 'secret',
    catName: '终极彩蛋 · 大阿尔克那 XXI',
    icon: '🌐',
    stackable: false,
    secret: true,
    name: '世界',
    desc: '立刻获得全部8张「彩卡」，并永久拥有全部8种羁旅Ⅳ阶的完整效果。'
  };

  /* 终极条件隐藏彩蛋祝福「罪孽」（单局集齐全部 7 张罪牌后在进入下一个休整界面前触发，绝不进入神龛/重铸池） */
  const ORIGINAL_SIN_RELIC = {
    id: 'original_sin',
    cat: 'secret',
    catName: '终极彩蛋 · 原罪之冕 VII',
    icon: '❖',
    stackable: false,
    secret: true,
    name: '罪孽',
    desc: '将7张「罪牌」归还牌堆并化为永恒印记：视为始终持有全部7张「罪牌」（敌方仍可抽到「罪牌」），每拥有1张「罪牌」使牌包上限额外+1，且在战斗中免疫对方全部「罪牌」的技能与状态影响。'
  };

  const RELIC_MAP = Object.create(null);
  RELICS.forEach((r) => { RELIC_MAP[r.id] = r; });
  RELIC_MAP[THE_WORLD_RELIC.id] = THE_WORLD_RELIC;
  RELIC_MAP[ORIGINAL_SIN_RELIC.id] = ORIGINAL_SIN_RELIC;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  /* 仅用于奖励节点（神龛）祝福卡的语义排版：增加绿色、减少红色、普通阿拉伯数字深蓝色、特殊名词加粗 */
  function formatShrineDesc(s) {
    const safe = esc(s);
    return safe.replace(
      /(「[^」]+」|\[[^\]]+\])|(单次生效：?|每场战斗限\d+次：?)|(已知牌|原始平局|首领节点|奖励节点|工坊节点|冷却回合数|补牌回合数|回手效果|重置效果|抽牌效果|加点效果|卡包|牌包|行囊|牌堆|手牌|词条|封印|平局|回手|重置)|(\+\d+)|([-−]\d+)|(\d+)/g,
      (m, quoted, leadTag, keyword, incNum, decNum, plainNum) => {
        if (quoted) return '<strong class="rg-hl-term">' + quoted + '</strong>';
        if (leadTag) {
          return '<strong class="rg-hl-term">' + leadTag.replace(/\d+/g, (d) => '<span class="rg-hl-num">' + d + '</span>') + '</strong>';
        }
        if (keyword) return '<strong class="rg-hl-term">' + keyword + '</strong>';
        if (incNum) return '<span class="rg-hl-inc">' + incNum + '</span>';
        if (decNum) return '<span class="rg-hl-dec">' + decNum + '</span>';
        if (plainNum) return '<span class="rg-hl-num">' + plainNum + '</span>';
        return m;
      }
    );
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
          const sinCnt = [].concat(raw.loadout || [], raw.pack || []).filter((id) => String(id || '').indexOf('罪|') === 0).length;
          const mods = RE ? RE.compileMods(raw.relics, sinCnt) : { packCap: 5 };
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
    /* 教学关与本地预览试看均为纯内存演练，绝不覆盖正式远征存档！ */
    if (run && (run.isTutorial || run.isDemo)) return;
    try {
      if (run) localStorage.setItem(SAVE_KEY, JSON.stringify(run));
      else localStorage.removeItem(SAVE_KEY);
    } catch (e) {}
  }

  function normalizeBestLabel(lbl) {
    const s = String(lbl || '').trim();
    if (!s) return '—';
    if (/^全\s*\d+\s*幕通关$/.test(s)) return '通关';
    return s;
  }

  function loadStats() {
    const def = {
      runs: 0, clears: 0, bestOrder: 0, bestLabel: '—',
      hardClears: 0, hardBestOrder: 0, hardBestLabel: '—',
      worldUnlocked: false, sinUnlocked: false, medals: [], pinnedMedal: '', cardBack: 'default'
    };
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || 'null');
      if (s && typeof s === 'object') {
        const medSet = new Set(Array.isArray(s.medals) ? s.medals.filter((id) => !!MEDAL_MAP[id]) : []);
        // 兼容老存档：已有通关记录或已解锁世界/罪孽彩蛋自动补授对应勋章
        if ((s.clears | 0) > 0) medSet.add('std_clear');
        if ((s.hardClears | 0) > 0) medSet.add('hard_clear');
        if (s.worldUnlocked) medSet.add('world_observer');
        if (s.sinUnlocked) medSet.add('sin_bearer');
        const medals = Array.from(medSet);
        const pinned = (s.pinnedMedal && medSet.has(s.pinnedMedal)) ? s.pinnedMedal : '';
        const cbId = (s.cardBack && CARD_BACK_MAP[s.cardBack] && isCardBackUnlocked(s.cardBack, medals)) ? s.cardBack : 'default';
        return {
          runs: s.runs | 0,
          clears: s.clears | 0,
          bestOrder: s.bestOrder | 0,
          bestLabel: normalizeBestLabel(s.bestLabel),
          hardClears: s.hardClears | 0,
          hardBestOrder: s.hardBestOrder | 0,
          hardBestLabel: normalizeBestLabel(s.hardBestLabel),
          worldUnlocked: !!s.worldUnlocked || medSet.has('world_observer'),
          sinUnlocked: !!s.sinUnlocked || medSet.has('sin_bearer'),
          medals,
          pinnedMedal: pinned,
          cardBack: cbId
        };
      }
    } catch (e) {}
    return def;
  }

  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) {}
  }

  /* ---------- 方向 A + B：21 枚梦旅勋章匣 & 10 款全模式通用幻梦卡背 ---------- */
  const MEDALS = [
    {
      id: 'std_clear', cat: 'milestone', catName: '航程里程碑', tone: 'gold',
      name: '彼岸归航', cond: '首次通关标准远征',
      rewardBack: 'shionagi',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4v3M10.5 11h7l1.4 11H9.1L10.5 11z"/><path d="M10 11l4-4 4 4"/><path d="M4.5 23c2.4-1.4 5-1.4 7.5 0s5.1 1.4 7.5 0 3.2-.9 4-.8"/></svg>'
    },
    {
      id: 'hard_clear', cat: 'milestone', catName: '航程里程碑', tone: 'cosmic',
      name: '视界破晓', cond: '首次通关困难远征',
      rewardBack: 'horizon',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 14s4.3-6.5 10.5-6.5S24.5 14 24.5 14s-4.3 6.5-10.5 6.5S3.5 14 3.5 14z"/><circle cx="14" cy="14" r="3.4"/><circle cx="14" cy="14" r="1.2" fill="currentColor" stroke="none"/></svg>'
    },
    {
      id: 'flawless_std', cat: 'milestone', catName: '无伤荣耀', tone: 'ivory',
      name: '无瑕巡梦', cond: '0 次战败通关任意正式远征',
      rewardBack: 'ivory_gold',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.8l2.5 6.2 6.7.6-5.1 4.4 1.6 6.6L14 18l-5.7 3.6 1.6-6.6-5.1-4.4 6.7-.6L14 3.8z"/></svg>'
    },
    {
      id: 'flawless_hard', cat: 'milestone', catName: '无伤荣耀', tone: 'cosmic',
      name: '星海无伤', cond: '0 次战败通关困难远征',
      rewardBack: 'nostalgia_ash',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19.5L6.8 10l4.8 4.2L14 7l2.4 7.2 4.8-4.2 1.8 9.5H5z"/><path d="M6 22.5h16"/><circle cx="14" cy="4.8" r="1.2" fill="currentColor" stroke="none"/></svg>'
    },
    {
      id: 'suit_master', cat: 'craft', catName: '构筑造诣', tone: 'teal',
      name: '流派宗师', cond: '单局将任意羁旅升至 IV 阶',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="14,3.5 23,9 23,19 14,24.5 5,19 5,9"/><polygon points="14,8.2 18.8,14 14,19.8 9.2,14" fill="currentColor" fill-opacity="0.16"/></svg>'
    },
    {
      id: 'double_suit_master', cat: 'craft', catName: '构筑造诣', tone: 'teal',
      name: '双流派宗师', cond: '单局内同时将 ≥ 2 种不同羁旅升至 IV 阶',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><polygon points="10.2,5.5 16.5,9.5 16.5,17.5 10.2,21.5 4,17.5 4,9.5"/><polygon points="17.8,6.5 24,10.5 24,18.5 17.8,22.5 11.5,18.5 11.5,10.5" fill="currentColor" fill-opacity="0.12"/></svg>'
    },
    {
      id: 'alchemy_miracle', cat: 'craft', catName: '构筑造诣', tone: 'amber',
      name: '秘酿奇迹', cond: '织梦工坊秘酿出彩卡或触发双倍/三倍暴击',
      rewardBack: 'alchemy_amber',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 4.5h7M11.8 4.5v5.2L6.8 18.4A3.2 3.2 0 0 0 9.6 23h8.8a3.2 3.2 0 0 0 2.8-4.6l-5-8.7V4.5"/><path d="M9.4 17h9.2"/><circle cx="12.6" cy="19.8" r="1" fill="currentColor" stroke="none"/><circle cx="16.2" cy="19" r="0.8" fill="currentColor" stroke="none"/></svg>'
    },
    {
      id: 'brew_alchemist', cat: 'craft', catName: '构筑造诣', tone: 'amber',
      name: '手冲炼金师', cond: '单趟远征在织梦工坊累计进行 ≥ 6 次秘酿淬炼',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 4.5h9M11 4.5v4.5l-4.5 7.6A3.4 3.4 0 0 0 9.4 22h9.2a3.4 3.4 0 0 0 2.9-5.4L17 9V4.5"/><path d="M14 11.8l1.2 2.4 2.4 1.2-2.4 1.2-1.2 2.4-1.2-2.4-2.4-1.2 2.4-1.2 1.2-2.4z" fill="currentColor" fill-opacity="0.2"/></svg>'
    },
    {
      id: 'ember_comeback', cat: 'craft', catName: '构筑造诣', tone: 'crimson',
      name: '余烬重燃', cond: '战败后凭牌包火种重战翻盘并最终通关',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14.2 4.2c3.2 3.8 6.3 6.8 6.3 11.1a6.5 6.5 0 1 1-13 0c0-2.6 1.2-5 3.1-7 .2 1.8 1.2 2.8 2.2 3.2-.5-2.6.1-5.2 1.4-7.3z" fill="currentColor" fill-opacity="0.14"/></svg>'
    },
    {
      id: 'rainbow_hoard', cat: 'craft', catName: '构筑造诣', tone: 'prism',
      name: '虹彩满载', cond: '单趟远征中同时持有 ≥ 5 张彩卡',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19.5a9 9 0 0 1 18 0"/><path d="M8.4 19.5a5.6 5.6 0 0 1 11.2 0"/><path d="M11.6 19.5a2.4 2.4 0 0 1 4.8 0"/><circle cx="14" cy="7.2" r="1.2" fill="currentColor" stroke="none"/></svg>'
    },
    {
      id: 'all_eight_rainbows', cat: 'craft', catName: '构筑造诣', tone: 'prism',
      name: '八彩齐辉', cond: '单趟远征中集齐全部 8 张不同彩卡',
      rewardBack: 'veloria_dusk',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="14" r="9.4"/><path d="M14 4.6v18.8M4.6 14h18.8M7.3 7.3l13.4 13.4M20.7 7.3L7.3 20.7" opacity="0.55"/><circle cx="14" cy="14" r="3.2" fill="currentColor" fill-opacity="0.2"/></svg>'
    },
    {
      id: 'plain_champion', cat: 'feat', catName: '极限技巧', tone: 'ivory',
      name: '素牌胜天', cond: '终局行囊 0 张彩卡通关任意正式远征',
      rewardBack: 'chenhai_ink',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="4.5" width="15" height="19" rx="2.6"/><path d="M10.5 14h7M14 10.5v7" opacity="0.55"/><path d="M9.5 8.5h9"/></svg>'
    },
    {
      id: 'last_ember_clear', cat: 'feat', catName: '极限技巧', tone: 'crimson',
      name: '绝境孤火', cond: '战败复活时牌包仅剩 1 张火种，仍成功通关本趟远征',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4.2c2.4 3.2 3.6 5.6 3.6 7.8a3.6 3.6 0 1 1-7.2 0c0-2.2 1.2-4.6 3.6-7.8z" fill="currentColor" fill-opacity="0.18"/><path d="M10.5 17.5h7v5.5h-7z"/><path d="M7.5 23h13"/></svg>'
    },
    {
      id: 'stalemate_breaker', cat: 'feat', catName: '极限技巧', tone: 'teal',
      name: '破局之风', cond: '触发 7 连平死局重置后，最终赢下该场战斗',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M21 14a7 7 0 1 1-2.1-5"/><path d="M21.2 5.4v4.2h-4.2"/><path d="M10.5 14.5l2.4 2.4 4.8-5.2"/></svg>'
    },
    {
      id: 'sin_keeper', cat: 'sin', catName: '困难原罪', tone: 'crimson',
      name: '原罪收容官', cond: '困难远征单局内累计拥有≥ 3 张不同罪牌',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="4.8" y="7.5" width="18.4" height="14.5" rx="2.6"/><path d="M4.8 12.2h18.4"/><path d="M9.6 7.5V5.6A2.1 2.1 0 0 1 11.7 3.5h4.6a2.1 2.1 0 0 1 2.1 2.1v1.9"/><path d="M14 14.2l2.2 2.4-2.2 2.4-2.2-2.4 2.2-2.4z" fill="currentColor" fill-opacity="0.22"/></svg>'
    },
    {
      id: 'sin_breaker', cat: 'sin', catName: '困难原罪', tone: 'amber',
      name: '破戒行者', cond: '借助「禁果破戒」在战斗中亲手打出罪牌并赢下该场战斗',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5.2c4.4 0 7.4 3.6 7.4 8.4 0 5-3.2 9.1-7.4 9.1s-7.4-4.1-7.4-9.1c0-4.8 3-8.4 7.4-8.4z"/><path d="M8.8 11.8l10.4 4.2M19.2 11.8L8.8 16"/></svg>'
    },
    {
      id: 'sin_purifier', cat: 'sin', catName: '困难原罪', tone: 'gold',
      name: '圣火净罪', cond: '使用「赎罪圣火」将 1 张罪牌成功置换为彩卡',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.8c3.4 4.2 6.8 7.5 6.8 12.2a6.8 6.8 0 1 1-13.6 0c0-3 1.4-5.7 3.6-8 .2 2 1.2 3.1 2.4 3.6-.7-2.8-.2-5.4.8-7.8z" fill="currentColor" fill-opacity="0.16"/><path d="M14 13.4l1.2 2.5 2.5 1.2-2.5 1.2-1.2 2.5-1.2-2.5-2.5-1.2 2.5-1.2 1.2-2.5z"/></svg>'
    },
    {
      id: 'abyss_pure', cat: 'sin', catName: '困难原罪', tone: 'cosmic',
      name: '深渊孤勇', cond: '在困难第 V～VII 幕中，不携带任何罪牌赢下一场首领战',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.8l8.2 3.4v6.6c0 5-3.4 9-8.2 10.6-4.8-1.6-8.2-5.6-8.2-10.6V7.2L14 3.8z" fill="currentColor" fill-opacity="0.12"/><path d="M10.5 14l2.4 2.4 4.8-5"/></svg>'
    },
    {
      id: 'world_observer', cat: 'secret', catName: '隐秘契机', tone: 'world', secret: true,
      name: '世界观测者', cond: '集齐八种花色流派并收下隐藏祝福「世界」',
      rewardBack: 'world_xxi',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="14" r="9.6" stroke-dasharray="2.4 2.2"/><ellipse cx="14" cy="14" rx="9.6" ry="3.8" transform="rotate(-24 14 14)"/><ellipse cx="14" cy="14" rx="9.6" ry="3.8" transform="rotate(24 14 14)"/><circle cx="14" cy="14" r="2.2" fill="currentColor" stroke="none"/></svg>'
    },
    {
      id: 'sin_bearer', cat: 'secret', catName: '隐秘契机', tone: 'crimson', secret: true,
      name: '原罪背负者', cond: '集齐全部七张原罪并背负隐藏祝福「罪孽」',
      rewardBack: 'seven_sins',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="14" r="10"/><polygon points="14,4.5 17.2,10.2 23.2,11.6 19,16.4 19.8,22.4 14,19.5 8.2,22.4 9,16.4 4.8,11.6 10.8,10.2" fill="currentColor" fill-opacity="0.16"/><circle cx="14" cy="14" r="2.6"/></svg>'
    },
    {
      id: 'twin_crowns', cat: 'secret', catName: '隐秘契机', tone: 'world', secret: true,
      name: '穹渊双冕', cond: '单局同时持有终极隐藏祝福「世界」与「罪孽」',
      svg: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.2" cy="14" r="6.8"/><circle cx="17.8" cy="14" r="6.8"/><path d="M14 8.2l1.6 5.8-1.6 5.8-1.6-5.8L14 8.2z" fill="currentColor" fill-opacity="0.28"/></svg>'
    }
  ];
  const MEDAL_MAP = Object.create(null);
  MEDALS.forEach((m) => { MEDAL_MAP[m.id] = m; });

  const CARD_BACKS = [
    {
      id: 'default', name: '白日梦和纸', en: 'DAYDREAM WASHI',
      unlockMedal: '', desc: '白日梦咖啡馆经典奶油和纸卡背，初始即可使用。'
    },
    {
      id: 'shionagi', name: '汐凪灯塔 · 鎏金海图', en: 'SHIONAGI CHART',
      unlockMedal: 'std_clear', desc: '深蓝漆面与鎏金罗盘海图纹，首次通关标准远征解锁。'
    },
    {
      id: 'ivory_gold', name: '无瑕巡梦 · 象牙金箔', en: 'IVORY GOLD LEAF',
      unlockMedal: 'flawless_std', desc: '珠光象牙宣纸与浮雕月桂金箔，0 战败通关任意远征解锁。'
    },
    {
      id: 'alchemy_amber', name: '织梦虹吸 · 琥珀铜箔', en: 'ALCHEMY AMBER',
      unlockMedal: 'alchemy_miracle', desc: '焦糖琥珀玻璃与古铜炼金星轨，达成织梦工坊「秘酿奇迹」解锁。'
    },
    {
      id: 'veloria_dusk', name: '维洛利亚 · 暮色霓虹', en: 'VELORIA NEON',
      unlockMedal: 'all_eight_rainbows', desc: '靛蓝海港暮色与玫瑰金斜切折光，集齐全部 8 张彩卡解锁。'
    },
    {
      id: 'chenhai_ink', name: '枯山月影 · 辰海和墨', en: 'CHENHAI INK',
      unlockMedal: 'plain_champion', desc: '青灰水墨宣纸与枯山水银月涟漪，0 彩卡「素牌胜天」通关解锁。'
    },
    {
      id: 'horizon', name: '星海深渊 · 视界之眼', en: 'HORIZON EYE',
      unlockMedal: 'hard_clear', desc: '深邃星海玄金与高维视界纹印，通关困难远征解锁。'
    },
    {
      id: 'nostalgia_ash', name: '诺斯塔伽 · 灰烬双日', en: 'ASHES OF NOSTALGIA',
      unlockMedal: 'flawless_hard', desc: '灰金和纸焦边与鎏金暗绯双日蚀环，困难远征0战败「星海无伤」解锁。'
    },
    {
      id: 'world_xxi', name: '大阿尔克那 · XXI', en: 'THE WORLD · XXI',
      unlockMedal: 'world_observer', secret: true, desc: '八曜虹彩星环与紫金秘纹，触发隐藏终极契机「世界」后解锁。'
    },
    {
      id: 'seven_sins', name: '七宗原罪 · 黑红六芒', en: 'SEVEN DEADLY SINS',
      unlockMedal: 'sin_bearer', secret: true, desc: '深邃黑曜与暗红双框，中央烙印绯红六芒星，触发隐藏契机「罪孽」后解锁。'
    }
  ];
  const CARD_BACK_MAP = Object.create(null);
  CARD_BACKS.forEach((cb) => { CARD_BACK_MAP[cb.id] = cb; });

  let vaultDemoOverride = null; // 本地 ?demo=vault 试看专用，绝不写入正式存档

  function getStatsView() {
    if (vaultDemoOverride) return vaultDemoOverride;
    return loadStats();
  }

  function isCardBackUnlocked(backId, medalsArr) {
    const cb = CARD_BACK_MAP[backId];
    if (!cb) return false;
    if (!cb.unlockMedal) return true;
    const list = Array.isArray(medalsArr) ? medalsArr : getStatsView().medals;
    return list.indexOf(cb.unlockMedal) >= 0;
  }

  function applyCardBack(backId) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const st = getStatsView();
    const id = backId || st.cardBack || 'default';
    const valid = (CARD_BACK_MAP[id] && isCardBackUnlocked(id, st.medals)) ? id : 'default';
    if (valid === 'default') document.documentElement.removeAttribute('data-card-back');
    else document.documentElement.setAttribute('data-card-back', valid);
  }

  function showMedalToast(medalIds) {
    if (typeof document === 'undefined' || !document.body || !medalIds || !medalIds.length) return;
    const first = MEDAL_MAP[medalIds[0]];
    if (!first) return;
    const old = document.getElementById('rgMedalToast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'rgMedalToast';
    el.className = 'rg-medal-toast is-' + (first.tone || 'gold');
    const backMeta = first.rewardBack ? CARD_BACK_MAP[first.rewardBack] : null;
    el.innerHTML = '<span class="rg-mt-crest" aria-hidden="true">' + first.svg + '</span>'
      + '<div class="rg-mt-copy">'
      + '<span>✦ 解锁梦旅勋章' + (medalIds.length > 1 ? (' +' + medalIds.length) : '') + '</span>'
      + '<strong>' + esc(first.name) + '</strong>'
      + (backMeta ? ('<em>同时解锁卡背「' + esc(backMeta.name) + '」</em>') : '')
      + '</div>';
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-in'));
    setTimeout(() => {
      el.classList.remove('is-in');
      setTimeout(() => el.remove(), 320);
    }, 3600);
  }

  function unlockMedals(ids, run, silentToast) {
    if (run && (run.isTutorial || run.isDemo)) return [];
    const st = loadStats();
    const set = new Set(st.medals || []);
    const newly = [];
    (ids || []).forEach((id) => {
      if (!MEDAL_MAP[id] || set.has(id)) return;
      set.add(id);
      newly.push(id);
    });
    if (!newly.length) return [];
    st.medals = Array.from(set);
    if (!st.pinnedMedal) st.pinnedMedal = newly[0];
    if (set.has('world_observer')) st.worldUnlocked = true;
    if (set.has('sin_bearer')) st.sinUnlocked = true;
    saveStats(st);
    if (run) {
      if (!Array.isArray(run.newlyUnlockedMedals)) run.newlyUnlockedMedals = [];
      newly.forEach((id) => { if (run.newlyUnlockedMedals.indexOf(id) < 0) run.newlyUnlockedMedals.push(id); });
    }
    pushProgress();
    notifyPlaque();
    if (!silentToast) showMedalToast(newly);
    return newly;
  }

  function evaluateRunMedals(run, isVictory) {
    if (!run || run.isTutorial || run.isDemo) return [];
    const toUnlock = [];
    // 记录本局累计收容过的不同罪牌（即使后续弃置或净炼，也保留历史收容计数）
    const curSins = ownedSinIds(run);
    if (curSins.length) {
      const prevSet = new Set(Array.isArray(run.collectedSins) ? run.collectedSins : []);
      curSins.forEach((id) => prevSet.add(id));
      run.collectedSins = Array.from(prevSet);
    }
    if (run.difficulty === 'hard' && ((run.collectedSins && run.collectedSins.length >= 3) || curSins.length >= 3)) {
      toUnlock.push('sin_keeper');
    }

    // 流派宗师 / 双流派宗师 / 隐藏彩蛋（世界 / 罪孽 / 穹渊双冕）
    if (Array.isArray(run.relics)) {
      const hasWorld = run.relics.indexOf('the_world') >= 0;
      const hasSinEgg = run.relics.indexOf('original_sin') >= 0;
      if (hasWorld) {
        toUnlock.push('world_observer', 'suit_master', 'double_suit_master');
      } else {
        const t4Suits = new Set();
        run.relics.forEach((id) => {
          const r = RELIC_MAP[id];
          if (r && r.cat === 'suit' && r.tier >= 4) t4Suits.add(r.suit);
        });
        if (t4Suits.size >= 1) toUnlock.push('suit_master');
        if (t4Suits.size >= 2) toUnlock.push('double_suit_master');
      }
      if (hasSinEgg) toUnlock.push('sin_bearer');
      if (hasWorld && hasSinEgg) toUnlock.push('twin_crowns');
    }

    // 虹彩满载（>=5 彩卡）& 八彩齐辉（全部 8 张不同彩卡，含「世界」直赠）
    const owned = allOwnedIds(run);
    const caiSet = new Set(owned.filter((id) => id.indexOf('|彩|') >= 0));
    const caiCount = caiSet.size;
    if (caiCount >= 5) toUnlock.push('rainbow_hoard');
    if (caiCount >= 8) toUnlock.push('all_eight_rainbows');

    if (isVictory) {
      const isHard = run.difficulty === 'hard';
      if (isHard) toUnlock.push('hard_clear');
      else toUnlock.push('std_clear');
      if ((run.battlesLost | 0) === 0) {
        toUnlock.push('flawless_std');
        if (isHard) toUnlock.push('flawless_hard');
      }
      if ((run.battlesLost | 0) > 0) {
        toUnlock.push('ember_comeback');
      }
      if (caiCount === 0) toUnlock.push('plain_champion');
      if (run.revivedWithOneEmber) toUnlock.push('last_ember_clear');
    }
    return unlockMedals(toUnlock, run, !!isVictory);
  }

  function pinMedal(medalId) {
    const st = getStatsView();
    if (medalId && st.medals.indexOf(medalId) < 0) return false;
    const next = (st.pinnedMedal === medalId) ? '' : (medalId || '');
    st.pinnedMedal = next;
    if (!vaultDemoOverride) {
      saveStats(st);
      pushProgress();
    }
    notifyPlaque();
    return true;
  }

  function equipCardBack(backId) {
    const st = getStatsView();
    if (!CARD_BACK_MAP[backId] || !isCardBackUnlocked(backId, st.medals)) return false;
    st.cardBack = backId;
    if (!vaultDemoOverride) {
      saveStats(st);
      pushProgress();
    }
    applyCardBack(backId);
    return true;
  }

  let syncBusy = false;
  function mergeRemoteStats(remote) {
    if (!remote || typeof remote !== 'object') return loadStats();
    const loc = loadStats();
    const medSet = new Set([].concat(loc.medals || [], Array.isArray(remote.medals) ? remote.medals : []).filter((id) => !!MEDAL_MAP[id]));
    const clears = Math.max(loc.clears | 0, remote.clears | 0);
    const hardClears = Math.max(loc.hardClears | 0, remote.hardClears | 0);
    if (clears > 0) medSet.add('std_clear');
    if (hardClears > 0) medSet.add('hard_clear');
    if (loc.worldUnlocked || remote.worldUnlocked) medSet.add('world_observer');
    if (loc.sinUnlocked || remote.sinUnlocked) medSet.add('sin_bearer');
    const medals = Array.from(medSet);
    const bestOrder = Math.max(loc.bestOrder | 0, remote.bestOrder | 0);
    const hardBestOrder = Math.max(loc.hardBestOrder | 0, remote.hardBestOrder | 0);
    const bestLabel = normalizeBestLabel((remote.bestOrder | 0) > (loc.bestOrder | 0) ? (remote.bestLabel || loc.bestLabel) : loc.bestLabel);
    const hardBestLabel = normalizeBestLabel((remote.hardBestOrder | 0) > (loc.hardBestOrder | 0) ? (remote.hardBestLabel || loc.hardBestLabel) : loc.hardBestLabel);
    const pinnedRaw = loc.pinnedMedal || remote.pinnedMedal || '';
    const pinnedMedal = (pinnedRaw && medSet.has(pinnedRaw)) ? pinnedRaw : '';
    const cbRaw = (loc.cardBack && loc.cardBack !== 'default') ? loc.cardBack : (remote.cardBack || 'default');
    const cardBack = (CARD_BACK_MAP[cbRaw] && isCardBackUnlocked(cbRaw, medals)) ? cbRaw : 'default';
    const merged = {
      runs: Math.max(loc.runs | 0, remote.runs | 0),
      clears, bestOrder, bestLabel,
      hardClears, hardBestOrder, hardBestLabel,
      worldUnlocked: medSet.has('world_observer') || !!loc.worldUnlocked || !!remote.worldUnlocked,
      sinUnlocked: medSet.has('sin_bearer') || !!loc.sinUnlocked || !!remote.sinUnlocked,
      medals, pinnedMedal, cardBack
    };
    saveStats(merged);
    applyCardBack(merged.cardBack);
    return merged;
  }

  function syncProgress() {
    if (syncBusy || typeof fetch !== 'function') return Promise.resolve(null);
    syncBusy = true;
    return fetch('/api/rogue/progress', { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        syncBusy = false;
        if (!d || !d.ok || !d.progress) return null;
        const merged = mergeRemoteStats(d.progress);
        notifyPlaque();
        if (view === 'title' && hostEl) renderTitle();
        return merged;
      })
      .catch(() => { syncBusy = false; return null; });
  }

  function pushProgress() {
    if (vaultDemoOverride || typeof fetch !== 'function') return;
    const st = loadStats();
    fetch('/api/rogue/progress', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ progress: st })
    }).catch(() => {});
  }

  function markWorldUnlocked() {
    const st = loadStats();
    let changed = false;
    if (!st.worldUnlocked) { st.worldUnlocked = true; changed = true; }
    if (st.medals.indexOf('world_observer') < 0) {
      st.medals = st.medals.concat('world_observer');
      if (!st.pinnedMedal) st.pinnedMedal = 'world_observer';
      changed = true;
    }
    if (changed) {
      saveStats(st);
      pushProgress();
      notifyPlaque();
    }
  }

  function markSinUnlocked() {
    const st = loadStats();
    let changed = false;
    if (!st.sinUnlocked) { st.sinUnlocked = true; changed = true; }
    if (st.medals.indexOf('sin_bearer') < 0) {
      st.medals = st.medals.concat('sin_bearer');
      if (!st.pinnedMedal) st.pinnedMedal = 'sin_bearer';
      changed = true;
    }
    if (changed) {
      saveStats(st);
      pushProgress();
      notifyPlaque();
    }
  }

  function totalActsOf(runOrDiff) {
    const diff = typeof runOrDiff === 'string'
      ? runOrDiff
      : (runOrDiff && runOrDiff.difficulty) || 'standard';
    return diff === 'hard' ? HARD_ACTS.length : ACTS.length;
  }

  function actsOfDiff(diff) {
    return diff === 'hard' ? HARD_ACTS : ACTS;
  }

  function recordProgress(act, nodeIdx, clearedAll, diff) {
    if ((act | 0) <= 0) return; // 教学关绝不污染正式生涯统计
    const d = diff || (activeRun && activeRun.difficulty) || 'standard';
    const isHard = d === 'hard';
    const maxActs = isHard ? HARD_ACTS.length : ACTS.length;
    const st = loadStats();
    const order = clearedAll ? (maxActs * 7 + 1) : ((act - 1) * 7 + nodeIdx + 1);
    const label = clearedAll ? '通关' : (act + '-' + (nodeIdx + 1));
    if (isHard) {
      if (order > st.hardBestOrder) { st.hardBestOrder = order; st.hardBestLabel = label; }
      if (clearedAll) st.hardClears++;
    } else {
      if (order > st.bestOrder) { st.bestOrder = order; st.bestLabel = label; }
      if (clearedAll) st.clears++;
    }
    saveStats(st);
  }

  function actOf(actNum, diff) {
    if ((actNum | 0) === 0) return TUTORIAL_ACT;
    const d = diff || (activeRun && !activeRun.isTutorial && activeRun.difficulty) || selectedDifficulty || 'standard';
    const list = actsOfDiff(d);
    return list[Math.max(0, Math.min(list.length - 1, (actNum | 0) - 1))];
  }
  function nodeOf(actNum, nodeIdx, diff) {
    const a = actOf(actNum, diff);
    return a.nodes[Math.max(0, Math.min(a.nodes.length - 1, nodeIdx | 0))];
  }

  /* 为当前战斗节点确定性随机抽取敌方词条（带互斥校验；营地提前可见，存档持久化） */
  function rollNodeAffixes(run, actNum, nodeIdx) {
    if (!run || run.isTutorial) return [];
    const diff = run.difficulty || 'standard';
    const node = nodeOf(actNum, nodeIdx, diff);
    if (!node || (node.type !== 'battle' && node.type !== 'elite' && node.type !== 'boss')) return [];
    const RE = window.RogueEngine;
    const rng = RE.makeRng(((run.seed || 1) ^ ((actNum * 131 + nodeIdx * 53 + (diff === 'hard' ? 7919 : 313)) * 2654435761)) >>> 0);

    let count = 0;
    let allowDanger = false;
    if (diff === 'hard') {
      if (node.type === 'boss') {
        count = actNum >= 5 ? 3 : 2;
        allowDanger = actNum >= 3;
      } else if (node.type === 'elite') {
        count = 2;
        allowDanger = actNum >= 3;
      } else {
        count = actNum >= 6 ? 2 : 1;
        allowDanger = actNum >= 5;
      }
    } else {
      if (node.type === 'boss') {
        count = actNum === 1 ? 1 : 2;
        allowDanger = actNum >= 4;
      } else if (node.type === 'elite') {
        count = 1;
        allowDanger = actNum >= 4;
      } else {
        count = (actNum >= 2 && rng() < 0.5) ? 1 : 0;
        allowDanger = false;
      }
    }
    if (count <= 0) return [];

    const pool = ENEMY_AFFIXES.filter((a) => {
      if (a.danger && !allowDanger) return false;
      if (a.noBoss && node.type === 'boss') return false;
      return true;
    }).slice();

    const picked = [];
    const blocked = new Set();
    while (picked.length < count && pool.length) {
      const avail = pool.filter((a) => !blocked.has(a.id));
      if (!avail.length) break;
      const item = avail[Math.floor(rng() * avail.length)];
      picked.push(item.id);
      blocked.add(item.id);
      if (Array.isArray(item.excludes)) item.excludes.forEach((ex) => blocked.add(ex));
      const idx = pool.indexOf(item);
      if (idx >= 0) pool.splice(idx, 1);
    }
    return picked;
  }

  function affixesForNode(run, actNum, nodeIdx) {
    if (!run) return [];
    const a = actNum != null ? actNum : run.act;
    const n = nodeIdx != null ? nodeIdx : run.nodeIdx;
    const key = a + '-' + n;
    if (run.isTutorial) {
      return (run.nodeAffixes && Array.isArray(run.nodeAffixes[key])) ? run.nodeAffixes[key].slice() : [];
    }
    if (!run.nodeAffixes || typeof run.nodeAffixes !== 'object') run.nodeAffixes = {};
    if (!Array.isArray(run.nodeAffixes[key])) {
      run.nodeAffixes[key] = rollNodeAffixes(run, a, n);
    }
    return run.nodeAffixes[key].slice();
  }

  /* 渲染敌方词条胶囊（供战斗顶部敌方栏与营地敌方预告共用；liveCtx 可在触发回合点亮脉冲预警，并支持「相对平等」失效灰化！） */
  function affixesStripHtml(affixIds, liveCtx) {
    const list = (affixIds || []).map((id) => AFFIX_MAP[id]).filter(Boolean);
    if (!list.length) return '';
    const round = liveCtx && (liveCtx.round | 0);
    const aiSpec = liveCtx && typeof liveCtx.aiSpec === 'number' ? liveCtx.aiSpec : 99;
    const nullifiedSet = new Set(liveCtx && Array.isArray(liveCtx.nullified) ? liveCtx.nullified : []);
    return '<div class="rg-affix-list">' + list.map((a) => {
      const isNullified = nullifiedSet.has(a.id);
      let firing = false;
      if (!isNullified && liveCtx && round > 0) {
        if ((a.id === 'first_strike' || a.id === 'silent_open') && round === 1) firing = true;
        if (a.id === 'charge_rhythm' && round % 3 === 0) firing = true;
        if (a.id === 'endgame_surge' && aiSpec <= 4) firing = true;
      }
      const badgeExtra = (!isNullified && a.id === 'charge_rhythm' && liveCtx && round > 0)
        ? (round % 3 === 0 ? ' · 本回合+2!' : (' · R' + (Math.ceil(round / 3) * 3)))
        : '';
      const tip = isNullified
        ? ('【相对平等 · 本局已失效】' + a.name + '：' + a.desc)
        : (a.name + '：' + a.desc);
      return '<span class="rg-affix-pill is-' + a.cat + (firing ? ' is-firing' : '') + (isNullified ? ' is-nullified' : '') + '" title="' + esc(tip) + '">'
        + '<i aria-hidden="true">' + a.icon + '</i><b>' + esc(a.name + badgeExtra) + '</b>'
        + (isNullified ? '<em class="rg-af-null">已失效</em>' : '')
        + '</span>';
    }).join('') + '</div>';
  }

  /* 计算本趟远征中已消耗完毕的一次性祝福 ID 列表（供营地/神龛/战斗/结算统一灰化并标注「已生效」） */
  function spentRelicsOf(run) {
    if (!run || !Array.isArray(run.relics)) return [];
    const spent = [];
    const has = (id) => run.relics.indexOf(id) >= 0;
    const inActiveMultiShrine = (run.shrineTotalPicks | 0) > 1 && (run.shrinePicksLeft | 0) > 0;
    if (has('revive_shield') && run.reviveUsed) spent.push('revive_shield');
    if (has('gods_glimpse') && (run.godsGlimpseUsed || !run.godsGlimpseReady)) spent.push('gods_glimpse');
    if (has('shrine_extra_pick') && (run.starWishUsed || ((run.extraShrinePicksPending | 0) <= 0 && !inActiveMultiShrine))) {
      spent.push('shrine_extra_pick');
    }
    if (has('sin_blood_tithe') && (run.bloodTitheUsed || ((run.extraShrinePicksPending | 0) <= 0 && !inActiveMultiShrine))) {
      spent.push('sin_blood_tithe');
    }
    return spent;
  }

  function allOwnedIds(run) {
    return [].concat(run.loadout || [], run.pack || [], run.surplus || []);
  }

  /* 将牌对象数组或 ID 数组按品质降序整理（彩 > 金 > 普 > 封印罪牌） */
  function sortCardIds(ids) {
    const RE = window.RogueEngine;
    const rank = (c) => (c.sin || c.q === '罪') ? 0 : (c.q === '彩' ? 3 : c.q === '金' ? 2 : 1);
    return (ids || []).slice().sort((a, b) => {
      const ca = RE.cardFromId(a), cb = RE.cardFromId(b);
      if (!ca || !cb) return 0;
      if (rank(cb) !== rank(ca)) return rank(cb) - rank(ca);
      return RE.TYPES.indexOf(ca.type) - RE.TYPES.indexOf(cb.type);
    });
  }

  function cardTileHtml(id, actionAttr, extraCls, badgeHtml) {
    const RE = window.RogueEngine;
    const c = RE.cardFromId(id);
    if (!c) return '';
    const isSinCard = !!(c.sin || c.q === '罪');
    const m = window.CardArt ? CardArt.meta(c.type) : { key: 'blank', title: c.type };
    const qCls = isSinCard ? 'q-sin' : c.q === '彩' ? 'q-cai' : c.q === '金' ? 'q-jin' : 'q-pu';
    const sk = isSinCard
      ? c.type
      : (c.q === '彩' && typeof SKILL_SHORT !== 'undefined' && SKILL_SHORT[c.type]) ? SKILL_SHORT[c.type] : '';
    const hasSinUnlock = !!(activeRun && Array.isArray(activeRun.relics) && activeRun.relics.indexOf('sin_forbidden_cast') >= 0);
    const sinSeal = isSinCard
      ? (hasSinUnlock
        ? '<span class="rg-sin-seal is-unlocked" title="禁果破戒已解封：可打出并触发原罪技能（打出须手弃1张，冷却3回合）">破</span>'
        : '<span class="rg-sin-seal" title="封印中的罪牌：不可打出，留于行囊可阻止敌方再抽">封</span>')
      : '';
    return '<button type="button" class="rg-card ' + qCls + ' s-' + m.key + (extraCls ? ' ' + extraCls : '') + '" ' + actionAttr + ' data-cid="' + esc(id) + '">'
      + '<span class="rg-c-top"><b class="rg-c-pts">' + c.pts + '</b><i class="rg-c-q">' + c.q + '</i></span>'
      + sinSeal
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

  /* 统计玩家当前已解锁的各花色最高阶位（0~4；已合成「世界」则全花色视为满阶 4） */
  function suitTierOfRun(run, suitSym) {
    const list = (run && run.relics) || [];
    if (list.indexOf('the_world') >= 0) return 4;
    let lv = 0;
    for (let i = 0; i < list.length; i++) {
      const r = RELIC_MAP[list[i]];
      if (r && r.cat === 'suit' && r.suit === suitSym && r.tier > lv) lv = r.tier;
    }
    return lv;
  }

  /* 判断是否已集齐全部 8 种不同花色流派（至少 I 阶）且尚未合成「世界」 */
  function canSynthesizeTheWorld(run) {
    if (!run || !Array.isArray(run.relics)) return false;
    if (run.relics.indexOf('the_world') >= 0) return false;
    const syms = Object.keys(SUIT_META);
    for (let i = 0; i < syms.length; i++) {
      if (suitTierOfRun(run, syms[i]) < 1) return false;
    }
    return true;
  }

  /* 执行「世界」终极合成：吞并全部花色流派祝福 → 授予「世界」→ 补齐 64 张牌海中全部 8 张彩卡 → 解锁隐藏图鉴 */
  function applyTheWorldSynthesis(run) {
    const RE = window.RogueEngine;
    if (!run || !Array.isArray(run.relics)) return { ok: false };
    const consumedCount = run.relics.filter((id) => RELIC_MAP[id] && RELIC_MAP[id].cat === 'suit').length;
    run.relics = run.relics.filter((id) => !(RELIC_MAP[id] && RELIC_MAP[id].cat === 'suit'));
    if (run.relics.indexOf('the_world') < 0) run.relics.push('the_world');
    if (!Array.isArray(run.claimedRewards)) run.claimedRewards = [];
    if (run.claimedRewards.indexOf('the_world') < 0) run.claimedRewards.push('the_world');

    const ownedSet = new Set(allOwnedIds(run));
    const missingCai = RE.TYPES.map((t) => t + '|彩|1').filter((id) => !ownedSet.has(id));
    if (missingCai.length) {
      run.pack = sortCardIds((run.pack || []).concat(missingCai));
    }
    markWorldUnlocked();
    return { ok: true, consumedCount, gainedCai: missingCai };
  }

  /* 统计玩家当前行囊（出战手牌 + 牌包）中持有的全部罪牌 ID（去重） */
  function ownedSinIds(run) {
    if (!run) return [];
    const seen = new Set();
    const out = [];
    const ids = allOwnedIds(run);
    for (let i = 0; i < ids.length; i++) {
      const id = String(ids[i] || '');
      if (id.indexOf('罪|') === 0 && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  }

  /* 列出牌海中尚未被玩家收容的罪牌 ID 列表 */
  function unownedSinIds(run) {
    const RE = window.RogueEngine;
    if (!RE || !Array.isArray(RE.SIN_DEFS)) return [];
    const owned = new Set(ownedSinIds(run));
    return RE.SIN_DEFS.map((s) => '罪|' + s.type + '|1').filter((id) => !owned.has(id));
  }

  /* 判断是否已集齐全部 7 张不同「罪牌」且尚未合成隐藏彩蛋「罪孽」（获得过「罪孽」后即使再集齐 7 张罪牌也绝不重复触发） */
  function canSynthesizeOriginalSin(run) {
    if (!run || !Array.isArray(run.relics)) return false;
    if (run.relics.indexOf('original_sin') >= 0) return false;
    if (Array.isArray(run.claimedRewards) && run.claimedRewards.indexOf('original_sin') >= 0) return false;
    return ownedSinIds(run).length >= 7;
  }

  /* 执行「罪孽」终极合成：将七张原罪归还牌海 → 授予隐藏祝福「罪孽」（视为持有 7 张罪牌且局内免疫敌方罪牌技能） → 解锁隐藏图鉴 */
  function applyOriginalSinSynthesis(run) {
    const RE = window.RogueEngine;
    if (!run || !Array.isArray(run.relics)) return { ok: false };
    const removedSins = ownedSinIds(run);
    run.loadout = (run.loadout || []).filter((id) => String(id || '').indexOf('罪|') !== 0);
    run.pack = (run.pack || []).filter((id) => String(id || '').indexOf('罪|') !== 0);
    run.surplus = (run.surplus || []).filter((id) => String(id || '').indexOf('罪|') !== 0);
    // 兜底保护：若极端情况下玩家行囊只剩 7 张罪牌，剥离后赠送 1 张随机金卡避免 0 牌死档
    if (run.loadout.length + run.pack.length === 0 && RE && typeof RE.rollCardsFromRemaining === 'function') {
      const rescue = RE.rollCardsFromRemaining([], ['金']);
      if (rescue.length) run.pack = [rescue[0].id];
    }
    if (run.relics.indexOf('original_sin') < 0) run.relics.push('original_sin');
    if (!Array.isArray(run.claimedRewards)) run.claimedRewards = [];
    if (run.claimedRewards.indexOf('original_sin') < 0) run.claimedRewards.push('original_sin');
    // 退回 7 张罪牌后重新评估是否仍超上限，避免卡在弃牌步骤
    if (RE) {
      const mods = RE.compileMods(run.relics, 0);
      const totalCap = RE.MAX_LOADOUT + mods.packCap;
      if (run.loadout.length + run.pack.length <= totalCap && run.campPhase === 'discard') {
        run.campPhase = 'equip';
      }
    }
    markSinUnlocked();
    return { ok: true, removedSins };
  }

  /* 判断前方是否还有后续奖励神龛（动态兼容标准 4 幕与困难 7 幕，避免在最终神龛刷出「星辰之愿」） */
  function hasFutureShrine(run) {
    if (!run || run.isTutorial) return false;
    const maxActs = totalActsOf(run);
    if ((run.act | 0) < maxActs) return true;
    return (run.nodeIdx | 0) < 5;
  }

  /* 判断前方是否还有织梦工坊（动态兼容标准 4 幕与困难 7 幕） */
  function hasFutureWorkshop(run, includeCurrent) {
    if (!run || run.isTutorial) return false;
    const maxActs = totalActsOf(run);
    if ((run.act | 0) < maxActs) return true;
    return includeCurrent ? (run.nodeIdx | 0) <= 3 : (run.nodeIdx | 0) < 3;
  }

  /* 严格资格检查：全局唯一 + 严禁花色越级出现（必须拿到 k 阶才放出 k+1 阶） */
  function isRelicEligible(r, run, blockedSet) {
    if (!r || r.secret || (blockedSet && blockedSet.has(r.id))) return false;
    if (r.id === 'upgrade_pu_to_jin') {
      if (!allOwnedIds(run).some((id) => id.indexOf('|普|') >= 0)) return false;
    }
    if (r.id === 'shrine_extra_pick') {
      if (!hasFutureShrine(run)) return false;
    }
    if (r.isWorkshopRelic) {
      if (!hasFutureWorkshop(run, false)) return false;
    }
    if (r.isSinRelic) {
      if (!run || run.isTutorial || run.difficulty !== 'hard' || (run.act | 0) < 5) return false;
      if (r.id === 'sin_purify_swap' && ownedSinIds(run).length < 1) return false;
      if (r.id === 'sin_pact_draw' || r.id === 'sin_blood_tithe') {
        if ((run.relics && run.relics.indexOf('original_sin') >= 0) || unownedSinIds(run).length < 1) return false;
      }
    }
    if (r.cat === 'suit') {
      if (run && Array.isArray(run.relics) && run.relics.indexOf('the_world') >= 0) return false;
      const curTier = suitTierOfRun(run, r.suit);
      if (r.tier !== curTier + 1) return false;
    }
    return true;
  }

  /* 方案 B 统一全池权重：
     - 「星虹馈赠」保持极低稀有权重 0.12
     - 已开启花色的下一阶（II/III/IV 阶）大幅拉高权重（3.2×），让自由混抽下依然顺畅升阶！
     - 未开启花色的 I 阶略带牌库花色亲和（每张同花色 +0.2，最多 +0.6），兼顾自由混搭与构筑手感 */
  function relicWeightForRun(r, run, ownedSuitCounts) {
    if (r && typeof r.weight === 'number' && r.weight > 0) return r.weight;
    if (r && r.cat === 'suit') {
      if (r.tier >= 2) return 3.6;
      const cnt = (ownedSuitCounts && ownedSuitCounts[r.suit]) || 0;
      return 1.0 + Math.min(3, cnt) * 0.2;
    }
    return 1.0;
  }

  function countOwnedSuits(run) {
    const map = Object.create(null);
    const ids = allOwnedIds(run);
    for (let i = 0; i < ids.length; i++) {
      const sym = String(ids[i] || '').split('|')[0];
      if (sym) map[sym] = (map[sym] || 0) + 1;
    }
    return map;
  }

  function weightedPopRelic(arr, rng, run, suitCounts) {
    if (!arr || !arr.length) return null;
    let total = 0;
    for (let i = 0; i < arr.length; i++) total += relicWeightForRun(arr[i], run, suitCounts);
    if (total <= 0) return arr.shift();
    let roll = (rng || Math.random)() * total;
    for (let i = 0; i < arr.length; i++) {
      roll -= relicWeightForRun(arr[i], run, suitCounts);
      if (roll <= 0) return arr.splice(i, 1)[0];
    }
    return arr.pop();
  }

  /* 方案 B 全池自由加权抽取 3 个不重复选项（不锁槽位，已开花色下一阶 3.2× 高权重，绝不越级） */
  function rollRewardChoices(run) {
    const RE = window.RogueEngine;
    const ownedSet = new Set([].concat(run.relics || [], run.claimedRewards || []));
    const basePool = RELICS.filter((r) => isRelicEligible(r, run, ownedSet));
    const prevSet = new Set(run.lastRewardChoices || []);
    const freshPool = basePool.filter((r) => !prevSet.has(r.id));
    const pool = (freshPool.length >= 3 ? freshPool : basePool).slice();

    const rng = RE.makeRng(((run.seed || 1) ^ ((run.act * 97 + run.nodeIdx * 31) * 2654435761)) >>> 0);
    const suitCounts = countOwnedSuits(run);
    const picked = [];
    const seen = new Set();
    while (picked.length < 3 && pool.length) {
      const item = weightedPopRelic(pool, rng, run, suitCounts);
      if (item && !seen.has(item.id)) { seen.add(item.id); picked.push(item); }
    }
    if (picked.length < 3) {
      const extra = basePool.filter((r) => !seen.has(r.id));
      while (picked.length < 3 && extra.length) {
        const item = weightedPopRelic(extra, rng, run, suitCounts);
        if (item && !seen.has(item.id)) { seen.add(item.id); picked.push(item); }
      }
    }
    const ids = picked.map((r) => r.id);
    const mods = RE.compileMods(run.relics);
    const maxRerolls = mods.shrineRerolls || 1;
    const totalPicks = Math.min(ids.length, 1 + (run.extraShrinePicksPending | 0));
    run.extraShrinePicksPending = 0;
    run.lastRewardChoices = ids.slice();
    run.rewardMaxRerolls = maxRerolls;
    run.rewardRerollsLeft = ids.map(() => maxRerolls);
    run.rewardRerolled = ids.map(() => false); // 兼容旧存档字段
    run.rewardSeenThisShrine = ids.slice();
    run.shrinePickedIds = [];
    run.shrineTotalPicks = totalPicks;
    run.shrinePicksLeft = totalPicks;
    run.shrinePickedNames = [];
    return ids;
  }

  /* 单独刷新某 1 张祝福槽（支持「重铸沙漏」多刷新次数，按方案 B 权重抽取，绝不越级、绝不重复已见项） */
  function rerollRewardSlot(slotIdx) {
    if (!activeRun || !Array.isArray(activeRun.rewardChoices)) return;
    if (slotIdx < 0 || slotIdx >= activeRun.rewardChoices.length) return;
    const slotId = activeRun.rewardChoices[slotIdx];
    if (Array.isArray(activeRun.shrinePickedIds) && activeRun.shrinePickedIds.indexOf(slotId) >= 0) return;

    const mods = window.RogueEngine.compileMods(activeRun.relics);
    const maxR = activeRun.rewardMaxRerolls || mods.shrineRerolls || 1;
    if (!Array.isArray(activeRun.rewardRerollsLeft) || activeRun.rewardRerollsLeft.length !== activeRun.rewardChoices.length) {
      activeRun.rewardRerollsLeft = activeRun.rewardChoices.map((_, i) =>
        (Array.isArray(activeRun.rewardRerolled) && activeRun.rewardRerolled[i]) ? 0 : maxR
      );
    }
    if ((activeRun.rewardRerollsLeft[slotIdx] | 0) <= 0) return;
    if (!Array.isArray(activeRun.rewardSeenThisShrine)) activeRun.rewardSeenThisShrine = activeRun.rewardChoices.slice();

    const blocked = new Set([].concat(
      activeRun.relics || [],
      activeRun.claimedRewards || [],
      activeRun.rewardChoices || [],
      activeRun.rewardSeenThisShrine || []
    ));
    const candidates = RELICS.filter((r) => isRelicEligible(r, activeRun, blocked));
    if (!candidates.length) return;
    const suitCounts = countOwnedSuits(activeRun);
    const nextR = weightedPopRelic(candidates.slice(), Math.random, activeRun, suitCounts);
    if (!nextR) return;
    activeRun.rewardChoices[slotIdx] = nextR.id;
    activeRun.rewardRerollsLeft[slotIdx] = Math.max(0, (activeRun.rewardRerollsLeft[slotIdx] | 0) - 1);
    if (Array.isArray(activeRun.rewardRerolled)) {
      activeRun.rewardRerolled[slotIdx] = activeRun.rewardRerollsLeft[slotIdx] <= 0;
    }
    activeRun.rewardSeenThisShrine.push(nextR.id);
    activeRun.lastRewardChoices = activeRun.rewardChoices.slice();
    justRerolledSlot = slotIdx;
    saveRun(activeRun);
    playSfx('shrine_reroll');
    renderReward();
  }

  /* ---------- 织梦工坊核心逻辑（祝福整系重铸 / 守恒同品质重洗 / 秘酿淬炼） ---------- */
  const BREW_TABLE = {
    2: { label: '普 + 普', empty: 0.20, pu: 0.50, jin: 0.29, cai: 0.01 },
    3: { label: '普 + 金', empty: 0.10, pu: 0.30, jin: 0.57, cai: 0.03 },
    4: { label: '金 + 金', empty: 0.05, pu: 0.15, jin: 0.75, cai: 0.05 }
  };

  function getEffectiveBrewTable(run, comboPts) {
    const base = BREW_TABLE[comboPts] || BREW_TABLE[2];
    const mods = (run && window.RogueEngine) ? window.RogueEngine.compileMods(run.relics) : null;
    if (!mods || !mods.wsHermesCai) return base;
    /* 「赫尔墨斯之赐」：彩卡概率 ×5，增加量优先从「空」扣减，其次从「普」扣减，严格守恒 100% */
    const cai = Math.min(1, Number((base.cai * 5).toFixed(4)));
    let need = Number((cai - base.cai).toFixed(4));
    const cutEmpty = Math.min(base.empty, need);
    const empty = Number((base.empty - cutEmpty).toFixed(4));
    need = Number((need - cutEmpty).toFixed(4));
    const cutPu = Math.min(base.pu, need);
    const pu = Number((base.pu - cutPu).toFixed(4));
    need = Number((need - cutPu).toFixed(4));
    const jin = Math.max(0, Number((base.jin - need).toFixed(4)));
    return { label: base.label, empty, pu, jin, cai, hermes: true };
  }

  function createWorkshopState(run) {
    const mods = (run && window.RogueEngine) ? window.RogueEngine.compileMods(run.relics) : null;
    return {
      relicLeft: mods ? mods.wsRelicMax : 1,
      cardLeft: mods ? mods.wsCardMax : 5,
      brewLeft: mods ? mods.wsBrewMax : 3,
      lastRelicLog: null,
      lastCardId: '',
      lastCardLog: null,
      lastBrew: null
    };
  }

  function ensureWorkshopState(run) {
    if (!run) return null;
    if (!run.workshop || typeof run.workshop !== 'object') {
      run.workshop = createWorkshopState(run);
    }
    return run.workshop;
  }

  /* 1) 祝福重铸（每站 1 次，纯随机一锤定音；流派祝福走 A1 整系同阶转职，绝不断链） */
  function reforgeWorkshopRelic(run, targetKey, rng) {
    const RE = window.RogueEngine;
    const ws = ensureWorkshopState(run);
    const rand = typeof rng === 'function' ? rng : Math.random;
    if (!run || !ws || (ws.relicLeft | 0) <= 0) return { ok: false, reason: '本站祝福重铸次数已用完' };
    if (!Array.isArray(run.relics)) run.relics = [];
    if (!Array.isArray(run.claimedRewards)) run.claimedRewards = [];

    if (String(targetKey || '').indexOf('suit:') === 0) {
      const sym = String(targetKey).slice(5);
      const srcMeta = SUIT_META[sym];
      if (!srcMeta) return { ok: false, reason: '无效的花色流派' };
      const ownedSuitRelics = run.relics
        .map((id) => RELIC_MAP[id])
        .filter((r) => r && r.cat === 'suit' && r.suit === sym)
        .sort((a, b) => a.tier - b.tier);
      if (!ownedSuitRelics.length) return { ok: false, reason: '当前未持有该花色流派' };

      const candidateSyms = Object.keys(SUIT_META).filter((s) => s !== sym && suitTierOfRun(run, s) === 0);
      if (!candidateSyms.length) return { ok: false, reason: '全部 8 个花色流派均已开启，暂无未开启花色可供转职' };

      const dstSym = candidateSyms[Math.floor(rand() * candidateSyms.length)];
      const dstMeta = SUIT_META[dstSym];
      const tiers = ownedSuitRelics.map((r) => r.tier);
      const oldIds = ownedSuitRelics.map((r) => r.id);
      const newIds = tiers.map((t) => 'suit_' + dstMeta.key + '_' + t);
      const newRelics = newIds.map((id) => RELIC_MAP[id]).filter(Boolean);

      const oldSet = new Set(oldIds);
      run.relics = run.relics.filter((id) => !oldSet.has(id)).concat(newIds);
      run.claimedRewards = Array.from(new Set(run.claimedRewards.filter((id) => !oldSet.has(id)).concat(newIds)));
      ws.relicLeft = Math.max(0, (ws.relicLeft | 0) - 1);
      const maxTier = tiers[tiers.length - 1];
      ws.lastRelicLog = {
        kind: 'suit',
        fromSuit: sym,
        toSuit: dstSym,
        fromLabel: srcMeta.label + '流派（' + (tiers.length > 1 ? ('I ~ ' + TIER_ROMAN[maxTier] + ' 阶') : (TIER_ROMAN[maxTier] + ' 阶')) + '）',
        toLabel: dstMeta.label + '流派（' + (tiers.length > 1 ? ('I ~ ' + TIER_ROMAN[maxTier] + ' 阶') : (TIER_ROMAN[maxTier] + ' 阶')) + '）',
        toNames: newRelics.map((r) => TIER_ROMAN[r.tier] + '·' + r.name),
        toAccent: dstMeta.accent,
        tiers,
        oldIds,
        newIds
      };
      return { ok: true, log: ws.lastRelicLog };
    }

    if (String(targetKey || '').indexOf('base:') === 0) {
      const oldId = String(targetKey).slice(5);
      const oldR = RELIC_MAP[oldId];
      if (!oldR || oldR.secret || oldR.cat === 'suit' || oldR.instant) return { ok: false, reason: '该祝福不可重铸' };
      if (spentRelicsOf(run).indexOf(oldId) >= 0) return { ok: false, reason: '该一次性祝福已生效完毕，不可重铸' };
      const idx = run.relics.indexOf(oldId);
      if (idx < 0) return { ok: false, reason: '当前未持有该祝福' };

      const candidates = RELICS.filter((r) => {
        if (!r || r.secret || r.cat === 'suit' || r.instant) return false;
        if (r.id === oldId || run.relics.indexOf(r.id) >= 0) return false;
        if (r.id === 'shrine_extra_pick' && !hasFutureShrine(run)) return false;
        if (r.isWorkshopRelic && !hasFutureWorkshop(run, true)) return false;
        if (r.isSinRelic) {
          if (run.isTutorial || run.difficulty !== 'hard' || (run.act | 0) < 5) return false;
          if ((r.id === 'sin_pact_draw' || r.id === 'sin_blood_tithe') && (run.relics.indexOf('original_sin') >= 0 || unownedSinIds(run).length < 1)) return false;
        }
        return true;
      });
      if (!candidates.length) return { ok: false, reason: '已集齐全部可重铸的常驻祝福' };

      const nextR = candidates[Math.floor(rand() * candidates.length)];
      run.relics.splice(idx, 1, nextR.id);
      run.claimedRewards = Array.from(new Set(run.claimedRewards.filter((id) => id !== oldId).concat(nextR.id)));
      if (oldId === 'shrine_extra_pick' && (run.extraShrinePicksPending | 0) > 0) {
        run.extraShrinePicksPending = Math.max(0, (run.extraShrinePicksPending | 0) - 2);
      }
      if (nextR.id === 'shrine_extra_pick') {
        run.extraShrinePicksPending = (run.extraShrinePicksPending | 0) + 2;
        run.starWishUsed = false;
      }
      if (oldId === 'gods_glimpse') {
        run.godsGlimpseReady = false;
      }
      if (nextR.id === 'gods_glimpse') {
        run.godsGlimpseReady = true;
        run.godsGlimpseUsed = false;
      }
      if (nextR.id === 'sin_pact_draw' || nextR.id === 'sin_blood_tithe') {
        const unownedS = unownedSinIds(run);
        if (unownedS.length) {
          const pickedSin = unownedS[Math.floor(rand() * unownedS.length)];
          run.pack = sortCardIds((run.pack || []).concat(pickedSin));
        }
        if (nextR.id === 'sin_blood_tithe') {
          if (hasFutureShrine(run)) {
            run.extraShrinePicksPending = (run.extraShrinePicksPending | 0) + 1;
            run.bloodTitheUsed = false;
          } else {
            run.bloodTitheUsed = true;
            if (RE && typeof RE.rollCardsFromRemaining === 'function') {
              const gGold = RE.rollCardsFromRemaining(allOwnedIds(run), ['金']);
              if (gGold.length) run.pack = sortCardIds((run.pack || []).concat(gGold[0].id));
            }
          }
        }
      }
      /* 同步工坊专属祝福被重铸获得/失去时的即时次数变化 */
      if (nextR.id === 'ws_brew_99') ws.brewLeft = Math.max(ws.brewLeft, 99);
      if (oldId === 'ws_brew_99') ws.brewLeft = Math.min(ws.brewLeft, 3);
      if (nextR.id === 'ws_card_plus_5') ws.cardLeft = (ws.cardLeft | 0) + 5;
      if (oldId === 'ws_card_plus_5') ws.cardLeft = Math.min(ws.cardLeft | 0, 5);
      if (nextR.id === 'ws_relic_plus_1') ws.relicLeft = (ws.relicLeft | 0) + 1;
      if (oldId === 'ws_relic_plus_1') ws.relicLeft = Math.min(ws.relicLeft | 0, 1);
      if (RE && typeof RE.compileMods === 'function') {
        run.rewardMaxRerolls = RE.compileMods(run.relics).shrineRerolls || 1;
      }
      ws.relicLeft = Math.max(0, (ws.relicLeft | 0) - 1);
      ws.lastRelicLog = {
        kind: 'base',
        fromId: oldId,
        toId: nextR.id,
        fromLabel: oldR.name,
        toLabel: nextR.name,
        toDesc: nextR.desc
      };
      return { ok: true, log: ws.lastRelicLog };
    }
    return { ok: false, reason: '未知的重铸目标' };
  }

  /* 2) 同品质卡牌重洗（每站 5 次，严格 64 张守恒，优先换不同花色，支持对同一张牌连续重洗） */
  function reforgeWorkshopCard(run, cardId, rng) {
    const RE = window.RogueEngine;
    const ws = ensureWorkshopState(run);
    const rand = typeof rng === 'function' ? rng : Math.random;
    if (!run || !ws || (ws.cardLeft | 0) <= 0) return { ok: false, reason: '本站卡牌重洗次数已用完' };
    const idx = (run.pack || []).indexOf(cardId);
    if (idx < 0) return { ok: false, reason: '未在行囊中找到该卡牌' };
    const src = RE.cardFromId(cardId);
    if (!src) return { ok: false, reason: '无效卡牌' };
    if (src.sin || src.q === '罪') return { ok: false, reason: '罪牌不可进行卡牌重洗' };

    const ownedSet = new Set(allOwnedIds(run));
    const remPool = RE.makePool64().filter((c) => !ownedSet.has(c.id) && c.q === src.q);
    const diffSuit = remPool.filter((c) => c.type !== src.type);
    const pool = diffSuit.length ? diffSuit : remPool;
    if (!pool.length) return { ok: false, reason: '剩余 64 张牌海中已无同品质可替换卡牌' };

    const picked = pool[Math.floor(rand() * pool.length)];
    run.pack.splice(idx, 1, picked.id);
    run.pack = sortCardIds(run.pack);
    ws.cardLeft = Math.max(0, (ws.cardLeft | 0) - 1);
    ws.lastCardId = picked.id;
    ws.lastCardLog = { fromId: cardId, toId: picked.id };
    return { ok: true, fromId: cardId, toId: picked.id };
  }

  /* 3) 秘酿淬炼（每站 3 次：投入 2 张非彩卡 → 按总点数滚动 空/普/金/彩 + 90%/9.9%/0.1% 同品质加赠） */
  function brewWorkshopCards(run, id1, id2, rng) {
    const RE = window.RogueEngine;
    const ws = ensureWorkshopState(run);
    const rand = typeof rng === 'function' ? rng : Math.random;
    if (!run || !ws || (ws.brewLeft | 0) <= 0) return { ok: false, reason: '本站秘酿淬炼次数已用完' };
    if ((run.pack || []).length <= 2) return { ok: false, reason: '至少持有 3 张牌方可开炉（防止炉空断炊）' };
    if (!id1 || !id2 || id1 === id2) return { ok: false, reason: '请投入两张不同的非彩卡' };
    const i1 = run.pack.indexOf(id1);
    const i2 = run.pack.indexOf(id2);
    if (i1 < 0 || i2 < 0) return { ok: false, reason: '所选卡牌已不在行囊中' };
    const c1 = RE.cardFromId(id1);
    const c2 = RE.cardFromId(id2);
    if (!c1 || !c2 || c1.q === '彩' || c2.q === '彩' || c1.sin || c2.sin || c1.q === '罪' || c2.q === '罪') {
      return { ok: false, reason: '仅支持投入普卡或金卡（彩卡与罪牌不可投入）' };
    }

    const comboPts = c1.pts + c2.pts; // 2 (普+普), 3 (普+金), 4 (金+金)
    const table = getEffectiveBrewTable(run, comboPts);

    // 先将投入的 2 张牌归还 64 张剩余牌海
    run.pack = run.pack.filter((id) => id !== id1 && id !== id2);

    const r1 = rand();
    let outcome = '彩';
    if (r1 < table.empty) outcome = 'empty';
    else if (r1 < table.empty + table.pu) outcome = '普';
    else if (r1 < table.empty + table.pu + table.jin) outcome = '金';

    let bonus = 0;
    let drawnIds = [];
    let downgraded = false;
    if (outcome !== 'empty') {
      const r2 = rand();
      if (r2 < 0.001) bonus = 2;       // 0.1% 额外 +2 张（共 3 张）
      else if (r2 < 0.100) bonus = 1;  // 9.9% 额外 +1 张（共 2 张）
      else bonus = 0;                  // 90.0% 额外 +0 张（共 1 张）

      const totalCount = 1 + bonus;
      const ownedAfter = new Set(allOwnedIds(run));
      const remPool = RE.makePool64().filter((c) => !ownedAfter.has(c.id));
      const order = outcome === '彩' ? ['彩', '金', '普'] : outcome === '金' ? ['金', '普', '彩'] : ['普', '金', '彩'];
      for (let k = 0; k < totalCount; k++) {
        let picked = null;
        for (let oi = 0; oi < order.length; oi++) {
          const wantQ = order[oi];
          const bucket = remPool.filter((c) => c.q === wantQ);
          if (bucket.length) {
            picked = bucket[Math.floor(rand() * bucket.length)];
            if (wantQ !== outcome) downgraded = true;
            const rmAt = remPool.indexOf(picked);
            if (rmAt >= 0) remPool.splice(rmAt, 1);
            break;
          }
        }
        if (picked) drawnIds.push(picked.id);
      }
      run.pack = sortCardIds(run.pack.concat(drawnIds));
    }

    ws.brewLeft = Math.max(0, (ws.brewLeft | 0) - 1);
    ws.lastBrew = {
      inputs: [id1, id2],
      comboPts,
      outcome,
      bonus,
      cards: drawnIds,
      downgraded
    };
    run.brewCount = (run.brewCount | 0) + 1;
    if (outcome === '彩' || bonus >= 1) {
      unlockMedals(['alchemy_miracle'], run);
    }
    if (run.brewCount >= 6) {
      unlockMedals(['brew_alchemist'], run);
    }
    evaluateRunMedals(run, false);
    return { ok: true, result: ws.lastBrew };
  }

  /* ---------- UI 控制器 & FLIP 丝滑移牌动画 ---------- */
  let hostEl = null;
  let bridge = null; // { startBattle(opts), onPlaqueUpdate(run), sfx(name) }
  let activeRun = null;
  let selectedDifficulty = 'standard'; // 'standard' (4幕) | 'hard' (7幕)
  let view = 'title'; // 'title' | 'draft' | 'camp' | 'reward' | 'workshop' | 'victory' | 'defeat'
  let draftSel = { '金': [], '普': [] };
  let discardSel = [];
  let voluntaryDiscard = false;
  let lastToggledDropId = '';
  let isVanishingDiscard = false;
  let justRerolledSlot = -1;
  let wsTab = 'brew'; // 'brew' | 'card' | 'relic'
  let wsPrevTabIdx = 0;
  let wsBrewSel = [];
  let wsBrewBusy = false;
  let wsActionBusy = false;
  let wsLastBar = [0, 0, 0, 0];
  let wsBornRelicKey = '';
  let wsNotice = '';
  let isTransitioning = false;
  let transTimers = [];

  const COMPASS_SVG = '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="10.2"/><circle cx="14" cy="14" r="6.8" stroke-dasharray="2.4 2.4" opacity="0.65"/><path d="M14 4.2v2.2M14 21.6v2.2M4.2 14h2.2M21.6 14h2.2"/><polygon points="14,7.4 16.4,14 14,20.6 11.6,14" fill="currentColor" fill-opacity="0.18"/></svg>';
  const CAMP_LANTERN_SVG = '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 6.5h7M11.5 6.5V4.8a2.5 2.5 0 0 1 5 0v1.7"/><rect x="8" y="8.5" width="12" height="12.5" rx="3"/><path d="M14 11.5c1.5 1.8 2.1 3 2.1 4.1a2.1 2.1 0 1 1-4.2 0c0-1.1.6-2.3 2.1-4.1z" fill="currentColor" fill-opacity="0.22"/><path d="M6.5 23.2h15"/></svg>';

  function prefersReducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  function ensureTransStage() {
    if (typeof document === 'undefined' || !document.body) return null;
    let el = document.getElementById('rgTransStage');
    if (!el) {
      el = document.createElement('div');
      el.id = 'rgTransStage';
      el.className = 'rg-trans-stage';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="rg-tr-backdrop"></div>'
        + '<div class="rg-tr-wing left"></div>'
        + '<div class="rg-tr-wing right"></div>'
        + '<div class="rg-tr-seam"></div>'
        + '<div class="rg-tr-sheen"></div>'
        + '<div class="rg-tr-crest">'
        + '<div class="rg-tr-ring"><span class="rg-tr-orbit"></span><div class="rg-tr-ico" id="rgTrIco"></div></div>'
        + '<span class="rg-tr-kicker" id="rgTrKicker"></span>'
        + '<strong class="rg-tr-title" id="rgTrTitle"></strong>'
        + '<div class="rg-tr-rule"><i></i><b></b><i></i></div>'
        + '<span class="rg-tr-sub" id="rgTrSub"></span>'
        + '</div>';
      document.body.appendChild(el);
    }
    return el;
  }

  /* 统一纯 GPU 转场幕帘：Enter(遮幕) → Swap(幕后无闪切屏) → Hold(轻停读题) → Exit(舒展散幕露出目标错峰入场) */
  function playTransition(spec, onSwap, onDone) {
    const runSwap = () => {
      try { if (typeof onSwap === 'function') onSwap(); } catch (e) { console.error(e); }
    };
    const stage = ensureTransStage();
    if (!stage || prefersReducedMotion()) {
      runSwap();
      if (typeof onDone === 'function') onDone();
      return;
    }
    if (isTransitioning) return;
    isTransitioning = true;
    while (transTimers.length) clearTimeout(transTimers.shift());

    const cfg = spec || {};
    const kind = cfg.kind || 'depart';
    const tone = cfg.tone || 'warm';
    const swapMs = typeof cfg.swapMs === 'number' ? cfg.swapMs : 450;
    const holdMs = typeof cfg.holdMs === 'number' ? cfg.holdMs : 340;
    const outMs = typeof cfg.outMs === 'number' ? cfg.outMs : 500;

    stage.setAttribute('data-kind', kind);
    stage.setAttribute('data-tone', tone);
    const icoEl = stage.querySelector('#rgTrIco');
    const kickEl = stage.querySelector('#rgTrKicker');
    const titleEl = stage.querySelector('#rgTrTitle');
    const subEl = stage.querySelector('#rgTrSub');
    if (icoEl) icoEl.innerHTML = cfg.iconSvg || COMPASS_SVG;
    if (kickEl) kickEl.textContent = cfg.kicker || 'DREAM EXPEDITION';
    if (titleEl) titleEl.textContent = cfg.title || '梦境远征';
    if (subEl) { subEl.textContent = cfg.sub || ''; subEl.hidden = !cfg.sub; }

    stage.classList.remove('is-exit', 'is-enter', 'is-live');
    void stage.offsetWidth;
    stage.classList.add('is-live', 'is-enter');
    if (!cfg.silentSfx) playSfx('curtain', tone);

    transTimers.push(setTimeout(() => {
      runSwap();
      transTimers.push(setTimeout(() => {
        stage.classList.remove('is-enter');
        stage.classList.add('is-exit');
        transTimers.push(setTimeout(() => {
          stage.classList.remove('is-live', 'is-exit');
          isTransitioning = false;
          if (typeof onDone === 'function') onDone();
        }, outMs));
      }, holdMs));
    }, swapMs));
  }

  /* FLIP：同步应用逆位移（杜绝 1 帧闪烁）→ 下一帧丝滑滑翔到目标卡槽（忽略纯展示用 .is-no-flip 预览卡） */
  function withCardFlip(mutateAndRender) {
    if (!hostEl) { mutateAndRender(); return; }
    const before = new Map();
    hostEl.querySelectorAll('.rg-card[data-cid]:not(.is-no-flip)').forEach((el) => {
      before.set(el.getAttribute('data-cid'), el.getBoundingClientRect());
    });
    mutateAndRender();
    const moved = [];
    hostEl.querySelectorAll('.rg-card[data-cid]:not(.is-no-flip)').forEach((el) => {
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

  /* 启动浓缩教学关（4 站畅快体验：直配 3 金 2 普 → T-1 战斗 → T-2 宝箱神龛 → T-3 织梦工坊 → 休整弃牌选牌 → T-4 词条精英结业） */
  function startTutorial() {
    playTransition({
      kind: 'depart',
      tone: 'warm',
      iconSvg: ACT_ICON_SVG[1],
      kicker: 'TUTORIAL · 梦境远征教学关',
      title: '见习牌桌 · 启程演练',
      sub: '4 站快速熟悉卡包火种、神龛流派、织梦工坊与敌方词条',
      swapMs: 420, holdMs: 290, outMs: 470
    }, () => {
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
        loadout: sortCardIds(['☀️|金|1', '☘️|金|1', '☕️|金|1', '🌙|普|1', '༄|普|1']),
        pack: [],
        surplus: [],
        relics: [],
        claimedRewards: [],
        nodeAffixes: { '0-3': ['first_strike'] },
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
      render();
      notifyPlaque();
    });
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

  function playSfx(name, kind) {
    if (bridge && bridge.sfx) bridge.sfx(name, kind);
  }

  function init(containerEl, callbacks) {
    hostEl = containerEl;
    bridge = callbacks || {};
    activeRun = loadSave();
    applyCardBack();
    notifyPlaque();
    syncProgress();
  }

  /* 终极条件彩蛋「世界」全屏八曜星轨汇聚合成仪式（先播星海汇聚炫酷演出，再由玩家亲手点击收下！） */
  function showWorldCeremony(onClaimed) {
    if (typeof document === 'undefined' || !document.body) {
      if (activeRun) applyTheWorldSynthesis(activeRun);
      if (typeof onClaimed === 'function') onClaimed();
      return;
    }
    const existing = document.getElementById('rgWorldCeremony');
    if (existing) existing.remove();

    const syms = Object.keys(SUIT_META);
    const orbitItemsHtml = syms.map((sym, i) => {
      const sm = SUIT_META[sym];
      const ang = (i * 45) - 90;
      const ico = window.CardArt ? CardArt.miniIconSvg(sym) : esc(sym);
      return '<span class="rg-wc-orb" style="--ang:' + ang + 'deg;--i:' + i + ';--suit-acc:' + sm.accent + '">'
        + '<i>' + ico + '</i></span>';
    }).join('');

    const el = document.createElement('div');
    el.id = 'rgWorldCeremony';
    el.className = 'rg-world-ceremony is-converging';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '终极合成祝福：世界');
    el.innerHTML = '<div class="rg-wc-backdrop"></div>'
      + '<div class="rg-wc-starfield" aria-hidden="true"></div>'
      + '<div class="rg-wc-stage">'
      + '<div class="rg-wc-converge" aria-hidden="true">'
      + '<span class="rg-wc-halo-outer"></span>'
      + '<span class="rg-wc-halo-inner"></span>'
      + '<div class="rg-wc-orbs">' + orbitItemsHtml + '</div>'
      + '<span class="rg-wc-flash"></span>'
      + '</div>'
      + '<div class="rg-wc-card">'
      + '<span class="rg-wc-corner tl" aria-hidden="true"></span>'
      + '<span class="rg-wc-corner tr" aria-hidden="true"></span>'
      + '<span class="rg-wc-corner bl" aria-hidden="true"></span>'
      + '<span class="rg-wc-corner br" aria-hidden="true"></span>'
      + '<span class="rg-wc-arcana">MAJOR ARCANA · XXI</span>'
      + '<div class="rg-wc-emblem"><span class="rg-wc-emblem-ring"></span>' + relicIconSvg('the_world') + '</div>'
      + '<h2>世 界</h2>'
      + '<span class="rg-wc-sub">八曜归穹 · 终极隐藏祝福</span>'
      + '<div class="rg-wc-divider"><i></i><b>✦</b><i></i></div>'
      + '<p class="rg-wc-desc">八种花色流派融为一体：<br>立即获得牌海中的<strong>全部 8 张彩卡</strong>，并永久享有<strong>全部 8 种花色流派 IV 阶</strong>的完整效果！</p>'
      + '<button type="button" class="rg-wc-claim-btn" id="rgWorldClaimBtn"><span>✦ 收下「世界」</span></button>'
      + '</div>'
      + '</div>';
    document.body.appendChild(el);

    playSfx('world_ascend');
    requestAnimationFrame(() => el.classList.add('is-live'));

    const revealMs = prefersReducedMotion() ? 60 : 1280;
    setTimeout(() => {
      if (!document.body.contains(el)) return;
      el.classList.remove('is-converging');
      el.classList.add('is-unveiled');
      playSfx('brew_jackpot');
    }, revealMs);

    const claimBtn = el.querySelector('#rgWorldClaimBtn');
    let claimed = false;
    claimBtn?.addEventListener('click', () => {
      if (claimed) return;
      claimed = true;
      claimBtn.disabled = true;
      playSfx('world_claim');
      if (activeRun) applyTheWorldSynthesis(activeRun);
      el.classList.add('is-closing');
      setTimeout(() => {
        el.remove();
        if (typeof onClaimed === 'function') onClaimed();
      }, prefersReducedMotion() ? 30 : 420);
    });
  }

  /* 终极条件彩蛋「罪孽」全屏七宗罪汇聚献祭仪式（集齐全部 7 张罪牌后在进入下一个休整界面前触发；若同时触发「世界」，本仪式严格排在「世界」之后！） */
  function showSinCeremony(onClaimed) {
    if (typeof document === 'undefined' || !document.body) {
      if (activeRun) applyOriginalSinSynthesis(activeRun);
      if (typeof onClaimed === 'function') onClaimed();
      return;
    }
    const existing = document.getElementById('rgSinCeremony');
    if (existing) existing.remove();

    const RE = window.RogueEngine;
    const sinDefs = (RE && Array.isArray(RE.SIN_DEFS)) ? RE.SIN_DEFS : [];
    const orbitItemsHtml = sinDefs.map((sd, i) => {
      const ang = (i * (360 / Math.max(1, sinDefs.length))) - 90;
      const ico = window.CardArt ? CardArt.miniIconSvg(sd.type) : esc(sd.roman || '❖');
      return '<span class="rg-wc-orb is-sin-orb" style="--ang:' + ang.toFixed(1) + 'deg;--i:' + i + ';--suit-acc:#c9384a">'
        + '<i>' + ico + '</i></span>';
    }).join('');

    const el = document.createElement('div');
    el.id = 'rgSinCeremony';
    el.className = 'rg-world-ceremony is-sin-ceremony is-converging';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '终极合成祝福：罪孽');
    el.innerHTML = '<div class="rg-wc-backdrop"></div>'
      + '<div class="rg-wc-starfield" aria-hidden="true"></div>'
      + '<div class="rg-wc-stage">'
      + '<div class="rg-wc-converge" aria-hidden="true">'
      + '<span class="rg-wc-halo-outer"></span>'
      + '<span class="rg-wc-halo-inner"></span>'
      + '<div class="rg-wc-orbs">' + orbitItemsHtml + '</div>'
      + '<span class="rg-wc-flash"></span>'
      + '</div>'
      + '<div class="rg-wc-card">'
      + '<span class="rg-wc-corner tl" aria-hidden="true"></span>'
      + '<span class="rg-wc-corner tr" aria-hidden="true"></span>'
      + '<span class="rg-wc-corner bl" aria-hidden="true"></span>'
      + '<span class="rg-wc-corner br" aria-hidden="true"></span>'
      + '<span class="rg-wc-arcana">THE SEVEN DEADLY SINS · VII</span>'
      + '<div class="rg-wc-emblem"><span class="rg-wc-emblem-ring"></span>' + relicIconSvg('original_sin') + '</div>'
      + '<h2>罪 孽</h2>'
      + '<span class="rg-wc-sub">七宗归渊 · 终极隐藏祝福</span>'
      + '<div class="rg-wc-divider"><i></i><b>❖</b><i></i></div>'
      + '<p class="rg-wc-desc">集齐七张原罪并归还牌海：<br>永久视为持有<strong>全部 7 张罪牌</strong>（原罪被动满额生效，敌方仍可抽到罪牌），每拥有 1 张罪牌<strong>牌包上限 +1</strong>，且局内<strong>完全免疫敌方一切罪牌技能与状态影响</strong>！</p>'
      + '<button type="button" class="rg-wc-claim-btn" id="rgSinClaimBtn"><span>❖ 背负「罪孽」</span></button>'
      + '</div>'
      + '</div>';
    document.body.appendChild(el);

    playSfx('sin', 'pride');
    requestAnimationFrame(() => el.classList.add('is-live'));

    const revealMs = prefersReducedMotion() ? 60 : 1280;
    setTimeout(() => {
      if (!document.body.contains(el)) return;
      el.classList.remove('is-converging');
      el.classList.add('is-unveiled');
      playSfx('sin', 'wrath');
    }, revealMs);

    const claimBtn = el.querySelector('#rgSinClaimBtn');
    let claimed = false;
    claimBtn?.addEventListener('click', () => {
      if (claimed) return;
      claimed = true;
      claimBtn.disabled = true;
      playSfx('world_claim');
      if (activeRun) applyOriginalSinSynthesis(activeRun);
      el.classList.add('is-closing');
      setTimeout(() => {
        el.remove();
        if (typeof onClaimed === 'function') onClaimed();
      }, prefersReducedMotion() ? 30 : 420);
    });
  }

  let demoConsumed = false;
  let openVaultOnNextTitle = false;
  let vaultTab = 'medals'; // 'medals' | 'backs'
  function openTitle(opts) {
    if (opts && opts.openVault) {
      openVaultOnNextTitle = true;
      if (opts.vaultTab) vaultTab = opts.vaultTab;
    }
    if (!demoConsumed && typeof location !== 'undefined'
        && /^(localhost|127\.0\.0\.1|::1)$/.test(location.hostname || '')
        && (location.pathname || '').indexOf('/.preview/') >= 0
        && /(?:^|[?&])demo=(shrine|workshop|world|affix|victory|hard_victory|vault|sins|sin_egg)(?:&|$)/.test(location.search || '')) {
      const dm = (location.search.match(/(?:^|[?&])demo=(shrine|workshop|world|affix|victory|hard_victory|vault|sins|sin_egg)(?:&|$)/) || [])[1];
      demoConsumed = true;
      if (dm === 'sin_egg') {
        selectedDifficulty = 'hard';
        activeRun = {
          ver: 1,
          isDemo: true,
          difficulty: 'hard',
          screen: 'reward',
          campPhase: 'equip',
          act: 6,
          nodeIdx: 1,
          loadout: sortCardIds(['☀️|金|1', '☘️|金|1', '༄|金|1', '🌙|普|1', '☕️|普|1']),
          pack: sortCardIds(['罪|傲慢|1', '罪|贪婪|1', '罪|纵欲|1', '罪|嫉妒|1', '罪|暴食|1', '罪|愤怒|1']),
          surplus: [],
          relics: [
            'suit_coffee_1', 'suit_clover_1', 'suit_wind_1', 'suit_sun_1', 'suit_rain_1', 'suit_rainbow_1', 'suit_moon_1',
            'sin_weight_power', 'sin_reliquary'
          ],
          claimedRewards: [
            'suit_coffee_1', 'suit_clover_1', 'suit_wind_1', 'suit_sun_1', 'suit_rain_1', 'suit_rainbow_1', 'suit_moon_1',
            'sin_weight_power', 'sin_reliquary'
          ],
          lastRewardChoices: [],
          reviveUsed: false,
          rewardChoices: ['sin_pact_draw', 'suit_whale_1', 'sin_forbidden_cast'],
          rewardMaxRerolls: 1,
          rewardRerollsLeft: [1, 1, 1],
          rewardRerolled: [false, false, false],
          rewardSeenThisShrine: ['sin_pact_draw', 'suit_whale_1', 'sin_forbidden_cast'],
          shrinePickedIds: [],
          shrinePickedNames: [],
          shrineTotalPicks: 2,
          shrinePicksLeft: 2,
          extraShrinePicksPending: 0,
          pendingNotice: null,
          battlesWon: 18,
          battlesLost: 0,
          totalRounds: 92,
          seed: 786
        };
        view = 'reward';
        render();
        notifyPlaque();
        return;
      }
      if (dm === 'sins') {
        selectedDifficulty = 'hard';
        activeRun = {
          ver: 1,
          isDemo: true,
          difficulty: 'hard',
          screen: 'camp',
          campPhase: 'equip',
          act: 5,
          nodeIdx: 4,
          loadout: sortCardIds(['☀️|彩|1', '🌙|彩|1', '༄|金|1', '☘️|金|1', '罪|贪婪|1']),
          pack: sortCardIds(['🐋|彩|1', '☂|彩|1', '☕️|金|1']),
          surplus: [],
          relics: ['suit_wind_1', 'suit_clover_1', 'relative_equality', 'gods_glimpse', 'shrine_extra_pick', 'revive_shield', 'pack_plus_2'],
          claimedRewards: ['suit_wind_1', 'suit_clover_1', 'relative_equality', 'gods_glimpse', 'shrine_extra_pick', 'revive_shield', 'pack_plus_2'],
          nodeAffixes: { '5-4': ['charge_rhythm', 'iron_guard'] },
          forceEnemySins: ['罪|暴食|1', '罪|傲慢|1', '罪|懒惰|1'],
          lastRewardChoices: [],
          reviveUsed: true,
          starWishUsed: true,
          godsGlimpseReady: true,
          godsGlimpseUsed: false,
          rewardChoices: null,
          extraShrinePicksPending: 0,
          pendingNotice: { kind: 'info', title: '七原罪与新祝福演示 · 困难第 V 幕 5-5', body: '已携入「相对平等」「神明的瞥视」与已生效的「星辰之愿 / 不灭余烬」（灰化胶囊），点左侧「出战 5-5 →」可同时验看敌方词条失效、神明的瞥视 +2 预演与罪牌二段特效！' },
          battlesWon: 14,
          battlesLost: 0,
          totalRounds: 72,
          seed: 785
        };
        view = 'camp';
        render();
        notifyPlaque();
        return;
      }
      if (dm === 'vault') {
        vaultDemoOverride = {
          runs: 18, clears: 4, bestOrder: 29, bestLabel: '通关',
          hardClears: 2, hardBestOrder: 50, hardBestLabel: '通关',
          worldUnlocked: true, sinUnlocked: true,
          medals: [
            'std_clear', 'hard_clear', 'flawless_std', 'flawless_hard',
            'suit_master', 'double_suit_master', 'alchemy_miracle', 'brew_alchemist',
            'all_eight_rainbows', 'plain_champion', 'stalemate_breaker',
            'sin_keeper', 'sin_breaker', 'sin_purifier', 'world_observer', 'sin_bearer'
          ],
          pinnedMedal: 'sin_bearer',
          cardBack: 'seven_sins'
        };
        applyCardBack('seven_sins');
        openVaultOnNextTitle = true;
        vaultTab = 'backs';
        activeRun = loadSave();
        view = 'title';
        render();
        notifyPlaque();
        return;
      }
      if (dm === 'victory' || dm === 'hard_victory') {
        const isHardDemo = dm === 'hard_victory';
        selectedDifficulty = isHardDemo ? 'hard' : 'standard';
        activeRun = {
          ver: 1,
          isDemo: true,
          difficulty: isHardDemo ? 'hard' : 'standard',
          screen: 'victory',
          campPhase: 'equip',
          act: isHardDemo ? 7 : 4,
          nodeIdx: 6,
          loadout: [],
          pack: sortCardIds(isHardDemo
            ? ['🐋|彩|1', '🌙|彩|1', '☀️|彩|1', '༄|彩|1', '🌈|彩|1', '☘️|金|1', '☕️|金|1', '☂|金|1', '༄|金|2', '☀️|普|1']
            : ['༄|彩|1', '☀️|彩|1', '🌈|彩|1', '☘️|金|1', '🌙|金|1', '☕️|金|1', '☂|金|1', '🐋|普|1']),
          surplus: [],
          relics: isHardDemo
            ? ['suit_wind_1', 'suit_wind_2', 'suit_wind_3', 'suit_wind_4', 'suit_sun_1', 'suit_sun_2', 'suit_sun_3', 'suit_whale_1', 'suit_whale_2', 'pack_plus_2', 'ws_hermes_cai', 'shrine_reroll_plus_1']
            : ['suit_wind_1', 'suit_wind_2', 'suit_wind_3', 'suit_clover_1', 'suit_clover_2', 'first_round_plus_1', 'pack_plus_2', 'shrine_reroll_plus_1'],
          claimedRewards: [],
          nodeAffixes: {},
          lastRewardChoices: [],
          reviveUsed: false,
          rewardChoices: null,
          extraShrinePicksPending: 0,
          pendingNotice: null,
          battlesWon: isHardDemo ? 28 : 16,
          battlesLost: 0,
          totalRounds: isHardDemo ? 164 : 88,
          seed: isHardDemo ? 782 : 781
        };
        view = 'victory';
        render();
        notifyPlaque();
        return;
      }
      if (dm === 'affix') {
        selectedDifficulty = 'hard';
        activeRun = {
          ver: 1,
          isDemo: true,
          difficulty: 'hard',
          screen: 'camp',
          campPhase: 'equip',
          act: 5,
          nodeIdx: 4,
          loadout: sortCardIds(['༄|金|1', '☘️|金|1', '☀️|金|1', '🌙|金|1', '☕️|普|1']),
          pack: sortCardIds(['🐋|金|1', '☂|普|1', '🌈|普|1']),
          surplus: [],
          relics: ['suit_wind_1', 'suit_wind_2', 'suit_clover_1', 'first_round_plus_1', 'pack_plus_2'],
          claimedRewards: ['suit_wind_1', 'suit_wind_2', 'suit_clover_1', 'first_round_plus_1', 'pack_plus_2'],
          nodeAffixes: { '5-4': ['charge_rhythm', 'iron_guard'] },
          lastRewardChoices: [],
          reviveUsed: false,
          rewardChoices: null,
          extraShrinePicksPending: 0,
          pendingNotice: { kind: 'info', title: '困难模式 · 第 V 幕 裂隙海峡', body: '已预先挑好 5 张出战手牌，可直接点击左侧「出战 5-5」进入战斗验看敌方词条与我方祝福布局！' },
          battlesWon: 14,
          battlesLost: 0,
          totalRounds: 76,
          seed: 780
        };
        view = 'camp';
        render();
        notifyPlaque();
        return;
      }
      if (dm === 'world') {
        activeRun = {
          ver: 1,
          isDemo: true,
          screen: 'reward',
          campPhase: 'equip',
          act: 3,
          nodeIdx: 5,
          loadout: sortCardIds(['༄|金|1', '☘️|金|1', '☀️|金|1', '🌙|普|1', '☕️|普|1']),
          pack: sortCardIds(['☂|金|1', '🌈|普|1']),
          surplus: [],
          relics: ['suit_coffee_1', 'suit_clover_1', 'suit_wind_1', 'suit_sun_1', 'suit_rain_1', 'suit_rainbow_1', 'suit_moon_1'],
          claimedRewards: ['suit_coffee_1', 'suit_clover_1', 'suit_wind_1', 'suit_sun_1', 'suit_rain_1', 'suit_rainbow_1', 'suit_moon_1'],
          lastRewardChoices: [],
          reviveUsed: false,
          rewardChoices: ['suit_whale_1', 'ws_hermes_cai', 'shrine_extra_pick'],
          rewardMaxRerolls: 1,
          rewardRerollsLeft: [1, 1, 1],
          rewardRerolled: [false, false, false],
          rewardSeenThisShrine: ['suit_whale_1', 'ws_hermes_cai', 'shrine_extra_pick'],
          shrinePickedIds: [],
          shrinePickedNames: [],
          shrineTotalPicks: 1,
          shrinePicksLeft: 1,
          extraShrinePicksPending: 0,
          pendingNotice: null,
          battlesWon: 10,
          battlesLost: 0,
          totalRounds: 48,
          seed: 779
        };
        view = 'reward';
        render();
        notifyPlaque();
        return;
      }
      if (dm === 'workshop') {
        wsTab = 'brew';
        wsPrevTabIdx = 0;
        wsBrewSel = [];
        wsBrewBusy = false;
        wsActionBusy = false;
        wsLastBar = [0, 0, 0, 0];
        wsBornRelicKey = '';
        wsNotice = '';
        activeRun = {
          ver: 1,
          isDemo: true,
          screen: 'workshop',
          campPhase: 'equip',
          act: 1,
          nodeIdx: 3,
          loadout: [],
          pack: sortCardIds(['༄|金|1', '☘️|金|1', '☀️|金|1', '🌙|金|1', '☕️|普|1', '☂|普|1', '🌈|普|1', '🐋|普|1', '☘️|普|1', '☀️|普|1', '༄|普|1', '🐋|彩|1']),
          surplus: [],
          relics: ['suit_wind_1', 'suit_wind_2', 'suit_clover_1', 'pack_plus_2', 'shrine_reroll_plus_1'],
          claimedRewards: ['suit_wind_1', 'suit_wind_2', 'suit_clover_1', 'pack_plus_2', 'shrine_reroll_plus_1'],
          lastRewardChoices: [],
          reviveUsed: false,
          rewardChoices: null,
          workshop: null,
          extraShrinePicksPending: 0,
          pendingNotice: null,
          battlesWon: 2,
          battlesLost: 0,
          totalRounds: 11,
          seed: 778
        };
        activeRun.workshop = createWorkshopState(activeRun);
        view = 'workshop';
        render();
        notifyPlaque();
        return;
      }
      activeRun = {
        ver: 1,
        isDemo: true,
        screen: 'reward',
        campPhase: 'equip',
        act: 2,
        nodeIdx: 1,
        loadout: sortCardIds(['༄|金|1', '☘️|金|1', '☀️|金|1', '🌙|普|1', '༄|普|1']),
        pack: sortCardIds(['🐋|金|1', '☂|普|1']),
        surplus: [],
        relics: ['shrine_reroll_plus_1', 'suit_wind_1', 'suit_clover_1', 'suit_clover_2', 'suit_clover_3'],
        claimedRewards: ['shrine_reroll_plus_1', 'suit_wind_1', 'suit_clover_1', 'suit_clover_2', 'suit_clover_3'],
        lastRewardChoices: [],
        reviveUsed: false,
        rewardChoices: ['suit_wind_2', 'ws_hermes_cai', 'shrine_extra_pick'],
        rewardMaxRerolls: 2,
        rewardRerollsLeft: [2, 2, 2],
        rewardRerolled: [false, false, false],
        rewardSeenThisShrine: ['suit_wind_2', 'ws_hermes_cai', 'shrine_extra_pick'],
        shrinePickedIds: [],
        shrinePickedNames: [],
        shrineTotalPicks: 3,
        shrinePicksLeft: 3,
        extraShrinePicksPending: 0,
        pendingNotice: null,
        battlesWon: 4,
        battlesLost: 0,
        totalRounds: 20,
        seed: 777
      };
      view = 'reward';
      render();
      notifyPlaque();
      return;
    }
    activeRun = loadSave();
    view = 'title';
    render();
    notifyPlaque();
  }

  function startNewDraft() {
    playTransition({
      kind: 'depart',
      tone: 'warm',
      iconSvg: COMPASS_SVG,
      kicker: 'STARTING DECK',
      title: '构筑起始行囊',
      sub: selectedDifficulty === 'hard' ? '自选 3 金 · 2 普，踏上七幕困难远征' : '自选 3 金 · 2 普，踏上四幕标准远征',
      swapMs: 390, holdMs: 240, outMs: 440
    }, () => {
      draftSel = { '金': [], '普': [] };
      view = 'draft';
      render();
    });
  }

  function continueSaved() {
    activeRun = loadSave();
    if (!activeRun) { startNewDraft(); return; }
    const actObj = actOf(activeRun.act);
    const node = nodeOf(activeRun.act, activeRun.nodeIdx);
    const isShrine = activeRun.screen === 'reward';
    const isWorkshop = activeRun.screen === 'workshop';
    playTransition({
      kind: isShrine ? 'to_shrine' : isWorkshop ? 'to_workshop' : 'depart',
      tone: isShrine ? 'shrine' : isWorkshop ? 'workshop' : 'warm',
      iconSvg: isShrine ? nodeIconSvg('reward') : isWorkshop ? nodeIconSvg('workshop') : (ACT_ICON_SVG[actObj.act] || COMPASS_SVG),
      kicker: isShrine ? ('REWARD SHRINE · ' + node.label) : isWorkshop ? ('DREAM WORKSHOP · ' + node.label) : ('ACT ' + actObj.roman + ' · ' + actObj.name),
      title: isShrine ? (node.name + ' · 续行馈赠') : isWorkshop ? (node.name + ' · 织梦工坊') : ('续行梦旅 · ' + node.label),
      sub: node.name + '（' + NODE_FULL[node.type] + '）',
      swapMs: 420, holdMs: 290, outMs: 470
    }, () => {
      discardSel = [];
      voluntaryDiscard = false;
      wsBrewSel = [];
      wsBrewBusy = false;
      wsNotice = '';
      if (activeRun.screen === 'reward') view = 'reward';
      else if (activeRun.screen === 'workshop') { ensureWorkshopState(activeRun); view = 'workshop'; }
      else if (activeRun.screen === 'victory') view = 'victory';
      else if (activeRun.screen === 'defeat') view = 'defeat';
      else view = 'camp';
      render();
      notifyPlaque();
    });
  }

  /* 开局选完 [3金 + 2普] 正式建立远征存档（含标准 4 幕 / 困难 7 幕） */
  function commitDraft() {
    if (draftSel['金'].length !== 3 || draftSel['普'].length !== 2) return;
    const diff = selectedDifficulty === 'hard' ? 'hard' : 'standard';
    const isHard = diff === 'hard';
    playTransition({
      kind: 'depart',
      tone: isHard ? 'elite' : 'warm',
      iconSvg: ACT_ICON_SVG[1],
      kicker: (isHard ? 'HARD · 7 ACTS · ' : '') + 'ACT I · SHIONAGI MIST',
      title: isHard ? '困难远征 · 汐凪海雾' : '梦境启程 · 汐凪海雾',
      sub: '已携 3 金 · 2 普入场 · ' + (isHard ? '七幕四十九站 · 敌方词条全开' : '第一幕补牌 5 回合'),
      swapMs: 460, holdMs: 380, outMs: 520
    }, () => {
      const st = loadStats();
      st.runs++;
      saveStats(st);
      const loadout = sortCardIds([].concat(draftSel['金'], draftSel['普']));
      activeRun = {
        ver: 1,
        difficulty: diff,
        screen: 'camp',
        campPhase: 'equip',
        act: 1,
        nodeIdx: 0,
        loadout,
        pack: [],
        surplus: [],
        relics: [],
        claimedRewards: [],
        nodeAffixes: {},
        lastRewardChoices: [],
        reviveUsed: false,
        rewardChoices: null,
        pendingNotice: {
          kind: 'info',
          title: (isHard ? '困难远征启程（7 幕）' : '标准远征启程（4 幕）') + ' · 第一幕 汐凪海雾',
          body: '已携 5 张自选起始手牌入场（可点卡牌存入牌包留作火种）。点击下方「出战 1-1」打响第一战！'
        },
        battlesWon: 0,
        battlesLost: 0,
        totalRounds: 0,
        seed: (Date.now() & 0x7fffffff) || 1
      };
      affixesForNode(activeRun, 1, 0);
      discardSel = [];
      voluntaryDiscard = false;
      saveRun(activeRun);
      recordProgress(1, 0, false, diff);
      view = 'camp';
      render();
      notifyPlaque();
    });
  }

  /* 进入休整期：不自动帮玩家选牌，将全部持有牌（上局留存手牌 + 牌包 + 掉落/补给）统一收进「牌包」，
     若超出总上限（5 出战 + 卡包上限），强制先走步骤 ① 弃牌流程，再进入步骤 ② 挑选出战手牌！ */
  function enterCampPool(run, extraCardIds) {
    const RE = window.RogueEngine;
    const seen = new Set();
    const combined = [].concat(run.loadout || [], run.pack || [], run.surplus || [], extraCardIds || []).filter((id) => {
      if (!RE.cardFromId(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    run.pack = sortCardIds(combined);
    run.loadout = [];
    run.surplus = [];
    const mods = RE.compileMods(run.relics, ownedSinIds(run).length);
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
    if (g._rogue.godsGlimpseActive || activeRun.godsGlimpseReady) {
      activeRun.godsGlimpseReady = false;
      activeRun.godsGlimpseUsed = true;
    }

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
        if (survivingPack.length === 1) activeRun.revivedWithOneEmber = true;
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
        activeRun.pack = sortCardIds(['☀️|金|1', '☘️|金|1', '☕️|金|1']);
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

    /* 3) 胜利：保留当局所有手牌 + 精英掉落（0 彩卡必掉 1 张随机彩卡保底！），收入牌包 + 推进节点！ */
    activeRun.battlesWon++;
    const isFinalBossWin = !activeRun.isTutorial && activeRun.act >= totalActsOf(activeRun) && activeRun.nodeIdx >= 6;
    const winBattleMedals = [];
    if (g._rogue.bState && (g._rogue.bState.mePlayedSinCount | 0) > 0) winBattleMedals.push('sin_breaker');
    if (g._rogue.bState && g._rogue.bState.stalemateResetUsed) winBattleMedals.push('stalemate_breaker');
    if (!activeRun.isTutorial && activeRun.difficulty === 'hard' && activeRun.act >= 5 && node.type === 'boss' && !g._rogue.startedWithSin) {
      winBattleMedals.push('abyss_pure');
    }
    if (winBattleMedals.length) unlockMedals(winBattleMedals, activeRun, isFinalBossWin);
    const keptIds = RE.specOf(g.me.hand).map((c) => c.id);
    let dropCard = null;
    let pityCai = false;
    if (node.type === 'elite') {
      const ownedNow = keptIds.concat(activeRun.pack || []);
      const hasAnyCai = ownedNow.some((id) => id.indexOf('|彩|') >= 0);
      if (!hasAnyCai) {
        const guaranteed = RE.rollCardsFromRemaining(ownedNow, ['彩']);
        if (guaranteed && guaranteed.length) {
          dropCard = guaranteed[0];
          pityCai = dropCard.q === '彩';
        }
      }
      if (!dropCard) dropCard = RE.rollEliteDrop(ownedNow);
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
        pityCai,
        summary: '✦ 梦境远征教学关圆满结业！正式远征等你启程'
      };
    }

    // 检查是否通关最终 Boss（标准 4-7 / 困难 7-7）
    const maxActsNow = totalActsOf(activeRun);
    if (!activeRun.isTutorial && activeRun.act >= maxActsNow && activeRun.nodeIdx >= 6) {
      activeRun.loadout = [];
      enterCampPool(activeRun, keptIds);
      activeRun.screen = 'victory';
      recordProgress(maxActsNow, 6, true, activeRun.difficulty);
      evaluateRunMedals(activeRun, true);
      pushProgress();
      saveRun(null); // 通关清空进行中存档，保留统计
      notifyPlaque();
      return {
        outcome: 'clear',
        dropCard,
        pityCai,
        summary: '✦ ' + (activeRun.difficulty === 'hard' ? '困难远征全 7 幕' : '梦境远征全 4 幕') + '通关！共历经 ' + activeRun.totalRounds + ' 回合'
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
    recordProgress(activeRun.act, activeRun.nodeIdx, false, activeRun.difficulty);
    activeRun.loadout = [];
    enterCampPool(activeRun, keptIds);
    affixesForNode(activeRun, activeRun.act, activeRun.nodeIdx);

    const modsNow = RE.compileMods(activeRun.relics, ownedSinIds(activeRun).length);
    const totalCapNow = RE.MAX_LOADOUT + modsNow.packCap;
    const overCnt = Math.max(0, activeRun.pack.length - totalCapNow);

    const nextNode = nodeOf(activeRun.act, activeRun.nodeIdx);
    if (nextNode.type === 'reward') {
      activeRun.rewardChoices = rollRewardChoices(activeRun);
      activeRun.screen = 'reward';
    } else if (nextNode.type === 'workshop') {
      activeRun.workshop = createWorkshopState(activeRun);
      wsTab = 'brew';
      wsPrevTabIdx = 0;
      wsBrewSel = [];
      wsBrewBusy = false;
      wsActionBusy = false;
      wsLastBar = [0, 0, 0, 0];
      wsBornRelicKey = '';
      wsNotice = '';
      activeRun.screen = 'workshop';
    } else {
      activeRun.screen = 'camp';
    }

    const noticeParts = [];
    if (dropCard) {
      const m = window.CardArt ? CardArt.meta(dropCard.type) : { title: dropCard.type };
      noticeParts.push((pityCai ? '精英保底彩卡：获得「' : '精英战利品：获得「') + m.title + '·' + dropCard.q + dropCard.pts + '」');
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
    evaluateRunMedals(activeRun, false);
    notifyPlaque();
    return {
      outcome: 'win',
      dropCard,
      pityCai,
      nextIsReward: nextNode.type === 'reward',
      nextIsWorkshop: nextNode.type === 'workshop',
      summary: (dropCard ? ((pityCai ? '0 彩精英保底「' : '精英掉落「') + (window.CardArt ? CardArt.meta(dropCard.type).title : '') + '·' + dropCard.q + '」 · ') : '')
        + '保留 ' + keptIds.length + ' 张牌 → 前往 ' + nextNode.label + '（' + NODE_FULL[nextNode.type] + '）'
    };
  }

  /* 从战斗结算弹层点击「继续远征」进入下一屏幕（营地 / 奖励 / 工坊 / 通关 / 失败） */
  function proceedAfterBattle() {
    if (!activeRun) { openTitle(); return; }
    discardSel = [];
    voluntaryDiscard = false;
    wsBrewSel = [];
    wsBrewBusy = false;
    wsActionBusy = false;
    wsLastBar = [0, 0, 0, 0];
    wsBornRelicKey = '';
    wsNotice = '';
    if (activeRun.screen === 'reward') view = 'reward';
    else if (activeRun.screen === 'workshop') { ensureWorkshopState(activeRun); view = 'workshop'; }
    else if (activeRun.screen === 'victory') view = 'victory';
    else if (activeRun.screen === 'defeat') view = 'defeat';
    else {
      view = 'camp';
      if (canSynthesizeOriginalSin(activeRun)) {
        saveRun(activeRun);
        notifyPlaque();
        showSinCeremony(() => {
          const RE = window.RogueEngine;
          enterCampPool(activeRun, []);
          const modsAfter = RE ? RE.compileMods(activeRun.relics, ownedSinIds(activeRun).length) : { packCap: 5 };
          const totalCapAfter = (RE ? RE.MAX_LOADOUT : 5) + modsAfter.packCap;
          const overAfter = Math.max(0, activeRun.pack.length - totalCapAfter);
          activeRun.pendingNotice = {
            kind: 'win',
            title: '❖ 终极合成 · 获得「罪孽」（七宗归渊 · 免疫敌方罪牌技能）',
            body: '已将七张原罪归还牌海并凝结为永恒印记「罪孽」：视为持续持有全部 7 张罪牌，且局内免疫敌方一切罪牌技能与状态影响。'
              + (overAfter > 0 ? (' 当前共 ' + activeRun.pack.length + ' 张牌，请先至少弃置 ' + overAfter + ' 张。') : '')
          };
          saveRun(activeRun);
          render();
          notifyPlaque();
        });
        return;
      }
    }
    render();
    notifyPlaque();
  }

  /* 离开织梦工坊 → 若还有未用完次数则弹出二次确认；确认后推进至下一节点（X-5 精英营地） */
  function leaveWorkshop() {
    if (!activeRun || wsBrewBusy || wsActionBusy) return;
    const ws = ensureWorkshopState(activeRun);
    if (!activeRun.isTutorial && ws && typeof window !== 'undefined' && typeof window.confirm === 'function') {
      const rem = [];
      if ((ws.brewLeft | 0) > 0 && (activeRun.pack || []).length >= 3) rem.push('秘酿淬炼 ' + ws.brewLeft + ' 次');
      if ((ws.cardLeft | 0) > 0 && (activeRun.pack || []).length > 0) rem.push('卡牌重洗 ' + ws.cardLeft + ' 次');
      const spentNow = spentRelicsOf(activeRun);
      const hasReforgeableRelic = (activeRun.relics || []).some((id) => {
        const r = RELIC_MAP[id];
        return r && !r.instant && !r.secret && spentNow.indexOf(id) < 0;
      });
      if ((ws.relicLeft | 0) > 0 && hasReforgeableRelic) rem.push('祝福重铸 ' + ws.relicLeft + ' 次');
      if (rem.length) {
        if (!window.confirm('当前织梦工坊尚有未使用的次数（' + rem.join('、') + '），离开后将无法返回本站。确定要离开工坊吗？')) {
          return;
        }
      }
    }
    const RE = window.RogueEngine;
    activeRun.workshop = null;
    wsBrewSel = [];
    wsBrewBusy = false;
    wsActionBusy = false;
    wsLastBar = [0, 0, 0, 0];
    wsBornRelicKey = '';
    wsNotice = '';
    const maxNodeIdx = activeRun.isTutorial ? (TUTORIAL_ACT.nodes.length - 1) : 6;
    activeRun.nodeIdx = Math.min(maxNodeIdx, activeRun.nodeIdx + 1);
    activeRun.screen = 'camp';
    const finishLeaveWorkshop = (synthesizedSin) => {
      enterCampPool(activeRun, []);
      const modsAfter = RE.compileMods(activeRun.relics, ownedSinIds(activeRun).length);
      const totalCapAfter = RE.MAX_LOADOUT + modsAfter.packCap;
      /* 教学关专属：离开 T-3 教学工坊前往 T-4 营地时，若牌数未超上限，补足至 totalCap + 2 张非彩演示牌，保证体验「步骤 ① 弃牌 → 步骤 ② 选牌」 */
      if (activeRun.isTutorial && activeRun.pack.length <= totalCapAfter) {
        const needDemo = (totalCapAfter + 2) - activeRun.pack.length;
        const demoRecipe = [];
        for (let di = 0; di < needDemo; di++) demoRecipe.push(di === 0 ? '金' : '普');
        const demoCards = RE.rollCardsFromRemaining(allOwnedIds(activeRun), demoRecipe);
        if (demoCards.length) enterCampPool(activeRun, demoCards.map((c) => c.id));
      }
      const overAfter = Math.max(0, activeRun.pack.length - totalCapAfter);
      const nextNode = nodeOf(activeRun.act, activeRun.nodeIdx);
      activeRun.pendingNotice = activeRun.isTutorial
        ? null
        : synthesizedSin
          ? {
              kind: 'win',
              title: '❖ 终极合成 · 获得「罪孽」（七宗归渊 · 免疫敌方罪牌技能）',
              body: '已将七张原罪归还牌海并凝结为「罪孽」，即将前往 ' + nextNode.label + ' ' + nextNode.name + '！'
            }
          : {
              kind: 'info',
              title: '织梦工坊整备完毕 · 前往 ' + nextNode.label + ' ' + nextNode.name,
              body: overAfter > 0
                ? ('当前行囊共 ' + activeRun.pack.length + ' 张牌，超出总上限 ' + totalCapAfter + ' 张，请先至少弃置 ' + overAfter + ' 张回公共牌堆后再挑出战手牌。')
                : ('行囊共 ' + activeRun.pack.length + ' 张牌已整理完毕，请挑选下一战的出战手牌迎战 ' + nextNode.name + '！')
            };
      recordProgress(activeRun.act, activeRun.nodeIdx, false);
      saveRun(activeRun);
      playTransition({
        kind: 'from_workshop',
        tone: 'workshop',
        iconSvg: synthesizedSin ? relicIconSvg('original_sin') : CAMP_LANTERN_SVG,
        kicker: synthesizedSin ? 'THE SEVEN DEADLY SINS · VII' : 'WORKSHOP COMPLETE',
        title: synthesizedSin ? '「罪孽」已凝结于行囊' : (overAfter > 0 ? '工坊闭炉 · 前往弃牌整备' : ('整装出发 · 前往 ' + nextNode.label)),
        sub: nextNode.name + '（' + NODE_FULL[nextNode.type] + '）',
        swapMs: 430, holdMs: 310, outMs: 480
      }, () => {
        view = 'camp';
        render();
        notifyPlaque();
      });
    };

    if (canSynthesizeOriginalSin(activeRun)) {
      saveRun(activeRun);
      notifyPlaque();
      showSinCeremony(() => finishLeaveWorkshop(true));
      return;
    }
    finishLeaveWorkshop(false);
  }

  /* 领取奖励关选项（严格唯一，支持「双星祈愿」三选二与「重铸沙漏」多刷新） */
  function claimReward(relicId) {
    const RE = window.RogueEngine;
    const r = RELIC_MAP[relicId];
    if (!activeRun || !r) return;
    if (!Array.isArray(activeRun.claimedRewards)) activeRun.claimedRewards = [];
    if (!Array.isArray(activeRun.shrinePickedIds)) activeRun.shrinePickedIds = [];
    if (!Array.isArray(activeRun.shrinePickedNames)) activeRun.shrinePickedNames = [];
    if (activeRun.relics.indexOf(relicId) >= 0 || activeRun.claimedRewards.indexOf(relicId) >= 0) return;
    if (activeRun.shrinePickedIds.indexOf(relicId) >= 0) return;

    activeRun.claimedRewards.push(relicId);
    activeRun.shrinePickedIds.push(relicId);
    activeRun.shrinePickedNames.push(r.name);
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
      } else if (r.id === 'sin_purify_swap') {
        enterCampPool(activeRun, []);
        const sinInPack = activeRun.pack.filter((id) => String(id || '').indexOf('罪|') === 0);
        if (sinInPack.length) {
          const rmSinId = sinInPack[Math.floor(Math.random() * sinInPack.length)];
          const rmIdx = activeRun.pack.indexOf(rmSinId);
          if (rmIdx >= 0) activeRun.pack.splice(rmIdx, 1);
          const rmSinCard = RE.cardFromId(rmSinId);
          const ownedNow = new Set(allOwnedIds(activeRun));
          const rem64 = RE.makePool64().filter((c) => !ownedNow.has(c.id));
          const remCai = rem64.filter((c) => c.q === '彩');
          const remJin = rem64.filter((c) => c.q === '金');
          const gainedC = remCai.length
            ? remCai[Math.floor(Math.random() * remCai.length)]
            : (remJin.length ? remJin[Math.floor(Math.random() * remJin.length)] : null);
          if (gainedC) {
            activeRun.pack = sortCardIds(activeRun.pack.concat(gainedC.id));
            if (gainedC.q === '彩') unlockMedals(['sin_purifier'], activeRun);
            const m = window.CardArt ? CardArt.meta(gainedC.type) : { title: gainedC.type };
            bodyNote = '赎罪净炼：已将「' + (rmSinCard ? rmSinCard.type : '罪牌') + '」退回牌海，换得「' + m.title + '·' + gainedC.q + '」收入牌包！';
          } else {
            bodyNote = '赎罪净炼：已将「' + (rmSinCard ? rmSinCard.type : '罪牌') + '」退回牌海（剩余彩/金牌池已空）。';
          }
        } else {
          bodyNote = '当前行囊中暂无罪牌可净炼。';
        }
      }
    } else {
      activeRun.relics.push(r.id);
      if (r.id === 'shrine_extra_pick') {
        activeRun.extraShrinePicksPending = (activeRun.extraShrinePicksPending | 0) + 2;
        activeRun.starWishUsed = false;
      }
      if (r.id === 'gods_glimpse') {
        activeRun.godsGlimpseReady = true;
        activeRun.godsGlimpseUsed = false;
      }
      if (r.id === 'shrine_reroll_plus_1') {
        activeRun.rewardMaxRerolls = (activeRun.rewardMaxRerolls || 1) + 1;
        if (Array.isArray(activeRun.rewardRerollsLeft)) {
          activeRun.rewardRerollsLeft = activeRun.rewardRerollsLeft.map((n, i) => {
            const sid = activeRun.rewardChoices && activeRun.rewardChoices[i];
            return (activeRun.shrinePickedIds.indexOf(sid) >= 0) ? 0 : ((n | 0) + 1);
          });
        }
      }
      if (r.id === 'sin_pact_draw' || r.id === 'sin_blood_tithe') {
        const unownedS = unownedSinIds(activeRun);
        const pickedSinId = unownedS.length ? unownedS[Math.floor(Math.random() * unownedS.length)] : '';
        const pickedSinCard = pickedSinId ? RE.cardFromId(pickedSinId) : null;
        const extraIds = pickedSinId ? [pickedSinId] : [];
        if (r.id === 'sin_blood_tithe') {
          if (hasFutureShrine(activeRun)) {
            activeRun.extraShrinePicksPending = (activeRun.extraShrinePicksPending | 0) + 1;
            activeRun.bloodTitheUsed = false;
            bodyNote = (pickedSinCard ? ('收容原罪「' + pickedSinCard.type + '」进入牌包，') : '') + '并在下一座奖励神龛额外多选 1 张祝福！';
          } else {
            activeRun.bloodTitheUsed = true;
            const gGold = RE.rollCardsFromRemaining(allOwnedIds(activeRun).concat(extraIds), ['金']);
            if (gGold.length) {
              extraIds.push(gGold[0].id);
              const gm = window.CardArt ? CardArt.meta(gGold[0].type) : { title: gGold[0].type };
              bodyNote = (pickedSinCard ? ('收容原罪「' + pickedSinCard.type + '」进入牌包，') : '') + '前方已无神龛，改为获赠「' + gm.title + '·金」！';
            }
          }
        } else {
          bodyNote = (pickedSinCard ? ('收容原罪「' + pickedSinCard.type + '」进入牌包（敌方不再抽到），') : '') + '且每场开局自动透视敌方全部罪牌！';
        }
        enterCampPool(activeRun, extraIds);
      } else {
        enterCampPool(activeRun, []);
      }
    }

    const curPicksLeft = typeof activeRun.shrinePicksLeft === 'number' ? activeRun.shrinePicksLeft : 1;
    const nextPicksLeft = Math.max(0, curPicksLeft - 1);
    activeRun.shrinePicksLeft = nextPicksLeft;
    const remainingSlots = (activeRun.rewardChoices || []).filter((cid) => activeRun.shrinePickedIds.indexOf(cid) < 0);

    const finalizeAfterPick = (synthesizedWorld) => {
      if (synthesizedWorld) {
        if (activeRun.shrinePickedNames.indexOf('世界') < 0) activeRun.shrinePickedNames.push('世界');
        bodyNote = '八曜归穹！已合成隐藏终极祝福「世界」，获得牌海全部 8 张彩卡并激活全花色 IV 阶效果！';
      }
      // 若「星辰之愿」生效且本座神龛还有待选次数，留在神龛继续选下一张！
      const availAfter = (activeRun.rewardChoices || []).filter((cid) => {
        if (activeRun.shrinePickedIds.indexOf(cid) >= 0) return false;
        // 合成「世界」后，槽位里若还剩其它花色流派卡则自动跳过
        if (activeRun.relics.indexOf('the_world') >= 0 && RELIC_MAP[cid] && RELIC_MAP[cid].cat === 'suit') return false;
        return true;
      });
      if (nextPicksLeft > 0 && availAfter.length > 0) {
        saveRun(activeRun);
        if (!synthesizedWorld) playSfx('shrine_pick');
        renderReward();
        notifyPlaque();
        return;
      }

      const pickedSummaryNames = activeRun.shrinePickedNames.slice();
      if ((activeRun.shrineTotalPicks | 0) > 1 && (activeRun.extraShrinePicksPending | 0) <= 0) {
        if (activeRun.relics.indexOf('shrine_extra_pick') >= 0) activeRun.starWishUsed = true;
        if (activeRun.relics.indexOf('sin_blood_tithe') >= 0) activeRun.bloodTitheUsed = true;
      }
      activeRun.rewardChoices = null;
      activeRun.rewardRerolled = null;
      activeRun.rewardRerollsLeft = null;
      activeRun.rewardSeenThisShrine = null;
      activeRun.shrinePickedIds = null;
      activeRun.shrinePickedNames = null;
      activeRun.shrinePicksLeft = 0;
      activeRun.shrineTotalPicks = 1;

      const maxNodeIdx = activeRun.isTutorial ? (TUTORIAL_ACT.nodes.length - 1) : 6;
      activeRun.nodeIdx = Math.min(maxNodeIdx, activeRun.nodeIdx + 1);
      const nextNodeAfter = nodeOf(activeRun.act, activeRun.nodeIdx);
      enterCampPool(activeRun, []);
      if (nextNodeAfter.type === 'workshop') {
        activeRun.workshop = createWorkshopState(activeRun);
        wsTab = 'brew';
        wsPrevTabIdx = 0;
        wsBrewSel = [];
        wsBrewBusy = false;
        wsActionBusy = false;
        wsLastBar = [0, 0, 0, 0];
        wsBornRelicKey = '';
        wsNotice = '';
        activeRun.screen = 'workshop';
        activeRun.pendingNotice = null;
        recordProgress(activeRun.act, activeRun.nodeIdx, false);
        saveRun(activeRun);
        if (!synthesizedWorld) playSfx('shrine_pick');
        playTransition({
          kind: 'to_workshop',
          tone: 'workshop',
          silentSfx: true,
          iconSvg: nodeIconSvg('workshop'),
          kicker: 'DREAM WORKSHOP · ' + nextNodeAfter.label,
          title: nextNodeAfter.name + ' · 织梦工坊',
          sub: '秘酿淬炼 · 卡牌重洗 · 祝福重铸',
          swapMs: 430, holdMs: 320, outMs: 480
        }, () => {
          view = 'workshop';
          render();
          notifyPlaque();
        });
        return;
      }

      const proceedToCamp = (synthesizedSin) => {
        if (synthesizedSin) {
          if (pickedSummaryNames.indexOf('罪孽') < 0) pickedSummaryNames.push('罪孽');
          enterCampPool(activeRun, []);
          bodyNote = synthesizedWorld
            ? '八曜归穹且七宗归渊！已依次合成隐藏终极祝福「世界」与「罪孽」——获得全部 8 彩卡与全流派 IV 阶，同时七原罪归还牌海化为永恒印记！'
            : '七宗归渊！已将七张原罪归还牌海并合成隐藏终极祝福「罪孽」，视为持续持有 7 张罪牌且局内免疫敌方一切罪牌技能！';
        }
        activeRun.screen = 'camp';
        const modsAfter = RE.compileMods(activeRun.relics, ownedSinIds(activeRun).length);
        const totalCapAfter = RE.MAX_LOADOUT + modsAfter.packCap;
        const overAfter = Math.max(0, activeRun.pack.length - totalCapAfter);
        if (overAfter > 0) {
          bodyNote += ' · 当前共 ' + activeRun.pack.length + ' 张牌（总上限 ' + totalCapAfter + ' 张），请先至少弃置 ' + overAfter + ' 张。';
        }
        const multiPicked = pickedSummaryNames.length > 1;
        activeRun.pendingNotice = activeRun.isTutorial
          ? null
          : {
              kind: 'win',
              title: (synthesizedWorld && synthesizedSin)
                ? '✦ 终极双重合成 · 「世界」与「罪孽」同时降临！'
                : synthesizedWorld
                  ? '✦ 终极合成 · 获得「世界」（全 8 彩卡 + 全流派 IV 阶）'
                  : synthesizedSin
                    ? '❖ 终极合成 · 获得「罪孽」（七宗归渊 · 免疫敌方罪牌技能）'
                    : multiPicked
                      ? ('✦ 星辰之愿 · 获得「' + pickedSummaryNames.join('」「') + '」')
                      : (r.icon + ' 获得「' + r.name + '」'),
              body: bodyNote
            };
        recordProgress(activeRun.act, activeRun.nodeIdx, false);
        evaluateRunMedals(activeRun, false);
        saveRun(activeRun);
        if (!synthesizedWorld && !synthesizedSin) playSfx('shrine_pick');
        const leadIcon = synthesizedSin ? relicIconSvg('original_sin') : synthesizedWorld ? relicIconSvg('the_world') : relicIconSvg(r.id);
        playTransition({
          kind: 'from_shrine',
          tone: 'shrine',
          silentSfx: true,
          iconSvg: leadIcon,
          kicker: (synthesizedWorld && synthesizedSin)
            ? 'MAJOR ARCANA XXI · ORIGINAL SIN VII'
            : synthesizedSin
              ? 'THE SEVEN DEADLY SINS · VII'
              : synthesizedWorld
                ? 'MAJOR ARCANA · XXI'
                : multiPicked ? 'STAR WISH ENGRAVED' : 'BLESSING ENGRAVED',
          title: (synthesizedWorld && synthesizedSin)
            ? '「世界」与「罪孽」已降临行囊'
            : synthesizedSin
              ? '「罪孽」已凝结于行囊'
              : synthesizedWorld ? '「世界」已降临行囊' : '祝福已刻入行囊',
          sub: '✦ ' + pickedSummaryNames.join(' · ') + '　→　前往 ' + nextNodeAfter.label + ' ' + nextNodeAfter.name,
          swapMs: 430, holdMs: 320, outMs: 480
        }, () => {
          view = 'camp';
          render();
          notifyPlaque();
        });
      };

      /* 进入下一个休整界面前，检查是否集齐全部 7 张原罪 → 播放「罪孽」仪式（若刚刚触发了「世界」，本仪式严格排在「世界」之后！） */
      if (canSynthesizeOriginalSin(activeRun)) {
        saveRun(activeRun);
        notifyPlaque();
        showSinCeremony(() => proceedToCamp(true));
        return;
      }
      proceedToCamp(false);
    };

    /* 检查是否刚刚集齐全部 8 种不同花色流派 → 立即奏响终极彩蛋「世界」合成仪式！ */
    if (canSynthesizeTheWorld(activeRun)) {
      saveRun(activeRun);
      notifyPlaque();
      showWorldCeremony(() => finalizeAfterPick(true));
      return;
    }
    finalizeAfterPick(false);
  }

  /* 发起当前节点的战斗 */
  function launchCurrentBattle() {
    const RE = window.RogueEngine;
    if (!activeRun || !bridge || !bridge.startBattle) return;
    const mods = RE.compileMods(activeRun.relics, ownedSinIds(activeRun).length);
    if (activeRun.campPhase === 'discard' || voluntaryDiscard) return;
    if (activeRun.loadout.length < 1 || activeRun.loadout.length > RE.MAX_LOADOUT) return;
    if (!mods.sinForbiddenCast && !activeRun.loadout.some((id) => id.indexOf('罪|') !== 0)) return;
    if (activeRun.pack.length > mods.packCap) return;

    const actObj = actOf(activeRun.act);
    const node = nodeOf(activeRun.act, activeRun.nodeIdx);
    if (node.type === 'reward') {
      playTransition({
        kind: 'to_shrine',
        tone: 'shrine',
        iconSvg: nodeIconSvg('reward'),
        kicker: 'REWARD SHRINE · ' + node.label,
        title: node.name + ' · 梦境馈赠',
        sub: '星辉启龛 · 三张唯一祝福即将显现',
        swapMs: 440, holdMs: 330, outMs: 490
      }, () => {
        activeRun.rewardChoices = activeRun.rewardChoices || rollRewardChoices(activeRun);
        activeRun.screen = 'reward';
        view = 'reward';
        saveRun(activeRun);
        render();
      });
      return;
    }

    if (node.type === 'workshop') {
      playTransition({
        kind: 'to_workshop',
        tone: 'workshop',
        iconSvg: nodeIconSvg('workshop'),
        kicker: 'DREAM WORKSHOP · ' + node.label,
        title: node.name + ' · 织梦工坊',
        sub: '祝福重铸 · 卡牌重洗 · 秘酿淬炼',
        swapMs: 440, holdMs: 330, outMs: 490
      }, () => {
        ensureWorkshopState(activeRun);
        wsTab = 'brew';
        wsPrevTabIdx = 0;
        wsBrewSel = [];
        wsBrewBusy = false;
        wsActionBusy = false;
        wsLastBar = [0, 0, 0, 0];
        wsBornRelicKey = '';
        wsNotice = '';
        activeRun.screen = 'workshop';
        view = 'workshop';
        saveRun(activeRun);
        render();
      });
      return;
    }

    const ladder = ['easy', 'normal', 'hard', 'nightmare'];
    const baseIdx = ladder.indexOf(node.ai || 'easy');
    const effAi = (node.type !== 'boss' && mods.enemyAiDown > 0 && baseIdx >= 0)
      ? ladder[Math.max(0, baseIdx - mods.enemyAiDown)]
      : (node.ai || 'easy');

    activeRun.pendingNotice = null;
    saveRun(activeRun);
    const tutTip = activeRun.isTutorial
      ? (activeRun.nodeIdx === 0
        ? '远征手牌上限高达 12 张，且牌包里的牌绝不会出现在对手手中。轻松赢下这局，就会带回全部手牌前往宝箱神龛！'
        : '留意对手名下的「敌方词条（⚡ 先声夺势）」与我方手牌下方的「已持祝福」！打赢精英时若行囊尚无彩卡，必掉 1 张彩卡保底并圆满结业！')
      : '';

    const nodeAffixes = affixesForNode(activeRun, activeRun.act, activeRun.nodeIdx);
    const battleOpts = {
      seed: (Date.now() & 0x7fffffff) || 1,
      act: activeRun.act,
      actName: actObj.name,
      nodeIdx: activeRun.nodeIdx,
      nodeType: node.type,
      nodeLabel: node.label,
      enemyName: node.name,
      enemyAi: node.ai,
      enemyRecipe: node.recipe,
      enemyAffixes: nodeAffixes,
      forceEnemySins: Array.isArray(activeRun.forceEnemySins) ? activeRun.forceEnemySins.slice() : null,
      difficulty: activeRun.difficulty || 'standard',
      isBoss: node.type === 'boss',
      isTutorial: !!activeRun.isTutorial,
      tutorialTip: tutTip,
      dealWindow: actObj.dealWindow,
      godsGlimpseActive: !!activeRun.godsGlimpseReady,
      spentRelics: spentRelicsOf(activeRun),
      loadoutIds: activeRun.loadout.slice(),
      packIds: activeRun.pack.slice(),
      relics: activeRun.relics.slice()
    };

    playTransition({
      kind: 'battle',
      tone: node.type === 'boss' ? 'boss' : node.type === 'elite' ? 'elite' : 'battle',
      iconSvg: nodeIconSvg(node.type),
      kicker: (activeRun.isTutorial ? 'TUTORIAL · ' : ('ACT ' + actObj.roman + ' · ')) + node.label + ' ' + NODE_FULL[node.type],
      title: node.name,
      sub: '难度：' + AI_LABEL[effAi] + ' · 补牌 ' + actObj.dealWindow + ' 回合',
      swapMs: 460, holdMs: node.type === 'boss' ? 370 : 330, outMs: 500
    }, () => {
      bridge.startBattle(battleOpts);
    });
  }

  /* 教学关顶部常驻导览横幅（清晰一步一步说明，且右上角随时可点「退出教学」） */
  function tutorialGuideHtml(run, stageKey, mustDrop) {
    if (!run || !run.isTutorial) return '';
    let stepTag = '教学 1 / 5';
    let title = '认识出战卡槽与「牌包 = 命条」';
    let body = '已为你配好 3 金 2 普教学起手牌！点击任意出战牌即可滑入下方 <b>牌包保险箱（上限 5 张）</b>：留在牌包里的牌绝不会出现在敌方手中；而且 <b>战败只会丢失出战手牌，只要牌包里还留有 ≥1 张火种就不会结束远征，可回营地重战</b>。试着滑 1 张入包，或直接点左侧「出战 T-1」打响第一战吧！';
    if (stageKey === 'reward') {
      stepTag = '教学 2 / 5';
      title = '宝箱神龛 · 花色流派与单卡刷新';
      body = '神龛可免费三选一，所有祝福 <b>全局唯一</b>，包含通用奇物与 <b>8 种花色的 I～IV 阶专属流派</b>（拿到 I 阶后才会逐阶解锁更高阶）。先试试点某张祝福卡右下角的 <b>「刷新 1/1」</b>，再挑 1 张收下进入织梦工坊吧！';
    } else if (stageKey === 'workshop') {
      stepTag = '教学 3 / 5';
      title = '织梦工坊 · 秘酿淬炼、重洗与重铸';
      body = '每幕第 4 站固定抵达 <b>织梦工坊</b>，拥有三大功能：<b>秘酿淬炼</b>（投入 2 张非彩卡，四色概率条对应 黑空 / 白普 / 金金 / 紫彩，还有机会触发双倍暴击）、<b>卡牌重洗</b>（同品质换花色）与 <b>祝福重铸</b>（流派祝福可整系同阶转职不断链）。随便试试手感，或直接点底部按钮前往 T-4！';
    } else if (stageKey === 'camp_discard') {
      stepTag = '教学 4 / 5';
      title = '休整第 ① 步：总牌数超上限时先弃牌';
      body = '离开工坊或战后，全部卡牌会统一汇入牌包（系统绝不代选）。当总牌数超出「5 出战 + 牌包上限」时，请先点选至少 <b>' + (mustDrop || 1) + '</b> 张牌打上朱砂「弃」印（也可点「标选最低点」），确认放回公共牌堆后再挑选出战手牌！';
    } else if (stageKey === 'camp_equip_final') {
      stepTag = '教学 5 / 5';
      title = '休整第 ② 步：敌方词条 & 0 彩精英保底';
      body = '看左侧 <b>巡夜教官</b> 卡片：强敌会携带随机 <b>敌方词条（如 ⚡ 先声夺势）</b>，进牌桌后词条会显示在敌方名下、我方祝福则显示在「我方手牌」下方；此外 <b>战胜精英时若行囊尚无彩卡，必掉 1 张随机彩卡保底</b>！挑好手牌点击 <b>「出战 T-4」</b> 赢下教官即可结业！';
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
    const mods = window.RogueEngine.compileMods(run.relics, ownedSinIds(run).length);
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

    return '<div class="rg-map-bar is-act-' + (run.isTutorial ? '1 is-tut-bar' : actObj.act) + (run.difficulty === 'hard' ? ' is-hard-run' : '') + '">'
      + '<div class="rg-map-head">'
      + '<div class="rg-map-title">'
      + '<span class="rg-act-crest" aria-hidden="true">' + (ACT_ICON_SVG[run.isTutorial ? 1 : actObj.act] || '') + '</span>'
      + '<div><span class="rg-kicker">' + (run.difficulty === 'hard' ? 'HARD · 7 ACTS · ' : '') + esc(actObj.en) + '</span>'
      + '<h2>' + (run.isTutorial ? esc(actObj.name) : ('第 ' + actObj.roman + ' 幕 · ' + esc(actObj.name))) + '</h2></div>'
      + '</div>'
      + '<div class="rg-map-meta">'
      + (run.difficulty === 'hard' ? '<span class="rg-meta-chip is-hard">困难 · 7 幕</span>' : '')
      + '<span class="rg-meta-chip">补牌 <b>' + actObj.dealWindow + '</b> 回合</span>'
      + '<span class="rg-meta-chip">手牌上限 <b>' + mods.handCap + '</b></span>'
      + '<span class="rg-meta-chip">卡包上限 <b>' + mods.packCap + '</b></span>'
      + (run.isTutorial ? '' : '<button type="button" class="dc-link-btn" id="rgBackTitleBtn">返回远征首页</button>')
      + '</div></div>'
      + '<div class="rg-nodes-track">' + trackParts.join('') + '</div>'
      + '</div>';
  }

  /* 祝福栏渲染：通用祝福正常展示；同一花色的多阶流派自动折叠合成为 1 枚带罗马阶位的专属徽章；已消耗完毕的一次性祝福自动灰化并标注「已生效」 */
  function relicsStripHtml(relicIds, runOrSpent) {
    const uniq = Array.from(new Set(relicIds || [])).filter((id) => !!RELIC_MAP[id]);
    if (!uniq.length) {
      return '<div class="rg-relics-empty">尚未获得梦境祝福（抵达宝箱节点即可三选一，含 8 花色 4 阶流派与破局奇物）</div>';
    }
    const spentArr = Array.isArray(runOrSpent)
      ? runOrSpent
      : (runOrSpent && typeof runOrSpent === 'object' ? spentRelicsOf(runOrSpent) : []);
    const spentSet = new Set(spentArr);
    const baseItems = [];
    const suitGroups = Object.create(null);
    const suitOrder = [];
    uniq.forEach((id) => {
      const r = RELIC_MAP[id];
      if (r.cat === 'suit') {
        if (!suitGroups[r.suit]) { suitGroups[r.suit] = []; suitOrder.push(r.suit); }
        suitGroups[r.suit].push(r);
      } else {
        baseItems.push(r);
      }
    });

    const suitHtml = suitOrder.map((sym) => {
      const list = suitGroups[sym].slice().sort((a, b) => a.tier - b.tier);
      const top = list[list.length - 1];
      const tip = list.map((x) => TIER_ROMAN[x.tier] + ' 阶 · ' + x.name + '：' + x.desc).join('\n');
      const ico = window.CardArt ? CardArt.miniIconSvg(sym) : esc(sym);
      return '<span class="rg-relic-pill is-suit s-' + top.suitKey + ' tier-' + top.tier + '" style="--suit-acc:' + top.suitAccent + '" title="' + esc(tip) + '">'
        + '<i class="rg-rp-ico" aria-hidden="true">' + ico + '</i>'
        + '<b>' + esc(top.suitLabel) + '</b>'
        + '<em class="rg-rp-tier">' + TIER_ROMAN[top.tier] + '</em>'
        + '</span>';
    }).join('');

    const baseHtml = baseItems.map((r) => {
      const isSpent = spentSet.has(r.id);
      const tip = r.desc + (isSpent ? '\n【本趟已生效完毕】' : '');
      return '<span class="rg-relic-pill is-' + (r.id === 'the_world' ? 'world' : r.id === 'original_sin' ? 'original-sin' : r.cat)
        + (r.isSinRelic ? ' is-sin-relic' : '')
        + (isSpent ? ' is-spent' : '')
        + '" title="' + esc(tip) + '">'
        + '<i class="rg-rp-ico" aria-hidden="true">' + relicIconSvg(r.id) + '</i><b>' + esc(r.name) + '</b>'
        + (isSpent
          ? '<em class="rg-rp-spent">已生效</em>'
          : (r.id === 'the_world' ? '<em class="rg-rp-tier">XXI</em>' : r.id === 'original_sin' ? '<em class="rg-rp-tier">VII</em>' : ''))
        + '</span>';
    }).join('');

    return '<div class="rg-relics-list">' + suitHtml + baseHtml + '</div>';
  }

  function renderTitle() {
    const saved = loadSave();
    const st = getStatsView();
    const savedDiff = (saved && saved.difficulty) || 'standard';
    const savedNode = saved ? nodeOf(saved.act, saved.nodeIdx, savedDiff) : null;
    const savedAct = saved ? actOf(saved.act, savedDiff) : null;
    const isHardPick = selectedDifficulty === 'hard';
    const previewActs = actsOfDiff(selectedDifficulty);

    const rulesData = [
      { no: '01', title: '64 张守恒牌堆', desc: '全牌堆共 64 张特殊牌（8 种花色 × 4「普卡」+ 3「金卡」+ 1「彩卡」）；开局自选 3 张「金卡」与 2 张「普卡」，战斗中特殊手牌上限为 12 张，留存在卡包中的牌不会进入牌堆或敌方手牌。' },
      { no: '02', title: '休整、卡包与战败重战', desc: '每战结束后剩余手牌全部入包；超出总上限（出战 5 张 + 卡包 5 张）时先弃置回牌堆，再选 1～5 张出战。战败时仅失去本场手牌，卡包仍有火种即可重新挑战，牌尽包空则本趟结束。' },
      { no: '03', title: '奖励神龛与织梦工坊', desc: '奖励节点从 3 张唯一祝福中挑选（每张祝福均可单独刷新，羁旅按 I → II → III → IV 阶顺序解锁）；工坊节点可进行「祝福重铸」、「卡牌重洗」与「秘酿淬炼」。' },
      { no: '04', title: '敌方词条与精英保底', desc: '各站敌人携带随机词条；赢下精英战可抽取随机战利品，若当时行囊尚无「彩卡」，本次必得 1 张随机「彩卡」。' },
      { no: '05', title: '困难模式与七原罪', desc: '困难远征共 7 幕 49 站，敌方拥有更多初始手牌与高危词条；首领与第 V 幕起的高阶敌人可抽取并打出 7 张「罪牌」（3 点、冷却 2 回合），赢下后占据行囊上限且默认封印无法打出，留存行囊可封锁敌方再次抽取。' }
    ];
    const rulesListHtml = rulesData.map((p, i) =>
      '<div class="rg-ledger-item">'
      + '<span class="rg-ledger-ico" aria-hidden="true">' + PILLAR_ICON_SVG[i % PILLAR_ICON_SVG.length] + '</span>'
      + '<div class="rg-ledger-copy"><div class="rg-ledger-top"><b>' + p.title + '</b><em>' + p.no + '</em></div><span>' + p.desc + '</span></div>'
      + '</div>'
    ).join('');

    const actHourglassSvg = '<svg class="rg-act-hg" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2.2h8M4 13.8h8M4.8 2.2v2.2c0 1.4 1.4 2.6 3.2 3.6 1.8-1 3.2-2.2 3.2-3.6V2.2M4.8 13.8v-2.2c0-1.4 1.4-2.6 3.2-3.6 1.8 1 3.2 2.2 3.2 3.6v2.2"/><path d="M6.4 12.2h3.2" stroke-width="1.3"/></svg>';
    const actsHtml = previewActs.map((a, idx) => {
      const miniNodes = a.nodes.map((n) =>
        '<span class="rg-mini-n is-' + n.type + '" title="' + esc(n.label + ' ' + NODE_FULL[n.type]) + '">' + nodeIconSvg(n.type) + '</span>'
      ).join('');
      return (idx > 0 ? '<span class="rg-act-bridge" aria-hidden="true"></span>' : '')
        + '<article class="rg-act-card is-act-' + a.act + '">'
        + '<div class="rg-act-card-top">'
        + '<span class="rg-act-emblem" aria-hidden="true">' + (ACT_ICON_SVG[a.act] || '') + '</span>'
        + '<span class="rg-act-deal" title="补牌窗口 ' + a.dealWindow + ' 回合">' + actHourglassSvg + '<b>' + a.dealWindow + '</b></span>'
        + '</div>'
        + '<span class="rg-act-roman">ACT ' + a.roman + '</span>'
        + '<strong>' + esc(a.name) + '</strong>'
        + '<p class="rg-act-tag">' + esc(a.tagline || '') + '</p>'
        + '<div class="rg-mini-trail">' + miniNodes + '</div>'
        + '</article>';
    }).join('');

    const diffSwitchHtml = '<div class="rg-diff-switch" role="tablist" aria-label="选择远征难度">'
      + '<button type="button" class="rg-diff-btn' + (!isHardPick ? ' is-on' : '') + '" data-diff-pick="standard" role="tab" aria-selected="' + (!isHardPick ? 'true' : 'false') + '">'
      + '<b>标准远征</b><span>适度敌方词条</span></button>'
      + '<button type="button" class="rg-diff-btn is-hard' + (isHardPick ? ' is-on' : '') + '" data-diff-pick="hard" role="tab" aria-selected="' + (isHardPick ? 'true' : 'false') + '">'
      + '<b>困难远征</b><span>更高的难度与更多敌方词条</span></button>'
      + '</div>';

    const actionHtml = saved
      ? '<div class="rg-save-bookmark">'
        + '<div class="rg-sb-head">'
        + '<span class="rg-sb-crest is-' + savedNode.type + '" aria-hidden="true">' + nodeIconSvg(savedNode.type) + '</span>'
        + '<div class="rg-sb-meta">'
        + '<span class="rg-save-tag">续行书签 · ' + (savedDiff === 'hard' ? '困难 7 幕存档' : '标准 4 幕存档') + '</span>'
        + '<strong>第 ' + savedAct.roman + ' 幕 · ' + esc(savedAct.name) + ' · ' + esc(savedNode.label) + '（' + esc(NODE_FULL[savedNode.type]) + '）</strong>'
        + '<small>行囊总计 ' + (saved.loadout.length + saved.pack.length) + ' 张牌 · 已持祝福 ' + saved.relics.length + ' 枚</small>'
        + '</div></div>'
        + '<div class="rg-save-btns">'
        + '<button type="button" class="dc-btn-primary rg-hero-btn" id="rgContinueBtn">继续远征 · ' + esc(savedNode.label) + ' →</button>'
        + '<button type="button" class="dc-btn-ghost" id="rgNewFromSaveBtn">开启' + (isHardPick ? '困难' : '标准') + '新局</button>'
        + '</div></div>'
      : '<div class="rg-title-cta">'
        + '<button type="button" class="dc-btn-primary rg-hero-btn' + (isHardPick ? ' is-hard-cta' : '') + '" id="rgStartBtn"><span>' + (isHardPick ? '开启困难远征（7 幕）' : '开启标准远征（4 幕）') + '</span><i aria-hidden="true">→</i></button>'
        + '<span class="rg-cta-note">自选 3 金 · 2 普启程</span>'
        + '</div>';

    const rulesBookSvg = '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H16v14.5H6.5A2.5 2.5 0 0 0 4 19V4.5z"/><path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H16"/></svg>';
    const codexStarSvg = '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.6l1.8 4.6L16.4 9l-4.6 1.8L10 15.4l-1.8-4.6L3.6 9l4.6-1.8L10 2.6z"/><path d="M15.4 13.4l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z"/></svg>';
    const vaultCrestSvg = '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8.2" r="4.8"/><path d="M7.2 12.2L5.8 18l4.2-2 4.2 2-1.4-5.8"/></svg>';
    const playTutSvg = '<svg viewBox="0 0 20 20" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M6.2 4.6a1 1 0 0 1 1.5-.86l8.1 4.9a1 1 0 0 1 0 1.72l-8.1 4.9A1 1 0 0 1 6.2 14.4V4.6z"/></svg>';

    /* 构建「勋章与卡背」收藏匣弹窗内容（方向 A 全模式卡背 + 方向 B 9 枚云同步勋章） */
    const ownedMedals = Array.isArray(st.medals) ? st.medals : [];
    const ownedBackCount = CARD_BACKS.filter((cb) => isCardBackUnlocked(cb.id, ownedMedals)).length;
    const pinnedMeta = st.pinnedMedal ? MEDAL_MAP[st.pinnedMedal] : null;
    const equippedBackMeta = CARD_BACK_MAP[st.cardBack || 'default'] || CARD_BACKS[0];

    const medalsGridHtml = MEDALS.map((m) => {
      const unlocked = ownedMedals.indexOf(m.id) >= 0;
      const isPinned = unlocked && st.pinnedMedal === m.id;
      const isHiddenSecret = !!m.secret && !unlocked;
      const backMeta = m.rewardBack ? CARD_BACK_MAP[m.rewardBack] : null;
      return '<article class="rg-vm-card is-' + m.tone + (unlocked ? ' is-unlocked' : ' is-locked') + (isPinned ? ' is-pinned' : '') + '">'
        + '<div class="rg-vm-crest" aria-hidden="true">'
        + (isHiddenSecret ? '<span class="rg-vm-q">?</span>' : m.svg)
        + '</div>'
        + '<div class="rg-vm-body">'
        + '<div class="rg-vm-top">'
        + '<strong>' + (isHiddenSecret ? '？？？' : esc(m.name)) + '</strong>'
        + '<span class="rg-vm-tag">' + (isHiddenSecret ? '隐秘勋章' : esc(m.catName)) + '</span>'
        + '</div>'
        + '<p>' + (isHiddenSecret ? '尚未观测的隐秘远征契机，达成后永久点亮。' : esc(m.cond)) + '</p>'
        + (backMeta && !isHiddenSecret
          ? '<span class="rg-vm-reward">✦ 附赠卡背：' + esc(backMeta.name) + '</span>'
          : '')
        + '</div>'
        + '<div class="rg-vm-foot">'
        + (unlocked
          ? ('<button type="button" class="rg-vm-act' + (isPinned ? ' is-on' : '') + '" data-pin-medal="' + esc(m.id) + '">'
            + (isPinned ? '✓ 已佩戴于牌匾' : '佩戴到顶部牌匾') + '</button>')
          : '<span class="rg-vm-lock-lbl">未点亮</span>')
        + '</div>'
        + '</article>';
    }).join('');

    const backsGridHtml = CARD_BACKS.map((cb) => {
      const unlocked = isCardBackUnlocked(cb.id, ownedMedals);
      const isEquipped = unlocked && (st.cardBack || 'default') === cb.id;
      const isHiddenSecret = !!cb.secret && !unlocked;
      const reqMedal = cb.unlockMedal ? MEDAL_MAP[cb.unlockMedal] : null;
      return '<article class="rg-vb-card' + (unlocked ? ' is-unlocked' : ' is-locked') + (isEquipped ? ' is-equipped' : '') + '">'
        + '<div class="rg-vb-stage">'
        + '<div class="rg-vb-preview is-cb-' + (isHiddenSecret ? 'secret-locked' : cb.id) + '" aria-hidden="true">'
        + (isHiddenSecret ? '<span>?</span>' : '')
        + '</div>'
        + (isEquipped ? '<span class="rg-vb-using-tag">使用中</span>' : '')
        + '</div>'
        + '<div class="rg-vb-info">'
        + '<span class="rg-vb-en">' + (isHiddenSecret ? 'SECRET ARCHIVE' : esc(cb.en)) + '</span>'
        + '<h4>' + (isHiddenSecret ? '？？？' : esc(cb.name)) + '</h4>'
        + '<p>' + (isHiddenSecret ? '触发隐秘远征契机后揭晓此款限定卡背。' : esc(cb.desc)) + '</p>'
        + '</div>'
        + '<div class="rg-vb-foot">'
        + (unlocked
          ? ('<button type="button" class="rg-vb-equip-btn' + (isEquipped ? ' is-on' : '') + '" data-equip-back="' + esc(cb.id) + '"' + (isEquipped ? ' disabled' : '') + '>'
            + (isEquipped ? '✓ 当前全模式使用中' : '装备此卡背') + '</button>')
          : ('<span class="rg-vb-req">' + (isHiddenSecret ? '隐秘条件解锁' : ('需勋章「' + esc(reqMedal ? reqMedal.name : '') + '」')) + '</span>'))
        + '</div>'
        + '</article>';
    }).join('');

    /* 构建祝福图鉴弹窗内容（直接读取 RELICS + SUIT_META；隐藏彩蛋「世界」「罪孽」仅在获得过 1 次后显现） */
    const baseByCat = (cat) => RELICS.filter((r) => r.cat === cat);
    const codexRuleList = baseByCat('rule');
    const codexBlessList = baseByCat('bless');
    const codexSupList = baseByCat('supply');
    const codexSuitList = RELICS.filter((r) => r.cat === 'suit');
    const showSecretWorld = !!st.worldUnlocked;
    const showSecretSin = !!st.sinUnlocked;
    const secretVisibleCount = (showSecretWorld ? 1 : 0) + (showSecretSin ? 1 : 0);
    const codexVisibleTotal = RELICS.length + secretVisibleCount;

    const renderBaseCodexCards = (list) => list.map((r) =>
      '<article class="rg-cx-item is-' + r.cat + (r.isSinRelic ? ' is-sin-relic' : '') + '">'
      + '<div class="rg-cx-ico" aria-hidden="true">' + relicIconSvg(r.id) + '</div>'
      + '<div class="rg-cx-body">'
      + '<div class="rg-cx-top"><b>' + esc(r.name) + '</b><span class="rg-cx-tag is-' + (r.isSinRelic ? 'sin' : r.cat) + '">' + esc(r.catName) + '</span>'
      + (r.weight && r.weight <= 0.15 ? '<span class="rg-cx-rare">稀有</span>' : '') + '</div>'
      + '<p>' + esc(r.desc) + '</p>'
      + '</div></article>'
    ).join('');

    const codexWorldHtml = secretVisibleCount > 0
      ? '<div class="rg-cx-sec rg-cx-world-sec" data-cx-sec="secret">'
        + '<div class="rg-cx-sec-head"><h4>隐藏彩蛋 · 终极合成祝福</h4></div>'
        + (showSecretWorld
          ? '<article class="rg-cx-item is-world">'
            + '<div class="rg-cx-ico" aria-hidden="true">' + relicIconSvg('the_world') + '</div>'
            + '<div class="rg-cx-body">'
            + '<div class="rg-cx-top"><b>' + esc(THE_WORLD_RELIC.name) + '</b><span class="rg-cx-tag is-world">大阿尔克那 XXI · 已解锁</span></div>'
            + '<p>' + esc(THE_WORLD_RELIC.desc) + '</p>'
            + '</div></article>'
          : '')
        + (showSecretSin
          ? '<article class="rg-cx-item is-original-sin">'
            + '<div class="rg-cx-ico" aria-hidden="true">' + relicIconSvg('original_sin') + '</div>'
            + '<div class="rg-cx-body">'
            + '<div class="rg-cx-top"><b>' + esc(ORIGINAL_SIN_RELIC.name) + '</b><span class="rg-cx-tag is-sin">原罪之冕 VII · 已解锁</span></div>'
            + '<p>' + esc(ORIGINAL_SIN_RELIC.desc) + '</p>'
            + '</div></article>'
          : '')
        + '</div>'
      : '';

    const codexSuitGroupsHtml = Object.keys(SUIT_META).map((sym) => {
      const sm = SUIT_META[sym];
      const tiers = codexSuitList.filter((r) => r.suit === sym).sort((a, b) => a.tier - b.tier);
      const ico = window.CardArt ? CardArt.miniIconSvg(sym) : esc(sym);
      const rows = tiers.map((t) =>
        '<div class="rg-cx-tier-row tier-' + t.tier + '">'
        + '<div class="rg-cx-tier-head">'
        + '<span class="rg-cx-tier-badge">' + TIER_ROMAN[t.tier] + ' 阶</span>'
        + '<strong>' + esc(t.name) + '</strong>'
        + '<span class="rg-cx-dots" aria-hidden="true">' + [1, 2, 3, 4].map((k) => '<i class="' + (k <= t.tier ? 'on' : '') + '"></i>').join('') + '</span>'
        + '</div>'
        + '<p>' + esc(t.desc) + '</p>'
        + '</div>'
      ).join('');
      return '<section class="rg-cx-suit-group" style="--suit-acc:' + sm.accent + '">'
        + '<div class="rg-cx-suit-head"><span class="rg-cx-suit-ico" aria-hidden="true">' + ico + '</span><h4>' + esc(sm.label) + '流派</h4><small>I → IV 逐阶解锁</small></div>'
        + '<div class="rg-cx-tier-list">' + rows + '</div>'
        + '</section>';
    }).join('');

    hostEl.innerHTML = '<div class="rg-title-wrap rg-screen-enter">'
      + '<section class="rg-title-hero">'
      + '<div class="rg-hero-main">'
      + '<div class="rg-hero-top-row">'
      + '<div class="rg-hero-eyebrow"><span class="rg-star-dot" aria-hidden="true">✦</span><span>DREAM EXPEDITION</span></div>'
      + '<div class="rg-hero-pills">'
      + '<button type="button" class="rg-tut-pill' + (st.runs === 0 ? ' is-fresh' : '') + '" id="rgTutStartBtn" title="4 站浓缩教学关，随时可退出，不影响正式存档">' + playTutSvg + '<span>新手教学</span></button>'
      + '<button type="button" class="rg-rules-pill rg-codex-pill" id="rgCodexOpenBtn" title="查看全部 ' + codexVisibleTotal + ' 项梦境祝福、奇物与羁旅之途说明">' + codexStarSvg + '<span>祝福图鉴</span></button>'
      + '<button type="button" class="rg-rules-pill" id="rgRulesOpenBtn" title="查看梦境远征规则">' + rulesBookSvg + '<span>远征规则</span></button>'
      + '</div>'
      + '</div>'
      + '<h1>梦境远征</h1>'
      + '<p class="rg-title-sub">' + (isHardPick ? '坠入不可视的深黯之梦' : '于幻梦中周游世界') + '</p>'
      + diffSwitchHtml
      + actionHtml
      + '<div class="rg-career-strip">'
      + '<div class="rg-stat-cell"><span>远征次数</span><b>' + st.runs + '</b></div>'
      + '<div class="rg-stat-cell"><span>' + (isHardPick ? '困难通关' : '标准通关') + '</span><b>' + (isHardPick ? st.hardClears : st.clears) + '</b></div>'
      + '<div class="rg-stat-cell"><span>' + (isHardPick ? '困难最远' : '标准最远') + '</span><b>' + esc(isHardPick ? st.hardBestLabel : st.bestLabel) + '</b></div>'
      + '</div>'
      + '</div>'
      + '<aside class="rg-hero-logo-stage">'
      + '<div class="rg-logo-halo" aria-hidden="true">'
      + '<span class="rg-logo-ring"></span>'
      + '<span class="rg-logo-emblem"></span>'
      + '</div>'
      + '<button type="button" class="rg-vault-hero-pill' + (ownedMedals.length > 0 ? ' has-earned' : '') + '" id="rgVaultOpenBtn" title="打开梦旅勋章匣与全模式幻梦卡背阁">'
      + '<span class="rg-vhp-back is-cb-' + esc(equippedBackMeta.id) + '" aria-hidden="true"></span>'
      + '<span class="rg-vhp-copy">'
      + '<span class="rg-vhp-top">' + vaultCrestSvg + '<b>勋章与卡背</b></span>'
      + '<small>勋章 ' + ownedMedals.length + '/' + MEDALS.length + ' · 卡背 ' + ownedBackCount + '/' + CARD_BACKS.length + '</small>'
      + '</span>'
      + '<span class="rg-vhp-arrow" aria-hidden="true">›</span>'
      + '</button>'
      + '</aside>'
      + '</section>'
      + '<section class="rg-atlas-sec">'
      + '<div class="rg-atlas-head"><span>' + (isHardPick ? 'HARD · SEVEN-ACT ODYSSEY' : 'FOUR-ACT VOYAGE') + '</span><h3>' + (isHardPick ? '深梦之径' : '巡梦航线') + '</h3></div>'
      + '<div class="rg-acts-atlas' + (isHardPick ? ' is-seven-acts' : '') + '">' + actsHtml + '</div>'
      + '</section>'
      + '<div class="rg-rules-modal" id="rgRulesModal" role="dialog" aria-modal="true" aria-labelledby="rgRulesTitle" hidden>'
      + '<div class="rg-rm-card">'
      + '<div class="rg-rm-head">'
      + '<div><span class="rg-kicker">EXPEDITION CODEX</span><h3 id="rgRulesTitle">梦境远征规则</h3></div>'
      + '<button type="button" class="rg-rm-close" id="rgRulesCloseBtn" aria-label="关闭规则">✕</button>'
      + '</div>'
      + '<div class="rg-ledger-list">' + rulesListHtml + '</div>'
      + '<div class="rg-rm-pace"><span>补牌节奏</span><b>标准 4 幕 5 / 6 / 7 / 8 回合 · 困难 7 幕后三幕 8 / 9 / 9 回合 · 全部祝福全局唯一</b></div>'
      + '<div class="rg-rm-foot"><button type="button" class="dc-btn-primary" id="rgRulesOkBtn">我知道了</button></div>'
      + '</div></div>'
      + '<div class="rg-rules-modal" id="rgCodexModal" role="dialog" aria-modal="true" aria-labelledby="rgCodexTitle" hidden>'
      + '<div class="rg-rm-card rg-cx-modal-card">'
      + '<div class="rg-rm-head">'
      + '<div><span class="rg-kicker">BLESSINGS ARCHIVE · 共 ' + codexVisibleTotal + ' 项</span><h3 id="rgCodexTitle">梦境祝福图鉴</h3></div>'
      + '<button type="button" class="rg-rm-close" id="rgCodexCloseBtn" aria-label="关闭祝福图鉴">✕</button>'
      + '</div>'
      + '<div class="rg-cx-tabs" id="rgCodexTabs" role="tablist">'
      + '<button type="button" class="rg-cx-tab is-on" data-cx-tab="all">全部 (' + codexVisibleTotal + ')</button>'
      + (secretVisibleCount > 0 ? '<button type="button" class="rg-cx-tab is-world-tab" data-cx-tab="secret">✦ 隐藏彩蛋 (' + secretVisibleCount + ')</button>' : '')
      + '<button type="button" class="rg-cx-tab" data-cx-tab="suit">羁旅之途 (' + codexSuitList.length + ')</button>'
      + '<button type="button" class="rg-cx-tab" data-cx-tab="rule">超越规则 (' + codexRuleList.length + ')</button>'
      + '<button type="button" class="rg-cx-tab" data-cx-tab="bless">梦境祝福 (' + codexBlessList.length + ')</button>'
      + '<button type="button" class="rg-cx-tab" data-cx-tab="supply">牌库补给 (' + codexSupList.length + ')</button>'
      + '</div>'
      + '<div class="rg-cx-scroll" id="rgCodexBody">'
      + codexWorldHtml
      + '<div class="rg-cx-sec" data-cx-sec="rule"><div class="rg-cx-sec-head"><h4>超越规则</h4></div><div class="rg-cx-grid">' + renderBaseCodexCards(codexRuleList) + '</div></div>'
      + '<div class="rg-cx-sec" data-cx-sec="bless"><div class="rg-cx-sec-head"><h4>梦境祝福</h4></div><div class="rg-cx-grid">' + renderBaseCodexCards(codexBlessList) + '</div></div>'
      + '<div class="rg-cx-sec" data-cx-sec="supply"><div class="rg-cx-sec-head"><h4>牌库补给与淬炼</h4></div><div class="rg-cx-grid">' + renderBaseCodexCards(codexSupList) + '</div></div>'
      + '<div class="rg-cx-sec" data-cx-sec="suit"><div class="rg-cx-sec-head"><h4>羁旅之途</h4></div><div class="rg-cx-suit-grid">' + codexSuitGroupsHtml + '</div></div>'
      + '</div>'
      + '<div class="rg-rm-foot"><button type="button" class="dc-btn-primary" id="rgCodexOkBtn">合上图鉴</button></div>'
      + '</div></div>'
      + '<div class="rg-rules-modal" id="rgVaultModal" role="dialog" aria-modal="true" aria-labelledby="rgVaultTitle" hidden>'
      + '<div class="rg-rm-card rg-vault-modal-card">'
      + '<div class="rg-rm-head">'
      + '<div><span class="rg-kicker">MEDALS &amp; CARD BACKS · 云端账号同步</span><h3 id="rgVaultTitle">梦旅勋章匣 · 幻梦卡背阁</h3></div>'
      + '<button type="button" class="rg-rm-close" id="rgVaultCloseBtn" aria-label="关闭勋章与卡背">✕</button>'
      + '</div>'
      + '<div class="rg-vault-summary">'
      + '<div class="rg-vs-chip"><span>已点亮勋章</span><b>' + ownedMedals.length + ' / ' + MEDALS.length + '</b></div>'
      + '<div class="rg-vs-chip"><span>牌匾佩戴</span><b>' + (pinnedMeta ? esc(pinnedMeta.name) : '未佩戴') + '</b></div>'
      + '<div class="rg-vs-chip"><span>当前卡背（全模式通用）</span><b>' + esc(equippedBackMeta.name) + '</b></div>'
      + '</div>'
      + '<div class="rg-cx-tabs rg-vault-tabs" id="rgVaultTabs" role="tablist">'
      + '<button type="button" class="rg-cx-tab' + (vaultTab === 'medals' ? ' is-on' : '') + '" data-vtab="medals" role="tab" aria-selected="' + (vaultTab === 'medals' ? 'true' : 'false') + '">梦旅勋章匣 (' + ownedMedals.length + '/' + MEDALS.length + ')</button>'
      + '<button type="button" class="rg-cx-tab' + (vaultTab === 'backs' ? ' is-on' : '') + '" data-vtab="backs" role="tab" aria-selected="' + (vaultTab === 'backs' ? 'true' : 'false') + '">幻梦卡背阁 (' + ownedBackCount + '/' + CARD_BACKS.length + ')</button>'
      + '</div>'
      + '<div class="rg-cx-scroll rg-vault-scroll" id="rgVaultBody">'
      + '<div class="rg-vm-grid" data-vsec="medals"' + (vaultTab === 'medals' ? '' : ' hidden') + '>' + medalsGridHtml + '</div>'
      + '<div class="rg-vb-wrap" data-vsec="backs"' + (vaultTab === 'backs' ? '' : ' hidden') + '>'
      + '<p class="rg-vb-note">✦ 装备后的幻梦卡背将在「经典段位」「角色茶桌」「梦境远征」三大模式中全局生效（噩梦局对手牌背保留暗蚀异化特效）。</p>'
      + '<div class="rg-vb-grid">' + backsGridHtml + '</div>'
      + '</div>'
      + '</div>'
      + '<div class="rg-rm-foot"><button type="button" class="dc-btn-primary" id="rgVaultOkBtn">收好收藏匣</button></div>'
      + '</div></div>'
      + '</div>';

    const bindModal = (modalId, openBtnId, closeBtnId, okBtnId) => {
      const m = hostEl.querySelector(modalId);
      const openM = () => {
        if (!m) return;
        m.hidden = false;
        requestAnimationFrame(() => m.classList.add('is-open'));
        playSfx('ui');
      };
      const closeM = () => {
        if (!m || m.hidden) return;
        m.classList.remove('is-open');
        setTimeout(() => { if (m && !m.classList.contains('is-open')) m.hidden = true; }, 180);
      };
      hostEl.querySelector(openBtnId)?.addEventListener('click', openM);
      hostEl.querySelector(closeBtnId)?.addEventListener('click', closeM);
      hostEl.querySelector(okBtnId)?.addEventListener('click', closeM);
      m?.addEventListener('click', (e) => { if (e.target === m) closeM(); });
    };
    bindModal('#rgRulesModal', '#rgRulesOpenBtn', '#rgRulesCloseBtn', '#rgRulesOkBtn');
    bindModal('#rgCodexModal', '#rgCodexOpenBtn', '#rgCodexCloseBtn', '#rgCodexOkBtn');
    bindModal('#rgVaultModal', '#rgVaultOpenBtn', '#rgVaultCloseBtn', '#rgVaultOkBtn');

    /* 困难模式七幕航线：支持鼠标按住左右拖动 + 滚轮横向滚动 */
    const hardAtlas = hostEl.querySelector('.rg-acts-atlas.is-seven-acts');
    if (hardAtlas) {
      let dragging = false, startX = 0, startLeft = 0;
      hardAtlas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.pointerType === 'touch') return;
        dragging = true;
        startX = e.clientX;
        startLeft = hardAtlas.scrollLeft;
        hardAtlas.classList.add('is-dragging');
        if (hardAtlas.setPointerCapture) { try { hardAtlas.setPointerCapture(e.pointerId); } catch (_) {} }
      });
      hardAtlas.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        hardAtlas.scrollLeft = startLeft - (e.clientX - startX);
      });
      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        hardAtlas.classList.remove('is-dragging');
        if (e && hardAtlas.releasePointerCapture) { try { hardAtlas.releasePointerCapture(e.pointerId); } catch (_) {} }
      };
      hardAtlas.addEventListener('pointerup', endDrag);
      hardAtlas.addEventListener('pointercancel', endDrag);
      hardAtlas.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && hardAtlas.scrollWidth > hardAtlas.clientWidth) {
          hardAtlas.scrollLeft += e.deltaY;
          e.preventDefault();
        }
      }, { passive: false });
    }

    /* 勋章匣 & 卡背阁交互 */
    const reopenVault = () => {
      const m = hostEl.querySelector('#rgVaultModal');
      if (!m) return;
      m.hidden = false;
      m.classList.add('is-open');
    };
    hostEl.querySelectorAll('#rgVaultTabs [data-vtab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const key = tab.getAttribute('data-vtab');
        if (!key || key === vaultTab) return;
        vaultTab = key;
        hostEl.querySelectorAll('#rgVaultTabs [data-vtab]').forEach((b) => {
          const on = b === tab;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        hostEl.querySelectorAll('#rgVaultBody [data-vsec]').forEach((sec) => {
          sec.hidden = sec.getAttribute('data-vsec') !== key;
        });
        playSfx('ui');
      });
    });
    hostEl.querySelectorAll('[data-pin-medal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.getAttribute('data-pin-medal');
        if (!pinMedal(mid)) return;
        playSfx('shrine_pick');
        openVaultOnNextTitle = true;
        renderTitle();
      });
    });
    hostEl.querySelectorAll('[data-equip-back]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bid = btn.getAttribute('data-equip-back');
        if (!equipCardBack(bid)) return;
        playSfx('shrine_pick');
        openVaultOnNextTitle = true;
        renderTitle();
      });
    });
    if (openVaultOnNextTitle) {
      openVaultOnNextTitle = false;
      reopenVault();
    }

    /* 祝福图鉴分类切换 */
    hostEl.querySelectorAll('#rgCodexTabs [data-cx-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const key = tab.getAttribute('data-cx-tab');
        hostEl.querySelectorAll('#rgCodexTabs [data-cx-tab]').forEach((b) => b.classList.toggle('is-on', b === tab));
        hostEl.querySelectorAll('#rgCodexBody [data-cx-sec]').forEach((sec) => {
          sec.hidden = key !== 'all' && sec.getAttribute('data-cx-sec') !== key;
        });
        const sc = hostEl.querySelector('#rgCodexBody');
        if (sc) sc.scrollTop = 0;
        playSfx('ui');
      });
    });

    hostEl.querySelectorAll('[data-diff-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = btn.getAttribute('data-diff-pick');
        if (d !== 'standard' && d !== 'hard') return;
        if (d === selectedDifficulty) return;
        selectedDifficulty = d;
        playSfx('ui');
        renderTitle();
      });
    });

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
    const allPicked = [].concat(draftSel['金'], draftSel['普']);
    const ready = draftSel['金'].length === 3 && draftSel['普'].length === 2;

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
        const qCls = q === '金' ? 'q-jin' : 'q-pu';
        const sk = m.title;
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
      + '<div><span class="rg-kicker">STARTING DECK · 构筑起始五牌</span><h2>挑选你的起始手牌（3 金 · 2 普）</h2></div>'
      + '<div class="rg-draft-head-btns">'
      + '<button type="button" class="dc-btn-ghost" id="rgDraftRand">随机配一套</button>'
      + '<button type="button" class="dc-btn-ghost" id="rgDraftClear">清空</button>'
      + '<button type="button" class="dc-link-btn" id="rgDraftCancel">返回</button>'
      + '</div></div>'
      + '<div class="rg-draft-bar">'
      + '<div class="rg-picked-slots">' + pickedSlots.join('') + '</div>'
      + '<button type="button" class="dc-btn-primary rg-launch-btn" id="rgDraftGo"' + (ready ? '' : ' disabled') + '>'
      + (ready ? '启程 · 步入第一幕 →' : '还需选满 3 金 2 普 (' + allPicked.length + '/5)')
      + '</button></div>'
      + rowOf('金', 3, '① 选择 3 张金卡（2 点主力 · 可同花色叠加）', '再次点击可叠加同花色（单花色上限 3 张），点上方已选槽可撤回')
      + rowOf('普', 2, '② 选择 2 张普卡（1 点零冷却润滑 · 可同花色叠加）', '零冷却灵活衔接')
      + '</div>';

    hostEl.querySelectorAll('[data-draft-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-draft-q');
        const t = btn.getAttribute('data-draft-t');
        const maxN = q === '金' ? 3 : 2;
        const arr = draftSel[q];
        let removed = false;
        if (arr.length >= maxN) {
          // 若点已选过的则撤掉 1 张，否则提示已满
          const revIdx = arr.map((x) => x.indexOf(t + '|' + q + '|') === 0).lastIndexOf(true);
          if (revIdx >= 0) { arr.splice(revIdx, 1); removed = true; }
          else return;
        } else {
          let k = 1;
          while (arr.indexOf(t + '|' + q + '|' + k) >= 0 && k <= RE.PER_TYPE[q]) k++;
          if (k <= RE.PER_TYPE[q]) arr.push(t + '|' + q + '|' + k);
        }
        playSfx(removed ? 'unpick' : 'pick');
        renderDraft();
      });
    });

    hostEl.querySelectorAll('[data-unpick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.getAttribute('data-cid');
        for (const q of ['金', '普']) {
          const i = draftSel[q].indexOf(cid);
          if (i >= 0) { draftSel[q].splice(i, 1); break; }
        }
        playSfx('unpick');
        renderDraft();
      });
    });

    hostEl.querySelector('#rgDraftRand')?.addEventListener('click', () => {
      const pool = RE.shuffle(RE.makePool64(), Math.random);
      draftSel = {
        '金': pool.filter((c) => c.q === '金').slice(0, 3).map((c) => c.id),
        '普': pool.filter((c) => c.q === '普').slice(0, 2).map((c) => c.id)
      };
      playSfx('deal');
      renderDraft();
    });
    hostEl.querySelector('#rgDraftClear')?.addEventListener('click', () => {
      draftSel = { '金': [], '普': [] };
      playSfx('unpick');
      renderDraft();
    });
    hostEl.querySelector('#rgDraftCancel')?.addEventListener('click', openTitle);
    hostEl.querySelector('#rgDraftGo')?.addEventListener('click', commitDraft);
  }

  function renderCamp() {
    const RE = window.RogueEngine;
    const run = activeRun;
    if (!run) { openTitle(); return; }
    const mods = RE.compileMods(run.relics, ownedSinIds(run).length);
    const brewMax = mods.wsBrewMax || 3;
    const cardMax = mods.wsCardMax || 5;
    const relicMax = mods.wsRelicMax || 1;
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

    // 计算祝福与敌方词条修正后的敌人预报
    const nodeAffixes = affixesForNode(run, run.act, run.nodeIdx);
    const hasAf = (k) => nodeAffixes.indexOf(k) >= 0;
    let effRecipe = (node.recipe || []).slice();
    if (!isBoss && mods.enemyHandMinus > 0 && effRecipe.length > 2) {
      effRecipe = effRecipe.slice(0, effRecipe.length - Math.min(mods.enemyHandMinus, effRecipe.length - 2));
    }
    if (hasAf('abyss_reinforce')) effRecipe.push('金');
    let effDealWin = actObj.dealWindow;
    if (hasAf('short_tide')) effDealWin = Math.max(3, effDealWin - 2);
    if (hasAf('long_mist')) effDealWin += 3;
    const campAffixHtml = nodeAffixes.length
      ? '<div class="rg-ec-affixes">'
        + '<span class="rg-ec-af-title">敌方词条（' + nodeAffixes.length + '）</span>'
        + '<div class="rg-ec-af-items">' + nodeAffixes.map((id) => {
            const a = AFFIX_MAP[id];
            if (!a) return '';
            return '<div class="rg-ec-af-item is-' + a.cat + '"><b>' + a.icon + ' ' + esc(a.name) + '</b><span>' + esc(a.desc) + '</span></div>';
          }).join('') + '</div></div>'
      : '';
    if (node.type === 'workshop') {
      playTransition({
        kind: 'to_workshop',
        tone: 'workshop',
        iconSvg: nodeIconSvg('workshop'),
        kicker: 'DREAM WORKSHOP · ' + node.label,
        title: node.name + ' · 织梦工坊',
        sub: '祝福重铸 · 卡牌重洗 · 秘酿淬炼',
        swapMs: 440, holdMs: 330, outMs: 490
      }, () => {
        ensureWorkshopState(activeRun);
        wsTab = 'brew';
        wsPrevTabIdx = 0;
        wsBrewSel = [];
        wsBrewBusy = false;
        wsActionBusy = false;
        wsLastBar = [0, 0, 0, 0];
        wsBornRelicKey = '';
        wsNotice = '';
        activeRun.screen = 'workshop';
        view = 'workshop';
        saveRun(activeRun);
        render();
      });
      return;
    }

    const ladder = ['easy', 'normal', 'hard', 'nightmare'];
    const baseIdx = ladder.indexOf(node.ai || 'easy');
    const effAi = (!isBoss && mods.enemyAiDown > 0 && baseIdx >= 0)
      ? ladder[Math.max(0, baseIdx - mods.enemyAiDown)]
      : (node.ai || 'easy');

    const packOver = run.pack.length > mods.packCap;
    const loadoutOver = run.loadout.length > RE.MAX_LOADOUT;
    const hasPlayableLoadout = mods.sinForbiddenCast || run.loadout.some((id) => id.indexOf('罪|') !== 0);
    const canLaunch = !inDiscard && run.loadout.length >= 1 && hasPlayableLoadout && !loadoutOver && !packOver;

    const noticeHtml = run.pendingNotice
      ? '<div class="rg-notice is-' + esc(run.pendingNotice.kind || 'info') + '">'
        + '<strong>' + esc(run.pendingNotice.title) + '</strong>'
        + '<span>' + esc(run.pendingNotice.body) + '</span></div>'
      : '';

    const launchBtnText = inDiscard
      ? (mustDrop > 0 ? ('请先弃置至少 ' + mustDrop + ' 张牌 →') : '请先完成或退出右侧弃牌')
      : canLaunch
        ? ('出战 ' + esc(node.label) + ' →')
        : packOver
          ? ('请再选 ' + (run.pack.length - mods.packCap) + ' 张出战，或点主动弃牌')
          : (run.loadout.length >= 1 && !hasPlayableLoadout)
            ? '出战手牌至少需含 1 张非罪牌'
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
        + '难度：' + (effAi !== node.ai ? ('<s>' + AI_LABEL[node.ai] + '</s> → ') : '') + AI_LABEL[effAi] + '</span>'
        + '</div>'
        + '<div class="rg-ec-head-row">'
        + '<span class="rg-ec-crest is-' + node.type + '" aria-hidden="true">' + nodeIconSvg(node.type) + '</span>'
        + '<h3>' + esc(node.name) + '</h3>'
        + '</div>'
        + '<div class="rg-ec-meta">'
        + '<div class="rg-ec-row"><span>敌方初始手牌（' + effRecipe.length + ' 张）</span><div class="rg-rec-list">' + recipeChipsHtml(effRecipe) + '</div></div>'
        + '<div class="rg-ec-row"><span>本局补牌窗口</span><b>' + effDealWin + ' 回合</b></div>'
        + (node.type === 'elite' ? '<div class="rg-ec-row"><span>精英胜后掉落</span><b>0 彩必掉彩 · 否则 15/80/5%</b></div>' : '')
        + (node.type === 'boss' ? '<div class="rg-ec-row"><span>首领说明</span><b>标准噩梦 AI（无透视）</b></div>' : '')
        + '</div>'
        + campAffixHtml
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
      + '<section class="rg-relics-box"><h4>已持梦境祝福（' + run.relics.length + '）</h4>' + relicsStripHtml(run.relics, run) + '</section>'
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
            playSfx('unpick');
          } else {
            discardSel.push(cid);
            lastToggledDropId = cid;
            playSfx('pick');
          }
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
        playSfx('ui');
        renderCamp();
      });

      hostEl.querySelector('#rgClearDropBtn')?.addEventListener('click', () => {
        if (isVanishingDiscard) return;
        discardSel = [];
        lastToggledDropId = '';
        playSfx('unpick');
        renderCamp();
      });

      hostEl.querySelector('#rgCancelDropBtn')?.addEventListener('click', () => {
        if (isVanishingDiscard) return;
        withCardFlip(() => {
          voluntaryDiscard = false;
          discardSel = [];
          playSfx('ui');
          renderCamp();
        });
      });

      hostEl.querySelector('#rgConfirmDiscardBtn')?.addEventListener('click', () => {
        if (isVanishingDiscard) return;
        const dropSet = new Set(discardSel);
        const kept = run.pack.filter((id) => !dropSet.has(id));
        if (kept.length < 1 || kept.length > totalCap) return;
        const droppedCount = run.pack.length - kept.length;
        const commitDrop = (alreadyPlayedSfx) => {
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
            if (!alreadyPlayedSfx) playSfx('discard');
            renderCamp();
          });
        };
        const markedEls = hostEl.querySelectorAll('.rg-card.is-drop-sel');
        if (markedEls && markedEls.length && typeof window.setTimeout === 'function') {
          isVanishingDiscard = true;
          markedEls.forEach((el) => el.classList.add('is-vanishing'));
          playSfx('discard');
          setTimeout(() => commitDrop(true), 230);
        } else {
          commitDrop(false);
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
            playSfx('unpick');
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
          playSfx('unpick');
          renderCamp();
        });
      });

      hostEl.querySelector('#rgAutoBestBtn')?.addEventListener('click', () => {
        withCardFlip(() => {
          const combined = sortCardIds(run.loadout.concat(run.pack));
          const ordered = mods.sinForbiddenCast
            ? combined
            : combined.filter((id) => id.indexOf('罪|') !== 0).concat(combined.filter((id) => id.indexOf('罪|') === 0));
          run.loadout = ordered.slice(0, RE.MAX_LOADOUT);
          run.pack = ordered.slice(RE.MAX_LOADOUT);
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
          playSfx('ui');
          renderCamp();
        });
      });
    }

    hostEl.querySelector('#rgLaunchBtn')?.addEventListener('click', launchCurrentBattle);
    hostEl.querySelector('#rgBackTitleBtn')?.addEventListener('click', () => (run.isTutorial ? exitTutorial() : openTitle()));
    hostEl.querySelectorAll('[data-exit-tutorial]').forEach((b) => b.addEventListener('click', exitTutorial));
  }

  function renderReward() {
    if (!hostEl) return;
    const run = activeRun;
    if (!run) { openTitle(); return; }
    const RE = window.RogueEngine;
    if (!run.rewardChoices || !run.rewardChoices.length) {
      run.rewardChoices = rollRewardChoices(run);
      saveRun(run);
    }
    const mods = RE.compileMods(run.relics);
    const maxRerolls = run.rewardMaxRerolls || mods.shrineRerolls || 1;
    if (!Array.isArray(run.rewardRerollsLeft) || run.rewardRerollsLeft.length !== run.rewardChoices.length) {
      run.rewardRerollsLeft = run.rewardChoices.map((_, i) =>
        (Array.isArray(run.rewardRerolled) && run.rewardRerolled[i]) ? 0 : maxRerolls
      );
    }
    if (!Array.isArray(run.rewardSeenThisShrine) || !run.rewardSeenThisShrine.length) {
      run.rewardSeenThisShrine = run.rewardChoices.slice();
    }
    if (!Array.isArray(run.shrinePickedIds)) run.shrinePickedIds = [];
    const picksLeft = typeof run.shrinePicksLeft === 'number' && run.shrinePicksLeft > 0 ? run.shrinePicksLeft : 1;
    const totalPicks = Math.max(picksLeft, run.shrineTotalPicks || 1);

    const blockedNow = new Set([].concat(
      run.relics || [],
      run.claimedRewards || [],
      run.rewardChoices || [],
      run.rewardSeenThisShrine || []
    ));
    const hasRerollCandidates = RELICS.some((r) => isRelicEligible(r, run, blockedNow));

    const refreshSvg = '<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.2 10a6.2 6.2 0 1 1-1.6-4.2"/><path d="M16.5 3.8v3.6h-3.6"/></svg>';
    const deckPeekSvg = '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="9.5" height="13" rx="1.8" transform="rotate(-7 8 11)"/><rect x="7.2" y="3.2" width="9.5" height="13" rx="1.8" transform="rotate(6 12 10)"/></svg>';
    const node = nodeOf(run.act, run.nodeIdx);
    const cardsHtml = run.rewardChoices.map((id, idx) => {
      const r = RELIC_MAP[id];
      if (!r) return '';
      const isPicked = run.shrinePickedIds.indexOf(id) >= 0;
      const leftReroll = Math.max(0, run.rewardRerollsLeft[idx] | 0);
      const canReroll = !isPicked && leftReroll > 0 && hasRerollCandidates;
      const flipCls = justRerolledSlot === idx ? ' is-reroll-flip' : '';
      const isSuit = r.cat === 'suit';
      const suitStyle = isSuit ? (' style="--suit-acc:' + r.suitAccent + '"') : '';
      const tierPipsHtml = isSuit
        ? '<div class="rg-rew-tiers" aria-label="' + esc(r.suitLabel) + ' 第 ' + r.tier + ' 阶（共 4 阶）">'
          + [1, 2, 3, 4].map((t) => '<i class="' + (t < r.tier ? 'is-past' : t === r.tier ? 'is-cur' : '') + '"></i>').join('')
          + '<span>' + (r.tier === 1 ? '流派启蒙' : r.tier === 4 ? '终极质变' : ('进阶 · ' + TIER_ROMAN[r.tier] + ' 阶')) + '</span>'
          + '</div>'
        : '';

      return '<article class="rg-rew-card is-' + r.cat + (r.isSinRelic ? ' is-sin-relic' : '') + (isSuit ? (' s-' + r.suitKey + ' tier-' + r.tier) : '') + (isPicked ? ' is-claimed' : '') + flipCls + '"' + suitStyle + ' data-relic="' + esc(r.id) + '" tabindex="' + (isPicked ? '-1' : '0') + '" aria-label="预览祝福：' + esc(r.name) + '（点击下方按钮确认收下）">'
        + '<span class="rg-rew-corner tl" aria-hidden="true"></span>'
        + '<span class="rg-rew-corner tr" aria-hidden="true"></span>'
        + '<span class="rg-rew-corner bl" aria-hidden="true"></span>'
        + '<span class="rg-rew-corner br" aria-hidden="true"></span>'
        + (isPicked ? '<span class="rg-rew-claimed-stamp">已收下</span>' : '')
        + '<div class="rg-rew-top">'
        + '<span class="rg-rew-cat">' + esc(r.catName) + '</span>'
        + '<span class="rg-rew-no">' + (isSuit ? TIER_ROMAN[r.tier] : ('0' + (idx + 1))) + '</span>'
        + '</div>'
        + '<div class="rg-rew-medallion">'
        + '<span class="rg-rew-halo" aria-hidden="true"></span>'
        + '<div class="rg-rew-ico" aria-hidden="true">' + relicIconSvg(r.id) + '</div>'
        + '</div>'
        + '<h3>' + esc(r.name) + '</h3>'
        + tierPipsHtml
        + '<p class="rg-rew-desc">' + formatShrineDesc(r.desc) + '</p>'
        + '<div class="rg-rew-actions">'
        + '<button type="button" class="rg-rew-pick-btn" data-pick-relic="' + esc(r.id) + '"' + (isPicked ? ' disabled' : '') + '>'
        + (isPicked ? '✓ 已收下' : '收下此祝福 →')
        + '</button>'
        + '<button type="button" class="rg-rew-reroll-btn' + (leftReroll <= 0 ? ' is-used' : '') + '" data-reroll="' + idx + '"' + (canReroll ? '' : ' disabled') + ' title="' + (isPicked ? '已收下不可刷新' : leftReroll <= 0 ? '本张祝福刷新次数已用完' : (hasRerollCandidates ? ('单独刷新此祝福（剩余 ' + leftReroll + '/' + maxRerolls + ' 次，绝不重复本次已见项）') : '暂无可替换的未见祝福')) + '">'
        + (isPicked ? '已锁定' : leftReroll <= 0 ? '✓ 已刷新' : (hasRerollCandidates ? (refreshSvg + '<span>刷新 ' + leftReroll + '/' + maxRerolls + '</span>') : '无可换项'))
        + '</button>'
        + '</div>'
        + '</article>';
    }).join('');
    justRerolledSlot = -1;

    /* 构建「查看当前行囊（手牌 + 牌包）」弹窗内容，方便玩家对照花色与品质精准挑祝福 */
    const ownedAllIds = sortCardIds(allOwnedIds(run));
    let dpCai = 0, dpJin = 0, dpPu = 0, dpSin = 0;
    const dpSuitCounts = countOwnedSuits(run);
    ownedAllIds.forEach((cid) => {
      const c = RE.cardFromId(cid);
      if (!c) return;
      if (c.sin || c.q === '罪') dpSin++;
      else if (c.q === '彩') dpCai++;
      else if (c.q === '金') dpJin++;
      else dpPu++;
    });
    const dpSuitStripHtml = Object.keys(SUIT_META).map((sym) => {
      const sm = SUIT_META[sym];
      const cnt = dpSuitCounts[sym] || 0;
      const ico = window.CardArt ? CardArt.miniIconSvg(sym) : esc(sym);
      return '<span class="rg-dp-suit' + (cnt > 0 ? ' has-any' : ' is-zero') + '" style="--suit-acc:' + sm.accent + '" title="' + esc(sm.label) + ' ' + cnt + ' 张">'
        + '<i aria-hidden="true">' + ico + '</i><b>' + esc(sm.label) + '</b><em>×' + cnt + '</em></span>';
    }).join('');
    const dpCardsHtml = ownedAllIds.length
      ? ownedAllIds.map((cid) => cardTileHtml(cid, 'disabled', 'is-no-flip')).join('')
      : '<div class="rg-zone-empty">当前行囊暂无卡牌</div>';

    const multiBannerHtml = totalPicks > 1
      ? '<div class="rg-shrine-bonus-bar"><strong>✦ 星辰之愿生效中！</strong><span>本座神龛共可挑选 <b>' + totalPicks + '</b> 项祝福（还可再选 <b>' + picksLeft + '</b> 项）</span></div>'
      : '';

    hostEl.innerHTML = '<div class="rg-reward-wrap">'
      + mapBarHtml(run)
      + (run.isTutorial ? tutorialGuideHtml(run, 'reward', 0) : '')
      + '<section class="rg-shrine-hero">'
      + '<div class="rg-shrine-art" aria-hidden="true"><img src="./img/rogue-shrine-banner.webp" alt="" loading="eager" decoding="async"></div>'
      + '<div class="rg-shrine-copy">'
      + '<span class="rg-kicker">REWARD SHRINE · ' + esc(node.label) + '</span>'
      + '<h2>' + esc(node.name) + ' · 梦境馈赠</h2>'
      + '<div class="rg-shrine-tools">'
      + '<button type="button" class="rg-deck-peek-pill" id="rgShrineDeckBtn" title="查看当前手牌与牌包中的全部卡牌，便于对照挑选祝福">'
      + deckPeekSvg + '<span>查看当前行囊</span><b>' + ownedAllIds.length + ' 张</b>'
      + '</button>'
      + '</div>'
      + '</div>'
      + '</section>'
      + multiBannerHtml
      + '<div class="rg-rew-grid">' + cardsHtml + '</div>'
      + '<section class="rg-relics-box"><h4>当前已持祝福与流派（' + run.relics.length + ' 枚）</h4>' + relicsStripHtml(run.relics, run) + '</section>'
      + '<div class="rg-rules-modal" id="rgDeckPeekModal" role="dialog" aria-modal="true" aria-labelledby="rgDeckPeekTitle" hidden>'
      + '<div class="rg-rm-card rg-dp-modal-card">'
      + '<div class="rg-rm-head">'
      + '<div><span class="rg-kicker">CURRENT DECK · 手牌 + 牌包</span><h3 id="rgDeckPeekTitle">当前行囊总览（共 ' + ownedAllIds.length + ' 张）</h3></div>'
      + '<button type="button" class="rg-rm-close" id="rgDeckPeekCloseBtn" aria-label="关闭行囊总览">✕</button>'
      + '</div>'
      + '<div class="rg-dp-meta">'
      + '<div class="rg-end-deck-counts">'
      + (dpCai ? '<span class="is-cai">彩 ×' + dpCai + '</span>' : '')
      + (dpJin ? '<span class="is-jin">金 ×' + dpJin + '</span>' : '')
      + (dpPu ? '<span class="is-pu">普 ×' + dpPu + '</span>' : '')
      + (dpSin ? '<span class="is-sin">罪 ×' + dpSin + '</span>' : '')
      + '</div>'
      + '<div class="rg-dp-suits">' + dpSuitStripHtml + '</div>'
      + '</div>'
      + '<div class="rg-cx-scroll rg-dp-scroll"><div class="rg-dp-cards">' + dpCardsHtml + '</div></div>'
      + '<div class="rg-rm-foot"><button type="button" class="dc-btn-primary" id="rgDeckPeekOkBtn">收起行囊</button></div>'
      + '</div></div>'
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
        if (btn.disabled) return;
        claimReward(btn.getAttribute('data-pick-relic'));
      });
    });
    /* 防误触：点击祝福卡本体仅切换选中边框发光高亮，必须点击「收下此祝福 →」按钮才会真正领取！ */
    const allRewardCards = hostEl.querySelectorAll('.rg-rew-card[data-relic]');
    allRewardCards.forEach((card) => {
      if (card.classList.contains('is-claimed')) return;
      const toggleFocus = () => {
        const wasFocused = card.classList.contains('is-focused');
        allRewardCards.forEach((c) => c.classList.remove('is-focused'));
        if (!wasFocused) card.classList.add('is-focused');
        playSfx('ui');
      };
      card.addEventListener('click', toggleFocus);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleFocus();
        }
      });
    });

    /* 行囊速览弹窗开关 */
    const dpModal = hostEl.querySelector('#rgDeckPeekModal');
    const openDp = () => {
      if (!dpModal) return;
      dpModal.hidden = false;
      requestAnimationFrame(() => dpModal.classList.add('is-open'));
      playSfx('ui');
    };
    const closeDp = () => {
      if (!dpModal || dpModal.hidden) return;
      dpModal.classList.remove('is-open');
      setTimeout(() => { if (dpModal && !dpModal.classList.contains('is-open')) dpModal.hidden = true; }, 180);
    };
    hostEl.querySelector('#rgShrineDeckBtn')?.addEventListener('click', openDp);
    hostEl.querySelector('#rgDeckPeekCloseBtn')?.addEventListener('click', closeDp);
    hostEl.querySelector('#rgDeckPeekOkBtn')?.addEventListener('click', closeDp);
    dpModal?.addEventListener('click', (e) => { if (e.target === dpModal) closeDp(); });

    hostEl.querySelector('#rgBackTitleBtn')?.addEventListener('click', () => (run.isTutorial ? exitTutorial() : openTitle()));
    hostEl.querySelectorAll('[data-exit-tutorial]').forEach((b) => b.addEventListener('click', exitTutorial));
  }

  function renderEnd(isVictory) {
    const run = activeRun;
    const st = loadStats();
    const RE = window.RogueEngine;
    const isTutEnd = !!(run && run.isTutorial);
    const isHardEnd = !!(run && !isTutEnd && run.difficulty === 'hard');
    const isStdWin = isVictory && !isTutEnd && !isHardEnd;
    const isHardWin = isVictory && isHardEnd;
    const node = run ? nodeOf(run.act, run.nodeIdx, run.difficulty) : { label: '—', name: '—' };

    // 整理终局行囊（彩 > 金 > 普）用于结算陈列展示
    const finalCardIds = run ? sortCardIds(allOwnedIds(run)) : [];
    let cntCai = 0, cntJin = 0, cntPu = 0;
    finalCardIds.forEach((id) => {
      const c = RE ? RE.cardFromId(id) : null;
      if (!c) return;
      if (c.q === '彩') cntCai++;
      else if (c.q === '金') cntJin++;
      else cntPu++;
    });

    const hasWorld = !!(run && Array.isArray(run.relics) && run.relics.indexOf('the_world') >= 0);
    const noLoss = !!(run && (run.battlesLost | 0) === 0);

    // 动态评定本趟旅途荣誉称号
    let honorTitle = '旅途手记';
    let epilogueQuote = '雾气暂歇，海风仍在灯塔之外吹拂。';
    if (isTutEnd) {
      honorTitle = '汐凪见习牌师';
      epilogueQuote = '「纸牌轻落之时，白日梦咖啡馆的第一杯手冲也刚好萃完。」';
    } else if (isHardWin) {
      honorTitle = hasWorld ? '世界观测者 · XXI' : noLoss ? '星海无伤行者' : '视界破晓者';
      epilogueQuote = '「穿过裂隙回廊与诺斯塔伽的灰烬双日，连星海彼岸的巨鲸亦为这场落牌颔首。」';
    } else if (isStdWin) {
      honorTitle = hasWorld ? '世界观测者 · XXI' : noLoss ? '无瑕巡梦人' : cntCai >= 4 ? '虹彩收藏家' : '彼岸归航者';
      epilogueQuote = '「从汐凪薄雾启程，越过霓虹港、辰海旧都与奥里亚银塔——终末之梦终归宁静。」';
    } else {
      honorTitle = '止步 · ' + node.label;
      epilogueQuote = '「余烬散入海雾，但牌海记得每一次落子；下一次入梦，星辉会更靠近你。」';
    }

    // 航线足迹印记条（标准 4 幕 / 困难 7 幕 / 教学 4 站）
    let trailHtml = '';
    if (run && isTutEnd) {
      const steps = TUTORIAL_ACT.nodes.map((n) =>
        '<div class="rg-end-act is-cleared">'
        + '<span class="rg-end-act-ico" aria-hidden="true">' + nodeIconSvg(n.type) + '</span>'
        + '<b>' + esc(n.label) + '</b><small>' + esc(n.name) + '</small>'
        + '</div>'
      ).join('');
      trailHtml = '<div class="rg-end-trail is-tut">' + steps + '</div>';
    } else if (run) {
      const actsList = actsOfDiff(run.difficulty || 'standard');
      const items = actsList.map((a) => {
        const cleared = isVictory || a.act < run.act;
        const paused = !isVictory && a.act === run.act;
        return '<div class="rg-end-act is-act-' + a.act + (cleared ? ' is-cleared' : paused ? ' is-paused' : ' is-future') + '">'
          + '<span class="rg-end-act-ico" aria-hidden="true">' + (ACT_ICON_SVG[a.act] || '') + '</span>'
          + '<b>ACT ' + a.roman + '</b>'
          + '<small>' + esc(a.name.split(' · ')[0]) + '</small>'
          + (cleared ? '<i class="rg-end-act-chk" aria-hidden="true">✓</i>' : paused ? '<i class="rg-end-act-chk is-stop" aria-hidden="true">✕</i>' : '')
          + '</div>';
      }).join('');
      trailHtml = '<div class="rg-end-trail' + (actsList.length > 4 ? ' is-seven' : '') + '">' + items + '</div>';
    }

    // 终局牌组陈列柜（展示带过终点线的真实牌组）
    const deckHtml = (run && finalCardIds.length)
      ? '<section class="rg-end-section">'
        + '<div class="rg-end-sec-head">'
        + '<h4>' + (isVictory ? '终局通关牌组' : '终局留存手牌') + '</h4>'
        + '<div class="rg-end-deck-counts">'
        + (cntCai ? '<span class="is-cai">彩 ×' + cntCai + '</span>' : '')
        + (cntJin ? '<span class="is-jin">金 ×' + cntJin + '</span>' : '')
        + (cntPu ? '<span class="is-pu">普 ×' + cntPu + '</span>' : '')
        + '</div></div>'
        + '<div class="rg-end-deck-strip">'
        + finalCardIds.map((id, i) => cardTileHtml(id, 'disabled style="animation-delay:' + (i * 42) + 'ms"', 'is-no-flip is-end-showcase')).join('')
        + '</div></section>'
      : '';

    // 铭刻祝福陈列
    const relicsBoxHtml = run
      ? '<section class="rg-end-section">'
        + '<div class="rg-end-sec-head">'
        + '<h4>本趟铭刻祝福与流派</h4>'
        + '<span class="rg-end-sec-meta">共 ' + run.relics.length + ' 枚</span>'
        + '</div>'
        + '<div class="rg-end-relics">' + relicsStripHtml(run.relics, run) + '</div>'
        + '</section>'
      : '';

    // 本趟新解锁的梦旅勋章与专属卡背展示架
    const newlyMedals = (run && Array.isArray(run.newlyUnlockedMedals))
      ? run.newlyUnlockedMedals.map((id) => MEDAL_MAP[id]).filter(Boolean)
      : [];
    const newlyUnlockedHtml = newlyMedals.length
      ? '<section class="rg-end-section rg-end-unlocks">'
        + '<div class="rg-end-sec-head">'
        + '<h4>✦ 本趟新解锁梦旅勋章与卡背</h4>'
        + '<button type="button" class="dc-link-btn" id="rgEndOpenVaultBtn">前往勋章与卡背阁 →</button>'
        + '</div>'
        + '<div class="rg-end-unlock-list">'
        + newlyMedals.map((m) => {
            const bm = m.rewardBack ? CARD_BACK_MAP[m.rewardBack] : null;
            return '<div class="rg-eu-chip is-' + m.tone + '">'
              + '<span class="rg-eu-ico" aria-hidden="true">' + m.svg + '</span>'
              + '<div><b>' + esc(m.name) + '</b><small>' + (bm ? ('解锁全模式卡背「' + esc(bm.name) + '」') : esc(m.cond)) + '</small></div>'
              + '</div>';
          }).join('')
        + '</div></section>'
      : '';

    // 通关后专属精美引导提示条
    let promptBannerHtml = '';
    if (isStdWin) {
      promptBannerHtml = '<div class="rg-end-prompt is-hard-invite">'
        + '<span class="rg-ep-ico" aria-hidden="true">✦</span>'
        + '<div class="rg-ep-copy">'
        + '<strong>进阶邀约 · 困难 7 幕远征已待你启程</strong>'
        + '<p>已记录标准通关第 <b>' + Math.max(1, st.clears) + '</b> 次！切换「困难远征」即可深入 <b>裂隙海峡、诺斯塔伽灰烬双日与星海深渊</b>，迎战更多初始手牌与高危多词条强敌。</p>'
        + '</div></div>';
    } else if (isHardWin) {
      promptBannerHtml = '<div class="rg-end-prompt is-apex">'
        + '<span class="rg-ep-ico" aria-hidden="true">♛</span>'
        + '<div class="rg-ep-copy">'
        + '<strong>最高荣耀 · 视界彼岸已刻入咖啡馆航志</strong>'
        + '<p>累计困难 7 幕通关第 <b>' + Math.max(1, st.hardClears) + '</b> 次' + (noLoss ? ' · 本趟达成 0 战败无伤奇迹！' : '！') + '欢迎随时尝试全新花色流派与织梦秘酿配方，重返星海。</p>'
        + '</div></div>';
    } else if (isTutEnd) {
      promptBannerHtml = '<div class="rg-end-prompt is-tut-next">'
        + '<span class="rg-ep-ico" aria-hidden="true">✦</span>'
        + '<div class="rg-ep-copy">'
        + '<strong>启程提示 · 准备开启第一趟正式远征</strong>'
        + '<p>教学关绝不占用正式存档。点下方即可自选 <b>3 金 · 2 普</b> 踏上标准 4 幕远征；熟悉节奏后，还可在首页挑战 7 幕「困难远征」~</p>'
        + '</div></div>';
    } else {
      promptBannerHtml = '<div class="rg-end-prompt is-defeat-tip">'
        + '<span class="rg-ep-ico" aria-hidden="true">🕯</span>'
        + '<div class="rg-ep-copy">'
        + '<strong>梦醒复盘贴士</strong>'
        + '<p>休整期尽量在牌包保险箱留存 <b>1～2 张火种</b> 防翻车；打赢精英战时若行囊尚无彩卡会触发 <b>0 彩必掉彩卡保底</b>，善用织梦工坊也能逆转牌力。</p>'
        + '</div></div>';
    }

    const modeCls = isTutEnd ? 'is-win is-tut-clear'
      : isHardWin ? 'is-win is-hard-clear'
      : isStdWin ? 'is-win is-std-clear'
      : ('is-lose' + (isHardEnd ? ' is-hard-lose' : ''));

    const sealChar = isTutEnd ? '畢' : isHardWin ? '穹' : isStdWin ? '圓' : '醒';
    const kickerTxt = isTutEnd ? 'TUTORIAL GRADUATION CERTIFICATE'
      : isHardWin ? 'HARD ODYSSEY · SEVEN-ACT CLEAR CERTIFICATE'
      : isStdWin ? 'DREAM EXPEDITION · FOUR-ACT CLEAR CERTIFICATE'
      : (isHardEnd ? 'HARD EXPEDITION · DREAM ENDED' : 'DREAM EXPEDITION · DREAM ENDED');
    const titleTxt = isTutEnd ? '远征教学 · 圆满结业'
      : isHardWin ? '困难远征 · 七幕全通'
      : isStdWin ? '梦境远征 · 四幕圆满'
      : '火种燃尽 · 梦醒时分';
    const subTxt = isTutEnd
      ? '你已完整掌握牌包火种、神龛流派、织梦工坊、两步休整与敌方词条的核心法则。'
      : isHardWin
        ? '跨越索格诺四境、裂隙海峡与诺斯塔伽灰烬双日，在星海深渊击破了「星海巨鲸·高维之眼」。'
        : isStdWin
          ? '跨越汐凪海雾、维洛利亚霓虹港、辰海旧都与奥里亚彼岸，击破了「终末守梦者」。'
          : ('出战手牌与卡包火种皆已耗尽，本趟旅途暂歇于 ' + esc(node.label) + ' · ' + esc(node.name) + '。');

    const dustHtml = isVictory
      ? '<div class="rg-end-stardust" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>'
      : '';

    const btnsHtml = isStdWin
      ? '<button type="button" class="dc-btn-ghost" id="rgEndTitleBtn">返回远征首页</button>'
        + '<button type="button" class="dc-btn-ghost" id="rgEndAgainBtn">再启标准远征</button>'
        + '<button type="button" class="dc-btn-primary rg-end-hard-cta" id="rgEndHardBtn">挑战困难 7 幕远征 →</button>'
      : '<button type="button" class="dc-btn-ghost" id="rgEndTitleBtn">返回远征首页</button>'
        + '<button type="button" class="dc-btn-primary' + (isHardWin ? ' rg-end-hard-cta' : '') + '" id="rgEndAgainBtn">'
        + (isTutEnd ? '开启正式远征 →' : isHardWin ? '再探困难 7 幕 →' : '重整旗鼓 · 再启远征 →')
        + '</button>';

    hostEl.innerHTML = '<div class="rg-end-wrap">'
      + '<article class="rg-end-card ' + modeCls + '">'
      + dustHtml
      + '<span class="rg-end-corner tl" aria-hidden="true"></span>'
      + '<span class="rg-end-corner tr" aria-hidden="true"></span>'
      + '<span class="rg-end-corner bl" aria-hidden="true"></span>'
      + '<span class="rg-end-corner br" aria-hidden="true"></span>'
      + '<header class="rg-end-head">'
      + '<div class="rg-end-medallion" aria-hidden="true">'
      + '<span class="rg-end-ring-outer"></span>'
      + '<span class="rg-end-ring-inner"></span>'
      + '<span class="rg-end-seal">' + sealChar + '</span>'
      + '</div>'
      + '<span class="rg-end-kicker">' + kickerTxt + '</span>'
      + '<h1>' + titleTxt + '</h1>'
      + '<div class="rg-end-honor-pill"><span>✦ 称号</span><b>' + esc(honorTitle) + '</b></div>'
      + '<p class="rg-end-sub">' + subTxt + '</p>'
      + '<blockquote class="rg-end-quote">' + epilogueQuote + '</blockquote>'
      + '</header>'
      + trailHtml
      + (run ? (
        '<div class="rg-end-stats">'
        + '<div class="rg-es-cell"><span>战胜场次</span><b>' + run.battlesWon + ' 胜</b><small>' + (noLoss ? '0 败无伤' : ('复燃 ' + run.battlesLost + ' 次')) + '</small></div>'
        + '<div class="rg-es-cell"><span>历经回合</span><b>' + run.totalRounds + '</b><small>总计落牌回合</small></div>'
        + '<div class="rg-es-cell"><span>终局行囊</span><b>' + finalCardIds.length + ' 张</b><small>' + (cntCai > 0 ? ('含 ' + cntCai + ' 张彩卡') : '无彩卡通关') + '</small></div>'
        + '<div class="rg-es-cell"><span>' + (isTutEnd ? '教学进度' : '最终进度') + '</span><b>' + (isTutEnd ? '4 / 4' : isVictory ? (isHardEnd ? '7-7 全通' : '4-7 全通') : esc(node.label)) + '</b><small>' + (isTutEnd ? '已圆满结业' : isHardEnd ? '困难七幕' : '标准四幕') + '</small></div>'
        + '</div>'
      ) : '')
      + deckHtml
      + relicsBoxHtml
      + newlyUnlockedHtml
      + promptBannerHtml
      + '<footer class="rg-end-btns">' + btnsHtml + '</footer>'
      + '</article></div>';

    if (isVictory) {
      playSfx(isHardWin ? 'world_claim' : 'brew_jackpot');
    }

    hostEl.querySelector('#rgEndTitleBtn')?.addEventListener('click', () => (isTutEnd ? exitTutorial() : openTitle()));
    hostEl.querySelector('#rgEndOpenVaultBtn')?.addEventListener('click', () => openTitle({ openVault: true, vaultTab: 'medals' }));
    hostEl.querySelector('#rgEndHardBtn')?.addEventListener('click', () => {
      selectedDifficulty = 'hard';
      startNewDraft();
    });
    hostEl.querySelector('#rgEndAgainBtn')?.addEventListener('click', () => {
      if (isTutEnd) {
        const realSave = loadSave();
        if (realSave && !window.confirm('你已有进行中的正式远征存档，开启新远征会覆盖它（点「返回远征首页」可继续原存档）。确定开启新远征吗？')) return;
        saveRun(null);
        activeRun = null;
        selectedDifficulty = 'standard';
      } else if (isStdWin) {
        selectedDifficulty = 'standard';
      }
      startNewDraft();
    });
  }

  /* ---------- 织梦工坊界面（方案 A 海畔虹吸秘酿氛围 + 方案 B 三标签清爽和纸工作台） ---------- */
  function cardShortName(cid) {
    const c = window.RogueEngine ? window.RogueEngine.cardFromId(cid) : null;
    if (!c) return String(cid || '');
    const m = window.CardArt ? CardArt.meta(c.type) : { title: c.type };
    return m.title + '·' + c.q;
  }

  function renderWorkshop(opts) {
    const run = activeRun;
    if (!run) { openTitle(); return; }
    const RE = window.RogueEngine;
    const ws = ensureWorkshopState(run);
    const node = nodeOf(run.act, run.nodeIdx);
    const mods = RE.compileMods(run.relics);
    const brewMax = mods.wsBrewMax || 3;
    const cardMax = mods.wsCardMax || 5;
    const relicMax = mods.wsRelicMax || 1;
    const totalCap = RE.MAX_LOADOUT + mods.packCap;
    const overCnt = Math.max(0, (run.pack || []).length - totalCap);
    const tabSwapCls = (opts && opts.tabSwap) ? ' is-tab-swap' : '';
    const brewJustFinished = !!(opts && opts.brewReveal);

    // 清理失效的秘酿已选卡 ID（排除彩卡与罪牌）
    wsBrewSel = wsBrewSel.filter((id) => (run.pack || []).indexOf(id) >= 0 && id.indexOf('|彩|') < 0 && id.indexOf('罪|') !== 0).slice(0, 2);

    const tabIcons = {
      brew: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 3h5M8.5 3v3.8L5 13.4A2.2 2.2 0 0 0 6.9 16.8h6.2A2.2 2.2 0 0 0 15 13.4l-3.5-6.6V3"/><path d="M6.6 12.2h6.8" opacity="0.7"/></svg>',
      card: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.2" y="4.5" width="9.2" height="12.5" rx="1.8"/><path d="M12.4 6.6h2.6a1.8 1.8 0 0 1 1.8 1.8v6.8a1.8 1.8 0 0 1-1.8 1.8h-4.6"/><path d="M14.2 3.2l1.8 1.6-1.8 1.6"/></svg>',
      relic: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.6l1.9 4.7 4.7 1.9-4.7 1.9-1.9 4.7-1.9-4.7-4.7-1.9 4.7-1.9L10 2.6z"/><circle cx="15.6" cy="4.4" r="1.1" fill="currentColor" stroke="none"/></svg>'
    };

    const siphonSvg = '<svg class="rg-ws-siphon-svg" viewBox="0 0 120 120" fill="none" aria-hidden="true">'
      + '<defs>'
      + '<radialGradient id="wsOrbGlow" cx="50%" cy="52%" r="50%"><stop offset="0%" stop-color="#f8d284" stop-opacity="0.92"/><stop offset="55%" stop-color="#d88f38" stop-opacity="0.48"/><stop offset="100%" stop-color="#b26824" stop-opacity="0"/></radialGradient>'
      + '<linearGradient id="wsBrass" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#e4be74"/><stop offset="50%" stop-color="#b8843c"/><stop offset="100%" stop-color="#8a5d24"/></linearGradient>'
      + '</defs>'
      + '<circle class="ws-aura" cx="60" cy="60" r="46" fill="url(#wsOrbGlow)"/>'
      + '<circle class="ws-ring-out" cx="60" cy="60" r="44" stroke="url(#wsBrass)" stroke-width="1.2" stroke-dasharray="3.5 4.5" opacity="0.72"/>'
      + '<path d="M36 96h48M42 96V76c0-6 4-10 10-10h16c6 0 10 4 10 10v20" stroke="url(#wsBrass)" stroke-width="2.1" stroke-linecap="round"/>'
      + '<path d="M47 22h26l-3.5 22c-.6 4.8-4.5 8.5-9.5 8.5s-8.9-3.7-9.5-8.5L47 22z" stroke="url(#wsBrass)" stroke-width="2" fill="rgba(255,248,232,0.22)"/>'
      + '<path class="ws-liq-top" d="M49.5 34h21l-1.5 9.5c-.5 3.6-3.7 6.3-9 6.3s-8.5-2.7-9-6.3L49.5 34z" fill="#c9802e" fill-opacity="0.58"/>'
      + '<circle cx="60" cy="72" r="15.5" stroke="url(#wsBrass)" stroke-width="2" fill="rgba(255,248,232,0.18)"/>'
      + '<path class="ws-liq-bot" d="M46 73.5c3-2 7-2 14 0s11 2 14 0a14.5 14.5 0 0 1-28 0z" fill="#e5a23e" fill-opacity="0.68"/>'
      + '<line x1="60" y1="48" x2="60" y2="82" stroke="url(#wsBrass)" stroke-width="1.8" stroke-linecap="round"/>'
      + '<circle class="ws-b1" cx="55" cy="40" r="2.1" fill="#fff2cf"/>'
      + '<circle class="ws-b2" cx="64" cy="36" r="1.5" fill="#fff2cf"/>'
      + '<circle class="ws-b3" cx="59" cy="27" r="1.8" fill="#fbe0a0"/>'
      + '<path class="ws-flame" d="M60 88c2.6 2.8 3.6 4.6 3.6 6.2a3.6 3.6 0 1 1-7.2 0c0-1.6 1-3.4 3.6-6.2z" fill="#e68932"/>'
      + '</svg>';

    let panelHtml = '';
    let targetBar = [0, 0, 0, 0];

    if (wsTab === 'brew') {
      const canOpenCrucible = (run.pack || []).length >= 3;
      const c1 = wsBrewSel[0] ? RE.cardFromId(wsBrewSel[0]) : null;
      const c2 = wsBrewSel[1] ? RE.cardFromId(wsBrewSel[1]) : null;
      const ready = !!(c1 && c2 && ws.brewLeft > 0 && canOpenCrucible && !wsBrewBusy);
      const pts = (c1 && c2) ? (c1.pts + c2.pts) : 0;
      const tbl = pts ? getEffectiveBrewTable(run, pts) : null;
      targetBar = tbl
        ? [Math.round(tbl.empty * 100), Math.round(tbl.pu * 100), Math.round(tbl.jin * 100), Math.round(tbl.cai * 100)]
        : [0, 0, 0, 0];
      const initBar = wsLastBar;

      const slotHtml = (idx, cid) => cid
        ? '<div class="rg-ws-slot is-filled is-side-' + (idx === 0 ? 'l' : 'r') + '">' + cardTileHtml(cid, 'data-ws-unbrew="' + idx + '"', 'is-brew-sel') + '<span class="rg-ws-slot-tag">点击取下</span></div>'
        : '<div class="rg-ws-slot is-empty is-side-' + (idx === 0 ? 'l' : 'r') + '"><i>' + (idx === 0 ? 'Ⅰ' : 'Ⅱ') + '</i><span>投入非彩卡</span></div>';

      /* 纯四色进度条（黑=空 / 白=普 / 金=金 / 紫=彩），零文字说明，放牌/换牌丝滑伸缩过渡 */
      const probBarHtml = '<div class="rg-ws-gauge' + (tbl ? ' is-active' : '') + '" id="rgWsGauge" role="img" aria-label="秘酿结果概率分布条">'
        + '<span class="rg-ws-gseg seg-empty" data-seg="0" style="width:' + initBar[0] + '%" title="空 ' + targetBar[0] + '%"></span>'
        + '<span class="rg-ws-gseg seg-pu" data-seg="1" style="width:' + initBar[1] + '%" title="普 ' + targetBar[1] + '%"></span>'
        + '<span class="rg-ws-gseg seg-jin" data-seg="2" style="width:' + initBar[2] + '%" title="金 ' + targetBar[2] + '%"></span>'
        + '<span class="rg-ws-gseg seg-cai" data-seg="3" style="width:' + initBar[3] + '%" title="彩 ' + targetBar[3] + '%"></span>'
        + '</div>';

      let lastBrewHtml = '';
      if (ws.lastBrew) {
        const lb = ws.lastBrew;
        const isEmpty = lb.outcome === 'empty';
        const resCls = isEmpty ? 'is-empty'
          : lb.bonus >= 2 ? 'is-miracle'
          : lb.bonus === 1 ? 'is-crit'
          : lb.outcome === '彩' ? 'is-cai'
          : lb.outcome === '金' ? 'is-jin' : 'is-pu';
        const titleTxt = isEmpty
          ? '烟尘逸散 · 炉中空空'
          : lb.bonus >= 2 ? ('✦ 传说奇迹！' + lb.outcome + '卡 ×3 降临！')
          : lb.bonus === 1 ? ('✦ 秘酿暴击！同品质 ' + lb.outcome + '卡 ×2！')
          : lb.outcome === '彩' ? '✦ 虹彩出炉！秘酿大成！'
          : lb.outcome === '金' ? '✦ 鎏金出炉！淬炼成功'
          : '✦ 普卡出炉 · 稳妥凝形';
        const subTxt = isEmpty
          ? ('投入的「' + cardShortName(lb.inputs[0]) + '」与「' + cardShortName(lb.inputs[1]) + '」已化作星尘归还牌海')
          : ('已收入行囊' + (lb.downgraded ? '（剩余池该品质已罄，已自动顺延保底补齐）' : ''));
        const resCardsHtml = isEmpty
          ? '<div class="rg-ws-smoke-pill">☁ 本次淬炼未凝成新牌</div>'
          : '<div class="rg-ws-res-cards">' + lb.cards.map((cid, i) => cardTileHtml(cid, 'disabled style="animation-delay:' + (i * 95) + 'ms"', 'is-no-flip' + (brewJustFinished ? ' is-ws-reveal' : ''))).join('') + '</div>';
        lastBrewHtml = '<div class="rg-ws-brew-result ' + resCls + (brewJustFinished ? ' is-fresh-pop' : '') + '">'
          + '<div class="rg-ws-br-head"><strong>' + esc(titleTxt) + '</strong><span>' + esc(subTxt) + '</span></div>'
          + resCardsHtml
          + '</div>';
      }

      /* 已投入原料槽的牌从下方牌垫移入上方槽位，保证同 data-cid 唯一节点，支持 FLIP 真飞牌过渡动画！ */
      const trayCardsHtml = (run.pack || []).filter((cid) => wsBrewSel.indexOf(cid) < 0).map((cid) => {
        const isCai = cid.indexOf('|彩|') >= 0;
        const isSinId = cid.indexOf('罪|') === 0;
        const isLocked = isCai || isSinId;
        const cantPick = isLocked || ws.brewLeft <= 0 || !canOpenCrucible || wsBrewBusy || wsBrewSel.length >= 2;
        return cardTileHtml(
          cid,
          (isLocked ? ('disabled title="' + (isSinId ? '罪牌不可投入秘酿炉' : '彩卡不可投入秘酿炉') + '"') : ('data-ws-brew-pick="1"' + (cantPick ? ' disabled' : ''))),
          isLocked ? 'is-ws-locked' : ''
        );
      }).join('');

      panelHtml = '<div class="rg-ws-panel is-brew' + tabSwapCls + '">'
        + '<div class="rg-ws-crucible-stage' + (wsBrewBusy ? ' is-brewing' : '') + '">'
        + '<div class="rg-ws-slots-row">'
        + slotHtml(0, wsBrewSel[0])
        + '<div class="rg-ws-siphon-core">' + siphonSvg + '<span class="rg-ws-core-lbl">' + (wsBrewBusy ? '秘酿沸腾中…' : '虹吸秘酿炉') + '</span></div>'
        + slotHtml(1, wsBrewSel[1])
        + '</div>'
        + probBarHtml
        + '<div class="rg-ws-brew-cta">'
        + (!canOpenCrucible ? '<span class="rg-ws-warn">⚠ 至少持有 3 张牌方可开炉（防止炉空断炊）</span>' : '')
        + '<button type="button" class="dc-btn-primary rg-ws-go-btn" id="rgWsBrewGoBtn"' + (ready ? '' : ' disabled') + '>'
        + (wsBrewBusy ? '正在萃取星尘…' : ws.brewLeft <= 0 ? ('本站秘酿次数已用完 (0/' + brewMax + ')') : (ready ? ('开启秘酿淬炼（剩余 ' + ws.brewLeft + '/' + brewMax + ' 次）') : '请先从下方行囊投入 2 张非彩卡'))
        + '</button>'
        + (wsBrewSel.length && !wsBrewBusy ? '<button type="button" class="dc-btn-ghost" id="rgWsBrewClearBtn">清空原料</button>' : '')
        + '</div>'
        + '</div>'
        + lastBrewHtml
        + '<div class="rg-ws-tray-box">'
        + '<div class="rg-ws-tray-head"><h4>行囊原料池（共 ' + (run.pack || []).length + ' 张 · 仅普/金可投入）</h4><small>点击卡牌装入或取出秘酿槽</small></div>'
        + '<div class="rg-cz-cards is-velvet-tray">' + (trayCardsHtml || '<div class="rg-empty-tip">行囊中暂无可投入卡牌</div>') + '</div>'
        + '</div>'
        + '</div>';
    } else if (wsTab === 'card') {
      const diffHtml = ws.lastCardLog
        ? '<div class="rg-ws-log-pill">✦ 最近重洗：<span>' + esc(cardShortName(ws.lastCardLog.fromId)) + '</span> <i>→</i> <b>' + esc(cardShortName(ws.lastCardLog.toId)) + '</b></div>'
        : '';
      const trayCardsHtml = (run.pack || []).map((cid) => {
        const isSinId = cid.indexOf('罪|') === 0;
        const isFresh = ws.lastCardId && ws.lastCardId === cid;
        return cardTileHtml(
          cid,
          isSinId
            ? 'disabled title="罪牌不可进行卡牌重洗"'
            : ('data-ws-reforge-card="1"' + (ws.cardLeft <= 0 || wsActionBusy ? ' disabled' : '')),
          isSinId ? 'is-ws-locked' : (isFresh ? 'is-ws-fresh' : '')
        );
      }).join('');
      panelHtml = '<div class="rg-ws-panel is-card' + tabSwapCls + '">'
        + '<div class="rg-ws-subhead">'
        + '<div><h3>同品质卡牌重洗</h3><p>点选任意卡牌放回 64 张牌海，立即换取 1 张<strong>同品质、不同花色</strong>的新牌；支持连续重洗同一张牌。</p></div>'
        + '<span class="rg-ws-charge' + (ws.cardLeft <= 0 ? ' is-empty' : '') + '">剩余 <b>' + ws.cardLeft + '</b> / ' + cardMax + ' 次</span>'
        + '</div>'
        + diffHtml
        + '<div class="rg-ws-tray-box">'
        + '<div class="rg-cz-cards is-velvet-tray">' + (trayCardsHtml || '<div class="rg-empty-tip">行囊中暂无卡牌</div>') + '</div>'
        + '</div>'
        + '</div>';
    } else {
      const uniqRelics = Array.from(new Set(run.relics || [])).filter((id) => !!RELIC_MAP[id]);
      const suitGroups = Object.create(null);
      const suitOrder = [];
      const baseList = [];
      uniqRelics.forEach((id) => {
        const r = RELIC_MAP[id];
        if (r.cat === 'suit') {
          if (!suitGroups[r.suit]) { suitGroups[r.suit] = []; suitOrder.push(r.suit); }
          suitGroups[r.suit].push(r);
        } else if (!r.instant) {
          baseList.push(r);
        }
      });

      const unownedSuitCnt = Object.keys(SUIT_META).filter((s) => suitTierOfRun(run, s) === 0).length;
      const suitCardsHtml = suitOrder.map((sym) => {
        const list = suitGroups[sym].slice().sort((a, b) => a.tier - b.tier);
        const top = list[list.length - 1];
        const ico = window.CardArt ? CardArt.miniIconSvg(sym) : esc(sym);
        const canDo = ws.relicLeft > 0 && unownedSuitCnt > 0 && !wsActionBusy;
        const tierRange = list.length > 1 ? ('I ~ ' + TIER_ROMAN[top.tier] + ' 阶 · 共 ' + list.length + ' 枚') : (TIER_ROMAN[top.tier] + ' 阶');
        const isBorn = wsBornRelicKey === ('suit:' + sym);
        return '<article class="rg-ws-rel-card is-suit' + (isBorn ? ' is-ws-rel-born' : '') + '" data-rel-card="suit:' + esc(sym) + '" style="--suit-acc:' + top.suitAccent + '">'
          + '<div class="rg-ws-rc-top"><span class="rg-ws-rc-ico">' + ico + '</span>'
          + '<div><span class="rg-ws-rc-tag">花色流派 · 整系转职</span><h4>' + esc(top.suitLabel) + '流派（' + tierRange + '）</h4></div></div>'
          + '<ul class="rg-ws-rc-tiers">' + list.map((x) => '<li><b>' + TIER_ROMAN[x.tier] + ' 阶 · ' + esc(x.name) + '</b><span>' + esc(x.desc) + '</span></li>').join('') + '</ul>'
          + '<button type="button" class="rg-ws-rc-btn" data-ws-reforge-relic="suit:' + esc(sym) + '"' + (canDo ? '' : ' disabled') + '>'
          + (ws.relicLeft <= 0 ? '本站重铸次数已用完' : unownedSuitCnt <= 0 ? '全 8 花色已满，无法转职' : '整系随机转职 →')
          + '</button>'
          + '</article>';
      }).join('');

      const wsSpentSet = new Set(spentRelicsOf(run));
      const baseCardsHtml = baseList.map((r) => {
        const isSecret = !!r.secret;
        const isSpent = wsSpentSet.has(r.id);
        const canDo = !isSecret && !isSpent && ws.relicLeft > 0 && !wsActionBusy;
        const isBorn = wsBornRelicKey === ('base:' + r.id);
        return '<article class="rg-ws-rel-card is-' + (r.id === 'the_world' ? 'world' : r.cat) + (isSpent ? ' is-spent' : '') + (isBorn ? ' is-ws-rel-born' : '') + '" data-rel-card="base:' + esc(r.id) + '">'
          + '<div class="rg-ws-rc-top"><span class="rg-ws-rc-ico">' + relicIconSvg(r.id) + '</span>'
          + '<div><span class="rg-ws-rc-tag">' + esc(r.catName) + (isSpent ? ' · 已生效' : '') + '</span><h4>' + esc(r.name) + '</h4></div></div>'
          + '<p class="rg-ws-rc-desc">' + esc(r.desc) + '</p>'
          + '<button type="button" class="rg-ws-rc-btn" data-ws-reforge-relic="base:' + esc(r.id) + '"' + (canDo ? '' : ' disabled') + '>'
          + (isSecret ? '至高彩蛋 · 不可重铸' : isSpent ? '已生效 · 不可重铸' : ws.relicLeft <= 0 ? '本站重铸次数已用完' : '随机重铸 →')
          + '</button>'
          + '</article>';
      }).join('');

      const logHtml = ws.lastRelicLog
        ? '<div class="rg-ws-rel-log">'
          + '<span class="rg-ws-rl-badge">✦ 重铸完成</span>'
          + '<strong>' + esc(ws.lastRelicLog.fromLabel) + ' <i>→</i> ' + esc(ws.lastRelicLog.toLabel) + '</strong>'
          + '<p>' + esc(ws.lastRelicLog.kind === 'suit' ? ('已整系继承：' + (ws.lastRelicLog.toNames || []).join(' / ')) : (ws.lastRelicLog.toDesc || '')) + '</p>'
          + '</div>'
        : '';

      panelHtml = '<div class="rg-ws-panel is-relic' + tabSwapCls + '">'
        + '<div class="rg-ws-subhead is-compact">'
        + '<h3>祝福重铸</h3>'
        + '<span class="rg-ws-charge' + (ws.relicLeft <= 0 ? ' is-empty' : '') + '">剩余 <b>' + ws.relicLeft + '</b> / ' + relicMax + ' 次</span>'
        + '</div>'
        + logHtml
        + (suitCardsHtml || baseCardsHtml
          ? '<div class="rg-ws-rel-grid">' + suitCardsHtml + baseCardsHtml + '</div>'
          : '<div class="rg-empty-tip rg-ws-empty-rel">当前尚未持有可重铸的常驻祝福或花色流派（即时补给卡不计入常驻祝福）。</div>')
        + '</div>';
    }

    const leaveHint = overCnt > 0
      ? ('当前行囊 ' + (run.pack || []).length + ' 张（超出上限 ' + totalCap + ' 张），离开工坊后将先进入弃牌流程')
      : ('当前行囊 ' + (run.pack || []).length + ' / ' + totalCap + ' 张，离开工坊后将直接挑选出战手牌');

    hostEl.innerHTML = '<div class="rg-ws-wrap">'
      + mapBarHtml(run)
      + (run.isTutorial ? tutorialGuideHtml(run, 'workshop', 0) : '')
      + '<section class="rg-ws-hero">'
      + '<div class="rg-ws-art" aria-hidden="true"><img src="./img/rogue-workshop-banner.webp" alt="" loading="eager" decoding="async"></div>'
      + '<div class="rg-ws-copy">'
      + '<span class="rg-kicker">DREAM WORKSHOP · ' + esc(node.label) + '</span>'
      + '<h2>' + esc(node.name) + ' · 织梦工坊</h2>'
      + '<div class="rg-ws-hero-chips">'
      + '<span>秘酿淬炼 <b>' + ws.brewLeft + '/' + brewMax + '</b></span>'
      + '<span>卡牌重洗 <b>' + ws.cardLeft + '/' + cardMax + '</b></span>'
      + '<span>祝福重铸 <b>' + ws.relicLeft + '/' + relicMax + '</b></span>'
      + (mods.wsHermesCai ? '<span class="is-hermes">🪽 赫尔墨斯 · 彩率 ×5</span>' : '')
      + '</div>'
      + '</div>'
      + '</section>'
      + (wsNotice ? '<div class="rg-ws-toast">' + esc(wsNotice) + '</div>' : '')
      + '<nav class="rg-ws-tabs" role="tablist" aria-label="织梦工坊功能切换">'
      + '<span class="rg-ws-tab-slider" id="rgWsTabSlider" aria-hidden="true" style="--tab-i:' + wsPrevTabIdx + '"></span>'
      + '<button type="button" class="rg-ws-tab' + (wsTab === 'brew' ? ' is-on' : '') + '" data-ws-tab="brew" role="tab" aria-selected="' + (wsTab === 'brew' ? 'true' : 'false') + '">' + tabIcons.brew + '<span>秘酿淬炼</span><em>' + ws.brewLeft + '/' + brewMax + '</em></button>'
      + '<button type="button" class="rg-ws-tab' + (wsTab === 'card' ? ' is-on' : '') + '" data-ws-tab="card" role="tab" aria-selected="' + (wsTab === 'card' ? 'true' : 'false') + '">' + tabIcons.card + '<span>卡牌重洗</span><em>' + ws.cardLeft + '/' + cardMax + '</em></button>'
      + '<button type="button" class="rg-ws-tab' + (wsTab === 'relic' ? ' is-on' : '') + '" data-ws-tab="relic" role="tab" aria-selected="' + (wsTab === 'relic' ? 'true' : 'false') + '">' + tabIcons.relic + '<span>祝福重铸</span><em>' + ws.relicLeft + '/' + relicMax + '</em></button>'
      + '</nav>'
      + panelHtml
      + '<footer class="rg-ws-foot">'
      + '<span class="rg-ws-foot-hint">' + esc(leaveHint) + '</span>'
      + '<button type="button" class="dc-btn-primary rg-ws-leave-btn" id="rgWsLeaveBtn"' + (wsBrewBusy || wsActionBusy ? ' disabled' : '') + '>离开织梦工坊 · 前往休整 →</button>'
      + '</footer>'
      + '</div>';

    ws.lastCardId = '';
    wsBornRelicKey = '';

    /* 顶部三标签选中框丝滑滑移过渡 */
    const curTabIdx = wsTab === 'card' ? 1 : wsTab === 'relic' ? 2 : 0;
    const tabSlider = hostEl.querySelector('#rgWsTabSlider');
    if (tabSlider) {
      if (wsPrevTabIdx !== curTabIdx && typeof requestAnimationFrame === 'function') {
        void tabSlider.offsetWidth;
        requestAnimationFrame(() => {
          tabSlider.style.setProperty('--tab-i', String(curTabIdx));
        });
      } else {
        tabSlider.style.setProperty('--tab-i', String(curTabIdx));
      }
    }
    wsPrevTabIdx = curTabIdx;

    /* 四色概率条液态丝滑伸缩（由上一次比例平滑滑翔至新比例） */
    if (wsTab === 'brew') {
      const gauge = hostEl.querySelector('#rgWsGauge');
      if (gauge) {
        const nextBar = targetBar.slice();
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            gauge.querySelectorAll('.rg-ws-gseg').forEach((seg) => {
              const si = Number(seg.getAttribute('data-seg'));
              if (si >= 0 && si < 4) seg.style.width = nextBar[si] + '%';
            });
          });
        } else {
          gauge.querySelectorAll('.rg-ws-gseg').forEach((seg) => {
            const si = Number(seg.getAttribute('data-seg'));
            if (si >= 0 && si < 4) seg.style.width = nextBar[si] + '%';
          });
        }
        wsLastBar = nextBar;
      }
    }

    // 标签切换（带面板柔滑淡入过渡）
    hostEl.querySelectorAll('[data-ws-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (wsBrewBusy || wsActionBusy) return;
        const next = btn.getAttribute('data-ws-tab');
        if (!next || next === wsTab) return;
        wsTab = next;
        wsNotice = '';
        playSfx('ui');
        renderWorkshop({ tabSwap: true });
      });
    });

    // Tab 1: 秘酿淬炼选卡 / 退槽 / 清空（全部接入 FLIP 真飞牌过渡动画）
    hostEl.querySelectorAll('[data-ws-brew-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (wsBrewBusy || wsActionBusy || ws.brewLeft <= 0) return;
        const cid = btn.getAttribute('data-cid');
        if (!cid || cid.indexOf('|彩|') >= 0 || wsBrewSel.length >= 2) return;
        withCardFlip(() => {
          wsBrewSel.push(cid);
          wsNotice = '';
          playSfx('pick');
          renderWorkshop();
        });
      });
    });

    hostEl.querySelectorAll('[data-ws-unbrew]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (wsBrewBusy || wsActionBusy) return;
        const slotIdx = Number(btn.getAttribute('data-ws-unbrew'));
        if (slotIdx >= 0 && slotIdx < wsBrewSel.length) {
          withCardFlip(() => {
            wsBrewSel.splice(slotIdx, 1);
            playSfx('unpick');
            renderWorkshop();
          });
        }
      });
    });

    hostEl.querySelector('#rgWsBrewClearBtn')?.addEventListener('click', () => {
      if (wsBrewBusy || wsActionBusy || !wsBrewSel.length) return;
      withCardFlip(() => {
        wsBrewSel = [];
        playSfx('unpick');
        renderWorkshop();
      });
    });

    hostEl.querySelector('#rgWsBrewGoBtn')?.addEventListener('click', () => {
      if (wsBrewBusy || wsActionBusy || wsBrewSel.length !== 2 || ws.brewLeft <= 0 || (run.pack || []).length <= 2) return;
      const in1 = wsBrewSel[0], in2 = wsBrewSel[1];
      wsBrewBusy = true;
      wsNotice = '';
      playSfx('brew_start');
      renderWorkshop();
      const delay = prefersReducedMotion() ? 40 : 820;
      setTimeout(() => {
        wsBrewBusy = false;
        const res = brewWorkshopCards(run, in1, in2, Math.random);
        wsBrewSel = [];
        if (!res.ok) {
          wsNotice = res.reason || '淬炼失败';
        } else {
          const r = res.result;
          if (r.outcome === 'empty') playSfx('brew_fizz');
          else if (r.bonus >= 1 || r.outcome === '彩') playSfx('brew_jackpot');
          else if (r.outcome === '金') playSfx('brew_gold');
          else playSfx('brew_ok');
        }
        saveRun(run);
        notifyPlaque();
        renderWorkshop({ brewReveal: true });
      }, delay);
    });

    // Tab 2: 卡牌同品质重洗（两拍 3D 翻背蓄能 → 翻面亮出新牌）
    hostEl.querySelectorAll('[data-ws-reforge-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (ws.cardLeft <= 0 || wsActionBusy || wsBrewBusy) return;
        const cid = btn.getAttribute('data-cid');
        wsActionBusy = true;
        btn.classList.add('is-ws-flip-out');
        playSfx('pick');
        const delay = prefersReducedMotion() ? 20 : 210;
        setTimeout(() => {
          wsActionBusy = false;
          const res = reforgeWorkshopCard(run, cid, Math.random);
          if (!res.ok) {
            wsNotice = res.reason || '无法重洗该牌';
            playSfx('ui');
          } else {
            wsNotice = '';
            wsBrewSel = wsBrewSel.filter((id) => id !== cid);
            playSfx('shrine_reroll');
            saveRun(run);
            notifyPlaque();
          }
          renderWorkshop();
        }, delay);
      });
    });

    // Tab 3: 祝福重铸（两拍光晕凝聚 → 璀璨新祝福浮现）
    hostEl.querySelectorAll('[data-ws-reforge-relic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (ws.relicLeft <= 0 || wsActionBusy || wsBrewBusy) return;
        const key = btn.getAttribute('data-ws-reforge-relic');
        const cardEl = btn.closest('.rg-ws-rel-card');
        wsActionBusy = true;
        if (cardEl) cardEl.classList.add('is-ws-rel-forging');
        playSfx('shrine_reroll');
        const delay = prefersReducedMotion() ? 20 : 320;
        setTimeout(() => {
          wsActionBusy = false;
          const res = reforgeWorkshopRelic(run, key, Math.random);
          if (!res.ok) {
            wsNotice = res.reason || '无法重铸该祝福';
            playSfx('ui');
          } else {
            wsNotice = '';
            wsBornRelicKey = res.log.kind === 'suit' ? ('suit:' + res.log.toSuit) : ('base:' + res.log.toId);
            playSfx('shrine_pick');
            saveRun(run);
            notifyPlaque();
          }
          renderWorkshop();
        }, delay);
      });
    });

    hostEl.querySelector('#rgWsLeaveBtn')?.addEventListener('click', leaveWorkshop);
    hostEl.querySelector('#rgBackTitleBtn')?.addEventListener('click', () => (run.isTutorial ? exitTutorial() : openTitle()));
    hostEl.querySelectorAll('[data-exit-tutorial]').forEach((b) => b.addEventListener('click', exitTutorial));
  }

  function render() {
    if (!hostEl) return;
    if (view === 'draft') {
      renderDraft();
      const dw = hostEl.querySelector('.rg-draft-wrap');
      if (dw) dw.classList.add('rg-draft-enter');
    } else if (view === 'camp') {
      renderCamp();
      const wrap = hostEl.querySelector('.rg-camp-wrap');
      if (wrap) wrap.classList.add('rg-camp-stagger');
    } else if (view === 'reward') {
      renderReward();
      const rw = hostEl.querySelector('.rg-reward-wrap');
      if (rw) rw.classList.add('rg-shrine-enter');
    } else if (view === 'workshop') {
      renderWorkshop();
      const ww = hostEl.querySelector('.rg-ws-wrap');
      if (ww) ww.classList.add('rg-ws-enter');
    } else if (view === 'victory') {
      renderEnd(true);
      const ew = hostEl.querySelector('.rg-end-wrap');
      if (ew) ew.classList.add('rg-end-enter');
    } else if (view === 'defeat') {
      renderEnd(false);
      const ew = hostEl.querySelector('.rg-end-wrap');
      if (ew) ew.classList.add('rg-end-enter');
    } else renderTitle();
  }

  /* 供 game.js 战后返回休整区/神龛/织梦工坊时自动匹配最贴合的转场文案与风格 */
  function postBattleTransitionSpec(outcome) {
    const run = activeRun;
    if (!run) return { kind: 'depart', tone: 'warm', title: '返回梦境远征', iconSvg: COMPASS_SVG };
    const node = nodeOf(run.act, run.nodeIdx);
    const actObj = actOf(run.act);
    if (run.screen === 'reward') {
      return {
        kind: 'to_shrine',
        tone: 'shrine',
        iconSvg: nodeIconSvg('reward'),
        kicker: 'REWARD SHRINE · ' + node.label,
        title: node.name + ' · 梦境馈赠',
        sub: '星辉启龛 · 三张唯一祝福即将浮现',
        swapMs: 440, holdMs: 330, outMs: 490
      };
    }
    if (run.screen === 'workshop') {
      return {
        kind: 'to_workshop',
        tone: 'workshop',
        iconSvg: nodeIconSvg('workshop'),
        kicker: 'DREAM WORKSHOP · ' + node.label,
        title: node.name + ' · 织梦工坊',
        sub: '秘酿淬炼 · 卡牌重洗 · 祝福重铸',
        swapMs: 440, holdMs: 330, outMs: 490
      };
    }
    if (run.screen === 'victory') {
      const isHardWin = run.difficulty === 'hard';
      return {
        kind: 'to_shrine',
        tone: 'shrine',
        iconSvg: nodeIconSvg('boss'),
        kicker: run.isTutorial ? 'TUTORIAL COMPLETE' : (isHardWin ? 'HARD EXPEDITION CLEARED' : 'EXPEDITION CLEARED'),
        title: run.isTutorial ? '远征教学 · 圆满结业' : (isHardWin ? '全七幕通关 · 视界彼岸' : '全四幕通关 · 梦境圆满'),
        sub: isHardWin ? '星海巨鲸·高维之眼已落幕' : '终末守梦者已落幕',
        swapMs: 460, holdMs: 380, outMs: 520
      };
    }
    if (run.screen === 'defeat') {
      return {
        kind: 'to_camp',
        tone: 'revive',
        iconSvg: RELIC_ICON_SVG.revive_shield,
        kicker: 'DREAM ENDED',
        title: '火种燃尽 · 梦醒时分',
        sub: '止步于 ' + node.label + ' ' + node.name,
        swapMs: 450, holdMs: 350, outMs: 500
      };
    }
    const isRevive = outcome === 'revive';
    return {
      kind: 'to_camp',
      tone: isRevive ? 'revive' : 'camp',
      iconSvg: isRevive ? RELIC_ICON_SVG.revive_shield : CAMP_LANTERN_SVG,
      kicker: isRevive ? 'EMBER REKINDLED' : ('CAMP · ' + actObj.name),
      title: isRevive ? '余烬重燃 · 重整旗鼓' : ('归营整备 · 前往 ' + node.label),
      sub: isRevive ? ('携卡包火种返回营地，准备再战 ' + node.label) : ('下一站：' + node.name + '（' + NODE_FULL[node.type] + '）'),
      swapMs: 440, holdMs: 320, outMs: 480
    };
  }

  return {
    ACTS, HARD_ACTS, TUTORIAL_ACT, RELICS, RELIC_MAP, THE_WORLD_RELIC, ORIGINAL_SIN_RELIC, ENEMY_AFFIXES, AFFIX_MAP, AI_LABEL, NODE_FULL, BREW_TABLE,
    MEDALS, MEDAL_MAP, CARD_BACKS, CARD_BACK_MAP,
    init, openTitle, continueSaved, startNewDraft, startTutorial, exitTutorial,
    isInTutorial, currentRun, currentView: () => view, playTransition, postBattleTransitionSpec,
    onBattleFinish, proceedAfterBattle, leaveWorkshop, claimReward,
    createWorkshopState, getEffectiveBrewTable, reforgeWorkshopRelic, reforgeWorkshopCard, brewWorkshopCards,
    canSynthesizeTheWorld, applyTheWorldSynthesis, ownedSinIds, unownedSinIds, canSynthesizeOriginalSin, applyOriginalSinSynthesis,
    hasFutureShrine, hasFutureWorkshop,
    totalActsOf, affixesForNode, rollNodeAffixes, affixesStripHtml, spentRelicsOf,
    loadSave, loadStats, getStatsView, actOf, nodeOf, relicsStripHtml, nodeIconSvg,
    unlockMedals, evaluateRunMedals, pinMedal, equipCardBack, applyCardBack, syncProgress, pushProgress, isCardBackUnlocked
  };
})();
