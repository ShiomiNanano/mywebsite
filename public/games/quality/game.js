/* ============================================================================
   幻梦牌 · 日系和纸文库重置版 — 核心交互、AI、音效、段位与复盘 (game.js)
   ----------------------------------------------------------------------------
   · 唯一规则真源仍在 engine.js（本文件绝不重复定义 makeDeck / resolveRound）
   · 保留全部 v8.3 规则、四档 AI、七段位云端同步、连胜彩蛋、六维综合分与离线复盘格式
   · 升级：朝/夕/夜同步、定制塔罗 SVG 牌面、选牌战术预演、☀️余晖与防锁死预警、
     三拍翻牌碰撞动画、段位风云榜弹窗、异步懒加载 406KB 采样音效
   ============================================================================ */

/* ===================== AI（四档，与 v8.3 参数一致） ===================== */
const LEVEL = {
  easy: { mode: 'easy' },
  normal: { mode: 'greedy' },
  hard: {
    mode: 'shadow', K: 8, maxc: 12, lateK: 12, lateMaxc: 14,
    wB: 0.45, wT: 0.10, wD: 0.45, eps: 0.08, miss: 0.06, lateSpec: 4, lateOpp: 2
  },
  nightmare: {
    mode: 'shadow', K: 200, maxc: 36, lateK: 360, lateMaxc: 54,
    wB: 0.80, wT: 0.10, wD: 0.10, eps: 0.02, miss: 0, lateSpec: 4, lateOpp: 2
  }
};
const NMV = { card: 8.0, play: 0.5, pts: 0.1, col: 1.5 };

const pairsOf = (a) => {
  const r = [];
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) r.push([a[i], a[j]]);
  return r;
};

/* 影子解算器：无副作用单步推演 */
function simOutcome(g, selfHand, oppHand, mine, theirs) {
  const R = g.round;
  const sLeft = selfHand.filter((c) => mine.indexOf(c) < 0);
  const oLeft = oppHand.filter((c) => theirs.indexOf(c) < 0);
  const sealedSelf = hasCai(theirs, '🐋');
  const sealedOpp = hasCai(mine, '🐋');
  const rawS = sumPts(mine), rawO = sumPts(theirs);

  let umb = false;
  if (rawS === rawO) {
    if (!sealedSelf && hasCai(mine, '☂')) umb = true;
    else if (!sealedOpp && hasCai(theirs, '☂')) umb = true;
  }

  let sP = rawS, oP = rawO;
  const cdFix = new Map();
  if (!umb) {
    for (const c of mine) {
      if (sealedSelf || !isCai(c)) continue;
      const pc = partnerOf(mine, c);
      if (!pc) continue;
      if (c.type === '☘️' && isCai(pc)) { sP += 1; cdFix.set(c, 3); }
      if (c.type === '༄' && !isCai(pc)) oP -= ((!pc.blank && pc.type === '༄') ? 2 : 1);
    }
    for (const c of theirs) {
      if (sealedOpp || !isCai(c)) continue;
      const pc = partnerOf(theirs, c);
      if (!pc) continue;
      if (c.type === '☘️' && isCai(pc)) { oP += 1; cdFix.set(c, 3); }
      if (c.type === '༄' && !isCai(pc)) sP -= ((!pc.blank && pc.type === '༄') ? 2 : 1);
    }
  }
  for (const side of [mine, theirs]) {
    for (const c of side) {
      if (!isCai(c) || c.type !== '🐋') continue;
      const pc = partnerOf(side, c);
      if (!pc) continue;
      cdFix.set(c, Math.max(1, 2 + (isCai(pc) ? 2 : pc.q === '金' ? 1 : -1)));
    }
  }

  let res, cutS = 0, cutO = 0;
  if (umb) {
    res = 'tie';
  } else {
    res = sP > oP ? 'win' : sP < oP ? 'lose' : 'tie';
    if (res === 'lose' && !sealedSelf && hasCai(mine, '🌈')) { res = 'tie'; cutS = 1; }
    else if (res === 'win' && !sealedOpp && hasCai(theirs, '🌈')) { res = 'tie'; cutO = 1; }
  }

  const coffeeKeep = (arr) => {
    const c = arr.find((x) => isCai(x) && x.type === '☕️');
    if (!c) return null;
    const pc = partnerOf(arr, c);
    if (!pc || isCai(pc)) return null;
    return c;
  };
  const sKeep = (res === 'lose' && !sealedSelf) ? coffeeKeep(mine) : null;
  const oKeep = (res === 'win' && !sealedOpp) ? coffeeKeep(theirs) : null;

  let sF = sLeft.slice(), oF = oLeft.slice();
  if (res === 'win') {
    sF = sF.concat(mine, specOf(theirs).filter((c) => c !== oKeep));
    if (oKeep) oF.push(oKeep);
    oF = oF.concat(theirs.filter((c) => c.blank));
  } else if (res === 'lose') {
    oF = oF.concat(theirs, specOf(mine).filter((c) => c !== sKeep));
    if (sKeep) sF.push(sKeep);
    sF = sF.concat(mine.filter((c) => c.blank));
  } else {
    sF = sF.concat(mine); oF = oF.concat(theirs);
  }

  const cdMap = new Map();
  for (const c of mine) if (!c.blank) cdMap.set(c, Math.max(0, (cdFix.has(c) ? cdFix.get(c) : c.cdL) - cutS));
  for (const c of theirs) if (!c.blank) cdMap.set(c, Math.max(0, (cdFix.has(c) ? cdFix.get(c) : c.cdL) - cutO));
  const cdAt = (c) => {
    if (cdMap.has(c)) { const L = cdMap.get(c); return L > 0 ? R + L : -1; }
    return c.cdUntil === undefined ? -1 : c.cdUntil;
  };

  let deal = g.dealUntil;
  if (umb) deal = Math.max(deal, R + 5);

  const sunN = (play, hand, blocked) => {
    let n = blocked ? 0 : (hasCai(play, '☀️') ? 1 : 0);
    const s = hand.find((c) => isCai(c) && c.type === '☀️' && play.indexOf(c) < 0);
    if (s && cdAt(s) >= R) n += play.filter((c) => !c.blank && !isCai(c) && c.type === '☀️').length;
    return n;
  };
  const sD = sunN(mine, sF, sealedSelf), oD = sunN(theirs, oF, sealedOpp);

  let sSpec = specOf(sF).length, oSpec = specOf(oF).length;
  let sPl = sF.filter((c) => !c.blank && cdAt(c) < R + 1).length;
  let oPl = oF.filter((c) => !c.blank && cdAt(c) < R + 1).length;
  let sPts = sumPts(specOf(sF)), oPts = sumPts(specOf(oF));
  const sC = specOf(sF).filter(isCai).length, oC = specOf(oF).filter(isCai).length;
  sSpec += sD; sPl += sD; oSpec += oD; oPl += oD; sPts += sD * 1.5; oPts += oD * 1.5;

  let kill = null;
  if (!sealedSelf && hasCai(mine, '🌙') && oSpec > 0) {
    oSpec -= 1; oPl = Math.max(0, oPl - 1); oPts = Math.max(0, oPts - 1);
    if (oPl === 0) kill = 'self';
  }
  if (!sealedOpp && hasCai(theirs, '🌙') && sSpec > 0) {
    sSpec -= 1; sPl = Math.max(0, sPl - 1); sPts = Math.max(0, sPts - 1);
    if (sPl === 0) kill = 'opp';
  }
  sSpec = Math.min(sSpec, CONF.cap); oSpec = Math.min(oSpec, CONF.cap);
  sPl = Math.min(sPl, sSpec); oPl = Math.min(oPl, oSpec);

  return { res, sSpec, oSpec, sPl, oPl, sPts, oPts, sC, oC, deal, kill, rawS, rawO, sP, oP, umb, sealedSelf, sealedOpp, sKeep, oKeep, sD, oD, cutS, cutO };
}

function nmValue(o, R, nmv) {
  if (o.kill === 'self') return 1e4;
  if (o.kill === 'opp') return -1e4;
  if (o.oSpec === 0) return 1e4;
  if (o.sSpec === 0) return -1e4;
  const W = nmv || NMV;
  const wd = (R + 1) <= o.deal;
  let v = W.card * (o.sSpec - o.oSpec) + W.play * (o.sPl - o.oPl) + W.pts * (o.sPts - o.oPts) + W.col * (o.sC - o.oC);
  if (o.oPl === 0) v += (wd ? 2 : 400);
  if (o.sPl === 0) v -= (wd ? 4 : 400);
  return v;
}

function shadowPick(g, side, cfg, profile) {
  const R = g.round;
  const self = side === 'me' ? g.me : g.ai;
  const opp = side === 'me' ? g.ai : g.me;
  const late = specOf(self.hand).length <= cfg.lateSpec || playSpecials(opp.hand, R) <= cfg.lateOpp;
  const K = late ? cfg.lateK : cfg.K;
  const MAXC = late ? cfg.lateMaxc : cfg.maxc;

  let cand = pairsOf(playIdx(self.hand, R));
  if (!cand.length) return [];
  const sumOf = (p) => self.hand[p[0]].pts + self.hand[p[1]].pts;
  if (cand.length > MAXC) {
    const s = cand.slice().sort((a, b) => sumOf(b) - sumOf(a));
    const h = Math.max(1, Math.floor(MAXC / 2));
    cand = s.slice(0, h).concat(s.slice(s.length - h));
  }

  const selfIds = new Set(self.hand.map((c) => c.id));
  const pool = g.master.filter((c) => !selfIds.has(c.id) && !c.seen);
  const known = g.master.filter((c) => c.seen && !selfIds.has(c.id));
  const need = Math.max(0, specOf(opp.hand).length - known.length);
  const hm = g.pstat.n > 0 ? g.pstat.totSum / g.pstat.n : 3.0;

  const dist = [];
  for (let k = 0; k < K; k++) {
    const pool2 = pool.slice();
    const pick = [];
    for (let i = 0; i < need && pool2.length; i++) {
      const j = i + Math.floor(g.airy() * (pool2.length - i));
      const t = pool2[i]; pool2[i] = pool2[j]; pool2[j] = t; pick.push(pool2[i]);
    }
    const hand = known.concat(pick).concat([makeBlank()]);
    const idx = playIdx(hand, R);
    if (idx.length < 2) continue;
    const cs = pairsOf(idx).map((p) => ({ pts: hand[p[0]].pts + hand[p[1]].pts, pl: [hand[p[0]], hand[p[1]]] }))
      .sort((a, b) => b.pts - a.pts);
    const near = cs.reduce((a, b) => (Math.abs(b.pts - hm) < Math.abs(a.pts - hm) ? b : a));
    if (cfg.wB > 0) dist.push({ hand, play: cs[0].pl, w: cfg.wB / K });
    if (cfg.wT > 0) dist.push({ hand, play: near.pl, w: cfg.wT / K });
    if (cfg.wD > 0) dist.push({ hand, play: cs[cs.length - 1].pl, w: cfg.wD / K });
  }
  if (!dist.length) return cand[0];

  const vals = [];
  let bv = -Infinity, best = cand[0];
  for (const p of cand) {
    const myPlay = [self.hand[p[0]], self.hand[p[1]]];
    let v = 0;
    for (const d of dist) {
      const sim = simOutcome(g, self.hand, d.hand, myPlay, d.play);
      let sc = nmValue(sim, R, profile && profile.nmv);
      if (profile && profile.styleBonus) sc += profile.styleBonus(sim, myPlay, d.play, self.hand, g, R);
      v += d.w * sc;
    }
    vals.push([p, v]);
    if (v > bv) { bv = v; best = p; }
  }

  if (cfg.miss && g.airy() < cfg.miss) {
    const near = vals.slice().sort((a, b) => b[1] - a[1]).slice(1, 4);
    if (near.length) return near[Math.floor(g.airy() * near.length)][0];
  }
  const tol = Math.abs(bv) * (cfg.eps || 0);
  if (tol > 0) {
    const caiCount = (p) => (isCai(self.hand[p[0]]) ? 1 : 0) + (isCai(self.hand[p[1]]) ? 1 : 0);
    const tied = vals.filter((x) => bv - x[1] <= tol);
    if (tied.length > 1) {
      tied.sort((a, b) => caiCount(a[0]) - caiCount(b[0]) || b[1] - a[1]);
      return tied[0][0];
    }
  }
  return best;
}

function pickPairs(g, side, difficulty, ctx) {
  if (side === 'ai' && g && g._mode === 'rogue' && g._rogue) {
    const rDiff = g._rogue.enemyAi || 'easy';
    const rCfg = LEVEL[rDiff] || LEVEL.easy;
    const meR = g.ai;
    const idxR = playIdx(meR.hand, g.round);
    const pairsR = pairsOf(idxR);
    if (!pairsR.length) return [];
    if (rCfg.mode === 'shadow') {
      const p = shadowPick(g, side, rCfg);
      if (p && p.length) return p;
    }
    const sumR = (p) => meR.hand[p[0]].pts + meR.hand[p[1]].pts;
    if (rCfg.mode === 'easy') {
      if (g.airy() < 0.5) {
        let b = pairsR[0], bv = 1e9;
        for (const p of pairsR) { const v = sumR(p); if (v < bv) { bv = v; b = p; } }
        return b;
      }
      return pairsR[Math.floor(g.airy() * pairsR.length)];
    }
    return pairsR.slice().sort((a, b) => sumR(b) - sumR(a))[0];
  }
  if (side === 'ai' && g && g._mode === 'tea' && g._char) {
    if (g._char.omniscient && window.TeaTable && TeaTable.omniscientPick && ctx && ctx.playerPlay) {
      const op = TeaTable.omniscientPick(g, g._char, ctx.playerPlay, ctx.playerFullHand);
      if (op && op.length) return op;
    }
    const p = shadowPick(g, side, g._char.aiCfg, g._char);
    if (p && p.length) return p;
  }
  const cfg = LEVEL[difficulty] || LEVEL.normal;
  const me = side === 'me' ? g.me : g.ai;
  const idx = playIdx(me.hand, g.round);
  const pairs = pairsOf(idx);
  if (!pairs.length) return [];
  const sum = (p) => me.hand[p[0]].pts + me.hand[p[1]].pts;

  if (cfg.mode === 'shadow') {
    const p = shadowPick(g, side, cfg);
    if (p && p.length) return p;
  }
  if (cfg.mode === 'easy') {
    if (g.airy() < 0.5) {
      let b = pairs[0], bv = 1e9;
      for (const p of pairs) { const v = sum(p); if (v < bv) { bv = v; b = p; } }
      return b;
    }
    return pairs[Math.floor(g.airy() * pairs.length)];
  }
  const bySum = pairs.slice().sort((a, b) => sum(b) - sum(a));
  return bySum[0];
}

/* ===================== 顶层状态（pvp.js 共用） ===================== */
const $ = (id) => document.getElementById(id);
let g = null, sel = [], phase = 'ready', STARTED = false, msg = '';
let playTimers = [];
let clashState = null;
let GAME_MODE = 'classic';
let TEA_CHAR = null;
let TEA_LAST_TALK_R = -9;
let TEA_TYPE_TIMER = 0;

const HOURGLASS_SVG = '<svg class="dc-hg-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2.2h8M4 13.8h8M4.8 2.2v2.2c0 1.4 1.4 2.6 3.2 3.6 1.8-1 3.2-2.2 3.2-3.6V2.2M4.8 13.8v-2.2c0-1.4 1.4-2.6 3.2-3.6 1.8 1 3.2 2.2 3.2 3.6v2.2"/><path d="M6.4 12.2h3.2" stroke-width="1.3"/></svg>';

function isTeaMatch() {
  return !!(g && g._mode === 'tea' && g._char);
}
function isRogueMatch() {
  return !!(g && g._mode === 'rogue' && g._rogue && window.RogueEngine);
}
function isNightmareActive() {
  if (!g || g._pvp) return false;
  if (g._mode === 'rogue') return !!(g._rogue && g._rogue.isBoss);
  if (g._mode === 'tea') return !!(g._char && g._char.eclipse);
  return aiLevel() === 'nightmare';
}

/* 引擎分流桥：仅肉鸽战局走 RogueEngine（64张牌池+祝福），经典与茶话厅 100% 原样走 engine.js */
function engResolveRound(g2, mine, theirs) {
  return (g2 && g2._mode === 'rogue' && window.RogueEngine) ? RogueEngine.resolveRound(g2, mine, theirs) : resolveRound(g2, mine, theirs);
}
function engAfterRound(g2, res) {
  return (g2 && g2._mode === 'rogue' && window.RogueEngine) ? RogueEngine.afterRound(g2, res) : afterRound(g2, res);
}
function engNextRound(g2) {
  return (g2 && g2._mode === 'rogue' && window.RogueEngine) ? RogueEngine.nextRound(g2) : nextRound(g2);
}
function engApplyDiscard(g2, side, cards) {
  return (g2 && g2._mode === 'rogue' && window.RogueEngine) ? RogueEngine.applyDiscard(g2, side, cards) : applyDiscard(g2, side, cards);
}
function engTailCheck(g2) {
  return (g2 && g2._mode === 'rogue' && window.RogueEngine) ? RogueEngine.tailCheck(g2) : tailCheck(g2);
}
function engDiscardNeed(g2) {
  return (g2 && g2._mode === 'rogue' && window.RogueEngine) ? RogueEngine.discardNeed(g2) : discardNeed(g2);
}
function engDiscardWhy(g2) {
  return (g2 && g2._mode === 'rogue' && window.RogueEngine) ? RogueEngine.discardWhy(g2) : discardWhy(g2);
}
function engHandCap(g2) {
  return (g2 && g2._mode === 'rogue' && window.RogueEngine) ? RogueEngine.handCapOf(g2, 'me') : CONF.cap;
}
function engIsSin(c) {
  return !!(c && !c.blank && (c.sin || c.q === '罪'));
}
function engCanMeCastSin() {
  return isRogueMatch() && !!(g._rogue && g._rogue.mods && g._rogue.mods.sinForbiddenCast);
}
function engIsPlayableMe(c, round) {
  if (!c) return false;
  if (engIsSin(c) && !engCanMeCastSin()) return false;
  return isPlayable(c, round);
}

function clearPlayTimers() {
  while (playTimers.length) clearTimeout(playTimers.shift());
}

/* ===================== 朝 / 夕 / 夜 主题切换（同步主站 daydream-jp-mood） ===================== */
const MOODS = [
  {
    id: 'morning', label: '朝', tc: '#f7f3eb',
    svg: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10" cy="10" r="3.6"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"/></svg>'
  },
  {
    id: 'dusk', label: '夕', tc: '#f4e6d8',
    svg: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14.5h14M5.5 14.5a4.5 4.5 0 0 1 9 0M10 5v2.2M4.8 8.3l1.5 1.5M15.2 8.3l-1.5 1.5"/></svg>'
  },
  {
    id: 'night', label: '夜', tc: '#0b101b',
    svg: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15.6 12.2A6.2 6.2 0 0 1 7.8 4.4a6.4 6.4 0 1 0 7.8 7.8z"/></svg>'
  },
];

const SFX_SVG_ON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8v4h3.2L11 15.5v-11L6.7 8H3.5z"/><path d="M14 7.5a3.8 3.8 0 0 1 0 5M16.2 5.4a6.8 6.8 0 0 1 0 9.2"/></svg>';
const SFX_SVG_OFF = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8v4h3.2L11 15.5v-11L6.7 8H3.5z"/><path d="M14 8l3.5 4M17.5 8L14 12"/></svg>';

function currentMood() {
  const m = document.documentElement.getAttribute('data-mood') || 'morning';
  return MOODS.find((x) => x.id === m) || MOODS[0];
}
function applyMood(id) {
  const m = MOODS.find((x) => x.id === id) || MOODS[0];
  document.documentElement.setAttribute('data-mood', m.id);
  try { localStorage.setItem('daydream-jp-mood', m.id); } catch (e) {}
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', m.tc);
  const ic = $('moodIcon'), lb = $('moodLbl');
  if (ic) ic.innerHTML = m.svg;
  if (lb) lb.textContent = m.label;
}
function cycleMood() {
  const cur = currentMood();
  const next = MOODS[(MOODS.indexOf(cur) + 1) % MOODS.length];
  applyMood(next.id);
  sfx('ui');
}

/* ===================== 音效（物理卡纸拟音零延迟 + 重演出采样分项配平） ===================== */
const SFX = { ctx: null, master: null, dry: null, wet: null, sampleBus: null, noise: null, ir: null, on: true, vol: 0.62 };
const SFX_KEY = 'qc_sound';
const SFX_SAMPLE = { buf: {}, started: false, scriptLoaded: false };
/* 保留的精华采样独立增益配平（压平峰值，与咖啡馆 BGM / 轻盈卡纸声和谐融合） */
const SFX_SAMPLE_GAIN = {
  skill_a: 0.36,
  whale:   0.58,
  umb:     0.40,
  rainbow: 0.44,
  moon:    0.52,
  win:     0.46,
  lose:    0.52,
  tie:     0.36
};

