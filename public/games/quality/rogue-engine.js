/* ============================================================================
   幻梦牌 · 梦境远征独立规则引擎 (rogue-engine.js)
   ----------------------------------------------------------------------------
   · 严格与经典 engine.js 隔离，不修改经典引擎与经典段位任何一行代码
   · 64 张大牌池：8 花色 ×（4 普 + 3 金 + 1 彩），全局唯一 ID 严格守恒
   · 支持肉鸽专属规则：
     - 玩家手牌上限 12（+ 扩容祝福）
     - 卡包中的牌物理排除出本场敌人手牌与公共牌堆
     - 四幕补牌窗口递增：5 / 6 / 7 / 8 回合（☂ 仍可延长 5 回合）
     - 局内抽牌对称加权（普 1.0 / 金 1.25 / 彩 0.20，64 张严格守恒）
     - 完整支持 15 种基础奇物/祝福 + 8 花色 × 4 阶（32 种）流派衍生祝福
   ============================================================================ */
window.RogueEngine = (function () {
  'use strict';

  const TYPES = ['☕️', '🐋', '☀️', '🌙', '☘️', '༄', '🌈', '☂'];
  const SUIT_KEY_MAP = {
    coffee: '☕️',
    whale: '🐋',
    sun: '☀️',
    moon: '🌙',
    clover: '☘️',
    wind: '༄',
    rainbow: '🌈',
    rain: '☂'
  };
  const QUAL = { '普': 1, '金': 2, '彩': 3 };
  const CDL = { '普': 0, '金': 1, '彩': 2 };
  const QLIST = ['普', '金', '彩'];
  const PER_TYPE = { '普': 4, '金': 3, '彩': 1 }; // 8 × 8 = 64 张

  const BASE_HAND_CAP = 12;
  const BASE_PACK_CAP = 5;
  const MAX_LOADOUT = 5;
  const END_CAP = 100;

  /* 局内抽牌品质权重（保持 64 张守恒牌池不变，敌我双方完全对称）：
     普=1.0 / 金=1.25 / 彩=0.20 → 金卡略高于普卡，首关满 8 彩 55 余牌时单抽彩率约 3.0% */
  const DRAW_WEIGHT = { '普': 1.0, '金': 1.25, '彩': 0.20 };

  function makeRng(seed) {
    let s = (seed >>> 0) || 1;
    s = (s + 0x9e3779b9) >>> 0;
    s = (s ^ (s >>> 16)) >>> 0; s = Math.imul(s, 0x21f0aaad) >>> 0;
    s = (s ^ (s >>> 15)) >>> 0; s = Math.imul(s, 0x735a2d97) >>> 0;
    s = (s ^ (s >>> 15)) >>> 0;
    if (!s) s = 0x1a2b3c4d;
    const next = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    for (let i = 0; i < 4; i++) next();
    return next;
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function drawFromDeck(g) {
    const deck = g && g.deck;
    if (!deck || !deck.length) return null;
    let totalW = 0;
    for (let i = 0; i < deck.length; i++) {
      totalW += DRAW_WEIGHT[deck[i].q] || 1;
    }
    if (totalW <= 0) return deck.pop();
    let r = g.rng() * totalW;
    for (let i = deck.length - 1; i >= 0; i--) {
      r -= DRAW_WEIGHT[deck[i].q] || 1;
      if (r <= 0) return deck.splice(i, 1)[0];
    }
    return deck.pop();
  }

  /* 泉雨 III 阶专属：优先从剩余牌堆中抽取 1 张金卡或彩卡（若无金/彩则回退正常抽牌） */
  function drawQualityBoosted(g) {
    const deck = g && g.deck;
    if (!deck || !deck.length) return null;
    const hiIdx = [];
    let totalW = 0;
    for (let i = 0; i < deck.length; i++) {
      if (deck[i].q === '金' || deck[i].q === '彩') {
        const w = deck[i].q === '彩' ? 0.35 : 1.0;
        hiIdx.push({ i, w });
        totalW += w;
      }
    }
    if (!hiIdx.length) return drawFromDeck(g);
    let r = g.rng() * totalW;
    for (let k = hiIdx.length - 1; k >= 0; k--) {
      r -= hiIdx[k].w;
      if (r <= 0) return deck.splice(hiIdx[k].i, 1)[0];
    }
    return deck.splice(hiIdx[0].i, 1)[0];
  }

  /* 构造完整 64 张远征总牌池 */
  function makePool64() {
    const out = [];
    for (const t of TYPES) {
      for (const q of QLIST) {
        const n = PER_TYPE[q];
        for (let k = 1; k <= n; k++) {
          out.push({
            id: t + '|' + q + '|' + k,
            type: t, q, pts: QUAL[q], cdL: CDL[q],
            blank: false, seen: false, cdUntil: undefined
          });
        }
      }
    }
    return out;
  }

  function makeBlank() {
    return { id: 'BLANK', type: '', q: '空白', pts: 0, cdL: 0, blank: true, seen: false, cdUntil: undefined };
  }

  /* 解析 ID → 卡牌快照（用于存档恢复） */
  function cardFromId(id) {
    const parts = String(id || '').split('|');
    if (parts.length !== 3) return null;
    const [type, q, kStr] = parts;
    const k = Number(kStr);
    if (TYPES.indexOf(type) < 0 || !QUAL[q] || !Number.isInteger(k) || k < 1 || k > PER_TYPE[q]) return null;
    return { id, type, q, pts: QUAL[q], cdL: CDL[q], blank: false, seen: false, cdUntil: undefined };
  }

  /* 计算全部祝福叠加后的规则参数（含 8 花色最高已解锁阶位 0~4、织梦工坊奇物与隐藏彩蛋「世界」） */
  function compileMods(relicIds) {
    const ids = Array.isArray(relicIds) ? relicIds : [];
    const count = (k) => ids.filter((x) => x === k).length;
    const hasWorld = count('the_world') > 0;
    const suitTier = {};
    for (const t of TYPES) suitTier[t] = hasWorld ? 4 : 0;
    if (!hasWorld) {
      for (const id of ids) {
        const m = /^suit_([a-z]+)_([1-4])$/.exec(String(id || ''));
        if (m && SUIT_KEY_MAP[m[1]]) {
          const sym = SUIT_KEY_MAP[m[1]];
          const lv = Number(m[2]) | 0;
          if (lv > suitTier[sym]) suitTier[sym] = lv;
        }
      }
    }
    return {
      packCap: BASE_PACK_CAP + 2 * count('pack_plus_2'),
      handCap: BASE_HAND_CAP + 2 * count('hand_plus_2'),
      enemyHandMinus: count('enemy_hand_minus_1'),
      enemyAiDown: count('enemy_ai_down'),
      shrineRerolls: 1 + count('shrine_reroll_plus_1'),
      wsBrewMax: count('ws_brew_99') > 0 ? 99 : 3,
      wsHermesCai: count('ws_hermes_cai') > 0,
      wsCardMax: 5 + 5 * count('ws_card_plus_5'),
      wsRelicMax: 1 + count('ws_relic_plus_1'),
      hasWorld,
      goldFastCd: count('gold_fast_cd') > 0,
      caiFastCd: count('cai_cd_minus_1') > 0,
      firstRoundBonus: count('first_round_plus_1'),
      blankBonus: count('blank_plus_1'),
      peekCount: count('peek_two') * 2,
      reviveShield: count('revive_shield') > 0,
      suitTier
    };
  }

  const specOf = (hand) => hand.filter((c) => !c.blank);
  const sumPts = (arr) => arr.reduce((s, c) => s + c.pts, 0);
  const isPlayable = (c, round) => c.blank || c.cdUntil === undefined || round > c.cdUntil;
  const cdLeft = (c, round) => (isPlayable(c, round) ? 0 : c.cdUntil - round + 1);
  const playIdx = (hand, round) => hand.map((_, i) => i).filter((i) => isPlayable(hand[i], round));
  const playSpecials = (hand, round) => playIdx(hand, round).filter((i) => !hand[i].blank).length;
  const isCai = (c) => !!c && !c.blank && c.q === '彩';
  const hasCai = (arr, type) => arr.some((c) => isCai(c) && c.type === type);
  const isType = (c, type) => !!c && !c.blank && c.type === type;
  const countType = (arr, type) => arr.filter((c) => isType(c, type)).length;
  const partnerOf = (arr, c) => { for (const x of arr) if (x !== c) return x; return null; };

  /* 按配方从剩余牌池抽敌人初始手牌（严格守恒：指定品质不足时自动降级 彩→金→普） */
  function drawEnemyByRecipe(pool, recipe, rng) {
    const picked = [];
    const takeOne = (preferredQ) => {
      const order = preferredQ === '彩' ? ['彩', '金', '普'] : preferredQ === '金' ? ['金', '普', '彩'] : ['普', '金', '彩'];
      for (const q of order) {
        const cands = [];
        for (let i = 0; i < pool.length; i++) if (pool[i].q === q) cands.push(i);
        if (cands.length) {
          const idx = cands[Math.floor(rng() * cands.length)];
          return pool.splice(idx, 1)[0];
        }
      }
      return pool.length ? pool.pop() : null;
    };
    for (const q of recipe) {
      const c = takeOne(q);
      if (c) picked.push(c);
    }
    return picked;
  }

  /* 依据「微醺迷雾」祝福降级非首领敌人的 AI 难度 */
  function downgradeAi(ai, isBoss, steps) {
    if (isBoss || !steps) return ai;
    const ladder = ['easy', 'normal', 'hard', 'nightmare'];
    const idx = ladder.indexOf(ai);
    if (idx < 0) return ai;
    return ladder[Math.max(0, idx - steps)];
  }

  /* 创建一场肉鸽战斗状态（严格满足 64 张牌守恒：loadout ∩ pack ∩ aiHand ∩ deck = ∅） */
  function newBattle(opts) {
    const seed = ((opts && opts.seed) >>> 0) || ((Date.now() & 0x7fffffff) || 1);
    const rng = makeRng(seed);
    const mods = compileMods(opts.relics || []);
    const isBoss = !!opts.isBoss;
    const baseDealWindow = opts.dealWindow || 5;

    const full64 = makePool64();
    const byId = Object.create(null);
    full64.forEach((c) => { byId[c.id] = c; });

    const usedIds = new Set();
    const meHand = [makeBlank()];
    for (const id of (opts.loadoutIds || [])) {
      if (byId[id] && !usedIds.has(id)) {
        usedIds.add(id);
        meHand.push(byId[id]);
      }
    }
    const packCards = [];
    for (const id of (opts.packIds || [])) {
      if (byId[id] && !usedIds.has(id)) {
        usedIds.add(id);
        packCards.push(byId[id]);
      }
    }

    // 敌方随机词条集合
    const enemyAffixes = Array.isArray(opts.enemyAffixes) ? opts.enemyAffixes.slice() : [];
    const affixSet = new Set(enemyAffixes);
    const hasAffix = (k) => affixSet.has(k);

    // 补牌窗口：基础 + 词条修正（急促潮汐 -2 / 漫长雾夜 +3）+ 朝晖 IV「不息白昼」+3
    const sunHasStart = mods.suitTier['☀️'] >= 4 && specOf(meHand).some((c) => c.type === '☀️');
    let dealWindow = baseDealWindow;
    if (hasAffix('short_tide')) dealWindow = Math.max(3, dealWindow - 2);
    if (hasAffix('long_mist')) dealWindow += 3;
    if (sunHasStart) dealWindow += 3;

    // 剩余可用牌池（严格排除玩家出战牌 + 卡包牌！）
    const remaining = full64.filter((c) => !usedIds.has(c.id));
    shuffle(remaining, rng);

    // 敌人初始手牌配方（若拥有「梦境威压」祝福且非首领，初始手牌数量 -1，最少保留 2 张；若有「渊海增援」词条则多抓 1 金卡）
    let recipe = Array.isArray(opts.enemyRecipe) ? opts.enemyRecipe.slice() : ['普', '普', '普', '普'];
    if (!isBoss && mods.enemyHandMinus > 0 && recipe.length > 2) {
      const cut = Math.min(mods.enemyHandMinus, recipe.length - 2);
      recipe = recipe.slice(0, recipe.length - cut);
    }
    if (hasAffix('abyss_reinforce')) {
      recipe.push('金');
    }

    const aiCards = drawEnemyByRecipe(remaining, recipe, rng);
    const aiHand = [makeBlank()].concat(aiCards);

    // 洞察镜片祝福：开局自动优先透视敌方点数（费用）最高的 N 张初始手牌（同点随机）
    if (mods.peekCount > 0 && aiCards.length > 0) {
      const peekPool = aiCards.slice();
      shuffle(peekPool, rng);
      peekPool.sort((a, b) => b.pts - a.pts);
      for (let i = 0; i < Math.min(mods.peekCount, peekPool.length); i++) {
        peekPool[i].seen = true;
      }
    }

    // 本场战斗的可见牌主表仅包含进入战斗的牌（排除卡包），保证 AI 采样也绝不会“幻想”出卡包里的牌！
    const battleMaster = full64.filter((c) => packCards.indexOf(c) < 0);
    const effectiveAi = downgradeAi(opts.enemyAi || 'easy', isBoss, mods.enemyAiDown);

    const g = {
      _mode: 'rogue',
      _rogue: {
        act: opts.act || 1,
        actName: opts.actName || '',
        nodeIdx: opts.nodeIdx || 0,
        nodeType: opts.nodeType || 'battle',
        nodeLabel: opts.nodeLabel || '1-1',
        enemyName: opts.enemyName || '雾港牌客',
        enemyAi: effectiveAi,
        baseAi: opts.enemyAi || 'easy',
        isBoss,
        isTutorial: !!opts.isTutorial,
        tutorialTip: opts.tutorialTip || '',
        difficulty: opts.difficulty || 'standard',
        enemyAffixes,
        hideKnown: hasAffix('mist_veil'),
        mods,
        relics: (opts.relics || []).slice(),
        packIds: packCards.map((c) => c.id),
        handCap: mods.handCap,
        aiHandCap: 12,
        dealWindow,
        bState: {
          nextRoundBonusMe: 0,
          coffeePairKeepUsed: 0,
          rainForceTieUsed: 0,
          rainExtendUsed: 0,
          rainbowSaveUsed: 0,
          moonGoldDropUsed: 0,
          aiIronGuardUsed: 0,
          sunDealExtended: sunHasStart
        }
      },
      rng,
      master: battleMaster,
      deck: remaining,
      airy: makeRng((seed ^ 0x5bf03635) >>> 0),
      me: { hand: meHand },
      ai: { hand: aiHand },
      round: 0,
      phase: 'select',
      slots: { me: [], ai: [] },
      logs: [],
      blocks: [],
      over: false,
      winner: null,
      reason: '',
      tieStreak: 0,
      hist: [],
      t0: Date.now(),
      seed,
      dealUntil: dealWindow,
      pending: null,
      pstat: { n: 0, totSum: 0 },
      stats: { ties: 0, discards: 0, aiDiscards: 0, skills: {} },
      level: effectiveAi
    };
    return g;
  }

  function endGame(g, winner, reason) {
    g.over = true;
    g.phase = 'over';
    g.winner = winner;
    g.reason = reason;
    return g;
  }

  /* 肉鸽进入下一回合：
     第 1 回合保持玩家精确自选的初始手牌与敌人精确配方手牌，不额外加摸；
     从第 2 回合起至 dealUntil 回合双方每回合各从公共牌堆对称加权补 1 张。 */
  function nextRound(g) {
    if (g.over) return g;
    if (g.round >= END_CAP) {
      const m = sumPts(specOf(g.me.hand)), a = sumPts(specOf(g.ai.hand));
      return endGame(g, m > a ? 'me' : a > m ? 'ai' : 'draw',
        '安全网：' + END_CAP + ' 回合后按手牌特殊牌总点数裁决（' + m + ' : ' + a + '）');
    }
    g.round++;
    g.slots = { me: [], ai: [] };
    g.phase = 'select';
    g.pending = null;

    if (g.round >= 2 && g.round <= g.dealUntil) {
      const mc = drawFromDeck(g);
      if (mc) g.me.hand.push(mc);
      const ac = drawFromDeck(g);
      if (ac) g.ai.hand.push(ac);
    }

    // 朝晖 IV「不息白昼」：若中途摸到 ☀️ 牌且尚未延长过补牌窗，立刻补上 +3 回合
    if (g._rogue && g._rogue.mods && g._rogue.mods.suitTier['☀️'] >= 4 && g._rogue.bState && !g._rogue.bState.sunDealExtended) {
      if (specOf(g.me.hand).some((c) => c.type === '☀️')) {
        g._rogue.bState.sunDealExtended = true;
        g.dealUntil += 3;
      }
    }

    const mp = playSpecials(g.me.hand, g.round);
    const ap = playSpecials(g.ai.hand, g.round);
    if (mp === 0 || ap === 0) {
      const eName = (g._rogue && g._rogue.enemyName) || '对手';
      if (mp === 0 && ap === 0) endGame(g, 'draw', '双方都只剩空白能出');
      else if (mp === 0) endGame(g, 'ai', '你只剩空白能出（其余在冷却或已被夺走）');
      else endGame(g, 'me', eName + '只剩空白能出');
    }
    return g;
  }

  function handCapOf(g, side) {
    if (g && g._rogue) return side === 'me' ? g._rogue.handCap : g._rogue.aiHandCap;
    return BASE_HAND_CAP;
  }

  function discardCards(g, side, cards) {
    const hand = side === 'me' ? g.me.hand : g.ai.hand;
    let n = 0;
    for (const c of cards) {
      const i = hand.indexOf(c);
      if (i < 0 || c.blank) continue;
      hand.splice(i, 1);
      c.cdUntil = undefined;
      g.deck.splice(Math.floor(g.rng() * (g.deck.length + 1)), 0, c);
      n++;
    }
    g.stats.discards += n;
    if (side === 'ai') g.stats.aiDiscards += n;
    return n;
  }

  function autoDrop(g, side, n) {
    const hand = side === 'me' ? g.me.hand : g.ai.hand;
    const pick = specOf(hand).slice().sort((a, b) => a.pts - b.pts).slice(0, n);
    if (!pick.length) return [];
    discardCards(g, side, pick);
    return pick;
  }

  /* 皎月 III 阶「蚀月绝境」：优先弃置对手点数最高的非彩特殊牌（金 > 普，最后才弃彩） */
  function dropEnemySmart(g, n, preferHighNonCai) {
    if (n <= 0) return [];
    if (!preferHighNonCai) return autoDrop(g, 'ai', n);
    const sp = specOf(g.ai.hand).slice();
    if (!sp.length) return [];
    const rankOf = (c) => (c.q === '金' ? 3 : c.q === '普' ? 2 : 1);
    sp.sort((a, b) => rankOf(b) - rankOf(a) || b.pts - a.pts);
    const pick = sp.slice(0, n);
    discardCards(g, 'ai', pick);
    return pick;
  }

  /* 随机冻结敌方 1 张下回合原本可出的特殊牌（惠风 III / 皎月 I） */
  function freezeEnemyOne(g, round) {
    const ready = specOf(g.ai.hand).filter((c) => isPlayable(c, round + 1));
    if (!ready.length) return null;
    const target = ready[Math.floor(g.rng() * ready.length)];
    target.cdUntil = round + 1;
    return target;
  }

  function overCount(g, side) {
    return Math.max(0, specOf(side === 'me' ? g.me.hand : g.ai.hand).length - handCapOf(g, side));
  }

  function trimHand(g, side, indices) {
    const hand = side === 'me' ? g.me.hand : g.ai.hand;
    const over = overCount(g, side);
    if (over <= 0) return [];
    const removed = [];
    if (side === 'me') {
      for (const i of (indices || [])) {
        if (removed.length >= over) break;
        const c = hand[i];
        if (c && !c.blank && removed.indexOf(c) < 0) removed.push(c);
      }
    } else {
      for (const c of specOf(hand).slice().sort((a, b) => a.pts - b.pts)) {
        if (removed.length >= over) break;
        removed.push(c);
      }
    }
    discardCards(g, side, removed);
    return removed;
  }

  function discardNeed(g) {
    const n = (g.pending && g.pending.n > 0) ? g.pending.n : overCount(g, 'me');
    return Math.max(0, Math.min(n, specOf(g.me.hand).length));
  }
  function discardWhy(g) {
    return (g.pending && g.pending.n > 0) ? 'moon' : 'cap';
  }

  /* 肉鸽版十层结算流水线（完整融合通用祝福 + 8 花色 × 4 阶衍生流派体系） */
  function resolveRound(g, mine, theirs) {
    const R = g.round;
    const mods = (g._rogue && g._rogue.mods) || compileMods([]);
    const T = mods.suitTier || {};
    const afList = (g._rogue && Array.isArray(g._rogue.enemyAffixes)) ? g._rogue.enemyAffixes : [];
    const hasAf = (k) => afList.indexOf(k) >= 0;
    const isBoss = !!(g._rogue && g._rogue.isBoss);
    const silentOpenNow = R === 1 && hasAf('silent_open');
    const st = (g._rogue && g._rogue.bState) || {
      nextRoundBonusMe: 0, coffeePairKeepUsed: 0, rainForceTieUsed: 0,
      rainExtendUsed: 0, rainbowSaveUsed: 0, moonGoldDropUsed: 0, aiIronGuardUsed: 0, sunDealExtended: false
    };
    const SK = (typeof SKILL !== 'undefined') ? SKILL : {};
    const ev = [];
    const sk = [];
    const fx = (side, type, name) => { sk.push({ side, type, name: name || SK[type] || type }); };
    const bump = (k) => { g.stats.skills[k] = (g.stats.skills[k] || 0) + 1; };

    // 本回合前对方总特殊牌数（含刚打出的非空牌，供皎月 I 残月判定）
    const aiSpecBefore = specOf(g.ai.hand).length + theirs.filter((c) => !c.blank).length;

    // 消耗上回合蓄力加成
    const carryBonus = st.nextRoundBonusMe || 0;
    st.nextRoundBonusMe = 0;

    mine.concat(theirs).forEach((c) => { c.seen = true; });
    const rawP = sumPts(mine);
    const rawA = sumPts(theirs);
    g.pstat.n++;
    g.pstat.totSum += rawP;

    /* ① 封印（含「静默序幕」首回合禁彩卡技能 + 鲸渊 II 金卡封魔 / 鲸渊 IV 全鲸渊封魔 + 敌方加点清零） */
    if (silentOpenNow) ev.push('🔇 静默序幕：首回合双方彩卡技能失效');
    const sealedMe = !silentOpenNow && hasCai(theirs, '🐋');
    const meHasWhaleCai = !silentOpenNow && hasCai(mine, '🐋');
    const meHasWhaleJin = mine.some((c) => isType(c, '🐋') && c.q === '金');
    const meHasWhaleAny = mine.some((c) => isType(c, '🐋'));
    const sealedAi = meHasWhaleCai
      || ((T['🐋'] || 0) >= 2 && meHasWhaleJin)
      || ((T['🐋'] || 0) >= 4 && meHasWhaleAny);
    const whaleZeroOppBonus = (T['🐋'] || 0) >= 4 && meHasWhaleAny;
    const whaleBlockedOppCai = sealedAi && !silentOpenNow && theirs.some(isCai);

    if (sealedMe) { ev.push('🐋 对方封印了你本回合的特效'); bump('sealGot'); fx('ai', '🐋'); }
    if (sealedAi) {
      ev.push(meHasWhaleCai ? '🐋 你封印了对方本回合的特效' : '🐋 深渊潮汐封印了对方本回合的彩卡特效');
      bump('seal');
      if (meHasWhaleCai) fx('me', '🐋');
      else fx('me', '🐋', (T['🐋'] || 0) >= 4 ? '视界凝视' : '静默潮汐');
    }

    /* ② 原始平局判定（☂ 彩锁定 + 泉雨 II 金卡强拉 1 点原始平局） */
    let umb = false, umbBy = '', rainForcedTie = false;
    if (!sealedMe && (T['☂'] || 0) >= 2 && mine.some((c) => isType(c, '☂') && c.q === '金')
        && (rawA - rawP === 1) && st.rainForceTieUsed < 1) {
      rainForcedTie = true;
      st.rainForceTieUsed++;
      ev.push('☂ 听雨绵延：金卡拉平 1 点原始分差');
      fx('me', '☂', '听雨绵延');
    }
    if (rawP === rawA || rainForcedTie) {
      if (!silentOpenNow && !sealedMe && hasCai(mine, '☂')) { umb = true; umbBy = 'me'; }
      else if (!silentOpenNow && !sealedAi && !rainForcedTie && hasCai(theirs, '☂')) { umb = true; umbBy = 'ai'; }
    }

    /* ③ 点数修正（基础技能 + 通用祝福 + 八花色流派点数与冷却修正 + 敌方词条） */
    let pP = rawP, aP = rawA;
    const cdFix = new Map();
    const live = { me: !umb && !sealedMe && !silentOpenNow, ai: !umb && !sealedAi && !silentOpenNow };
    const windLiveMe = !umb && (!sealedMe || (T['༄'] || 0) >= 4); // 惠风 IV 无视鲸渊封印！
    const PLAY = { me: mine, ai: theirs };

    let sunMiniAfterglow = false;

    if (!umb) {
      if (carryBonus > 0) pP += carryBonus;
      if (R === 1 && mods.firstRoundBonus > 0) pP += mods.firstRoundBonus;
      if (mods.blankBonus > 0 && mine.some((c) => c.blank)) pP += mods.blankBonus;

      /* 敌方词条点数修正 */
      if (R === 1 && hasAf('first_strike')) { aP += 1; ev.push('⚡ 先声夺势：敌方首回合点数 +1'); }
      if (hasAf('endgame_surge') && aiSpecBefore <= 4) { aP += 1; ev.push('🌊 残局狂潮：敌方残局点数 +1'); }
      if (hasAf('charge_rhythm') && R % 3 === 0) { aP += 2; ev.push('⏱ 蓄力节拍：敌方第 ' + R + ' 回合蓄力 +2'); }
      if (hasAf('void_form') && theirs.some((c) => c.blank)) { aP += 1; ev.push('◌ 虚空赋形：敌方空白牌 +1 点'); }

      /* ☘️ 幸叶流派点数加成 */
      const cloverN = countType(mine, '☘️');
      if ((T['☘️'] || 0) >= 1 && cloverN === 2) pP += 1;
      if ((T['☘️'] || 0) >= 2 && mine.some((c) => isType(c, '☘️') && c.q === '金')) pP += 1;
      if ((T['☘️'] || 0) >= 4 && cloverN > 0) pP += cloverN;

      /* ༄ 惠风流派削点（IV 阶任意惠风每张削 -1；否则 I 阶金卡削 -1 + II 阶双惠风削 -1） */
      const windN = countType(mine, '༄');
      if (windLiveMe && windN > 0) {
        if ((T['༄'] || 0) >= 4) {
          aP -= windN;
        } else {
          if ((T['༄'] || 0) >= 1 && mine.some((c) => isType(c, '༄') && c.q === '金')) aP -= 1;
          if ((T['༄'] || 0) >= 2 && windN === 2) aP -= 1;
        }
      }

      /* ☀️ 朝晖 II「暖阳微晖」：手牌中有冷却中的 ☀️ 金或 ☀️ 彩时，打出 ☀️ 普触发小余晖 +1 点并摸 1 牌 */
      if ((T['☀️'] || 0) >= 2 && mine.some((c) => isType(c, '☀️') && c.q === '普')) {
        const hasCoolingSun = g.me.hand.some((c) => isType(c, '☀️') && (c.q === '金' || c.q === '彩') && c.cdUntil !== undefined && c.cdUntil >= R);
        if (hasCoolingSun) {
          sunMiniAfterglow = true;
          pP += 1;
          fx('me', '☀️', '暖阳微晖');
        }
      }

      /* 🌙 皎月 I「新月冷辉」：对手残月期（≤4 特殊牌）时，我方打出 🌙 普总点数 +1 */
      if ((T['🌙'] || 0) >= 1 && aiSpecBefore <= 4 && mine.some((c) => isType(c, '🌙') && c.q === '普')) {
        pP += 1;
      }

      /* 🐋 鲸渊 I「渊海微澜」& III「吞星威压」 */
      if ((T['🐋'] || 0) >= 1
          && mine.some((c) => isType(c, '🐋') && (c.q === '普' || c.q === '金'))
          && theirs.some((c) => !c.blank && (c.q === '金' || c.q === '彩'))) {
        pP += 1;
      }
      if ((T['🐋'] || 0) >= 3 && whaleBlockedOppCai) {
        pP += 2;
      }
    }

    for (const side of ['me', 'ai']) {
      for (const c of PLAY[side]) {
        if (!isCai(c) || c.type !== '☘️') continue;
        const pc = partnerOf(PLAY[side], c);
        if (pc && isCai(pc)) {
          // 幸叶 III：消除双彩爆发的重冷却惩罚（3 → 2）
          cdFix.set(c, (side === 'me' && (T['☘️'] || 0) >= 3) ? 2 : 3);
          if (live[side]) {
            if (side === 'me') pP += 1; else aP += 1;
            fx(side, '☘️');
          }
        }
      }
      for (const c of PLAY[side]) {
        if (!isCai(c) || c.type !== '༄') continue;
        const pc = partnerOf(PLAY[side], c);
        const canWind = side === 'me' ? (!silentOpenNow && windLiveMe) : live.ai;
        if (pc && !isCai(pc) && canWind) {
          const d = (!pc.blank && pc.type === '༄') ? 2 : 1;
          if (side === 'me') aP -= d; else pP -= d;
          fx(side, '༄');
        }
      }
      for (const c of PLAY[side]) {
        if (!isCai(c) || c.type !== '🐋') continue;
        const pc = partnerOf(PLAY[side], c);
        if (!pc) continue;
        let baseL = Math.max(1, 2 + (isCai(pc) ? 2 : pc.q === '金' ? 1 : -1));
        // 鲸渊 II：配金/彩时的额外冷却惩罚 -1
        if (side === 'me' && (T['🐋'] || 0) >= 2 && (isCai(pc) || pc.q === '金')) {
          baseL = Math.max(1, baseL - 1);
        }
        cdFix.set(c, baseL);
      }
    }

    // 鲸渊 IV「视界凝视」：将对手本回合的额外点数加成全部归零
    if (whaleZeroOppBonus && aP > rawA) {
      aP = rawA;
    }

    /* ④ 比较 & ⑤ 虹尾改判 / 七彩奇迹反杀 */
    let result, cutMe = 0, cutAi = 0;
    let rainbowSavedMe = false;
    let oppExtraCdAll = 0;

    if (umb) {
      result = 'tie';
      fx(umbBy, '☂');
    } else if (rainForcedTie) {
      result = 'tie';
    } else {
      result = pP > aP ? 'me' : pP < aP ? 'ai' : 'tie';
      const deficit = aP - pP;
      if (result === 'ai' && live.me) {
        if (hasCai(mine, '🌈')) {
          rainbowSavedMe = true;
          cutMe = 1;
          if ((T['🌈'] || 0) >= 4 && deficit <= 2) {
            result = 'me';
            fx('me', '🌈', '七彩奇迹');
          } else {
            result = 'tie';
            fx('me', '🌈');
          }
        } else if ((T['🌈'] || 0) >= 2 && mine.some((c) => isType(c, '🌈') && c.q === '金')
            && deficit === 1 && st.rainbowSaveUsed < 2) {
          st.rainbowSaveUsed++;
          rainbowSavedMe = true;
          if ((T['🌈'] || 0) >= 4) {
            result = 'me';
            fx('me', '🌈', '七彩奇迹');
          } else {
            result = 'tie';
            fx('me', '🌈', '晴空借势');
          }
        }
      } else if (result === 'me' && live.ai && hasCai(theirs, '🌈')) {
        result = 'tie'; cutAi = 1; fx('ai', '🌈');
      } else if (result === 'me' && hasAf('iron_guard') && (pP - aP === 1) && (st.aiIronGuardUsed | 0) < (isBoss ? 2 : 1)) {
        st.aiIronGuardUsed = (st.aiIronGuardUsed | 0) + 1;
        result = 'tie';
        ev.push('🛡 护心障壁：敌方化解 1 点分差，强行改判平局');
      }
    }

    // 下回合蓄势与虹尾 III 反击冷却压制
    if (!umb) {
      if (result === 'tie' && (T['☕️'] || 0) >= 1 && mine.some((c) => isType(c, '☕️'))) st.nextRoundBonusMe += 1;
      if (result === 'tie' && (T['🌈'] || 0) >= 2) st.nextRoundBonusMe += 1;
      if (rainbowSavedMe && (T['🌈'] || 0) >= 3) {
        st.nextRoundBonusMe += 2;
        oppExtraCdAll = 1;
      }
      if (result === 'me' && (T['☘️'] || 0) >= 3 && mine.some((c) => isType(c, '☘️')) && (pP - aP) >= 2) {
        st.nextRoundBonusMe += 1;
      }
    }

    /* ⑥ 卡牌移动 + 温杯 I~IV 保底体系 */
    const meKeepSet = new Set();
    let coffeeKeptTriggered = false;
    if (result === 'ai' && live.me) {
      const cT = T['☕️'] || 0;
      for (const c of mine) {
        if (!isType(c, '☕️')) continue;
        const pc = partnerOf(mine, c);
        let keep = false;
        if (c.q === '彩') keep = !!(pc && (!isCai(pc) || cT >= 3));
        else if (c.q === '金') keep = cT >= 4 || (cT >= 2 && !!pc && !isCai(pc)) || (cT >= 1 && !!pc && pc.blank);
        else if (c.q === '普') keep = cT >= 4 || (cT >= 1 && !!pc && pc.blank);
        if (keep) {
          meKeepSet.add(c);
          coffeeKeptTriggered = true;
        }
      }
      if (coffeeKeptTriggered) {
        fx('me', '☕️');
        // 温杯 III：前 2 次触发保底时，搭档牌也一并保底回手
        if (cT >= 3 && st.coffeePairKeepUsed < 2) {
          st.coffeePairKeepUsed++;
          for (const c of mine) if (!c.blank) meKeepSet.add(c);
        }
        // 温杯 IV：保底回手额外摸 1 张并下回合总点数 +2
        if (cT >= 4) {
          const bonusC = drawFromDeck(g);
          if (bonusC) g.me.hand.push(bonusC);
          st.nextRoundBonusMe += 2;
        }
      }
    }

    const aiKeep = (result === 'me' && live.ai) ? (() => {
      const c = theirs.find((x) => isCai(x) && x.type === '☕️');
      if (!c) return null;
      const pc = partnerOf(theirs, c);
      return (pc && !isCai(pc)) ? c : null;
    })() : null;
    if (aiKeep) fx('ai', '☕️');

    const loot = [];
    if (result === 'me') {
      g.me.hand.push(...mine);
      for (const c of theirs) {
        if (c.blank || c === aiKeep) g.ai.hand.push(c);
        else { g.me.hand.push(c); loot.push(c); }
      }
    } else if (result === 'ai') {
      g.ai.hand.push(...theirs);
      for (const c of mine) {
        if (c.blank || meKeepSet.has(c)) g.me.hand.push(c);
        else { g.ai.hand.push(c); loot.push(c); }
      }
      if (hasAf('greedy_loot')) {
        const gc = drawFromDeck(g);
        if (gc) { g.ai.hand.push(gc); ev.push('✦ 贪婪夺势：敌方胜局额外摸 1 张牌'); }
      }
    } else {
      g.me.hand.push(...mine);
      g.ai.hand.push(...theirs);
      g.stats.ties++;
    }

    /* ⑦ 冷却写入（基础冷却 + 通用冷却祝福 + 八花色流派冷却加成） */
    const doubleCloverMe = countType(mine, '☘️') === 2;
    const applyCd = (cards, cut, isMeSide) => {
      for (const c of cards) {
        if (c.blank) continue;
        let L = cdFix.has(c) ? cdFix.get(c) : c.cdL;
        if (isMeSide) {
          if (mods.goldFastCd && c.q === '金') L = Math.max(0, L - 1);
          if (mods.caiFastCd && c.q === '彩' && !cdFix.has(c)) L = Math.max(0, L - 1);
          if (hasAf('star_delay') && c.q === '彩') L += 1;
          // 虹尾 I：与 🌈 普/金同场的搭档牌冷却 -1
          if ((T['🌈'] || 0) >= 1) {
            const pc = partnerOf(cards, c);
            if (pc && isType(pc, '🌈') && (pc.q === '普' || pc.q === '金')) L = Math.max(0, L - 1);
          }
          // 惠风 II：༄ 金冷却 -1
          if ((T['༄'] || 0) >= 2 && isType(c, '༄') && c.q === '金') L = Math.max(0, L - 1);
          // 温杯 II：保底回手的 ☕️ 牌清除冷却
          if ((T['☕️'] || 0) >= 2 && meKeepSet.has(c) && isType(c, '☕️')) L = 0;
          // 幸叶 IV：双 ☘️ 齐出免除我方 ☘️ 冷却
          if ((T['☘️'] || 0) >= 4 && doubleCloverMe && isType(c, '☘️')) L = 0;
          // 虹尾 IV：所有 🌈 牌冷却固定 0
          if ((T['🌈'] || 0) >= 4 && isType(c, '🌈')) L = 0;
          // 鲸渊 IV：所有 🐋 牌冷却上限锁 1
          if ((T['🐋'] || 0) >= 4 && isType(c, '🐋')) L = Math.min(L, 1);
        } else {
          if (hasAf('fast_gold_cd') && c.q === '金') L = Math.max(0, L - 1);
          if (oppExtraCdAll > 0) L += oppExtraCdAll;
          if ((T['🐋'] || 0) >= 3 && whaleBlockedOppCai && isCai(c)) L += 1;
        }
        L = Math.max(0, L - cut);
        c.cdUntil = L > 0 ? R + L : undefined;
      }
    };
    applyCd(mine, cutMe, true);
    applyCd(theirs, cutAi, false);

    // 局内额外手牌解冷 / 敌方冻结特效
    if (!umb) {
      // 敌方词条【霜冻回击】：敌方赢下回合时随机冻结我方 1 张未冷却特殊牌额外冷却 1 回合
      if (result === 'ai' && hasAf('frost_counter')) {
        const readyMe = specOf(g.me.hand).filter((c) => isPlayable(c, R + 1));
        if (readyMe.length) {
          const frozen = readyMe[Math.floor(g.rng() * readyMe.length)];
          frozen.cdUntil = R + 1;
          ev.push('❄ 霜冻回击：敌方冻结了我方 1 张手牌');
        }
      }
      // 惠风 III：打 ༄ 赢下回合，随机冻结对方 1 张未冷却牌
      if ((T['༄'] || 0) >= 3 && result === 'me' && mine.some((c) => isType(c, '༄'))) {
        freezeEnemyOne(g, R);
      }
      // 皎月 I：打 🌙 金赢下回合，随机冻结对方 1 张未冷却牌
      if ((T['🌙'] || 0) >= 1 && result === 'me' && mine.some((c) => isType(c, '🌙') && c.q === '金')) {
        freezeEnemyOne(g, R);
      }
      // 朝晖 IV：打出任意 ☀️，手牌中全部 ☀️ 冷却 -1
      if ((T['☀️'] || 0) >= 4 && mine.some((c) => isType(c, '☀️'))) {
        for (const c of specOf(g.me.hand)) {
          if (c.type === '☀️' && c.cdUntil !== undefined && c.cdUntil >= R) {
            c.cdUntil = c.cdUntil - 1 > R ? c.cdUntil - 1 : undefined;
          }
        }
      }
      // 鲸渊 IV：以 🐋 赢下回合，立刻解除我方手牌冷却最长的 1 张牌
      if ((T['🐋'] || 0) >= 4 && result === 'me' && mine.some((c) => isType(c, '🐋'))) {
        const cooling = specOf(g.me.hand).filter((c) => c.cdUntil !== undefined && c.cdUntil > R);
        if (cooling.length) {
          cooling.sort((a, b) => b.cdUntil - a.cdUntil);
          cooling[0].cdUntil = undefined;
        }
      }
    }

    /* ⑧ ☂ 泉雨洗牌 / 滤牌 / 延窗体系 */
    const rT = T['☂'] || 0;
    if (umb) {
      const mSp = specOf(g.me.hand), aSp = specOf(g.ai.hand);
      // 泉雨 IV：全手洗牌时我方保留金/彩，仅将普卡洗回重抽！
      const keepMeHi = rT >= 4 ? mSp.filter((c) => c.q === '金' || c.q === '彩') : [];
      const washMe = rT >= 4 ? mSp.filter((c) => c.q === '普') : mSp;
      const mNeed = washMe.length;
      const aNeed = aSp.length;
      g.me.hand = g.me.hand.filter((c) => c.blank).concat(keepMeHi);
      g.ai.hand = g.ai.hand.filter((c) => c.blank);
      for (const c of keepMeHi) c.cdUntil = undefined;
      for (const c of washMe.concat(aSp)) { c.cdUntil = undefined; c.seen = false; g.deck.push(c); }
      shuffle(g.deck, g.rng);
      for (let i = 0; i < mNeed && g.deck.length; i++) {
        const c = (i === 0 && rT >= 3) ? drawQualityBoosted(g) : drawFromDeck(g);
        if (c) g.me.hand.push(c);
      }
      for (let i = 0; i < aNeed && g.deck.length; i++) {
        const c = drawFromDeck(g);
        if (c) g.ai.hand.push(c);
      }
      if (rT >= 3) for (const c of specOf(g.me.hand)) c.cdUntil = undefined;
      g.dealUntil = Math.max(g.dealUntil, R + 5);
    } else {
      // 泉雨 I：打 ☂ 普/金平局时，自动将手牌最低点 1 张特殊牌换回牌堆并重抽 1 张（III 阶升质 + 全体解冷）
      if (rT >= 1 && result === 'tie' && mine.some((c) => isType(c, '☂') && (c.q === '普' || c.q === '金'))) {
        const sp = specOf(g.me.hand).slice().sort((a, b) => a.pts - b.pts);
        const lowCard = (rT >= 4) ? sp.find((c) => c.q === '普') : sp[0];
        if (lowCard && g.deck.length > 0) {
          const idx = g.me.hand.indexOf(lowCard);
          if (idx >= 0) {
            g.me.hand.splice(idx, 1);
            lowCard.cdUntil = undefined;
            g.deck.splice(Math.floor(g.rng() * (g.deck.length + 1)), 0, lowCard);
            const fresh = rT >= 3 ? drawQualityBoosted(g) : drawFromDeck(g);
            if (fresh) g.me.hand.push(fresh);
            if (rT >= 3) for (const c of specOf(g.me.hand)) c.cdUntil = undefined;
          }
        }
      }
      // 泉雨 II：打 ☂ 取得平/胜且剩余补牌窗 ≤ 2 时，延长补牌窗 +1（每场最多 3 次）
      if (rT >= 2 && (result === 'tie' || result === 'me') && mine.some((c) => isType(c, '☂'))
          && (g.dealUntil - R) <= 2 && st.rainExtendUsed < 3) {
        g.dealUntil += 1;
        st.rainExtendUsed++;
      }
    }
    // 泉雨 IV：每次平局额外摸 1 张牌
    if (rT >= 4 && result === 'tie') {
      const tieC = drawFromDeck(g);
      if (tieC) g.me.hand.push(tieC);
    }

    /* ⑨ ☀️ 朝晖抽牌与余晖体系 */
    if (!umb) {
      const sT = T['☀️'] || 0;
      const extraSun = sT >= 3 ? 1 : 0;
      let meSunDraws = 0;

      if (live.me && hasCai(mine, '☀️')) {
        meSunDraws += 1 + extraSun;
        fx('me', '☀️');
      }
      const sunCaiInHand = g.me.hand.find((c) => isCai(c) && c.type === '☀️' && mine.indexOf(c) < 0);
      if (sunCaiInHand && sunCaiInHand.cdUntil !== undefined && sunCaiInHand.cdUntil >= R) {
        const gCount = mine.filter((c) => !c.blank && !isCai(c) && c.type === '☀️').length;
        if (gCount > 0) {
          meSunDraws += gCount + extraSun;
          fx('me', '☀️', '余晖');
        }
      }
      // 朝晖 I：打 ☀️ 金且未落败（胜或平）摸 1 张
      if (sT >= 1 && result !== 'ai' && mine.some((c) => isType(c, '☀️') && c.q === '金')) {
        meSunDraws += 1 + extraSun;
      }
      // 朝晖 II：小余晖触发摸 1 张
      if (sunMiniAfterglow) {
        meSunDraws += 1 + extraSun;
      }
      // 朝晖 IV：任意 ☀️ 上场无论胜负再摸 1 张
      if (sT >= 4 && mine.some((c) => isType(c, '☀️'))) {
        meSunDraws += 1;
      }

      let sunHitHi = false;
      for (let i = 0; i < meSunDraws && g.deck.length; i++) {
        const c = drawFromDeck(g);
        if (c) {
          g.me.hand.push(c);
          if (c.q === '金' || c.q === '彩') sunHitHi = true;
        }
      }
      if (sT >= 3 && sunHitHi) st.nextRoundBonusMe += 1;

      // 敌方标准 ☀️ 抽牌与余晖
      const aiHand = g.ai.hand;
      if (live.ai && hasCai(theirs, '☀️')) {
        const c = drawFromDeck(g);
        if (c) aiHand.push(c);
        fx('ai', '☀️');
      }
      const aiSunInHand = aiHand.find((c) => isCai(c) && c.type === '☀️' && theirs.indexOf(c) < 0);
      if (aiSunInHand && aiSunInHand.cdUntil !== undefined && aiSunInHand.cdUntil >= R) {
        const gCount = theirs.filter((c) => !c.blank && !isCai(c) && c.type === '☀️').length;
        if (gCount > 0) {
          for (let i = 0; i < gCount && g.deck.length; i++) { const c = drawFromDeck(g); if (c) aiHand.push(c); }
          fx('ai', '☀️', '余晖');
        }
      }
    }

    /* ⑩ 🌙 皎月弃牌与斩杀体系 */
    let kill = null;
    if (!umb) {
      const mT = T['🌙'] || 0;
      let enemyMoonDrops = 0;
      if (live.me && hasCai(mine, '🌙')) {
        fx('me', '🌙');
        enemyMoonDrops += (mT >= 4 ? 2 : 1);
      }
      if (result === 'me') {
        if (mT >= 4 && mine.some((c) => isType(c, '🌙') && !isCai(c))) {
          enemyMoonDrops += 1;
        } else if (mT >= 2 && mine.some((c) => isType(c, '🌙') && c.q === '金') && st.moonGoldDropUsed < 2) {
          st.moonGoldDropUsed++;
          enemyMoonDrops += 1;
        }
      }
      if (enemyMoonDrops > 0 && specOf(g.ai.hand).length > 0) {
        dropEnemySmart(g, enemyMoonDrops, mT >= 3);
        if (playSpecials(g.ai.hand, R + 1) === 0 && (R + 1 > g.dealUntil || g.deck.length === 0)) kill = 'me';
      }
      // 皎月 III：敌方下回合可用特殊牌 ≤ 1 张时，我方下回合总点数 +2
      if (mT >= 3 && playSpecials(g.ai.hand, R + 1) <= 1) {
        st.nextRoundBonusMe += 2;
      }

      if (live.ai && hasCai(theirs, '🌙')) {
        fx('ai', '🌙');
        if (specOf(g.me.hand).length > 0) {
          g.pending = { n: 1, why: 'moon' };
        }
      }
    }

    return { rawP, rawA, pP, aP, result, loot, sk, ev, umb, kill };
  }

  function tailCheck(g) {
    const ms = specOf(g.me.hand).length;
    const as = specOf(g.ai.hand).length;
    if (ms === 0 || as === 0) {
      const eName = (g._rogue && g._rogue.enemyName) || '对手';
      if (ms === 0 && as === 0) endGame(g, 'draw', '双方特殊牌同时耗尽');
      else if (ms === 0) endGame(g, 'ai', '你的特殊牌已被夺光');
      else endGame(g, 'me', eName + '的特殊牌已被夺光');
      return true;
    }
    return false;
  }

  function afterRound(g, res) {
    const out = { over: false, kill: res.kill || '', droppedAi: [], need: 0, why: '' };
    if (res.kill === 'me') {
      const eName = (g._rogue && g._rogue.enemyName) || '对手';
      endGame(g, 'me', '月亮刺杀：' + eName + '再无可用特殊牌');
      out.over = true;
      return out;
    }
    if (overCount(g, 'ai') > 0) out.droppedAi = trimHand(g, 'ai');
    if (tailCheck(g)) { out.over = true; return out; }
    out.need = discardNeed(g);
    out.why = discardWhy(g);
    if (out.why === 'moon' && specOf(g.me.hand).length <= out.need) {
      autoDrop(g, 'me', out.need);
      g.pending = null;
      if (tailCheck(g)) { out.over = true; return out; }
    }
    return out;
  }

  function applyDiscard(g, side, cards) {
    discardCards(g, side, cards);
    if (side === 'me' && g.pending) g.pending = null;
  }

  /* 肉鸽守恒抽卡工具：从「64 张 − 已拥有（手牌+卡包）」中按指定品质抽取 N 张 */
  function rollCardsFromRemaining(ownedIds, qualities, rng) {
    const used = new Set(ownedIds || []);
    const pool = makePool64().filter((c) => !used.has(c.id));
    shuffle(pool, rng || Math.random);
    return drawEnemyByRecipe(pool, qualities, rng || Math.random);
  }

  /* 精英关胜利战利品：15% 随机普卡 / 80% 随机金卡 / 5% 随机彩卡（严格从剩余牌池守恒抽取） */
  function rollEliteDrop(ownedIds, rng) {
    const r = (rng || Math.random)();
    const q = r < 0.05 ? '彩' : r < 0.85 ? '金' : '普';
    const picked = rollCardsFromRemaining(ownedIds, [q], rng || Math.random);
    return picked[0] || null;
  }

  /* 破局重置（连续 7 次金/普原始点数平局后由玩家确认触发）：双方全部特殊牌洗回牌堆按原张数重抽、清冷却并延窗 +5 */
  function resetHands(g) {
    if (!g || g.over) return false;
    const mSp = specOf(g.me.hand), aSp = specOf(g.ai.hand);
    const mNeed = mSp.length, aNeed = aSp.length;
    g.me.hand = g.me.hand.filter((c) => c.blank);
    g.ai.hand = g.ai.hand.filter((c) => c.blank);
    for (const c of mSp.concat(aSp)) {
      c.cdUntil = undefined;
      c.seen = false;
      g.deck.push(c);
    }
    shuffle(g.deck, g.rng);
    for (let i = 0; i < mNeed && g.deck.length; i++) {
      const c = drawFromDeck(g);
      if (c) g.me.hand.push(c);
    }
    for (let i = 0; i < aNeed && g.deck.length; i++) {
      const c = drawFromDeck(g);
      if (c) g.ai.hand.push(c);
    }
    g.pending = null;
    g.dealUntil = Math.max(g.dealUntil, (g.round || 1) + 5);
    return true;
  }

  return {
    TYPES, SUIT_KEY_MAP, QUAL, CDL, QLIST, PER_TYPE, DRAW_WEIGHT,
    BASE_HAND_CAP, BASE_PACK_CAP, MAX_LOADOUT, END_CAP,
    makeRng, shuffle, makePool64, makeBlank, cardFromId, compileMods, drawFromDeck,
    specOf, sumPts, isPlayable, cdLeft, playIdx, playSpecials, isCai, hasCai, partnerOf,
    newBattle, nextRound, resolveRound, afterRound, tailCheck, resetHands,
    discardNeed, discardWhy, applyDiscard, handCapOf, overCount,
    rollCardsFromRemaining, rollEliteDrop
  };
})();
