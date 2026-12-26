/* ============================================================================
   世界之种 · 星蚀 — 2D Canvas 3D/4D 圣物星仪渲染引擎 (public/jp/world-seed.js)
   - 点击世界之种本体即可展开（黑洞坍缩 → 凝聚四角星核），再点即可收束回双锥常态
   - 拖拽画布可 360° 自由旋转观测
   - 最外圈由 7 段独立圆弧组成，每段圆弧中点精准留出宝石嵌口，同步驱动 7 枚角色 Logo 徽记：
     已解锁圆弧与徽记呈现角色微光色彩，未解锁保持静谧黑白灰
   - 自动响应站点 朝 / 夕 / 夜 配色，并在离屏/弹窗/切页时自动休眠与清理资源
   ============================================================================ */
(function () {
  'use strict';

  const TAU = 2 * Math.PI;
  const PI = Math.PI;
  const STEP = TAU / 7;
  const DEG = PI / 180;
  const { cos, sin, sqrt, abs, max, min, pow, round, floor, atan2, hypot } = Math;

  const clamp = (x, a = 0, b = 1) => min(max(x, a), b);
  const lerp = (a, b, u) => a + (b - a) * u;
  const ease = (v) => {
    const c = clamp(v);
    return c * c * (3 - 2 * c);
  };
  const ramp = (x, a, b) => ease((x - a) / (b - a));
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scale = (a, t) => [a[0] * t, a[1] * t, a[2] * t];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => scale(a, 1 / (hypot(a[0], a[1], a[2]) || 1));
  const norm = (a, b, c) => unit(cross(sub(b, a), sub(c, a)));
  const orbit = (r, a, h = 0) => [r * sin(a), h, r * cos(a)];
  const O = [0, 0, 0];
  const plane = (p, theta, r) => [p[0] + r * cos(theta), p[1] + r * sin(theta), p[2]];
  const rgba = (c, a = 1) =>
    `rgba(${round(c[0])},${round(c[1])},${round(c[2])},${clamp(a).toFixed(4)})`;

  function parseHexColor(hex) {
    if (!hex || typeof hex !== 'string') return null;
    const m = hex.trim().replace(/^#/, '');
    if (m.length === 3) {
      return [
        parseInt(m[0] + m[0], 16),
        parseInt(m[1] + m[1], 16),
        parseInt(m[2] + m[2], 16),
      ];
    }
    if (m.length === 6) {
      return [
        parseInt(m.slice(0, 2), 16),
        parseInt(m.slice(2, 4), 16),
        parseInt(m.slice(4, 6), 16),
      ];
    }
    return null;
  }

  const random = (i) => {
    const v = sin(i * 656.7121 + 3.336) * 141759.137;
    return v - floor(v);
  };

  // 4D 14-ring 49-vertex flat torus
  const VERTICES_4D = Array.from({ length: 49 }, (_, i) => {
    const a = STEP * floor(i / 7) + PI / 2;
    const b = STEP * (i % 7) + PI / 2;
    return [cos(a), sin(a), cos(b), sin(b)];
  });
  const FAMILIES_4D = Array.from({ length: 14 }, (_, k) =>
    Array.from({ length: 7 }, (_, j) => (k < 7 ? j * 7 + k : (k - 7) * 7 + j))
  );

  // Deterministic stardust motes
  const MOTES = Array.from({ length: 98 }, (_, i) => ({
    side: i % 2 ? 1 : -1,
    phase: random(i + 419),
    depth: random(i + 593),
    lane: random(i + 272),
    speed: 0.031 + 0.032 * random(i + 138),
    seed: TAU * random(i + 369),
    size: random(i + 758),
    spark: i % 7 === 0,
    chip: i % 7 === 4,
  }));

  // Deterministic deep-cosmos background stars (spread subtly across the wide stage)
  const DEEP_STARS = Array.from({ length: 64 }, (_, i) => ({
    nx: (random(i + 911) - 0.5) * 0.96,
    ny: (random(i + 1237) - 0.5) * 0.92,
    r: 0.45 + random(i + 1543) * 1.15,
    phase: TAU * random(i + 1871),
    speed: 0.45 + random(i + 2113) * 0.95,
    depth: 0.3 + random(i + 2399) * 0.7,
    cross: i % 13 === 0,
  }));

  // 7-star Whale Constellation (Cetus) — 7 iconic stars forming a graceful whale silhouette
  // 0: Snout, 1: Forehead, 2: Dorsal crown, 3: Belly/Pectoral, 4: Tail stock, 5: Upper fluke, 6: Lower fluke
  const WHALE_STARS = [
    { nx: -0.41, ny:  0.03, major: true,  phase: 0.2 },
    { nx: -0.27, ny: -0.17, major: true,  phase: 1.3 },
    { nx: -0.02, ny: -0.24, major: true,  phase: 2.4 },
    { nx: -0.16, ny:  0.20, major: false, phase: 3.5 },
    { nx:  0.26, ny:  0.02, major: true,  phase: 4.4 },
    { nx:  0.41, ny: -0.14, major: true,  phase: 5.2 },
    { nx:  0.40, ny:  0.17, major: false, phase: 5.9 },
  ];
  const WHALE_EDGES = [
    [0, 1], [1, 2], [2, 4], // upper dorsal spine
    [0, 3], [3, 4],         // lower belly & pectoral curve
    [4, 5], [4, 6],         // forked tail flukes
  ];

  function mount(canvas, opts = {}) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const onArcLayout = typeof opts.onArcLayout === 'function' ? opts.onArcLayout : null;
    const onToggleActivate = typeof opts.onToggleActivate === 'function' ? opts.onToggleActivate : null;
    const reducedMql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

    const sectorMeta = Array.from({ length: 7 }, (_, i) => {
      const src = Array.isArray(opts.sectors) ? opts.sectors[i] : null;
      return {
        unlocked: !!(src && src.unlocked),
        rgb: src && src.accent ? parseHexColor(src.accent) : null,
      };
    });

    let bg, fg, paper, night, crystal, obsidian, mist, rule, bright, deep, tones, isDay, black, white;

    function syncTheme() {
      const mood = document.documentElement.getAttribute('data-mood') || 'morning';
      if (mood === 'night') {
        bg = [11, 13, 18];
        fg = [242, 244, 248];
        isDay = false;
      } else if (mood === 'dusk') {
        bg = [237, 231, 224];
        fg = [24, 23, 25];
        isDay = true;
      } else {
        bg = [245, 242, 236];
        fg = [22, 24, 28];
        isDay = true;
      }
      paper = isDay ? bg : fg;
      night = isDay ? fg : bg;
      const shade = (k) => mix(night, paper, k);
      black = shade(-0.26);
      white = shade(1.26);
      crystal = shade(0.96);
      obsidian = shade(-0.035);
      bright = shade(0.995);
      deep = shade(-0.06);
      mist = shade(0.5);
      rule = mix(fg, mist, 0.21);
      tones = [
        [0.015, 0.30, 0.56, 0.76, 0.89, 0.96, 1].map(shade),
        [-0.078, -0.060, -0.011, 0.058, 0.144, 0.305, 0.67].map(shade),
      ];
    }

    function stone(i, f) {
      const tt = clamp(f) * 5.999;
      const k = floor(tt);
      return mix(tones[i][k], tones[i][k + 1], tt - k);
    }

    syncTheme();

    let width = 1, height = 1, ratio = 1, sz = 1, U = 1, pen = 1;
    let isNarrow = false;

    const line = (pts, c, w = 0.8, alpha = 1, loop = false) => {
      if (pts.length < 2 || alpha <= 0) return;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      if (loop) ctx.closePath();
      ctx.strokeStyle = Array.isArray(c) ? rgba(c, alpha) : c;
      ctx.lineWidth = w * pen;
      ctx.stroke();
    };

    function fill(pts, style, edge = null, w = 0.6) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
      ctx.closePath();
      ctx.fillStyle = Array.isArray(style) ? rgba(style) : style;
      ctx.fill();
      if (edge) {
        ctx.lineWidth = pen * w;
        ctx.strokeStyle = Array.isArray(edge) ? rgba(edge) : edge;
        ctx.stroke();
      }
    }

    function ring(p, r, c, w = 1, alpha = 1, a = 0, b = TAU) {
      if (r < 0.1 || alpha <= 0 || b <= a) return;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, a, b);
      ctx.strokeStyle = rgba(c, alpha);
      ctx.lineWidth = pen * w;
      ctx.stroke();
    }

    function point(p, r, c, alpha = 1) {
      if (r < 0.04 || alpha <= 0) return;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, TAU);
      ctx.fillStyle = rgba(c, alpha);
      ctx.fill();
    }

    function glow(p, r, c, alpha) {
      if (r < 0.1 || alpha <= 0) return;
      const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
      g.addColorStop(0, rgba(c, alpha));
      g.addColorStop(0.37, rgba(c, alpha * 0.45));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
    }

    function flare(p, r, c, alpha = 1, angle = 0, stretch = 1) {
      if (r < 0.25 || alpha <= 0) return;
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(angle);
      ctx.scale(1, stretch);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      for (let i = 0; i < 4; i++) {
        ctx.quadraticCurveTo(0.09 * r, -0.09 * r, r, 0);
        ctx.rotate(PI / 2);
      }
      ctx.closePath();
      ctx.fillStyle = rgba(c, alpha);
      ctx.fill();
      ctx.restore();
    }

    function grad(a, b, stops) {
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), Array.isArray(c) ? rgba(c) : c));
      return g;
    }

    const state = {
      p: 0,
      goal: 0,
      move: false,
      quiet: false,
      rest: !!reducedMql.matches,
      dx: 0,
      dy: 0,
    };

    let hoveredSector = -1;
    let targetDx = null;
    let hostPaused = false;
    let ringDrift = 0;

    let az = 0, elev = 0, t = 0, clockB = 0, alignment = 0, twist = 0;
    const ign = 0.551;
    const opening = (q) => (state.quiet ? q : clamp(q * 1.30));

    function cameraPitch(q) {
      const stand = state.quiet ? ramp(q, 0.49, 0.9) : ramp(q, 0.717, 0.947);
      return (lerp(13, 65, ramp(opening(q), 0.429, 0.769)) - stand * 7) * DEG;
    }

    const shutter = (p) => ramp(p, 0.266, 0.539) * (1 - ramp(p, 0.548, 0.672));
    const blast = (p) => ramp(p, 0.543, 0.591) * (1 - ramp(p, 0.591, 0.794));

    let pull = 0, burst = 0, aperture = 0;
    let last = 0, run = 0, seen = true, drag = null, destroyed = false;

    const arcPoints = Array.from({ length: 7 }, () => ({ x: 0, y: 0, angle: 0 }));

    function project(v) {
      const x = v[0] * cos(az) + v[2] * sin(az);
      const z = v[2] * cos(az) - v[0] * sin(az);
      return [x * U, (z * sin(elev) - v[1] * cos(elev)) * U, (v[1] * sin(elev) + z * cos(elev)) * U];
    }

    function stardust(s) {
      const spread = clamp((width / sz - 1) * 0.5, 0, 0.43);
      const density = 60 + round((38 * spread) / 0.33);
      const q = state.p;
      const breath = state.quiet ? 0 : ramp(q, 0.395, 0.532) * (1 - ramp(q, 0.532, 0.778));
      const sweep = state.quiet ? 0 : ramp(q, 0.648, 0.79) * (1 - ramp(q, 0.79, 0.98));
      for (let i = 0; i < min(density, MOTES.length); i++) {
        const { side, phase, depth, lane, speed, seed, size, spark, chip } = MOTES[i];
        const u = (phase + t * speed + 0.037 * sin(0.47 * t + seed) + 0.1 * breath * depth + 1) % 1;
        const h = side * (u * 2 - 1);
        const flicker = pow(0.5 + 0.5 * sin(seed + t * (0.98 + size * 0.99)), 2);
        const parallax = 0.027 * sin(az + seed) * depth;
        const belt = 0.299 + 0.063 * s + (0.172 + 0.68 * spread) * lane;
        const drift = 0.025 * sin(h * 4 + seed + t * 0.56) + parallax;
        const spreadOut = (0.039 + 0.067 * depth) * breath - 0.063 * pull - 0.086 * sweep + 0.016 * alignment;
        const x = sz * side * ((belt + drift) * sqrt(1 - 0.54 * h * h) + spreadOut);
        const y = sz * (0.49 * h + 0.015 * cos(az + 2 * seed));
        const edge = ramp(width / 2 - abs(x), 2, sz * 0.062) * ramp(height / 2 - abs(y), 4, sz * 0.093);
        const intensity = edge * (0.37 + 0.63 * depth) * (0.51 + 0.42 * flicker + 0.5 * breath + 0.29 * sweep + 0.23 * alignment);
        if (intensity < 0.035) continue;
        const at = [x, y, 0];
        const light = mix(mist, fg, 0.43 + 0.57 * depth);
        const r = pen * (0.58 + 0.87 * size + 0.19 * s);
        if (spark) {
          const R = pen * (2.8 + 2.65 * size + 3.1 * flicker + 2.8 * breath);
          glow(at, R * 1.9, light, intensity * 0.2);
          flare(at, R, light, intensity, 0.07 * sin(t * 0.62 + seed), 1.36);
          point(at, r * 0.61, paper, 0.78 * intensity);
        } else if (chip) {
          const v = [
            [x, y - r * 2.62],
            [x + r * 1.65, y],
            [x, y + r * 2.62],
            [x - r * 1.65, y],
          ];
          line(v, light, 0.77, intensity * 0.93, true);
        } else {
          point(at, r, light, intensity * 0.89);
          if (size > 0.63 || breath > 0.04) {
            const length = pen * (2 + 7 * size + 11 * breath + 4 * sweep);
            const x0 = x + length * (h * 0.58 - side * breath);
            line([[x0, y - side * length], at], light, 0.73, intensity * (0.46 + 0.32 * breath));
          }
        }
      }
    }

    function drawCosmos(s, floatY) {
      const hw = width * 0.5;
      const hh = height * 0.5;
      const px = sin(az * 0.65) * sz * 0.018;
      const py = sin(elev * 0.65) * sz * 0.014;

      // 1. Subtle deep-cosmos tonal depth (barely-there monochrome nebula veil)
      const neb1 = ctx.createRadialGradient(-hw * 0.46 + px, -hh * 0.26 + py, 0, -hw * 0.46 + px, -hh * 0.26 + py, max(width, height) * 0.52);
      neb1.addColorStop(0, rgba(isDay ? obsidian : crystal, isDay ? 0.048 : 0.068));
      neb1.addColorStop(0.58, rgba(mist, isDay ? 0.022 : 0.032));
      neb1.addColorStop(1, rgba(mist, 0));
      ctx.fillStyle = neb1;
      ctx.fillRect(-hw, -hh - floatY, width, height);

      const neb2 = ctx.createRadialGradient(hw * 0.48 - px * 0.8, hh * 0.28 - py * 0.8, 0, hw * 0.48 - px * 0.8, hh * 0.28 - py * 0.8, max(width, height) * 0.48);
      neb2.addColorStop(0, rgba(isDay ? obsidian : crystal, isDay ? 0.04 : 0.058));
      neb2.addColorStop(0.6, rgba(mist, isDay ? 0.018 : 0.026));
      neb2.addColorStop(1, rgba(mist, 0));
      ctx.fillStyle = neb2;
      ctx.fillRect(-hw, -hh - floatY, width, height);

      // 2. Whisper-thin celestial grid hairlines framing the wide space
      const gridAlpha = isDay ? 0.075 : 0.095;
      const crossSpan = min(hw - 26, sz * 0.92);
      line([[-crossSpan, -floatY], [crossSpan, -floatY]], rule, 0.45, gridAlpha);
      const vSpan = min(hh - 26, sz * 0.54);
      line([[0, -vSpan - floatY], [0, vSpan - floatY]], rule, 0.45, gridAlpha * 0.85);

      // 3. Far-field subtle cosmic starfield
      const starCol = isDay ? mix(obsidian, rule, 0.35) : crystal;
      for (let i = 0; i < DEEP_STARS.length; i++) {
        const st = DEEP_STARS[i];
        const sx = st.nx * width + px * st.depth;
        const sy = st.ny * height - floatY + py * st.depth;
        const tw = 0.45 + 0.55 * (0.5 + 0.5 * sin(t * st.speed + st.phase));
        const a = (isDay ? 0.36 : 0.52) * st.depth * tw;
        if (st.cross) {
          flare([sx, sy, 0], st.r * 3.1 * pen, starCol, a * 0.9, 0, 1);
          point([sx, sy, 0], st.r * 0.55 * pen, paper, a * 0.85);
        } else {
          point([sx, sy, 0], st.r * pen, starCol, a);
        }
      }

      // 4. 7-Star Whale Constellation (七星鲸鱼星座，克制优雅地横亘于深空背景)
      const wSpanX = min(width * 0.92, max(sz * 1.48, width * 0.78));
      const wSpanY = min(height * 0.82, max(sz * 0.92, height * 0.68));
      const breath = 0.82 + 0.18 * sin(t * 0.52);
      const whalePts = WHALE_STARS.map((ws) => [
        ws.nx * wSpanX + px * 0.55,
        ws.ny * wSpanY - floatY * 0.55 + py * 0.55,
        0,
      ]);

      const lineCol = isDay ? mix(obsidian, rule, 0.25) : mix(crystal, rule, 0.3);
      const lineBaseAlpha = (isDay ? 0.22 : 0.28) * breath * (1 + 0.14 * s);
      for (let e = 0; e < WHALE_EDGES.length; e++) {
        const [u, v] = WHALE_EDGES[e];
        line([whalePts[u], whalePts[v]], lineCol, 0.78, lineBaseAlpha);
      }

      // 7 luminous whale stars
      const whaleStarCol = isDay ? obsidian : white;
      const whaleHaloCol = isDay ? mist : crystal;
      for (let i = 0; i < WHALE_STARS.length; i++) {
        const ws = WHALE_STARS[i];
        const pt = whalePts[i];
        const tw = 0.68 + 0.32 * sin(t * 1.15 + ws.phase);
        const rStar = pen * (ws.major ? 2.15 : 1.55);
        glow(pt, rStar * (ws.major ? 6.2 : 4.5), whaleHaloCol, (isDay ? 0.24 : 0.34) * tw);
        flare(pt, rStar * (ws.major ? 3.8 : 2.6), whaleStarCol, (isDay ? 0.58 : 0.76) * tw, 0, 1);
        point(pt, rStar * 0.78, isDay ? obsidian : paper, (isDay ? 0.78 : 0.94) * tw);
      }
    }

    function sky(s, floatY) {
      drawCosmos(s, floatY);
      const r = sz * (0.392 + 0.043 * s);
      const rArc = r * 1.071;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, sz * 0.54);
      g.addColorStop(0, rgba(mist, isDay ? 0.13 : 0.16));
      g.addColorStop(0.57, rgba(mist, isDay ? 0.065 : 0.08));
      g.addColorStop(1, rgba(mist, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-width / 2, -height / 2 - floatY, width, height);

      const tone = mix(rule, mist, 0.46);
      ring(O, r, tone, 0.75, 0.43);
      ring(O, r * 0.962, rule, 0.54, 0.25);

      // Start so segment 0's midpoint crowns 12 o'clock at t=0
      const v = -PI / 2 - STEP * 0.5 + ringDrift + 0.448 * s;
      // Leave a clean watchmaker's socket gap at each arc midpoint for the circular character logo
      const socketGap = clamp((isNarrow ? 21 : 27) / max(rArc, 80), 0.10, 0.23);

      for (let i = 0; i < 7; i++) {
        const a = v + i * STEP;
        const arcStart = a + 0.081;
        const arcEnd = a + STEP - 0.081;
        const midA = a + STEP * 0.5;
        const sec = sectorMeta[i];
        const isHov = hoveredSector === i;
        const lit = !!(sec && sec.unlocked && sec.rgb);

        // Two symmetric sub-arcs embracing the character emblem socket at midA
        const arcColor = lit ? mix(tone, sec.rgb, isHov ? 0.96 : 0.74) : (isHov ? fg : tone);
        const arcW = lit ? (isHov ? 1.65 : 1.15) : (isHov ? 1.05 : 0.62);
        const arcAlpha = lit ? (isHov ? 0.96 : 0.78) : (isHov ? 0.76 : 0.50);

        if (midA - socketGap > arcStart) {
          ring(O, rArc, arcColor, arcW, arcAlpha, arcStart, midA - socketGap);
        }
        if (arcEnd > midA + socketGap) {
          ring(O, rArc, arcColor, arcW, arcAlpha, midA + socketGap, arcEnd);
        }

        // Subtle luminous halo at the socket for unlocked character arcs
        const midPt = plane(O, midA, rArc);
        if (lit) {
          glow(midPt, pen * (isHov ? 28 : 18), sec.rgb, isHov ? 0.38 : 0.18);
          ring(O, r, sec.rgb, isHov ? 1.1 : 0.75, isHov ? 0.52 : 0.24, arcStart, arcEnd);
        } else if (isHov) {
          glow(midPt, pen * 20, fg, 0.14);
        }

        // Record exact screen-space coordinates for the interactive character emblem medallion
        arcPoints[i].x = width * 0.5 + midPt[0];
        arcPoints[i].y = height * 0.5 + floatY + midPt[1];
        arcPoints[i].angle = midA;

        // Boundary ticks & star flares between the 7 arcs
        const u = plane(O, a, rArc);
        const col = i % 2 ? obsidian : mist;
        const p = plane(O, a, r);
        const j = plane(O, a, r * 0.96);
        line([j, u], tone, 0.8, 0.56);
        const mn = pen * (1 + 0.28 * sin(t * 0.77 + i));
        flare(u, 4.8 * mn, mix(tone, col, 0.52), 0.86, a, 0.72);
        point(p, 1.45 * pen, col, 0.95);
        for (let k = 1; k < 12; k++) {
          const jj = a + (k * STEP) / 12;
          line([plane(O, jj, r * 1.001), plane(O, jj, r * (k === 6 ? 1.042 : 1.014))], tone, 0.64, k === 6 ? 0.5 : 0.34);
        }
      }

      stardust(s);
      for (let i = 0; i < 28; i++) {
        const u = (i + 0.25) * 2.39996 + t * (random(i) - 0.5) * 0.09;
        const R = sz * (0.17 + 0.304 * random(i + 52));
        const p = plane(O, u, R);
        const a = 0.52 + 0.45 * cos(t * 1.31 + i * 1.13);
        if (i % 8 === 0) flare(p, 3.9 * pen, mix(rule, crystal, 0.7), 0.67 * a, 0, 1.5);
        else point(p, (0.53 + 0.58 * random(i + 77)) * pen, i % 2 ? obsidian : rule, 0.52 * a);
      }
      glow(O, sz * 0.27, crystal, 0.09);
    }

    function kernel(x, y, r, flash) {
      if (r < 1) return;
      const a = 0.67 + 0.43 * sin(t * 0.28);
      const b = 0.67 + 0.42 * sin(t * 0.28 - 0.24);
      const c = t * 0.34 + 0.31;
      const tilt = lerp(13, 67, ramp(state.p, 0.19, 0.98)) * DEG + 0.38 * sin(t * 0.26);
      const roll = STEP * ease(state.p) + t * 0.051 + 0.15 * sin(0.31 * t);
      const grid = VERTICES_4D.map((v) => {
        const u = v[0] * cos(a) + v[2] * sin(a);
        const h = v[2] * cos(a) - v[0] * sin(a);
        const j = v[1] * cos(b) + v[3] * sin(b);
        const w = v[3] * cos(b) - v[1] * sin(b);
        const m = w * cos(c) + h * sin(c);
        const n = h * cos(c) - w * sin(c);
        const adj = (r * 0.63) / (1 - 0.218 * m);
        const Y = j * cos(tilt) + n * sin(tilt);
        const Z = n * cos(tilt) - j * sin(tilt);
        const p = project(scale([u * cos(roll) - Z * sin(roll), Y, Z * cos(roll) + u * sin(roll)], adj / U));
        return [x + p[0], y + p[1], p[2], m];
      });
      const mesh = [];
      FAMILIES_4D.forEach((ids, k) => {
        const i = k < 7 ? 0 : 1;
        ids.forEach((n, j) => {
          const u = grid[n];
          const v = grid[ids[(j + 1) % 7]];
          mesh.push({ u, v, i, z: (u[2] + v[2]) / (2 * r) });
        });
      });
      const zoom = clamp((r - 25) / 112);
      const accent = mix(obsidian, crystal, 0.58);
      glow([x, y], r * 1.27, crystal, 0.15);
      glow([x, y], r * 0.67, obsidian, 0.1);
      mesh.sort((A, B) => A.z - B.z);
      for (const { u, v, i, z } of mesh) {
        const l = clamp(0.52 + z * 0.76);
        const col = mix(bg, fg, (i === 0 ? 0.38 : 0.66) + 0.22 * l);
        const weight = (0.48 + 0.42 * l) * (1 + 1.03 * zoom);
        if (l > 0.6 && zoom > 0.3) line([u, v], bg, weight + 1.7, 0.48);
        line([u, v], col, weight, 0.41 + 0.58 * l);
      }
      const sorted = grid.slice().sort((u, v) => u[2] - v[2]);
      for (const p of sorted) {
        const l = clamp(0.5 + (p[2] / r) * 0.76);
        const col = mix(crystal, obsidian, clamp(0.5 + 0.36 * p[3]));
        const rr = pen * (0.56 + 1.72 * zoom) * (0.7 + l * 0.56);
        point(p, rr + 0.5 * zoom, fg, 0.72 + 0.25 * l);
        point(p, rr * 0.77, mix(col, paper, 0.29), 0.92);
      }
      const k = 1 + 0.065 * sin(t * 1.8);
      const light = r * (1 - 0.66 * zoom);
      glow([x, y], light * 0.44 * k, bright, 0.62 + 0.18 * flash);
      glow([x, y], light * 0.23 * k, bright, 0.82);
      flare([x, y], light * (0.32 + 0.29 * flash), isDay ? accent : bright, 0.94, 0, 1.25);
      flare([x, y], light * (0.25 + 0.26 * flash), paper, 1, 0, 1.18);
    }

    const milkTone = () => mix(bright, paper, 0.52);

    function seal(p, kind, r, alpha = 1) {
      if (r <= 0.14) return;
      const tone = kind ? obsidian : crystal;
      if (!kind) {
        point(p, r * 1.12, deep, alpha);
        ring(p, r * 0.81, bright, 0.85, alpha);
        point(p, r * 0.41, mix(paper, tone, 0.33), alpha);
      } else {
        const kite = Array.from({ length: 4 }, (_, k) => plane(p, (k * PI) / 2, r * 1.17));
        fill(kite, rgba(deep, alpha), rgba(bright, alpha), 0.9);
        fill(kite.map((v) => mix(p, v, 0.50)), rgba(mix(tone, bright, 0.74), alpha));
      }
    }

    function panel(tri, k, flank, flip, outer) {
      const [a, b, c] = tri;
      const n = norm(a, b, c);
      const lit = (n[0] * -0.57 + n[1] * -0.69 + n[2] * 0.43) * flip;
      const edge = abs(n[2]);
      let l = 0.51 + 0.225 * lit + 0.10 * flank + (k === 1 ? -0.064 : 0.032);
      if (outer) l += 0.037;
      const glint = pow(max(0, 1 - abs(lit - 0.72) * 6.5), 3);
      const base = stone(k, l - 0.22);
      const middle = stone(k, l + 0.048);
      const tip = stone(k, l + 0.30);
      const pattern = grad(c, a, [stone(k, l + 0.14 * glint - 0.09), middle, tip]);
      fill(tri, pattern, base, 0.54);
      if (edge < 0.028) return;
      const f = mix(a, b, 0.19), j = mix(a, c, 0.7), h = mix(c, b, 0.26);
      fill([a, h, c], rgba(stone(k, l + 0.33), 0.25 + 0.21 * glint));
      fill([b, h, j], rgba(base, 0.35));
      fill([mix(a, c, 0.36), f, mix(b, c, 0.59), j], rgba(paper, (k ? 0.028 : 0.07) + 0.16 * glint));
      fill([a, mix(a, b, 0.19), mix(a, c, 0.92)], rgba(paper, 0.27 * glint + (k ? 0.045 : 0.09)));
      line([mix(a, b, 0.31), mix(b, c, 0.23), mix(a, c, 0.65)], stone(k, l + 0.24), 0.48, 0.55);
      const cent = scale(add(add(a, b), c), 1 / 3);
      const inset = tri.map((pt) => mix(pt, cent, outer ? 0.139 : 0.105));
      line(inset, stone(k, l + 0.31), 0.73, 0.88, true);
      const mount = mix(b, c, 0.37);
      if (!outer) {
        const u = mix(mount, a, 0.67);
        line([mix(b, c, 0.17), u, mix(b, c, 0.53)], stone(k, l - 0.26), 0.63, 0.7);
        line([mount, mix(mount, a, 0.83)], bright, 0.63, 0.74);
        if (edge > 0.23) point(mix(mount, a, 0.52), pen, bright, 0.83);
      }
      line([a, b], stone(k, l - 0.36), 0.83, 0.93);
      line([b, c], stone(k, l - 0.34), 0.7, 0.9);
      line([a, c], stone(k, l + 0.38), 0.93, 0.87);
    }

    const queue = [];
    const drawAt = (z, fn) => queue.push([z, fn]);

    function blade(k, angle, f, g, lift, flash) {
      const sign = k === 0 ? 1 : -1;
      const radius = lerp(0.83 * cos(STEP / 2), 0.705, f) + aperture * 0.055;
      const half = lerp(0.83 * sin(STEP / 2), 0.141, f);
      const heightB = sign * (0.073 * f + 0.257 * lift);
      const inner = 0.452 * f + 0.085 * aperture;
      const a0 = orbit(inner, angle, sign * (1.143 * (1 - f) + 0.061 * f + 0.26 * lift));
      const foot = orbit(radius, angle, heightB);
      const l0 = add(foot, orbit(-half, angle + PI / 2));
      const r0 = add(foot, orbit(half, angle + PI / 2));
      const o0 = orbit(radius + 0.503 * g, angle, heightB - 0.024 * g * sign);
      const normal = unit(orbit(abs(a0[1] - heightB), angle, sign * (radius - inner)));
      const peak = add(mix(foot, a0, 0.298 - 0.223 * f), scale(normal, 0.022 + 0.083 * f));
      const A = project(a0), L = project(l0), R = project(r0), X = project(o0), P = project(peak), F = project(foot);
      const N = project(normal);
      const join = project(mix(a0, foot, 0.68));
      const z = lerp(join[2], F[2], g * 0.75) + sign * U * sin(elev) * 0.205 * g;
      drawAt(z, () => {
        const side = N[2] > 0 ? 1 : -1;
        const use = side > 0 ? P : project(add(mix(foot, a0, 0.298 - 0.223 * f), scale(normal, -0.024 - 0.043 * f)));
        const e = abs(N[2] / U);
        const rim = k ? mix(deep, paper, isDay ? 0.05 : 0.59) : mix(deep, crystal, isDay ? 0.19 : 0.76);
        const panels = [
          [A, L, use, -1, false],
          [A, R, use, 1, false],
          [X, L, use, 1, true],
          [X, R, use, -1, true],
        ];
        panels.sort((p, q) => p[0][2] + p[1][2] - q[0][2] - q[1][2]);
        const boundary = [A, L, X, R];
        fill(boundary, stone(k, 0.42), rim, 1.13);
        for (const it of panels) {
          const tri = it.slice(0, 3);
          const n = norm(tri[0], tri[1], tri[2]);
          const dir = dot(n, sub(use, F)) > 0 ? 1 : -1;
          if (n[2] * dir >= 0 || e > 0.32) panel(tri, k, it[3], dir, it[4]);
        }
        const edges = side < 0 ? mix(rim, fg, 0.19) : rim;
        line(boundary, edges, 1.02, 0.94, true);
        line([mix(A, L, 0.02), mix(L, A, 0.04), mix(X, L, 0.07)], milkTone(), 0.86, 0.82);
        line([mix(A, R, 0.045), mix(R, A, 0.025), mix(X, R, 0.1)], bright, 0.61, 0.5);
        if (e > 0.06 && (side === 1 || f > 0.07)) {
          const prefix = mix(A, use, 0.24);
          const ll = mix(use, L, 0.25);
          const rr = mix(use, R, 0.25);
          const tail = mix(use, X, 0.32 + 0.46 * g);
          const sigil = [prefix, ll, tail, rr];
          fill(sigil, grad(prefix, tail, [stone(k, 0.88), stone(k, 0.11), stone(k, 0.5)]), k ? bright : mix(mist, night, 0.1), 0.84);
          line([prefix, use, tail], bright, 0.7, 0.93);
          const size = clamp(U * 0.038, 2.95, 7.2) * (0.63 + 0.37 * e);
          glow(use, size * 3.25, k ? obsidian : crystal, 0.40 + 0.4 * flash);
          seal(use, k, size);
          if (flash > 0.08) flare(use, size * (1 + 1.6 * flash), paper, flash, angle);
        }
        if (g > 0.32) {
          flare(X, pen * (3 + 6 * flash), k ? obsidian : crystal, 0.86 * ramp(g, 0.32, 0.84));
          point(X, pen * 1.25, bright, ramp(g, 0.4, 0.9));
        }
      });
    }

    function band(s, lift, flash) {
      for (let k = 0; k < 2; k++) {
        const sig = k ? -1 : 1;
        const off = sig * twist;
        const radius = lerp(0.85, 0.497, s) + 0.065 * lift + 0.085 * aperture;
        const h = sig * (0.019 + 0.049 * s + 0.25 * lift);
        const c = k ? obsidian : crystal;
        for (let i = 0; i < 7; i++) {
          const a = i * STEP + STEP * 0.5 + off;
          for (let j = 0; j < 3; j++) {
            const start = a + (j * STEP) / 3;
            const end = start + STEP / 3;
            const section = Array.from({ length: 8 }, (_, z) => project(orbit(radius, start + ((end - start) * z) / 7, h)));
            const z = section[4][2];
            drawAt(z, () => {
              line(section, deep, 1.9, 0.82);
              line(section, mix(bright, c, 0.41), 0.96, 0.95);
              for (let x = 0; x < 4; x++) {
                const b = start + ((end - start) * x) / 4;
                const p = project(orbit(radius, b, h));
                const q = project(orbit(radius, b, h + sig * (x === 0 ? 0.028 : 0.012)));
                line([p, q], rule, 0.76, 0.82);
              }
            });
          }
          const pos = project(orbit(radius, a, h));
          drawAt(pos[2] + 0.014 * U, () => {
            seal(pos, k, 3.05 * pen);
            glow(pos, 8 * pen, c, 0.32 + 0.32 * flash);
          });
        }
      }
    }

    function orbitals(s, flash) {
      const col = mix(rule, mist, 0.48);
      for (let k = 0; k < 2; k++) {
        const d = k === 0 ? 1 : -1;
        const angle = DEG * (d * 28 + 8 * sin(0.2 * t)) * (1 - s) + s * d * 0.23;
        const radius = lerp(1.015, 0.812, s);
        const pos = (a) => {
          const v = orbit(radius, a);
          return project([cos(angle) * v[0], sin(angle) * v[0], v[2]]);
        };
        for (let i = 0; i < 28; i++) {
          const angle0 = (TAU * i) / 28 + t * 0.043 * d;
          const ar = Array.from({ length: 7 }, (_, j) => pos(angle0 + ((TAU / 28) * j) / 6));
          const z = ar[3][2];
          drawAt(z, () => {
            const tone = k ? obsidian : crystal;
            line(ar, col, 0.69, z > 0 ? 0.53 : 0.35);
            if (i % 4 === 0) {
              const p = ar[0];
              point(p, pen * 2.08, mix(deep, tone, 0.61), 0.83);
              point(p, pen * 1.17, milkTone());
              flare(p, pen * (4 + flash * 5), tone, 0.66);
            }
          });
        }
      }
    }

    function conjunction(power) {
      if (power < 0.002) return;
      const tips = Array.from({ length: 7 }, (_, i) => project(orbit(1.208, i * STEP * 3 + twist, 0.049)));
      line(tips, obsidian, 1.94, 0.36 * power, true);
      line(tips, bright, 0.73, 0.99 * power, true);
      for (const tip of tips) {
        glow(tip, sz * 0.045, obsidian, 0.57 * power);
        flare(tip, sz * 0.032, bright, power, atan2(tip[1], tip[0]), 0.61);
        flare(tip, sz * 0.022, paper, power, atan2(tip[1], tip[0]), 0.5);
      }
    }

    function singularity(r, q, fall) {
      if (r < 0.6) return;
      const tilt = (11 + 46 * ramp(q, 0.38, 0.56) + 3.5 * sin(2.2 * t)) * DEG;
      const azimuth = twist - 1.84 + 1.11 * ramp(q, 0.455, 0.78) + 0.24 * sin(t * 1.84) - 0.051 * t;
      const n = unit(project(orbit(-sin(tilt), azimuth, cos(tilt))));
      const lead = atan2(n[0], -n[1]);
      const incl = n[2];
      const slope = abs(incl);
      const spin = t * 1.98 + q * 5 + fall * 2.7;
      const unitPen = pen / r;
      ctx.save();
      ctx.rotate(lead);
      ctx.scale(r, r);
      ctx.lineCap = 'round';
      const shadow = ctx.createRadialGradient(0, 0, 0.81, 0, 0, 2.69);
      for (const [where, power] of [[0, 1], [0.14, 0.9], [0.36, 0.41], [0.64, 0.1], [1, 0]]) {
        shadow.addColorStop(where, rgba(black, power));
      }
      ctx.fillStyle = shadow;
      ctx.fillRect(-2.7, -2.7, 5.4, 5.4);
      const shine = ctx.createRadialGradient(0, 0, 0.84, 0, 0, 1.69);
      for (const [z, a] of [[0, 0], [0.19, 0.65], [0.24, 0.48], [0.4, 0.16], [1, 0]]) {
        shine.addColorStop(z, rgba(white, a));
      }
      ctx.fillStyle = shine;
      ctx.fillRect(-1.7, -1.7, 3.4, 3.4);
      const fade = ctx.createLinearGradient(-2.60, 0, 2.60, 0);
      for (const [z, a] of [[0, 0], [0.12, 0.42], [0.23, 0.92], [0.38, 1], [0.64, 0.91], [0.8, 0.7], [0.96, 0.13], [1, 0]]) {
        fade.addColorStop(z, rgba(white, a));
      }
      function ribbon(side, f, angle) {
        const R = 1.235 + 1.35 * f;
        const x = cos(angle) * R;
        const z = sin(angle);
        if (!side) return [x, z * incl * R];
        const v = x / (1.065 + 0.275 * f);
        const d = 1 - v * v;
        const bend = sqrt(0.5 * (d + sqrt(d * d + 0.035 + 0.25 * f * f)));
        const rim = lerp(0.061, 0.204, ramp(-side * incl, -0.12, 0.12));
        const lens = 0.061 * R + bend * (1.03 + rim * f - 0.061 * R);
        const direct = max(-side * incl, 0) * R;
        const h = lerp(lens, max(lens, direct), ramp(slope, 0.05, 0.46));
        return [x, side * z * h];
      }
      const stroke = (side, f, from, to, steps) => {
        ctx.beginPath();
        for (let j = 0; j <= steps; j++) {
          const [x, y] = ribbon(side, f, lerp(from, to, j / steps));
          if (j === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      };
      const draw = (ink, w, a) => {
        ctx.strokeStyle = ink;
        ctx.lineWidth = w;
        ctx.globalAlpha = clamp(a);
        ctx.stroke();
      };
      const ink = rgba(black);
      const snow = rgba(white);
      for (const side of [-1, 1, 0]) {
        const factor = side ? lerp(0.38 * (1 - slope), 1, ramp(-side * incl, -0.12, 0.12)) : 1;
        if (factor < 0.008) continue;
        if (side === 0) {
          ctx.globalAlpha = 1;
          point(O, 1, black);
          ring(O, 1.006, white, max(0.017, unitPen) / pen, 0.94);
          ring(O, 0.969, mix(white, black, 0.85), 0.009 / pen, 0.77);
        }
        for (let m = 0; m < 15; m++) {
          const f = m / 14;
          stroke(side, f, 0, PI, 64);
          draw(ink, 0.126, 0.18 * factor * (1 - f));
          draw(fade, 0.199, 0.16 * factor * (1 - f * f));
        }
        for (let j = 0; j < 31; j++) {
          const f = (j + 0.4 * random(71 + j)) / 31;
          stroke(side, f, 0, PI, 68);
          const a = factor * pow(1 - f, 1.3) * (0.58 + 0.35 * sin(spin * 2 + j));
          if (j % 6 === 1) draw(ink, 0.029, a * 0.75);
          draw(fade, j % 6 === 0 ? 0.024 : 0.011, a);
        }
        stroke(side, 0.027, 0, PI, 70);
        draw(fade, 0.033, factor);
        for (let i = 0; i < 38; i++) {
          const f = random(461 + i);
          const speed = 0.69 + 1.74 * pow(1 - f, 1.5);
          const a = (spin * speed + random(i + 8) * TAU) % TAU;
          const arc = side ? TAU - a : a;
          if (arc > PI) continue;
          const s = clamp(arc + (side ? 0.35 : -0.35) * (0.52 + random(3 + i)), 0, PI);
          stroke(side, f, arc, s, 14);
          draw(snow, 0.008 + 0.016 * random(523 + i), factor * (0.42 + 0.58 * (1 - f)) * sin(arc));
        }
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 66; i++) {
        const u = (random(i + 265) + t * 0.33 + q * 0.18) % 1;
        const a = TAU * random(i + 8) + spin * (0.6 + 0.47 * random(66 + i)) + u * u;
        const rad = 1.12 + pow(1 - u, 1.21) * 1.68;
        const axis = incl + (0.23 + 0.65 * random(i)) * (1 - slope) * (i % 2 ? 1 : -1);
        const pt = [cos(a) * rad, sin(a) * axis * rad];
        if (hypot(pt[0], pt[1]) < 1.03) continue;
        const shineA = sin(PI * u) * 0.61;
        line([[cos(a - 0.083) * rad, sin(a - 0.083) * axis * rad], pt], white, 0.52 / r, shineA);
        point(pt, unitPen * (0.3 + 0.54 * random(i + 84)), white, shineA);
      }
      for (let i = 0; i < 2; i++) {
        const a = PI * i + 0.115 + 0.065 * sin(spin + i);
        const hot = [1.156 * cos(a), 1.156 * incl * sin(a)];
        glow(hot, 0.32 + 0.13 * sin(spin + i * PI), white, 0.83);
        ctx.save();
        ctx.scale(1 / r, 1 / r);
        flare(scale([hot[0], hot[1], 0], r), (0.14 + 0.11 * cos(spin + i * PI)) * r, white, 0.96, 0, 0.46);
        ctx.restore();
      }
      ctx.restore();
    }

    function starFrame(r, charge) {
      const yaw = -0.14 - STEP - t * 0.051 + 0.24 * sin(0.82 * t) + 0.084 * sin(1.53 * t) - 0.54 * pow(1 - charge, 2);
      const span = r / U;
      const up = project([0, span * 1.855, 0]);
      const right = project(orbit(span * 0.625, yaw + PI / 2));
      const front = project(orbit(span * 0.11, yaw));
      const ray = (a, d = 1) => add(scale(up, d * cos(a)), scale(right, d * sin(a)));
      return { ray, front };
    }

    function starCore(r, charge, pulse) {
      if (r < 0.5) return;
      const { ray, front: summit } = starFrame(r, charge);
      const tips = Array.from({ length: 4 }, (_, i) => ray((i * PI) / 2));
      const base = scale(summit, -1);
      const center = summit[2] >= 0 ? summit : base;
      const well = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.54 * r);
      for (const [d, a] of [[0, 0.99], [0.31, 0.96], [0.54, 0.77], [0.78, 0.23], [1, 0]]) {
        well.addColorStop(d, rgba(black, a * (isDay ? 1 : 0.64)));
      }
      ctx.fillStyle = well;
      ctx.fillRect(-1.55 * r, -1.55 * r, 3.1 * r, 3.1 * r);

      const facets = [];
      for (let i = 0; i < 4; i++) {
        const a = tips[i];
        const b = tips[(i + 1) % 4];
        const bend = scale(add(a, b), 0.06);
        const side = (u) => mix(mix(a, bend, u), mix(bend, b, u), u);
        const mid = side(0.50);
        for (const h of [base, summit]) {
          for (const k of [-1, 1]) {
            const tip = k < 0 ? a : b;
            const edge = Array.from({ length: 9 }, (_, j) => side(0.5 + (k * j) / 16));
            const normal = norm(h, tip, mid);
            const n = dot(normal, h) > 0 ? normal : scale(normal, -1);
            if (n[2] < 0) continue;
            const light = clamp(0.43 - 0.55 * n[0] - 0.32 * n[1] + 0.18 * n[2] + 0.105 * sin(1.42 * t + 2.2 * n[0]));
            facets.push({ z: mid[2] + h[2] + tip[2], tip, h, edge, mid, light, k });
          }
        }
      }
      const dotSize = clamp(r / 45, 1, 2.4);
      facets.sort((a, b) => a.z - b.z);
      for (const { tip, h, edge, mid, light, k } of facets) {
        const c = stone(0, 0.11 + 0.83 * light);
        const surface = grad(h, tip, [white, c, k < 0 ? paper : mist, white]);
        fill([h, ...edge], surface, rgba(white, 0.67), 0.52);
        const jewel = edge.map((v, i) => mix(v, mix(h, tip, pow(i / 8, 1.44)), 0.27));
        fill([h, ...jewel], grad(mid, h, [c, white]));
        line(edge, white, 0.87, 0.99);
        line([h, tip], bright, 0.92, 0.96);
        line([mid, h], deep, 0.55, 0.43);
        line(jewel, mix(c, black, 0.46), 0.56, 0.71);
      }

      for (let k = 0; k < 4; k++) {
        const a = (k * PI) / 2 + t * 0.16 + az * 0.31;
        const v = tips[k];
        const theta = atan2(v[1], v[0]);
        const flicker = 0.5 + 0.5 * sin(2.23 * t + PI * k);
        const pp = scale(v, k % 2 ? 1.26 : 1.115);
        line([v, pp], bright, 0.77, 0.93);
        point(pp, dotSize * pen, bright);
        glow(v, r * (0.13 + 0.18 * pulse), white, 0.76);
        flare(v, dotSize * pen * (3 + flicker + 4 * pulse), white, 0.94, theta, 0.58);
        const sweep = Array.from({ length: 18 }, (_, j) => project(orbit((0.938 * r) / U, a + 0.21 + (1.15 * j) / 17)));
        line(sweep, bright, 0.62, 0.32 + 0.18 * flicker);
      }

      const strength = 0.65 + 0.15 * sin(2 * t) + 0.20 * pulse;
      glow(center, r * 0.41, white, strength * 0.69);
      glow(center, r * 0.16, white, 0.85);
      for (const v of tips) {
        const end = mix(center, v, 0.72 + 0.22 * pulse);
        const shift = scale([-end[1] + center[1], end[0] - center[0], 0], 0.038);
        fill([sub(center, shift), end, add(center, shift)], rgba(white, 0.99));
      }
      if (pulse > 0.01) {
        for (const v of tips) {
          const theta = atan2(v[1], v[0]);
          flare(O, hypot(v[0], v[1]) * (1.24 + 0.15 * pulse), white, 0.48 * pulse, theta, 0.021);
        }
      }
    }

    function converge(q, r, charge) {
      const a = ramp(q, 0.621, 0.76) * (1 - ramp(q, 0.802, 0.868));
      if (a <= 0.001) return;
      const { ray } = starFrame(r, charge);
      for (let i = 0; i < 56; i++) {
        const u = ramp(q, 0.602 + 0.084 * random(762 + i), 0.811 + 0.052 * random(i));
        const end = ((i % 4) * PI) / 2;
        const trace = (v) => {
          const radius = 0.03 + pow(1 - v, 1.17) * (0.86 + 0.67 * random(58 + i));
          const angle = end - 2.64 * pow(1 - v, 2);
          const orbiting = project(orbit((radius * r) / U, angle + twist, ((1 - v) * sin(i * 41) * r * 0.28) / U));
          return mix(orbiting, ray(angle, radius), ramp(v, 0.18, 0.91));
        };
        const pts = Array.from({ length: 8 }, (_, j) => trace(max(0, u - (7 - j) * 0.014)));
        line(pts, i % 3 === 0 ? fg : white, 0.65, a * 0.7);
        point(pts[7], pen * (0.64 + random(87 + i)), white, a * 0.93);
      }
    }

    function infall(p) {
      const enter = ramp(p, 0.12, 0.34) * (1 - ramp(p, 0.526, 0.56));
      if (enter < 0.004) return;
      for (let j = 0; j < 49; j++) {
        const v = ramp(p, 0.105 + 0.172 * random(j), 0.547);
        const start = STEP * j + 0.12 * floor(j / 7) + random(j + 83) * 0.67;
        const d = 0.32 + 0.175 * random(j + 102);
        const spiral = (u) => plane(O, start + 2.05 * u * u + 0.045 * t, sz * (d * (1 - u) + 0.008));
        const head = spiral(v);
        const pts = Array.from({ length: 8 }, (_, k) => spiral(max(0, v - 0.016 * (7 - k))));
        const tone = j % 3 === 0 ? white : fg;
        line(pts, tone, 0.58, 0.56 * enter * (0.12 + 0.88 * v));
        point(head, (0.6 + random(j + 120)) * pen, tone, enter * 0.81);
      }
    }

    function shock(p) {
      if (p <= 0.437 || p >= 0.88) return;
      const out = ramp(p, 0.551, 0.898);
      const pop = ramp(p, 0.52, 0.559) * (1 - ramp(p, 0.561, 0.646));
      if (out > 0.001) {
        const dist = sz * (0.042 + 0.52 * (1 - pow(1 - out, 2)));
        const fade = 1 - ramp(out, 0.23, 0.86);
        ring(O, dist, black, 3.4, fade * 0.31);
        ring(O, dist, white, 1.75, fade);
        ring(O, dist * 0.913, white, 0.73, 0.79 * fade);
        for (let i = 0; i < 42; i++) {
          const a = (TAU * i) / 42 + 0.33;
          const d = dist * (0.86 + 0.26 * random(i));
          const v = plane(O, a, d);
          line([plane(O, a, d * (0.72 + 0.23 * random(i + 63))), v], i % 3 === 1 ? white : fg, i % 6 === 0 ? 1.4 : 0.65, fade * 0.67);
          if (i % 6 === 0) flare(v, 6 * pen, white, 0.8 * fade);
        }
      }
      if (pop > 0) {
        glow(O, sz * 0.32, white, 0.85 * pop);
        flare(O, sz * 0.64, white, pop, -0.15, 0.033);
        flare(O, sz * 0.28, white, pop, 0.08, 0.57);
      }
    }

    function scene() {
      const q = state.p;
      const p = opening(q);
      const quiet = state.quiet;
      const fall = ramp(q, 0.647, 0.822);
      const live = quiet ? 0 : ramp(p, ign, 0.659) * (1 - pow(fall, 1.45));
      const gather = quiet ? 0 : ramp(q, 0.747, 0.813) * (1 - ramp(q, 0.818, 0.938));
      const star = quiet ? ramp(q, 0.265, 0.712) : ramp(q, 0.788, 0.886);
      pull = quiet ? 0 : shutter(p);
      burst = quiet ? 0 : blast(p);
      aperture = live;
      const f = 0.32 * ramp(p, 0.15, 0.52) + 0.59 * ramp(p, 0.538, 0.654) + 0.09 * ramp(p, 0.654, 0.917);
      const g = 0.17 * ramp(p, 0.32, 0.54) + 0.71 * ramp(p, 0.55, 0.711) + 0.12 * ramp(p, 0.675, 0.951);
      const lift = sin(PI * ramp(p, 0.015, 0.845)) * (1 - 0.78 * ramp(p, 0.527, 0.68));
      const rhythm = clockB / 7;
      const age = rhythm - floor(rhythm);
      const cycle = floor(rhythm) + 0.5 * (ramp(age, 0, 0.462) + ramp(age, 0.538, 1));
      twist = 0.25 * STEP * (0.23 * ramp(p, 0.18, 0.49) + 0.77 * ramp(p, 0.532, 0.785)) + 0.5 * STEP * cycle * g;
      alignment = pow(abs(cos(twist * 7)), 16) * ramp(q, 0.93, 1);
      const flash = clamp(alignment + 0.36 * lift + burst + 0.32 * gather);
      const radius = sz * (0.34 - 0.003 * lift - 0.006 * f - 0.079 * pull + 0.031 * burst - 0.007 * gather);
      const floatY = sin(t * 0.97) * sz * 0.0062;
      U = radius;
      elev = clamp(cameraPitch(q) + state.dy, -PI / 2, PI / 2);
      az = state.dx + 0.14 + t * 0.051 + STEP * (0.3 * ease(p) + 0.7 * ramp(p, 0.54, 0.814));

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2 + floatY);
      sky(f, floatY);

      if (pull + live + star + gather > 0) {
        const blackout = (0.53 * pull + 0.66 * live + 0.28 * burst + 0.26 * star + 0.37 * gather) * (isDay ? 0.94 : 0.74);
        glow(O, sz * (0.36 + 0.32 * burst), black, blackout);
        glow(O, sz * 0.204, black, 0.8 * live + 0.4 * star + 0.45 * gather);
      }

      queue.length = 0;
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < 7; i++) {
          blade(k, STEP * i + (k === 0 ? twist : -twist), f, g, lift, flash);
        }
      }
      band(f, lift, flash);
      orbitals(f, flash);

      const centre = () => {
        const mesh = quiet ? 1 - star : 1 - ramp(p, 0.341, 0.549);
        const pinch = quiet ? 0 : ramp(p, 0.4, 0.54) * (1 - ramp(p, 0.545, 0.613));
        if (mesh > 0) kernel(0, 0, U * (0.158 + 0.12 * f) * mesh, flash);
        if (pinch > 0) {
          glow(O, sz * 0.142, white, pinch * 0.85);
          flare(O, sz * 0.065 * pinch, white, pinch, 0.15, 0.82);
        }
        if (live > 0) {
          const size = U * 0.352 * live * (1 + 0.19 * burst);
          singularity(size, q, fall);
        }
        if (!quiet) converge(q, U * 0.62, star);
        if (star > 0) {
          const breathe = 0.019 * sin(1.93 * t) + 0.012 * cos(1.18 * t);
          const rebound = 0.16 * ramp(q, 0.814, 0.87) * (1 - ramp(q, 0.87, 0.977));
          const size = U * 0.33 * star * (1 + breathe + 0.072 * alignment + (quiet ? 0 : rebound));
          starCore(size, star, clamp(alignment + gather));
        }
        if (gather > 0) {
          const r = U * 0.64;
          const { ray } = starFrame(r, star);
          glow(O, r * 0.62, white, gather);
          glow(O, r * 0.31, white, gather);
          for (let i = 0; i < 2; i++) {
            const v = ray((i * PI) / 2);
            flare(O, hypot(v[0], v[1]) * gather, white, gather, atan2(v[1], v[0]), 0.066);
          }
        }
      };

      queue.sort((a, b) => a[0] - b[0]);
      let next = 0;
      const layer = (limit) => {
        while (next < queue.length && queue[next][0] < limit) queue[next++][1]();
      };
      layer(0);
      centre();
      layer(Infinity);

      const wakeGlow = quiet ? 0 : pow(clamp(1 - abs(p - 0.115) / 0.105), 2);
      if (wakeGlow > 0) {
        glow(O, U * 0.52, bright, wakeGlow * 0.86);
        flare(O, U * 1.05, paper, wakeGlow, 0, 0.03);
        flare(O, U * 0.24, bright, wakeGlow, 0, 1.1);
      }
      if (alignment > 0.1) conjunction(ramp(alignment, 0.1, 1));
      if (!quiet) {
        infall(p);
        shock(p);
      }
      ctx.restore();

      if (onArcLayout) onArcLayout(arcPoints);
    }

    function toggleActivate() {
      state.goal = state.move ? 1 - state.goal : state.p >= 0.5 ? 0 : 1;
      if (reducedMql.matches) {
        state.move = false;
        state.p = state.goal;
        state.quiet = false;
        clockB = 0;
      } else {
        if (state.p === 1 || state.p === 0) state.quiet = state.p === 1;
        state.move = true;
        state.rest = false;
      }
      wake();
    }

    function wake() {
      if (!destroyed && !run && seen && !document.hidden && !hostPaused) {
        run = requestAnimationFrame(frame);
      }
    }

    function frame(now) {
      run = 0;
      if (destroyed || !seen || document.hidden || hostPaused) {
        last = 0;
        return;
      }
      const dt = last ? min(0.1, (now - last) / 1000) : 0.016;
      last = now;

      if (!state.rest && !drag) {
        t += dt;
        ringDrift += dt * 0.016 * (hoveredSector >= 0 ? 0.12 : 1);
        if (state.move) {
          state.p = clamp(state.p + (state.goal ? 1 : -1) * dt / (state.quiet ? 2.24 : 3.72));
          if (state.p === state.goal) {
            state.move = false;
            state.quiet = false;
            if (!state.p) clockB = 0;
          }
        } else if (state.p === 1) {
          clockB = (clockB + dt) % 14;
        }
      }

      if (!drag && targetDx !== null) {
        const diff = targetDx - state.dx;
        if (abs(diff) < 0.003) {
          state.dx = targetDx;
          targetDx = null;
        } else {
          state.dx += diff * min(1, dt * 5.0);
        }
      }

      scene();

      if (!state.rest || targetDx !== null || state.move) wake();
      else last = 0;
    }

    function resize() {
      if (destroyed) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      ratio = clamp(window.devicePixelRatio || 1, 1.5, 2.25);
      width = rect.width;
      height = rect.height;
      isNarrow = width <= 640;
      // Generous balanced sizing leaving clean room around outer ring for the 7 circular logos even at full Eclipse expansion
      sz = isNarrow ? min(width * 0.84, height * 0.82) : min(width * 0.80, height * 0.84);
      pen = clamp(sz / 440, 0.76, 1.28);
      canvas.width = round(width * ratio);
      canvas.height = round(height * ratio);
      scene();
    }

    // Click to toggle open/close; Drag (>6px) to orbit 360°
    const onPointerDown = (e) => {
      if (drag || e.button !== 0) return;
      targetDx = null;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, a: state.dx, v: elev, moved: false };
    };
    const onPointerMove = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && hypot(dx, dy) < 6) return;
      drag.moved = true;
      canvas.classList.add('is-dragging');
      state.dx = drag.a + (dx * 4) / sz;
      const base = cameraPitch(state.p);
      state.dy = clamp(drag.v + (dy * 3.35) / sz, -PI / 2, PI / 2) - base;
      wake();
    };
    const onPointerUp = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const wasClick = !drag.moved;
      drag = null;
      canvas.classList.remove('is-dragging');
      if (wasClick) {
        toggleActivate();
        if (onToggleActivate) onToggleActivate(state.goal === 1);
      } else {
        wake();
      }
    };
    const onPointerCancel = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      drag = null;
      canvas.classList.remove('is-dragging');
      wake();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('lostpointercapture', onPointerCancel);

    const onVisibility = () => {
      last = 0;
      wake();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onReducedChange = () => {
      state.rest = !!reducedMql.matches;
      if (state.rest) {
        if (state.move) state.p = state.goal;
        state.move = false;
        state.quiet = false;
      }
      wake();
    };
    if (reducedMql && reducedMql.addEventListener) {
      reducedMql.addEventListener('change', onReducedChange);
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(canvas);

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          seen = entries[0] ? entries[0].isIntersecting : true;
          if (seen) {
            last = 0;
            wake();
          }
        })
      : null;
    if (io) io.observe(canvas);

    const mo = new MutationObserver(() => {
      syncTheme();
      scene();
      wake();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mood'] });

    resize();
    wake();

    return {
      toggleActivate,
      setHoveredSector(idx) {
        hoveredSector = typeof idx === 'number' ? idx : -1;
        if (hoveredSector >= 0 && !drag) {
          const desired = -hoveredSector * STEP;
          const diff = atan2(sin(desired - state.dx), cos(desired - state.dx));
          targetDx = state.dx + diff * 0.38;
        } else {
          targetDx = null;
        }
        wake();
      },
      setPausedByHost(paused) {
        hostPaused = !!paused;
        if (!hostPaused) {
          last = 0;
          wake();
        } else if (run) {
          cancelAnimationFrame(run);
          run = 0;
        }
      },
      getState() {
        return { p: state.p, goal: state.goal, move: state.move };
      },
      destroy() {
        destroyed = true;
        if (run) {
          cancelAnimationFrame(run);
          run = 0;
        }
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        mo.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
        if (reducedMql && reducedMql.removeEventListener) {
          reducedMql.removeEventListener('change', onReducedChange);
        }
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
        canvas.removeEventListener('lostpointercapture', onPointerCancel);
      },
    };
  }

  window.WorldSeed = { mount };
})();
