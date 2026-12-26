/* ============================================================================
   白日梦咖啡馆 · 绘空事 — 场景短音效合成引擎 (cafe-sfx.js)
   纯 Web Audio API 物理声学建模：零音频文件下载、零延迟、内置轻柔限幅与静音记忆。
   覆盖 13 种场景音效，告别全站单一风铃声：
     doorbell / starlight / sealLock / pageTurn / paperPeek / stamp / cardPick /
     mood-morning / mood-dusk / mood-night / cardFlip / chimeOk / softTap / win / cafeWelcome
   ============================================================================ */
(function () {
  'use strict';

  const MUTE_KEY = 'daydream-jp-sfx-muted';
  let ctx = null;
  let noiseBuf = null;
  let masterGain = null;
  const lastPlayed = Object.create(null);

  function isMuted() {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; }
  }

  function setMuted(muted) {
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
    return muted;
  }

  function toggleMute() {
    return setMuted(!isMuted());
  }

  function ensureCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e) {}
    }
    return ctx;
  }

  function getNoiseBuffer(ac) {
    if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
    const len = Math.floor(ac.sampleRate * 0.45);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    // 温和粉红/白混合噪声，纸张摩擦更像真实和纸而非刺耳嘶嘶声
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.45;
    }
    noiseBuf = buf;
    return buf;
  }

  function jitter(pct) {
    return 1 + (Math.random() * 2 - 1) * pct;
  }

  /* 基础发声单元：温润乐音 */
  function tone(ac, opts) {
    const t0 = opts.t;
    const dur = opts.dur || 0.35;
    const attack = opts.attack || 0.008;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.f, t0);
    if (opts.fEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.fEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain || 0.06), t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    if (opts.lp) {
      const flt = ac.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(opts.lp, t0);
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  /* 基础发声单元：滤波噪声（模拟纸张、印章按压、翻牌摩擦） */
  function noise(ac, opts) {
    const t0 = opts.t;
    const dur = opts.dur || 0.1;
    const src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);
    const flt = ac.createBiquadFilter();
    flt.type = opts.filter || 'bandpass';
    flt.frequency.setValueAtTime(opts.f || 1600, t0);
    if (opts.fEnd) flt.frequency.exponentialRampToValueAtTime(Math.max(80, opts.fEnd), t0 + dur);
    flt.Q.value = opts.q || 1.2;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain || 0.06), t0 + (opts.attack || 0.012));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(masterGain);
    src.start(t0, Math.random() * 0.15, dur + 0.02);
  }

  /* -------------------- 13 种咖啡馆物理短音效配方 -------------------- */
  const RECIPES = {
    // 1. 推门玻璃风铃（封面推门 / 顶部风铃）：温润木门轻扣 + 清脆玻璃泛音（带轻微自然音高变化）
    doorbell(ac, now) {
      const k = jitter(0.018);
      tone(ac, { t: now, f: 155 * k, fEnd: 88, dur: 0.055, attack: 0.004, gain: 0.045, type: 'triangle', lp: 420 });
      const notes = [
        { f: 1174.66 * k, dt: 0.02, g: 0.075 },
        { f: 1567.98 * k, dt: 0.14, g: 0.058 },
        { f: 2093.00 * k, dt: 0.28, g: 0.044 },
      ];
      notes.forEach(n => {
        [1, 2.756, 5.404].forEach((ratio, idx) => {
          tone(ac, {
            t: now + n.dt,
            f: n.f * ratio,
            dur: idx === 0 ? 1.25 : 0.36,
            attack: 0.01,
            gain: n.g / (idx === 0 ? 1 : idx * 2.9),
            type: 'sine',
          });
        });
      });
    },

    // 2. 星轨竖琴（个人章 · 点开已解锁塔罗牌 / 特效觉醒）：五声音阶晶莹泛音滑过夜空
    starlight(ac, now) {
      const k = jitter(0.012);
      const chord = [587.33, 739.99, 880.0, 1174.66, 1479.98]; // D5 F#5 A5 D6 F#6
      chord.forEach((freq, i) => {
        const dt = i * 0.052;
        tone(ac, { t: now + dt, f: freq * k, dur: 0.68 - i * 0.04, attack: 0.008, gain: 0.048 - i * 0.004, type: 'sine' });
        tone(ac, { t: now + dt, f: freq * 2 * k, dur: 0.28, attack: 0.006, gain: 0.016, type: 'triangle', lp: 4200 });
      });
    },

    // 3. 命运封印（个人章 · 未解锁牌 / 剧透封印词条）：深海低鸣铜钟轻叩，神秘而克制
    sealLock(ac, now) {
      tone(ac, { t: now, f: 220, fEnd: 214, dur: 0.48, attack: 0.008, gain: 0.065, type: 'sine', lp: 640 });
      tone(ac, { t: now + 0.012, f: 329.63, fEnd: 324, dur: 0.36, attack: 0.01, gain: 0.032, type: 'triangle', lp: 720 });
      tone(ac, { t: now, f: 110, fEnd: 92, dur: 0.16, attack: 0.004, gain: 0.05, type: 'sine' });
    },

    // 4. 和纸轻翻（阅读器翻页 / 切横竖排 / 展开目录）：逼真的厚和纸擦动 + 纸角回落
    pageTurn(ac, now) {
      noise(ac, { t: now, f: 950, fEnd: 2350, q: 0.9, dur: 0.135, attack: 0.022, gain: 0.072, filter: 'bandpass' });
      noise(ac, { t: now + 0.095, f: 1400, fEnd: 620, q: 1.4, dur: 0.065, attack: 0.006, gain: 0.036, filter: 'bandpass' });
    },

    // 5. 便签掀开（阅读正文点击 [[互链]] 弹辞典浮窗 / 点开 %%涂黑%%）：轻掀书签 + 清润木琴单音
    paperPeek(ac, now) {
      const k = jitter(0.02);
      noise(ac, { t: now, f: 2100, fEnd: 3200, q: 1.4, dur: 0.065, attack: 0.008, gain: 0.04, filter: 'bandpass' });
      tone(ac, { t: now + 0.018, f: 783.99 * k, dur: 0.19, attack: 0.005, gain: 0.05, type: 'sine' });
      tone(ac, { t: now + 0.018, f: 1567.98 * k, dur: 0.09, attack: 0.004, gain: 0.016, type: 'triangle' });
    },

    // 6. 木柄印章（昼梦留言板盖印章 / 贴上墙）：温润木头闷叩 + 纸面按压摩擦
    stamp(ac, now) {
      const k = jitter(0.03);
      tone(ac, { t: now, f: 168 * k, fEnd: 64, dur: 0.085, attack: 0.003, gain: 0.11, type: 'triangle', lp: 380 });
      tone(ac, { t: now, f: 96 * k, fEnd: 48, dur: 0.07, attack: 0.002, gain: 0.08, type: 'sine' });
      noise(ac, { t: now + 0.008, f: 920, fEnd: 460, q: 1.1, dur: 0.055, attack: 0.005, gain: 0.055, filter: 'bandpass' });
    },

    // 7. 卡纸轻拂（拿起明信片 / 切换信纸）：厚卡纸清爽弹动声
    cardPick(ac, now) {
      noise(ac, { t: now, f: 1750, fEnd: 3300, q: 1.3, dur: 0.075, attack: 0.006, gain: 0.058, filter: 'bandpass' });
      tone(ac, { t: now + 0.01, f: 520, fEnd: 680, dur: 0.045, attack: 0.003, gain: 0.022, type: 'sine' });
    },

    // 8A. 时光切换 · 朝（晴海晨露）：明快通透的晨间玻璃水滴音
    'mood-morning'(ac, now) {
      tone(ac, { t: now, f: 880, dur: 0.34, attack: 0.006, gain: 0.052, type: 'sine' });
      tone(ac, { t: now + 0.055, f: 1318.51, dur: 0.42, attack: 0.006, gain: 0.042, type: 'sine' });
    },

    // 8B. 时光切换 · 夕（柑橘黄昏）：温暖柔和的日落六度双音
    'mood-dusk'(ac, now) {
      tone(ac, { t: now, f: 587.33, dur: 0.44, attack: 0.012, gain: 0.048, type: 'triangle', lp: 1800 });
      tone(ac, { t: now + 0.06, f: 493.88, dur: 0.5, attack: 0.014, gain: 0.042, type: 'sine' });
    },

    // 8C. 时光切换 · 夜（蓝调夜读）：温柔静谧的深夜钟琴五度
    'mood-night'(ac, now) {
      tone(ac, { t: now, f: 329.63, dur: 0.62, attack: 0.016, gain: 0.052, type: 'sine', lp: 960 });
      tone(ac, { t: now + 0.08, f: 493.88, dur: 0.68, attack: 0.018, gain: 0.036, type: 'sine', lp: 1100 });
    },

    // 9. 翻牌轻响（记忆翻牌点击牌面）：利落清脆的小纸牌翻转
    cardFlip(ac, now) {
      const k = jitter(0.03);
      noise(ac, { t: now, f: 2400 * k, fEnd: 1300, q: 1.5, dur: 0.052, attack: 0.004, gain: 0.05, filter: 'bandpass' });
      tone(ac, { t: now, f: 420 * k, fEnd: 560 * k, dur: 0.045, attack: 0.003, gain: 0.025, type: 'triangle', lp: 1400 });
    },

    // 10. 瓷杯清响（记忆翻牌配对成功 / 猜数字命中）：清甜双音回响
    chimeOk(ac, now) {
      const k = jitter(0.012);
      tone(ac, { t: now, f: 1046.5 * k, dur: 0.24, attack: 0.005, gain: 0.052, type: 'sine' });
      tone(ac, { t: now + 0.07, f: 1567.98 * k, dur: 0.34, attack: 0.005, gain: 0.048, type: 'sine' });
    },

    // 11. 轻木轻叩（翻牌未匹配 / 猜数偏大偏小）：温和无压迫感的小木块轻敲
    softTap(ac, now) {
      const k = jitter(0.03);
      tone(ac, { t: now, f: 260 * k, fEnd: 165, dur: 0.068, attack: 0.003, gain: 0.058, type: 'triangle', lp: 680 });
    },

    // 12. 胜出小庆典（游艺角通关完局）：咖啡馆八音盒暖四音阶
    win(ac, now) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(ac, { t: now + i * 0.075, f, dur: 0.48, attack: 0.007, gain: 0.052, type: 'sine' });
        tone(ac, { t: now + i * 0.075, f: f * 2, dur: 0.2, attack: 0.005, gain: 0.014, type: 'triangle' });
      });
    },

    // 13. 咖啡馆入座欢迎（登录成功）：温暖电钢大七和弦轻拂
    cafeWelcome(ac, now) {
      [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
        tone(ac, { t: now + i * 0.06, f, dur: 0.56, attack: 0.01, gain: 0.042, type: 'triangle', lp: 2200 });
      });
    },

    // 14. 现实撕裂（索格诺 ↔ 诺斯塔伽隐藏彩蛋切换）：约 1.7 秒纯数据错乱切片 + 信号失真坠落 + 虚空残响
    realityTear(ac, now) {
      noise(ac, { t: now, f: 3800, fEnd: 1100, q: 2.0, dur: 0.18, attack: 0.005, gain: 0.056, filter: 'bandpass' });
      noise(ac, { t: now + 0.28, f: 2400, fEnd: 620, q: 2.4, dur: 0.22, attack: 0.005, gain: 0.052, filter: 'bandpass' });
      noise(ac, { t: now + 0.68, f: 3200, fEnd: 780, q: 2.8, dur: 0.2, attack: 0.004, gain: 0.046, filter: 'bandpass' });
      noise(ac, { t: now + 1.08, f: 2100, fEnd: 900, q: 2.2, dur: 0.16, attack: 0.006, gain: 0.032, filter: 'bandpass' });
      tone(ac, { t: now + 0.08, f: 240, fEnd: 52, dur: 0.86, attack: 0.01, gain: 0.06, type: 'sawtooth', lp: 420 });
      tone(ac, { t: now + 0.56, f: 880, fEnd: 128, dur: 0.32, attack: 0.005, gain: 0.02, type: 'square', lp: 1200 });
      tone(ac, { t: now + 0.78, f: 146.83, dur: 1.05, attack: 0.05, gain: 0.032, type: 'sine', lp: 620 });
      tone(ac, { t: now + 0.88, f: 220.0, dur: 0.98, attack: 0.06, gain: 0.02, type: 'sine', lp: 780 });
    },

    // 15. 残响微颤（诺斯塔伽故障残响点点击）：冷寂晶振泛音 + 微弱磁带沙响
    nostalgiaEcho(ac, now) {
      const k = jitter(0.015);
      noise(ac, { t: now, f: 2800 * k, fEnd: 1600, q: 2.5, dur: 0.075, attack: 0.004, gain: 0.028, filter: 'bandpass' });
      tone(ac, { t: now + 0.01, f: 587.33 * k, dur: 0.52, attack: 0.008, gain: 0.036, type: 'sine', lp: 1800 });
      tone(ac, { t: now + 0.055, f: 622.25 * k, dur: 0.46, attack: 0.012, gain: 0.02, type: 'triangle', lp: 1500 });
    },

    // 16. 千岛神乐铃（新年彩蛋切换 / 御神签摇铃）：两次轻摇清脆铜铃泛音 + 细微铃舌碰撞
    kaguraBell(ac, now) {
      const k = jitter(0.014);
      [0, 0.13].forEach((offset, idx) => {
        const gScale = idx === 0 ? 1 : 0.86;
        noise(ac, { t: now + offset, f: 5200 * k, fEnd: 3400, q: 3.4, dur: 0.048, attack: 0.003, gain: 0.022 * gScale, filter: 'bandpass' });
        [1760, 2349.32, 3135.96].forEach((freq, i) => {
          tone(ac, {
            t: now + offset + i * 0.012,
            f: freq * k,
            dur: 0.55 - i * 0.08,
            attack: 0.004,
            gain: (0.032 - i * 0.006) * gScale,
            type: 'sine',
          });
        });
      });
    },

    // 17. 竹筒摇签（千岛神社抽御神签）：轻摇竹筒木响衔接清脆神乐铃
    omikujiDraw(ac, now) {
      const k = jitter(0.025);
      [0, 0.075, 0.15].forEach((dt, i) => {
        tone(ac, { t: now + dt, f: (310 + i * 35) * k, fEnd: 170, dur: 0.048, attack: 0.003, gain: 0.045, type: 'triangle', lp: 900 });
        noise(ac, { t: now + dt, f: 1800, fEnd: 1100, q: 1.8, dur: 0.04, attack: 0.004, gain: 0.024, filter: 'bandpass' });
      });
      RECIPES.kaguraBell(ac, now + 0.24);
    },

    // 18. 宇宙深空展开（点击世界之种展开星蚀）：隔着真空传来的沉闷极低频引力脉动与闷响回荡
    cosmosOpen(ac, now) {
      const k = jitter(0.015);
      // 深空超低频基底沉鸣
      tone(ac, { t: now, f: 68 * k, fEnd: 42 * k, dur: 1.35, attack: 0.055, gain: 0.135, type: 'sine', lp: 155 });
      // 柔和的五度闷响泛音（低通严密截断高频，营造真空失重沉闷感）
      tone(ac, { t: now + 0.05, f: 102 * k, fEnd: 64 * k, dur: 1.15, attack: 0.09, gain: 0.072, type: 'triangle', lp: 210 });
      tone(ac, { t: now + 0.14, f: 136 * k, fEnd: 118 * k, dur: 0.95, attack: 0.12, gain: 0.032, type: 'sine', lp: 240 });
      // 极低频真空压差暗涌
      noise(ac, { t: now, f: 165, fEnd: 78, q: 0.85, dur: 0.52, attack: 0.06, gain: 0.068, filter: 'lowpass' });
    },

    // 19. 宇宙深空收束（再次点击世界之种收回）：更低沉克制的重力归位闷响
    cosmosClose(ac, now) {
      const k = jitter(0.015);
      tone(ac, { t: now, f: 78 * k, fEnd: 38 * k, dur: 0.95, attack: 0.035, gain: 0.125, type: 'sine', lp: 145 });
      tone(ac, { t: now + 0.03, f: 116 * k, fEnd: 58 * k, dur: 0.72, attack: 0.045, gain: 0.056, type: 'triangle', lp: 185 });
      noise(ac, { t: now, f: 140, fEnd: 64, q: 0.9, dur: 0.36, attack: 0.03, gain: 0.055, filter: 'lowpass' });
    },

    // 20. 星环微叩 · 已启封（点击外圈已解锁角色纹章）：宇宙空间中沉闷而温润的低频共鸣
    cosmosTap(ac, now) {
      const k = jitter(0.016);
      tone(ac, { t: now, f: 112 * k, fEnd: 96 * k, dur: 0.68, attack: 0.022, gain: 0.105, type: 'sine', lp: 210 });
      tone(ac, { t: now + 0.028, f: 168 * k, fEnd: 158 * k, dur: 0.56, attack: 0.032, gain: 0.048, type: 'triangle', lp: 265 });
      noise(ac, { t: now, f: 180, fEnd: 95, q: 1.0, dur: 0.16, attack: 0.018, gain: 0.04, filter: 'lowpass' });
    },

    // 21. 星环沉印 · 未启封（点击外圈未解锁角色纹章）：更暗哑厚重的深空真空轻叩
    cosmosLocked(ac, now) {
      const k = jitter(0.018);
      tone(ac, { t: now, f: 84 * k, fEnd: 62 * k, dur: 0.52, attack: 0.018, gain: 0.105, type: 'sine', lp: 150 });
      tone(ac, { t: now + 0.02, f: 124 * k, fEnd: 98 * k, dur: 0.38, attack: 0.024, gain: 0.038, type: 'triangle', lp: 180 });
      noise(ac, { t: now, f: 135, fEnd: 72, q: 0.9, dur: 0.13, attack: 0.015, gain: 0.036, filter: 'lowpass' });
    },
  };

  /* 试听台元数据（便于在特效与音效工坊里一键试听对比） */
  const CATALOG = [
    { id: 'doorbell', name: '推门玻璃风铃', scene: '封面推门入座', desc: '温润木门轻扣衔接清脆玻璃泛音，每次音高略有微差更显灵动。' },
    { id: 'starlight', name: '星轨竖琴泛音', scene: '个人章点开已解锁塔罗牌', desc: 'D 大调五声晶莹滑音，如夜空星座塔罗被点亮时的星辉回响。' },
    { id: 'sealLock', name: '命运封印低鸣', scene: '个人章未解锁牌 · 剧透封印词条', desc: '克制的深海低频铜钟轻叩，听感神秘温柔，区分已解锁与封印态。' },
    { id: 'pageTurn', name: '文库和纸翻页', scene: '上一篇/下一篇 · 本章目录抽屉', desc: '过滤粉红噪声模拟厚和纸轻翻与纸角回落，真实不吵耳。' },
    { id: 'paperPeek', name: '便签轻掀木音', scene: '正文点击 [[互链]] 浮窗 · 涂黑显形', desc: '清脆的书签轻掀沙响配一粒温润木琴清音，查设定超顺手。' },
    { id: 'stamp', name: '木柄印章轻落', scene: '昼梦留言板盖印章 · 明信片贴上墙', desc: '低频木块轻叩叠加纸面按压摩擦声，盖章手感极解压。' },
    { id: 'cardPick', name: '明信片卡纸轻拂', scene: '留言墙拿起明信片 · 切换信纸底纹', desc: '清爽的厚卡纸拂动与微弹指感，贴合拿取明信片动作。' },
    { id: 'mood-morning', name: '时光 · 朝（晨露）', scene: '切换到「朝 · 晴海和纸」', desc: '清亮通透的双音晨露玻璃响。' },
    { id: 'mood-dusk', name: '时光 · 夕（黄昏）', scene: '切换到「夕 · 柑橘黄昏」', desc: '柔和温暖的日落六度双音。' },
    { id: 'mood-night', name: '时光 · 夜（夜读）', scene: '切换到「夜 · 蓝调夜读」', desc: '静谧低沉的深夜星空钟琴五度。' },
    { id: 'cardFlip', name: '纸牌利落翻转', scene: '记忆翻牌翻开牌面', desc: '50ms 利落短促的纸牌翻转脆响。' },
    { id: 'chimeOk', name: '瓷杯清碰回响', scene: '翻牌配对成功 · 猜数字命中', desc: '清甜的双音白瓷杯轻碰声，正向反馈干脆悦耳。' },
    { id: 'softTap', name: '温和轻木提示', scene: '翻牌未匹配 · 猜大猜小提示', desc: '柔和不刺耳的木块轻叩，替代刺耳错误提示音。' },
    { id: 'win', name: '八音盒小庆典', scene: '记忆翻牌 / 猜数字完局胜出', desc: '四音阶咖啡馆八音盒轻快和弦。' },
    { id: 'cafeWelcome', name: '暖杯入座欢迎', scene: '账号登录入座成功', desc: '柔和温暖的电钢大七和弦，像吧台端上一杯热拿铁。' },
    { id: 'kaguraBell', name: '千岛神乐铃', scene: '新年彩蛋开启 · 初诣铃响', desc: '清澄轻灵的双段铜铃泛音，如海风吹过千岛神社屋檐。' },
    { id: 'omikujiDraw', name: '竹筒摇签与神乐铃', scene: '千岛神社抽取御神签', desc: '三声温润竹签轻响衔接神乐铃清音，仪式感拉满。' },
    { id: 'cosmosOpen', name: '深空引力展开', scene: '点击个人章星仪展开星蚀', desc: '低通滤波包裹的极低频引力共振，沉闷而空旷，如置身无声宇宙。' },
    { id: 'cosmosClose', name: '深空引力收束', scene: '再次点击个人章星仪收回', desc: '克制的深空超低频归位闷响，伴随真空压差暗涌。' },
    { id: 'cosmosTap', name: '星环沉闷共鸣', scene: '点击个人章外环角色徽记', desc: '隔着星际介质传来的沉闷低鸣，克制静谧。' },
  ];

  function play(name, force) {
    if (!force && isMuted()) return;
    const key = RECIPES[name] ? name : 'doorbell';
    const nowMs = Date.now();
    // 45ms 极短防抖，避免连点爆音
    if (lastPlayed[key] && nowMs - lastPlayed[key] < 45) return;
    lastPlayed[key] = nowMs;
    try {
      const ac = ensureCtx();
      if (!ac) return;
      RECIPES[key](ac, ac.currentTime);
    } catch (e) {}
  }

  window.CafeSFX = { play, isMuted, setMuted, toggleMute, catalog: CATALOG };
})();
