/* ============================================================================
   幻梦牌 · 梦境远征独立规则引擎 (rogue-engine.js)
   ----------------------------------------------------------------------------
   · 严格与经典 engine.js 隔离，不修改经典引擎与经典段位任何一行代码
   · 64 张大牌池：8 花色 ×（4 普 + 3 金 + 1 彩），全局唯一 ID 严格守恒
   · 支持肉鸽专属规则：
     - 玩家手牌上限 12（+ 扩容祝福）
     - 卡包中的牌物理排除出本场敌人手牌与公共牌堆
     - 前两关补牌窗口 8 回合，后两关 6 回合（☂ 仍可延长 5 回合）
     - 完整支持 15 种梦境祝福与打破底层规则的奇物效果
   ============================================================================ */
window.RogueEngine = (function () {
  'use strict';

  const TYPES = ['☕️', '🐋', '☀️', '🌙', '☘️', '༄', '🌈', '☂'];
  const QUAL = { '普': 1, '金': 2, '彩': 3 };
  const CDL = { '普': 0, '金': 1, '彩': 2 };
  const QLIST = ['普', '金', '彩'];
  const PER_TYPE = { '普': 4, '金': 3, '彩': 1 }; // 8 × 8 = 64 张

  const BASE_HAND_CAP = 12;
  const BASE_PACK_CAP = 5;
  const MAX_LOADOUT = 5;
  const END_CAP = 100;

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

  /* 计算全部祝福叠加后的规则参数 */
  function compileMods(relicIds) {
    const ids = Array.isArray(relicIds) ? relicIds : [];
    const count = (k) => ids.filter((x) => x === k).length;
    return {
      packCap: BASE_PACK_CAP + 2 * count('pack_plus_2'),
      handCap: BASE_HAND_CAP + 2 * count('hand_plus_2'),
      enemyHandMinus: count('enemy_hand_minus_1'),
      enemyAiDown: count('enemy_ai_down'),
      goldFastCd: count('gold_fast_cd') > 0,
      caiFastCd: count('cai_cd_minus_1') > 0,
      firstRoundBonus: count('first_round_plus_1'),
      blankBonus: count('blank_plus_1'),
      sunExtraDraw: count('sun_extra_draw'),
      coffeeAnyKeep: count('coffee_any_keep') > 0,
      peekCount: count('peek_two') * 2,
      reviveShield: count('revive_shield') > 0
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
    const dealWindow = opts.dealWindow || 8;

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

    // 剩余可用牌池（严格排除玩家出战牌 + 卡包牌！）
    const remaining = full64.filter((c) => !usedIds.has(c.id));
    shuffle(remaining, rng);

    // 敌人初始手牌配方（若拥有「梦境威压」祝福且非首领，初始手牌数量 -1，最少保留 2 张）
    let recipe = Array.isArray(opts.enemyRecipe) ? opts.enemyRecipe.slice() : ['普', '普', '普', '普'];
    if (!isBoss && mods.enemyHandMinus > 0 && recipe.length > 2) {
      const cut = Math.min(mods.enemyHandMinus, recipe.length - 2);
      // 优先减去末尾的低品质牌（更直观减轻压力）
      recipe = recipe.slice(0, recipe.length - cut);
    }

    const aiCards = drawEnemyByRecipe(remaining, recipe, rng);
    const aiHand = [makeBlank()].concat(aiCards);

    // 洞察镜片祝福：开局自动透视敌方 N 张初始手牌
    if (mods.peekCount > 0 && aiCards.length > 0) {
      const peekPool = aiCards.slice();
      shuffle(peekPool, rng);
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
        nodeIdx: opts.nodeIdx || 0,
        nodeType: opts.nodeType || 'battle',
        nodeLabel: opts.nodeLabel || '1-1',
        enemyName: opts.enemyName || '雾港牌客',
        enemyAi: effectiveAi,
        baseAi: opts.enemyAi || 'easy',
        isBoss,
        isTutorial: !!opts.isTutorial,
        tutorialTip: opts.tutorialTip || '',
        mods,
        relics: (opts.relics || []).slice(),
        packIds: packCards.map((c) => c.id),
        handCap: mods.handCap,
        aiHandCap: 12,
        dealWindow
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
     注意第 1 回合保持玩家精确自选的初始手牌（最多 5 张）与敌人精确配方手牌（4 张），不额外加摸！
     从第 2 回合起至 dealUntil 回合双方每回合各从公共牌堆补 1 张。 */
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
      if (g.deck.length > 0) g.me.hand.push(g.deck.pop());
      if (g.deck.length > 0) g.ai.hand.push(g.deck.pop());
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

  /* 肉鸽版十层结算流水线（内嵌玩家专属梦境祝福钩子） */
  function resolveRound(g, mine, theirs) {
    const R = g.round;
    const mods = (g._rogue && g._rogue.mods) || compileMods([]);
    const SK = (typeof SKILL !== 'undefined') ? SKILL : {};
    const ev = [];
    const sk = [];
    const fx = (side, type, name) => { sk.push({ side, type, name: name || SK[type] || type }); };
    const bump = (k) => { g.stats.skills[k] = (g.stats.skills[k] || 0) + 1; };

    mine.concat(theirs).forEach((c) => { c.seen = true; });
    const rawP = sumPts(mine);
    const rawA = sumPts(theirs);
    g.pstat.n++;
    g.pstat.totSum += rawP;

    /* ① 封印 */
    const sealedMe = hasCai(theirs, '🐋');
    const sealedAi = hasCai(mine, '🐋');
    if (sealedMe) { ev.push('🐋 对方封印了你本回合的特效'); bump('sealGot'); fx('ai', '🐋'); }
    if (sealedAi) { ev.push('🐋 你封印了对方本回合的特效'); bump('seal'); fx('me', '🐋'); }

    /* ② 原始平局判定（☂ 锁定） */
    let umb = false, umbBy = '';
    if (rawP === rawA) {
      if (!sealedMe && hasCai(mine, '☂')) { umb = true; umbBy = 'me'; }
      else if (!sealedAi && hasCai(theirs, '☂')) { umb = true; umbBy = 'ai'; }
    }

    /* ③ 点数修正 + 肉鸽玩家祝福加点 */
    let pP = rawP, aP = rawA;
    const cdFix = new Map();
    const live = { me: !umb && !sealedMe, ai: !umb && !sealedAi };
    const PLAY = { me: mine, ai: theirs };

    if (!umb) {
      // 祝福：先声夺人（第 1 回合我方总点数 +N）
      if (R === 1 && mods.firstRoundBonus > 0) pP += mods.firstRoundBonus;
      // 祝福：留白生花（我方出空白牌 +N）
      if (mods.blankBonus > 0 && mine.some((c) => c.blank)) pP += mods.blankBonus;
    }

    for (const side of ['me', 'ai']) {
      for (const c of PLAY[side]) {
        if (!isCai(c) || c.type !== '☘️') continue;
        const pc = partnerOf(PLAY[side], c);
        if (pc && isCai(pc)) {
          cdFix.set(c, 3);
          if (live[side]) {
            if (side === 'me') pP += 1; else aP += 1;
            fx(side, '☘️');
          }
        }
      }
      for (const c of PLAY[side]) {
        if (!isCai(c) || c.type !== '༄') continue;
        const pc = partnerOf(PLAY[side], c);
        if (pc && !isCai(pc) && live[side]) {
          const d = (!pc.blank && pc.type === '༄') ? 2 : 1;
          if (side === 'me') aP -= d; else pP -= d;
          fx(side, '༄');
        }
      }
      for (const c of PLAY[side]) {
        if (!isCai(c) || c.type !== '🐋') continue;
        const pc = partnerOf(PLAY[side], c);
        if (!pc) continue;
        cdFix.set(c, Math.max(1, 2 + (isCai(pc) ? 2 : pc.q === '金' ? 1 : -1)));
      }
    }

    /* ④ 比较 & ⑤ 虹尾改判 */
    let result, cutMe = 0, cutAi = 0;
    if (umb) {
      result = 'tie';
      fx(umbBy, '☂');
    } else {
      result = pP > aP ? 'me' : pP < aP ? 'ai' : 'tie';
      if (result === 'ai' && live.me && hasCai(mine, '🌈')) {
        result = 'tie'; cutMe = 1; fx('me', '🌈');
      } else if (result === 'me' && live.ai && hasCai(theirs, '🌈')) {
        result = 'tie'; cutAi = 1; fx('ai', '🌈');
      }
    }

    /* ⑥ 卡牌移动 + 温杯保底（祝福「双倍特调」允许玩家 ☕️ 配彩卡也保底） */
    const coffeeKeep = (side) => {
      const arr = PLAY[side];
      const c = arr.find((x) => isCai(x) && x.type === '☕️');
      if (!c) return null;
      const pc = partnerOf(arr, c);
      if (!pc) return null;
      if (isCai(pc) && !(side === 'me' && mods.coffeeAnyKeep)) return null;
      return c;
    };
    const meKeep = (result === 'ai' && live.me) ? coffeeKeep('me') : null;
    const aiKeep = (result === 'me' && live.ai) ? coffeeKeep('ai') : null;
    if (meKeep) fx('me', '☕️');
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
        if (c.blank || c === meKeep) g.me.hand.push(c);
        else { g.ai.hand.push(c); loot.push(c); }
      }
    } else {
      g.me.hand.push(...mine);
      g.ai.hand.push(...theirs);
      g.stats.ties++;
    }

    /* ⑦ 冷却写入（含玩家「冰滴速冷」金卡冷却-1 与「星轨加速」彩卡冷却-1） */
    const applyCd = (cards, cut, isMeSide) => {
      for (const c of cards) {
        if (c.blank) continue;
        let L = cdFix.has(c) ? cdFix.get(c) : c.cdL;
        if (isMeSide) {
          if (mods.goldFastCd && c.q === '金') L = Math.max(0, L - 1);
          if (mods.caiFastCd && c.q === '彩' && !cdFix.has(c)) L = Math.max(0, L - 1);
        }
        L = Math.max(0, L - cut);
        c.cdUntil = L > 0 ? R + L : undefined;
      }
    };
    applyCd(mine, cutMe, true);
    applyCd(theirs, cutAi, false);

    /* ⑧ ☂ 重置洗牌 */
    if (umb) {
      const mN = specOf(g.me.hand).length;
      const aN = specOf(g.ai.hand).length;
      const mSp = specOf(g.me.hand), aSp = specOf(g.ai.hand);
      g.me.hand = g.me.hand.filter((c) => c.blank);
      g.ai.hand = g.ai.hand.filter((c) => c.blank);
      for (const c of mSp.concat(aSp)) { c.cdUntil = undefined; c.seen = false; g.deck.push(c); }
      shuffle(g.deck, g.rng);
      for (let i = 0; i < mN && g.deck.length; i++) g.me.hand.push(g.deck.pop());
      for (let i = 0; i < aN && g.deck.length; i++) g.ai.hand.push(g.deck.pop());
      g.dealUntil = Math.max(g.dealUntil, R + 5);
    }

    /* ⑨ ☀️ 抽牌与余晖（含玩家「余晖共振」+N 抽） */
    if (!umb) {
      for (const side of ['me', 'ai']) {
        const hand = side === 'me' ? g.me.hand : g.ai.hand;
        const play = PLAY[side];
        let drew = 0;
        if (live[side] && hasCai(play, '☀️')) {
          const want = 1 + (side === 'me' ? mods.sunExtraDraw : 0);
          for (let i = 0; i < want && g.deck.length; i++) { hand.push(g.deck.pop()); drew++; }
          fx(side, '☀️');
        }
        const sunInHand = hand.find((c) => isCai(c) && c.type === '☀️' && play.indexOf(c) < 0);
        if (sunInHand && sunInHand.cdUntil !== undefined && sunInHand.cdUntil >= R) {
          const gCount = play.filter((c) => !c.blank && !isCai(c) && c.type === '☀️').length;
          if (gCount > 0) {
            const want = gCount + (side === 'me' ? mods.sunExtraDraw : 0);
            for (let i = 0; i < want && g.deck.length; i++) { hand.push(g.deck.pop()); drew++; }
            fx(side, '☀️', '余晖');
          }
        }
      }
    }

    /* ⑩ 🌙 弃牌斩杀 */
    let kill = null;
    if (!umb) {
      if (live.me && hasCai(mine, '🌙')) {
        fx('me', '🌙');
        if (specOf(g.ai.hand).length > 0) {
          autoDrop(g, 'ai', 1);
          if (playSpecials(g.ai.hand, R + 1) === 0 && (R + 1 > g.dealUntil || g.deck.length === 0)) kill = 'me';
        }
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

  return {
    TYPES, QUAL, CDL, QLIST, PER_TYPE,
    BASE_HAND_CAP, BASE_PACK_CAP, MAX_LOADOUT, END_CAP,
    makeRng, shuffle, makePool64, makeBlank, cardFromId, compileMods,
    specOf, sumPts, isPlayable, cdLeft, playIdx, playSpecials, isCai, hasCai, partnerOf,
    newBattle, nextRound, resolveRound, afterRound, tailCheck,
    discardNeed, discardWhy, applyDiscard, handCapOf, overCount,
    rollCardsFromRemaining, rollEliteDrop
  };
})();