function sfxLoad() {
  try { if (localStorage.getItem(SFX_KEY) === '0') SFX.on = false; } catch (e) {}
}
function sfxSave() {
  try { localStorage.setItem(SFX_KEY, SFX.on ? '1' : '0'); } catch (e) {}
}
function sfxIR(c) {
  if (SFX.ir) return SFX.ir;
  const len = Math.floor(c.sampleRate * 1.5);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.0); }
  }
  SFX.ir = buf;
  return buf;
}
function sfxCtx() {
  if (SFX.ctx) return SFX.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    const c = new AC();
    SFX.ctx = c;
    SFX.master = c.createGain();
    SFX.master.gain.value = SFX.vol;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 6400;
    SFX.dry = c.createGain(); SFX.dry.gain.value = 1;
    SFX.wet = c.createGain(); SFX.wet.gain.value = 0.28;
    /* 采样独立温润低通总线，柔化老采样的尖锐高频瞬态 */
    SFX.sampleBus = c.createBiquadFilter();
    SFX.sampleBus.type = 'lowpass';
    SFX.sampleBus.frequency.value = 5400;
    SFX.sampleBus.Q.value = 0.65;
    SFX.sampleBus.connect(SFX.dry);
    const conv = c.createConvolver();
    conv.buffer = sfxIR(c);
    SFX.dry.connect(SFX.master);
    SFX.wet.connect(conv); conv.connect(SFX.master);
    SFX.master.connect(lp);
    if (c.createDynamicsCompressor) {
      const cp = c.createDynamicsCompressor();
      cp.threshold.value = -20; cp.knee.value = 18; cp.ratio.value = 3.5;
      cp.attack.value = 0.004; cp.release.value = 0.22;
      lp.connect(cp); cp.connect(c.destination);
    } else {
      lp.connect(c.destination);
    }
  } catch (e) { SFX.ctx = null; }
  return SFX.ctx;
}
function sfxNoise(c) {
  if (SFX.noise) return SFX.noise;
  const len = Math.floor(c.sampleRate * 1.5);
  const b = c.createBuffer(1, len, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  SFX.noise = b;
  return b;
}
function sfxOut(c, node, wet) {
  node.connect(SFX.dry);
  if (wet > 0 && SFX.wet) {
    const gn = c.createGain(); gn.gain.value = wet;
    node.connect(gn); gn.connect(SFX.wet);
  }
}
function sfxTone(c, f, dur, type, gain, at, glide, wet, detune) {
  const mk = (cents) => {
    const o = c.createOscillator(), gn = c.createGain();
    o.type = type || 'sine';
    if (cents && o.detune) o.detune.value = cents;
    o.frequency.setValueAtTime(f, at);
    if (glide && glide !== f) o.frequency.exponentialRampToValueAtTime(glide, at + dur * 0.9);
    gn.gain.setValueAtTime(0.0001, at);
    gn.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.025, dur * 0.3));
    gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(gn); sfxOut(c, gn, wet || 0);
    o.start(at); o.stop(at + dur + 0.04);
  };
  mk(0);
  if (detune) mk(detune);
}
function sfxNoiseHit(c, dur, gain, freq, q, at, wet, f2) {
  const buf = sfxNoise(c);
  const src = c.createBufferSource(), bp = c.createBiquadFilter(), gn = c.createGain();
  src.buffer = buf;
  bp.type = 'bandpass'; bp.frequency.setValueAtTime(freq, at); bp.Q.value = q || 1;
  if (f2 && f2 !== freq) bp.frequency.exponentialRampToValueAtTime(f2, at + dur * 0.9);
  gn.gain.setValueAtTime(0.0001, at);
  gn.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.02, dur * 0.3));
  gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp); bp.connect(gn); sfxOut(c, gn, wet || 0);
  const off = Math.random() * Math.max(0.01, buf.duration - dur - 0.06);
  src.start(at, off, dur + 0.04);
}
/* 物理亚麻卡纸摩擦微粒（Bandpass 扫频 + Highpass 去闷 + Lowpass 去齿音 + 随机噪声切片） */
function sfxPaperBurst(c, dur, fStart, fEnd, q, atk, gain, at, wet, hpFreq, lpFreq) {
  const buf = sfxNoise(c);
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(fStart, at);
  bp.Q.value = q || 1.3;
  if (fEnd && fEnd !== fStart) bp.frequency.exponentialRampToValueAtTime(fEnd, at + dur);
  const hp = c.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = hpFreq || 480; hp.Q.value = 0.7;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = lpFreq || 5600; lp.Q.value = 0.7;
  const gn = c.createGain();
  const a = Math.max(0.0015, Math.min(atk || 0.006, dur * 0.45));
  gn.gain.setValueAtTime(0.0001, at);
  gn.gain.linearRampToValueAtTime(gain, at + a);
  gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp); bp.connect(hp); hp.connect(lp); lp.connect(gn);
  sfxOut(c, gn, wet || 0);
  const off = Math.random() * Math.max(0.01, buf.duration - dur - 0.05);
  src.start(at, off, dur + 0.03);
}
/* 极短厚卡纸/木桌接触体感脉冲（<26ms，非乐音、无电子嘀声） */
function sfxCardBody(c, dur, fStart, fEnd, gain, at, wet) {
  const o = c.createOscillator(), gn = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(fStart, at);
  if (fEnd && fEnd !== fStart) o.frequency.exponentialRampToValueAtTime(fEnd, at + dur);
  gn.gain.setValueAtTime(0.0001, at);
  gn.gain.linearRampToValueAtTime(gain, at + Math.min(0.003, dur * 0.2));
  gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(gn); sfxOut(c, gn, wet || 0);
  o.start(at); o.stop(at + dur + 0.015);
}
/* 温润咖啡馆八音盒/风铃泛音（基频 + 极柔二次泛音） */
function sfxWarmTone(c, dur, fStart, fEnd, gain, at, atk, wet) {
  const a = Math.max(0.008, atk || 0.015);
  [[1, 0.84], [2, 0.16]].forEach(([mul, ratio]) => {
    const o = c.createOscillator(), gn = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(fStart * mul, at);
    if (fEnd && fEnd !== fStart) o.frequency.exponentialRampToValueAtTime(fEnd * mul, at + dur * 0.92);
    gn.gain.setValueAtTime(0.0001, at);
    gn.gain.linearRampToValueAtTime(gain * ratio, at + a);
    gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(gn); sfxOut(c, gn, wet || 0);
    o.start(at); o.stop(at + dur + 0.03);
  });
}
function sfxArp(c, freqs, dur, type, gain, at, step, wet, detune) {
  freqs.forEach((f, i) => sfxTone(c, f, dur, type, gain, at + i * step, 0, wet || 0, detune || 0));
}
function sfxKind(c, t, kind) {
  if (kind === 'whale') {
    sfxTone(c, 58, 1.05, 'sine', 0.20, t, 34, 0.12, 6);
    sfxTone(c, 186, 0.95, 'sine', 0.085, t + 0.06, 122, 0.48, 9);
    sfxTone(c, 372, 0.7, 'triangle', 0.03, t + 0.1, 248, 0.52);
    sfxNoiseHit(c, 0.55, 0.085, 520, 0.7, t, 0.45, 180);
  } else if (kind === 'umb') {
    sfxNoiseHit(c, 0.62, 0.22, 3800, 0.55, t, 0.32, 2100);
    sfxTone(c, 74, 0.5, 'sine', 0.11, t, 52, 0.1);
    [1760, 2349, 2637].forEach((f, i) => sfxTone(c, f, 0.16, 'sine', 0.095, t + 0.1 + i * 0.11, f * 0.86, 0.52));
  } else if (kind === 'rainbow') {
    sfxArp(c, [523.25, 659.25, 783.99, 1046.5, 1318.51], 0.62, 'triangle', 0.09, t + 0.02, 0.062, 0.5, 5);
    sfxTone(c, 261.63, 1.05, 'sine', 0.08, t, 0, 0.28);
  } else if (kind === 'moon') {
    sfxTone(c, 196, 1.2, 'sine', 0.12, t, 0, 0.55, 4);
    sfxTone(c, 392, 0.9, 'sine', 0.06, t + 0.01, 0, 0.55);
    sfxNoiseHit(c, 0.34, 0.10, 2400, 0.9, t + 0.5, 0.32, 700);
    sfxTone(c, 78, 0.42, 'sine', 0.17, t + 0.98, 44, 0.16);
  } else {
    sfxTone(c, 148, 0.55, 'sine', 0.13, t, 62, 0.18);
    sfxNoiseHit(c, 0.22, 0.11, 900, 0.8, t, 0.28);
  }
}
/* 仅将重演出技能与胜负结算映射到外部采样；卡牌交互(pick/deal/reveal等)全面改用真实物理卡纸拟音 */
function sfxKeyOf(name, kind) {
  if (name === 'heavy') return ['whale', 'umb', 'rainbow', 'moon'].indexOf(kind) >= 0 ? kind : '';
  if (name === 'skill') return 'skill_a';
  return ['win', 'lose', 'tie'].indexOf(name) >= 0 ? name : '';
}
function sfxB64Buf(b64) {
  const bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
  return u8.buffer;
}
function sfxPreload() {
  if (SFX_SAMPLE.started || !window.QC_SFX) return;
  const c = sfxCtx();
  if (!c || !c.decodeAudioData) return;
  SFX_SAMPLE.started = true;
  Object.keys(window.QC_SFX).forEach((k) => {
    if (!(k in SFX_SAMPLE_GAIN)) return;
    try {
      const p = c.decodeAudioData(sfxB64Buf(window.QC_SFX[k]));
      if (p && p.then) p.then((b) => { SFX_SAMPLE.buf[k] = b; }).catch(() => {});
      else SFX_SAMPLE.buf[k] = p;
    } catch (e) {}
  });
}
function sfxLazyLoadSamples() {
  if (SFX_SAMPLE.scriptLoaded || window.QC_SFX) return;
  SFX_SAMPLE.scriptLoaded = true;
  const s = document.createElement('script');
  s.src = '/games/quality/sfx-data.js';
  s.async = true;
  s.onload = () => { if (SFX.ctx) sfxPreload(); };
  document.body.appendChild(s);
}
function sfxPlaySample(key) {
  const b = SFX_SAMPLE.buf[key], c = SFX.ctx;
  if (!b || !c) return false;
  try {
    const src = c.createBufferSource();
    src.buffer = b;
    const gn = c.createGain();
    gn.gain.value = SFX_SAMPLE_GAIN[key] || 0.45;
    src.connect(gn);
    gn.connect(SFX.sampleBus || SFX.dry || SFX.master || c.destination);
    src.start();
    return true;
  } catch (e) { return false; }
}
function sfx(name, kind) {
  if (!SFX.on) return;
  const c = sfxCtx();
  if (!c) return;
  if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
  sfxPreload();
  const key = sfxKeyOf(name, kind);
  if (key && sfxPlaySample(key)) return;
  const t = c.currentTime + 0.001;
  const jit = 0.94 + Math.random() * 0.12; /* ±6% 微音高浮动，连点牌像真纸牌般有机自然 */

  if (name === 'pick') {
    /* 抽起/选中卡牌：厚亚麻卡纸上行轻滑 + 指尖轻弹（柔、脆、不刺耳） */
    sfxPaperBurst(c, 0.056, 1380 * jit, 2860 * jit, 1.35, 0.006, 0.34, t, 0.04, 560, 5400);
    sfxPaperBurst(c, 0.022, 3050 * jit, 2150 * jit, 2.1, 0.002, 0.19, t + 0.013, 0.03, 1200, 5800);
    sfxCardBody(c, 0.017, 220 * jit, 115 * jit, 0.062, t + 0.005, 0.02);
  } else if (name === 'unpick') {
    /* 取消选牌/放回卡包：柔和下行轻压落位 */
    sfxPaperBurst(c, 0.050, 2200 * jit, 1100 * jit, 1.25, 0.005, 0.28, t, 0.03, 420, 4600);
    sfxCardBody(c, 0.019, 168 * jit, 94 * jit, 0.062, t + 0.007, 0.02);
  } else if (name === 'place') {
    /* 两张牌轻盖上木桌：错落 64ms 柔和落桌 */
    [0, 0.064].forEach((off, i) => {
      const j = (i === 0 ? 1.0 : 0.94) * (0.97 + Math.random() * 0.06);
      sfxPaperBurst(c, 0.058, 1520 * j, 960 * j, 1.15, 0.011, 0.20, t + off, 0.03, 400, 3500);
      sfxCardBody(c, 0.020, 192 * j, 98 * j, 0.058, t + off + 0.016, 0.02);
    });
  } else if (name === 'deal') {
    /* 丝滑 3 张连发纸牌：咖啡馆木桌轻扫发牌 */
    [0, 0.072, 0.144].forEach((off, i) => {
      const j = (0.94 + i * 0.06) * (0.97 + Math.random() * 0.06);
      sfxPaperBurst(c, 0.082, 1020 * j, 2150 * j, 1.05, 0.016, 0.21, t + off, 0.04, 400, 3800);
      sfxCardBody(c, 0.018, 176 * j, 96 * j, 0.038, t + off + 0.040, 0.02);
    });
  } else if (name === 'reveal') {
    /* 翻牌亮底：单次极轻、干净丝滑的纸面轻翻（高频高频次触发零噪耳感） */
    sfxPaperBurst(c, 0.070, 1050 * jit, 1900 * jit, 1.05, 0.016, 0.16, t, 0.04, 380, 2900);
    sfxCardBody(c, 0.015, 160 * jit, 96 * jit, 0.032, t + 0.026, 0.02);
  } else if (name === 'discard') {
    /* 弃牌放回公共牌堆：轻盈下行纸面扫出 */
    sfxPaperBurst(c, 0.135, 2380 * jit, 760 * jit, 0.95, 0.016, 0.27, t, 0.05, 340, 4400);
    sfxPaperBurst(c, 0.088, 1480 * jit, 620 * jit, 1.1, 0.012, 0.20, t + 0.045, 0.04, 280, 3600);
  } else if (name === 'shrine_reroll') {
    /* 神龛单卡刷新：3 张连贯轻洗牌 Riffle + 一缕微弱星光泛音 */
    [0, 0.044, 0.088].forEach((off, i) => {
      const f = (1450 + i * 500) * jit;
      sfxPaperBurst(c, 0.040, f, f * 1.42, 1.55, 0.003, 0.28, t + off, 0.06, 650, 5800);
      sfxCardBody(c, 0.013, 210 + i * 26, 118, 0.042, t + off + 0.007, 0.02);
    });
    sfxWarmTone(c, 0.28, 1046.5, 1046.5, 0.036, t + 0.11, 0.014, 0.35);
  } else if (name === 'shrine_pick') {
    /* 神龛收下祝福：温润火漆压印 + 咖啡馆八音盒柔美和弦（不炸耳） */
    sfxPaperBurst(c, 0.052, 1180, 700, 1.1, 0.008, 0.19, t, 0.04, 320, 3400);
    sfxCardBody(c, 0.030, 162, 86, 0.082, t + 0.003, 0.04);
    sfxWarmTone(c, 0.65, 523.25, 523.25, 0.072, t + 0.02, 0.014, 0.38);
    sfxWarmTone(c, 0.60, 659.25, 659.25, 0.058, t + 0.085, 0.014, 0.40);
    sfxWarmTone(c, 0.72, 783.99, 783.99, 0.064, t + 0.155, 0.016, 0.44);
    sfxWarmTone(c, 0.62, 1046.5, 1046.5, 0.042, t + 0.225, 0.018, 0.46);
  } else if (name === 'brew_start') {
    /* 秘酿开炉：虹吸玻璃轻沸起泡 + 暖琥珀蓄能泛音 */
    sfxPaperBurst(c, 0.42, 420, 1480, 0.9, 0.08, 0.16, t, 0.16, 220, 3000);
    [0, 0.14, 0.28, 0.44, 0.58].forEach((off, i) => {
      sfxWarmTone(c, 0.18, 340 + i * 75, 420 + i * 95, 0.036, t + off, 0.014, 0.34);
    });
  } else if (name === 'brew_fizz') {
    /* 炉空逸散：轻盈星尘呼气散烟 + 极轻玻璃余震 */
    sfxPaperBurst(c, 0.32, 1650, 480, 0.85, 0.025, 0.18, t, 0.14, 220, 2800);
    sfxWarmTone(c, 0.38, 311.13, 246.94, 0.048, t + 0.03, 0.02, 0.35);
  } else if (name === 'brew_ok') {
    /* 普卡出炉：轻脆纸牌揭晓 + 温润瓷响 */
    sfxPaperBurst(c, 0.068, 1250 * jit, 2300 * jit, 1.15, 0.012, 0.22, t, 0.05, 420, 3800);
    sfxWarmTone(c, 0.46, 523.25, 523.25, 0.062, t + 0.02, 0.014, 0.35);
    sfxWarmTone(c, 0.42, 659.25, 659.25, 0.048, t + 0.08, 0.014, 0.38);
  } else if (name === 'brew_gold') {
    /* 鎏金出炉：温暖黄铜八音盒三和弦 */
    sfxPaperBurst(c, 0.072, 1500, 2900, 1.2, 0.010, 0.22, t, 0.06, 480, 4200);
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      sfxWarmTone(c, 0.56, f, f, 0.062 - i * 0.006, t + 0.02 + i * 0.062, 0.014, 0.42);
    });
  } else if (name === 'brew_jackpot') {
    /* 虹彩出炉 / 双倍三倍秘酿奇迹：绚烂而不刺耳的星光八音盒琶音 */
    sfxPaperBurst(c, 0.11, 1600, 3400, 1.1, 0.012, 0.20, t, 0.12, 520, 4600);
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      sfxWarmTone(c, 0.68, f, f, 0.064 - i * 0.005, t + 0.015 + i * 0.058, 0.014, 0.46);
    });
  } else if (name === 'world_ascend') {
    /* 「世界」八曜归穹汇聚：深邃星海共鸣 + 八声渐升星芒汇聚 */
    sfxTone(c, 130.81, 1.45, 'sine', 0.11, t, 196.0, 0.45, 5);
    sfxPaperBurst(c, 0.85, 360, 2600, 0.85, 0.25, 0.16, t + 0.05, 0.28, 180, 3800);
    [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => {
      sfxWarmTone(c, 0.48, f, f * 1.01, 0.042, t + 0.10 + i * 0.115, 0.018, 0.48);
    });
  } else if (name === 'world_claim') {
    /* 玩家亲手点击收下「世界」：恢宏而温润的圣堂星穹大三和弦 */
    sfxCardBody(c, 0.045, 140, 72, 0.10, t, 0.08);
    [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
      sfxWarmTone(c, 1.25, f, f, 0.058 - i * 0.004, t + 0.02 + i * 0.045, 0.022, 0.56);
    });
  } else if (name === 'curtain') {
    /* 远征幕帘转场：按场景气氛切换丝绒/亚麻轻拂 + 极柔和声 */
    if (kind === 'boss' || kind === 'elite') {
      sfxPaperBurst(c, 0.40, 340, 780, 0.85, 0.095, 0.22, t, 0.14, 140, 2200);
      sfxWarmTone(c, 0.72, 98.0, 92.5, 0.078, t + 0.04, 0.075, 0.30);
      sfxWarmTone(c, 0.65, 146.83, 138.59, 0.046, t + 0.12, 0.09, 0.35);
    } else if (kind === 'workshop') {
      sfxPaperBurst(c, 0.36, 460, 1320, 0.85, 0.085, 0.20, t, 0.14, 220, 3100);
      sfxWarmTone(c, 0.58, 440.0, 440.0, 0.046, t + 0.07, 0.055, 0.40);
      sfxWarmTone(c, 0.56, 659.25, 659.25, 0.038, t + 0.14, 0.065, 0.42);
    } else if (kind === 'shrine') {
      sfxPaperBurst(c, 0.34, 520, 1420, 0.85, 0.085, 0.21, t, 0.14, 240, 3400);
      sfxWarmTone(c, 0.56, 523.25, 523.25, 0.046, t + 0.08, 0.055, 0.42);
      sfxWarmTone(c, 0.54, 783.99, 783.99, 0.036, t + 0.15, 0.065, 0.45);
    } else if (kind === 'battle') {
      sfxPaperBurst(c, 0.32, 460, 1280, 0.9, 0.075, 0.22, t, 0.12, 200, 3000);
      sfxCardBody(c, 0.034, 155, 86, 0.068, t + 0.09, 0.08);
      sfxWarmTone(c, 0.46, 293.66, 293.66, 0.045, t + 0.07, 0.05, 0.30);
    } else {
      sfxPaperBurst(c, 0.34, 480, 1220, 0.85, 0.085, 0.21, t, 0.12, 220, 3100);
      sfxPaperBurst(c, 0.26, 1120, 440, 0.9, 0.05, 0.14, t + 0.21, 0.10, 200, 2700);
      sfxWarmTone(c, 0.52, 392.0, 392.0, 0.044, t + 0.07, 0.055, 0.36);
      sfxWarmTone(c, 0.48, 587.33, 587.33, 0.034, t + 0.13, 0.065, 0.38);
    }
  } else if (name === 'ui') {
    /* 弹窗/模式切换/按钮：极克制的温润陶瓷木轻响 */
    sfxCardBody(c, 0.014, 920 * jit, 460 * jit, 0.048, t, 0.03);
    sfxPaperBurst(c, 0.020, 1820 * jit, 1220 * jit, 1.8, 0.002, 0.12, t, 0.02, 700, 4000);
  } else if (name === 'skill') {
    sfxWarmTone(c, 0.48, 880, 880, 0.085, t, 0.015, 0.40);
    sfxWarmTone(c, 0.38, 1318.5, 1318.5, 0.052, t + 0.035, 0.015, 0.44);
  } else if (name === 'heavy') {
    sfxKind(c, t, kind);
  } else if (name === 'win') {
    sfxArp(c, [523.25, 659.25, 783.99, 1046.5], 0.68, 'triangle', 0.095, t, 0.085, 0.38, 4);
    sfxTone(c, 130.81, 0.95, 'sine', 0.07, t, 0, 0.22);
  } else if (name === 'lose') {
    sfxTone(c, 311.13, 0.58, 'sine', 0.10, t, 259.66, 0.38);
    sfxTone(c, 207.65, 0.82, 'sine', 0.058, t + 0.12, 0, 0.42);
  } else if (name === 'tie') {
    sfxTone(c, 392, 0.48, 'sine', 0.075, t, 0, 0.44);
    sfxTone(c, 523.25, 0.44, 'sine', 0.05, t + 0.06, 0, 0.44);
  } else if (name === 'omen') {
    /* 噩梦降临：深海低沉共鸣 + 幽暗五度泛音 */
    sfxTone(c, 54, 1.32, 'sine', 0.18, t, 34, 0.22, 5);
    sfxTone(c, 155.56, 1.02, 'triangle', 0.055, t + 0.08, 146.83, 0.58);
    sfxTone(c, 220, 0.88, 'sine', 0.03, t + 0.16, 207.65, 0.62);
    sfxNoiseHit(c, 0.62, 0.065, 360, 0.8, t, 0.48, 140);
  } else if (name === 'sin') {
    /* 七原罪专属低沉压迫感音效：深渊次低频重锤 + 暗沉小二度铜钟共鸣 + 滞重空气震波 */
    const baseMap = { pride: 65.4, greed: 61.7, lust: 58.3, envy: 55.0, gluttony: 49.0, wrath: 73.4, sloth: 46.2 };
    const root = baseMap[kind] || 55.0;
    sfxTone(c, root, 1.48, 'sine', 0.24, t, root * 0.72, 0.26);
    sfxTone(c, root * 1.5, 1.18, 'triangle', 0.11, t + 0.02, root * 1.414, 0.34, -8);
    sfxTone(c, root * 2.0, 0.96, 'sawtooth', 0.045, t + 0.05, root * 1.88, 0.46, 11);
    sfxTone(c, root * 3.16, 0.74, 'triangle', 0.038, t + 0.09, root * 2.98, 0.54, -14);
    sfxNoiseHit(c, 0.58, 0.095, 290, 0.95, t, 0.44, 95);
    sfxNoiseHit(c, 0.36, 0.052, 680, 1.4, t + 0.08, 0.38, 220);
  }
}

