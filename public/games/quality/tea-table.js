/* ============================================================================
   幻梦牌 · 角色茶桌独立模块 (tea-table.js)
   ----------------------------------------------------------------------------
   · 严格与经典段位模式隔离：不修改 engine.js、不碰 qc_rank、不发段位请求
   · 8 位白日梦咖啡馆角色（前 7 位直接开放，第 8 位「神秘鲸鱼女子」集齐 7 枚茶印解锁）
   · 每位角色开局必带专属 3 点本命彩卡（32 张牌池严格守恒交换）
   · 每位角色拥有专属性格 AI 权重（shadowPick profile）+ 独立角色 logo 茶印
   · 支持店长后台自定义：专属入座 BGM（平滑淡入淡出）、卡片描述语、全部局内台词
   ============================================================================ */
window.TeaTable = (function () {
  'use strict';

  const STORE_KEY = 'qc_tea_v1';
  const DEV_UNLOCK_KEY = 'qc_tea_dev_unlock';
  const CUSTOM_PREVIEW_KEY = 'qc_tea_custom_v1';

  const isLocalPreview = () => (
    /^(localhost|127\.0\.0\.1|::1)$/.test(location.hostname || '')
    && (location.pathname || '').indexOf('/.preview/') >= 0
  );

  /* ---------- 8 位茶客档案（与主站个人章人设、花色、诗句严格对齐） ---------- */
  const CHARS = [
    {
      id: 'yuu',
      name: '神代桐悠',
      en: 'THE CHALICE',
      roman: 'VII',
      seal: '悠',
      title: '白日梦咖啡馆店长',
      suit: '☕️',
      suitKey: 'coffee',
      accent: '#c57a34',
      quote: '温和的心并非易碎之物，坐下来喝杯热咖啡再落牌吧。',
      stars: 2,
      aiCfg: {
        mode: 'shadow', K: 24, maxc: 20, lateK: 44, lateMaxc: 26,
        wB: 0.50, wT: 0.25, wD: 0.25, eps: 0.04, miss: 0.03, lateSpec: 4, lateOpp: 2
      },
      nmv: { card: 8.5, play: 1.35, pts: 0.12, col: 1.8 },
      styleBonus(o, myPlay) {
        let b = 0;
        if (o.sKeep) b += 2.8;
        if (!o.sealedSelf && hasCai(myPlay, '☕️')) {
          const pc = partnerOf(myPlay, myPlay.find((c) => isCai(c) && c.type === '☕️'));
          if (pc && !isCai(pc)) b += 1.6;
        }
        if (o.sPl <= 1 && o.oPl > 0) b -= 2.4;
        if (myPlay.filter(isCai).length === 2 && o.res !== 'win') b -= 1.0;
        return b;
      },
      lines: {
        open: [
          '手冲刚好萃取完。不用紧张，按你的节奏来就行。',
          '欢迎入座。趁咖啡还温着，我们先切磋一局吧。'
        ],
        sig: [
          '这杯特调，我还是先留在手边吧。',
          '白日梦特调——只要留有余地，就总能重新站起。'
        ],
        winRound: [
          '步子放慢一点，局势就会慢慢清晰起来。',
          '承让了，这一手刚好卡在舒服的节奏上。',
          '稳住手牌，比一时的点数更重要呢。'
        ],
        loseRound: [
          '嗯，这手算得很准。看来不能只顾着防守了。',
          '好果断的出牌，这一回合是我大意了。',
          '没关系，手牌的余量还够慢慢周旋。'
        ],
        victory: '承让了。要续一杯热的吗？随时都可以再来一局。',
        defeat: '漂亮的一局。这枚茶印请收下，今天的咖啡算我请客吧。'
      }
    },
    {
      id: 'Aoba',
      name: '朝仓青葉',
      en: 'THE CLOVER',
      roman: 'III',
      seal: '青',
      title: '寻光的三叶草',
      suit: '☘️',
      suitKey: 'clover',
      accent: '#469054',
      quote: '为何寻觅四叶草祈求好运？我们本身，已然足够！',
      stars: 2,
      aiCfg: {
        mode: 'shadow', K: 26, maxc: 22, lateK: 48, lateMaxc: 28,
        wB: 0.65, wT: 0.20, wD: 0.15, eps: 0.05, miss: 0.03, lateSpec: 4, lateOpp: 2
      },
      nmv: { card: 9.2, play: 0.35, pts: 0.24, col: 1.9 },
      styleBonus(o, myPlay, theirPlay, selfHand, g, R) {
        let b = 0;
        if (!o.sealedSelf && !o.umb && hasCai(myPlay, '☘️') && myPlay.filter(isCai).length === 2) {
          b += 4.6;
        }
        if (o.rawS >= 5 && o.res === 'win') b += 1.6;
        if (myPlay.some((c) => c.blank) && playSpecials(selfHand, R) >= 3) b -= 1.1;
        return b;
      },
      lines: {
        open: [
          '好耶！来堂堂正正碰一局吧，我可不会留手哦！',
          '牌洗好啦——今天就让你见识一下我的最新爆点！'
        ],
        sig: [
          '最新爆点！！这一手 7 点全力冲锋，接得住吗？',
          '双彩齐出！好运不用到处找，就在我手里！'
        ],
        winRound: [
          '嘿嘿，趁热打铁，气势彻底在我这边啦！',
          '正中红心！我就喜欢这么干脆利落的对撞！',
          '拿下！你的这两张牌我就先借走啦～'
        ],
        loseRound: [
          '哇，被你反将一军了……下一回合一定赢回来！',
          '唔，这手点数居然比我还大！越来越燃起来了！',
          '好厉害！那我也得拿出真本事才行！'
        ],
        victory: '哈哈，大获全胜！手气正旺，要不要再来拼一把？',
        defeat: '输给你啦——真痛快！这枚幸叶茶印归你，下次我还会更强哦！'
      }
    },
    {
      id: 'Inori',
      name: '白波伊祈',
      en: 'THE ZEPHYR',
      roman: 'II',
      seal: '祈',
      title: '蒙福的海畔清风',
      suit: '༄',
      suitKey: 'wind',
      accent: '#2c938c',
      quote: '蒙福的风啊，吹散悲苦吧，也原谅它小小的恶作剧。',
      stars: 3,
      aiCfg: {
        mode: 'shadow', K: 30, maxc: 22, lateK: 56, lateMaxc: 30,
        wB: 0.55, wT: 0.25, wD: 0.20, eps: 0.04, miss: 0.02, lateSpec: 4, lateOpp: 2
      },
      nmv: { card: 8.2, play: 0.85, pts: 0.14, col: 1.5 },
      styleBonus(o, myPlay) {
        let b = 0;
        if (!o.sealedSelf && !o.umb && hasCai(myPlay, '༄')) {
          const pc = partnerOf(myPlay, myPlay.find((c) => isCai(c) && c.type === '༄'));
          if (pc && !isCai(pc)) {
            b += (!pc.blank && pc.type === '༄') ? 4.4 : 2.8;
          }
        }
        if (o.res === 'win' && (o.sP - o.oP) === 1) b += 1.8;
        return b;
      },
      lines: {
        open: [
          '海风吹进来啦～小心手里的点数被风吹跑哦？',
          '风铃响了呢。来轻松打一局吧，别眨眼哟♪'
        ],
        sig: [
          '微风中的小憩——悄悄借走你一点点数，原谅风的小恶作剧吧♪',
          '呼～点数被吹轻了一点哦，没想到吧？'
        ],
        winRound: [
          '刚刚好高出一点点呢，风向站在我这边～',
          '轻飘飘地赢下啦，省了不少力气呢♪',
          '风绕了个弯，把你的牌吹过来咯。'
        ],
        loseRound: [
          '哎呀，这阵风好像吹歪了……换个角度试试。',
          '被你看穿啦？真是不好糊弄呢。',
          '唔，点数有点沉，看来得借一阵更大的风。'
        ],
        victory: '微风小憩，轻松拿下！待会儿风起时再陪我玩一局嘛♪',
        defeat: '居然连风都被你捉住了！真厉害，这枚惠风茶印送给你啦♪'
      }
    },
    {
      id: 'Noah',
      name: '桐谷诺艾',
      en: 'THE SUN',
      roman: 'IV',
      seal: '诺',
      title: '不息的晨曦行者',
      suit: '☀️',
      suitKey: 'sun',
      accent: '#cf5a48',
      quote: '它从不疲倦，也不停歇。所以，我要像太阳一样继续前行。',
      stars: 3,
      aiCfg: {
        mode: 'shadow', K: 34, maxc: 24, lateK: 64, lateMaxc: 32,
        wB: 0.58, wT: 0.22, wD: 0.20, eps: 0.03, miss: 0.02, lateSpec: 4, lateOpp: 2
      },
      nmv: { card: 9.6, play: 0.90, pts: 0.12, col: 1.4 },
      styleBonus(o, myPlay, theirPlay, selfHand, g, R) {
        let b = 0;
        if (o.sD > 0) b += 3.4 * o.sD;
        const sunCai = selfHand.find((c) => isCai(c) && c.type === '☀️' && myPlay.indexOf(c) < 0);
        if (sunCai && sunCai.cdUntil !== undefined && sunCai.cdUntil >= R) {
          const glowCards = myPlay.filter((c) => !c.blank && !isCai(c) && c.type === '☀️').length;
          if (glowCards > 0) b += 1.5 * glowCards;
        }
        if (o.sSpec >= o.oSpec) b += 0.6;
        return b;
      },
      lines: {
        open: [
          '不管是顺风还是逆风，我都会一步步把牌局走完。请指教。',
          '晨光正好。只要不断向前，牌堆里总会有回应我们的牌。'
        ],
        sig: [
          '我仍会向前——只要余晖还在，步履就不会停下！',
          '新的一张牌入手了。积少成多，胜利就在前方。'
        ],
        winRound: [
          '手牌又厚实了一分。稳步推进，决不松懈。',
          '一步一个脚印，优势正在慢慢累积起来。',
          '太阳从不急躁，只需要坚持走下去。'
        ],
        loseRound: [
          '这一回合丢了牌，但我还能继续补牌追回来。',
          '好凌厉的攻势……不过，我不会在这里停步。',
          '一次受挫不算什么，调整呼吸，继续下一手。'
        ],
        victory: '谢谢指教。每一步耐心的积累，最后都会照亮终点。',
        defeat: '你走得比我更稳、更远……这枚朝晖茶印属于你，下次我会走得更远。'
      }
    },
    {
      id: 'Kaede',
      name: '冷泉朔枫',
      en: 'THE RAIN',
      roman: 'V',
      seal: '枫',
      title: '沉静的雨幕守望者',
      suit: '☂',
      suitKey: 'umb',
      accent: '#3b6ec4',
      quote: '随泉涌起，奔赴大海……且听这一场洗尽喧嚣的细雨。',
      stars: 3,
      aiCfg: {
        mode: 'shadow', K: 38, maxc: 26, lateK: 72, lateMaxc: 34,
        wB: 0.52, wT: 0.28, wD: 0.20, eps: 0.03, miss: 0.02, lateSpec: 4, lateOpp: 2
      },
      nmv: { card: 8.4, play: 0.75, pts: 0.12, col: 1.7 },
      styleBonus(o, myPlay, theirPlay, selfHand, g, R) {
        let b = 0;
        const behind = specOf(selfHand).length < specOf(g.me.hand).length;
        const lateWindow = (g.dealUntil - R) <= 4;
        if (o.umb) {
          b += (behind || lateWindow) ? 5.5 : 2.2;
        }
        if (o.res === 'tie' && behind) b += 1.4;
        return b;
      },
      lines: {
        open: [
          '雨声刚好盖住喧嚣。请落牌吧，我会静静接招。',
          '茶温微凉，正是适合静心对弈的时候。'
        ],
        sig: [
          '无染之泉——把这一局的尘埃，全部洗净重来吧。',
          '细雨覆盘。之前的算计，就让泉水一并带走。'
        ],
        winRound: [
          '潮水已回流。现在的节奏，归我掌控。',
          '波澜不惊，这一手便足够了。',
          '你出手太急，反而露出了破绽。'
        ],
        loseRound: [
          '无妨。泉水汇海之前，从不计较一时的得失。',
          '干净利落的判断。看来雨势还需要再密一点。',
          '这一手我收下了……接下来，局势该换个流向了。'
        ],
        victory: '雨停了。这一局的棋路，我已悉数记下。',
        defeat: '你的决断比泉水更澄澈……甘拜下风，这枚泉雨茶印请收下。'
      }
    },
    {
      id: 'Akine',
      name: '羽生曉音',
      en: 'THE IRIS',
      roman: 'VI',
      seal: '音',
      title: '追逐虹光的鸢尾',
      suit: '🌈',
      suitKey: 'rainbow',
      accent: '#b85074',
      quote: '采撷一朵鸢尾花吧——如虹般一瞬交错的博弈，才最迷人。',
      stars: 4,
      aiCfg: {
        mode: 'shadow', K: 42, maxc: 28, lateK: 84, lateMaxc: 36,
        wB: 0.68, wT: 0.20, wD: 0.12, eps: 0.03, miss: 0.01, lateSpec: 4, lateOpp: 2
      },
      nmv: { card: 8.2, play: 1.05, pts: 0.10, col: 1.9 },
      styleBonus(o, myPlay) {
        let b = 0;
        if (o.cutS > 0) {
          b += 3.4 + (o.rawO >= 5 ? 2.6 : 0);
        } else if (hasCai(myPlay, '🌈') && o.rawS > o.rawO + 1) {
          b -= 1.5;
        }
        return b;
      },
      lines: {
        open: [
          '让我猜猜看，你这一手藏着哪张王牌呢？',
          '牌桌就像折射光线的棱镜，越是真假难辨，越让人心跳加速呢。'
        ],
        sig: [
          '牵起晴空的手——你这波猛攻，我就笑着化成平局啦。',
          '哎呀，点数虽然输了，但结局可由我改写哦♪'
        ],
        winRound: [
          '猜中你的心思了呢，差了一步真是可惜哦。',
          '你的眼神刚才微微动了一下——我就知道你出了小牌。',
          '轻巧收下！心理战的滋味，还不错吧？'
        ],
        loseRound: [
          '哎呀，竟然被你反骗到了？越来越有意思了。',
          '漂亮的虚晃一枪，差点就被你完全牵着鼻子走了呢。',
          '唔，这一手藏得真深……下次我可不会再上当了。'
        ],
        victory: '瞬息万变的心理战，今天是我看穿了你的底牌呢。',
        defeat: '读心失败～好吧，承认你的底牌藏得比虹光还巧。这枚虹尾茶印给你！'
      }
    },
    {
      id: 'Lutsuki',
      name: '月宫琉玥',
      en: 'THE CRESCENT',
      roman: 'I',
      seal: '月',
      title: '出逃的云端皎月',
      suit: '🌙',
      suitKey: 'moon',
      accent: '#7a5cc8',
      quote: '夜空之荣耀，显赫却宁静。离开笼子后，月亮才真正属于自己。',
      stars: 4,
      aiCfg: {
        mode: 'shadow', K: 56, maxc: 30, lateK: 110, lateMaxc: 40,
        wB: 0.72, wT: 0.16, wD: 0.12, eps: 0.02, miss: 0, lateSpec: 4, lateOpp: 2
      },
      nmv: { card: 8.6, play: 1.15, pts: 0.14, col: 1.8 },
      styleBonus(o, myPlay) {
        let b = 0;
        if (!o.sealedSelf && hasCai(myPlay, '🌙')) {
          b += 2.6;
          if (o.oPl <= 2) b += 5.0;
          else if (o.oPl <= 3) b += 2.0;
          if (o.res === 'lose') b -= 3.2;
        }
        return b;
      },
      lines: {
        open: [
          '既然逃出了顶层的笼子，牌桌上的胜负，我也想由自己做主。',
          '请吧。在白日梦咖啡馆的灯下，我想认真和你对弈一局。'
        ],
        sig: [
          '弦月镰落——请交出一张手牌吧，夜色容不下多余的筹码。',
          '终末断罪。你的可用牌，正在一点点收紧。'
        ],
        winRound: [
          '很干脆的落点。你剩下的余地不多了。',
          '冷静计算之后的胜负，果然比按剧本走有趣得多。',
          '月色已斜。这一回合，由我收下。'
        ],
        loseRound: [
          '……有点狼狈呢。不过，我早就习惯重新站起来了。',
          '精准的一手。看来我也不能只守着惯常的套路。',
          '记住了。下次落牌，我不会再留同样的空隙。'
        ],
        victory: '终末断罪。谢谢你陪我认真打完这一局。',
        defeat: '你比我想象中更难对付……好吧，今晚的月色和这枚皎月茶印，都归你了。'
      }
    },
    {
      id: 'NanaNo',
      name: '神秘鲸鱼女子',
      en: 'THE CETUS',
      roman: '0',
      seal: '蝕',
      title: '？？？？？？？',
      suit: '🐋',
      suitKey: 'whale',
      accent: '#c84b4e',
      quote: '别盯着看了，这里可没什么好透露给你的。不如去好好睡一觉吧。做个好梦。',
      stars: 5,
      hiddenBoss: true,
      eclipse: true,
      omniscient: true,
      aiCfg: {
        mode: 'shadow', K: 180, maxc: 36, lateK: 320, lateMaxc: 50,
        wB: 0.80, wT: 0.10, wD: 0.10, eps: 0.015, miss: 0, lateSpec: 4, lateOpp: 2
      },
      nmv: { card: 8.4, play: 0.85, pts: 0.14, col: 1.9 },
      styleBonus(o, myPlay, theirPlay) {
        let b = 0;
        if (o.sealedOpp) {
          if (theirPlay && theirPlay.some(isCai)) b += 4.6;
          const whale = myPlay.find((c) => isCai(c) && c.type === '🐋');
          const pc = whale ? partnerOf(myPlay, whale) : null;
          if (pc && (pc.blank || pc.q === '普')) b += 1.8;
        }
        return b;
      },
      lines: {
        open: [
          '居然集齐了七枚茶印……既然醒着，就陪我走完这局梦吧。',
          '观测窗已经合上。在这里，你只能相信自己的直觉。'
        ],
        sig: [
          '塔尔塔洛斯的瞥视——你的花招，在这里全部失效。',
          '被高维之眼注视的回合，任何奇迹都不会发生。'
        ],
        winRound: [
          '都在观测曲线之内。还要继续挣扎吗？',
          '你以为隐藏得很好，其实早就写在牌背上了。',
          '又少了一点筹码。梦境正在收束。'
        ],
        loseRound: [
          '哦？这一步偏离了预测曲线……有点意思。',
          '在不可观测的暗处还能反咬一口，不愧是走到这里的人。',
          '不错的变数。那就稍微再认真一点吧。'
        ],
        victory: '梦该醒了。休息一会儿，再来敲这扇门吧。',
        defeat: '……居然在日蚀之下赢了我。这枚最后的鲸渊秘印，拿好吧。祝你做个好梦。'
      }
    }
  ];

  const REGULAR_IDS = CHARS.filter((c) => !c.hiddenBoss).map((c) => c.id);
  const BY_ID = Object.create(null);
  CHARS.forEach((c) => { BY_ID[c.id] = c; });

  function getChar(id) {
    return BY_ID[id] || CHARS[0];
  }

  /* ---------- 店长后台自定义配置（描述语 / 局内台词 / 角色专属 BGM） ---------- */
  let CUSTOM = null;
  const customListeners = [];

  function readPreviewCustom() {
    try {
      const raw = localStorage.getItem(CUSTOM_PREVIEW_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;
    } catch (e) { return null; }
  }

  function applyCustom(data) {
    CUSTOM = (data && typeof data === 'object' && !Array.isArray(data)) ? data : null;
    customListeners.forEach((fn) => { try { fn(CUSTOM); } catch (e) {} });
  }

  function initCustom(onUpdate) {
    if (typeof onUpdate === 'function') customListeners.push(onUpdate);
    if (isLocalPreview()) {
      applyCustom(readPreviewCustom());
      window.addEventListener('storage', (ev) => {
        if (ev.key === CUSTOM_PREVIEW_KEY) applyCustom(readPreviewCustom());
      });
      return Promise.resolve(CUSTOM);
    }
    return fetch('/api/tea-table', { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && typeof j === 'object') applyCustom(j.custom || null);
        return CUSTOM;
      })
      .catch(() => CUSTOM);
  }

  function customFor(charId) {
    if (!CUSTOM || typeof CUSTOM !== 'object') return null;
    const c = CUSTOM[charId];
    return (c && typeof c === 'object') ? c : null;
  }

  function getQuote(char) {
    if (!char) return '';
    const ov = customFor(char.id);
    if (ov && typeof ov.quote === 'string' && ov.quote.trim()) return ov.quote.trim();
    return char.quote || '';
  }

  function getBgm(char) {
    if (!char) return null;
    const ov = customFor(char.id);
    if (ov && typeof ov.bgm === 'string' && ov.bgm.trim()) {
      return {
        src: ov.bgm.trim(),
        title: (typeof ov.bgmTitle === 'string' && ov.bgmTitle.trim()) ? ov.bgmTitle.trim() : (char.name + ' · 专属曲')
      };
    }
    return null;
  }

  /* ---------- 角色茶桌专属 BGM 播放器（平滑淡入淡出 + 自动播放兜底） ---------- */
  const bgm = (function () {
    let audio = null;
    let curSrc = '';
    let curTitle = '';
    let muted = false;
    let playing = false;
    let fadeTimer = 0;
    let pendingGesture = false;
    const listeners = [];
    const TARGET_VOL = 0.42;

    function emit() {
      const st = state();
      listeners.forEach((fn) => { try { fn(st); } catch (e) {} });
    }

    function ensureAudio() {
      if (audio) return audio;
      audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      audio.addEventListener('play', () => { playing = true; emit(); });
      audio.addEventListener('pause', () => { playing = false; emit(); });
      audio.addEventListener('error', () => { playing = false; emit(); });
      return audio;
    }

    function clearFade() {
      if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = 0; }
    }

    function fadeTo(target, ms, done) {
      const a = ensureAudio();
      clearFade();
      const start = Number.isFinite(a.volume) ? a.volume : 0;
      const steps = Math.max(1, Math.round(ms / 30));
      let step = 0;
      fadeTimer = setInterval(() => {
        step++;
        const k = Math.min(1, step / steps);
        try { a.volume = Math.max(0, Math.min(1, start + (target - start) * k)); } catch (e) {}
        if (k >= 1) {
          clearFade();
          if (done) done();
        }
      }, 30);
    }

    function bindGestureRetry() {
      if (pendingGesture) return;
      pendingGesture = true;
      const retry = () => {
        pendingGesture = false;
        document.removeEventListener('pointerdown', retry, true);
        if (!curSrc || muted || !audio) return;
        const p = audio.play();
        if (p && p.then) {
          p.then(() => fadeTo(TARGET_VOL, 520)).catch(() => {});
        }
      };
      document.addEventListener('pointerdown', retry, true);
    }

    function playForChar(char) {
      const info = getBgm(char);
      if (!info || !info.src) {
        stop();
        return state();
      }
      const a = ensureAudio();
      const changed = curSrc !== info.src;
      curSrc = info.src;
      curTitle = info.title;
      if (changed) {
        clearFade();
        try { a.pause(); } catch (e) {}
        a.src = info.src;
        a.currentTime = 0;
        a.volume = 0;
      }
      if (muted) {
        emit();
        return state();
      }
      const p = a.play();
      if (p && p.then) {
        p.then(() => {
          fadeTo(TARGET_VOL, 600);
          emit();
        }).catch(() => {
          playing = false;
          bindGestureRetry();
          emit();
        });
      } else {
        fadeTo(TARGET_VOL, 600);
        emit();
      }
      return state();
    }

    function stop() {
      curSrc = '';
      curTitle = '';
      pendingGesture = false;
      if (!audio) { playing = false; emit(); return; }
      const a = audio;
      fadeTo(0, 320, () => {
        try { a.pause(); } catch (e) {}
        playing = false;
        emit();
      });
      emit();
    }

    function toggle() {
      if (!curSrc) return state();
      const a = ensureAudio();
      if (playing && !muted) {
        muted = true;
        fadeTo(0, 240, () => { try { a.pause(); } catch (e) {} emit(); });
      } else {
        muted = false;
        const p = a.play();
        if (p && p.then) {
          p.then(() => { fadeTo(TARGET_VOL, 420); emit(); }).catch(() => { emit(); });
        } else {
          fadeTo(TARGET_VOL, 420);
        }
      }
      emit();
      return state();
    }

    function state() {
      return { hasBgm: !!curSrc, playing: !!playing && !muted, muted: !!muted, title: curTitle, src: curSrc };
    }

    function onChange(fn) {
      if (typeof fn === 'function') listeners.push(fn);
    }

    return { playForChar, stop, toggle, state, onChange };
  })();

  /* ---------- 独立本地 + 每账号云端 D1 茶印存储（绝不碰 qc_rank） ---------- */
  const SYNC_STATE = { status: 'idle', uid: null, username: '', note: '' };
  let syncListener = null;

  function sanitizeChars(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    CHARS.forEach((c) => {
      const it = raw[c.id];
      if (!it || typeof it !== 'object') return;
      const wins = Math.max(0, Math.min(99999, (it.wins | 0)));
      const losses = Math.max(0, Math.min(99999, (it.losses | 0)));
      const draws = Math.max(0, Math.min(99999, (it.draws | 0)));
      const sealed = !!(it.sealed || wins > 0);
      if (wins || losses || draws || sealed) {
        out[c.id] = { wins, losses, draws, sealed };
      }
    });
    return out;
  }

  function mergeChars(baseRaw, incRaw) {
    const base = sanitizeChars(baseRaw);
    const inc = sanitizeChars(incRaw);
    const merged = {};
    CHARS.forEach((c) => {
      const a = base[c.id] || { wins: 0, losses: 0, draws: 0, sealed: false };
      const b = inc[c.id] || { wins: 0, losses: 0, draws: 0, sealed: false };
      const wins = Math.max(a.wins, b.wins);
      const losses = Math.max(a.losses, b.losses);
      const draws = Math.max(a.draws, b.draws);
      const sealed = !!(a.sealed || b.sealed || wins > 0);
      if (wins || losses || draws || sealed) {
        merged[c.id] = { wins, losses, draws, sealed };
      }
    });
    return merged;
  }

  function hasLocalAhead(mergedRaw, cloudRaw) {
    const m = sanitizeChars(mergedRaw);
    const c = sanitizeChars(cloudRaw);
    return CHARS.some((ch) => {
      const a = m[ch.id] || { wins: 0, losses: 0, draws: 0, sealed: false };
      const b = c[ch.id] || { wins: 0, losses: 0, draws: 0, sealed: false };
      return (a.sealed && !b.sealed) || a.wins > b.wins || a.losses > b.losses || a.draws > b.draws;
    });
  }

  function loadStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (raw && typeof raw === 'object' && raw.chars && typeof raw.chars === 'object') {
        return {
          ownerUid: typeof raw.ownerUid === 'number' ? raw.ownerUid : null,
          ownerName: typeof raw.ownerName === 'string' ? raw.ownerName : '',
          chars: sanitizeChars(raw.chars)
        };
      }
    } catch (e) {}
    return { ownerUid: null, ownerName: '', chars: {} };
  }
  function saveStore(st) {
    try {
      const clean = {
        ownerUid: st && typeof st.ownerUid === 'number' ? st.ownerUid : null,
        ownerName: st && typeof st.ownerName === 'string' ? st.ownerName : '',
        chars: sanitizeChars(st && st.chars)
      };
      localStorage.setItem(STORE_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
  function resetStore() {
    const empty = { ownerUid: null, ownerName: '', chars: {} };
    saveStore(empty);
    return empty;
  }
  function getDevUnlock() {
    try { return localStorage.getItem(DEV_UNLOCK_KEY) === '1'; } catch (e) { return false; }
  }
  function setDevUnlock(on) {
    try { localStorage.setItem(DEV_UNLOCK_KEY, on ? '1' : '0'); } catch (e) {}
  }

  function syncState() {
    return Object.assign({}, SYNC_STATE);
  }

  function notifySync() {
    if (typeof syncListener === 'function') {
      try { syncListener(syncState()); } catch (e) {}
    }
  }

  async function pushCloud(charsObj, onDone) {
    if (typeof onDone === 'function') syncListener = onDone;
    try {
      const r = await fetch('/api/tea-table/progress', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chars: sanitizeChars(charsObj) })
      });
      if (r.status === 401) {
        SYNC_STATE.status = 'guest';
        SYNC_STATE.uid = null;
        SYNC_STATE.username = '';
        notifySync();
        return false;
      }
      if (!r.ok) {
        SYNC_STATE.status = 'offline';
        notifySync();
        return false;
      }
      const j = await r.json();
      if (j && j.ok) {
        const uid = j.user && typeof j.user.id === 'number' ? j.user.id : SYNC_STATE.uid;
        const uname = (j.user && j.user.username) || SYNC_STATE.username || '';
        const merged = mergeChars(j.chars, charsObj);
        saveStore({ ownerUid: uid, ownerName: uname, chars: merged });
        SYNC_STATE.status = 'online';
        SYNC_STATE.uid = uid;
        SYNC_STATE.username = uname;
        notifySync();
        return true;
      }
    } catch (e) {
      SYNC_STATE.status = 'offline';
      notifySync();
    }
    return false;
  }

  async function syncCloud(onUpdated) {
    if (typeof onUpdated === 'function') syncListener = onUpdated;
    SYNC_STATE.status = 'syncing';
    notifySync();
    try {
      const r = await fetch('/api/tea-table/progress', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (r.status === 401) {
        SYNC_STATE.status = 'guest';
        SYNC_STATE.uid = null;
        SYNC_STATE.username = '';
        notifySync();
        return syncState();
      }
      if (!r.ok) {
        SYNC_STATE.status = 'offline';
        notifySync();
        return syncState();
      }
      const j = await r.json();
      if (!j || !j.ok) {
        SYNC_STATE.status = 'offline';
        notifySync();
        return syncState();
      }
      const cloudUid = j.user && typeof j.user.id === 'number' ? j.user.id : null;
      const cloudName = (j.user && j.user.username) || '';
      const cloudChars = sanitizeChars(j.chars);
      const local = loadStore();

      // 跨账号保护：同一设备切换了不同登录账号时，直接采用新账号云端茶印，不串号；
      // 同账号或首次由旧版无 ownerUid 的本机存档升级时，双向取并集（老玩家电脑端已有茶印零丢失并自动上云！）
      const isDifferentUser = (local.ownerUid != null && cloudUid != null && local.ownerUid !== cloudUid);
      const merged = isDifferentUser ? cloudChars : mergeChars(cloudChars, local.chars);
      saveStore({ ownerUid: cloudUid, ownerName: cloudName, chars: merged });

      SYNC_STATE.status = 'online';
      SYNC_STATE.uid = cloudUid;
      SYNC_STATE.username = cloudName;
      notifySync();

      if (!isDifferentUser && hasLocalAhead(merged, cloudChars)) {
        await pushCloud(merged, syncListener);
      }
      return syncState();
    } catch (e) {
      SYNC_STATE.status = 'offline';
      notifySync();
      return syncState();
    }
  }

  function recordOf(st, id) {
    const r = (st && st.chars && st.chars[id]) || null;
    return { wins: (r && r.wins) | 0, losses: (r && r.losses) | 0, draws: (r && r.draws) | 0, sealed: !!(r && r.sealed) };
  }

  function regularSealCount(st) {
    const store = st || loadStore();
    return REGULAR_IDS.filter((id) => recordOf(store, id).sealed).length;
  }

  function totalSealCount(st) {
    const store = st || loadStore();
    return CHARS.filter((c) => recordOf(store, c.id).sealed).length;
  }

  function isBossUnlocked(st) {
    if (getDevUnlock()) return true;
    return regularSealCount(st) >= REGULAR_IDS.length;
  }

  function isUnlocked(charId, st) {
    const c = BY_ID[charId];
    if (!c) return false;
    return c.hiddenBoss ? isBossUnlocked(st) : true;
  }

  /* ---------- 记录茶桌战果与茶印解锁（绝不碰经典段位） ---------- */
  function recordResult(charId, winner) {
    const st = loadStore();
    const wasBossOpen = isBossUnlocked(st);
    const prev = recordOf(st, charId);
    let isFirstSeal = false;
    if (winner === 'me') {
      prev.wins++;
      if (!prev.sealed) {
        prev.sealed = true;
        isFirstSeal = true;
      }
    } else if (winner === 'ai') {
      prev.losses++;
    } else {
      prev.draws++;
    }
    st.chars[charId] = prev;
    if (SYNC_STATE.uid != null) {
      st.ownerUid = SYNC_STATE.uid;
      st.ownerName = SYNC_STATE.username || st.ownerName || '';
    }
    saveStore(st);
    if (SYNC_STATE.status !== 'guest') {
      pushCloud(st.chars, syncListener);
    }
    const regCount = regularSealCount(st);
    const bossJustUnlocked = !wasBossOpen && regCount >= REGULAR_IDS.length;
    return {
      rec: prev,
      isFirstSeal,
      bossJustUnlocked,
      regularSeals: regCount,
      totalSeals: totalSealCount(st)
    };
  }

  /* ---------- 32 张牌池严格守恒交换：保证角色初始手牌必带本命彩卡 ---------- */
  function ensureSignatureCard(g, suitType) {
    if (!g || !suitType) return false;
    const targetId = suitType + '|彩|1';
    if (g.ai.hand.some((c) => c && c.id === targetId)) return true;

    const aiSpecIdx = [];
    g.ai.hand.forEach((c, i) => { if (c && !c.blank) aiSpecIdx.push(i); });
    if (!aiSpecIdx.length) return false;
    const swapIdx = aiSpecIdx[Math.floor(g.rng() * aiSpecIdx.length)];
    const displaced = g.ai.hand[swapIdx];

    const dIdx = g.deck.findIndex((c) => c && c.id === targetId);
    if (dIdx >= 0) {
      const sig = g.deck.splice(dIdx, 1)[0];
      g.ai.hand[swapIdx] = sig;
      g.deck.splice(Math.floor(g.rng() * (g.deck.length + 1)), 0, displaced);
      return true;
    }

    const mIdx = g.me.hand.findIndex((c) => c && c.id === targetId);
    if (mIdx >= 0) {
      const sig = g.me.hand[mIdx];
      const deckCais = [];
      g.deck.forEach((c, i) => { if (c && !c.blank && c.q === '彩' && c.id !== targetId) deckCais.push(i); });
      if (deckCais.length) {
        const pickDeckIdx = deckCais[Math.floor(g.rng() * deckCais.length)];
        const comp = g.deck.splice(pickDeckIdx, 1)[0];
        g.me.hand[mIdx] = comp;
        g.ai.hand[swapIdx] = sig;
        g.deck.splice(Math.floor(g.rng() * (g.deck.length + 1)), 0, displaced);
      } else {
        let bestAiIdx = aiSpecIdx[0];
        for (const idx of aiSpecIdx) {
          if (g.ai.hand[idx].pts > g.ai.hand[bestAiIdx].pts) bestAiIdx = idx;
        }
        g.me.hand[mIdx] = g.ai.hand[bestAiIdx];
        g.ai.hand[bestAiIdx] = sig;
      }
      return true;
    }

    return false;
  }

  /* ---------- 高维全知反制 AI（仅「神秘鲸鱼女子」专属：先观测玩家本轮盖牌与真实手牌，再解算最优反制） ---------- */
  function evalExactOutcome(g, selfHand, oppHand, mine, theirs) {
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
    let looted = [], lost = [];
    if (res === 'win') {
      looted = specOf(theirs).filter((c) => c !== oKeep);
      sF = sF.concat(mine, looted);
      if (oKeep) oF.push(oKeep);
      oF = oF.concat(theirs.filter((c) => c.blank));
    } else if (res === 'lose') {
      lost = specOf(mine).filter((c) => c !== sKeep);
      oF = oF.concat(theirs, lost);
      if (sKeep) sF.push(sKeep);
      sF = sF.concat(mine.filter((c) => c.blank));
    } else {
      sF = sF.concat(mine);
      oF = oF.concat(theirs);
    }

    const cdMap = new Map();
    for (const c of mine) if (!c.blank) cdMap.set(c, Math.max(0, (cdFix.has(c) ? cdFix.get(c) : c.cdL) - cutS));
    for (const c of theirs) if (!c.blank) cdMap.set(c, Math.max(0, (cdFix.has(c) ? cdFix.get(c) : c.cdL) - cutO));
    const cdAt = (c) => {
      if (cdMap.has(c)) { const L = cdMap.get(c); return L > 0 ? R + L : -1; }
      return c.cdUntil === undefined ? -1 : c.cdUntil;
    };

    // 若触发 ☂ 泉雨洗牌：双方全部特殊牌重抽且冷却清零
    let deal = g.dealUntil;
    if (umb) deal = Math.max(deal, R + 5);

    const sunN = (play, hand, blocked) => {
      let n = blocked ? 0 : (hasCai(play, '☀️') ? 1 : 0);
      const s = hand.find((c) => isCai(c) && c.type === '☀️' && play.indexOf(c) < 0);
      if (s && cdAt(s) >= R) n += play.filter((c) => !c.blank && !isCai(c) && c.type === '☀️').length;
      return n;
    };
    const sD = umb ? 0 : Math.min(g.deck.length, sunN(mine, sF, sealedSelf));
    const oD = umb ? 0 : Math.min(Math.max(0, g.deck.length - sD), sunN(theirs, oF, sealedOpp));

    // 模拟 🌙 月亮弃牌（己方对玩家、玩家对己方）
    let sSpecs = specOf(sF).slice();
    let oSpecs = specOf(oF).slice();
    const sMoon = !umb && !sealedSelf && hasCai(mine, '🌙');
    const oMoon = !umb && !sealedOpp && hasCai(theirs, '🌙');

    // 模拟玩家被月亮弃掉对己方威胁最小的 1 张（保守假设玩家会弃最低点/在冷却中的牌）
    if (sMoon && oSpecs.length > 0) {
      oSpecs.sort((a, b) => ((cdAt(a) >= R + 1 ? 0 : 1) - (cdAt(b) >= R + 1 ? 0 : 1)) || (a.pts - b.pts));
      oSpecs.shift();
    }
    if (oMoon && sSpecs.length > 0) {
      sSpecs.sort((a, b) => (a.pts - b.pts));
      sSpecs.shift();
    }

    // 超出 9 张上限自动弃置最低点
    if (sSpecs.length + sD > CONF.cap) {
      sSpecs.sort((a, b) => a.pts - b.pts);
      const trim = Math.min(sSpecs.length, sSpecs.length + sD - CONF.cap);
      sSpecs.splice(0, trim);
    }
    if (oSpecs.length + oD > CONF.cap) {
      oSpecs.sort((a, b) => a.pts - b.pts);
      const trim = Math.min(oSpecs.length, oSpecs.length + oD - CONF.cap);
      oSpecs.splice(0, trim);
    }

    const sSpecN = Math.min(CONF.cap, sSpecs.length + sD);
    const oSpecN = Math.min(CONF.cap, oSpecs.length + oD);

    // 精确核算下回合（R+1）双方可出特殊牌集合与火力上限
    const deckLeftAfter = Math.max(0, g.deck.length - sD - oD);
    const nextDealDraw = ((R + 1) <= deal && deckLeftAfter > 0) ? 1 : 0;
    const sNextReady = umb ? sSpecs : sSpecs.filter((c) => cdAt(c) < R + 1);
    const oNextReady = umb ? oSpecs : oSpecs.filter((c) => cdAt(c) < R + 1);

    const sPl = Math.min(CONF.cap, sNextReady.length + sD + nextDealDraw);
    const oPl = Math.min(CONF.cap, oNextReady.length + oD + (nextDealDraw && deckLeftAfter >= 2 ? 1 : 0));

    // 月亮即死判负校验（结算层⑩，在抽牌之前生效！）
    const sMoonKill = sMoon && (oSpecs.length === 0 || (!umb && oNextReady.length === 0 && oD === 0 && !nextDealDraw));
    const oMoonKill = oMoon && (sSpecs.length === 0 || (!umb && sNextReady.length === 0 && sD === 0 && !nextDealDraw));

    // 1) 即时必胜 / 必败裁决
    if (sMoonKill || oSpecN === 0) return 1e6 - sumPts(mine);
    if (oMoonKill || sSpecN === 0) return -1e6;
    if (oPl === 0 && sPl > 0) return 9e5 - sumPts(mine);
    if (sPl === 0 && oPl > 0) return -9e5;
    if (oPl === 0 && sPl === 0) return 0;

    // 2) 若触发 ☂ 泉雨重洗：仅在劣势（牌数落后或手牌质量大幅落后）时有正收益，领先时严禁自毁优势！
    if (umb) {
      const curDiff = specOf(selfHand).length - specOf(oppHand).length;
      const curPtsDiff = sumPts(specOf(selfHand)) - sumPts(specOf(oppHand));
      const curCaiDiff = specOf(selfHand).filter(isCai).length - specOf(oppHand).filter(isCai).length;
      let washVal = 11.5 * curDiff; // 重洗保留张数差，拉平质量差
      if (curPtsDiff < -2 || curCaiDiff <= -1) washVal += (-curPtsDiff) * 2.2 + (-curCaiDiff) * 4.5 + 8;
      else if (curDiff >= 1 || curPtsDiff >= 2) washVal -= 18;
      return washVal;
    }

    // 3) 精确评估局面质量、下回合先手压制与资源效率
    const sPts = sumPts(sSpecs) + sD * 1.75;
    const oPts = sumPts(oSpecs) + oD * 1.75;
    const sCai = sSpecs.filter(isCai).length + sD * 0.25;
    const oCai = oSpecs.filter(isCai).length + oD * 0.25;

    const max2Of = (readyList, extraDraws) => {
      const pts = readyList.map((c) => c.pts);
      for (let i = 0; i < extraDraws; i++) pts.push(1.75);
      pts.push(0); // 常驻空白保底
      pts.sort((a, b) => b - a);
      let top = (pts[0] || 0) + (pts[1] || 0);
      if (readyList.some((c) => isCai(c) && c.type === '☘️') && readyList.filter(isCai).length >= 2) top += 1;
      return top;
    };
    const sMax2 = max2Of(sNextReady, sD + nextDealDraw);
    const oMax2 = max2Of(oNextReady, oD + nextDealDraw);

    let score = 0;
    // 核心牌差（绝对胜负根本）
    score += 13.5 * (sSpecN - oSpecN);
    // 手牌总点数与彩卡控制权（高维碾压质量差）
    score += 2.6 * (sPts - oPts);
    score += 3.4 * (sCai - oCai);
    // 下回合可用牌数 & 火力压制（精准拿捏冷却节奏，逼入锁死绝境）
    score += 1.9 * (sPl - oPl);
    score += 1.15 * (sMax2 - oMax2);
    if (oPl === 1) score += 16; // 强力压制对手至下回合仅剩 1 张可出特殊牌
    if (sPl === 1) score -= 18;

    // 偷走对手高价值牌（金/彩）的额外奖励 & 保护己方核心彩卡的惩罚
    for (const c of looted) score += (c.q === '彩' ? 4.2 : c.q === '金' ? 1.8 : 0.4);
    for (const c of lost) score -= (c.q === '彩' ? 5.2 : c.q === '金' ? 2.1 : 0.5);

    // 经济最优原则（杜绝高射炮打蚊子）：赢局尽量花最小点数与最短冷却赢下
    const spentCd = mine.reduce((acc, c) => acc + (c.blank ? 0 : (cdMap.has(c) ? cdMap.get(c) : c.cdL)), 0);
    if (res === 'win') {
      const overkill = Math.max(0, (sP - oP) - 1);
      score -= overkill * 1.15;
      score -= spentCd * 0.95;
    } else if (res === 'tie') {
      // 若用低成本（如 🌈 化险）逼平对手大牌，赚足对手冷却与点数
      const oppSpentCd = theirs.reduce((acc, c) => acc + (c.blank ? 0 : (cdMap.has(c) ? cdMap.get(c) : c.cdL)), 0);
      score += (oppSpentCd - spentCd) * 1.35 + (rawO - rawS) * 0.6;
    } else {
      // 无法赢下时（例如对手砸双彩核爆）：优先保牌止损（☕️+空 零损或 普+空 最小代价）
      if (lost.length === 0) score += 6.5;
      score -= spentCd * 0.7;
    }

    // 下回合反制底牌留存奖励（手里随时留有可出 🌈 / 🐋 / ☕️ / 🌙 维持压迫力）
    if (sNextReady.some((c) => isCai(c) && (c.type === '🌈' || c.type === '🐋' || c.type === '☕️'))) score += 2.2;
    if (sNextReady.some((c) => isCai(c) && c.type === '🌙') && oPl <= 3) score += 3.5;

    // 若有高价值 ☀️ 普/金 在冷却余晖期，额外鼓励滚雪球
    if (sD > 0) score += 1.6 * sD;

    // 2-ply 微型展望：若玩家下回合只剩强核爆或极少牌，检查自己下回合是否存在完美应对牌
    if (sNextReady.length >= 2 && oNextReady.length >= 1) {
      const oTop1 = Math.max(0, ...oNextReady.map((c) => c.pts));
      const sTop1 = Math.max(0, ...sNextReady.map((c) => c.pts));
      if (sTop1 >= oTop1) score += 0.9;
    }

    return score;
  }

  function omniscientPick(g, char, playerPlay, playerFullHand) {
    if (!g || !playerPlay || playerPlay.length < 2) return null;
    const R = g.round;
    const idx = playIdx(g.ai.hand, R);
    if (idx.length < 2) return [];
    const oppHand = (playerFullHand && playerFullHand.length) ? playerFullHand : g.me.hand.concat(playerPlay);
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < idx.length; i++) {
      for (let j = i + 1; j < idx.length; j++) {
        const pair = [idx[i], idx[j]];
        const myPlay = [g.ai.hand[pair[0]], g.ai.hand[pair[1]]];
        const sc = evalExactOutcome(g, g.ai.hand, oppHand, myPlay, playerPlay);
        if (sc > bestScore) {
          bestScore = sc;
          best = pair;
        }
      }
    }
    return best;
  }

  /* ---------- 台词抽取（优先读取店长后台自定义台词，留空回退默认） ---------- */
  const lastLineMap = Object.create(null);
  function pickLine(char, kind) {
    if (!char || !char.lines) return '';
    const ov = customFor(char.id);
    let src = null;
    if (ov && ov.lines && ov.lines[kind] != null) {
      const customSlot = ov.lines[kind];
      if (Array.isArray(customSlot)) {
        const cleaned = customSlot.map((x) => String(x || '').trim()).filter(Boolean);
        if (cleaned.length) src = cleaned;
      } else if (typeof customSlot === 'string' && customSlot.trim()) {
        src = customSlot.trim();
      }
    }
    if (!src) src = char.lines[kind];
    if (!src) return '';
    if (typeof src === 'string') return src;
    if (!Array.isArray(src) || !src.length) return '';
    if (src.length === 1) return src[0];
    const key = char.id + ':' + kind;
    const prev = lastLineMap[key];
    const pool = src.filter((x) => x !== prev);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || src[0];
    lastLineMap[key] = chosen;
    return chosen;
  }

  /* ---------- 渲染「星愿茶话厅」选座大厅 ---------- */
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function renderSalonHtml(opts) {
    const st = loadStore();
    const regCount = regularSealCount(st);
    const bossOpen = isBossUnlocked(st);
    const bossSealed = recordOf(st, 'NanaNo').sealed;
    const devUnlock = getDevUnlock();
    const activeId = (opts && opts.activeId) || '';

    /* 咖啡馆茶印：8 枚对应各角色矢量 logo，已击败点亮专属印色 */
    const sealPipsHtml = CHARS.map((c) => {
      const rec = recordOf(st, c.id);
      const isBoss = !!c.hiddenBoss;
      const locked = isBoss && !bossOpen;
      const cls = 'ts-pip s-' + c.suitKey
        + (rec.sealed ? ' is-sealed' : '')
        + (isBoss ? ' is-boss' : '')
        + (locked ? ' is-locked' : '');
      const ico = window.CardArt ? window.CardArt.miniIconSvg(c.suit) : '';
      return '<span class="' + cls + '" style="--c-acc:' + c.accent + '" title="'
        + escHtml(locked ? '集齐 7 枚茶印后显现' : c.name + (rec.sealed ? ' · 已获茶印' : ' · 待切磋'))
        + '">' + ico + '</span>';
    }).join('');

    const cardsHtml = CHARS.map((c) => {
      const rec = recordOf(st, c.id);
      const locked = !!c.hiddenBoss && !bossOpen;
      const isCurrent = activeId && activeId === c.id;
      const skillName = (typeof SKILL !== 'undefined' && SKILL[c.suit]) ? SKILL[c.suit] : '';
      const starsHtml = '★'.repeat(c.stars) + '<span class="ts-star-dim">' + '★'.repeat(Math.max(0, 5 - c.stars)) + '</span>';
      const quoteText = getQuote(c);

      if (locked) {
        return '<article class="ts-card is-locked is-boss" data-char="' + c.id + '">'
          + '<div class="ts-card-top">'
          + '<span class="ts-arcana">0 · THE CETUS</span>'
          + '<span class="ts-seal-badge is-lock">封印</span>'
          + '</div>'
          + '<div class="ts-portrait-row">'
          + '<div class="ts-medallion s-whale is-locked" aria-hidden="true">'
          + (window.CardArt ? window.CardArt.cardEmblemSvg('🐋', '彩') : '')
          + '</div>'
          + '<div class="ts-id-block">'
          + '<h3>' + escHtml(c.name) + '</h3>'
          + '<span class="ts-role-sub">' + escHtml(c.title) + '</span>'
          + '<span class="ts-stars" aria-label="终幕难度">' + starsHtml + '</span>'
          + '</div>'
          + '</div>'
          + '<p class="ts-lock-hint">集齐其余 7 位咖啡馆茶客的通关茶印后，这张靠海暗座才会向你敞开。</p>'
          + '<div class="ts-lock-bar"><span style="width:' + Math.round((regCount / 7) * 100) + '%"></span></div>'
          + '<div class="ts-card-foot">'
          + '<span class="ts-record">已集茶印 ' + regCount + ' / 7</span>'
          + '<span class="ts-cta is-disabled">待解锁</span>'
          + '</div>'
          + '</article>';
      }

      const statText = (rec.wins + rec.losses + rec.draws) > 0
        ? (rec.wins + ' 胜 ' + rec.losses + ' 负' + (rec.draws ? ' ' + rec.draws + ' 平' : ''))
        : '尚未对弈';

      const sealBadgeInner = rec.sealed
        ? ((window.CardArt ? window.CardArt.miniIconSvg(c.suit) : '') + '<span>已印</span>')
        : '未印';

      return '<button type="button" class="ts-card'
        + (c.hiddenBoss ? ' is-boss' : '')
        + (rec.sealed ? ' is-sealed' : '')
        + (isCurrent ? ' is-active' : '')
        + '" data-char="' + c.id + '" style="--c-acc:' + c.accent + '">'
        + '<div class="ts-card-top">'
        + '<span class="ts-arcana">' + escHtml(c.roman + ' · ' + c.en) + '</span>'
        + '<span class="ts-seal-badge' + (rec.sealed ? ' on' : '') + '">' + sealBadgeInner + '</span>'
        + '</div>'
        + '<div class="ts-portrait-row">'
        + '<div class="ts-medallion s-' + c.suitKey + '" aria-hidden="true">'
        + (window.CardArt ? window.CardArt.cardEmblemSvg(c.suit, '彩') : '')
        + '</div>'
        + '<div class="ts-id-block">'
        + '<h3>' + escHtml(c.name) + '</h3>'
        + '<span class="ts-role-sub">' + escHtml(c.title) + '</span>'
        + '<span class="ts-stars" title="对弈强度">' + starsHtml + '</span>'
        + '</div>'
        + '</div>'
        + '<p class="ts-quote">「' + escHtml(quoteText) + '」</p>'
        + '<div class="ts-sig-box">'
        + '<span class="ts-sig-lbl">开局必携</span>'
        + (window.CardArt ? window.CardArt.chipHtml(c.suit, '彩', 3) : '')
        + '<span class="ts-sig-skill">' + escHtml(skillName) + '</span>'
        + '</div>'
        + (c.eclipse ? '<div class="ts-eclipse-note">◈ 深渊日蚀 · 已知手牌与冷却将不可观测</div>' : '')
        + '<div class="ts-card-foot">'
        + '<span class="ts-record">' + escHtml(statText) + '</span>'
        + '<span class="ts-cta">' + (c.eclipse ? '步入日蚀 →' : '入座对弈 →') + '</span>'
        + '</div>'
        + '</button>';
    }).join('');

    const syncPillHtml = (() => {
      if (SYNC_STATE.status === 'online') {
        return '<span class="ts-sync-pill is-online"><i aria-hidden="true"></i>云端茶印已同步'
          + (SYNC_STATE.username ? (' · ' + escHtml(SYNC_STATE.username)) : '') + '</span>';
      }
      if (SYNC_STATE.status === 'syncing') {
        return '<span class="ts-sync-pill is-syncing"><i aria-hidden="true"></i>正在同步云端茶印…</span>';
      }
      if (SYNC_STATE.status === 'offline') {
        return '<span class="ts-sync-pill is-offline"><i aria-hidden="true"></i>本机存档 · 连网后自动合并云端</span>';
      }
      return '<span class="ts-sync-pill is-guest"><i aria-hidden="true"></i>本机存档 · 登录账号即可跨设备同步茶印</span>';
    })();

    return '<div class="ts-header">'
      + '<div class="ts-head-left">'
      + '<span class="ts-kicker">DAYDREAM TEA SALON</span>'
      + '<h2>星愿茶话厅</h2>'
      + syncPillHtml
      + '</div>'
      + '<div class="ts-head-right">'
      + '<div class="ts-seal-rack">'
      + '<div class="ts-rack-meta">'
      + '<span>咖啡馆茶印</span>'
      + '<b>' + (bossSealed ? '8 / 8 · 全座圆满' : (regCount + ' / 7' + (bossOpen ? ' · 秘座已启' : ''))) + '</b>'
      + '</div>'
      + '<div class="ts-pips">' + sealPipsHtml + '</div>'
      + '</div>'
      + '<div class="ts-dev-tools dev-only">'
      + '<button type="button" class="dc-link-btn" id="teaDevUnlockBtn">' + (devUnlock ? '关闭终战预览解锁' : '预览解锁第 8 位秘座') + '</button>'
      + '<button type="button" class="dc-link-btn" id="teaDevResetBtn">重置茶印</button>'
      + '</div>'
      + '</div>'
      + '</div>'
      + '<div class="ts-grid">' + cardsHtml + '</div>';
  }

  return {
    CHARS,
    REGULAR_IDS,
    CUSTOM_PREVIEW_KEY,
    getChar,
    initCustom,
    applyCustom,
    customFor,
    getQuote,
    getBgm,
    bgm,
    loadStore,
    saveStore,
    resetStore,
    syncCloud,
    pushCloud,
    syncState,
    recordOf,
    regularSealCount,
    totalSealCount,
    isBossUnlocked,
    isUnlocked,
    getDevUnlock,
    setDevUnlock,
    recordResult,
    ensureSignatureCard,
    omniscientPick,
    pickLine,
    renderSalonHtml
  };
})();
