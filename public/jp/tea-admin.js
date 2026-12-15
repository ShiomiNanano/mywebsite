/* ============================================================================
   白日梦咖啡馆 · 店长后台「星愿茶话厅（角色茶桌）」编排器 (tea-admin.js)
   ----------------------------------------------------------------------------
   · 支持为 8 位幻梦牌茶客逐一配置：
     1. 专属入座背景音乐（从八音盒曲库直选或填入音频链接，支持后台即时试听）
     2. 角色卡片描述语（星愿茶话厅卡片展示的引号文字）
     3. 6 组局内角色台词（开局问候 / 发动本命彩卡 / 赢下回合 / 输掉回合 / 角色获胜 / 角色惜败）
   · 预览模式自动写入同源 localStorage (qc_tea_custom_v1)，与星愿茶话厅实时双向联动；
     正式站通过 onSave / onReset 回调写入 D1 云端配置。
   ============================================================================ */
window.TeaTableAdmin = (function () {
  'use strict';

  const PREVIEW_KEY = 'qc_tea_custom_v1';

  const ICONS = {
    '☕️': '<path d="M3.2 7.5H12.5C12.2 12 10.6 13.8 7.8 13.8C5 13.8 3.5 12 3.2 7.5Z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.3 8.5C15 8.5 15 11.8 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M6.2 5.2C5.6 4 7 3.4 6.4 2.2M9.2 5.2C8.6 4 10 3.4 9.4 2.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
    '☘️': '<g transform="translate(9,8.8)"><circle cx="0" cy="-3.4" r="2.7" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.25"/><circle cx="-3.1" cy="1.8" r="2.7" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.25"/><circle cx="3.1" cy="1.8" r="2.7" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.25"/><path d="M0 2.5C0 5.2-.8 7-2.2 8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></g>',
    '༄': '<path d="M2.5 11.5C5.5 8.8 8 10.6 10.2 11.8C12.5 13 15.2 12.2 16 9.5C16.4 8 15 6.8 13.7 7.6C12.7 8.2 13 9.4 14 9.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M4 6.5C6.5 4.5 9.8 4.8 11.5 6.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>',
    '☀️': '<circle cx="9" cy="9" r="3.6" fill="currentColor"/><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><line x1="9" y1="2" x2="9" y2="3.8"/><line x1="9" y1="14.2" x2="9" y2="16"/><line x1="2" y1="9" x2="3.8" y2="9"/><line x1="14.2" y1="9" x2="16" y2="9"/><line x1="4" y1="4" x2="5.3" y2="5.3"/><line x1="12.7" y1="12.7" x2="14" y2="14"/><line x1="14" y1="4" x2="12.7" y2="5.3"/><line x1="5.3" y1="12.7" x2="4" y2="14"/></g>',
    '☂': '<path d="M2.5 9.8Q9 2.5 15.5 9.8Q13 8.6 11.2 9.8Q9 8.6 6.8 9.8Q5 8.6 2.5 9.8Z" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M9 4.5V14.2C9 15.5 7.2 15.5 7.2 14.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
    '🌈': '<path d="M2.2 13A6.8 6.8 0 0 1 15.8 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M4.6 13A4.4 4.4 0 0 1 13.4 13" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" opacity=".72"/><path d="M7 13A2 2 0 0 1 11 13" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".46"/>',
    '🌙': '<path d="M11.8 3.2A6.2 6.2 0 1 0 13.6 13.8A4.8 4.8 0 1 1 11.8 3.2Z" fill="currentColor"/>',
    '🐋': '<path d="M2 10.5C2 6.8 5.5 4.8 9.8 5.3C12.3 5.6 13.7 7 14.3 8.5C15.5 7.3 16.4 6.2 16.9 5.3C17 7.1 16 8.8 14.9 9.5C16 10.3 16.8 11.4 16.5 12.6C15.3 12 14.2 11.2 13.3 10.4C11.5 12 8.4 12.8 5.2 12.5C3.1 12.3 2 11.6 2 10.5Z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><circle cx="6.2" cy="8.2" r="1" fill="currentColor"/>',
  };

  const DEFAULTS = [
    {
      id: 'yuu', name: '神代桐悠', title: '白日梦咖啡馆店长', suit: '☕️', suitName: '温杯·彩3', accent: '#c57a34',
      quote: '温和的心并非易碎之物，坐下来喝杯热咖啡再落牌吧。',
      lines: {
        open: ['手冲刚好萃取完。不用紧张，按你的节奏来就行。', '欢迎入座。趁咖啡还温着，我们先切磋一局吧。'],
        sig: ['这杯特调，我还是先留在手边吧。', '白日梦特调——只要留有余地，就总能重新站起。'],
        winRound: ['步子放慢一点，局势就会慢慢清晰起来。', '承让了，这一手刚好卡在舒服的节奏上。', '稳住手牌，比一时的点数更重要呢。'],
        loseRound: ['嗯，这手算得很准。看来不能只顾着防守了。', '好果断的出牌，这一回合是我大意了。', '没关系，手牌的余量还够慢慢周旋。'],
        victory: '承让了。要续一杯热的吗？随时都可以再来一局。',
        defeat: '漂亮的一局。这枚茶印请收下，今天的咖啡算我请客吧。'
      }
    },
    {
      id: 'Aoba', name: '朝仓青葉', title: '寻光的三叶草', suit: '☘️', suitName: '幸叶·彩3', accent: '#469054',
      quote: '为何寻觅四叶草祈求好运？我们本身，已然足够！',
      lines: {
        open: ['好耶！来堂堂正正碰一局吧，我可不会留手哦！', '牌洗好啦——今天就让你见识一下我的最新爆点！'],
        sig: ['最新爆点！！这一手 7 点全力冲锋，接得住吗？', '双彩齐出！好运不用到处找，就在我手里！'],
        winRound: ['嘿嘿，趁热打铁，气势彻底在我这边啦！', '正中红心！我就喜欢这么干脆利落的对撞！', '拿下！你的这两张牌我就先借走啦～'],
        loseRound: ['哇，被你反将一军了……下一回合一定赢回来！', '唔，这手点数居然比我还大！越来越燃起来了！', '好厉害！那我也得拿出真本事才行！'],
        victory: '哈哈，大获全胜！手气正旺，要不要再来拼一把？',
        defeat: '输给你啦——真痛快！这枚幸叶茶印归你，下次我还会更强哦！'
      }
    },
    {
      id: 'Inori', name: '白波伊祈', title: '蒙福的海畔清风', suit: '༄', suitName: '惠风·彩3', accent: '#2c938c',
      quote: '蒙福的风啊，吹散悲苦吧，也原谅它小小的恶作剧。',
      lines: {
        open: ['海风吹进来啦～小心手里的点数被风吹跑哦？', '风铃响了呢。来轻松打一局吧，别眨眼哟♪'],
        sig: ['微风中的小憩——悄悄借走你一点点数，原谅风的小恶作剧吧♪', '呼～点数被吹轻了一点哦，没想到吧？'],
        winRound: ['刚刚好高出一点点呢，风向站在我这边～', '轻飘飘地赢下啦，省了不少力气呢♪', '风绕了个弯，把你的牌吹过来咯。'],
        loseRound: ['哎呀，这阵风好像吹歪了……换个角度试试。', '被你看穿啦？真是不好糊弄呢。', '唔，点数有点沉，看来得借一阵更大的风。'],
        victory: '微风小憩，轻松拿下！待会儿风起时再陪我玩一局嘛♪',
        defeat: '居然连风都被你捉住了！真厉害，这枚惠风茶印送给你啦♪'
      }
    },
    {
      id: 'Noah', name: '桐谷诺艾', title: '不息的晨曦行者', suit: '☀️', suitName: '朝晖·彩3', accent: '#cf5a48',
      quote: '它从不疲倦，也不停歇。所以，我要像太阳一样继续前行。',
      lines: {
        open: ['不管是顺风还是逆风，我都会一步步把牌局走完。请指教。', '晨光正好。只要不断向前，牌堆里总会有回应我们的牌。'],
        sig: ['我仍会向前——只要余晖还在，步履就不会停下！', '新的一张牌入手了。积少成多，胜利就在前方。'],
        winRound: ['手牌又厚实了一分。稳步推进，决不松懈。', '一步一个脚印，优势正在慢慢累积起来。', '太阳从不急躁，只需要坚持走下去。'],
        loseRound: ['这一回合丢了牌，但我还能继续补牌追回来。', '好凌厉的攻势……不过，我不会在这里停步。', '一次受挫不算什么，调整呼吸，继续下一手。'],
        victory: '谢谢指教。每一步耐心的积累，最后都会照亮终点。',
        defeat: '你走得比我更稳、更远……这枚朝晖茶印属于你，下次我会走得更远。'
      }
    },
    {
      id: 'Kaede', name: '冷泉朔枫', title: '沉静的雨幕守望者', suit: '☂', suitName: '泉雨·彩3', accent: '#3b6ec4',
      quote: '随泉涌起，奔赴大海……且听这一场洗尽喧嚣的细雨。',
      lines: {
        open: ['雨声刚好盖住喧嚣。请落牌吧，我会静静接招。', '茶温微凉，正是适合静心对弈的时候。'],
        sig: ['无染之泉——把这一局的尘埃，全部洗净重来吧。', '细雨覆盘。之前的算计，就让泉水一并带走。'],
        winRound: ['潮水已回流。现在的节奏，归我掌控。', '波澜不惊，这一手便足够了。', '你出手太急，反而露出了破绽。'],
        loseRound: ['无妨。泉水汇海之前，从不计较一时的得失。', '干净利落的判断。看来雨势还需要再密一点。', '这一手我收下了……接下来，局势该换个流向了。'],
        victory: '雨停了。这一局的棋路，我已悉数记下。',
        defeat: '你的决断比泉水更澄澈……甘拜下风，这枚泉雨茶印请收下。'
      }
    },
    {
      id: 'Akine', name: '羽生曉音', title: '追逐虹光的鸢尾', suit: '🌈', suitName: '虹尾·彩3', accent: '#b85074',
      quote: '采撷一朵鸢尾花吧——如虹般一瞬交错的博弈，才最迷人。',
      lines: {
        open: ['让我猜猜看，你这一手藏着哪张王牌呢？', '牌桌就像折射光线的棱镜，越是真假难辨，越让人心跳加速呢。'],
        sig: ['牵起晴空的手——你这波猛攻，我就笑着化成平局啦。', '哎呀，点数虽然输了，但结局可由我改写哦♪'],
        winRound: ['猜中你的心思了呢，差了一步真是可惜哦。', '你的眼神刚才微微动了一下——我就知道你出了小牌。', '轻巧收下！心理战的滋味，还不错吧？'],
        loseRound: ['哎呀，竟然被你反骗到了？越来越有意思了。', '漂亮的虚晃一枪，差点就被你完全牵着鼻子走了呢。', '唔，这一手藏得真深……下次我可不会再上当了。'],
        victory: '瞬息万变的心理战，今天是我看穿了你的底牌呢。',
        defeat: '读心失败～好吧，承认你的底牌藏得比虹光还巧。这枚虹尾茶印给你！'
      }
    },
    {
      id: 'Lutsuki', name: '月宫琉玥', title: '出逃的云端皎月', suit: '🌙', suitName: '皎月·彩3', accent: '#7a5cc8',
      quote: '夜空之荣耀，显赫却宁静。离开笼子后，月亮才真正属于自己。',
      lines: {
        open: ['既然逃出了顶层的笼子，牌桌上的胜负，我也想由自己做主。', '请吧。在白日梦咖啡馆的灯下，我想认真和你对弈一局。'],
        sig: ['弦月镰落——请交出一张手牌吧，夜色容不下多余的筹码。', '终末断罪。你的可用牌，正在一点点收紧。'],
        winRound: ['很干脆的落点。你剩下的余地不多了。', '冷静计算之后的胜负，果然比按剧本走有趣得多。', '月色已斜。这一回合，由我收下。'],
        loseRound: ['……有点狼狈呢。不过，我早就习惯重新站起来了。', '精准的一手。看来我也不能只守着惯常的套路。', '记住了。下次落牌，我不会再留同样的空隙。'],
        victory: '终末断罪。谢谢你陪我认真打完这一局。',
        defeat: '你比我想象中更难对付……好吧，今晚的月色和这枚皎月茶印，都归你了。'
      }
    },
    {
      id: 'NanaNo', name: '神秘鲸鱼女子', title: '？？？？？？？', suit: '🐋', suitName: '鲸渊·彩3', accent: '#c84b4e',
      quote: '别盯着看了，这里可没什么好透露给你的。不如去好好睡一觉吧。做个好梦。',
      lines: {
        open: ['居然集齐了七枚茶印……既然醒着，就陪我走完这局梦吧。', '观测窗已经合上。在这里，你只能相信自己的直觉。'],
        sig: ['塔尔塔洛斯的瞥视——你的花招，在这里全部失效。', '被高维之眼注视的回合，任何奇迹都不会发生。'],
        winRound: ['都在观测曲线之内。还要继续挣扎吗？', '你以为隐藏得很好，其实早就写在牌背上了。', '又少了一点筹码。梦境正在收束。'],
        loseRound: ['哦？这一步偏离了预测曲线……有点意思。', '在不可观测的暗处还能反咬一口，不愧是走到这里的人。', '不错的变数。那就稍微再认真一点吧。'],
        victory: '梦该醒了。休息一会儿，再来敲这扇门吧。',
        defeat: '……居然在日蚀之下赢了我。这枚最后的鲸渊秘印，拿好吧。祝你做个好梦。'
      }
    }
  ];

  const LINE_SLOTS = [
    { key: 'open', label: '开局问候', multi: true, hint: '每行一句，入座或开局时随机抽取一句' },
    { key: 'sig', label: '发动本命彩卡', multi: true, hint: '每行一句，角色触发本命 3 点彩卡时高亮弹出' },
    { key: 'winRound', label: '角色赢下回合', multi: true, hint: '每行一句，关键胜局时随机弹出' },
    { key: 'loseRound', label: '角色输掉回合', multi: true, hint: '每行一句，关键败局时随机弹出' },
    { key: 'victory', label: '角色获胜结语', multi: false, hint: '单句，对局结束且角色获胜时展示' },
    { key: 'defeat', label: '角色惜败结语', multi: false, hint: '单句，对局结束且玩家获胜时展示' },
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function iconSvg(suit) {
    return `<svg class="ta-ico" viewBox="0 0 18 18" aria-hidden="true">${ICONS[suit] || ''}</svg>`;
  }

  function cloneCustom(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    DEFAULTS.forEach((ch) => {
      const src = raw[ch.id];
      if (!src || typeof src !== 'object') return;
      const entry = {};
      if (typeof src.bgm === 'string' && src.bgm.trim()) entry.bgm = src.bgm.trim();
      if (typeof src.bgmTitle === 'string' && src.bgmTitle.trim()) entry.bgmTitle = src.bgmTitle.trim();
      if (typeof src.quote === 'string' && src.quote.trim()) entry.quote = src.quote.trim();
      if (src.lines && typeof src.lines === 'object') {
        const lines = {};
        LINE_SLOTS.forEach((slot) => {
          const val = src.lines[slot.key];
          if (slot.multi) {
            const arr = Array.isArray(val)
              ? val.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8)
              : (typeof val === 'string' ? val.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 8) : []);
            if (arr.length) lines[slot.key] = arr;
          } else if (typeof val === 'string' && val.trim()) {
            lines[slot.key] = val.trim();
          }
        });
        if (Object.keys(lines).length) entry.lines = lines;
      }
      if (Object.keys(entry).length) out[ch.id] = entry;
    });
    return out;
  }

  function readPreviewCustom() {
    try {
      return cloneCustom(JSON.parse(localStorage.getItem(PREVIEW_KEY) || 'null'));
    } catch (e) { return {}; }
  }

  function writePreviewCustom(data) {
    try {
      const cleaned = cloneCustom(data);
      if (Object.keys(cleaned).length) localStorage.setItem(PREVIEW_KEY, JSON.stringify(cleaned));
      else localStorage.removeItem(PREVIEW_KEY);
    } catch (e) {}
  }

  function mount(hostEl, opts) {
    const o = opts || {};
    const isPreview = !!o.isPreview;
    const toast = o.toast || (() => {});
    const musicList = Array.isArray(o.musicList) ? o.musicList : [];
    const salonUrl = o.previewSalonUrl || (isPreview ? '/.preview/quality-redesign/?mode=tea' : '/games/quality/?mode=tea');

    let draft = isPreview ? readPreviewCustom() : cloneCustom(o.customConfig);
    let selectedId = DEFAULTS[0].id;
    let dirty = false;
    let saving = false;

    /* 后台试听音频器 */
    let previewAudio = null;
    let previewPlayingSrc = '';

    function stopAudition() {
      if (previewAudio) {
        try { previewAudio.pause(); } catch (e) {}
      }
      previewPlayingSrc = '';
      syncAuditionBtn();
    }

    function syncAuditionBtn() {
      const btn = hostEl.querySelector('#taAuditionBtn');
      if (!btn) return;
      const curInput = hostEl.querySelector('#taBgmUrl');
      const curVal = curInput ? curInput.value.trim() : '';
      const active = !!previewPlayingSrc && previewPlayingSrc === curVal && previewAudio && !previewAudio.paused;
      btn.textContent = active ? '⏹ 停止试听' : '▶ 试听音乐';
      btn.classList.toggle('is-playing', active);
    }

    function toggleAudition() {
      const curInput = hostEl.querySelector('#taBgmUrl');
      const src = curInput ? curInput.value.trim() : '';
      if (!src) { toast('请先选择曲目或填入音频链接'); return; }
      if (!/^(https:\/\/|\/)/.test(src)) { toast('音频链接需为站内路径（/api/…）或 https:// 链接'); return; }
      if (previewAudio && previewPlayingSrc === src && !previewAudio.paused) {
        stopAudition();
        return;
      }
      if (!previewAudio) {
        previewAudio = new Audio();
        previewAudio.volume = 0.5;
        previewAudio.addEventListener('ended', stopAudition);
        previewAudio.addEventListener('error', () => {
          toast('音频无法试听，请检查链接是否有效');
          stopAudition();
        });
      }
      previewPlayingSrc = src;
      previewAudio.src = src;
      previewAudio.currentTime = 0;
      const p = previewAudio.play();
      if (p && p.then) p.then(syncAuditionBtn).catch(() => { toast('音频未能播放，请稍后重试'); stopAuditionBtnSafe(); });
      else syncAuditionBtn();
    }
    function stopAuditionBtnSafe() { stopAudition(); }

    function hasBgm(id) { return !!(draft[id] && draft[id].bgm); }
    function hasCustomText(id) {
      const e = draft[id];
      return !!(e && (e.quote || (e.lines && Object.keys(e.lines).length)));
    }

    function collectFormIntoDraft() {
      const ch = DEFAULTS.find((x) => x.id === selectedId);
      if (!ch) return;
      const bgmInput = hostEl.querySelector('#taBgmUrl');
      const bgmTitleInput = hostEl.querySelector('#taBgmTitle');
      const quoteInput = hostEl.querySelector('#taQuote');
      if (!bgmInput || !quoteInput) return;

      const entry = {};
      const bgmVal = bgmInput.value.trim();
      const titleVal = bgmTitleInput ? bgmTitleInput.value.trim() : '';
      const quoteVal = quoteInput.value.trim();
      if (bgmVal) {
        entry.bgm = bgmVal;
        if (titleVal) entry.bgmTitle = titleVal;
      }
      if (quoteVal) entry.quote = quoteVal;

      const lines = {};
      LINE_SLOTS.forEach((slot) => {
        const el = hostEl.querySelector(`[data-line-slot="${slot.key}"]`);
        if (!el) return;
        const raw = el.value.trim();
        if (!raw) return;
        if (slot.multi) {
          const arr = raw.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 8);
          if (arr.length) lines[slot.key] = arr;
        } else {
          lines[slot.key] = raw;
        }
      });
      if (Object.keys(lines).length) entry.lines = lines;

      if (Object.keys(entry).length) draft[ch.id] = entry;
      else delete draft[ch.id];
    }

    function markDirty() {
      dirty = true;
      collectFormIntoDraft();
      paintSidebarBadges();
      syncDirtyPill();
    }

    function syncDirtyPill() {
      const pill = hostEl.querySelector('#taDirtyPill');
      if (!pill) return;
      pill.textContent = dirty ? '● 有未保存的修改' : (isPreview ? '✓ 已同步到本地预览' : '✓ 已与云端同步');
      pill.classList.toggle('is-dirty', dirty);
    }

    function paintSidebarBadges() {
      hostEl.querySelectorAll('.ta-char-btn').forEach((btn) => {
        const id = btn.getAttribute('data-char-id');
        const badges = btn.querySelector('.ta-char-badges');
        if (!badges) return;
        const parts = [];
        if (hasBgm(id)) parts.push('<span class="ta-mini-tag is-bgm">♪ 音乐</span>');
        if (hasCustomText(id)) parts.push('<span class="ta-mini-tag is-txt">✎ 文案</span>');
        badges.innerHTML = parts.join('');
      });
    }

    function renderEditorBody() {
      const ch = DEFAULTS.find((x) => x.id === selectedId) || DEFAULTS[0];
      const cur = draft[ch.id] || {};
      const curLines = cur.lines || {};

      const musicOpts = musicList.map((m) => {
        const label = m.title + (m.artist ? ' — ' + m.artist : '');
        const sel = cur.bgm && cur.bgm === m.src ? ' selected' : '';
        return `<option value="${esc(m.src)}" data-title="${esc(m.title)}"${sel}>${esc(label)}</option>`;
      }).join('');

      const slotsHtml = LINE_SLOTS.map((slot) => {
        const defVal = slot.multi ? (ch.lines[slot.key] || []).join('\n') : (ch.lines[slot.key] || '');
        const curVal = curLines[slot.key] != null
          ? (Array.isArray(curLines[slot.key]) ? curLines[slot.key].join('\n') : String(curLines[slot.key]))
          : '';
        return `
          <div class="ta-field">
            <div class="ta-field-head">
              <label for="taLine_${slot.key}">${esc(slot.label)}</label>
              <span class="ta-field-hint">${esc(slot.hint)}</span>
            </div>
            ${slot.multi
              ? `<textarea id="taLine_${slot.key}" class="ta-textarea" rows="3" data-line-slot="${slot.key}" placeholder="留空使用默认：\n${esc(defVal)}">${esc(curVal)}</textarea>`
              : `<input id="taLine_${slot.key}" type="text" class="ta-input" data-line-slot="${slot.key}" maxlength="180" placeholder="留空使用默认：${esc(defVal)}" value="${esc(curVal)}">`
            }
          </div>
        `;
      }).join('');

      const pane = hostEl.querySelector('#taEditorPane');
      if (!pane) return;
      pane.innerHTML = `
        <div class="ta-pane-head" style="--c-acc:${ch.accent}">
          <div class="ta-pane-char">
            <span class="ta-pane-ico">${iconSvg(ch.suit)}</span>
            <div>
              <h3>${esc(ch.name)}</h3>
              <span class="ta-pane-sub">${esc(ch.title)} · 本命 ${esc(ch.suitName)}</span>
            </div>
          </div>
          <div class="ta-pane-head-btns">
            <button type="button" class="jp-btn is-sm" id="taFillDefaults">填入默认文案便于微调</button>
            <button type="button" class="jp-btn is-sm" id="taClearChar">恢复此角色默认</button>
          </div>
        </div>

        <section class="ta-section">
          <div class="ta-sec-title">
            <h4>① 角色专属背景音乐</h4>
            <span>玩家点击入座该角色牌桌时自动循环播放，离开即淡出停止</span>
          </div>
          <div class="ta-bgm-grid">
            <div class="ta-field">
              <label for="taMusicPick">从咖啡馆八音盒曲库快捷挑选</label>
              <select id="taMusicPick" class="ta-select">
                <option value="">— 手动输入或暂不指定音乐 —</option>
                ${musicOpts}
              </select>
            </div>
            <div class="ta-field">
              <label for="taBgmTitle">牌桌显示曲名</label>
              <input id="taBgmTitle" type="text" class="ta-input" maxlength="80" placeholder="留空默认显示「${esc(ch.name)} · 专属曲」" value="${esc(cur.bgmTitle || '')}">
            </div>
          </div>
          <div class="ta-bgm-url-row">
            <input id="taBgmUrl" type="text" class="ta-input" maxlength="512" placeholder="音频地址：/api/music/file/... 或 https://...（留空不播放音乐）" value="${esc(cur.bgm || '')}">
            <button type="button" class="jp-btn is-sm ta-audition-btn" id="taAuditionBtn">▶ 试听音乐</button>
            <button type="button" class="jp-btn is-sm" id="taClearBgm">清空音乐</button>
          </div>
        </section>

        <section class="ta-section">
          <div class="ta-sec-title">
            <h4>② 角色卡片描述语</h4>
            <span>展示在「星愿茶话厅」该角色卡片中央的那一段引号文案</span>
          </div>
          <textarea id="taQuote" class="ta-textarea" rows="2" maxlength="240" placeholder="留空使用默认：${esc(ch.quote)}">${esc(cur.quote || '')}</textarea>
        </section>

        <section class="ta-section">
          <div class="ta-sec-title">
            <h4>③ 局内角色台词自定义</h4>
            <span>全部留空则沿用内置默认台词；填入任意一项即优先展示你的自定义台词</span>
          </div>
          <div class="ta-lines-grid">${slotsHtml}</div>
        </section>
      `;

      const pickSel = pane.querySelector('#taMusicPick');
      const urlInput = pane.querySelector('#taBgmUrl');
      const titleInput = pane.querySelector('#taBgmTitle');
      const quoteInput = pane.querySelector('#taQuote');

      if (pickSel) {
        pickSel.addEventListener('change', () => {
          const val = pickSel.value;
          const opt = pickSel.options[pickSel.selectedIndex];
          const t = opt ? (opt.getAttribute('data-title') || '') : '';
          if (val) {
            urlInput.value = val;
            if (t) titleInput.value = t;
          }
          stopAudition();
          markDirty();
        });
      }
      if (urlInput) urlInput.addEventListener('input', () => { stopAudition(); markDirty(); });
      if (titleInput) titleInput.addEventListener('input', markDirty);
      if (quoteInput) quoteInput.addEventListener('input', markDirty);
      pane.querySelectorAll('[data-line-slot]').forEach((el) => el.addEventListener('input', markDirty));

      pane.querySelector('#taAuditionBtn')?.addEventListener('click', toggleAudition);
      pane.querySelector('#taClearBgm')?.addEventListener('click', () => {
        stopAudition();
        if (pickSel) pickSel.value = '';
        if (urlInput) urlInput.value = '';
        if (titleInput) titleInput.value = '';
        markDirty();
      });
      pane.querySelector('#taFillDefaults')?.addEventListener('click', () => {
        if (quoteInput && !quoteInput.value.trim()) quoteInput.value = ch.quote;
        LINE_SLOTS.forEach((slot) => {
          const el = pane.querySelector(`[data-line-slot="${slot.key}"]`);
          if (!el || el.value.trim()) return;
          el.value = slot.multi ? (ch.lines[slot.key] || []).join('\n') : (ch.lines[slot.key] || '');
        });
        markDirty();
        toast('已将空白栏位填入默认文案，方便直接微调');
      });
      pane.querySelector('#taClearChar')?.addEventListener('click', () => {
        stopAudition();
        delete draft[ch.id];
        dirty = true;
        renderEditorBody();
        paintSidebarBadges();
        syncDirtyPill();
        toast(`已将「${ch.name}」恢复为默认设置（记得点击保存生效）`);
      });

      syncAuditionBtn();
    }

    async function handleSave() {
      if (saving) return;
      collectFormIntoDraft();
      const payload = cloneCustom(draft);
      // 校验音频地址格式
      for (const id of Object.keys(payload)) {
        const bgm = payload[id].bgm;
        if (bgm && !/^(https:\/\/|\/)/.test(bgm)) {
          const ch = DEFAULTS.find((x) => x.id === id);
          toast(`「${ch ? ch.name : id}」的音乐链接需以 / 或 https:// 开头`);
          return;
        }
      }
      saving = true;
      const saveBtn = hostEl.querySelector('#taSaveBtn');
      if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '保存中…'; }
      try {
        if (isPreview) {
          writePreviewCustom(payload);
          draft = payload;
          dirty = false;
          syncDirtyPill();
          paintSidebarBadges();
          toast('已保存到本地预览！刷新或打开星愿茶话厅即可立即生效');
        } else if (typeof o.onSave === 'function') {
          await o.onSave(Object.keys(payload).length ? payload : null);
          draft = payload;
          dirty = false;
          syncDirtyPill();
          paintSidebarBadges();
          toast('星愿茶话厅配置已保存并实时同步至云端！');
        }
      } catch (err) {
        toast('保存失败：' + ((err && err.message) || '请稍后再试'));
      } finally {
        saving = false;
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = isPreview ? '保存到本地预览' : '保存并同步上线'; }
      }
    }

    async function handleResetAll() {
      if (!window.confirm('确定将全部 8 位茶客的音乐、描述与台词恢复为系统默认吗？')) return;
      stopAudition();
      draft = {};
      try {
        if (isPreview) {
          writePreviewCustom({});
        } else if (typeof o.onReset === 'function') {
          await o.onReset();
        }
        dirty = false;
        renderEditorBody();
        paintSidebarBadges();
        syncDirtyPill();
        toast('已重置全部茶客为默认设定');
      } catch (err) {
        toast('重置失败：' + ((err && err.message) || '稍后再试'));
      }
    }

    hostEl.innerHTML = `
      <div class="ta-wrap">
        <div class="ta-top-bar">
          <div>
            <span class="ta-kicker">STAR-WISH TEA SALON STUDIO</span>
            <h2>星愿茶话厅 · 角色音乐与台词编排</h2>
            <p>为 8 位茶客逐一配置入座背景音乐、卡片描述语与 6 组对局台词${isPreview ? '（当前为本地预览模式，保存后同浏览器的星愿茶话厅预览页实时生效）' : '（保存后全站读者实时生效）'}。</p>
          </div>
          <div class="ta-top-actions">
            <a class="jp-btn is-sm" href="${esc(salonUrl)}" target="_blank" rel="noopener">↗ 打开星愿茶话厅</a>
          </div>
        </div>

        <div class="ta-studio-grid">
          <aside class="ta-char-list" aria-label="选择要编辑的角色">
            ${DEFAULTS.map((ch) => `
              <button type="button" class="ta-char-btn${ch.id === selectedId ? ' is-on' : ''}" data-char-id="${ch.id}" style="--c-acc:${ch.accent}">
                <span class="ta-char-ico">${iconSvg(ch.suit)}</span>
                <span class="ta-char-info">
                  <strong>${esc(ch.name)}</strong>
                  <small>${esc(ch.title)}</small>
                </span>
                <span class="ta-char-badges"></span>
              </button>
            `).join('')}
          </aside>

          <div class="ta-editor-col">
            <div class="ta-editor-pane" id="taEditorPane"></div>
            <div class="ta-save-bar">
              <span class="ta-dirty-pill" id="taDirtyPill"></span>
              <div class="ta-save-btns">
                <button type="button" class="jp-btn is-sm" id="taResetAllBtn">全部恢复默认</button>
                <button type="button" class="jp-btn is-primary" id="taSaveBtn">${isPreview ? '保存到本地预览' : '保存并同步上线'}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    hostEl.querySelectorAll('.ta-char-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = btn.getAttribute('data-char-id');
        if (!nextId || nextId === selectedId) return;
        collectFormIntoDraft();
        stopAudition();
        selectedId = nextId;
        hostEl.querySelectorAll('.ta-char-btn').forEach((b) => b.classList.toggle('is-on', b.getAttribute('data-char-id') === selectedId));
        renderEditorBody();
        paintSidebarBadges();
      });
    });

    hostEl.querySelector('#taSaveBtn')?.addEventListener('click', handleSave);
    hostEl.querySelector('#taResetAllBtn')?.addEventListener('click', handleResetAll);

    renderEditorBody();
    paintSidebarBadges();
    syncDirtyPill();

    return {
      destroy() {
        stopAudition();
      }
    };
  }

  return { mount, DEFAULTS, LINE_SLOTS, PREVIEW_KEY };
})();