let omenIntroTimer = 0;
function playOmenIntro(isHaunt, customKicker, customTitle) {
  const el = $('omenIntro');
  if (!el) return;
  clearTimeout(omenIntroTimer);
  const k = $('omenIntroKicker'), t = $('omenIntroTitle');
  if (k) k.textContent = customKicker || (isHaunt ? 'OMEN · REWARD ×2' : 'NIGHTMARE · UNOBSERVABLE');
  if (t) t.textContent = customTitle || (isHaunt ? '它盯上你了 · 本局胜分 ×2' : '噩梦 · 观测已遮蔽');
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  sfx('omen');
  omenIntroTimer = setTimeout(() => { el.classList.remove('on'); }, 1250);
}

/* ===================== 段位系统与云端同步 ===================== */
const TIERS = [
  { name: '浅眠初客',     min: 0,    ai: 'easy' },
  { name: '云游熟客',     min: 500,  ai: 'normal' },
  { name: '半醒学徒',     min: 1200, ai: 'normal' },
  { name: '梦游咖啡师',   min: 2000, ai: 'hard' },
  { name: '日光调梦师',   min: 3000, ai: 'hard' },
  { name: '清醒造梦官',   min: 4200, ai: 'nightmare' },
  { name: '白日梦掌梦人', min: 6000, ai: 'nightmare' }
];
const loadRank = () => {
  try { return JSON.parse(localStorage.getItem('qc_rank') || 'null') || { rating: 0, wins: 0, losses: 0, streak: 0, omen: 0 }; }
  catch (e) { return { rating: 0, wins: 0, losses: 0, streak: 0, omen: 0 }; }
};
const saveRank = (r) => { try { localStorage.setItem('qc_rank', JSON.stringify(r)); } catch (e) {} };
const tierOf = (rating) => { let t = TIERS[0]; for (const x of TIERS) if (rating >= x.min) t = x; return t; };
let RANK = loadRank();
if (typeof RANK.streak !== 'number') RANK.streak = 0;
if (typeof RANK.omen !== 'number') RANK.omen = 0;

const omenChance = (n) => (n >= 5 ? 0.45 : n === 4 ? 0.30 : n === 3 ? 0.20 : 0);
const STREAK_FROM = 3;
const streakBonusOf = (n) => (n >= STREAK_FROM ? 3 * n : 0);
const SYNC = { online: false, guest: false, note: '' };
const escT = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function bonusTxt(double, streak, score) {
  const parts = [];
  if (typeof score === 'number' && isFinite(score)) parts.push('综合 ' + score);
  if (streak) parts.push('连胜 +' + streak);
  if (double) parts.push('噩梦 ×2');
  return parts.length ? '（' + parts.join(' · ') + '）' : '';
}
function lossDeduction(score) {
  const s = typeof score === 'number' && isFinite(score) ? Math.max(0, Math.min(100, score)) : 0;
  return Math.max(0, Math.min(34, Math.round((100 - s) / 3)));
}

function paintRank() {
  const t = tierOf(RANK.rating);
  const idx = TIERS.indexOf(t);
  const nameEl = $('rankName');
  const scoreEl = $('rankScore');
  const plaque = $('rankPlaque');
  if (nameEl) nameEl.textContent = t.name;
  if (plaque) plaque.setAttribute('data-tier', String(idx));
  if (scoreEl) scoreEl.textContent = RANK.rating + ' 分' + (RANK.streak >= 2 ? ' · ' + RANK.streak + '连胜' : '');
  paintRankModalHero();
}

function paintSync(note) {
  const dot = $('rankSyncDot');
  if (dot) dot.classList.toggle('online', !!SYNC.online);
  const el = $('rankSync');
  if (el) el.textContent = SYNC.online ? '● 已同步到云端' : (note || SYNC.note || '○ 本地段位 · 登录后可上榜');
}

function paintRankModalHero() {
  const t = tierOf(RANK.rating);
  const idx = TIERS.indexOf(t);
  const nextT = TIERS[idx + 1] || null;
  if ($('rankHeroTier')) $('rankHeroTier').textContent = t.name;
  if ($('rankHeroPts')) $('rankHeroPts').textContent = String(RANK.rating);
  const fill = $('rankProgFill');
  const hint = $('rankNextHint');
  if (nextT) {
    const pct = Math.max(0, Math.min(100, ((RANK.rating - t.min) / (nextT.min - t.min)) * 100));
    if (fill) fill.style.width = pct.toFixed(1) + '%';
    if (hint) hint.textContent = '距离「' + nextT.name + '」还差 ' + Math.max(0, nextT.min - RANK.rating) + ' 分';
  } else {
    if (fill) fill.style.width = '100%';
    if (hint) hint.textContent = '已达咖啡馆最高段位 · 白日梦掌梦人';
  }
  const w = RANK.wins | 0, l = RANK.losses | 0, tot = w + l;
  if ($('rsWins')) $('rsWins').textContent = String(w);
  if ($('rsLosses')) $('rsLosses').textContent = String(l);
  if ($('rsRate')) $('rsRate').textContent = tot ? Math.round((w / tot) * 100) + '%' : '—';
  if ($('rsStreak')) $('rsStreak').textContent = String(RANK.streak | 0);
  const strip = $('rankTiersStrip');
  if (strip) {
    strip.innerHTML = TIERS.map((x, i) =>
      '<span class="rt-chip' + (i === idx ? ' is-cur' : '') + '">' + x.name + ' · ' + x.min + '</span>'
    ).join('');
  }
}

async function loadRankLeaderboard() {
  const list = $('rankBoardList');
  if (!list) return;
  list.innerHTML = '<li class="rank-empty">正在读取咖啡馆榜单…</li>';
  try {
    const r = await fetch('/api/games/rank/tops', { credentials: 'same-origin', cache: 'no-store' });
    const j = await r.json();
    const tops = (j && Array.isArray(j.tops)) ? j.tops : [];
    if (!tops.length) {
      list.innerHTML = '<li class="rank-empty">虚位以待 · 打完一局即可上榜</li>';
      return;
    }
    const medals = ['👑', '②', '③', '④', '⑤', '⑥'];
    list.innerHTML = tops.slice(0, 6).map((x, i) =>
      '<li><span class="rk">' + (medals[i] || (i + 1)) + '</span>'
      + '<span class="nm">' + escT(x.username || '旅人') + '</span>'
      + '<span class="tr">' + escT(x.tier || tierOf(x.rating || 0).name) + '</span>'
      + '<span class="sc">' + (Number(x.rating) || 0) + ' 分</span></li>'
    ).join('');
  } catch (e) {
    list.innerHTML = '<li class="rank-empty">暂时无法连接风云榜</li>';
  }
}

async function loadRemoteRank() {
  try {
    const r = await fetch('/api/games/rank', { credentials: 'same-origin', cache: 'no-store' });
    if (r.status === 401) { SYNC.online = false; SYNC.guest = true; SYNC.note = ''; paintSync(); return; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    RANK = Object.assign({}, RANK, {
      rating: j.rating | 0, wins: j.wins | 0, losses: j.losses | 0,
      streak: typeof j.streak === 'number' ? j.streak : RANK.streak
    });
    saveRank(RANK); paintRank();
    SYNC.online = true; SYNC.guest = false; paintSync();
  } catch (e) {
    SYNC.online = false; SYNC.note = '○ 云端未连上 · 先记本机'; paintSync();
  }
}

async function pushResult(result, rounds, oppPts, haunt, composite) {
  if (SYNC.guest) return;
  try {
    const r = await fetch('/api/games/rank', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ game: 'quality', result, rounds: rounds | 0, oppPts: oppPts | 0, haunt: !!haunt, composite: typeof composite === 'number' ? composite | 0 : undefined })
    });
    if (r.status === 401) { SYNC.online = false; SYNC.guest = true; paintSync(); return; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    RANK = Object.assign({}, RANK, {
      rating: j.rating | 0, wins: j.wins | 0, losses: j.losses | 0,
      streak: typeof j.streak === 'number' ? j.streak : RANK.streak
    });
    saveRank(RANK); paintRank();
    SYNC.online = true; SYNC.guest = false; paintSync();
    const box = $('ovRank');
    if (box && g && g.over) {
      const b = j.bonus || {};
      const d = typeof j.delta === 'number' ? j.delta : 0;
      const sc = typeof b.composite === 'number' ? b.composite : g.matchScore;
      const detail2 = (d < 0 && typeof sc === 'number')
        ? '（综合 ' + sc + ' → 扣 ' + Math.abs(d) + ' 分）'
        : bonusTxt(b.omen | 0, b.streak | 0, sc);
      box.textContent = (d >= 0 ? '+' + d : String(d)) + ' 分' + detail2 + ' · ' + tierOf(RANK.rating).name;
    }
  } catch (e) {
    SYNC.online = false; SYNC.note = '○ 云端未连上 · 先记本机'; paintSync();
  }
}

function pushAbandon() {
  if (!g || SYNC.guest) return;
  const oppPts = specOf(g.ai.hand).reduce((s, c) => s + c.pts, 0);
  const body = JSON.stringify({ game: 'quality', result: 'abandon', rounds: g.round | 0, oppPts: oppPts | 0, composite: matchScore(g) });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/games/rank', new Blob([body], { type: 'application/json' }));
      return;
    }
  } catch (e) {}
  pushResult('abandon', g.round, oppPts, false, matchScore(g));
}

/* ===================== 六维综合分（与 analysis.html 一致） ===================== */
function matchScoreDetail(g2) {
  const H = (g2 && g2.hist) || [];
  const n = H.length;
  if (!n) return { total: 0, dims: [] };
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

  const dimOff = clamp01(avg(H.map((r) => num(r.pP))) / 5) * 100;
  const dimPress = (H.filter((r) => r.res === 'me').length / n) * 100;
  let cai = 0, trig = 0;
  H.forEach((r) => {
    (r.playMe || []).forEach((c) => { if (/彩$/.test(String(c))) cai++; });
    (r.fx || []).forEach((e) => { if (e.side === 'me') trig++; });
  });
  const dimSkill = cai ? clamp01(trig / cai) * 100 : 0;
  const ratios = [];
  let coldTurns = 0;
  H.forEach((r) => {
    const hand = r.handMe || [];
    const blanks = hand.filter((c) => String(c) === '空白').length;
    const specials = hand.length - blanks;
    if (specials > 0) {
      const cold = Math.min(specials, num(r.coldMe));
      ratios.push((specials - cold) / specials);
    }
    if (num(r.coldMe) > 0) coldTurns++;
  });
  const dimManage = clamp01(0.7 * avg(ratios) + 0.3 * (1 - coldTurns / n)) * 100;
  let got = 0, lost = 0;
  H.forEach((r) => {
    const k = (r.loot || []).length;
    if (!k) return;
    if (r.res === 'me') got += k; else if (r.res === 'ai') lost += k;
  });
  const dimRes = clamp01(0.5 + (got - lost) / (2 * n)) * 100;
  const tail = H.slice(Math.max(0, n - 8));
  const dimEnd = clamp01(tail.filter((r) => r.res === 'me').length / tail.length) * 100;

  const dims = [
    { name: '进攻火力', val: Math.round(dimOff) },
    { name: '回合压制', val: Math.round(dimPress) },
    { name: '彩卡技巧', val: Math.round(dimSkill) },
    { name: '冷却管理', val: Math.round(dimManage) },
    { name: '资源净流', val: Math.round(dimRes) },
    { name: '残局掌控', val: Math.round(dimEnd) },
  ];
  return { total: Math.round(avg([dimOff, dimPress, dimSkill, dimManage, dimRes, dimEnd])), dims };
}
function matchScore(g2) { return matchScoreDetail(g2).total; }

function applyRank(result) {
  const before = RANK.rating;
  const beforeTier = tierOf(before).name;
  const lowTier = tierOf(before).ai !== 'nightmare';
  let delta = 0, doubleOmen = false, streakBonus = 0, cut = 0;
  if (result === 'me') {
    g.matchScore = matchScore(g);
    const base = Math.max(0, Math.min(100, g.matchScore));
    RANK.streak = (RANK.streak || 0) + 1;
    streakBonus = streakBonusOf(RANK.streak);
    doubleOmen = !!(g.haunt && lowTier);
    delta = (base + streakBonus) * (doubleOmen ? 2 : 1);
    RANK.rating += delta; RANK.wins++;
    if (lowTier && $('diff').value === 'auto' && Math.random() < omenChance(RANK.streak)) RANK.omen = 1;
  } else if (result === 'ai') {
    if (typeof g.matchScore !== 'number') g.matchScore = matchScore(g);
    cut = lossDeduction(g.matchScore);
    delta = -cut;
    RANK.rating = Math.max(0, RANK.rating - cut); RANK.losses++;
    RANK.streak = 0;
  } else {
    RANK.streak = 0;
  }
  saveRank(RANK); paintRank();
  g.rankBefore = before; g.rankDelta = delta; g.rankAfter = RANK.rating;
  const afterTier = tierOf(RANK.rating).name;
  const upTxt = afterTier !== beforeTier ? ' → 晋升「' + afterTier + '」' : '';
  const box = $('ovRank');
  const detail = result === 'ai'
    ? (typeof g.matchScore === 'number' ? '（综合 ' + g.matchScore + ' → 扣 ' + cut + ' 分）' : '')
    : bonusTxt(doubleOmen, streakBonus, g.matchScore);
  if (box) box.textContent = (delta >= 0 ? '+' + delta : String(delta)) + ' 分' + detail + upTxt;
  if (result === 'me') {
    pushResult('win', g.round, specOf(g.ai.hand).reduce((s, c) => s + c.pts, 0), !!g.haunt && lowTier, g.matchScore);
  } else if (result === 'ai') {
    pushResult('loss', g.round, 0, false, g.matchScore);
  }
}

/* ===================== 彩卡融合特效桥接（委托给 vfx.js） ===================== */
function clearFx() {
  if (window.DreamVfx) window.DreamVfx.clear();
}
function paintSkillFx(list, sinFx) {
  if (window.DreamVfx) return window.DreamVfx.play(list, sfx, sinFx);
  return 0;
}

/* ===================== 卡面渲染 & 战报块 ===================== */
const CODEX_ORDER = ['🐋', '☂', '☘️', '༄', '🌈', '☕️', '☀️', '🌙'];

function hasSunAfterglow(hand, round) {
  return (hand || []).some((c) => isCai(c) && c.type === '☀️' && c.cdUntil !== undefined && c.cdUntil >= round);
}

function faceHtml(c, round, picked, opts) {
  const o = opts || {};
  const isSinC = engIsSin(c);
  const m = CardArt.meta(c.blank ? 'BLANK' : c.type);
  const sinCanCast = isSinC && !!o.meHand && engCanMeCastSin();
  const cold = !o.ignoreCd && !c.blank && (!isSinC || sinCanCast) && !isPlayable(c, round);
  const sinLocked = isSinC && !!o.meHand && phase !== 'discard' && !sinCanCast;
  const qClass = c.blank ? 'q-blank' : isSinC ? 'q-sin' : (c.q === '普' ? 'q-pu' : c.q === '金' ? 'q-jin' : 'q-cai');
  const suitCls = c.blank ? '' : (' s-' + m.key);
  const afterglow = !o.ignoreCd && !c.blank && !cold && !isCai(c) && !isSinC && c.type === '☀️' && !!o.sunGlow;
  const qLbl = c.blank ? '空' : isSinC ? '罪' : c.q;
  const sinTip = isSinC && window.RogueEngine && RogueEngine.SIN_MAP && RogueEngine.SIN_MAP[c.type]
    ? (' title="' + escT('【原罪·' + c.type + '】' + RogueEngine.SIN_MAP[c.type].desc
      + (o.meHand
        ? (sinCanCast ? '（禁果破戒已解封：可打出触发原罪技能；代价：打出后须手弃 1 张牌，冷却 3 回合）' : '（已封印于手牌：不可打出，可弃置或保留以阻止敌方再抽）')
        : '')) + '"')
    : '';

  /* 普卡、金卡与空白卡均不显示底部文字；彩卡留两字技能短名，罪牌留原罪中文名 */
  return '<div class="card ' + qClass + suitCls
    + (cold ? ' cold' : '') + (sinLocked ? ' is-sin-locked' : '') + (sinCanCast && !cold ? ' is-sin-unsealed' : '') + (picked ? ' pick' : '') + (afterglow ? ' is-afterglow' : '')
    + '" data-id="' + escT(c.id) + '"' + sinTip + '>'
    + '<div class="card-corner"><span class="card-pts">' + c.pts + '</span><span class="card-q">' + qLbl + '</span></div>'
    + (cold ? '<span class="card-cd">❄' + cdLeft(c, round) + '</span>' : '')
    + (sinLocked ? '<span class="card-sin-seal">封</span>' : (sinCanCast && !cold ? '<span class="card-sin-cast">破</span>' : ''))
    + (afterglow ? '<span class="card-glow-pill">余晖</span>' : '')
    + '<div class="card-emblem">' + CardArt.cardEmblemSvg(c.blank ? 'BLANK' : c.type, isSinC ? '罪' : c.q) + '</div>'
    + (isSinC
      ? '<div class="card-skill-tag is-sin"><span>' + escT(c.type) + '</span></div>'
      : c.q === '彩'
        ? '<div class="card-skill-tag"><span>' + escT(SKILL_SHORT[c.type] || '') + '</span></div>'
        : '')
    + '</div>';
}

const backHtml = () => '<div class="bk" aria-hidden="true"></div>';

