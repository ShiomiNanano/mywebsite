(function () {
  'use strict';

  /* ===================== 1. 常量与角色/祝福档案（100% 离线内置） ===================== */
  const MOOD_KEY = 'daydream-jp-mood';
  const LATEST_LOG_KEY = 'qc_latest_analysis_txt';
  const MOODS = [
    {
      id: 'morning', label: '朝', tc: '#f6f1e7',
      svg: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10" cy="10" r="3.6"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4"/></svg>'
    },
    {
      id: 'dusk', label: '夕', tc: '#f3e4d6',
      svg: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14.5h14M5.5 14.5a4.5 4.5 0 0 1 9 0M10 5v2.2M4.8 8.3l1.5 1.5M15.2 8.3l-1.5 1.5"/></svg>'
    },
    {
      id: 'night', label: '夜', tc: '#0b101b',
      svg: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15.6 12.2A6.2 6.2 0 0 1 7.8 4.4a6.4 6.4 0 1 0 7.8 7.8z"/></svg>'
    }
  ];

  const LEVEL_ZH = {
    easy: '简单 AI',
    normal: '普通 AI',
    hard: '困难 AI',
    nightmare: '噩梦 AI'
  };

  const NODE_TYPE_ZH = {
    battle: '普通战斗',
    elite: '精英战',
    boss: '首领战',
    reward: '宝箱神龛'
  };

  const SUITS = [
    { sym: '🐋', name: '鲸渊', skill: '静默的深蓝', color: '#455068' },
    { sym: '☂',  name: '泉雨', skill: '无染之泉',   color: '#2b6cb8' },
    { sym: '☘️', name: '幸叶', skill: '最新爆点！！', color: '#3f8a52' },
    { sym: '༄',  name: '惠风', skill: '微风中的小憩', color: '#288d86' },
    { sym: '🌈', name: '虹尾', skill: '牵起晴空的手', color: '#c45b7d' },
    { sym: '☕️', name: '温杯', skill: '白日梦特调', color: '#b8702e' },
    { sym: '☀️', name: '朝晖', skill: '我仍会向前', color: '#cf8c22' },
    { sym: '🌙', name: '皎月', skill: '弦月之下',   color: '#6e52a8' }
  ];

  const TEA_CHARS = {
    yuu:     { id: 'yuu',     name: '神代桐悠',     title: '白日梦咖啡馆店长', suit: '☕️', stars: 2, eclipse: false, omniscient: false, tip: '桐悠擅长用 ☕️ 温杯保底与稳健换牌拖入长盘，中盘切忌用双彩白撞他的咖啡保底，可用 🐋 封锁或精准抢点压低他手牌余量。' },
    Aoba:    { id: 'Aoba',    name: '朝仓青葉',     title: '寻光的三叶草',     suit: '☘️', stars: 2, eclipse: false, omniscient: false, tip: '青葉偏爱双彩 7 点暴力抢节奏，手上尽量常备 🌈 虹尾或 ☕️ 温杯化解她的核爆回合，待她双彩冷却时反打最有效。' },
    Inori:   { id: 'Inori',   name: '白波伊祈',     title: '蒙福的海畔清风',   suit: '༄',  stars: 3, eclipse: false, omniscient: false, tip: '伊祈极擅长用 ༄ 惠风把对手点数削掉 1~2 点实现险胜，估算点数时务必把她的风卡减点算进安全冗余。' },
    Noah:    { id: 'Noah',    name: '桐谷诺艾',     title: '不息的晨曦行者',   suit: '☀️', stars: 3, eclipse: false, omniscient: false, tip: '诺艾依靠 ☀️ 朝晖余晖滚雪球扩充手牌，越拖越难处理，前期要尽量抢下先手夺牌、别让她轻松靠余晖堆满手牌。' },
    Kaede:   { id: 'Kaede',   name: '冷泉朔枫',     title: '沉静的雨幕守望者', suit: '☂',  stars: 3, eclipse: false, omniscient: false, tip: '朔枫在手牌质量落后的回合很喜欢开 ☂ 泉雨重洗并延长 5 回合补牌，当你领先时可以保留 🐋 鲸渊直接封掉她的洗牌反扑。' },
    Akine:   { id: 'Akine',   name: '羽生晓音',     title: '追逐虹光的鸢尾',   suit: '🌈', stars: 4, eclipse: false, omniscient: false, tip: '晓音善于用 🌈 虹尾拉平分差化解对手大牌，不要轻易把高冷却彩卡浪费在她留有 🌈 的回合，可先用金/普试探逼出虹尾。' },
    Lutsuki: { id: 'Lutsuki', name: '月宫琉玥',     title: '出逃的云端弦月',   suit: '🌙', stars: 4, eclipse: false, omniscient: false, tip: '琉玥紧盯 🌙 皎月强迫弃牌与斩杀线！对阵她时务必保证下回合可用特殊牌 ≥ 2，绝不让自己落入只剩 1 张牌被月杀的绝境。' },
    NanaNo:  { id: 'NanaNo',  name: '神秘鲸鱼女子', title: '？？？？？？？',   suit: '🐋', stars: 5, eclipse: true,  omniscient: true,  tip: '神秘鲸鱼女子拥有「高维全知反制」：她能提前洞悉你本回合盖下的两张牌，并精确算出最优应对（赢牌、逼平或保牌止损），且深渊日蚀下无法观测她的已知牌与冷却。常规心理博弈对她无效，唯一破局之道是凭极高质量开局手牌与高密度连发压制，逼迫她陷入「无论怎么出都无法逆转牌差」的数学绝境，同时尽量善用 ☕️ 温杯 / 🌈 虹尾减少战损。' }
  };

  const RELIC_INFO = {
    pack_plus_2:        { name: '扩容手提箱', desc: '卡包上限永久 +2（5 → 7）' },
    hand_plus_2:        { name: '宽阔牌架',   desc: '战斗手牌上限永久 +2（12 → 14）' },
    enemy_hand_minus_1: { name: '梦境威压',   desc: '非首领敌人初始手牌 −1' },
    enemy_ai_down:      { name: '微醺迷雾',   desc: '非首领敌人 AI 降一级' },
    shrine_reroll_plus_1:{ name: '重铸沙漏',  desc: '神龛单卡刷新次数永久 +1' },
    shrine_extra_pick:  { name: '双星祈愿',   desc: '下一座奖励神龛额外多选 1 个祝福' },
    gold_fast_cd:       { name: '冰滴速冷',   desc: '金卡零冷却连发' },
    cai_cd_minus_1:     { name: '星轨加速',   desc: '彩卡基础冷却 −1（2 → 1）' },
    first_round_plus_1: { name: '先声夺人',   desc: '第 1 回合我方总点数 +1' },
    blank_plus_1:       { name: '留白生花',   desc: '打出空白牌的回合点数 +1' },
    sun_extra_draw:     { name: '余晖共振',   desc: '☀️ 触发时额外多抽 1 张' },
    coffee_any_keep:    { name: '双倍特调',   desc: '☕️ 搭彩卡败局也保底回手' },
    peek_two:           { name: '洞察镜片',   desc: '开局优先透视敌方点数最高的 2 张手牌' },
    revive_shield:      { name: '不灭余烬',   desc: '战败时保住最高点 2 张回营地' },
    gain_gold_2:        { name: '鎏金补给',   desc: '随机获得 2 张金卡' },
    gain_cai_1:         { name: '星虹馈赠',   desc: '随机获得 1 张彩卡' },
    upgrade_pu_to_jin:  { name: '炼金手冲',   desc: '2 张普卡升级为金卡' },
    suit_coffee_1:  { name: '温杯·I 温杯微醺', desc: '☕️普/金配空白保底；打☕️平局下回合+1' },
    suit_coffee_2:  { name: '温杯·II 手冲锁香', desc: '☕️金配非彩必保底；保底清冷却' },
    suit_coffee_3:  { name: '温杯·III 双倍特调', desc: '☕️彩无搭档限制；前2次保底搭档同回' },
    suit_coffee_4:  { name: '温杯·IV 白日梦私藏', desc: '全☕️败局保底；保底摸1且下回合+2' },
    suit_clover_1:  { name: '幸叶·I 三叶萌芽', desc: '双☘️齐出本回合+1' },
    suit_clover_2:  { name: '幸叶·II 翠叶连击', desc: '打☘️金本回合+1' },
    suit_clover_3:  { name: '幸叶·III 四叶狂喜', desc: '☘️彩双彩冷3→2；含☘️净胜≥2下回合+1' },
    suit_clover_4:  { name: '幸叶·IV 幸运满溢', desc: '全☘️点数+1；双☘️齐出零冷却' },
    suit_wind_1:    { name: '惠风·I 拂面微风', desc: '打༄金使对手点数−1' },
    suit_wind_2:    { name: '惠风·II 穿林清风', desc: '双༄再削对手−1；༄金零冷却' },
    suit_wind_3:    { name: '惠风·III 顺风窃息', desc: '打༄赢下回合冻结对手1张牌' },
    suit_wind_4:    { name: '惠风·IV 蒙福飓风', desc: '任意༄每张削敌−1且无视🐋封印' },
    suit_sun_1:     { name: '朝晖·I 晨光初照', desc: '打☀️金未败摸1张' },
    suit_sun_2:     { name: '朝晖·II 暖阳微晖', desc: '手有冷却☀️金/彩时打☀️普触发小余晖+1点摸1' },
    suit_sun_3:     { name: '朝晖·III 烈日共鸣', desc: '☀️抽牌均+1张；摸金/彩下回合+1' },
    suit_sun_4:     { name: '朝晖·IV 不息白昼', desc: '手有☀️补牌窗+3；打☀️摸1且全☀️冷−1' },
    suit_rain_1:    { name: '泉雨·I 细雨润牌', desc: '打☂普/金平局滤手牌最低点重抽1张' },
    suit_rain_2:    { name: '泉雨·II 听雨绵延', desc: '打☂金落1点首拉原始平；余窗≤2延+1' },
    suit_rain_3:    { name: '泉雨·III 净泉淬新', desc: '☂洗/滤牌保底1金/彩且我方全解冷' },
    suit_rain_4:    { name: '泉雨·IV 无染天雨', desc: '☂洗牌保金彩仅洗普；每次平局摸1张' },
    suit_rainbow_1: { name: '虹尾·I 微虹减冷', desc: '打🌈普/金令搭档冷却−1' },
    suit_rainbow_2: { name: '虹尾·II 晴空借势', desc: '打🌈金仅差1点前2次改平；平局下回合+1' },
    suit_rainbow_3: { name: '虹尾·III 虹桥蓄反', desc: '🌈化险下回合+2且敌本回合牌冷+1' },
    suit_rainbow_4: { name: '虹尾·IV 七彩奇迹', desc: '🌈化险分差≤2直接反杀胜；🌈固定0冷' },
    suit_moon_1:    { name: '皎月·I 新月冷辉', desc: '打🌙金胜冻敌1牌；残月期打🌙普+1' },
    suit_moon_2:    { name: '皎月·II 弦月削锋', desc: '打🌙金胜额外弃敌1牌（限2次）' },
    suit_moon_3:    { name: '皎月·III 蚀月绝境', desc: '🌙弃牌先斩敌最高非彩；敌≤1可用下回合+2' },
    suit_moon_4:    { name: '皎月·IV 终末断罪', desc: '任意🌙胜均弃敌1牌；🌙彩弃2张' },
    suit_whale_1:   { name: '鲸渊·I 渊海微澜', desc: '打🐋普/金对敌金/彩时+1点' },
    suit_whale_2:   { name: '鲸渊·II 静默潮汐', desc: '打🐋金也封敌彩卡；🐋彩配高费冷−1' },
    suit_whale_3:   { name: '鲸渊·III 吞星威压', desc: '🐋成功封敌彩时+2点且敌彩冷+1' },
    suit_whale_4:   { name: '鲸渊·IV 视界凝视', desc: '全🐋封彩清敌加点、冷锁1；胜解最长冷' }
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const pct = (n, d) => (d > 0 ? Math.round((n / d) * 100) : 0);

  /* ===================== 2. 朝 / 夕 / 夜 主题同步 ===================== */
  function readSavedMood() {
    try {
      const m = localStorage.getItem(MOOD_KEY);
      if (MOODS.some((x) => x.id === m)) return m;
    } catch (e) {}
    return 'morning';
  }
  function applyMood(id) {
    const m = MOODS.find((x) => x.id === id) || MOODS[0];
    document.documentElement.setAttribute('data-mood', m.id);
    try { localStorage.setItem(MOOD_KEY, m.id); } catch (e) {}
    const mt = document.querySelector('meta[name="theme-color"]');
    if (mt) mt.setAttribute('content', m.tc);
    if ($('moodIcon')) $('moodIcon').innerHTML = m.svg;
    if ($('moodLbl')) $('moodLbl').textContent = m.label;
  }
  applyMood(readSavedMood());
  if ($('moodBtn')) {
    $('moodBtn').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-mood') || 'morning';
      const idx = MOODS.findIndex((x) => x.id === cur);
      applyMood(MOODS[(idx + 1) % MOODS.length].id);
    });
  }

  /* ===================== 3. 卡牌文本识别工具 ===================== */
  function cleanCardStr(c) {
    if (!c) return '';
    if (typeof c === 'string') return c.trim();
    if (typeof c === 'object') {
      if (c.blank) return '空白';
      return String((c.type || '') + (c.q || '')).trim();
    }
    return String(c).trim();
  }
  function cardQuality(s) {
    const t = cleanCardStr(s);
    if (!t || t === '空白') return 'blank';
    if (/彩/.test(t)) return 'cai';
    if (/金/.test(t)) return 'jin';
    if (/普/.test(t)) return 'pu';
    return 'pu';
  }
  function cardSuit(s) {
    const t = cleanCardStr(s);
    if (!t || t === '空白') return null;
    for (const st of SUITS) {
      const base = st.sym.replace(/\uFE0F/g, '');
      if (t.indexOf(st.sym) >= 0 || t.indexOf(base) >= 0) return st;
    }
    return null;
  }
  function cardPts(s) {
    const q = cardQuality(s);
    return q === 'cai' ? 3 : q === 'jin' ? 2 : q === 'pu' ? 1 : 0;
  }
  function cardChipHtml(s) {
    const t = cleanCardStr(s);
    if (!t) return '';
    const q = cardQuality(t);
    const label = t.replace(/[0-9]+$/, '');
    return '<span class="cchip q-' + q + '">' + esc(label) + '</span>';
  }
  function countSpecials(hand) {
    return (hand || []).filter((c) => cleanCardStr(c) && cleanCardStr(c) !== '空白').length;
  }
  function findTeaChar(idOrName) {
    if (!idOrName) return null;
    const raw = String(idOrName).replace(/^tea:/i, '').trim();
    if (TEA_CHARS[raw]) return TEA_CHARS[raw];
    const all = Object.values(TEA_CHARS);
    return all.find((c) => c.id.toLowerCase() === raw.toLowerCase() || c.name === raw || raw.indexOf(c.name) >= 0) || null;
  }

  /* ===================== 4. 全兼容多格式解析器（v2 / 旧版 hist / 早期 v1 / 纯文本） ===================== */
  function parseHeaderKv(text) {
    const meta = {};
    const lines = String(text || '').split(/\r?\n/);
    for (const line of lines) {
      if (/【结构化\s*JSON】/.test(line)) break;
      const m = line.match(/^\s*([^：:]{2,12})[：:]\s*(.+?)\s*$/);
      if (m) meta[m[1].trim()] = m[2].trim();
    }
    return meta;
  }

  function parsePlainRounds(text) {
    const out = [];
    const lines = String(text || '').split(/\r?\n/);
    for (const line of lines) {
      if (/【结构化\s*JSON】/.test(line)) break;
      // 匹配：R1　你 ☀️金 空白（2）　对方 ☘️普 ༄普（2）　平局　特效 我方·朝晖
      const m = line.match(/^\s*R(\d+)\s+你\s+(.+?)[（(](\d+)[）)]\s+对方\s+(.+?)[（(](\d+)[）)]\s+(你赢|你输|平局|我方|对方)(?:\s+特效\s+(.+))?/);
      if (!m) continue;
      const playMe = m[2].trim().split(/\s+/).filter((x) => x && x !== '-');
      const playAi = m[4].trim().split(/\s+/).filter((x) => x && x !== '-');
      const pP = Number(m[3]) || 0;
      const aP = Number(m[5]) || 0;
      const rTok = m[6];
      const res = (rTok === '你赢' || rTok === '我方') ? 'me' : (rTok === '你输' || rTok === '对方') ? 'ai' : 'tie';
      const fx = [];
      if (m[7] && m[7].trim() !== '-') {
        m[7].trim().split(/\s*\/\s*/).forEach((seg) => {
          const fm = seg.trim().match(/^(我方|对方)[·:：](.+)$/);
          if (fm) fx.push({ side: fm[1] === '我方' ? 'me' : 'ai', name: fm[2].trim() });
        });
      }
      out.push({
        r: Number(m[1]) || (out.length + 1),
        handMe: [], handAi: [],
        playMe, playAi,
        rawP: playMe.reduce((a, c) => a + cardPts(c), 0),
        rawA: playAi.reduce((a, c) => a + cardPts(c), 0),
        pP, aP, res, fx,
        loot: [], umb: 0, kill: '',
        deckB: null, deckA: null, coldMe: null, coldAi: null,
        dropMe: [], dropAi: []
      });
    }
    return out;
  }

  function extractJsonBlock(raw) {
    const text = String(raw || '').trim();
    if (!text) return null;
    if (text.startsWith('{') && text.endsWith('}')) {
      try { return JSON.parse(text); } catch (e) {}
    }
    const markerIdx = text.search(/【结构化\s*JSON】/);
    if (markerIdx >= 0) {
      const after = text.slice(markerIdx);
      const brace = after.indexOf('{');
      if (brace >= 0) {
        const sub = after.slice(brace).trim();
        try { return JSON.parse(sub); } catch (e) {
          const last = sub.lastIndexOf('}');
          if (last > 0) {
            try { return JSON.parse(sub.slice(0, last + 1)); } catch (e2) {}
          }
        }
      }
    }
    // 兜底：尝试从末尾回溯寻找最后一段 JSON 对象
    const lastBrace = text.lastIndexOf('}');
    if (lastBrace > 0) {
      const lines = text.slice(0, lastBrace + 1).split(/\r?\n/);
      for (let i = lines.length - 1; i >= 0; i--) {
        const s = lines[i].trim();
        if (s.startsWith('{') && s.endsWith('}')) {
          try { return JSON.parse(s); } catch (e) {}
        }
      }
    }
    return null;
  }

  function parseDurSeconds(str) {
    if (!str) return null;
    const m = String(str).match(/(\d+)\s*分\s*(\d+)\s*秒/);
    if (m) return Number(m[1]) * 60 + Number(m[2]);
    const s = String(str).match(/(\d+)\s*秒/);
    return s ? Number(s[1]) : null;
  }

  function normalizeMatch(rawText, fileName) {
    const header = parseHeaderKv(rawText);
    const json = extractJsonBlock(rawText);
    const fallbackRounds = parsePlainRounds(rawText);

    if (!json && !fallbackRounds.length) {
      throw new Error('未能识别出有效的对局记录（既未找到结构化 JSON，也未匹配到【逐回合】数据）。请确认导入的是幻梦牌导出的 .txt 文件。');
    }

    const j = json || {};
    // 关键修复：同时兼容新 v2 的 rounds 数组、上一版重绘导出的 hist 数组、以及纯文本兜底！
    let rawRounds = [];
    if (Array.isArray(j.rounds) && j.rounds.length) rawRounds = j.rounds;
    else if (Array.isArray(j.hist) && j.hist.length) rawRounds = j.hist;
    else if (fallbackRounds.length) rawRounds = fallbackRounds;

    if (!rawRounds.length) {
      throw new Error('这份记录里的回合表为空（可能是尚未结算任何回合就导出的局）。');
    }

    const rounds = rawRounds.map((row, idx) => {
      const playMe = Array.isArray(row.playMe) ? row.playMe.map(cleanCardStr).filter(Boolean) : [];
      const playAi = Array.isArray(row.playAi) ? row.playAi.map(cleanCardStr).filter(Boolean) : [];
      const handMe = Array.isArray(row.handMe) ? row.handMe.map(cleanCardStr).filter(Boolean) : [];
      const handAi = Array.isArray(row.handAi) ? row.handAi.map(cleanCardStr).filter(Boolean) : [];
      const fxRaw = Array.isArray(row.fx) ? row.fx : [];
      const fx = fxRaw.map((f) => {
        if (typeof f === 'string') {
          const fm = f.match(/^(我方|对方)[·:：](.+)$/);
          return fm ? { side: fm[1] === '我方' ? 'me' : 'ai', name: fm[2].trim() } : { side: 'me', name: f };
        }
        return { side: f && f.side === 'ai' ? 'ai' : 'me', name: String((f && f.name) || '') };
      }).filter((f) => f.name);
      const pP = num(row.pP, num(row.mp, 0));
      const aP = num(row.aP, num(row.op, 0));
      const rawP = typeof row.rawP === 'number' ? row.rawP : playMe.reduce((a, c) => a + cardPts(c), 0);
      const rawA = typeof row.rawA === 'number' ? row.rawA : playAi.reduce((a, c) => a + cardPts(c), 0);
      const res = row.res === 'me' || row.res === 'ai' || row.res === 'tie'
        ? row.res : (pP > aP ? 'me' : aP > pP ? 'ai' : 'tie');
      return {
        r: num(row.r, idx + 1),
        handMe, handAi, playMe, playAi,
        rawP, rawA, pP, aP, res, fx,
        loot: Array.isArray(row.loot) ? row.loot.map(cleanCardStr).filter(Boolean) : [],
        umb: row.umb ? 1 : 0,
        kill: String(row.kill || ''),
        deckB: typeof row.deckB === 'number' ? row.deckB : null,
        deckA: typeof row.deckA === 'number' ? row.deckA : null,
        coldMe: typeof row.coldMe === 'number' ? row.coldMe : null,
        coldAi: typeof row.coldAi === 'number' ? row.coldAi : null,
        dropMe: Array.isArray(row.dropMe) ? row.dropMe.map(cleanCardStr).filter(Boolean) : [],
        dropAi: Array.isArray(row.dropAi) ? row.dropAi.map(cleanCardStr).filter(Boolean) : []
      };
    });

    // 自动识别对局模式（兼容旧版未写 mode 字段的茶话厅/远征记录！）
    const modeHeader = header['对局模式'] || '';
    const aiHeader = header['AI 难度'] || '';
    let mode = j.mode || '';
    if (!mode) {
      if (j.rogue || /梦境远征/.test(modeHeader)) mode = 'rogue';
      else if (j.tea || /^tea:/i.test(String(j.level || '')) || /茶话厅|角色茶桌/.test(modeHeader)) mode = 'tea';
      else mode = 'classic';
    }

    // 解析角色茶桌信息
    let tea = null;
    if (mode === 'tea') {
      const charGuess = (j.tea && findTeaChar(j.tea.id || j.tea.name))
        || findTeaChar(j.level)
        || findTeaChar(modeHeader)
        || findTeaChar(aiHeader);
      tea = {
        id: (j.tea && j.tea.id) || (charGuess && charGuess.id) || 'tea',
        name: (j.tea && j.tea.name) || (charGuess && charGuess.name) || modeHeader.replace(/^星愿茶话厅\s*[·・]\s*/, '') || '茶话厅角色',
        title: (j.tea && j.tea.title) || (charGuess && charGuess.title) || '',
        suit: (j.tea && j.tea.suit) || (charGuess && charGuess.suit) || '☕️',
        stars: (j.tea && j.tea.stars) || (charGuess && charGuess.stars) || 3,
        eclipse: typeof (j.tea && j.tea.eclipse) === 'boolean' ? j.tea.eclipse : !!(charGuess && charGuess.eclipse),
        omniscient: typeof (j.tea && j.tea.omniscient) === 'boolean' ? j.tea.omniscient : !!(charGuess && charGuess.omniscient),
        tip: (charGuess && charGuess.tip) || ''
      };
    }

    // 解析梦境远征信息
    let rogue = null;
    if (mode === 'rogue') {
      const rg = j.rogue || {};
      const nodeMatch = modeHeader.match(/([T1-4]-\d)\s*(.+)$/);
      const isTut = typeof rg.isTutorial === 'boolean' ? rg.isTutorial : /教学/.test(modeHeader);
      const relics = Array.isArray(rg.relics) ? rg.relics.map((it) => {
        if (typeof it === 'string') {
          const info = RELIC_INFO[it] || { name: it, desc: '' };
          return { id: it, name: info.name, desc: info.desc };
        }
        const info = RELIC_INFO[it.id] || {};
        return { id: it.id || '', name: it.name || info.name || '未知祝福', desc: it.desc || info.desc || '' };
      }) : [];
      const aiKey = rg.enemyAi || (LEVEL_ZH[j.level] ? j.level : (/噩梦/.test(aiHeader) ? 'nightmare' : /困难/.test(aiHeader) ? 'hard' : /普通/.test(aiHeader) ? 'normal' : 'easy'));
      rogue = {
        act: num(rg.act, nodeMatch ? (Number(nodeMatch[1][0]) || 1) : 1),
        actName: rg.actName || '',
        nodeLabel: rg.nodeLabel || (nodeMatch ? nodeMatch[1] : ''),
        nodeType: rg.nodeType || (aiKey === 'nightmare' ? 'boss' : aiKey === 'hard' ? 'elite' : 'battle'),
        enemyName: rg.enemyName || (nodeMatch ? nodeMatch[2].trim() : '远征之敌'),
        enemyAi: aiKey,
        isBoss: typeof rg.isBoss === 'boolean' ? rg.isBoss : (aiKey === 'nightmare'),
        isTutorial: isTut,
        dealWindow: num(rg.dealWindow, num(j.conf && j.conf.window, isTut ? 3 : 8)),
        handCap: num(rg.handCap, num(j.conf && j.conf.cap, 12)),
        packCount: typeof rg.packCount === 'number' ? rg.packCount : null,
        relics
      };
    }

    // 胜负与结束原因
    const resObj = (j.result && typeof j.result === 'object') ? j.result : {};
    let winner = resObj.winner || j.winner || '';
    if (!winner && header['结果']) {
      winner = /赢/.test(header['结果']) ? 'me' : /输/.test(header['结果']) ? 'ai' : 'draw';
    }
    if (!winner) {
      const meW = rounds.filter((r) => r.res === 'me').length;
      const aiW = rounds.filter((r) => r.res === 'ai').length;
      winner = meW > aiW ? 'me' : aiW > meW ? 'ai' : 'draw';
    }
    const reason = resObj.reason || j.reason || header['结束原因'] || '对局结束';

    // 配置参数
    const maxObservedHand = Math.max(
      0,
      ...rounds.map((r) => Math.max(countSpecials(r.handMe), countSpecials(r.handAi)))
    );
    const defaultCap = mode === 'rogue' ? Math.max(12, rogue ? rogue.handCap : 12) : 9;
    const conf = {
      cap: num(j.conf && j.conf.cap, Math.max(defaultCap, maxObservedHand > 9 ? 12 : defaultCap)),
      window: num(j.conf && j.conf.window, mode === 'rogue' ? (rogue ? rogue.dealWindow : 8) : 13),
      endCap: num(j.conf && j.conf.endCap, 100),
      poolSize: num(j.conf && j.conf.poolSize, mode === 'rogue' ? 64 : 32)
    };
    const dealUntil = typeof j.dealUntil === 'number' ? j.dealUntil : conf.window;

    // 时间、种子、段位
    const seconds = typeof j.seconds === 'number'
      ? j.seconds
      : (typeof j.t0 === 'number' && typeof j.t1 === 'number')
        ? Math.max(0, Math.round((j.t1 - j.t0) / 1000))
        : parseDurSeconds(header['对局用时']);
    const ratingBefore = typeof j.ratingBefore === 'number' ? j.ratingBefore : (typeof j.rankBefore === 'number' ? j.rankBefore : null);
    const ratingAfter = typeof j.ratingAfter === 'number' ? j.ratingAfter : (typeof j.rankAfter === 'number' ? j.rankAfter : null);
    const rankDelta = (ratingBefore != null && ratingAfter != null) ? (ratingAfter - ratingBefore) : num(j.rankDelta, 0);

    const level = j.level || (mode === 'rogue' && rogue ? rogue.enemyAi : mode === 'tea' && tea ? ('tea:' + tea.id) : '');
    const opponentTitle = mode === 'tea'
      ? tea.name
      : mode === 'rogue'
        ? ((rogue.nodeLabel ? rogue.nodeLabel + ' ' : '') + rogue.enemyName)
        : (LEVEL_ZH[level] || aiHeader || '经典对手');

    return {
      id: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      fileName: fileName || '',
      ver: j.ver || (json ? 'v1' : 'text'),
      mode,
      exportedAt: j.exportedAt || header['导出时间'] || '',
      seconds,
      seed: j.seed != null ? String(j.seed) : (header['随机种子'] || '—'),
      level,
      haunt: !!j.haunt || /是/.test(header['被盯上的局'] || ''),
      winner,
      reason,
      opponentTitle,
      tier: j.tier || j.tierBefore || (header['段位'] || '').replace(/（.*$/, '') || '',
      tierAfter: j.tierAfter || '',
      ratingBefore,
      ratingAfter,
      rankDelta,
      conf,
      dealUntil,
      deckLeft: typeof j.deckLeft === 'number' ? j.deckLeft : null,
      tea,
      rogue,
      finalHands: j.finalHands || null,
      hasSnapshots: rounds.some((r) => r.handMe.length > 0 || r.handAi.length > 0),
      rounds
    };
  }

  /* ===================== 5. 深度指标与六维评分计算（与 game.js 严格同源） ===================== */
  function analyzeMatch(m) {
    const H = m.rounds;
    const n = H.length;

    let meW = 0, aiW = 0, ties = 0;
    let curWinStr = 0, maxWinStr = 0, curLoseStr = 0, maxLoseStr = 0;
    let caiPlayed = 0, caiTrig = 0, aiCaiPlayed = 0, aiCaiTrig = 0;
    let lootGot = 0, lootLost = 0;
    let coldTurns = 0;
    const availRatios = [];
    let blankUses = 0, blankWins = 0, blankTies = 0;
    let bestBurst = { pts: -1, r: 1, cards: [] };
    let umbCount = 0, dropMeTotal = 0, dropAiTotal = 0;

    const suitMap = Object.create(null);
    SUITS.forEach((s) => {
      suitMap[s.sym] = { sym: s.sym, name: s.name, skill: s.skill, color: s.color, uses: 0, pu: 0, jin: 0, cai: 0, trig: 0, wins: 0 };
    });

    H.forEach((r) => {
      if (r.res === 'me') {
        meW++; curWinStr++; curLoseStr = 0;
        if (curWinStr > maxWinStr) maxWinStr = curWinStr;
      } else if (r.res === 'ai') {
        aiW++; curLoseStr++; curWinStr = 0;
        if (curLoseStr > maxLoseStr) maxLoseStr = curLoseStr;
      } else {
        ties++; curWinStr = 0; curLoseStr = 0;
      }

      if (r.pP > bestBurst.pts) bestBurst = { pts: r.pP, r: r.r, cards: r.playMe.slice() };
      if (r.umb) umbCount++;
      dropMeTotal += r.dropMe.length;
      dropAiTotal += r.dropAi.length;

      let usedBlank = false;
      r.playMe.forEach((c) => {
        const q = cardQuality(c);
        if (q === 'blank') { usedBlank = true; return; }
        if (q === 'cai') caiPlayed++;
        const st = cardSuit(c);
        if (st && suitMap[st.sym]) {
          const rec = suitMap[st.sym];
          rec.uses++;
          rec[q]++;
          if (r.res === 'me') rec.wins++;
        }
      });
      if (usedBlank) {
        blankUses++;
        if (r.res === 'me') blankWins++;
        else if (r.res === 'tie') blankTies++;
      }

      r.playAi.forEach((c) => { if (cardQuality(c) === 'cai') aiCaiPlayed++; });

      r.fx.forEach((f) => {
        if (f.side === 'me') {
          caiTrig++;
          for (const st of SUITS) {
            if (f.name.indexOf(st.skill.slice(0, 2)) >= 0 || f.name.indexOf(st.name) >= 0) {
              suitMap[st.sym].trig++;
              break;
            }
          }
        } else {
          aiCaiTrig++;
        }
      });

      const lk = r.loot.length;
      if (lk > 0) {
        if (r.res === 'me') lootGot += lk;
        else if (r.res === 'ai') lootLost += lk;
      } else if (!m.hasSnapshots) {
        // 纯文本导入时根据胜负估算对方被打出的特殊牌
        if (r.res === 'me') lootGot += r.playAi.filter((c) => cardQuality(c) !== 'blank').length;
        else if (r.res === 'ai') lootLost += r.playMe.filter((c) => cardQuality(c) !== 'blank').length;
      }

      const sp = countSpecials(r.handMe);
      if (sp > 0 && r.coldMe != null) {
        const cold = Math.min(sp, r.coldMe);
        availRatios.push((sp - cold) / sp);
      }
      if (r.coldMe != null && r.coldMe > 0) coldTurns++;
    });

    // 与 game.js matchScoreDetail 完全一致的六维公式
    const avgMePts = avg(H.map((r) => r.pP));
    const avgAiPts = avg(H.map((r) => r.aP));
    const avgRawMe = avg(H.map((r) => r.rawP));
    const avgRawAi = avg(H.map((r) => r.rawA));

    const dimOff = clamp01(avgMePts / 5) * 100;
    const dimPress = (meW / n) * 100;
    const dimSkill = caiPlayed ? clamp01(caiTrig / caiPlayed) * 100 : 0;
    const dimManage = availRatios.length
      ? clamp01(0.7 * avg(availRatios) + 0.3 * (1 - coldTurns / n)) * 100
      : 60;
    const dimRes = clamp01(0.5 + (lootGot - lootLost) / (2 * n)) * 100;
    const tail = H.slice(Math.max(0, n - 8));
    const dimEnd = clamp01(tail.filter((r) => r.res === 'me').length / tail.length) * 100;

    const dims = [
      { key: 'off',    name: '进攻火力', val: Math.round(dimOff),    hint: '均回合有效点数 ' + avgMePts.toFixed(2) },
      { key: 'press',  name: '回合压制', val: Math.round(dimPress),  hint: '回合胜率 ' + pct(meW, n) + '%' },
      { key: 'skill',  name: '彩卡技巧', val: Math.round(dimSkill),  hint: caiPlayed ? ('触发 ' + caiTrig + '/' + caiPlayed) : '本局未出彩卡' },
      { key: 'manage', name: '冷却管理', val: Math.round(dimManage), hint: availRatios.length ? ('冷却阻滞 ' + pct(coldTurns, n) + '%') : '文本导入估算' },
      { key: 'res',    name: '资源净流', val: Math.round(dimRes),    hint: '净夺 ' + (lootGot - lootLost >= 0 ? '+' : '') + (lootGot - lootLost) + ' 张' },
      { key: 'end',    name: '残局掌控', val: Math.round(dimEnd),    hint: '末 ' + tail.length + ' 回合胜 ' + tail.filter((r) => r.res === 'me').length + ' 场' }
    ];
    const composite = Math.round(avg(dims.map((d) => d.val)));
    const grade = composite >= 88 ? 'S+' : composite >= 78 ? 'S' : composite >= 66 ? 'A' : composite >= 52 ? 'B' : 'C';

    // 关键拐点识别
    const turns = [];
    H.forEach((r, idx) => {
      let weight = 0;
      const reasons = [];
      const diff = r.pP - r.aP;
      if (r.kill) { weight += 100; reasons.push(r.kill === 'ai' ? '我方 🌙 皎月直接斩杀对手' : '对方 🌙 皎月触发绝杀'); }
      if (r.umb) { weight += 60; reasons.push('触发 ☂ 泉雨重洗双方手牌并延长补牌 5 回合'); }
      if (r.fx.length >= 2) { weight += 45; reasons.push('双彩/多重技能碰撞：' + r.fx.map((x) => (x.side === 'me' ? '我方' : '对方') + '·' + x.name).join(' / ')); }
      else if (r.fx.length === 1) { weight += 22; reasons.push((r.fx[0].side === 'me' ? '我方' : '对方') + '发动「' + r.fx[0].name + '」'); }
      if (r.loot.length >= 2) { weight += 32; reasons.push((r.res === 'me' ? '一举夺走' : '痛失') + ' ' + r.loot.length + ' 张牌（' + r.loot.join(' ') + '）'); }
      if (Math.abs(diff) >= 4) { weight += 25; reasons.push('大幅点数碾压（' + r.pP + ' : ' + r.aP + '）'); }
      if (r.dropMe.length || r.dropAi.length) {
        weight += 24;
        if (r.dropMe.length) reasons.push('我方弃置 ' + r.dropMe.length + ' 张回牌堆');
        if (r.dropAi.length) reasons.push('对方弃置 ' + r.dropAi.length + ' 张回牌堆');
      }
      if (idx === n - 1 && weight < 30) { weight += 35; reasons.push('终局决胜回合'); }
      if (weight >= 22) {
        turns.push({ r: r.r, res: r.res, weight, playMe: r.playMe, playAi: r.playAi, pP: r.pP, aP: r.aP, text: reasons.join('；') });
      }
    });
    turns.sort((a, b) => b.weight - a.weight || a.r - b.r);
    const keyTurns = turns.slice(0, 6).sort((a, b) => a.r - b.r);

    // 深度诊断与模式专项建议
    const advice = buildAdvice(m, {
      n, meW, aiW, ties, avgMePts, avgAiPts, avgRawMe, avgRawAi,
      caiPlayed, caiTrig, aiCaiPlayed, aiCaiTrig,
      lootGot, lootLost, coldTurns, availRatios,
      blankUses, blankWins, blankTies, umbCount, dropMeTotal,
      dims, composite
    });

    return {
      n, meW, aiW, ties, maxWinStr, maxLoseStr,
      avgMePts, avgAiPts, avgRawMe, avgRawAi,
      caiPlayed, caiTrig, aiCaiPlayed, aiCaiTrig,
      lootGot, lootLost, netLoot: lootGot - lootLost,
      coldTurns, coldRate: pct(coldTurns, n), availRatios,
      blankUses, blankWins, blankTies, bestBurst,
      umbCount, dropMeTotal, dropAiTotal,
      dims, composite, grade,
      suits: SUITS.map((s) => suitMap[s.sym]),
      keyTurns, advice
    };
  }

  function buildAdvice(m, s) {
    const out = [];
    // 1) 模式专项洞察（茶话厅 / 梦境远征 / 经典噩梦）
    if (m.mode === 'tea' && m.tea) {
      if (m.tea.omniscient) {
        out.push({
          kind: 'spec',
          title: '◈ 神秘鲸鱼女子 · 高维全知反制复盘',
          text: (m.winner === 'me'
            ? '不可思议的胜利！你成功在对手能预知出牌、且日蚀遮蔽信息的极端劣势下完成了资源碾压，说明你的开局爆发与连击衔接几乎零破绽。'
            : '对阵神秘鲸鱼女子落败完全正常——她会在你落牌后实时透视你的两张牌并执行数学最优反制。')
            + ' ' + m.tea.tip
        });
      } else if (m.tea.tip) {
        out.push({
          kind: 'spec',
          title: '茶客对策 · vs ' + m.tea.name + '（本命 ' + m.tea.suit + ' 彩3）',
          text: m.tea.tip
        });
      }
    } else if (m.mode === 'rogue' && m.rogue) {
      const capHit = m.rounds.filter((r) => countSpecials(r.handMe) >= m.conf.cap).length;
      const relicNames = m.rogue.relics.map((x) => x.name);
      out.push({
        kind: 'spec',
        title: '梦境远征战局评估 · ' + (m.rogue.nodeLabel || '') + ' ' + m.rogue.enemyName,
        text: '本战处于 64 张守恒牌池（手牌上限 ' + m.conf.cap + '，补牌窗口 ' + m.conf.window + ' 回合）。'
          + (capHit > 0 ? ('你有 ' + capHit + ' 个回合触及或逼近手牌上限，滚雪球势头强劲，战后注意在营地优先弃低点普卡腾出高质构筑。')
            : ('由于远征补牌窗口仅 ' + m.conf.window + ' 回合，比经典模式更紧凑，前几回合要尽早夺牌拉开牌差。'))
          + (relicNames.length ? (' 本场生效祝福：' + relicNames.join('、') + '。') : ' 本场尚未携带常驻祝福，建议在后续宝箱节点优先补强冷却或规则奇物。')
      });
    } else if (m.haunt || m.level === 'nightmare') {
      out.push({
        kind: 'spec',
        title: m.haunt ? '◈ 连胜噩梦彩蛋局（双倍加分）' : '◈ 噩梦难度对局复盘',
        text: '噩梦模式下对手已知牌与冷却完全遮蔽，且 AI 会基于影子模拟精准寻找破绽。记清对手刚亮过的 🌙 皎月与 🐋 鲸渊冷却节奏（彩卡默认锁 2 回合），能大幅减少被偷袭的风险。'
      });
    }

    // 2) 优势亮点
    const topDim = s.dims.slice().sort((a, b) => b.val - a.val)[0];
    if (topDim && topDim.val >= 72) {
      out.push({
        kind: 'good',
        title: '本局核心强项：' + topDim.name + '（' + topDim.val + ' 分）',
        text: '你在「' + topDim.name + '」维度表现突出（' + topDim.hint + '），这是你在本场对局中建立胜势或稳住盘面的最大倚仗。'
      });
    }
    if (s.netLoot >= 3) {
      out.push({
        kind: 'good',
        title: '牌差雪球滚得漂亮（净赚 +' + s.netLoot + ' 张）',
        text: '整局共夺走对方 ' + s.lootGot + ' 张牌、仅失 ' + s.lootLost + ' 张，手牌资源压制非常扎实。'
      });
    }

    // 3) 可优化痛点
    if (s.caiPlayed >= 2 && pct(s.caiTrig, s.caiPlayed) < 55) {
      out.push({
        kind: 'warn',
        title: '彩卡技能触发率偏低（' + s.caiTrig + ' / ' + s.caiPlayed + ' · ' + pct(s.caiTrig, s.caiPlayed) + '%）',
        text: '有近半数彩卡仅作为 3 点白板打出，未能兑现绝招收益（或被对方 🐋 静默封锁）。出彩卡前留意搭档牌条件（如 ☘️ 需搭彩、༄ 与 ☕️ 需搭非彩），收益可立竿见影。'
      });
    }
    if (s.availRatios.length && s.coldRate >= 55) {
      out.push({
        kind: 'warn',
        title: '冷却淤塞偏高（' + s.coldRate + '% 回合存在冷却牌）',
        text: '连续高频交出金/彩卡导致手牌周转偏紧，容易在关键回合被迫交空白。穿插零冷却普卡做过渡，能显著提升手牌弹性。'
      });
    }
    if (s.netLoot <= -3) {
      out.push({
        kind: 'warn',
        title: '资源净流出偏大（净损 ' + s.netLoot + ' 张）',
        text: '本局被夺走 ' + s.lootLost + ' 张牌。在明显拼不过点数（例如对手双彩在手）的回合，主动用「空白 + 普卡」或「☕️ 温杯 + 非彩」止损，远比硬拼送双大牌划算。'
      });
    }
    if (s.blankUses >= 3 && pct(s.blankWins + s.blankTies, s.blankUses) >= 50) {
      out.push({
        kind: 'tip',
        title: '常驻空白运用老道（出空白 ' + s.blankUses + ' 次，不败率 ' + pct(s.blankWins + s.blankTies, s.blankUses) + '%）',
        text: '善用永不被夺的常驻空白来控血、过冷却或配合 🌈/☕️ 止损，是高阶牌手拉开差距的关键细节。'
      });
    } else if (s.blankUses === 0 && s.n >= 5) {
      out.push({
        kind: 'tip',
        title: '整局未使用常驻「空白」牌',
        text: '常驻空白虽然是 0 点，但它永不被夺走。面对必败回合或需要搭配 ༄/☕️ 时，不妨用空白护住主力高点牌。'
      });
    }
    if (out.length < 3) {
      out.push({
        kind: 'tip',
        title: '节奏小结（均点 ' + s.avgMePts.toFixed(2) + ' vs ' + s.avgAiPts.toFixed(2) + '）',
        text: '整局历时 ' + s.n + ' 回合，最终 ' + (m.winner === 'me' ? '拿下胜利' : m.winner === 'ai' ? '遗憾惜败' : '握手言和')
          + '。可下方展开逐回合手牌快照，复查每个关键节点的最优出牌组合。'
      });
    }
    return out;
  }

  /* ===================== 6. 纯内联 SVG 图表（完美响应 朝/夕/夜 变量） ===================== */
  function renderRadarSvg(dims) {
    const cx = 140, cy = 132, R = 84;
    const angleOf = (i) => (-Math.PI / 2) + (i * Math.PI * 2 / 6);
    const pt = (i, frac) => {
      const a = angleOf(i);
      return [cx + Math.cos(a) * R * frac, cy + Math.sin(a) * R * frac];
    };
    const polyPts = (fracs) => fracs.map((f, i) => pt(i, f).map((v) => v.toFixed(1)).join(',')).join(' ');

    let rings = '';
    [0.25, 0.5, 0.75, 1].forEach((lv) => {
      rings += '<polygon points="' + polyPts([lv, lv, lv, lv, lv, lv]) + '" fill="none" stroke="var(--chart-grid)" stroke-width="1"/>';
    });
    let axes = '';
    let labels = '';
    dims.forEach((d, i) => {
      const [x, y] = pt(i, 1);
      axes += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1"/>';
      const [lx, ly] = pt(i, 1.24);
      const anchor = Math.abs(lx - cx) < 8 ? 'middle' : (lx > cx ? 'start' : 'end');
      labels += '<text x="' + lx.toFixed(1) + '" y="' + (ly + 4).toFixed(1) + '" text-anchor="' + anchor + '" font-size="11.5" fill="var(--ink-2)">' + esc(d.name) + '</text>';
    });
    const dataPts = polyPts(dims.map((d) => Math.max(0.06, d.val / 100)));
    const dots = dims.map((d, i) => {
      const [x, y] = pt(i, Math.max(0.06, d.val / 100));
      return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.6" fill="var(--hanko)" stroke="var(--surface-solid)" stroke-width="1.5"><title>' + esc(d.name + '：' + d.val) + '</title></circle>';
    }).join('');

    return '<svg class="an-radar-svg" viewBox="0 0 280 264" role="img" aria-label="六维能力雷达图">'
      + rings + axes
      + '<polygon points="' + dataPts + '" fill="var(--hanko-soft)" stroke="var(--hanko)" stroke-width="2" stroke-linejoin="round"/>'
      + dots + labels
      + '</svg>';
  }

  function renderHandCurveSvg(m) {
    if (!m.hasSnapshots) {
      return '<div class="an-chart-empty">当前记录来自纯文本摘要导入，不含每回合完整手牌快照，无法绘制手牌规模走势。导入完整 .txt 导出文件即可解锁此图表。</div>';
    }
    const H = m.rounds;
    const W = 520, Ht = 220;
    const pad = { l: 34, r: 18, t: 18, b: 30 };
    const pw = W - pad.l - pad.r, ph = Ht - pad.t - pad.b;

    const meSeries = H.map((r) => countSpecials(r.handMe));
    const aiSeries = H.map((r) => countSpecials(r.handAi));
    const maxData = Math.max(m.conf.cap, ...meSeries, ...aiSeries, 6);
    const yMax = Math.ceil(maxData / 2) * 2;
    const xOf = (i) => pad.l + (H.length <= 1 ? pw / 2 : (i / (H.length - 1)) * pw);
    const yOf = (v) => pad.t + ph - (v / yMax) * ph;

    let grid = '';
    const ySteps = yMax <= 10 ? [0, 3, 6, 9, yMax] : [0, 4, 8, 12, yMax];
    Array.from(new Set(ySteps)).forEach((v) => {
      const y = yOf(v);
      grid += '<line x1="' + pad.l + '" y1="' + y.toFixed(1) + '" x2="' + (W - pad.r) + '" y2="' + y.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1"/>';
      grid += '<text x="' + (pad.l - 7) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="var(--ink-3)">' + v + '</text>';
    });

    // 手牌上限虚线（自动适配经典 9 / 远征 12 / 宽阔牌架 14）
    const capY = yOf(m.conf.cap);
    let guides = '<line x1="' + pad.l + '" y1="' + capY.toFixed(1) + '" x2="' + (W - pad.r) + '" y2="' + capY.toFixed(1) + '" stroke="var(--chart-gold)" stroke-width="1.2" stroke-dasharray="4 4"/>'
      + '<text x="' + (W - pad.r - 2) + '" y="' + (capY - 4).toFixed(1) + '" text-anchor="end" font-size="10" fill="var(--chart-gold)">上限 ' + m.conf.cap + '</text>';

    // 补牌窗口结束线
    const dealIdx = H.findIndex((r) => r.r === m.dealUntil);
    if (dealIdx >= 0) {
      const dx = xOf(dealIdx);
      guides += '<line x1="' + dx.toFixed(1) + '" y1="' + pad.t + '" x2="' + dx.toFixed(1) + '" y2="' + (pad.t + ph) + '" stroke="var(--chart-axis)" stroke-width="1" stroke-dasharray="3 3"/>'
        + '<text x="' + Math.min(W - pad.r - 36, dx + 4).toFixed(1) + '" y="' + (pad.t + 11) + '" font-size="10" fill="var(--ink-3)">补牌止 R' + m.dealUntil + '</text>';
    }

    const linePath = (arr) => arr.map((v, i) => (i === 0 ? 'M' : 'L') + xOf(i).toFixed(1) + ',' + yOf(v).toFixed(1)).join(' ');
    const areaPath = (arr) => linePath(arr) + ' L' + xOf(arr.length - 1).toFixed(1) + ',' + (pad.t + ph) + ' L' + xOf(0).toFixed(1) + ',' + (pad.t + ph) + ' Z';

    // X 轴标签
    let xTicks = '';
    const step = Math.max(1, Math.ceil(H.length / 8));
    H.forEach((r, i) => {
      if (i === 0 || i === H.length - 1 || i % step === 0) {
        xTicks += '<text x="' + xOf(i).toFixed(1) + '" y="' + (Ht - 8) + '" text-anchor="middle" font-size="10.5" fill="var(--ink-3)">R' + r.r + '</text>';
      }
    });

    // 数据点与特殊事件标记（☂ 洗牌 / 🌙 斩杀）
    let dots = '';
    H.forEach((r, i) => {
      const x = xOf(i);
      dots += '<circle cx="' + x.toFixed(1) + '" cy="' + yOf(meSeries[i]).toFixed(1) + '" r="3" fill="var(--chart-me)"><title>R' + r.r + ' 我方特殊牌：' + meSeries[i] + ' 张</title></circle>';
      dots += '<circle cx="' + x.toFixed(1) + '" cy="' + yOf(aiSeries[i]).toFixed(1) + '" r="2.7" fill="var(--chart-ai)"><title>R' + r.r + ' 对方特殊牌：' + aiSeries[i] + ' 张</title></circle>';
      if (r.umb) {
        dots += '<text x="' + x.toFixed(1) + '" y="' + (pad.t + 22) + '" text-anchor="middle" font-size="11" fill="var(--blue)"><title>R' + r.r + ' 触发 ☂ 泉雨洗牌</title>☂</text>';
      }
    });

    return '<svg class="an-chart-svg" viewBox="0 0 ' + W + ' ' + Ht + '" role="img" aria-label="双方特殊牌数量走势">'
      + grid + guides
      + '<path d="' + areaPath(meSeries) + '" fill="var(--chart-me-fill)"/>'
      + '<path d="' + linePath(aiSeries) + '" fill="none" stroke="var(--chart-ai)" stroke-width="2" stroke-linejoin="round" stroke-dasharray="5 3"/>'
      + '<path d="' + linePath(meSeries) + '" fill="none" stroke="var(--chart-me)" stroke-width="2.4" stroke-linejoin="round"/>'
      + dots + xTicks
      + '</svg>';
  }

  function renderDeltaChartSvg(m) {
    const H = m.rounds;
    const W = 520, Ht = 220;
    const pad = { l: 34, r: 18, t: 20, b: 30 };
    const pw = W - pad.l - pad.r, ph = Ht - pad.t - pad.b;
    const midY = pad.t + ph / 2;
    const diffs = H.map((r) => r.pP - r.aP);
    const maxAbs = Math.max(4, ...diffs.map((d) => Math.abs(d)));
    const bw = Math.max(5, Math.min(24, (pw / Math.max(1, H.length)) * 0.66));
    const slotW = pw / Math.max(1, H.length);

    let grid = '';
    [-maxAbs, -Math.round(maxAbs / 2), 0, Math.round(maxAbs / 2), maxAbs].forEach((v) => {
      const y = midY - (v / maxAbs) * (ph / 2 - 4);
      grid += '<line x1="' + pad.l + '" y1="' + y.toFixed(1) + '" x2="' + (W - pad.r) + '" y2="' + y.toFixed(1) + '" stroke="' + (v === 0 ? 'var(--chart-axis)' : 'var(--chart-grid)') + '" stroke-width="' + (v === 0 ? '1.3' : '1') + '"/>';
      grid += '<text x="' + (pad.l - 7) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="var(--ink-3)">' + (v > 0 ? '+' + v : v) + '</text>';
    });

    let bars = '';
    let xTicks = '';
    const step = Math.max(1, Math.ceil(H.length / 8));
    H.forEach((r, i) => {
      const cx = pad.l + slotW * (i + 0.5);
      const d = diffs[i];
      const h = (Math.abs(d) / maxAbs) * (ph / 2 - 4);
      const tip = 'R' + r.r + '：我方 ' + r.pP + ' vs 对方 ' + r.aP + '（' + (r.res === 'me' ? '胜' : r.res === 'ai' ? '负' : '平') + '）';
      if (d === 0) {
        bars += '<circle cx="' + cx.toFixed(1) + '" cy="' + midY.toFixed(1) + '" r="3" fill="var(--chart-gold)"><title>' + esc(tip) + '</title></circle>';
      } else {
        const y = d > 0 ? (midY - h) : midY;
        const fill = d > 0 ? 'var(--green)' : 'var(--hanko)';
        bars += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(2, h).toFixed(1) + '" rx="3" fill="' + fill + '" opacity="0.86"><title>' + esc(tip) + '</title></rect>';
      }
      if (r.fx.length) {
        const sy = d >= 0 ? Math.max(pad.t + 6, midY - h - 7) : Math.min(pad.t + ph - 4, midY + h + 11);
        bars += '<text x="' + cx.toFixed(1) + '" y="' + sy.toFixed(1) + '" text-anchor="middle" font-size="10" fill="var(--chart-gold)"><title>' + esc(r.fx.map((x) => (x.side === 'me' ? '我方' : '对方') + '·' + x.name).join(' / ')) + '</title>✦</text>';
      }
      if (i === 0 || i === H.length - 1 || i % step === 0) {
        xTicks += '<text x="' + cx.toFixed(1) + '" y="' + (Ht - 8) + '" text-anchor="middle" font-size="10.5" fill="var(--ink-3)">R' + r.r + '</text>';
      }
    });

    return '<svg class="an-chart-svg" viewBox="0 0 ' + W + ' ' + Ht + '" role="img" aria-label="每回合净分差与技能爆发图">'
      + grid + bars + xTicks
      + '</svg>';
  }

  /* ===================== 7. 应用状态与渲染 ===================== */
  const STATE = {
    matches: [],
    activeId: '',
    compareMode: false,
    filter: 'all',
    showSnap: false,
    dropExpanded: false
  };

  function showToast(msg, kind) {
    const t = $('toast');
    if (!t) return;
    t.className = 'an-toast' + (kind === 'err' ? ' is-err' : kind === 'ok' ? ' is-ok' : '');
    $('toastText').textContent = msg;
    t.hidden = false;
  }
  function hideToast() { if ($('toast')) $('toast').hidden = true; }
  if ($('toastClose')) $('toastClose').addEventListener('click', hideToast);

  function fmtDur(sec) {
    if (sec == null || !isFinite(sec)) return '—';
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60), r = s % 60;
    return m > 0 ? (m + ' 分 ' + (r < 10 ? '0' : '') + r + ' 秒') : (r + ' 秒');
  }

  function renderLibBar() {
    const bar = $('libBar');
    const tabs = $('libTabs');
    const cmpBtn = $('compareBtn');
    const drop = $('dropZone');
    const has = STATE.matches.length > 0;
    bar.hidden = !has;
    drop.hidden = has && !STATE.dropExpanded;
    drop.classList.toggle('compact', has);

    if (!has) {
      $('report').hidden = true;
      $('compareView').hidden = true;
      return;
    }

    cmpBtn.hidden = STATE.matches.length < 2;
    cmpBtn.classList.toggle('active', STATE.compareMode);
    cmpBtn.textContent = '横向对比 (' + STATE.matches.length + ')';

    tabs.innerHTML = STATE.matches.map((m) => {
      const a = m._analysis;
      const wlCls = m.winner === 'me' ? 'w' : m.winner === 'ai' ? 'l' : 'd';
      const wlTxt = m.winner === 'me' ? '胜' : m.winner === 'ai' ? '负' : '平';
      const mPrefix = m.mode === 'tea' ? '茶·' : m.mode === 'rogue' ? '征·' : '';
      const isOn = !STATE.compareMode && m.id === STATE.activeId;
      return '<div class="an-mtab' + (isOn ? ' on' : '') + '" data-mid="' + esc(m.id) + '" role="button" tabindex="0">'
        + '<span class="wl ' + wlCls + '">' + wlTxt + '</span>'
        + '<span>' + esc(mPrefix + m.opponentTitle) + '</span>'
        + '<small style="color:var(--ink-3)">' + a.composite + '分 · ' + a.n + 'R</small>'
        + '<button type="button" class="del" data-del="' + esc(m.id) + '" title="移除这场记录" aria-label="移除">×</button>'
        + '</div>';
    }).join('');

    tabs.querySelectorAll('.an-mtab[data-mid]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-del]')) return;
        STATE.compareMode = false;
        STATE.activeId = el.getAttribute('data-mid');
        STATE.filter = 'all';
        renderAll();
      });
    });
    tabs.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-del');
        STATE.matches = STATE.matches.filter((x) => x.id !== id);
        if (STATE.activeId === id) STATE.activeId = STATE.matches[0] ? STATE.matches[0].id : '';
        if (STATE.matches.length < 2) STATE.compareMode = false;
        renderAll();
      });
    });
  }

  function renderCompareView() {
    const host = $('compareView');
    const ms = STATE.matches;
    const wins = ms.filter((m) => m.winner === 'me').length;
    const avgComp = Math.round(avg(ms.map((m) => m._analysis.composite)));
    const avgR = avg(ms.map((m) => m._analysis.n)).toFixed(1);
    const totalLoot = ms.reduce((acc, m) => acc + m._analysis.netLoot, 0);

    const rowsHtml = ms.map((m) => {
      const a = m._analysis;
      const modeLbl = m.mode === 'tea' ? '星愿茶话厅' : m.mode === 'rogue' ? '梦境远征' : '经典段位';
      const resCls = m.winner === 'me' ? 'me' : m.winner === 'ai' ? 'ai' : 'tie';
      const resTxt = m.winner === 'me' ? '胜利' : m.winner === 'ai' ? '惜败' : '平局';
      return '<tr data-jump="' + esc(m.id) + '" style="cursor:pointer" title="点击查看此局详报">'
        + '<td><span class="badge ' + m.mode + '">' + modeLbl + '</span></td>'
        + '<td><b>' + esc(m.opponentTitle) + '</b></td>'
        + '<td><span class="res-pill ' + resCls + '">' + resTxt + '</span></td>'
        + '<td><b>' + a.composite + '</b> <small style="color:var(--ink-3)">(' + a.grade + ')</small></td>'
        + '<td>' + a.n + ' R</td>'
        + '<td>' + pct(a.meW, a.n) + '%</td>'
        + '<td>' + a.avgMePts.toFixed(2) + ' : ' + a.avgAiPts.toFixed(2) + '</td>'
        + '<td style="color:' + (a.netLoot >= 0 ? 'var(--green)' : 'var(--hanko)') + ';font-weight:700">' + (a.netLoot >= 0 ? '+' : '') + a.netLoot + '</td>'
        + '<td>' + (a.caiPlayed ? (pct(a.caiTrig, a.caiPlayed) + '% (' + a.caiTrig + '/' + a.caiPlayed + ')') : '—') + '</td>'
        + '<td>' + (a.availRatios.length ? (a.coldRate + '%') : '—') + '</td>'
        + '</tr>';
    }).join('');

    host.innerHTML = '<section class="card">'
      + '<div class="card-head"><h3>多场对局横向对比 <span class="kicker">COMPARISON</span></h3><small>点击任意一行可跳转至该局完整复盘报告</small></div>'
      + '<div class="an-kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:16px">'
      + '<div class="an-kpi"><span class="k">对比场次</span><span class="v">' + ms.length + ' 场</span><span class="s">胜 ' + wins + ' · 胜率 ' + pct(wins, ms.length) + '%</span></div>'
      + '<div class="an-kpi"><span class="k">平均六维评分</span><span class="v">' + avgComp + '</span><span class="s">跨模式综合表现</span></div>'
      + '<div class="an-kpi"><span class="k">场均回合</span><span class="v">' + avgR + ' R</span><span class="s">平均战局节奏</span></div>'
      + '<div class="an-kpi"><span class="k">累计资源净流</span><span class="v ' + (totalLoot >= 0 ? 'pos' : 'neg') + '">' + (totalLoot >= 0 ? '+' : '') + totalLoot + '</span><span class="s">夺牌 − 被夺总计</span></div>'
      + '</div>'
      + '<div class="an-tbl-scroll"><table class="an-tbl"><thead><tr>'
      + '<th>模式</th><th>对手</th><th>结果</th><th>综合分</th><th>回合</th><th>回合胜率</th><th>均回合点数</th><th>净夺牌</th><th>彩卡触发</th><th>冷却阻滞</th>'
      + '</tr></thead><tbody>' + rowsHtml + '</tbody></table></div>'
      + '</section>';

    host.querySelectorAll('tr[data-jump]').forEach((tr) => {
      tr.addEventListener('click', () => {
        STATE.compareMode = false;
        STATE.activeId = tr.getAttribute('data-jump');
        renderAll();
      });
    });
  }

  function renderReport(m) {
    const a = m._analysis;
    const host = $('report');
    const isEclipse = (m.mode === 'tea' && m.tea && (m.tea.eclipse || m.tea.omniscient))
      || (m.mode === 'rogue' && m.rogue && m.rogue.isBoss)
      || (m.mode === 'classic' && (m.level === 'nightmare' || m.haunt));

    const resStampCls = m.winner === 'me' ? 'win' : m.winner === 'ai' ? 'lose' : 'draw';
    const resStampChar = m.winner === 'me' ? '勝' : m.winner === 'ai' ? '負' : '和';
    const modeLabel = m.mode === 'tea'
      ? '星愿茶话厅'
      : m.mode === 'rogue'
        ? (m.rogue && m.rogue.isTutorial ? '梦境远征 · 教学关' : '梦境远征')
        : '经典段位';

    // 模式专属次级标签
    let extraBadges = '';
    if (m.mode === 'tea' && m.tea) {
      extraBadges += '<span class="badge neutral">本命 ' + esc(m.tea.suit) + ' 彩3</span>';
      if (m.tea.omniscient) extraBadges += '<span class="badge eclipse">◈ 高维全知反制</span>';
      if (m.tea.eclipse) extraBadges += '<span class="badge eclipse">深渊日蚀 · 不可观测</span>';
    } else if (m.mode === 'rogue' && m.rogue) {
      extraBadges += '<span class="badge neutral">' + esc(NODE_TYPE_ZH[m.rogue.nodeType] || '战斗') + '</span>';
      extraBadges += '<span class="badge ' + (m.rogue.isBoss ? 'eclipse' : 'neutral') + '">' + esc(LEVEL_ZH[m.rogue.enemyAi] || m.rogue.enemyAi) + '</span>';
    } else {
      extraBadges += '<span class="badge ' + (m.level === 'nightmare' ? 'eclipse' : 'neutral') + '">' + esc(LEVEL_ZH[m.level] || m.level || '标准 AI') + '</span>';
      if (m.haunt) extraBadges += '<span class="badge eclipse">连胜彩蛋 ×2</span>';
    }

    // 右侧评分副文案
    let scoreSub = '';
    if (m.mode === 'classic' && m.ratingBefore != null && m.ratingAfter != null) {
      scoreSub = (m.tier ? esc(m.tier) + ' · ' : '')
        + m.ratingBefore + ' → <b>' + m.ratingAfter + '</b>（' + (m.rankDelta >= 0 ? '+' : '') + m.rankDelta + '）';
    } else if (m.mode === 'tea') {
      scoreSub = '角色茶桌独立记录 · 不影响段位';
    } else if (m.mode === 'rogue') {
      scoreSub = '梦境远征独立存档 · ' + m.conf.poolSize + ' 张池';
    } else {
      scoreSub = '六维综合评级 · ' + a.grade;
    }

    // 模式专属上下文条带
    let ctxHtml = '';
    if (m.mode === 'tea' && m.tea) {
      ctxHtml = '<div class="an-context-strip' + (m.tea.omniscient || m.tea.eclipse ? ' is-eclipse' : '') + '">'
        + '<div class="an-ctx-row">'
        + '<strong>茶客档案：' + esc(m.tea.name) + '</strong>'
        + (m.tea.title ? '<span>· ' + esc(m.tea.title) + '</span>' : '')
        + '<span>· 强度 ' + '★'.repeat(m.tea.stars) + '</span>'
        + '<span>· 开局必携 ' + esc(m.tea.suit) + '彩3</span>'
        + '</div>'
        + (m.tea.omniscient
          ? '<div class="an-ctx-row" style="color:var(--hanko)"><strong>◈ 全知反制机制：</strong>本局对手可实时读取你本回合盖下的两张牌，并精确计算最优反制解；同时深渊日蚀遮蔽其已知手牌与冷却计数。</div>'
          : '')
        + '</div>';
    } else if (m.mode === 'rogue' && m.rogue) {
      const rChips = m.rogue.relics.length
        ? m.rogue.relics.map((r) => '<span class="an-relic-tag" title="' + esc(r.desc) + '">✦ ' + esc(r.name) + '</span>').join('')
        : '<span style="color:var(--ink-3);font-size:12px">本场未携带常驻祝福</span>';
      ctxHtml = '<div class="an-context-strip' + (m.rogue.isBoss ? ' is-eclipse' : '') + '">'
        + '<div class="an-ctx-row">'
        + '<strong>远征战区：</strong>'
        + '<span>' + (m.rogue.actName ? ('第 ' + m.rogue.act + ' 幕 · ' + esc(m.rogue.actName) + ' · ') : '') + esc(m.opponentTitle) + '</span>'
        + '<span>· 牌池 <b>' + m.conf.poolSize + '</b> 张</span>'
        + '<span>· 手牌上限 <b>' + m.conf.cap + '</b></span>'
        + '<span>· 补牌 <b>' + m.conf.window + '</b> 回合</span>'
        + (m.rogue.packCount != null ? '<span>· 卡包火种 <b>' + m.rogue.packCount + '</b> 张</span>' : '')
        + '</div>'
        + '<div class="an-ctx-row"><strong>生效祝福：</strong><div class="an-relic-tags">' + rChips + '</div></div>'
        + '</div>';
    }

    // 1. Hero
    const heroHtml = '<section class="card an-hero' + (isEclipse ? ' is-eclipse' : '') + '">'
      + '<div class="an-hero-top">'
      + '<div class="an-hero-left">'
      + '<div class="an-res-stamp ' + resStampCls + '" aria-label="对局结果">' + resStampChar + '</div>'
      + '<div class="an-hero-title-wrap">'
      + '<div class="an-mode-row"><span class="badge ' + m.mode + '">' + modeLabel + '</span>' + extraBadges + '</div>'
      + '<h2>对阵 · ' + esc(m.opponentTitle) + '</h2>'
      + '<p class="an-hero-reason">' + esc(m.reason) + '</p>'
      + '<div class="an-meta-pills">'
      + '<span class="an-mpill">回合 <b>' + a.n + '</b></span>'
      + '<span class="an-mpill">用时 <b>' + fmtDur(m.seconds) + '</b></span>'
      + '<span class="an-mpill">手牌上限 <b>' + m.conf.cap + '</b></span>'
      + '<span class="an-mpill">补牌止于 <b>R' + m.dealUntil + '</b></span>'
      + (m.deckLeft != null ? '<span class="an-mpill">终局余牌 <b>' + m.deckLeft + '</b></span>' : '')
      + '<span class="an-mpill">种子 <b>' + esc(m.seed) + '</b></span>'
      + (m.exportedAt ? '<span class="an-mpill">' + esc(m.exportedAt) + '</span>' : '')
      + '</div></div></div>'
      + '<div class="an-score-box">'
      + '<span class="an-score-lbl">六维综合评分</span>'
      + '<div class="an-score-val"><strong>' + a.composite + '</strong><span class="an-score-grade">' + a.grade + '</span></div>'
      + '<div class="an-score-sub">' + scoreSub + '</div>'
      + '</div></div>'
      + ctxHtml
      + '</section>';

    // 2. 六维雷达 + KPI 网格
    const dimRowsHtml = a.dims.map((d) =>
      '<div class="an-dim-item" title="' + esc(d.hint) + '">'
      + '<div class="an-dim-top"><span>' + esc(d.name) + '</span><b>' + d.val + '</b></div>'
      + '<div class="an-dim-bar"><i style="width:' + d.val + '%"></i></div>'
      + '</div>'
    ).join('');

    const radarAndKpiHtml = '<div class="grid-2-wide">'
      + '<section class="card">'
      + '<div class="card-head"><h3>六维战力雷达 <span class="kicker">RADAR</span></h3><small>与牌桌结算口径完全一致</small></div>'
      + '<div class="an-radar-wrap">' + renderRadarSvg(a.dims) + '<div class="an-dim-list">' + dimRowsHtml + '</div></div>'
      + '</section>'
      + '<section class="card">'
      + '<div class="card-head"><h3>核心战局指标 <span class="kicker">METRICS</span></h3><small>共 ' + a.n + ' 个已结算回合</small></div>'
      + '<div class="an-kpi-grid">'
      + '<div class="an-kpi"><span class="k">回合胜率</span><span class="v">' + pct(a.meW, a.n) + '%</span><span class="s">胜 ' + a.meW + ' · 平 ' + a.ties + ' · 负 ' + a.aiW + '</span></div>'
      + '<div class="an-kpi"><span class="k">均回合有效点数</span><span class="v">' + a.avgMePts.toFixed(2) + ' <small style="font-size:13px;color:var(--ink-3)">vs ' + a.avgAiPts.toFixed(2) + '</small></span><span class="s">基础点数 ' + a.avgRawMe.toFixed(2) + ' vs ' + a.avgRawAi.toFixed(2) + '</span></div>'
      + '<div class="an-kpi"><span class="k">夺牌资源净流</span><span class="v ' + (a.netLoot >= 0 ? 'pos' : 'neg') + '">' + (a.netLoot >= 0 ? '+' : '') + a.netLoot + ' 张</span><span class="s">夺得 ' + a.lootGot + ' · 被夺 ' + a.lootLost + '</span></div>'
      + '<div class="an-kpi"><span class="k">彩卡绝招触发</span><span class="v">' + (a.caiPlayed ? (pct(a.caiTrig, a.caiPlayed) + '%') : '—') + '</span><span class="s">我方 ' + a.caiTrig + '/' + a.caiPlayed + ' · 对方 ' + a.aiCaiTrig + '/' + a.aiCaiPlayed + '</span></div>'
      + '<div class="an-kpi"><span class="k">冷却阻滞率</span><span class="v">' + (a.availRatios.length ? (a.coldRate + '%') : '—') + '</span><span class="s">' + (a.availRatios.length ? (a.coldTurns + ' / ' + a.n + ' 回合有牌冷却') : '纯文本模式无冷却快照') + '</span></div>'
      + '<div class="an-kpi"><span class="k">最长连胜 / 连败</span><span class="v">' + a.maxWinStr + ' / ' + a.maxLoseStr + '</span><span class="s">单局势能波峰波谷</span></div>'
      + '<div class="an-kpi"><span class="k">常驻空白运用</span><span class="v">' + a.blankUses + ' 次</span><span class="s">' + (a.blankUses ? ('胜 ' + a.blankWins + ' · 平 ' + a.blankTies + ' · 不败 ' + pct(a.blankWins + a.blankTies, a.blankUses) + '%') : '本局未出空白') + '</span></div>'
      + '<div class="an-kpi"><span class="k">单回合最高爆发</span><span class="v">' + Math.max(0, a.bestBurst.pts) + ' 点</span><span class="s">R' + a.bestBurst.r + ' · ' + esc(a.bestBurst.cards.join(' + ') || '—') + '</span></div>'
      + '</div></section></div>';

    // 3. 双趋势图表
    const chartsHtml = '<div class="grid-2">'
      + '<section class="card">'
      + '<div class="card-head"><h3>手牌特殊牌走势 <span class="kicker">HAND DEPTH</span></h3>'
      + '<div class="an-legend"><span><i style="background:var(--chart-me)"></i>我方</span><span><i style="background:var(--chart-ai)"></i>对方</span><span><i style="background:var(--chart-gold)"></i>上限 ' + m.conf.cap + '</span></div></div>'
      + '<div class="an-chart-box">' + renderHandCurveSvg(m) + '</div>'
      + '</section>'
      + '<section class="card">'
      + '<div class="card-head"><h3>每回合净分差与技能波峰 <span class="kicker">MOMENTUM</span></h3>'
      + '<div class="an-legend"><span><i style="background:var(--green)"></i>我方领先</span><span><i style="background:var(--hanko)"></i>对方领先</span><span><b style="color:var(--chart-gold)">✦</b>绝招</span></div></div>'
      + '<div class="an-chart-box">' + renderDeltaChartSvg(m) + '</div>'
      + '</section></div>';

    // 4. 八花色矩阵
    const maxSuitUses = Math.max(1, ...a.suits.map((x) => x.uses));
    const suitsHtml = '<section class="card">'
      + '<div class="card-head"><h3>八花色出牌与彩卡效能 <span class="kicker">SUIT MATRIX</span></h3><small>统计我方在整局中各花色的出场频率、品质构成与胜率</small></div>'
      + '<div class="an-suit-grid">'
      + a.suits.map((s) => {
        const wr = s.uses ? (pct(s.wins, s.uses) + '% 胜') : '未出场';
        return '<div class="an-suit-card' + (s.uses ? '' : ' is-idle') + '" style="--sc:' + s.color + '">'
          + '<div class="an-suit-top"><span class="an-suit-name">' + esc(s.sym + ' ' + s.name) + '</span><span class="an-suit-wr">' + wr + '</span></div>'
          + '<div class="an-suit-bar"><i style="width:' + Math.round((s.uses / maxSuitUses) * 100) + '%"></i></div>'
          + '<div class="an-suit-meta"><span>共 <b>' + s.uses + '</b> 次（彩' + s.cai + ' 金' + s.jin + ' 普' + s.pu + '）</span>'
          + '<span>绝招 <b>' + s.trig + '</b></span></div>'
          + '</div>';
      }).join('')
      + '</div></section>';

    // 5. 关键拐点 & 诊断建议
    const turnsHtml = a.keyTurns.length
      ? a.keyTurns.map((t) =>
        '<div class="an-turn is-' + t.res + '">'
        + '<div class="an-turn-head">'
        + '<span class="an-turn-r">R' + t.r + '</span>'
        + '<span class="an-turn-tag">我 ' + t.playMe.map(cardChipHtml).join('') + '（' + t.pP + '） vs 敌 ' + t.playAi.map(cardChipHtml).join('') + '（' + t.aP + '）</span>'
        + '<span class="res-pill ' + t.res + '">' + (t.res === 'me' ? '我胜' : t.res === 'ai' ? '敌胜' : '平局') + '</span>'
        + '</div>'
        + '<p class="an-turn-body">' + esc(t.text) + '</p>'
        + '</div>'
      ).join('')
      : '<p style="color:var(--ink-3);font-size:13px;margin:0">本局节奏平稳，无剧烈单回合拐点。</p>';

    const advHtml = a.advice.map((x) =>
      '<div class="an-adv ' + x.kind + '">'
      + '<div class="an-adv-title">' + esc(x.title) + '</div>'
      + '<p>' + esc(x.text) + '</p>'
      + '</div>'
    ).join('');

    const insightHtml = '<div class="grid-2">'
      + '<section class="card"><div class="card-head"><h3>关键拐点时间轴 <span class="kicker">TURNING POINTS</span></h3><small>自动锁定斩杀、洗牌、大额夺牌与绝招碰撞</small></div><div class="an-turn-list">' + turnsHtml + '</div></section>'
      + '<section class="card"><div class="card-head"><h3>复盘诊断与打法建议 <span class="kicker">DIAGNOSIS</span></h3><small>结合当前模式与对手 AI 特性生成</small></div><div class="an-adv-list">' + advHtml + '</div></section>'
      + '</div>';

    // 6. 逐回合明细表
    const tableHtml = '<section class="card" id="roundLedgerCard">'
      + '<div class="card-head"><h3>逐回合推演明细 <span class="kicker">ROUND LEDGER</span></h3><small>点选筛选标签快速聚焦关键回合</small></div>'
      + '<div class="an-table-tools">'
      + '<div class="an-filters" id="roundFilters"></div>'
      + (m.hasSnapshots ? '<label class="an-toggle-lbl"><input type="checkbox" id="snapToggle"' + (STATE.showSnap ? ' checked' : '') + '> 展开双方回合前完整手牌快照</label>' : '')
      + '</div>'
      + '<div class="an-tbl-scroll"><table class="an-tbl"><thead><tr>'
      + '<th>回合</th><th>我方出牌</th><th>点数</th><th>对方出牌</th><th>点数</th><th>胜负</th><th>彩卡绝招 / 特殊事件</th><th>夺牌与弃牌</th>'
      + '</tr></thead><tbody id="roundTbody"></tbody></table></div>'
      + '</section>';

    host.innerHTML = heroHtml + radarAndKpiHtml + chartsHtml + suitsHtml + insightHtml + tableHtml;
    renderRoundLedger(m);
  }

  function renderRoundLedger(m) {
    const filterEl = $('roundFilters');
    const tbody = $('roundTbody');
    const snapToggle = $('snapToggle');
    if (!filterEl || !tbody) return;

    const H = m.rounds;
    const filters = [
      { id: 'all', label: '全部 (' + H.length + ')' },
      { id: 'me',  label: '我胜 (' + H.filter((r) => r.res === 'me').length + ')' },
      { id: 'ai',  label: '我负 (' + H.filter((r) => r.res === 'ai').length + ')' },
      { id: 'tie', label: '平局 (' + H.filter((r) => r.res === 'tie').length + ')' },
      { id: 'fx',  label: '含绝招 (' + H.filter((r) => r.fx.length > 0).length + ')' },
      { id: 'evt', label: '洗牌/弃牌/斩杀 (' + H.filter((r) => r.umb || r.kill || r.dropMe.length || r.dropAi.length).length + ')' }
    ];
    filterEl.innerHTML = filters.map((f) =>
      '<button type="button" class="an-fchip' + (STATE.filter === f.id ? ' on' : '') + '" data-f="' + f.id + '">' + f.label + '</button>'
    ).join('');
    filterEl.querySelectorAll('[data-f]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.filter = btn.getAttribute('data-f');
        renderRoundLedger(m);
      });
    });

    if (snapToggle) {
      snapToggle.onchange = () => {
        STATE.showSnap = !!snapToggle.checked;
        renderRoundLedger(m);
      };
    }

    const filtered = H.filter((r) => {
      if (STATE.filter === 'me') return r.res === 'me';
      if (STATE.filter === 'ai') return r.res === 'ai';
      if (STATE.filter === 'tie') return r.res === 'tie';
      if (STATE.filter === 'fx') return r.fx.length > 0;
      if (STATE.filter === 'evt') return !!(r.umb || r.kill || r.dropMe.length || r.dropAi.length);
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--ink-3);padding:24px">该筛选条件下暂无回合</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((r) => {
      const pMod = r.pP !== r.rawP ? ('<small style="color:var(--ink-3)"> (原' + r.rawP + ')</small>') : '';
      const aMod = r.aP !== r.rawA ? ('<small style="color:var(--ink-3)"> (原' + r.rawA + ')</small>') : '';
      const fxHtml = r.fx.map((x) => '<span class="fx-tag ' + x.side + '">' + (x.side === 'me' ? '我' : '敌') + '·' + esc(x.name) + '</span>').join('')
        + (r.umb ? '<span class="fx-tag me">☂ 洗牌+5R</span>' : '')
        + (r.kill ? '<span class="fx-tag ' + (r.kill === 'ai' ? 'me' : 'ai') + '">🌙 绝杀</span>' : '');
      const lootParts = [];
      if (r.loot.length) lootParts.push((r.res === 'me' ? '夺：' : '失：') + r.loot.map(cardChipHtml).join(''));
      if (r.dropMe.length) lootParts.push('我弃：' + r.dropMe.map(cardChipHtml).join(''));
      if (r.dropAi.length) lootParts.push('敌弃：' + r.dropAi.map(cardChipHtml).join(''));

      let html = '<tr class="row-' + r.res + '">'
        + '<td><b style="font-family:var(--font-mono)">R' + r.r + '</b></td>'
        + '<td>' + r.playMe.map(cardChipHtml).join('') + '</td>'
        + '<td><b>' + r.pP + '</b>' + pMod + '</td>'
        + '<td>' + r.playAi.map(cardChipHtml).join('') + '</td>'
        + '<td><b>' + r.aP + '</b>' + aMod + '</td>'
        + '<td><span class="res-pill ' + r.res + '">' + (r.res === 'me' ? '我胜' : r.res === 'ai' ? '敌胜' : '平局') + '</span></td>'
        + '<td>' + (fxHtml || '<span style="color:var(--ink-3)">—</span>') + '</td>'
        + '<td>' + (lootParts.length ? lootParts.join('<br>') : '<span style="color:var(--ink-3)">—</span>') + '</td>'
        + '</tr>';

      if (STATE.showSnap && (r.handMe.length || r.handAi.length)) {
        html += '<tr class="snap-row"><td colspan="8">'
          + '<b>R' + r.r + ' 出牌前手牌：</b>'
          + '我方（' + countSpecials(r.handMe) + '特殊' + (r.coldMe != null ? ' · ' + r.coldMe + '冷却' : '') + '） ' + r.handMe.map(cardChipHtml).join('')
          + '<br><span style="opacity:0.88">对方（' + countSpecials(r.handAi) + '特殊' + (r.coldAi != null ? ' · ' + r.coldAi + '冷却' : '') + '） ' + r.handAi.map(cardChipHtml).join('') + '</span>'
          + (r.deckB != null ? ('　<small style="color:var(--ink-3)">牌堆 ' + r.deckB + ' → ' + (r.deckA != null ? r.deckA : r.deckB) + '</small>') : '')
          + '</td></tr>';
      }
      return html;
    }).join('');
  }

  function renderAll() {
    renderLibBar();
    if (!STATE.matches.length) return;
    if (STATE.compareMode && STATE.matches.length >= 2) {
      $('report').hidden = true;
      $('compareView').hidden = false;
      renderCompareView();
    } else {
      $('compareView').hidden = true;
      $('report').hidden = false;
      const cur = STATE.matches.find((x) => x.id === STATE.activeId) || STATE.matches[0];
      STATE.activeId = cur.id;
      renderReport(cur);
    }
  }

  function ingestText(rawText, fileName, silent) {
    try {
      const m = normalizeMatch(rawText, fileName);
      m._analysis = analyzeMatch(m);
      STATE.matches.push(m);
      STATE.activeId = m.id;
      STATE.compareMode = false;
      STATE.dropExpanded = false;
      STATE.filter = 'all';
      renderAll();
      if (!silent) {
        showToast('已解析对局：' + (m.mode === 'tea' ? '星愿茶话厅 · ' : m.mode === 'rogue' ? '梦境远征 · ' : '经典段位 · ')
          + m.opponentTitle + '（共 ' + m.rounds.length + ' 回合，六维 ' + m._analysis.composite + ' 分）', 'ok');
      }
      return true;
    } catch (err) {
      showToast('解析失败：' + (err && err.message ? err.message : String(err)), 'err');
      return false;
    }
  }

  /* ===================== 8. 文件导入 / 拖拽 / 粘贴 / 内置示例 ===================== */
  function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    let okCount = 0;
    let lastErr = '';
    Promise.all(files.map((f) => f.text().then((txt) => {
      try {
        const m = normalizeMatch(txt, f.name);
        m._analysis = analyzeMatch(m);
        STATE.matches.push(m);
        STATE.activeId = m.id;
        okCount++;
      } catch (e) {
        lastErr = f.name + '：' + (e.message || String(e));
      }
    }))).then(() => {
      if (okCount > 0) {
        STATE.compareMode = okCount >= 2;
        STATE.dropExpanded = false;
        STATE.filter = 'all';
        renderAll();
        showToast('成功导入 ' + okCount + ' 场对局' + (lastErr ? '（另有文件失败：' + lastErr + '）' : ''), lastErr ? 'err' : 'ok');
      } else if (lastErr) {
        showToast('导入失败：' + lastErr, 'err');
      }
    });
  }

  const fileInput = $('fileInput');
  const openPicker = () => { fileInput.value = ''; fileInput.click(); };
  $('topImportBtn').addEventListener('click', openPicker);
  $('pickFileBtn').addEventListener('click', openPicker);
  fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

  const openPaste = () => {
    STATE.dropExpanded = true;
    renderLibBar();
    $('pasteBox').hidden = false;
    $('pasteInput').focus();
  };
  $('topPasteBtn').addEventListener('click', openPaste);
  $('openPasteBtn').addEventListener('click', openPaste);
  $('pasteCancelBtn').addEventListener('click', () => { $('pasteBox').hidden = true; });
  $('pasteGoBtn').addEventListener('click', () => {
    const txt = $('pasteInput').value.trim();
    if (!txt) return showToast('请先粘贴对局文本内容。', 'err');
    if (ingestText(txt, '粘贴导入')) {
      $('pasteInput').value = '';
      $('pasteBox').hidden = true;
    }
  });

  $('toggleDropBtn').addEventListener('click', () => {
    STATE.dropExpanded = !STATE.dropExpanded;
    renderLibBar();
  });
  $('compareBtn').addEventListener('click', () => {
    STATE.compareMode = !STATE.compareMode;
    renderAll();
  });
  $('clearAllBtn').addEventListener('click', () => {
    STATE.matches = [];
    STATE.activeId = '';
    STATE.compareMode = false;
    STATE.dropExpanded = false;
    hideToast();
    renderAll();
  });

  // 全窗拖拽支持
  ['dragenter', 'dragover'].forEach((ev) => {
    window.addEventListener(ev, (e) => {
      e.preventDefault();
      STATE.dropExpanded = true;
      renderLibBar();
      $('dropZone').classList.add('drag-over');
    });
  });
  ['dragleave', 'drop'].forEach((ev) => {
    window.addEventListener(ev, (e) => {
      e.preventDefault();
      $('dropZone').classList.remove('drag-over');
      if (ev === 'drop' && e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleFiles(e.dataTransfer.files);
      }
    });
  });

  /* ---------- 3 份精编内置示例（覆盖经典噩梦 / 神秘鲸鱼女子全知 AI / 梦境远征精英） ---------- */
  const DEMOS = {
    classic: JSON.stringify({
      format: 'dreamcard-match', ver: 'v2', mode: 'classic', exportedAt: '2026-12-16 14:00:00',
      seconds: 168, seed: 842917, level: 'nightmare', haunt: true,
      conf: { cap: 9, window: 13, endCap: 100, poolSize: 32 },
      result: { winner: 'me', reason: '对手下回合只剩空白可出', rounds: 8 },
      dealUntil: 13, deckLeft: 10, ratingBefore: 2420, ratingAfter: 2588, rankDelta: 168,
      tier: '浅眠夜航', tierAfter: '逐星司牌',
      rounds: [
        { r: 1, handMe: ['☘️彩','☀️彩','☕️金','༄普','空白'], handAi: ['🌙彩','🌈金','☂普','🐋普','空白'], playMe: ['☘️彩','☀️彩'], playAi: ['🌈金','☂普'], rawP: 6, rawA: 3, pP: 7, aP: 3, res: 'me', fx: [{ side: 'me', name: '最新爆点！！' },{ side: 'me', name: '我仍会向前' }], loot: ['🌈金','☂普'], umb: 0, kill: '', deckB: 24, deckA: 21, coldMe: 0, coldAi: 0, dropMe: [], dropAi: [] },
        { r: 2, handMe: ['☘️彩','☀️彩','☕️金','༄普','🌈金','☂普','🐋金','空白'], handAi: ['🌙彩','🐋普','☀️普','空白'], playMe: ['☕️金','༄普'], playAi: ['🌙彩','🐋普'], rawP: 3, rawA: 4, pP: 3, aP: 4, res: 'ai', fx: [{ side: 'ai', name: '弦月之下' }], loot: ['☕️金','༄普'], umb: 0, kill: '', deckB: 21, deckA: 19, coldMe: 4, coldAi: 0, dropMe: ['☂普'], dropAi: [] },
        { r: 3, handMe: ['☘️彩','☀️彩','🌈金','🐋金','☘️普','空白'], handAi: ['🌙彩','🐋普','☀️普','☕️金','༄普','空白'], playMe: ['🐋金','☘️普'], playAi: ['☀️普','༄普'], rawP: 3, rawA: 2, pP: 3, aP: 2, res: 'me', fx: [], loot: ['☀️普','༄普'], umb: 0, kill: '', deckB: 19, deckA: 17, coldMe: 2, coldAi: 2, dropMe: [], dropAi: [] },
        { r: 4, handMe: ['☘️彩','☀️彩','🌈金','🐋金','☘️普','☀️普','༄普','🌈彩','空白'], handAi: ['🌙彩','🐋普','☕️金','☂彩','空白'], playMe: ['🌈彩','空白'], playAi: ['☂彩','☕️金'], rawP: 3, rawA: 5, pP: 5, aP: 5, res: 'tie', fx: [{ side: 'me', name: '牵起晴空的手' },{ side: 'ai', name: '无染之泉' }], loot: [], umb: 1, kill: '', deckB: 17, deckA: 15, coldMe: 1, coldAi: 1, dropMe: [], dropAi: [] },
        { r: 5, handMe: ['🐋彩','☀️金','☘️金','☕️普','༄普','🌙普','空白'], handAi: ['☀️彩','🌈普','☂金','空白'], playMe: ['🐋彩','☀️金'], playAi: ['☀️彩','🌈普'], rawP: 5, rawA: 4, pP: 5, aP: 4, res: 'me', fx: [{ side: 'me', name: '静默的深蓝' }], loot: ['☀️彩','🌈普'], umb: 0, kill: '', deckB: 15, deckA: 13, coldMe: 0, coldAi: 0, dropMe: [], dropAi: [] },
        { r: 6, handMe: ['🐋彩','☀️金','☘️金','☕️普','༄普','🌙普','☀️彩','🌈普','空白'], handAi: ['☂金','☘️普','空白'], playMe: ['☘️金','☕️普'], playAi: ['☂金','☘️普'], rawP: 3, rawA: 3, pP: 3, aP: 3, res: 'tie', fx: [], loot: [], umb: 0, kill: '', deckB: 13, deckA: 11, coldMe: 4, coldAi: 0, dropMe: [], dropAi: [] },
        { r: 7, handMe: ['🐋彩','☀️金','☘️金','☕️普','༄普','🌙普','☀️彩','🌈普','🌙彩','空白'], handAi: ['☂金','☘️普','☕️普','空白'], playMe: ['🌙彩','༄普'], playAi: ['☂金','空白'], rawP: 4, rawA: 2, pP: 4, aP: 2, res: 'me', fx: [{ side: 'me', name: '弦月之下' }], loot: ['☂金'], umb: 0, kill: '', deckB: 11, deckA: 10, coldMe: 2, coldAi: 1, dropMe: ['🌈普'], dropAi: ['☘️普'] },
        { r: 8, handMe: ['🐋彩','☀️金','☘️金','☕️普','༄普','🌙普','☀️彩','🌙彩','☂金','空白'], handAi: ['☕️普','空白'], playMe: ['☀️彩','☀️金'], playAi: ['☕️普','空白'], rawP: 5, rawA: 1, pP: 5, aP: 1, res: 'me', fx: [{ side: 'me', name: '我仍会向前' }], loot: ['☕️普'], umb: 0, kill: 'ai', deckB: 10, deckA: 10, coldMe: 2, coldAi: 0, dropMe: [], dropAi: [] }
      ]
    }),
    tea: JSON.stringify({
      format: 'dreamcard-match', ver: 'v2', mode: 'tea', exportedAt: '2026-12-16 14:05:00',
      seconds: 142, seed: 309921, level: 'tea:NanaNo', haunt: false,
      conf: { cap: 9, window: 13, endCap: 100, poolSize: 32 },
      result: { winner: 'ai', reason: '你下回合只剩空白可出', rounds: 6 },
      dealUntil: 13, deckLeft: 14,
      tea: { id: 'NanaNo', name: '神秘鲸鱼女子', title: '？？？？？？？', suit: '🐋', suitKey: 'whale', stars: 5, eclipse: true, omniscient: true },
      rounds: [
        { r: 1, handMe: ['☕️彩','☀️金','☘️普','☂普','空白'], handAi: ['🐋彩','🌙金','༄金','🌈普','空白'], playMe: ['☕️彩','☘️普'], playAi: ['🐋彩','༄金'], rawP: 4, rawA: 5, pP: 4, aP: 5, res: 'ai', fx: [{ side: 'ai', name: '静默的深蓝' }], loot: ['☕️彩','☘️普'], umb: 0, kill: '', deckB: 24, deckA: 22, coldMe: 0, coldAi: 0, dropMe: [], dropAi: [] },
        { r: 2, handMe: ['☀️金','☂普','🌈彩','空白'], handAi: ['🐋彩','🌙金','༄金','🌈普','☕️彩','☘️普','☀️普','空白'], playMe: ['🌈彩','☀️金'], playAi: ['🌙金','🌈普'], rawP: 5, rawA: 3, pP: 5, aP: 3, res: 'me', fx: [], loot: ['🌙金','🌈普'], umb: 0, kill: '', deckB: 22, deckA: 20, coldMe: 0, coldAi: 4, dropMe: [], dropAi: [] },
        { r: 3, handMe: ['☀️金','☂普','🌈彩','🌙金','🌈普','༄普','空白'], handAi: ['🐋彩','༄金','☕️彩','☘️普','☀️普','☘️金','空白'], playMe: ['☂普','༄普'], playAi: ['☘️金','☘️普'], rawP: 2, rawA: 3, pP: 2, aP: 3, res: 'ai', fx: [], loot: ['☂普','༄普'], umb: 0, kill: '', deckB: 20, deckA: 18, coldMe: 3, coldAi: 2, dropMe: [], dropAi: [] },
        { r: 4, handMe: ['☀️金','🌈彩','🌙金','🌈普','🌙普','空白'], handAi: ['🐋彩','༄金','☕️彩','☀️普','☘️金','☂普','༄普','空白'], playMe: ['🌙金','🌙普'], playAi: ['🐋彩','☀️普'], rawP: 3, rawA: 4, pP: 3, aP: 4, res: 'ai', fx: [{ side: 'ai', name: '静默的深蓝' }], loot: ['🌙金','🌙普'], umb: 0, kill: '', deckB: 18, deckA: 16, coldMe: 1, coldAi: 2, dropMe: [], dropAi: [] },
        { r: 5, handMe: ['☀️金','🌈彩','🌈普','☕️普','空白'], handAi: ['🐋彩','༄金','☕️彩','☘️金','☂普','༄普','🌙金','🌙普','空白'], playMe: ['🌈彩','空白'], playAi: ['☕️彩','☂普'], rawP: 3, rawA: 4, pP: 4, aP: 4, res: 'tie', fx: [{ side: 'me', name: '牵起晴空的手' }], loot: [], umb: 0, kill: '', deckB: 16, deckA: 14, coldMe: 0, coldAi: 3, dropMe: [], dropAi: [] },
        { r: 6, handMe: ['☀️金','🌈彩','🌈普','☕️普','空白'], handAi: ['🐋彩','༄金','☕️彩','☘️金','☂普','༄普','🌙金','🌙普','空白'], playMe: ['☀️金','☕️普'], playAi: ['༄金','☘️金'], rawP: 3, rawA: 4, pP: 3, aP: 4, res: 'ai', fx: [], loot: ['☀️金','☕️普'], umb: 0, kill: '', deckB: 14, deckA: 14, coldMe: 1, coldAi: 2, dropMe: [], dropAi: [] }
      ]
    }),
    rogue: JSON.stringify({
      format: 'dreamcard-match', ver: 'v2', mode: 'rogue', exportedAt: '2026-12-16 14:10:00',
      seconds: 129, seed: 551029, level: 'hard', haunt: false,
      conf: { cap: 12, window: 8, endCap: 100, poolSize: 64 },
      result: { winner: 'me', reason: '守渊巡夜者的特殊牌被夺光了', rounds: 5 },
      dealUntil: 8, deckLeft: 39,
      rogue: {
        act: 1, actName: '汐凪海雾', nodeLabel: '1-4', nodeType: 'elite',
        enemyName: '守渊巡夜者', enemyAi: 'hard', isBoss: false, isTutorial: false,
        dealWindow: 8, handCap: 12, packCount: 3,
        relics: [
          { id: 'gold_fast_cd', name: '冰滴速冷', desc: '金卡零冷却连发' },
          { id: 'first_round_plus_1', name: '先声夺人', desc: '第 1 回合我方总点数 +1' }
        ]
      },
      rounds: [
        { r: 1, handMe: ['☀️金','☘️金','☕️金','🌙普','༄普','空白'], handAi: ['🌈金','☂普','🐋普','☀️普','空白'], playMe: ['☀️金','☘️金'], playAi: ['🌈金','☂普'], rawP: 4, rawA: 3, pP: 5, aP: 3, res: 'me', fx: [], loot: ['🌈金','☂普'], umb: 0, kill: '', deckB: 52, deckA: 50, coldMe: 0, coldAi: 0, dropMe: [], dropAi: [] },
        { r: 2, handMe: ['☀️金','☘️金','☕️金','🌙普','༄普','🌈金','☂普','🌙彩','空白'], handAi: ['🐋普','☀️普','☘️金','空白'], playMe: ['☀️金','☕️金'], playAi: ['☘️金','🐋普'], rawP: 4, rawA: 3, pP: 4, aP: 3, res: 'me', fx: [], loot: ['☘️金','🐋普'], umb: 0, kill: '', deckB: 50, deckA: 48, coldMe: 1, coldAi: 0, dropMe: [], dropAi: [] },
        { r: 3, handMe: ['☀️金','☘️金','☕️金','🌙普','༄普','🌈金','☂普','🌙彩','☘️金','🐋普','☕️普','空白'], handAi: ['☀️普','🌈彩','空白'], playMe: ['🌙普','༄普'], playAi: ['🌈彩','☀️普'], rawP: 2, rawA: 4, pP: 2, aP: 4, res: 'ai', fx: [], loot: ['🌙普','༄普'], umb: 0, kill: '', deckB: 48, deckA: 46, coldMe: 2, coldAi: 0, dropMe: [], dropAi: [] },
        { r: 4, handMe: ['☀️金','☘️金','☕️金','🌈金','☂普','🌙彩','☘️金','🐋普','☕️普','☘️彩','空白'], handAi: ['🌈彩','☀️普','🌙普','༄普','☂金','空白'], playMe: ['☘️彩','🌙彩'], playAi: ['☂金','🌙普'], rawP: 6, rawA: 3, pP: 7, aP: 3, res: 'me', fx: [{ side: 'me', name: '最新爆点！！' },{ side: 'me', name: '弦月之下' }], loot: ['☂金','🌙普'], umb: 0, kill: '', deckB: 46, deckA: 44, coldMe: 0, coldAi: 2, dropMe: [], dropAi: ['༄普'] },
        { r: 5, handMe: ['☀️金','☘️金','☕️金','🌈金','☂普','🌙彩','☘️金','🐋普','☕️普','☘️彩','☂金','🌙普','空白'], handAi: ['☀️普','空白'], playMe: ['☀️金','☘️金'], playAi: ['☀️普','空白'], rawP: 4, rawA: 1, pP: 4, aP: 1, res: 'me', fx: [], loot: ['☀️普'], umb: 0, kill: '', deckB: 44, deckA: 44, coldMe: 3, coldAi: 0, dropMe: [], dropAi: [] }
      ]
    })
  };

  document.querySelectorAll('[data-demo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-demo');
      if (DEMOS[k]) ingestText(DEMOS[k], '内置示例_' + k + '.json');
    });
  });

  /* ---------- 同源一键直达：?auto=1 自动载入刚打完的本局记录 ---------- */
  (function checkAutoImport() {
    try {
      const sp = new URLSearchParams(location.search);
      if (sp.get('auto') === '1') {
        const latest = localStorage.getItem(LATEST_LOG_KEY);
        if (latest && latest.trim()) {
          ingestText(latest, '最近对局.txt', false);
        }
      }
    } catch (e) {}
  })();

  /* 暴露解析器供自动化测试核验 */
  window.__DreamAnalysis = { parseLog: normalizeMatch, analyzeMatch, ingestText };
})();