function roundBlockHtml(b) {
  const rt = b.res === 'me' ? '我方胜' : b.res === 'ai' ? '对方胜' : '平局';
  const fxChips = (b.fx || []).map((t) => '<span class="rb-fx-tag">' + escT(t) + '</span>').join('');
  return '<div class="rb">'
    + '<div class="rb-top"><span class="rb-h">ROUND ' + b.r + '</span><span class="rb-res ' + b.res + '">' + rt + '</span></div>'
    + '<div class="rb-l"><i>我方</i><div class="rb-cards">' + CardArt.parseCardStrToChips(b.m) + '</div><em>' + b.mp + '</em></div>'
    + '<div class="rb-l"><i>对方</i><div class="rb-cards">' + CardArt.parseCardStrToChips(b.t) + '</div><em>' + b.tp + '</em></div>'
    + (fxChips ? '<div class="rb-fx">' + fxChips + '</div>' : '')
    + '</div>';
}

/* ===================== 选牌战术预演条（不泄露对手任何信息） ===================== */
function paintTacticalBar() {
  const bar = $('tacticalBar');
  const left = $('tacLeft');
  const right = $('tacRight');
  if (!bar || !left || !right || !g) return;
  bar.classList.remove('is-warn');

  if (phase === 'ready') {
    left.innerHTML = '洗牌完毕 · 点选下方 <b>开始对局</b> 翻开你的起始手牌';
    right.innerHTML = '';
    return;
  }
  if (phase === 'over') {
    left.innerHTML = '本局已终了 · ' + escT(g.reason || '');
    right.innerHTML = '';
    return;
  }
  if (phase === 'wait') {
    left.innerHTML = '你已盖牌 · 等待对方出牌后同步翻开';
    right.innerHTML = '';
    return;
  }
  if (phase === 'deal' || phase === 'reveal') {
    left.innerHTML = '双方同时翻牌结算中…';
    right.innerHTML = '';
    return;
  }
  if (phase === 'discard') {
    const dn = engDiscardNeed(g), dw = engDiscardWhy(g);
    bar.classList.add('is-warn');
    left.innerHTML = dw === 'moon'
      ? '<b>🌙 对方的月亮强制弃置</b>：请挑选 <b>' + dn + '</b> 张特殊牌回牌堆（已预选点数最低）'
      : dw === 'sin_cost'
        ? '<b>❖ 禁果破戒代价</b>：打出罪牌后须手动弃置 <b>' + dn + '</b> 张特殊牌回牌堆（已预选点数最低）'
        : '<b>手牌超出 ' + engHandCap(g) + ' 张上限</b>：请挑选 <b>' + dn + '</b> 张特殊牌回牌堆（已预选点数最低）';
    right.innerHTML = '<span class="dc-tac-badge is-danger">已选 ' + sel.length + ' / ' + dn + '</span>';
    return;
  }

  /* 正常选牌阶段 */
  const R = g.round;
  const sunGlow = hasSunAfterglow(g.me.hand, R);
  const picked = sel.map((i) => g.me.hand[i]).filter(Boolean);
  const availSpec = playSpecials(g.me.hand, R);

  if (picked.length === 0) {
    left.innerHTML = '请点选 <b>2</b> 张';
    right.innerHTML = sunGlow ? '<span class="dc-tac-badge is-glow">☀ 余晖生效中：出☀️普/金额外抽 1 张</span>' : '';
    return;
  }

  if (picked.length === 1) {
    const c = picked[0];
    const m = CardArt.meta(c.blank ? 'BLANK' : c.type);
    const badges = [];
    if (engIsSin(c)) {
      badges.push('<span class="dc-tac-badge is-danger">❖ 禁果破戒：打出须手弃 1 张 · 冷却 3</span>');
    } else if (isCai(c)) {
      if (c.type === '☘️') badges.push('<span class="dc-tac-badge is-muted">搭档彩卡时 +1 点</span>');
      else if (c.type === '༄') badges.push('<span class="dc-tac-badge is-muted">搭档非彩卡削对方点（同风 −2）</span>');
      else if (c.type === '☕️') badges.push('<span class="dc-tac-badge is-muted">搭档非彩卡败局保底回手</span>');
      else if (c.type === '🐋') badges.push('<span class="dc-tac-badge">封印对方全部特效</span>');
      else if (c.type === '🌙') badges.push('<span class="dc-tac-badge">令对方强制弃 1 张</span>');
      else if (c.type === '☀️') badges.push('<span class="dc-tac-badge">结算额外抽 1 张</span>');
      else if (c.type === '🌈') badges.push('<span class="dc-tac-badge">落后时改判平局</span>');
      else if (c.type === '☂') badges.push('<span class="dc-tac-badge">原始平局重置双方手牌</span>');
    } else if (sunGlow && !c.blank && c.type === '☀️') {
      badges.push('<span class="dc-tac-badge is-glow">☀ 触发余晖 +1 抽</span>');
    }
    left.innerHTML = '已选 1/2：' + CardArt.chipHtml(c.blank ? 'BLANK' : c.type, c.q, c.pts) + '，再选 1 张';
    right.innerHTML = badges.join('');
    return;
  }

  /* 已选满 2 张：实时计算组合点数、联动灯与下回合冷却自杀预警 */
  const raw = sumPts(picked);
  let estPts = raw;
  const tags = [];
  const cdMap = new Map();
  const rMods = isRogueMatch() ? g._rogue.mods : null;

  if (rMods) {
    if (R === 1 && rMods.firstRoundBonus > 0) {
      estPts += rMods.firstRoundBonus;
      tags.push('<span class="dc-tac-badge is-glow">⚡ 先声夺人 +' + rMods.firstRoundBonus + '</span>');
    }
    if (g._rogue && g._rogue.godsGlimpseActive) {
      estPts += 2;
      tags.push('<span class="dc-tac-badge is-glow">👁️ 神明的瞥视 +2</span>');
    }
    if (rMods.blankBonus > 0 && picked.some((c) => c.blank)) {
      estPts += rMods.blankBonus;
      tags.push('<span class="dc-tac-badge is-glow">🌸 留白生花 +' + rMods.blankBonus + '</span>');
    }
    if (rMods.goldFastCd && picked.some((c) => !c.blank && c.q === '金')) {
      picked.forEach((c) => { if (!c.blank && c.q === '金') cdMap.set(c, 0); });
      tags.push('<span class="dc-tac-badge is-glow">❄️ 金卡零冷却</span>');
    }
    if (rMods.sinWeightPower && window.RogueEngine && typeof RogueEngine.effectiveSinCountOf === 'function') {
      const swBonus = Math.min(2, Math.floor(RogueEngine.effectiveSinCountOf(g) / 3));
      if (swBonus > 0) {
        estPts += swBonus;
        tags.push('<span class="dc-tac-badge is-glow">♛ 负罪冠冕 +' + swBonus + '</span>');
      }
    }
    const pickedSinN = picked.filter((c) => engIsSin(c)).length;
    if (pickedSinN > 0) {
      picked.forEach((c) => { if (engIsSin(c)) cdMap.set(c, 3); });
      tags.push('<span class="dc-tac-badge is-danger">❖ 破戒代价：手弃 ' + pickedSinN + ' 张 · 罪冷却 3</span>');
    }
  }

  for (const c of picked) {
    const pc = partnerOf(picked, c);
    if (!isCai(c) || !pc) continue;
    if (c.type === '🐋') {
      const mCd = Math.max(1, 2 + (isCai(pc) ? 2 : pc.q === '金' ? 1 : -1) - (rMods ? rMods.caiFastCd : 0));
      cdMap.set(c, mCd);
      tags.push('<span class="dc-tac-badge">🐋 封印 · 自身冷却 ' + mCd + '</span>');
    } else if (c.type === '☘️') {
      if (isCai(pc)) {
        const clCd = Math.max(1, 3 - (rMods ? rMods.caiFastCd : 0));
        estPts += 1; cdMap.set(c, clCd);
        tags.push('<span class="dc-tac-badge">☘️ 彩卡搭档 +1 点（冷却 ' + clCd + '）</span>');
      }
      else tags.push('<span class="dc-tac-badge is-muted">☘️ 非彩搭档（不加点）</span>');
    } else if (c.type === '༄') {
      if (!isCai(pc)) {
        const d = (!pc.blank && pc.type === '༄') ? 2 : 1;
        tags.push('<span class="dc-tac-badge">༄ 削对方 −' + d + ' 点</span>');
      } else {
        tags.push('<span class="dc-tac-badge is-muted">༄ 彩卡搭档（不削点）</span>');
      }
    } else if (c.type === '☕️') {
      if (!isCai(pc) || (rMods && rMods.coffeeAnyKeep)) tags.push('<span class="dc-tac-badge">☕️ 败局保底回手</span>');
      else tags.push('<span class="dc-tac-badge is-muted">☕️ 彩卡搭档（不回手）</span>');
    } else if (c.type === '☀️') {
      const drawN = 1 + (rMods && rMods.suitTier && (rMods.suitTier['☀️'] | 0) >= 3 ? 1 : 0);
      tags.push('<span class="dc-tac-badge">☀️ 抽 ' + drawN + ' 张</span>');
    } else if (c.type === '🌙') {
      tags.push('<span class="dc-tac-badge">🌙 令对方弃 1 张</span>');
    } else if (c.type === '🌈') {
      tags.push('<span class="dc-tac-badge">🌈 落后改判平局</span>');
    } else if (c.type === '☂') {
      tags.push('<span class="dc-tac-badge">☂ 原始平局重抽</span>');
    }
  }

  /* ☀️ 余晖预演 */
  if (sunGlow) {
    const glowN = picked.filter((c) => !c.blank && !isCai(c) && c.type === '☀️').length;
    if (glowN > 0) tags.push('<span class="dc-tac-badge is-glow">☀ 余晖再抽 +' + glowN + '</span>');
  }

  /* 防手滑预警：若已无补牌且这手打出后下回合手上 0 张可出特殊牌 */
  const willDrawNext = (R + 1 <= g.dealUntil) && (g.deck.length > 0);
  const willSunDraw = hasCai(picked, '☀️') || (sunGlow && picked.some((c) => !c.blank && !isCai(c) && c.type === '☀️'));
  if (!willDrawNext && !willSunDraw && !hasCai(picked, '☂')) {
    let nextPlayable = 0;
    const allowMeSin = !!(rMods && rMods.sinForbiddenCast);
    for (const c of g.me.hand) {
      if (c.blank || (engIsSin(c) && !allowMeSin)) continue;
      if (picked.indexOf(c) >= 0) {
        let L = cdMap.has(c) ? cdMap.get(c) : c.cdL;
        if (!cdMap.has(c) && rMods && rMods.caiFastCd && isCai(c)) L = Math.max(1, L - rMods.caiFastCd);
        if (L === 0) nextPlayable++;
      } else {
        if (c.cdUntil === undefined || (R + 1) > c.cdUntil) nextPlayable++;
      }
    }
    if (nextPlayable === 0) {
      bar.classList.add('is-warn');
      tags.unshift('<span class="dc-tac-badge is-danger">⚠ 预警：停补期且下回合无可用特殊牌，易判负！</span>');
    }
  }

  const ptsLabel = estPts !== raw
    ? '<span class="dc-tac-pts">' + raw + ' → ' + estPts + ' 点</span>'
    : '<span class="dc-tac-pts">预计 ' + estPts + ' 点</span>';
  left.innerHTML = ptsLabel + picked.map((c) => CardArt.chipHtml(c.blank ? 'BLANK' : c.type, c.q, c.pts)).join('');
  right.innerHTML = tags.join('');
}

/* ===================== 规则图鉴与 8 页新手引导 ===================== */
let gdSeq = 0;
function gdCard(type, q, pts, opt) {
  const c = Object.assign({ id: 'gd' + (++gdSeq), type, q, pts }, opt || {});
  return faceHtml(c, 1, false);
}
const gdBlank = () => gdCard('', '', 0, { blank: true });
const gdCards = (html) => '<div class="gd-cards">' + html + '</div>';

const GUIDE_STEPS = [
  {
    t: '把对方的特殊牌夺光，让他只剩空白',
    v: '<div class="gd-col"><span class="gd-lab">对方的手牌</span>'
      + gdCards(gdCard('🐋', '彩', 3) + gdCard('☘️', '金', 2) + gdCard('☀️', '普', 1))
      + '<span class="gd-arrow">↓ 一手一手夺走</span>' + gdCards(gdBlank())
      + '<span class="gd-lab">只剩空白 → <b class="gd-win">对方判负</b></span></div>',
    b: '目标只有一个：<b>把对方的特殊牌一张张赢到自己手里</b>。<br><br>当轮到对方出牌，手里却只剩那张 <em>0 点空白</em> 可出时，<b class="gd-win">你就赢了</b>。反过来也要保护好自己的核心手牌。'
  },
  {
    t: '8 种角色花色 × 4 张，点数看品质',
    v: '<div class="gd-col">'
      + gdCards(gdCard('🐋', '普', 1) + gdCard('🐋', '金', 2) + gdCard('🐋', '彩', 3) + gdBlank())
      + '<div class="gd-row"><span class="gd-lab"><b>普</b> 1点</span><span class="gd-lab"><b>金</b> 2点</span><span class="gd-lab"><b>彩</b> 3点</span><span class="gd-lab">空 0点</span></div></div>',
    b: '特殊牌共 <b>32 张</b>：8 种咖啡馆角色纹章（鲸渊、泉雨、幸叶、惠风、虹尾、温杯、朝晖、皎月），每种 <em>2 普 + 1 金 + 1 彩</em>。<br><br>双方各有 1 张常驻「空白」：<em>0 点、不占上限、永不被夺</em>。'
  },
  {
    t: '一回合只做三件事',
    v: '<div class="gd-steps"><div class="gd-step"><i>1</i>点选两张可出牌（看预演条确认点数）</div>'
      + '<div class="gd-step"><i>2</i>点「盖牌并声明准备」</div>'
      + '<div class="gd-step"><i>3</i>双方同时 3D 翻开，比拼点数</div></div>'
      + '<div class="gd-slots" style="margin-top:10px"><div class="gd-slot filled">我方</div><div class="gd-slot filled">我方</div></div>',
    b: '每回合双方<b>同时出 2 张</b>，两张点数相加比大小。<br><br>你只能看到对方的牌背与「已知记牌」标签；带 <b>❄ 数字</b> 的冷却牌本回合无法打出。'
  },
  {
    t: '点数就是两张相加',
    v: '<div class="gd-eqs">'
      + '<div class="gd-eqrow"><span class="gd-side">我方</span>' + gdCards(gdCard('☘️', '金', 2) + gdCard('☀️', '金', 2)) + '<span class="gd-eq">=<b>4</b></span></div>'
      + '<div class="gd-eqrow"><span class="gd-side">对方</span>' + gdCards(gdCard('🐋', '彩', 3) + gdBlank()) + '<span class="gd-eq">=<b>3</b></span></div>'
      + '<span class="gd-lab">4 ＞ 3，<b class="gd-win">我方拿下这一回合</b></span></div>',
    b: '两张牌的点数直接相加。例如 <b>金 + 金 = 4</b> 赢过 <b>彩 + 空 = 3</b>；<b>彩 + 彩 = 6</b> 爆发极强，但两张都会进入长冷却。<br><br><em>平局</em>时双方各自收回本回合的牌。'
  },
  {
    t: '赢家把对方的特殊牌抢走',
    v: '<div class="gd-eqs">'
      + '<div class="gd-eqrow">' + gdCards(gdCard('☘️', '金', 2) + gdCard('☀️', '金', 2) + gdCard('🐋', '彩', 3)) + '</div>'
      + '<span class="gd-lab">对方打出的特殊牌归你，<b>空白各回各家</b></span></div>',
    b: '点数更高的一方，<b>夺走对方本回合打出的全部特殊牌</b>并收入自己手牌。<br><br>因此赢下一手最高可拉开 <b>+2 张牌差</b>，每一步博弈都分量十足。'
  },
  {
    t: '强牌需要冷却 ❄',
    v: '<div class="gd-col"><div class="gd-cards">'
      + '<div class="gd-badge">' + gdCard('☀️', '普', 1) + '<span class="gd-tag">不锁</span></div>'
      + '<div class="gd-badge">' + gdCard('☘️', '金', 2, { cdUntil: 1 }) + '<span class="gd-tag gold">锁 1 回合</span></div>'
      + '<div class="gd-badge">' + gdCard('🐋', '彩', 3, { cdUntil: 2 }) + '<span class="gd-tag gold">锁 2 回合</span></div>'
      + '</div><span class="gd-lab">出过与赢下的特殊牌都要冷却</span></div>',
    b: '<b>普 0 / 金锁 1 回合 / 彩锁 2 回合</b>。<br><br>注意：<em>你抢来的金/彩卡同样在冷却中</em>。盲目全砸高点数，下一回合反而可能陷入无牌可出的险境！'
  },
  {
    t: '上限 9 张 · 前 13 回合补牌',
    cls: 'gd-small',
    v: '<div class="gd-col">' + gdCards(
      gdCard('☀️', '普', 1) + gdCard('☘️', '金', 2) + gdCard('🐋', '彩', 3)
      + gdCard('🌈', '彩', 3) + gdCard('༄', '金', 2) + gdCard('☂', '普', 1)
      + gdCard('☕️', '彩', 3) + gdCard('🌙', '金', 2) + gdCard('☀️', '普', 1))
      + '<span class="gd-lab">超出 9 张需手动弃回牌堆</span></div>',
    b: '手牌特殊牌上限 <b>9 张</b>（空白不计），超出后需选牌弃回牌堆。<br><br>前 <b>13 回合</b>每回合双方各补 1 张（☂ 可延长 5 回合），停补后就进入纯粹的残局消耗战。'
  },
  {
    t: '判负条件与八张彩卡绝招',
    v: '<div class="gd-lose">'
      + '<div><b>①</b> 轮到回合只剩空白能出</div>'
      + '<div><b>②</b> 手中特殊牌被全部夺光</div>'
      + '<div><b>③</b> 被 🌙 弃至无可用特殊牌</div>'
      + '<div class="gd-chips">'
      + CODEX_ORDER.map((t) => '<span class="gd-chip">' + CardArt.miniIconSvg(t) + '<span>' + (SKILL_SHORT[t] || '') + '</span></span>').join('')
      + '</div></div>',
    b: '八张 <b>3 点彩卡</b>各具专属绝招，按固定十层顺序结算。<br><br>选中彩卡时会自动弹出技能笺并实时预演效果，随时也可以点击顶栏「图鉴」查阅完整说明！'
  }
];
let guideStep = 0;

function paintCodex() {
  const box = $('codexList');
  if (!box) return;
  const formatDesc = (s) => {
    let out = escT(s || '').replace(/([+＋−-])?(\d+)/g, (m, sign, d) => '<b>' + (sign || '') + d + '</b>');
    Object.keys(CardArt.SUITS).forEach((k) => {
      if (out.indexOf(k) >= 0) out = out.split(k).join(CardArt.miniIconSvg(k));
    });
    return out;
  };
  const circ = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];
  box.innerHTML = CODEX_ORDER.map((t, i) => {
    const m = CardArt.meta(t);
    return '<li class="codex-i">'
      + '<div class="codex-art s-' + m.key + '">' + CardArt.cardEmblemSvg(t, '彩') + '</div>'
      + '<div><div class="codex-meta-top">'
      + '<span class="codex-ord">' + (circ[i] || (i + 1)) + '</span>'
      + '<span class="codex-name">' + escT(SKILL[t] || m.title) + '</span>'
      + '<span class="codex-tag">' + escT(SKILL_SHORT[t] || '') + '</span>'
      + '</div><div class="codex-tx">' + formatDesc(SKILL_DESC[t] || '') + '</div></div></li>';
  }).join('');

  const sinBox = $('sinCodexList');
  if (sinBox && window.RogueEngine && Array.isArray(RogueEngine.SIN_DEFS)) {
    sinBox.innerHTML = RogueEngine.SIN_DEFS.map((s) =>
      '<li class="codex-i is-sin">'
      + '<div class="codex-art is-sin">' + CardArt.cardEmblemSvg(s.type, '罪') + '</div>'
      + '<div><div class="codex-meta-top">'
      + '<span class="codex-ord is-sin">' + escT(s.roman) + '</span>'
      + '<span class="codex-name">' + escT(s.type) + '</span>'
      + '<span class="codex-tag is-sin">' + escT(s.latin) + '</span>'
      + '<span class="codex-tag is-sin-stat">3点 · 冷却2</span>'
      + '</div><div class="codex-tx">' + formatDesc(s.desc || '') + '</div></div></li>'
    ).join('');
  }
}

function openGuide() {
  guideStep = 0;
  paintGuide();
  $('guide').classList.add('on');
  if ($('gNext')) $('gNext').focus();
}
function closeGuide() {
  $('guide').classList.remove('on');
  try { localStorage.setItem('qc_guided', '1'); } catch (e) {}
}
function paintGuide() {
  const s = GUIDE_STEPS[guideStep];
  $('gTitle').textContent = s.t;
  $('gBody').innerHTML = s.b;
  const vis = $('gVis');
  vis.className = 'gd-vis' + (s.cls ? ' ' + s.cls : '');
  vis.innerHTML = s.v;
  $('gCount').textContent = (guideStep + 1) + ' / ' + GUIDE_STEPS.length;
  $('gPrev').disabled = guideStep === 0;
  $('gNext').textContent = guideStep >= GUIDE_STEPS.length - 1 ? '开始打牌' : '下一步';
  $('gDots').innerHTML = GUIDE_STEPS.map((_, i) =>
    '<span class="gd-dot' + (i === guideStep ? ' on' : i < guideStep ? ' done' : '') + '"></span>'
  ).join('');
}

/* ===================== 主渲染与三拍对决流程 ===================== */
function aiLevel() {
  if (g && g.haunt) return 'nightmare';
  const v = $('diff') ? $('diff').value : 'auto';
  return v === 'auto' ? tierOf(RANK.rating).ai : v;
}

function autoLowest(g2) {
  const need = engDiscardNeed(g2);
  if (need <= 0) return [];
  return g2.me.hand.map((c, i) => i)
    .filter((i) => !g2.me.hand[i].blank)
    .sort((a, b) => g2.me.hand[a].pts - g2.me.hand[b].pts)
    .slice(0, need);
}

function setHTML(id, html) {
  const el = $(id);
  if (!el || el._html === html) return;
  el._html = html;
  el.innerHTML = html;
}
function setHand(id, html) {
  const el = $(id);
  if (!el || el._html === html) return;
  const prev = new Set();
  el.querySelectorAll('.card[data-id]').forEach((c) => prev.add(c.getAttribute('data-id')));
  el._html = html;
  el.innerHTML = html;
  el.querySelectorAll('.card[data-id]').forEach((c) => {
    if (prev.has(c.getAttribute('data-id'))) c.classList.add('nofx');
  });
}

function paintSkillPop() {
  const pop = $('skillPop');
  if (!pop || !g) return;
  const picked = [];
  for (const i of sel) {
    const c = g.me.hand[i];
    if (!c || c.blank || (c.q !== '彩' && !engIsSin(c))) continue;
    if (!picked.some((x) => x.id === c.id)) picked.push(c);
  }
  if (!picked.length || phase === 'ready' || phase === 'over') {
    pop.className = 'skill-pop';
    pop.innerHTML = '';
    return;
  }
  pop.innerHTML = picked.map((c) => {
    if (engIsSin(c)) {
      const sd = window.RogueEngine && RogueEngine.SIN_MAP ? RogueEngine.SIN_MAP[c.type] : null;
      return '<div class="sp-row"><b>' + CardArt.miniIconSvg(c.type) + ' 原罪·' + escT(c.type)
        + '</b><span>' + escT(sd ? sd.desc : '') + '（禁果破戒：打出须手弃 1 张，冷却 3 回合）</span></div>';
    }
    return '<div class="sp-row"><b>' + CardArt.miniIconSvg(c.type) + ' ' + escT(SKILL[c.type] || '彩卡')
      + '</b><span>' + escT(SKILL_DESC[c.type] || '') + '</span></div>';
  }).join('');
  pop.className = 'skill-pop on';
  try {
    const el = document.querySelector('#meHand .card.pick.q-cai, #meHand .card.pick.q-sin');
    const box = pop.parentElement;
    if (el && box) {
      const r = el.getBoundingClientRect(), br = box.getBoundingClientRect(), pr = pop.getBoundingClientRect();
      const left = Math.max(12, Math.min(br.width - pr.width - 12, r.left - br.left + r.width / 2 - pr.width / 2));
      pop.style.left = Math.round(left) + 'px';
    }
  } catch (e) {}
}

function paintClashPill() {
  const pill = $('clashPill');
  if (!pill) return;
  if (!clashState) {
    const isNm = isNightmareActive();
    const sym = isNm ? '◈' : '✦';
    pill.className = 'dc-clash-pill';
    pill.innerHTML = phase === 'deal'
      ? '<span class="dc-clash-idle is-pulse">' + sym + '</span>'
      : '<span class="dc-clash-idle">' + sym + '</span>';
    return;
  }
  const st = clashState;
  const resCls = st.res === 'me' ? 'res-me' : st.res === 'ai' ? 'res-ai' : '';
  const verdict = st.res === 'me' ? '我方胜' : st.res === 'ai' ? '对方胜' : '平局';
  const modNote = (st.rawP !== st.pP || st.rawA !== st.aP)
    ? '<span class="dc-clash-delta">原 ' + st.rawP + ':' + st.rawA + '</span>'
    : '';
  pill.className = 'dc-clash-pill is-live ' + resCls;
  pill.innerHTML = '<span class="dc-clash-pts is-me">我方 ' + st.pP + '</span>'
    + '<span>VS</span>'
    + '<span class="dc-clash-pts is-ai">对方 ' + st.aP + '</span>'
    + modNote
    + '<span class="dc-clash-verdict ' + st.res + '">' + verdict + '</span>';
}

/* ===================== 角色茶桌 · 选座大厅与对手台词（严格独立） ===================== */
function stopTeaType() {
  if (TEA_TYPE_TIMER) { clearInterval(TEA_TYPE_TIMER); TEA_TYPE_TIMER = 0; }
}

function showTeaLine(char, kind, isSig) {
  const box = $('teaDialogue'), txt = $('teaDialogueText');
  if (!box || !txt || !window.TeaTable || !char) return;
  const line = TeaTable.pickLine(char, kind);
  if (!line) return;
  stopTeaType();
  const full = '「' + line + '」';
  box.classList.remove('is-pop', 'is-sig', 'is-typing');
  void box.offsetWidth;
  box.classList.add('is-pop');
  if (isSig) box.classList.add('is-sig');
  if (g) TEA_LAST_TALK_R = g.round || 0;

  /* 轻快打字机渐显（约 22ms/字），让常驻气泡每次说话都自带视线牵引力 */
  const chars = Array.from(full);
  if (chars.length <= 2) {
    txt.textContent = full;
    return;
  }
  let idx = 1;
  txt.textContent = chars[0];
  box.classList.add('is-typing');
  TEA_TYPE_TIMER = setInterval(() => {
    idx = Math.min(chars.length, idx + 1);
    txt.textContent = chars.slice(0, idx).join('');
    if (idx >= chars.length) {
      stopTeaType();
      box.classList.remove('is-typing');
    }
  }, 22);
}

function paintModeUi() {
  const teaOn = GAME_MODE === 'tea';
  const rogueOn = GAME_MODE === 'rogue';
  const classicOn = !teaOn && !rogueOn;
  const cBtn = $('modeClassicBtn'), tBtn = $('modeTeaBtn'), rBtn = $('modeRogueBtn');
  if (cBtn) { cBtn.classList.toggle('is-active', classicOn); cBtn.setAttribute('aria-selected', classicOn ? 'true' : 'false'); }
  if (tBtn) { tBtn.classList.toggle('is-active', teaOn); tBtn.setAttribute('aria-selected', teaOn ? 'true' : 'false'); }
  if (rBtn) { rBtn.classList.toggle('is-active', rogueOn); rBtn.setAttribute('aria-selected', rogueOn ? 'true' : 'false'); }
  if ($('rankPlaque')) $('rankPlaque').hidden = !classicOn;
  if ($('teaPlaque')) $('teaPlaque').hidden = !teaOn;
  if ($('roguePlaque')) $('roguePlaque').hidden = !rogueOn;
  document.documentElement.classList.toggle('is-tea-mode', teaOn);
  document.documentElement.classList.toggle('is-rogue-mode', rogueOn);
  paintTeaPlaque();
  paintRoguePlaque();
}

function paintRoguePlaque(run) {
  if (!window.RogueMode) return;
  const cur = RogueMode.currentRun ? RogueMode.currentRun() : null;
  const r = run || (cur && (cur.isTutorial || cur.isDemo) ? cur : (RogueMode.loadSave() || cur));
  const st = RogueMode.getStatsView ? RogueMode.getStatsView() : RogueMode.loadStats();
  const pinned = (st && st.pinnedMedal && RogueMode.MEDAL_MAP) ? RogueMode.MEDAL_MAP[st.pinnedMedal] : null;
  const plaqueBtn = $('roguePlaque');
  const tEl = $('roguePlaqueTitle'), sEl = $('roguePlaqueSub');
  const dotEl = document.querySelector('#roguePlaque .dc-rogue-dot');
  if (plaqueBtn) {
    plaqueBtn.classList.toggle('has-medal', !!pinned);
    plaqueBtn.setAttribute('data-medal-tone', pinned ? (pinned.tone || 'gold') : '');
  }
  const onTitleView = RogueMode.currentView ? (RogueMode.currentView() === 'title') : false;
  const inBattleNow = isRogueMatch();
  if (r && r.isTutorial) {
    const node = RogueMode.nodeOf(0, r.nodeIdx);
    if (dotEl && RogueMode.nodeIconSvg) dotEl.innerHTML = RogueMode.nodeIconSvg(node.type);
    if (tEl) tEl.textContent = '教学 · ' + node.label;
    if (sEl) sEl.textContent = '随时可退出';
  } else if (pinned && onTitleView && !inBattleNow) {
    if (dotEl) dotEl.innerHTML = pinned.svg;
    if (tEl) tEl.textContent = pinned.name;
    if (sEl) sEl.textContent = '勋章 ' + (st.medals ? st.medals.length : 0) + '/' + (RogueMode.MEDALS ? RogueMode.MEDALS.length : 9);
  } else if (r && r.act) {
    const node = RogueMode.nodeOf(r.act, r.nodeIdx);
    if (dotEl) dotEl.innerHTML = pinned ? pinned.svg : (RogueMode.nodeIconSvg ? RogueMode.nodeIconSvg(node.type) : '✦');
    if (tEl) tEl.textContent = node.label + ' · ' + (RogueMode.NODE_FULL[node.type] || '');
    if (sEl) {
      if (r.screen === 'camp' && r.campPhase === 'discard') {
        sEl.textContent = '整理弃牌 · ' + (r.pack ? r.pack.length : 0) + ' 张';
      } else {
        sEl.textContent = '火种 ' + (r.pack ? r.pack.length : 0) + ' 张';
      }
    }
  } else {
    const totalClears = (st.clears | 0) + (st.hardClears | 0);
    if (pinned) {
      if (dotEl) dotEl.innerHTML = pinned.svg;
      if (tEl) tEl.textContent = pinned.name;
      if (sEl) sEl.textContent = '勋章 ' + (st.medals ? st.medals.length : 0) + '/' + (RogueMode.MEDALS ? RogueMode.MEDALS.length : 9);
    } else {
      if (dotEl) dotEl.textContent = '✦';
      if (tEl) tEl.textContent = '梦境远征';
      if (sEl) sEl.textContent = totalClears > 0 ? ('已通关 ' + totalClears + ' 次') : '未启程';
    }
  }
}

function paintRogueOppBar() {
  const bar = $('rogueOppBar');
  const mineRelEl = $('rogueMineRelics');
  const rg = isRogueMatch();
  if (bar) bar.hidden = !rg;
  if (!rg) {
    if (mineRelEl) mineRelEl.hidden = true;
    return;
  }
  const info = g._rogue;
  if (bar) {
    bar.classList.toggle('is-boss', !!info.isBoss);
    bar.classList.toggle('is-elite', info.nodeType === 'elite');
    bar.classList.toggle('is-tutorial', !!info.isTutorial);
    bar.classList.toggle('is-hard-diff', info.difficulty === 'hard');
  }
  const typeLbl = window.RogueMode ? (RogueMode.NODE_FULL[info.nodeType] || '') : '';
  const aiLbl = window.RogueMode ? (RogueMode.AI_LABEL[info.enemyAi] || info.enemyAi) : info.enemyAi;
  if ($('rogueOppNode')) $('rogueOppNode').textContent = (info.isTutorial ? '教学 · ' : (info.difficulty === 'hard' ? '困难 · ' : '')) + info.nodeLabel + ' ' + typeLbl;
  if ($('rogueOppName')) $('rogueOppName').textContent = info.enemyName;
  if ($('rogueOppAi')) $('rogueOppAi').textContent = aiLbl + ' AI';
  if ($('rogueOppPack')) $('rogueOppPack').textContent = '卡包火种 ' + (info.packIds ? info.packIds.length : 0) + ' 张';

  /* 敌方名下：专放本战敌方随机词条 + 敌方罪牌状态([暴怒]/[怠惰]) */
  const bSt = info.bState || {};
  const curR = (g && g.round) || 1;
  const wrathLeft = Math.max(0, (bSt.wrathUntil || 0) - curR + 1);
  const slothLeft = Math.max(0, (bSt.slothUntil || 0) - curR + 1);
  const aiSlothLeft = Math.max(0, (bSt.aiSlothUntil || 0) - curR + 1);
  const meWrathLeft = Math.max(0, (bSt.meWrathUntil || 0) - curR + 1);

  const afEl = $('rogueOppAffixes');
  if (afEl && window.RogueMode && typeof RogueMode.affixesStripHtml === 'function') {
    const aiSpecCnt = g && g.ai ? specOf(g.ai.hand).length : 0;
    const shownAffixes = (info.allEnemyAffixes && info.allEnemyAffixes.length) ? info.allEnemyAffixes : info.enemyAffixes;
    const baseAh = shownAffixes && shownAffixes.length
      ? RogueMode.affixesStripHtml(shownAffixes, { round: curR, aiSpec: aiSpecCnt, nullified: info.nullifiedAffixes })
      : '';
    const oppSinPills =
      (wrathLeft > 0
        ? '<span class="rg-sin-status is-wrath" title="愤怒罪牌赋予的[暴怒]状态：每回合总点数 +2（不可被鲸渊封锁）">🔥 暴怒 +2 · 剩 ' + wrathLeft + ' 回合</span>'
        : '')
      + (aiSlothLeft > 0
        ? '<span class="rg-sin-status is-sloth" title="我方懒惰罪牌赋予的[怠惰]状态：敌方除回合补牌外无法以任何方式获牌">⚓ 敌方怠惰（禁获牌）· 剩 ' + aiSlothLeft + ' 回合</span>'
        : '');
    const ah = baseAh && oppSinPills
      ? baseAh.replace(/<\/div>$/, oppSinPills + '</div>')
      : oppSinPills
        ? ('<div class="rg-affix-list">' + oppSinPills + '</div>')
        : baseAh;
    if (afEl._html !== ah) { afEl.innerHTML = ah; afEl._html = ah; }
    afEl.hidden = !ah;
  }

  /* 我方手牌胶囊下方：专放我方已持梦境祝福、流派、「世界」「罪孽」及我方罪牌状态([怠惰]/[暴怒]) */
  if (mineRelEl && window.RogueMode) {
    const baseRh = info.relics && info.relics.length ? RogueMode.relicsStripHtml(info.relics, info.spentRelics) : '';
    const meSinPills =
      (meWrathLeft > 0
        ? '<span class="rg-sin-status is-wrath is-me-wrath" title="我方愤怒罪牌赋予的[暴怒]状态：每回合总点数 +2">🔥 我方暴怒 +2 · 剩 ' + meWrathLeft + ' 回合</span>'
        : '')
      + (slothLeft > 0
        ? '<span class="rg-sin-status is-sloth" title="懒惰罪牌赋予的[怠惰]状态：除回合补牌外无法以任何方式获牌（不可被鲸渊封锁）">⚓ 怠惰（禁获牌）· 剩 ' + slothLeft + ' 回合</span>'
        : '');
    const rh = baseRh && meSinPills
      ? baseRh.replace('<div class="rg-relics-list">', '<div class="rg-relics-list">' + meSinPills)
      : meSinPills
        ? ('<div class="rg-relics-list">' + meSinPills + '</div>')
        : baseRh;
    if (mineRelEl._html !== rh) { mineRelEl.innerHTML = rh; mineRelEl._html = rh; }
    mineRelEl.hidden = !rh;
  }

  const tutStrip = $('rogueTutStrip'), tutTxt = $('rogueTutText');
  if (tutStrip) {
    tutStrip.hidden = !info.isTutorial;
    if (info.isTutorial && tutTxt) tutTxt.textContent = info.tutorialTip || '';
  }
}

function openRogueHub(openCampDirect) {
  if (!window.RogueMode) return;
  const doSwitch = () => {
    if (window.TeaTable) TeaTable.bgm.stop();
    stopTeaType();
    clearPlayTimers();
    clearFx();
    clashState = null;
    STARTED = false;
    g = null;
    if ($('ov')) $('ov').classList.remove('on');
    document.documentElement.classList.remove('hard');
    const metaTc = document.querySelector('meta[name="theme-color"]');
    if (metaTc) metaTc.setAttribute('content', currentMood().tc);
    if ($('teaSalon')) $('teaSalon').hidden = true;
    if ($('gameShell')) $('gameShell').hidden = true;
    if ($('rogueStage')) $('rogueStage').hidden = false;
    if (openCampDirect) RogueMode.proceedAfterBattle();
    else RogueMode.openTitle();
    paintRoguePlaque();
  };

  if (openCampDirect && typeof RogueMode.playTransition === 'function' && typeof RogueMode.postBattleTransitionSpec === 'function') {
    const outcome = g && g._rogueRes ? g._rogueRes.outcome : '';
    const spec = RogueMode.postBattleTransitionSpec(outcome);
    if ($('ov')) $('ov').classList.remove('on');
    RogueMode.playTransition(spec, doSwitch);
  } else {
    doSwitch();
  }
}

function startRogueBattle(battleOpts) {
  if (!window.RogueEngine) return;
  clearPlayTimers();
  clearFx();
  clashState = null;
  GAME_MODE = 'rogue';
  paintModeUi();
  if ($('rogueStage')) $('rogueStage').hidden = true;
  if ($('teaSalon')) $('teaSalon').hidden = true;
  const shell = $('gameShell');
  if (shell) {
    shell.hidden = false;
    shell.classList.remove('dc-battle-enter');
    void shell.offsetWidth;
    shell.classList.add('dc-battle-enter');
    setTimeout(() => shell.classList.remove('dc-battle-enter'), 520);
  }
  g = RogueEngine.newBattle(battleOpts);
  closeLog();
  sel = []; msg = '';
  RogueEngine.nextRound(g);
  phase = g.over ? 'over' : 'select';
  STARTED = !g.over;
  if (g._rogue.isBoss) {
    playOmenIntro(false, 'ACT ' + g._rogue.act + ' BOSS · NIGHTMARE', g._rogue.enemyName + ' · 观测已遮蔽');
  } else {
    sfx('deal');
  }
  render();
}

function paintTeaPlaque() {
  if (!window.TeaTable) return;
  const st = TeaTable.loadStore();
  const reg = TeaTable.regularSealCount(st);
  const bossDone = TeaTable.recordOf(st, 'NanaNo').sealed;
  const titleEl = $('teaPlaqueTitle'), cntEl = $('teaPlaqueCount'), icoEl = $('teaPlaqueIcon');
  if (titleEl) titleEl.textContent = TEA_CHAR ? TEA_CHAR.name : '星愿茶话厅';
  if (cntEl) cntEl.textContent = bossDone ? '全印 8/8' : ('茶印 ' + reg + '/7');
  if (icoEl && window.CardArt) {
    const suit = TEA_CHAR ? TEA_CHAR.suit : '☕️';
    const key = TEA_CHAR ? TEA_CHAR.suitKey : 'coffee';
    icoEl.className = 'dc-tea-seal-dot s-' + key;
    const h = CardArt.miniIconSvg(suit);
    if (icoEl._html !== h) { icoEl.innerHTML = h; icoEl._html = h; }
  }
}

function paintTeaBgmBtn(st) {
  const btn = $('teaBgmBtn'), nameEl = $('teaBgmName');
  if (!btn || !window.TeaTable) return;
  const info = st || TeaTable.bgm.state();
  const show = isTeaMatch() && info.hasBgm;
  btn.hidden = !show;
  if (!show) return;
  btn.classList.toggle('is-playing', !!info.playing);
  btn.classList.toggle('is-muted', !!info.muted);
  if (nameEl) nameEl.textContent = info.muted ? '已静音' : (info.title || '专属曲');
  btn.title = info.muted ? '点击播放角色专属音乐：' + (info.title || '') : '正在播放：' + (info.title || '') + '（点击暂停）';
}

function paintTeaOppBar() {
  const bar = $('teaOppBar');
  if (!bar) return;
  const tea = isTeaMatch();
  bar.hidden = !tea;
  if (!tea) return;
  const c = g._char;
  bar.style.setProperty('--c-acc', c.accent);
  bar.classList.toggle('is-boss', !!c.eclipse);
  const med = $('teaCharMedallion');
  if (med) {
    med.className = 'dc-char-medallion s-' + c.suitKey;
    const svg = window.CardArt ? CardArt.cardEmblemSvg(c.suit, '彩') : '';
    if (med._html !== svg) { med.innerHTML = svg; med._html = svg; }
  }
  if ($('teaCharName')) $('teaCharName').textContent = c.name;
  const sig = $('teaCharSig');
  if (sig && window.CardArt) {
    const h = '<span>本命</span>' + CardArt.miniIconSvg(c.suit) + '<b>彩3</b>';
    if (sig._html !== h) { sig.innerHTML = h; sig._html = h; }
  }
  paintTeaBgmBtn();
}

function openTeaSalon() {
  if (!window.TeaTable) return;
  TeaTable.bgm.stop();
  stopTeaType();
  clearPlayTimers();
  clearFx();
  clashState = null;
  STARTED = false;
  TEA_CHAR = null;
  if ($('ov')) $('ov').classList.remove('on');
  document.documentElement.classList.remove('hard');
  const metaTc = document.querySelector('meta[name="theme-color"]');
  if (metaTc) metaTc.setAttribute('content', currentMood().tc);
  const salon = $('teaSalon'), shell = $('gameShell');
  if ($('rogueStage')) $('rogueStage').hidden = true;
  if (shell) shell.hidden = true;
  if (salon) {
    salon.hidden = false;
    salon.innerHTML = TeaTable.renderSalonHtml({ activeId: '' });
    salon.querySelectorAll('button.ts-card[data-char]').forEach((btn) => {
      btn.addEventListener('click', () => seatTeaChar(btn.getAttribute('data-char')));
    });
    const devUnlockBtn = $('teaDevUnlockBtn');
    if (devUnlockBtn) {
      devUnlockBtn.addEventListener('click', () => {
        TeaTable.setDevUnlock(!TeaTable.getDevUnlock());
        openTeaSalon();
      });
    }
    const devResetBtn = $('teaDevResetBtn');
    if (devResetBtn) {
      devResetBtn.addEventListener('click', () => {
        TeaTable.resetStore();
        TeaTable.setDevUnlock(false);
        paintTeaPlaque();
        openTeaSalon();
      });
    }
  }
  paintTeaPlaque();
}

function seatTeaChar(charId) {
  if (!window.TeaTable || !TeaTable.isUnlocked(charId)) return;
  TEA_CHAR = TeaTable.getChar(charId);
  GAME_MODE = 'tea';
  paintModeUi();
  if ($('teaSalon')) $('teaSalon').hidden = true;
  if ($('gameShell')) $('gameShell').hidden = false;
  sfx('ui');
  TeaTable.bgm.playForChar(TEA_CHAR);
  start();
}

function syncModeUrl(mode) {
  try {
    const u = new URL(location.href);
    if (mode === 'tea' || mode === 'rogue') { u.searchParams.set('mode', mode); u.searchParams.delete('char'); }
    else { u.searchParams.delete('mode'); u.searchParams.delete('char'); }
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch (e) {}
}

function setGameMode(nextMode) {
  if (nextMode !== 'classic' && nextMode !== 'tea' && nextMode !== 'rogue') return;
  if (nextMode === GAME_MODE) {
    if (nextMode === 'tea' && $('teaSalon') && $('teaSalon').hidden) openTeaSalon();
    if (nextMode === 'rogue' && $('rogueStage') && $('rogueStage').hidden) {
      if (isRogueMatch() && g._rogue.isTutorial) {
        if (window.RogueMode) RogueMode.exitTutorial();
        openRogueHub(false);
        return;
      }
      if (isRogueMatch() && STARTED && !g.over) {
        if (!window.confirm('当前远征战斗尚未结束，离开将暂退回远征首页（本战不会保存进度，可在营地重战本节点）。确定离开吗？')) return;
      }
      openRogueHub(false);
    }
    return;
  }
  if (GAME_MODE === 'classic' && STARTED && g && !g.over && !g._pvp) {
    const cut = lossDeduction(matchScore(g));
    if (!window.confirm('当前经典段位局尚未打完，切换模式会按中途离场扣 ' + cut + ' 分。确定切换吗？')) return;
    RANK.rating = Math.max(0, RANK.rating - cut);
    RANK.losses++; RANK.streak = 0;
    saveRank(RANK); paintRank();
    pushAbandon();
  } else if (GAME_MODE === 'rogue' && isRogueMatch() && STARTED && g && !g.over && !g._rogue.isTutorial) {
    if (!window.confirm('当前远征战斗尚未结束，切换模式会暂离本场战斗（自动存档保留在当前节点）。确定切换吗？')) return;
  }
  GAME_MODE = nextMode;
  syncModeUrl(nextMode);
  paintModeUi();
  sfx('ui');
  if (nextMode === 'tea') {
    if ($('rogueStage')) $('rogueStage').hidden = true;
    openTeaSalon();
  } else if (nextMode === 'rogue') {
    openRogueHub(false);
  } else {
    if (window.TeaTable) TeaTable.bgm.stop();
    stopTeaType();
    TEA_CHAR = null;
    if ($('teaSalon')) $('teaSalon').hidden = true;
    if ($('rogueStage')) $('rogueStage').hidden = true;
    if ($('gameShell')) $('gameShell').hidden = false;
    start();
  }
}

function render() {
  if (!g) return;
  const r = g.round;
  const tea = isTeaMatch();
  const rg = isRogueMatch();
  const isNm = isNightmareActive();
  document.documentElement.classList.toggle('hard', isNm);
  const metaTc = document.querySelector('meta[name="theme-color"]');
  if (metaTc) metaTc.setAttribute('content', isNm ? '#0b0910' : currentMood().tc);

  /* 战报朱印联动：噩梦局切为「蝕」，普通局为「記」 */
  document.querySelectorAll('.dc-ch-seal, .dc-mt-seal').forEach((s) => {
    if (s.textContent !== (isNm ? '蝕' : '記')) s.textContent = isNm ? '蝕' : '記';
  });

  paintTeaOppBar();
  paintRogueOppBar();
  if ($('restart')) $('restart').textContent = rg ? (g._rogue.isTutorial ? '退出教学' : '撤退认负') : '重开';

  /* 1. 对手信息与已知记牌（噩梦/首领/日蚀下彻底遮蔽已知牌，仅显示「— 不可观测 —」） */
  if (!g._pvp) {
    const aiSpec = specOf(g.ai.hand);
    const aiCold = aiSpec.filter((c) => !isPlayable(c, r)).length;
    const badge = $('oppBadge');
    if (badge) {
      if (rg) {
        badge.textContent = g._rogue.isBoss ? '首领' : (g._rogue.nodeType === 'elite' ? '精英' : '远征敌');
      } else if (tea) {
        badge.textContent = isNm ? '茶客(?)' : '茶客';
      } else {
        badge.textContent = isNm ? (g.haunt ? '噩梦降临 · ×2' : '噩梦') : '对手';
      }
      badge.classList.toggle('is-nightmare', isNm);
    }
    const oppPrefix = rg ? (g._rogue.enemyName + ' · ') : (tea ? (g._char.name + ' · ') : (isNm ? '' : '对手 · '));
    $('oppLbl').textContent = oppPrefix + '手牌 ' + g.ai.hand.length + ' 张'
      + (!isNm && aiCold ? '（' + aiCold + ' 张冷却中）' : '');
    const hideKnownNow = isNm || (rg && g._rogue && g._rogue.hideKnown);
    if (hideKnownNow) {
      setHTML('oppKnown', '<span class="dc-known-obscured">' + (isNm ? '— 不可观测 —' : '— 迷雾遮蔽 · 不可观测 —') + '</span>');
    } else {
      const known = aiSpec.filter((c) => c.seen);
      setHTML('oppKnown', known.length
        ? known.map((c) => CardArt.chipHtml(c.type, c.q, '')).join('')
        : '<span class="dc-known-empty">尚未亮出过手牌</span>');
    }
  }
  setHTML('oppBacks', g.ai.hand.map(backHtml).join(''));

  /* 2. 中央回合与漏斗补牌倒计时胶囊 */
  const dealLeft = Math.max(0, g.dealUntil - r + 1);
  const dealLow = dealLeft > 0 && dealLeft <= 5;
  if ($('roundCountBadge')) $('roundCountBadge').textContent = '第 ' + r + ' 回合';
  setHTML('mid',
    '<span class="dc-stat-chip">第 <b>' + r + '</b> 回合</span>'
    + (dealLeft > 0
      ? '<span class="dc-stat-chip deal' + (dealLow ? ' low' : '') + '" title="剩余补牌回合">' + HOURGLASS_SVG + '<b>' + dealLeft + '</b></span>'
      : '<span class="dc-stat-chip deal off" title="已停止补牌">' + HOURGLASS_SVG + '<b>0</b></span>')
  );

  /* 3. 中央对决卡槽（翻牌与结算期间由 playPair 直接平滑操控节点，不重复拆建 DOM） */
  if (phase !== 'reveal') {
    const renderSlot = (c) => {
      if (!c) return '<div class="slot">待放牌</div>';
      if (phase === 'deal') return '<div class="slot on back"></div>';
      return '<div class="slot on">' + faceHtml(c, r, false, { ignoreCd: true }) + '</div>';
    };
    const shown = (arr) => (arr && arr.length ? arr : [null, null]);
    setHTML('aiSlots', shown(g.slots.ai).map(renderSlot).join(''));
    setHTML('meSlots', shown(g.slots.me).map(renderSlot).join(''));
  }
  paintClashPill();

  /* 4. 我方手牌与常驻空白 */
  const specials = g.me.hand.map((c, i) => [c, i]).filter((p) => !p[0].blank);
  const blanks = g.me.hand.map((c, i) => [c, i]).filter((p) => p[0].blank);
  const sunGlow = phase !== 'ready' && hasSunAfterglow(g.me.hand, r);

  if ($('handCountHint')) {
    $('handCountHint').textContent = '特殊牌 ' + specials.length + ' / ' + engHandCap(g) + ' · ❄ 冷却中';
  }
  if (phase === 'ready') {
    const bkHtml = specials.map(() => '<div class="card bk-card"></div>').join('');
    const handEl = $('meHand');
    if (handEl._html !== bkHtml) { handEl.innerHTML = bkHtml; handEl._html = bkHtml; }
    setHand('meBlank', blanks.map((p) => faceHtml(p[0], r, false)).join(''));
  } else {
    setHand('meHand', specials.map((p) => faceHtml(p[0], r, sel.indexOf(p[1]) >= 0, { sunGlow, meHand: true })).join(''));
    setHand('meBlank', blanks.map((p) => faceHtml(p[0], r, sel.indexOf(p[1]) >= 0)).join(''));
  }

  /* 动态手牌重叠计算 & 窄屏双排对称网格 */
  const handEl = $('meHand');
  const handCards = handEl.querySelectorAll('.card');
  const n = handCards.length;
  const many = window.innerWidth < 760 && n >= 7;
  if (many) {
    const cols = Math.ceil(n / 2);
    const rowW0 = (handEl.clientWidth || 320) - 8;
    const baseCw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw')) || 62;
    const fitCw = Math.floor((rowW0 - (cols - 1) * 6) / cols);
    const cw = Math.max(46, Math.min(baseCw, fitCw));
    handEl.dataset.many = '1';
    handEl.style.setProperty('--cols', String(cols));
    handEl.style.setProperty('--cw', cw + 'px');
    handEl.style.setProperty('--ch', Math.round(cw * 1.41) + 'px');
  } else {
    delete handEl.dataset.many;
    handEl.style.removeProperty('--cols');
    handEl.style.removeProperty('--cw');
    handEl.style.removeProperty('--ch');
  }
  const cvw = parseFloat(getComputedStyle(handEl).getPropertyValue('--cw')) || 80;
  const rowW = (handEl.clientWidth || 560) - 16;
  const need = n > 1 ? (rowW - cvw) / (n - 1) : 0;
  const MIN_VISIBLE = 30;
  const wantOverlap = n > 1 ? Math.round(need - cvw) : 0;
  const maxOverlap = -(cvw - MIN_VISIBLE);
  /* 梦境远征全幅牌桌宽敞，宽度足够时允许 12 张牌零重叠舒展排列 */
  const overlapCap = rg ? 8 : -6;
  const overlap = n > 1 ? Math.min(8, Math.max(maxOverlap, Math.min(overlapCap, wantOverlap))) : 0;
  handEl.style.setProperty('--overlap', many ? '0px' : (n <= 5 ? '8px' : overlap + 'px'));

  document.querySelectorAll('#meHand .card, #meBlank .card').forEach((el) => {
    el.onclick = () => onPick(el.dataset.id);
  });

  /* 5. 左侧战报卷轴 + 移动端精简速报条 */
  const blockHtml = (g.blocks || []).map(roundBlockHtml).join('');
  let noticeHtml = '';
  if (msg) {
    noticeHtml = '<div class="dc-chronicle-banner' + (phase === 'discard' ? ' is-danger' : '') + '">' + msg + '</div>';
  } else if (phase === 'discard') {
    const dn = engDiscardNeed(g), dw = engDiscardWhy(g);
    noticeHtml = '<div class="dc-chronicle-banner is-danger">'
      + (dw === 'moon'
        ? '<b>🌙 对方的月亮：</b>请弃置 <b>' + dn + '</b> 张特殊牌'
        : dw === 'sin_cost'
          ? '<b>❖ 禁果破戒代价：</b>请手动弃置 <b>' + dn + '</b> 张特殊牌'
          : '<b>超出上限：</b>请弃置 <b>' + dn + '</b> 张特殊牌')
      + '</div>';
  }
  const fullLogHtml = noticeHtml
    + (blockHtml ? '<div class="rb-list">' + blockHtml + '</div>'
      : '<p class="dc-chronicle-empty">本局战报将按回合记录双方出牌、修正点数与彩卡绝招。</p>');
  setHTML('banner', fullLogHtml);
  setHTML('mobileLogBody', fullLogHtml);

  const mt = $('mobileTickerText');
  if (mt) {
    if (g.blocks && g.blocks.length) {
      const b0 = g.blocks[0];
      const rt = b0.res === 'me' ? '我方胜' : b0.res === 'ai' ? '对方胜' : '平局';
      mt.textContent = 'R' + b0.r + ' · ' + b0.mp + ':' + b0.tp + ' ' + rt + (b0.fx && b0.fx.length ? ' · ' + b0.fx.join(' ') : '');
    } else {
      mt.textContent = phase === 'ready' ? '准备开局 · 点选开始对局翻牌' : '第 ' + r + ' 回合 · 点此查看战报记录';
    }
  }

  paintTacticalBar();
  paintPrimary();
  paintSkillPop();
  paintStalematePill();

    /* 6. 结算弹层 */
  const ov = $('ov');
  if (phase === 'over') {
    const t = $('ovTitle'), rs = $('ovReason'), seal = $('ovSeal');
    const ovCard = ov ? ov.querySelector('.ov-result') : null;
    const teaQuoteEl = $('ovTeaQuote'), teaSealEl = $('ovTeaSeal'), chSeatBtn = $('ovChangeSeat'), againBtn = $('ovAgain');
    if (chSeatBtn) chSeatBtn.hidden = !tea;
    if (!g._ranked) {
      g._ranked = true;
      if (rg && window.RogueMode) {
        g._rogueRes = RogueMode.onBattleFinish(g);
        const box = $('ovRank');
        if (box && g._rogueRes) box.textContent = g._rogueRes.summary || '';
      } else if (tea) {
        g._teaRes = TeaTable.recordResult(g._char.id, g.winner);
        paintTeaPlaque();
        const box = $('ovRank');
        const rec = g._teaRes.rec;
        if (box) {
          box.textContent = '角色茶桌 · vs ' + g._char.name + '（累计 ' + rec.wins + ' 胜 ' + rec.losses + ' 负 · 不影响经典段位）';
        }
        showTeaLine(g._char, g.winner === 'me' ? 'defeat' : 'victory', g.winner === 'me');
      } else {
        applyRank(g.winner);
      }
      sfx(g.winner === 'me' ? 'win' : g.winner === 'ai' ? 'lose' : 'tie');
    }
    const rgOc = (rg && g._rogueRes) ? g._rogueRes.outcome : '';
    const isRgGrandClear = rgOc === 'clear';
    const isRgTutClear = rgOc === 'tutorial_clear';
    const isRgHardClear = isRgGrandClear && g._rogue && g._rogue.difficulty === 'hard';
    if (ovCard) {
      ovCard.classList.toggle('is-rogue-clear', isRgGrandClear || isRgTutClear);
      ovCard.classList.toggle('is-hard-clear', isRgHardClear);
    }
    if (seal) {
      if (isRgGrandClear) {
        seal.className = 'ov-result-seal is-clear-crown' + (isRgHardClear ? ' is-hard' : '');
        seal.textContent = isRgHardClear ? '穹' : '圓';
      } else if (isRgTutClear) {
        seal.className = 'ov-result-seal is-clear-crown';
        seal.textContent = '畢';
      } else if (tea && g.winner === 'me' && window.CardArt) {
        seal.className = 'ov-result-seal is-logo s-' + g._char.suitKey;
        seal.innerHTML = CardArt.miniIconSvg(g._char.suit);
      } else {
        seal.className = 'ov-result-seal';
        seal.textContent = g.winner === 'me' ? '勝' : g.winner === 'ai' ? '負' : '和';
      }
    }
    t.textContent = isRgHardClear ? '✦ 七幕全通 · 跨越视界'
      : isRgGrandClear ? '✦ 远征通关 · 彼岸圆满'
      : isRgTutClear ? '✦ 见习圆满 · 教学结业'
      : g.winner === 'me' ? '你赢了'
      : g.winner === 'ai' ? (rg ? '本战失利' : '惜败一局')
      : '握手言和';
    t.className = g.winner === 'me' ? 'win' : g.winner === 'ai' ? 'lose' : 'tie';
    if (tea && g.winner === 'me') {
      rs.textContent = '';
      rs.hidden = true;
    } else {
      rs.hidden = false;
      const cleanReason = tea ? String(g.reason || '').replace(/\bAI\b/g, g._char.name) : g.reason;
      rs.textContent = cleanReason + ' · 共 ' + g.round + ' 回合';
    }
    if (againBtn) {
      if (rg && g._rogueRes) {
        const oc = g._rogueRes.outcome;
        againBtn.textContent = oc === 'tutorial_clear' ? '领取教学结业状 →'
          : oc === 'clear' ? '揭启通关纪念状 →'
          : oc === 'gameover' ? '查看远征结局 →'
          : g._rogueRes.nextIsReward ? '步入奖励神龛 →'
          : g._rogueRes.nextIsWorkshop ? '步入织梦工坊 →'
          : oc === 'revive' ? '携卡包火种返回营地 →'
          : '前往休整营地 →';
      } else {
        againBtn.textContent = '再来一局';
      }
    }
    if (rg) {
      if (teaQuoteEl) teaQuoteEl.hidden = true;
      if (teaSealEl) {
        const dc = g._rogueRes && g._rogueRes.dropCard;
        const pityCai = !!(g._rogueRes && g._rogueRes.pityCai);
        if (isRgHardClear) {
          teaSealEl.innerHTML = '<strong>✦ 七幕四十九站 · 星海巨鲸·高维之眼已落幕</strong><span>裂隙海峡与诺斯塔伽双日归寂——点击下方揭启你的「七幕困难远征纪念状」</span>';
          teaSealEl.hidden = false;
        } else if (isRgGrandClear) {
          teaSealEl.innerHTML = '<strong>✦ 四幕二十八站 · 终末守梦者已落幕</strong><span>跨越索格诺四境的旅途迎来圆满——点击下方封存你的「通关纪念状」与终局牌组</span>';
          teaSealEl.hidden = false;
        } else if (dc && window.CardArt) {
          const lootTitle = pityCai ? '★ 0 彩保底 · 精英彩卡掉落！' : '★ 精英战利品掉落！';
          const extraTut = isRgTutClear ? ' · 新手教学已圆满结业！' : '';
          teaSealEl.innerHTML = '<strong>' + lootTitle + '</strong><span>获得 ' + CardArt.chipHtml(dc.type, dc.q, dc.pts) + ' 已收入行囊' + extraTut + '</span>';
          teaSealEl.hidden = false;
        } else if (isRgTutClear) {
          teaSealEl.innerHTML = '<strong>✦ 梦境远征新手教学圆满结业！</strong><span>点击下方领取教学结业状，开启你的正式梦境远征吧~</span>';
          teaSealEl.hidden = false;
        } else {
          teaSealEl.hidden = true;
        }
      }
      const om = $('ovOmen');
      if (om) { om.textContent = ''; om.className = 'ov-omen'; }
    } else if (tea) {
      if (teaQuoteEl) {
        const ql = TeaTable.pickLine(g._char, g.winner === 'me' ? 'defeat' : 'victory');
        teaQuoteEl.textContent = g._char.name + '：「' + ql + '」';
        teaQuoteEl.hidden = !ql;
      }
      if (teaSealEl) {
        const tr = g._teaRes || {};
        const sealIco = window.CardArt ? CardArt.miniIconSvg(g._char.suit) : '';
        if (tr.bossJustUnlocked) {
          teaSealEl.innerHTML = '<strong>' + sealIco + ' 获得「' + escT(g._char.name) + '」茶印！</strong><span>✦ 七印齐聚 · 终幕秘座「神秘鲸鱼女子」已于星愿茶话厅显现！</span>';
          teaSealEl.hidden = false;
        } else if (tr.isFirstSeal) {
          teaSealEl.innerHTML = '<strong>' + sealIco + ' 首次获胜！获得「' + escT(g._char.name) + '」茶印</strong><span>咖啡馆茶印 ' + tr.regularSeals + ' / 7</span>';
          teaSealEl.hidden = false;
        } else {
          teaSealEl.hidden = true;
        }
      }
      const om = $('ovOmen');
      if (om) { om.textContent = ''; om.className = 'ov-omen'; }
    } else {
      if (teaQuoteEl) teaQuoteEl.hidden = true;
      if (teaSealEl) teaSealEl.hidden = true;
      const om = $('ovOmen');
      if (om) {
        om.textContent = RANK.omen ? '……有什么东西正朝这边过来。下一局，它不会留手。' : '';
        om.className = 'ov-omen' + (RANK.omen ? ' on' : '');
      }
    }
    const radar = $('ovRadar');
    if (radar && !g._pvp && g.hist && g.hist.length) {
      const d = matchScoreDetail(g);
      radar.hidden = false;
      radar.innerHTML = d.dims.map((x) =>
        '<div class="ov-dim-row"><div class="ov-dim-head"><span>' + x.name + '</span><b>' + x.val + '</b></div>'
        + '<div class="ov-dim-bar"><i style="width:' + x.val + '%"></i></div></div>'
      ).join('');
    } else if (radar) {
      radar.hidden = true;
    }
    ov.classList.add('on');
  } else {
    ov.classList.remove('on');
  }
}

function paintPrimary() {
  const btn = $('primary');
  if (!btn) return;
  btn.disabled = true;
  btn.classList.toggle('danger', phase === 'discard');
  if (phase === 'ready') { btn.textContent = '开始对局 · 翻开手牌'; btn.disabled = false; }
  else if (phase === 'select') { btn.textContent = sel.length === 2 ? '盖牌并声明准备' : '请选择 2 张牌 (' + sel.length + '/2)'; btn.disabled = sel.length !== 2; }
  else if (phase === 'discard') { const dn = engDiscardNeed(g); btn.textContent = '确认弃置 (' + sel.length + '/' + dn + ')'; btn.disabled = sel.length !== dn; }
  else if (phase === 'over') { btn.textContent = isRogueMatch() ? '继续远征' : '再来一局'; btn.disabled = false; }
  else { btn.textContent = '对决结算中…'; }
}

function paintSelection() {
  const picked = new Set(sel.map((i) => (g.me.hand[i] || {}).id));
  document.querySelectorAll('#meHand .card, #meBlank .card').forEach((el) => {
    const on = picked.has(el.getAttribute('data-id'));
    if (el.classList.contains('pick') !== on) el.classList.toggle('pick', on);
  });
  paintTacticalBar();
  paintPrimary();
  paintSkillPop();
  paintStalematePill();
}

function onPick(id) {
  if (phase !== 'select' && phase !== 'discard') return;
  const i = g.me.hand.findIndex((c) => c.id === id);
  if (i < 0) return;
  const k = sel.indexOf(i);
  if (k >= 0) { sel.splice(k, 1); sfx('unpick'); return paintSelection(); }
  const max = phase === 'discard' ? engDiscardNeed(g) : 2;
  if (sel.length >= max) {
    if (phase !== 'discard') return;
    sel.shift();
  }
  if (phase === 'select' && !engIsPlayableMe(g.me.hand[i], g.round)) return;
  if (phase === 'discard' && g.me.hand[i].blank) return;
  sel.push(i);
  sfx('pick');
  paintSelection();
}

function start() {
  clearPlayTimers();
  clearFx();
  stopTeaType();
  clashState = null;
  if (GAME_MODE === 'tea') {
    if (!window.TeaTable || !TEA_CHAR) { openTeaSalon(); return; }
    g = newGame(Date.now() & 0x7fffffff);
    g._mode = 'tea';
    g._char = TEA_CHAR;
    g.level = TEA_CHAR.eclipse ? 'nightmare' : ('tea:' + TEA_CHAR.id);
    closeLog();
    sel = []; phase = 'select'; msg = '';
    TEA_LAST_TALK_R = -9;
    nextRound(g);
    TeaTable.ensureSignatureCard(g, TEA_CHAR.suit);
    phase = g.over ? 'over' : 'ready';
    STARTED = false;
    paintTeaPlaque();
    render();
    showTeaLine(TEA_CHAR, 'open', false);
    return;
  }
  const haunt = !!RANK.omen;
  RANK.omen = 0;
  saveRank(RANK);
  g = newGame(Date.now() & 0x7fffffff);
  if (haunt) g.haunt = true;
  g.level = aiLevel();
  g.ratingBefore = RANK.rating;
  g.tierBefore = tierOf(RANK.rating).name;
  closeLog();
  sel = []; phase = 'select'; msg = '';
  nextRound(g);
  phase = g.over ? 'over' : 'ready';
  STARTED = false;
  paintRank();
  render();
}

function primary() {
  if (phase === 'ready') {
    phase = 'select'; STARTED = true; sel = [];
    if (isNightmareActive()) {
      if (isTeaMatch()) playOmenIntro(false, 'ECLIPSE · UNOBSERVABLE', g._char.name + ' · 观测已遮蔽');
      else playOmenIntro(!!g.haunt);
    } else {
      sfx('deal');
    }
    render();
    return;
  }
  if (phase === 'over') {
    if (isRogueMatch()) { openRogueHub(true); return; }
    return start();
  }
  if (phase === 'select' && sel.length === 2) return playPair();
  if (phase === 'discard' && sel.length === engDiscardNeed(g)) {
    const cards = sel.map((i) => g.me.hand[i]).filter((c) => c && !c.blank);
    engApplyDiscard(g, 'me', cards);
    const lh2 = lastHist(g);
    if (lh2) lh2.dropMe = cards.map(cTxt);
    sfx('discard');
    sel = [];
    if (engTailCheck(g)) { phase = 'over'; return render(); }
    phase = 'select'; msg = '';
    engNextRound(g);
    if (g.over) phase = 'over';
    return render();
  }
}

function paintChronicleOnly() {
  if (!g) return;
  const blockHtml = (g.blocks || []).map(roundBlockHtml).join('');
  let noticeHtml = '';
  if (msg) {
    noticeHtml = '<div class="dc-chronicle-banner' + (phase === 'discard' ? ' is-danger' : '') + '">' + msg + '</div>';
  } else if (phase === 'discard') {
    const dn = engDiscardNeed(g), dw = engDiscardWhy(g);
    noticeHtml = '<div class="dc-chronicle-banner is-danger">'
      + (dw === 'moon'
        ? '<b>🌙 对方的月亮：</b>请弃置 <b>' + dn + '</b> 张特殊牌'
        : dw === 'sin_cost'
          ? '<b>❖ 禁果破戒代价：</b>请手动弃置 <b>' + dn + '</b> 张特殊牌'
          : '<b>超出上限：</b>请弃置 <b>' + dn + '</b> 张特殊牌')
      + '</div>';
  }
  const fullLogHtml = noticeHtml
    + (blockHtml ? '<div class="rb-list">' + blockHtml + '</div>'
      : '<p class="dc-chronicle-empty">本局战报将按回合记录双方出牌、修正点数与彩卡绝招。</p>');
  setHTML('banner', fullLogHtml);
  setHTML('mobileLogBody', fullLogHtml);

  const mt = $('mobileTickerText');
  if (mt) {
    if (g.blocks && g.blocks.length) {
      const b0 = g.blocks[0];
      const rt = b0.res === 'me' ? '我方胜' : b0.res === 'ai' ? '对方胜' : '平局';
      mt.textContent = 'R' + b0.r + ' · ' + b0.mp + ':' + b0.tp + ' ' + rt + (b0.fx && b0.fx.length ? ' · ' + b0.fx.join(' ') : '');
    } else {
      mt.textContent = phase === 'ready' ? '准备开局 · 点选开始对局翻牌' : '第 ' + g.round + ' 回合 · 点此查看战报记录';
    }
  }
}

/* 零 DOM 重建、纯 GPU 合成的从容 4 拍对决流程：
   第 1 拍 (0–440ms)     ：盖牌落桌（期间异步算 AI，绝不冻帧）
   第 2 拍 (440–1160ms)  ：建一次翻牌节点 + rAF 触发 640ms 丝滑 3D 翻开（纯 GPU transform）
   第 3 拍 (1160ms起)    ：翻牌完全静止后呈现点数碰撞 + 胜方高光 + 最高优先级融合特效（A切镜 + B牌桌演武）
   第 4 拍 (+580ms收牌)  ：直接在原卡槽切 class 做滑移/咖啡弹回，动画结束后一次性干净刷新进入下回合 */
function playPair() {
  const mine = sel.map((i) => g.me.hand[i]);
  if (mine.some((c) => !engIsPlayableMe(c, g.round))) return;

  const snap = {
    handMe: g.me.hand.slice(), handAi: g.ai.hand.slice(),
    deckB: g.deck.length,
    coldMe: specOf(g.me.hand).filter((c) => !isPlayable(c, g.round)).length,
    coldAi: specOf(g.ai.hand).filter((c) => !isPlayable(c, g.round)).length
  };

  /* 第 1 拍：我方手牌移出、双方牌背落槽 */
  sel = [];
  phase = 'deal';
  clashState = null;
  msg = '';
  sfx('place');

  const mineSet = new Set(mine);
  g.me.hand = g.me.hand.filter((c) => !mineSet.has(c));
  g.slots = { me: mine, ai: [makeBlank(), makeBlank()] };
  render();

  /* 下一帧异步计算 AI，绝不卡住首帧盖牌动画 */
  playTimers.push(setTimeout(() => {
    const ap = pickPairs(g, 'ai', aiLevel(), { playerPlay: mine, playerFullHand: snap.handMe });
    const theirs = ap.map((i) => g.ai.hand[i]);
    g.ai.hand = g.ai.hand.filter((c) => theirs.indexOf(c) < 0);
    g.slots = { me: mine, ai: theirs };
    setHTML('oppBacks', g.ai.hand.map(backHtml).join(''));

    /* 第 2 拍：420ms 后把 4 张卡一次性渲染为翻牌容器，再用 rAF 优雅翻转 640ms */
    playTimers.push(setTimeout(() => {
      phase = 'reveal';
      const buildFlip = (c) =>
        '<div class="slot on flip" data-cid="' + escT(c.id) + '" data-blank="' + (c.blank ? '1' : '0') + '">'
        + '<div class="fi"><div class="fb"></div><div class="ff">'
        + faceHtml(c, g.round, false, { ignoreCd: true })
        + '</div></div></div>';

      const aiEl = $('aiSlots'), meEl = $('meSlots');
      if (aiEl) { aiEl.innerHTML = theirs.map(buildFlip).join(''); aiEl._html = aiEl.innerHTML; }
      if (meEl) { meEl.innerHTML = mine.map(buildFlip).join(''); meEl._html = meEl.innerHTML; }
      paintPrimary();
      paintTacticalBar();

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.querySelectorAll('#aiSlots .slot.flip, #meSlots .slot.flip').forEach((el) => {
            el.classList.add('is-flipped');
          });
        });
      });
      playTimers.push(setTimeout(() => { sfx('reveal'); }, 170));

      /* 第 3 拍：等 640ms 翻牌完全落定后再解算点数碰撞 + 播最高优先级融合特效（绝不提前刷新手牌！） */
      playTimers.push(setTimeout(() => {
        const res = engResolveRound(g, mine, theirs);
        updateStalemateCounter(g, mine, theirs, res);
        const shortCards = (arr) => arr.map((c) => c.blank ? '空白' : c.type + c.q).join(' ');
        const fxTxt = (res.sk || []).map((x) => (x.side === 'me' ? '我方' : '对方') + '·'
          + (x.name === SKILL[x.type] ? (SKILL_SHORT[x.type] || x.name) : x.name));
        if (res.sinFx && res.sinFx.type) fxTxt.push('罪·' + res.sinFx.type);
        g.blocks.unshift({ r: g.round, m: shortCards(mine), mp: res.pP, t: shortCards(theirs), tp: res.aP, fx: fxTxt, res: res.result });
        if (g.blocks.length > 16) g.blocks.length = 16;

        g.hist.push({
          r: g.round,
          handMe: snap.handMe.map(cTxt), handAi: snap.handAi.map(cTxt),
          playMe: mine.map(cTxt), playAi: theirs.map(cTxt),
          rawP: res.rawP, rawA: res.rawA, pP: res.pP, aP: res.aP, res: res.result,
          fx: (res.sk || []).map((x) => ({ side: x.side, name: x.name })),
          loot: (res.loot || []).map(cTxt), umb: res.umb ? 1 : 0, kill: res.kill || '',
          deckB: snap.deckB, deckA: g.deck.length, coldMe: snap.coldMe, coldAi: snap.coldAi,
          dropMe: [], dropAi: []
        });

        /* 记录咖啡保底的卡牌 id */
        const kept = [];
        if (res.result === 'ai') {
          mine.forEach((c) => { if (!c.blank && g.me.hand.indexOf(c) >= 0) kept.push(c.id); });
        } else if (res.result === 'me') {
          theirs.forEach((c) => { if (!c.blank && g.ai.hand.indexOf(c) >= 0) kept.push(c.id); });
        }

        clashState = { res: res.result, pP: res.pP, aP: res.aP, rawP: res.rawP, rawA: res.rawA, kept };
        paintClashPill();
        paintChronicleOnly();

        /* 直接给胜方已有卡槽节点挂高光 class，零 DOM 重建 */
        if (res.result === 'me') {
          document.querySelectorAll('#meSlots .slot').forEach((el) => el.classList.add('is-win'));
        } else if (res.result === 'ai') {
          document.querySelectorAll('#aiSlots .slot').forEach((el) => el.classList.add('is-win'));
        }

        /* 触发融合版特效（若有彩卡+罪牌同时触发，自动按「先彩卡、后罪牌」两段接力播放！） */
        const vfxDur = paintSkillFx(res.sk, res.sinFx);
        const holdMs = vfxDur > 0 ? Math.max(900, vfxDur - 120) : 780;

        /* 角色茶桌：触发本命彩卡或每回合分出胜负时亮起顶部大号对话气泡（带打字机与光晕脉冲） */
        if (isTeaMatch()) {
          const sigFired = (res.sk || []).some((x) => x.side === 'ai' && x.type === g._char.suit);
          if (sigFired) {
            showTeaLine(g._char, 'sig', true);
          } else if (res.result === 'ai' || res.result === 'me') {
            showTeaLine(g._char, res.result === 'ai' ? 'winRound' : 'loseRound', false);
          }
        }

        /* 第 4 拍：柔和收牌（直接切原槽位 class，零重建） */
        playTimers.push(setTimeout(() => {
          if (res.result === 'me') {
            document.querySelectorAll('#aiSlots .slot').forEach((el) => {
              if (el.getAttribute('data-blank') === '1') return;
              const cid = el.getAttribute('data-cid');
              el.classList.add(kept.indexOf(cid) >= 0 ? 'is-coffee-keep' : 'is-loot-to-me');
            });
          } else if (res.result === 'ai') {
            document.querySelectorAll('#meSlots .slot').forEach((el) => {
              if (el.getAttribute('data-blank') === '1') return;
              const cid = el.getAttribute('data-cid');
              el.classList.add(kept.indexOf(cid) >= 0 ? 'is-coffee-keep' : 'is-loot-to-ai');
            });
          }

          /* 等 580ms 收牌彻底滑完，一次性刷新手牌并进入下回合 */
          playTimers.push(setTimeout(() => {
            clashState = null;
            const out = engAfterRound(g, res);
            if (out.over) { phase = 'over'; return render(); }
            if (out.droppedAi && out.droppedAi.length) {
              const lh = lastHist(g);
              if (lh) lh.dropAi = out.droppedAi.map(cTxt);
              msg = '对手手牌超上限，弃置了 ' + out.droppedAi.length + ' 张回牌堆';
            }
            if (out.need > 0) { phase = 'discard'; sel = autoLowest(g); return render(); }
            engNextRound(g);
            if (g.over) { phase = 'over'; return render(); }
            phase = 'select';
            render();
          }, 580));
        }, holdMs));
      }, 740));
    }, 390));
  }, 50));
}

function doRestart() {
  if (isRogueMatch()) {
    if (g._rogue && g._rogue.isTutorial) {
      if (window.RogueMode) RogueMode.exitTutorial();
      openRogueHub(false);
      return;
    }
    if (!g.over) {
      if (!window.confirm('确定主动撤退认负吗？出战手牌将归还牌堆；若卡包中仍有火种，可返回营地重战本节点。')) return;
      g.over = true; g.phase = 'over'; g.winner = 'ai'; g.reason = '主动撤退回营地';
      phase = 'over';
      render();
    } else {
      openRogueHub(true);
    }
    return;
  }
  if (isTeaMatch()) { start(); return; }
  if (RANK.omen) { RANK.omen = 0; RANK.streak = 0; saveRank(RANK); paintRank(); }
  if (STARTED && g && !g.over) {
    const cut = lossDeduction(matchScore(g));
    if (!window.confirm('这局还没打完，中途重开会扣 ' + cut + ' 分。确定要重开吗？')) return;
    RANK.rating = Math.max(0, RANK.rating - cut);
    RANK.losses++;
    RANK.streak = 0;
    saveRank(RANK); paintRank();
    pushAbandon();
  }
  start();
}

/* ===================== 对局记录导出（v2 · 全模式 100% 兼容新版与旧版 analysis.html） ===================== */
const MATCH_VER = 'v2';
const DOC_VER = '20261216';
const LEVEL_NAME = { easy: '简单', normal: '普通', hard: '困难', nightmare: '噩梦' };
const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
const cTxt = (c) => (!c ? '' : c.blank ? '空白' : c.type + c.q);
const arrTxt = (a) => (a && a.length ? a.join(' ') : '-');
const kv = (k, v) => '  ' + k + '：' + v;

function lastHist(g2) { return (g2 && g2.hist && g2.hist.length) ? g2.hist[g2.hist.length - 1] : null; }
function stampNow() {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
    + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
}
function durTxt(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return Math.floor(s / 60) + ' 分 ' + pad2(s % 60) + ' 秒';
}

function buildMatchTxt(g2) {
  if (!g2) return '';
  const win = g2.winner === 'me' ? '你赢了' : g2.winner === 'ai' ? '你输了' : '平局';
  const rows = g2.hist || [];
  const fxTxt = (list) => (list && list.length
    ? list.map((x) => (x.side === 'me' ? '我方' : '对方') + '·' + x.name).join(' / ') : '-');
  const after = typeof g2.rankAfter === 'number' ? g2.rankAfter : RANK.rating;
  const before = typeof g2.rankBefore === 'number' ? g2.rankBefore : after - (g2.rankDelta || 0);
  const isTea = g2._mode === 'tea' && g2._char;
  const isRogue = g2._mode === 'rogue' && g2._rogue;
  const mode = isRogue ? 'rogue' : isTea ? 'tea' : 'classic';
  const deltaTxt = (isTea || isRogue) ? '不计入经典段位' : (before + ' → ' + after + '（' + (after >= before ? '+' : '') + (after - before) + '）');
  const meSp = specOf(g2.me.hand).length, aiSp = specOf(g2.ai.hand).length;
  const nowTs = Date.now();
  const elapsedSec = Math.max(0, Math.round((nowTs - (g2.t0 || nowTs)) / 1000));
  const handCap = engHandCap(g2);
  const initWindow = isRogue ? (g2._rogue.dealWindow || 8) : CONF.window;
  const cleanReason = isRogue
    ? String(g2.reason || '-').replace(/\bAI\b/g, g2._rogue.enemyName || '对手')
    : isTea
      ? String(g2.reason || '-').replace(/\bAI\b/g, g2._char.name)
      : (g2.reason || '-');

  const teaMeta = isTea ? {
    id: g2._char.id,
    name: g2._char.name,
    title: g2._char.title || '',
    suit: g2._char.suit,
    suitKey: g2._char.suitKey || '',
    stars: g2._char.stars || 0,
    eclipse: !!g2._char.eclipse,
    omniscient: !!g2._char.omniscient
  } : null;

  const rogueRelics = isRogue ? (g2._rogue.relics || []).map((rid) => {
    const rm = window.RogueMode && RogueMode.RELIC_MAP && RogueMode.RELIC_MAP[rid];
    return { id: rid, name: rm ? rm.name : rid, desc: rm ? rm.desc : '' };
  }) : [];

  const rogueMeta = isRogue ? {
    act: g2._rogue.act,
    actName: g2._rogue.actName || '',
    nodeLabel: g2._rogue.nodeLabel || '',
    nodeType: g2._rogue.nodeType || 'battle',
    enemyName: g2._rogue.enemyName || '',
    enemyAi: g2._rogue.enemyAi || 'easy',
    isBoss: !!g2._rogue.isBoss,
    isTutorial: !!g2._rogue.isTutorial,
    dealWindow: initWindow,
    handCap,
    packCount: (g2._rogue.packIds || []).length,
    relics: rogueRelics
  } : null;

  const aiDesc = isRogue
    ? ((LEVEL_NAME[g2._rogue.enemyAi] || g2._rogue.enemyAi || '-') + (g2._rogue.isBoss ? '（首领噩梦）' : ''))
    : isTea
      ? (g2._char.omniscient ? (g2._char.name + '（高维全知反制 · 深渊日蚀）') : (g2._char.name + ' 专属牌风'))
      : (LEVEL_NAME[g2.level] || g2.level || '-');

  const exportedAt = stampNow();
  const L = [
    '==========================================================',
    '幻梦牌 · 对局记录 ' + MATCH_VER,
    '==========================================================',
    '【对局信息】',
    kv('导出时间', exportedAt),
    kv('对局用时', durTxt(elapsedSec * 1000)),
    kv('规则版本', DOC_VER),
    kv('对局模式', isRogue
      ? ((g2._rogue.isTutorial ? '梦境远征教学 · ' : '梦境远征 · ') + g2._rogue.nodeLabel + ' ' + g2._rogue.enemyName)
      : isTea
        ? ('星愿茶话厅 · ' + g2._char.name)
        : '经典段位'),
    kv('AI 难度', aiDesc),
    kv('段位', isRogue ? '梦境远征独立存档' : isTea ? '角色茶桌独立记录' : ((g2.tierBefore || '-') + '（' + before + ' 分）')),
    kv('被盯上的局', g2.haunt ? '是（连胜彩蛋）' : '否'),
    kv('随机种子', String(g2.seed)),
    kv('结果', win),
    kv('结束原因', cleanReason),
    kv('回合数', String(rows.length) + ' 回合已结算'),
    kv('段位分', deltaTxt),
    kv('终局手牌', '我方 ' + meSp + ' 特殊 + 空白　对方 ' + aiSp + ' 特殊 + 空白　牌堆 ' + g2.deck.length + ' 张'),
  ];
  if (isTea) {
    L.push(kv('茶客档案', g2._char.name + '（本命 ' + g2._char.suit + '彩3' + (g2._char.omniscient ? ' · 高维全知反制' : '') + (g2._char.eclipse ? ' · 深渊日蚀' : '') + '）'));
  }
  if (isRogue) {
    L.push(kv('远征参数', '64 张牌池 · 手牌上限 ' + handCap + ' · 补牌窗口 ' + initWindow + ' 回合 · 卡包火种 ' + rogueMeta.packCount + ' 张'));
    L.push(kv('生效祝福', rogueRelics.length ? rogueRelics.map((r) => r.name).join('、') : '无'));
  }
  L.push('');
  L.push('【逐回合】');
  rows.forEach((h) => {
    L.push('  R' + h.r + '　你 ' + arrTxt(h.playMe) + '（' + h.pP + '）　对方 ' + arrTxt(h.playAi) + '（' + h.aP + '）　'
      + (h.res === 'me' ? '你赢' : h.res === 'ai' ? '你输' : '平局')
      + (fxTxt(h.fx) === '-' ? '' : '　特效 ' + fxTxt(h.fx)));
  });
  L.push('');
  L.push('==========================================================');
  L.push('【结构化 JSON】（给复盘页面直接读：文件末尾这一段整体就是 JSON）');
  try {
    L.push(JSON.stringify({
      format: 'dreamcard-match',
      ver: MATCH_VER,
      docVer: DOC_VER,
      mode,
      exportedAt,
      t0: g2.t0,
      t1: nowTs,
      seconds: elapsedSec,
      seed: g2.seed,
      level: isRogue ? (g2._rogue.enemyAi || 'easy') : isTea ? ('tea:' + g2._char.id) : (g2.level || ''),
      haunt: !!g2.haunt,
      conf: {
        cap: handCap,
        window: initWindow,
        endCap: CONF.endCap,
        poolSize: isRogue ? 64 : 32
      },
      result: {
        winner: g2.winner,
        reason: cleanReason,
        rounds: rows.length
      },
      winner: g2.winner,
      reason: cleanReason,
      roundCount: rows.length,
      dealUntil: g2.dealUntil,
      deckLeft: g2.deck.length,
      ratingBefore: (isTea || isRogue) ? null : before,
      ratingAfter: (isTea || isRogue) ? null : after,
      rankBefore: (isTea || isRogue) ? null : before,
      rankAfter: (isTea || isRogue) ? null : after,
      rankDelta: (isTea || isRogue) ? 0 : (after - before),
      tier: isRogue ? '梦境远征' : isTea ? '星愿茶话厅' : (g2.tierBefore || ''),
      tierBefore: isRogue ? '梦境远征' : isTea ? '星愿茶话厅' : (g2.tierBefore || ''),
      tierAfter: isRogue ? '梦境远征' : isTea ? '星愿茶话厅' : tierOf(after).name,
      tea: teaMeta,
      rogue: rogueMeta,
      finalHands: {
        me: g2.me.hand.map(cTxt),
        ai: g2.ai.hand.map(cTxt)
      },
      stats: g2.stats || {},
      rounds: rows,
      hist: rows
    }));
  } catch (e) {}
  return L.join('\n');
}

function openLog() {
  if (!g) return;
  const txt = buildMatchTxt(g);
  const t = $('logText');
  if (t) t.value = txt;
  try { localStorage.setItem('qc_latest_analysis_txt', txt); } catch (e) {}
  if ($('logPanel')) $('logPanel').classList.add('on');
}
function closeLog() {
  if ($('logPanel')) $('logPanel').classList.remove('on');
}
function downloadLog() {
  if (!g || !g.over) return;
  const txt = buildMatchTxt(g);
  try { localStorage.setItem('qc_latest_analysis_txt', txt); } catch (e) {}
  const d = new Date();
  const modeTag = (g._mode === 'rogue' && g._rogue)
    ? ('远征_' + String(g._rogue.nodeLabel || '').replace(/[^\w-]/g, ''))
    : (g._mode === 'tea' && g._char)
      ? ('茶话厅_' + g._char.name)
      : '段位';
  const name = '幻梦牌_' + modeTag + '_' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate())
    + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '_' + (g.winner === 'me' ? '胜' : g.winner === 'ai' ? '负' : '平') + '.txt';
  try {
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 1800);
  } catch (e) {}
}
function copyLog() {
  const t = $('logText');
  if (!t) return;
  const btn = $('logCopy');
  const done = (ok) => {
    if (!btn) return;
    btn.textContent = ok ? '已复制 ✓' : '请手动复制';
    setTimeout(() => { btn.textContent = '复制全文'; }, 1500);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t.value).then(() => done(true)).catch(() => done(false));
  } else {
    t.select();
    try { done(document.execCommand('copy')); } catch (e) { done(false); }
  }
}

/* ===================== 疑似死局检测（连续 7 次金/普原始点数平局）与主动重置 ===================== */
const STALEMATE_TIE_THRESHOLD = 7;

function updateStalemateCounter(g2, mine, theirs, res) {
  if (!g2 || g2._pvp || !res) return;
  const played = (mine || []).concat(theirs || []);
  const hasCaiPlayed = played.some((c) => c && !c.blank && c.q === '彩');
  const hasGoldOrPu = played.some((c) => c && !c.blank && (c.q === '金' || c.q === '普'));
  const isGoldPuRawTie = !hasCaiPlayed && hasGoldOrPu && res.rawP === res.rawA && res.result === 'tie';
  if (isGoldPuRawTie) {
    g2._gpTieStreak = (g2._gpTieStreak | 0) + 1;
    if (g2._gpTieStreak >= STALEMATE_TIE_THRESHOLD) {
      g2._stalemateOffer = true;
    }
  } else {
    g2._gpTieStreak = 0;
  }
}

function paintStalematePill() {
  const btn = $('stalemateBtn');
  if (!btn) return;
  const show = !!(g && !g._pvp && !g.over && g._stalemateOffer && (phase === 'select' || phase === 'discard'));
  btn.hidden = !show;
}

function triggerStalemateReset() {
  closeModal('stalemateModal');
  if (!g || g._pvp || g.over || !g._stalemateOffer) return;
  if (phase !== 'select' && phase !== 'discard') return;

  sel = [];
  if (isRogueMatch() && window.RogueEngine && typeof RogueEngine.resetHands === 'function') {
    RogueEngine.resetHands(g);
  } else {
    const mSp = specOf(g.me.hand), aSp = specOf(g.ai.hand);
    const mNeed = mSp.length, aNeed = aSp.length;
    g.me.hand = g.me.hand.filter((c) => c.blank);
    g.ai.hand = g.ai.hand.filter((c) => c.blank);
    for (const c of mSp.concat(aSp)) {
      c.cdUntil = undefined;
      c.seen = false;
      g.deck.push(c);
    }
    const rngFn = typeof g.rng === 'function' ? g.rng : Math.random;
    for (let i = g.deck.length - 1; i > 0; i--) {
      const j = Math.floor(rngFn() * (i + 1));
      const tmp = g.deck[i]; g.deck[i] = g.deck[j]; g.deck[j] = tmp;
    }
    for (let i = 0; i < mNeed && g.deck.length; i++) g.me.hand.push(g.deck.pop());
    for (let i = 0; i < aNeed && g.deck.length; i++) g.ai.hand.push(g.deck.pop());
    g.pending = null;
    g.dealUntil = Math.max(g.dealUntil, (g.round || 1) + 5);
  }

  g._stalemateOffer = false;
  g._gpTieStreak = 0;
  phase = 'select';
  msg = '↻ 已发动破局重置：双方全部特殊手牌已洗回牌堆重抽，补牌窗口延至第 ' + g.dealUntil + ' 回合。';
  if (Array.isArray(g.blocks)) {
    g.blocks.unshift({
      r: g.round || 1,
      m: '破局重置',
      mp: '↻',
      t: '全手牌洗回重抽',
      tp: '↻',
      fx: ['双方清除冷却 · 补牌延至第 ' + g.dealUntil + ' 回合'],
      res: 'tie'
    });
    if (g.blocks.length > 16) g.blocks.length = 16;
  }
  sfx('umb');
  if (window.VFX && typeof VFX.playField === 'function') {
    try { VFX.playField('☂', 'me'); } catch (e) {}
  }
  render();
}

/* ===================== 弹窗通用关闭与事件绑定 ===================== */
function closeModal(id) {
  const el = $(id);
  if (el) el.classList.remove('on');
}

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
});
['rulesModal', 'rankModal', 'mobileLogModal', 'logPanel', 'stalemateModal'].forEach((id) => {
  const el = $(id);
  if (el) el.addEventListener('click', (e) => { if (e.target === el) closeModal(id); });
});
if ($('stalemateBtn')) $('stalemateBtn').onclick = () => {
  if (!g || !g._stalemateOffer || g.over) return;
  sfx('ui');
  const m = $('stalemateModal');
  if (m) m.classList.add('on');
};
if ($('stalemateCancel')) $('stalemateCancel').onclick = () => { sfx('ui'); closeModal('stalemateModal'); };
if ($('stalemateConfirm')) $('stalemateConfirm').onclick = triggerStalemateReset;

$('primary').onclick = primary;
$('restart').onclick = doRestart;
$('ovAgain').onclick = () => {
  if (isRogueMatch()) { openRogueHub(true); return; }
  start();
};
if ($('modeClassicBtn')) $('modeClassicBtn').onclick = () => setGameMode('classic');
if ($('modeTeaBtn')) $('modeTeaBtn').onclick = () => setGameMode('tea');
if ($('modeRogueBtn')) $('modeRogueBtn').onclick = () => setGameMode('rogue');
if ($('teaPlaque')) $('teaPlaque').onclick = () => { if (GAME_MODE === 'tea') openTeaSalon(); };
if ($('roguePlaque')) $('roguePlaque').onclick = () => { if (GAME_MODE === 'rogue') setGameMode('rogue'); };
if ($('rogueExitTutBtn')) $('rogueExitTutBtn').onclick = () => {
  if (window.RogueMode) RogueMode.exitTutorial();
  openRogueHub(false);
};
if ($('teaChangeSeatBtn')) $('teaChangeSeatBtn').onclick = openTeaSalon;
if ($('teaBgmBtn')) $('teaBgmBtn').onclick = () => { if (window.TeaTable) TeaTable.bgm.toggle(); };
if ($('ovChangeSeat')) $('ovChangeSeat').onclick = openTeaSalon;
if ($('diff')) $('diff').onchange = () => { if (GAME_MODE === 'classic') start(); };
if ($('moodBtn')) $('moodBtn').onclick = cycleMood;
if ($('rulesOpenBtn')) $('rulesOpenBtn').onclick = () => $('rulesModal').classList.add('on');
if ($('rankPlaque')) $('rankPlaque').onclick = () => {
  paintRankModalHero();
  $('rankModal').classList.add('on');
  loadRankLeaderboard();
};
if ($('mobileTicker')) $('mobileTicker').onclick = () => $('mobileLogModal').classList.add('on');
if ($('viewGuide')) $('viewGuide').onclick = () => { closeModal('rulesModal'); openGuide(); };
if ($('viewGuideSide')) $('viewGuideSide').onclick = openGuide;
if ($('gNext')) $('gNext').onclick = () => { if (guideStep >= GUIDE_STEPS.length - 1) closeGuide(); else { guideStep++; paintGuide(); } };
if ($('gPrev')) $('gPrev').onclick = () => { if (guideStep > 0) { guideStep--; paintGuide(); } };
if ($('gSkip')) $('gSkip').onclick = closeGuide;
if ($('ovExport')) $('ovExport').onclick = openLog;
if ($('logClose')) $('logClose').onclick = closeLog;
if ($('logCopy')) $('logCopy').onclick = copyLog;
if ($('logSave')) $('logSave').onclick = downloadLog;

/* 下载离线单文件对局分析工具：把外链 analysis.js 自动拼回单页 HTML，兼顾线上 CSP 与离线双击可用 */
document.querySelectorAll('a[download="幻梦牌对局分析.html"]').forEach((link) => {
  link.addEventListener('click', async (e) => {
    e.preventDefault();
    const origText = link.textContent;
    link.textContent = '打包离线工具中…';
    try {
      const [hRes, jRes] = await Promise.all([
        fetch('./analysis.html', { cache: 'no-cache' }),
        fetch('./analysis.js?v=20261219a', { cache: 'no-cache' })
      ]);
      if (!hRes.ok || !jRes.ok) throw new Error('fetch failed');
      const [htmlTxt, jsTxt] = await Promise.all([hRes.text(), jRes.text()]);
      const safeJs = jsTxt.replace(/<\/script>/gi, '<\\/script>');
      const bundled = htmlTxt.replace(
        /<script\s+src="\.\/analysis\.js[^"]*"><\/script>/i,
        () => '<script>\n' + safeJs + '\n</script>'
      );
      const blob = new Blob([bundled], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '幻梦牌对局分析.html';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      window.open('./analysis.html', '_blank', 'noopener');
    } finally {
      link.textContent = origText;
    }
  });
});

/* 返回游艺角（预览回预览游艺角，正式站回 /#/games） */
if ($('backBtn')) {
  $('backBtn').addEventListener('click', () => {
    const inPrev = (location.pathname || '').indexOf('/.preview/') >= 0;
    window.location.href = inPrev ? '/.preview/jp-redesign/#/games' : '/#/games';
  });
}

/* 键盘快捷键（ESC 关闭弹窗 / 引导翻页 / 回车出牌） */
document.addEventListener('keydown', (e) => {
  if ($('guide').classList.contains('on')) {
    if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); $('gNext').click(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); $('gPrev').click(); }
    else if (e.key === 'Escape') closeGuide();
    return;
  }
  if (e.key === 'Escape') {
    ['rulesModal', 'rankModal', 'pvpModal', 'mobileLogModal', 'logPanel'].forEach(closeModal);
  }
});

/* 音效开关 */
sfxLoad();
function paintSfx() {
  const b = $('sfxBtn'), ic = $('sfxIcon');
  if (b) b.classList.toggle('off', !SFX.on);
  if (ic) ic.innerHTML = SFX.on ? SFX_SVG_ON : SFX_SVG_OFF;
}
paintSfx();
if ($('sfxBtn')) {
  $('sfxBtn').onclick = () => {
    SFX.on = !SFX.on;
    sfxSave(); paintSfx();
    if (SFX.on) sfx('ui');
  };
}

/* 离开惩罚（仅经典段位已开局未结束；角色茶桌与梦境远征完全豁免） */
window.addEventListener('beforeunload', (e) => {
  if (STARTED && g && !g.over && !g._pvp && g._mode !== 'tea' && g._mode !== 'rogue') { e.preventDefault(); e.returnValue = ''; return ''; }
});
window.addEventListener('pagehide', () => {
  if (window.TeaTable) TeaTable.bgm.stop();
  if (STARTED && g && !g.over && !g._pvp && g._mode !== 'tea' && g._mode !== 'rogue') {
    try {
      RANK.rating = Math.max(0, RANK.rating - lossDeduction(matchScore(g)));
      RANK.losses++; RANK.streak = 0; saveRank(RANK); pushAbandon();
    } catch (err) {}
  }
});

/* 本地预览模式（127.0.0.1 显示测试 AI & 8 彩卡特效试播） */
if (/^(localhost|127\.0\.0\.1|::1)$/.test(location.hostname || '')) {
  document.documentElement.classList.add('dev-mode');
  window.__qcFx = (list) => paintSkillFx(Array.isArray(list) ? list : [list]);
  window.__qcFxPlay = paintSkillFx;
  window.__qcFxList = Object.keys(SKILL).map((t) => ({ type: t, name: SKILL[t] }));
  window.__qcGetState = () => g;
  const devFx = $('devFxSel');
  if (devFx) {
    devFx.addEventListener('change', () => {
      const val = devFx.value;
      if (!val) return;
      const parts = val.split('|');
      if (parts[0] === 'sin') {
        const skey = parts[1] || 'pride';
        const chainCai = parts[2] ? [{ side: 'me', type: parts[2], name: SKILL[parts[2]] || '' }] : [];
        paintSkillFx(chainCai, { side: 'ai', sinKey: skey });
      } else {
        const type = parts[0], side = parts[1] || 'me';
        paintSkillFx([{ side, type, name: SKILL[type] || '' }]);
      }
      devFx.value = '';
    });
  }
}

/* 启动初始化（支持 ?mode=tea 直达星愿茶话厅，默认无参仍进经典段位） */
applyMood(currentMood().id);
paintCodex();
if (window.TeaTable) {
  TeaTable.bgm.onChange(paintTeaBgmBtn);
  TeaTable.initCustom(() => {
    if (GAME_MODE === 'tea') {
      if ($('teaSalon') && !$('teaSalon').hidden) {
        openTeaSalon();
      } else if (TEA_CHAR) {
        TeaTable.bgm.playForChar(TEA_CHAR);
        paintTeaOppBar();
      }
    }
  });
  if (typeof TeaTable.syncCloud === 'function') {
    TeaTable.syncCloud(() => {
      paintTeaPlaque();
      if (GAME_MODE === 'tea' && $('teaSalon') && !$('teaSalon').hidden) {
        openTeaSalon();
      }
    });
  }
}
if (window.RogueMode && $('rogueStage')) {
  RogueMode.init($('rogueStage'), {
    startBattle: startRogueBattle,
    onPlaqueUpdate: paintRoguePlaque,
    sfx
  });
}
(function bootGame() {
  let initMode = 'classic';
  let initChar = '';
  try {
    const sp = new URLSearchParams(location.search);
    const m = sp.get('mode');
    if (m === 'tea' && window.TeaTable) {
      initMode = 'tea';
      initChar = sp.get('char') || '';
    } else if (m === 'rogue' && window.RogueMode) {
      initMode = 'rogue';
    }
  } catch (e) {}
  GAME_MODE = initMode;
  paintModeUi();
  if (initMode === 'tea') {
    if (initChar && TeaTable.isUnlocked(initChar)) {
      seatTeaChar(initChar);
    } else {
      openTeaSalon();
    }
  } else if (initMode === 'rogue') {
    openRogueHub(false);
  } else {
    if (RANK.omen) { RANK.omen = 0; RANK.streak = 0; saveRank(RANK); }
    start();
  }
})();
paintSync();
loadRemoteRank();

/* 窗口大小变动时重算手牌重叠 */
window.addEventListener('resize', () => { if (g) render(); });

/* 收起开屏遮罩 + 首屏后再异步懒加载 406KB 采样音效 */
(function () {
  const veil = $('pageVeil');
  if (veil) setTimeout(() => veil.classList.remove('on'), 120);
  if (window.requestIdleCallback) requestIdleCallback(sfxLazyLoadSamples, { timeout: 1500 });
  else setTimeout(sfxLazyLoadSamples, 350);
})();
