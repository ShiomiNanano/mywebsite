/* ============================================================================
   白日梦咖啡馆 · 绘空事 — 《索格诺世界海图》互动控制器 & 后台编排器 (world-atlas.js)
   设计要点：
   - 自然不规则海岸线（拒绝圆滑椭圆，采用多顶点岬角/峡湾/港湾/礁屿折线肌理）
   - 取消 2.5D 建筑简模，全部采用小巧精致、可自选形状与颜色的几何图钉
   - 纯粹地理海图：不置入「隐世众 / 幻梦牌 / 诺斯塔伽」
   - 提供前台 mount() 与店长后台所见即所得点图放点编排器 mountAdminEditor()
   ============================================================================ */
(function () {
  'use strict';

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function sanitizeAtlasProse(rawHtml) {
    const tpl = document.createElement('template');
    tpl.innerHTML = rawHtml || '';
    let imgCount = 0;
    tpl.content.querySelectorAll('figure').forEach(fig => {
      if (fig.querySelector('img')) { imgCount++; fig.remove(); }
    });
    tpl.content.querySelectorAll('img').forEach(img => { imgCount++; img.remove(); });
    tpl.content.querySelectorAll('a.wiki').forEach(a => {
      const span = document.createElement('span');
      span.className = 'wiki-nested-term';
      span.textContent = a.textContent;
      a.replaceWith(span);
    });
    return { html: tpl.innerHTML, imgCount };
  }

  function matchArticle(allSettings, cfg) {
    if (!cfg || !Array.isArray(allSettings)) return null;
    if (cfg.articleId != null && cfg.articleId !== '') {
      const exact = allSettings.find(s => String(s.id) === String(cfg.articleId));
      if (exact) return exact;
    }
    if (cfg.articleId === 'none') return null; // 后台明确设为仅地理注脚
    const titles = cfg.matchTitles || (cfg.name ? [cfg.name] : []);
    for (const t of titles) {
      const low = String(t).trim().toLowerCase();
      const hit = allSettings.find(s => String(s.title || '').trim().toLowerCase() === low);
      if (hit) return hit;
    }
    if (cfg.fallbackId != null) {
      const byId = allSettings.find(s => String(s.id) === String(cfg.fallbackId));
      if (byId) return byId;
    }
    return null;
  }

  /* ============================================================================
     小巧精致的几何图钉形状渲染器（7 种形状 × 任意自选颜色）
     ============================================================================ */
  function renderPinShapeSvg(shape, r, color, isFootnote) {
    const fill = isFootnote ? 'var(--atlas-paper)' : color;
    const stroke = isFootnote ? color : '#ffffff';
    const sw = (r * 0.28).toFixed(2);
    const rr = r.toFixed(2);

    switch (shape) {
      case 'star': {
        const outer = r * 1.25;
        const inner = r * 0.42;
        const d = `M 0 ${-outer.toFixed(2)} L ${inner.toFixed(2)} ${-inner.toFixed(2)} L ${outer.toFixed(2)} 0 L ${inner.toFixed(2)} ${inner.toFixed(2)} L 0 ${outer.toFixed(2)} L ${-inner.toFixed(2)} ${inner.toFixed(2)} L ${-outer.toFixed(2)} 0 L ${-inner.toFixed(2)} ${-inner.toFixed(2)} Z`;
        return `<path class="pin-glyph" d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      }
      case 'diamond': {
        const d = `M 0 ${(-r * 1.22).toFixed(2)} L ${(r * 1.05).toFixed(2)} 0 L 0 ${(r * 1.22).toFixed(2)} L ${(-r * 1.05).toFixed(2)} 0 Z`;
        return `<path class="pin-glyph" d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      }
      case 'hex': {
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          pts.push(`${(Math.cos(ang) * r * 1.1).toFixed(2)},${(Math.sin(ang) * r * 1.1).toFixed(2)}`);
        }
        return `<polygon class="pin-glyph" points="${pts.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      }
      case 'ring': {
        return `
          <circle class="pin-glyph" cx="0" cy="0" r="${(r * 1.08).toFixed(2)}" fill="var(--atlas-paper)" stroke="${color}" stroke-width="${(r * 0.42).toFixed(2)}"/>
          <circle cx="0" cy="0" r="${(r * 0.44).toFixed(2)}" fill="${color}"/>
        `;
      }
      case 'flag': {
        const h = r * 1.3;
        const d = `M ${(-r * 0.5).toFixed(2)} ${h.toFixed(2)} L ${(-r * 0.5).toFixed(2)} ${(-h).toFixed(2)} L ${(r * 1.15).toFixed(2)} ${(-h * 0.42).toFixed(2)} L ${(-r * 0.5).toFixed(2)} ${(h * 0.16).toFixed(2)}`;
        return `
          <circle cx="0" cy="0" r="${(r * 0.35).toFixed(2)}" fill="${color}" opacity="0.25"/>
          <path class="pin-glyph" d="${d}" fill="${fill}" stroke="${color}" stroke-width="${(r * 0.3).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>
        `;
      }
      case 'anchor': {
        const s = r;
        const d = `M 0 ${(-s * 0.95).toFixed(2)} L 0 ${(s * 0.95).toFixed(2)} M ${(-s * 0.65).toFixed(2)} ${(-s * 0.32).toFixed(2)} L ${(s * 0.65).toFixed(2)} ${(-s * 0.32).toFixed(2)} M ${(-s * 0.92).toFixed(2)} ${(s * 0.32).toFixed(2)} Q 0 ${(s * 1.25).toFixed(2)} ${(s * 0.92).toFixed(2)} ${(s * 0.32).toFixed(2)}`;
        return `
          <circle cx="0" cy="0" r="${(s * 1.15).toFixed(2)}" fill="var(--atlas-paper)" stroke="${color}" stroke-width="${(s * 0.24).toFixed(2)}"/>
          <path class="pin-glyph" d="${d}" fill="none" stroke="${color}" stroke-width="${(s * 0.34).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>
        `;
      }
      case 'circle':
      default:
        return `<circle class="pin-glyph" cx="0" cy="0" r="${rr}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    }
  }

  /* 全套日系手绘水彩海图资源（L1 世界总览 + L2 三大国 + L2.5 汐凪双屿 + 隐藏里世界诺斯塔伽） */
  const DEFAULT_ART_URLS = {
    world: '/media/world-overview-atlas.jpg?v=20261212',
    shionagi: '/media/shionagi-atlas.jpg?v=20261212',
    aurea: '/media/aurea-atlas.jpg?v=20261212',
    veloria: '/media/veloria-atlas.jpg?v=20261212',
    chenhai: '/media/chenhai-atlas.jpg?v=20261212b',
    nostalgia: '/media/nostalgia-atlas.jpg?v=20261212c',
  };

  /* ============================================================================
     分层无卡顿预加载与 GPU 预解码引擎（Image.decode + 空闲预热 + 悬停抢先解码）
     - 严格尊重省流模式（navigator.connection.saveData）
     - 避免首次进入设定页时 5 张大图同时抢带宽：首屏优先 L1，空闲后逐张静默预热 L2/L2.5
     ============================================================================ */
  const _artCache = new Map(); // url -> { img, ready, promise }

  function resolveArtUrls(artUrls) {
    return Object.assign({}, DEFAULT_ART_URLS, artUrls || {});
  }

  function isSaveDataEnabled() {
    try {
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      return Boolean(conn && conn.saveData);
    } catch (e) { return false; }
  }

  function preloadArtUrl(url, highPriority) {
    if (!url) return Promise.resolve(false);
    const existing = _artCache.get(url);
    if (existing) return existing.promise;

    const img = new Image();
    img.decoding = 'async';
    if (highPriority && 'fetchPriority' in img) {
      try { img.fetchPriority = 'high'; } catch (e) {}
    }

    const entry = { img, ready: false, promise: null };
    entry.promise = new Promise(resolve => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        entry.ready = ok;
        resolve(ok);
      };
      const decodeThenDone = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(() => done(true)).catch(() => done(true));
        } else {
          done(true);
        }
      };
      img.onload = decodeThenDone;
      img.onerror = () => done(false);
      img.src = url;
      if (img.complete && img.naturalWidth > 0) decodeThenDone();
    });

    _artCache.set(url, entry);
    return entry.promise;
  }

  function isArtReady(url) {
    const entry = _artCache.get(url);
    return Boolean(entry && entry.ready);
  }

  function preloadWorld(artUrls) {
    if (isSaveDataEnabled()) return Promise.resolve(false);
    const arts = resolveArtUrls(artUrls);
    return preloadArtUrl(arts.world, false);
  }

  function preloadRegion(key, artUrls, highPriority) {
    const arts = resolveArtUrls(artUrls);
    const targetKey = key === 'highseas' ? 'shionagi' : key;
    if (!arts[targetKey]) return Promise.resolve(false);
    return preloadArtUrl(arts[targetKey], Boolean(highPriority));
  }

  function preloadRegions(artUrls) {
    if (isSaveDataEnabled()) return Promise.resolve();
    const arts = resolveArtUrls(artUrls);
    const order = ['shionagi', 'aurea', 'veloria', 'chenhai'];
    let chain = Promise.resolve();
    order.forEach(k => {
      chain = chain.then(() => new Promise(res => {
        const run = () => preloadArtUrl(arts[k], false).then(() => res());
        if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1400 });
        else setTimeout(run, 140);
      }));
    });
    return chain;
  }

  function getPreloadState(artUrls) {
    const arts = resolveArtUrls(artUrls);
    const out = {};
    Object.keys(arts).forEach(k => {
      const e = _artCache.get(arts[k]);
      out[k] = e ? (e.ready ? 'ready' : 'loading') : 'idle';
    });
    return out;
  }

  function imgHrefAttr(url, deferArt) {
    if (!deferArt || isArtReady(url)) return `href="${escHtml(url)}"`;
    return `data-art-src="${escHtml(url)}"`;
  }

  /* ============================================================================
     四大地域交互热区（精准贴合 L1 水彩世界海图，静默透明、悬停柔光高亮）+ L2/L2.5 专属水彩精绘层
     ============================================================================ */
  function buildRegionTerrainSvg(regionId, DATA, artUrls, deferArt) {
    const arts = resolveArtUrls(artUrls);
    if (regionId === 'aurea') {
      return `
        <!-- L1 交互热区：奥里亚联邦（精准贴合水彩海图西北峡湾轮廓） -->
        <path class="atlas-l1-hit" d="M 0 0 L 548 0 L 496 86 L 520 144 L 468 202 L 516 254 L 444 282 L 368 232 L 320 226 L 352 296 L 266 322 L 194 314 L 116 276 L 54 328 L 0 364 Z"/>
        <!-- L2 专属：奥里亚联邦手绘水彩精细地图 -->
        <g class="reg-detail-layer region-art-layer" pointer-events="none">
          <image class="region-art-img" data-art-key="aurea" ${imgHrefAttr(arts.aurea, deferArt)} x="-40" y="-12" width="600" height="400" preserveAspectRatio="xMidYMid slice" mask="url(#aureaEdgeMask)"/>
        </g>
      `;
    }

    if (regionId === 'chenhai') {
      return `
        <!-- L1 交互热区：辰海共和国（东北群山大陆 + 西岸东海群岛链） -->
        <path class="atlas-l1-hit" d="M 982 0 L 1600 0 L 1600 508 L 1514 452 L 1432 418 L 1326 446 L 1222 442 L 1126 392 L 1034 368 L 992 278 L 1018 164 L 976 72 Z"/>
        <!-- L2 专属：辰海共和国中日融汇水彩精细地图 -->
        <g class="reg-detail-layer region-art-layer" pointer-events="none">
          <image class="region-art-img" data-art-key="chenhai" ${imgHrefAttr(arts.chenhai, deferArt)} x="960" y="-12" width="750" height="500" preserveAspectRatio="xMidYMid slice" mask="url(#chenhaiEdgeMask)"/>
        </g>
      `;
    }

    if (regionId === 'veloria') {
      return `
        <!-- L1 交互热区：维洛利亚合众国（左下角自然相连、怀抱镜湾的完整 C 形陆地，与手绘精细图完全同步） -->
        <path class="atlas-l1-hit" d="M 0 486 L 118 524 L 258 468 L 368 498 L 442 572 L 424 612 L 296 634 L 252 674 L 284 748 L 386 734 L 468 708 L 522 768 L 548 900 L 0 900 Z"/>
        <!-- L2 专属：维洛利亚合众国暮色霓虹手绘水彩精细地图 -->
        <g class="reg-detail-layer region-art-layer" pointer-events="none">
          <image class="region-art-img is-veloria-art" data-art-key="veloria" ${imgHrefAttr(arts.veloria, deferArt)} x="-40" y="588" width="600" height="400" preserveAspectRatio="xMidYMid slice" mask="url(#veloriaEdgeMask)"/>
        </g>
      `;
    }

    // 中央公海群岛（L1 热区覆盖整片精致散落的小型群岛；L2 温柔圈出位于 (838, 500) 的手绘汐凪双屿；L2.5 切入高清手绘汐凪双屿）
    return `
      <ellipse class="highseas-hit-area" cx="816" cy="496" rx="242" ry="206"/>

      <!-- 【汐凪双屿】独立交互组：精准锚定在水彩世界海图 (835, 498) 处的精致双屿上 -->
      <g class="shionagi-focus-group" data-subfocus="shionagi" role="button" tabindex="0" aria-label="深入放大汐凪双屿">
        <circle class="shionagi-official-ring" cx="835" cy="498" r="44"/>
        <circle class="shionagi-pulse-ring" cx="835" cy="498" r="50"/>
        <!-- L2 公海群岛视图下突出显示的「汐凪双屿」浮动指示签 -->
        <g class="shionagi-l2-callout" transform="translate(835 439)">
          <rect class="sl2-bg" x="-52" y="-13" width="104" height="24" rx="12"/>
          <text class="sl2-txt" x="0" y="3">✦ 汐凪双屿 · 点此放大</text>
        </g>

        <!-- L2.5 专属：手绘日系水彩俯视「汐凪双屿」精细地图 -->
        <g class="shionagi-detail-layer shionagi-art-layer" pointer-events="none">
          <image class="shionagi-art-img region-art-img" data-art-key="shionagi" ${imgHrefAttr(arts.shionagi, deferArt)} x="750" y="450" width="100" height="100" preserveAspectRatio="xMidYMid meet" mask="url(#shionagiEdgeMask)"/>
          <polygon class="tower-beam" points="765.2,530.5 744,521 744,540"/>
        </g>
      </g>
    `;
  }

  /* 生成单枚小巧图钉的 SVG 片段（供前台海图与后台编排器共用） */
  function buildPinNodeSvg(lm, regionId, isFootnote, isSelected) {
    const isShionagi = regionId === 'highseas';
    // 小巧克制的几何图钉尺寸
    const pinR = isShionagi ? 1.15 : 4.2;
    const haloR = isShionagi ? 2.5 : 8.6;
    const fontSize = isShionagi ? 2.05 : 9.8;
    const labelPadY = isShionagi ? 3.8 : 15.8;
    const bgH = isShionagi ? 3.0 : 13.8;
    const bgRx = isShionagi ? 1.3 : 6.5;
    const color = lm.color || '#2e749e';
    const shape = lm.shape || 'diamond';
    const label = lm.short || lm.name || '地标';
    const labelW = Math.max(label.length * (isShionagi ? 2.25 : 10.6) + (isShionagi ? 2.6 : 11), isShionagi ? 8.2 : 38);

    return `
      <g class="atlas-pin${isFootnote ? ' is-footnote' : ''}${isSelected ? ' is-active' : ''}" data-pin-region="${regionId}" data-pin-id="${escHtml(lm.id)}" style="--pin-c:${escHtml(color)}" transform="translate(${Number(lm.x).toFixed(2)} ${Number(lm.y).toFixed(2)})">
        <circle class="pin-halo" cx="0" cy="0" r="${haloR}"/>
        ${renderPinShapeSvg(shape, pinR, color, isFootnote)}
        <rect class="pin-label-bg" x="${(-labelW / 2).toFixed(2)}" y="${(labelPadY - bgH + (isShionagi ? 0.55 : 1.4)).toFixed(2)}" width="${labelW.toFixed(2)}" height="${bgH}" rx="${bgRx}" stroke-width="${isShionagi ? 0.22 : 0.65}"/>
        <text class="pin-label-txt" x="0" y="${labelPadY}" font-size="${fontSize}">${escHtml(label)}</text>
      </g>
    `;
  }

  /* ============================================================================
     前台主挂载函数：window.WorldAtlas.mount(container, ctx)
     ============================================================================ */
  function mount(container, ctx) {
    const DATA = window.WorldAtlasData;
    if (!container || !DATA) return null;

    const isPreview = ctx.isPreview !== false;
    const regions = DATA.getEffectiveRegions(isPreview ? ctx.customConfig : (ctx.customConfig || null));
    const allSettings = ctx.allSettings || [];
    const getArticle = ctx.getArticle;
    const playSfx = ctx.playSfx || function () {};
    const stateCache = ctx.articlesCache || new Map();

    let realm = 'sognor'; // 'sognor' | 'nostalgia'
    let tearing = false;
    let tearTimers = [];
    let zoomLevel = 'world';
    let zoomRegionId = null;
    let selectedItem = null;
    let curViewBox = DATA.WORLD_VIEWBOX.slice();
    let tweenRaf = 0;
    let loadSeq = 0;
    const NOSTALGIA = DATA.NOSTALGIA_REALM || null;

    function getRegion(id) {
      return regions.find(r => r.id === id) || null;
    }

    function regionAccentVar(id) {
      if (id === 'aurea') return 'var(--reg-aurea)';
      if (id === 'chenhai') return 'var(--reg-chenhai)';
      if (id === 'veloria') return 'var(--reg-veloria)';
      return 'var(--reg-tide)';
    }

    function animateViewBox(targetBox) {
      cancelAnimationFrame(tweenRaf);
      const from = curViewBox.slice();
      const to = targetBox.slice();
      const dur = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 10 : 640;
      const start = performance.now();
      const svg = container.querySelector('#atlasSvg');
      if (!svg) return;

      function ease(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      }
      function step(now) {
        const p = Math.min(1, (now - start) / dur);
        const k = ease(p);
        curViewBox = [
          from[0] + (to[0] - from[0]) * k,
          from[1] + (to[1] - from[1]) * k,
          from[2] + (to[2] - from[2]) * k,
          from[3] + (to[3] - from[3]) * k,
        ];
        svg.setAttribute('viewBox', curViewBox.map(v => v.toFixed(2)).join(' '));
        if (p < 1) tweenRaf = requestAnimationFrame(step);
      }
      tweenRaf = requestAnimationFrame(step);
    }

    function renderSvgHtml() {
      const regionsSvg = regions.map(reg => {
        const isHighSeas = reg.id === 'highseas';
        const pinsHtml = (reg.landmarks || []).map(lm => {
          const hit = matchArticle(allSettings, lm);
          return buildPinNodeSvg(lm, reg.id, !hit, false);
        }).join('');

        const detailClass = isHighSeas ? 'shionagi-detail-layer' : 'reg-detail-layer';
        const bannerW = Math.max(reg.name.length * 36 + 54, 186);
        return `
          <g class="atlas-region" data-region="${reg.id}" role="button" tabindex="0" aria-label="探索${escHtml(reg.name)}">
            ${buildRegionTerrainSvg(reg.id, DATA, ctx.artUrls, true)}
            <g class="${detailClass}">
              ${pinsHtml}
            </g>
            <g class="reg-banner" transform="translate(${reg.labelPos.x} ${reg.labelPos.y})">
              <rect class="reg-banner-bg" x="${-bannerW / 2}" y="-26" width="${bannerW}" height="52" rx="26"/>
              <text class="reg-banner-zh" x="0" y="10">${escHtml(reg.name)}</text>
            </g>
          </g>
        `;
      }).join('');

      const nostalgiaEchoSvg = NOSTALGIA ? (NOSTALGIA.echoes || []).map((ec, idx) => {
        const lbl = ec.short || ec.name;
        const lblW = Math.max(lbl.length * 11 + 18, 72);
        return `
          <g class="nostalgia-echo-pin" data-echo-id="${escHtml(ec.id)}" role="button" tabindex="0" aria-label="残响坐标：${escHtml(ec.name)}" transform="translate(${Number(ec.x).toFixed(1)} ${Number(ec.y).toFixed(1)})" style="--echo-delay:${(idx * 0.85).toFixed(2)}s">
            <circle class="ne-hit" cx="0" cy="0" r="24"/>
            <circle class="ne-ring-outer" cx="0" cy="0" r="16"/>
            <circle class="ne-ring-inner" cx="0" cy="0" r="8.5"/>
            <path class="ne-cross" d="M -5 0 L 5 0 M 0 -5 L 0 5"/>
            <circle class="ne-core" cx="0" cy="0" r="2.6"/>
            <g class="ne-label">
              <rect class="ne-label-bg" x="${(-lblW / 2).toFixed(1)}" y="19" width="${lblW.toFixed(1)}" height="21" rx="10.5"/>
              <text class="ne-label-txt" x="0" y="33.2">${escHtml(lbl)}</text>
            </g>
          </g>
        `;
      }).join('') : '';

      const worldPar = (window.innerWidth > 980) ? 'xMidYMid slice' : 'xMidYMid meet';
      const arts = resolveArtUrls(ctx.artUrls);
      return `
        <svg class="atlas-svg" id="atlasSvg" viewBox="${DATA.WORLD_VIEWBOX.join(' ')}" preserveAspectRatio="${worldPar}" aria-label="索格诺世界海图">
          <defs>
            <linearGradient id="atlasLighthouseBeam" x1="100%" y1="50%" x2="0%" y2="50%">
              <stop offset="0%" stop-color="#ffe7a3" stop-opacity="0.88"/>
              <stop offset="100%" stop-color="#ffe7a3" stop-opacity="0"/>
            </linearGradient>
            <radialGradient id="shionagiFeatherGrad" cx="50%" cy="50%" r="50%">
              <stop offset="82%" stop-color="#ffffff" stop-opacity="1"/>
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
            </radialGradient>
            <mask id="shionagiEdgeMask" maskContentUnits="objectBoundingBox">
              <rect x="0" y="0" width="1" height="1" fill="url(#shionagiFeatherGrad)"/>
            </mask>
            <!-- 奥里亚专用右下海面羽化遮罩（左上 100% 实色贴边，仅右缘与底缘海面柔化融合） -->
            <linearGradient id="fadeRightToBlack" x1="0.88" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
              <stop offset="100%" stop-color="#000000" stop-opacity="1"/>
            </linearGradient>
            <linearGradient id="fadeBottomToBlack" x1="0" y1="0.88" x2="0" y2="1">
              <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
              <stop offset="100%" stop-color="#000000" stop-opacity="1"/>
            </linearGradient>
            <mask id="aureaEdgeMask" maskContentUnits="objectBoundingBox">
              <rect x="0" y="0" width="1" height="1" fill="#ffffff"/>
              <rect x="0" y="0" width="1" height="1" fill="url(#fadeRightToBlack)"/>
              <rect x="0" y="0" width="1" height="1" fill="url(#fadeBottomToBlack)"/>
            </mask>
            <!-- 维洛利亚专用右上暮海羽化遮罩（左下 100% 实色贴边，仅顶缘与右缘暮海柔化融合） -->
            <linearGradient id="fadeTopToBlack" x1="0" y1="0.12" x2="0" y2="0">
              <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
              <stop offset="100%" stop-color="#000000" stop-opacity="1"/>
            </linearGradient>
            <mask id="veloriaEdgeMask" maskContentUnits="objectBoundingBox">
              <rect x="0" y="0" width="1" height="1" fill="#ffffff"/>
              <rect x="0" y="0" width="1" height="1" fill="url(#fadeRightToBlack)"/>
              <rect x="0" y="0" width="1" height="1" fill="url(#fadeTopToBlack)"/>
            </mask>
            <!-- 辰海专用羽化遮罩（上下 100% 贴边，左缘海面与右缘云雾山岚柔化衔接） -->
            <linearGradient id="fadeLeftToBlack" x1="0.10" y1="0" x2="0" y2="0">
              <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
              <stop offset="100%" stop-color="#000000" stop-opacity="1"/>
            </linearGradient>
            <mask id="chenhaiEdgeMask" maskContentUnits="objectBoundingBox">
              <rect x="0" y="0" width="1" height="1" fill="#ffffff"/>
              <rect x="0" y="0" width="1" height="1" fill="url(#fadeLeftToBlack)"/>
              <rect x="0" y="0" width="1" height="1" fill="url(#fadeRightToBlack)"/>
            </mask>
          </defs>
          <!-- L1/L2公海 手绘水彩世界海图底画（含手绘流畅海岸线、水彩海色、航线、左下相连维洛利亚与指南针） -->
          <image class="world-overview-art region-art-img" href="${escHtml(arts.world)}" x="0" y="0" width="1600" height="900" preserveAspectRatio="xMidYMid slice"/>
          ${regionsSvg}
          <!-- 隐藏里世界：《诺斯塔伽 · 残响星图》（默认完全隐藏，仅点击右下角星历胶囊撕裂切入后显现） -->
          <g class="nostalgia-realm-layer" aria-hidden="true">
            <image class="nostalgia-art-img" data-art-key="nostalgia" ${imgHrefAttr(arts.nostalgia, true)} x="0" y="0" width="1600" height="900" preserveAspectRatio="xMidYMid slice"/>
            <rect class="nostalgia-bg-hit" data-nostalgia-lore="1" x="0" y="0" width="1600" height="900"/>
            ${nostalgiaEchoSvg}
          </g>
        </svg>
      `;
    }

    const ashSpecksHtml = Array.from({ length: 18 }, (_, i) => {
      const left = ((i * 37 + 11) % 94) + 3;
      const delay = ((i * 0.73) % 7.2).toFixed(2);
      const dur = (7.5 + (i % 5) * 1.9).toFixed(2);
      const sz = (2 + (i % 3) * 1.1).toFixed(1);
      return `<i class="atlas-ash-speck" style="--al:${left}%;--ad:${delay}s;--at:${dur}s;--as:${sz}px"></i>`;
    }).join('');

    container.innerHTML = `
      <div class="world-atlas-shell">
        <div class="atlas-stage-card" id="atlasStage" data-realm="sognor" data-zoom-mode="world" data-zoom-region="world">
          <div class="atlas-topbar">
            <div class="atlas-top-btns">
              <button type="button" class="atlas-reopen-btn" id="atlasReopenBtn" hidden>📖 展开设定</button>
              <button type="button" class="atlas-back-btn" id="atlasStepBackBtn" hidden>← 公海群岛</button>
              <button type="button" class="atlas-back-btn" id="atlasResetBtn" hidden>← 世界海图</button>
              <button type="button" class="atlas-nostalgia-btn" id="atlasNostalgiaLoreBtn" hidden>◈ 诺斯塔伽残档</button>
              <button type="button" class="atlas-nostalgia-btn is-return" id="atlasReturnSognorBtn" hidden>↺ 返回索格诺</button>
            </div>
          </div>

          <div class="atlas-search-hits" id="atlasSearchHits"></div>

          <div class="atlas-svg-wrap">
            ${renderSvgHtml()}
          </div>

          <!-- 诺斯塔伽专属灰烬浮尘层（平时隐藏） -->
          <div class="atlas-ash-layer" aria-hidden="true">${ashSpecksHtml}</div>

          <!-- 纯数据错乱撕裂转场层（点击星历胶囊触发，无文字，模拟信号崩溃与重组） -->
          <div class="atlas-glitch-veil" id="atlasGlitchVeil" aria-hidden="true">
            <div class="agv-scanlines"></div>
            <div class="agv-slice is-a"></div>
            <div class="agv-slice is-b"></div>
            <div class="agv-slice is-c"></div>
            <div class="agv-slice is-d"></div>
            <div class="agv-blocks"></div>
            <div class="agv-blackout"></div>
          </div>

          <div class="atlas-legend-bar">
            <span></span>
            <button type="button" class="atlas-legend-pill atlas-era-trigger" id="atlasEraBtn" aria-label="星历 230 年 · 索格诺海域">星历 230 年 · 索格诺海域</button>
          </div>

          <!-- 按需滑出的右侧和纸设定抽屉（L1 全宽总览时隐藏，仅点击地域/图钉/人物后优雅浮现） -->
          <aside class="atlas-inspector" id="atlasInspector" aria-live="polite" aria-hidden="true">
            <div class="ai-head">
              <div class="ai-head-top">
                <span class="ai-kicker" id="aiKicker">WORLD ATLAS</span>
                <div class="ai-head-actions">
                  <button type="button" class="ai-back-inline" id="aiBackBtn" hidden>← 返回</button>
                  <button type="button" class="ai-close-btn" id="aiCloseBtn" title="收起设定栏（看完整地图）" aria-label="收起设定栏">✕</button>
                </div>
              </div>
              <h2 class="ai-title" id="aiTitle">索格诺的现世</h2>
              <p class="ai-sub" id="aiSub"></p>
            </div>
            <div class="ai-body" id="aiBody"></div>
            <div class="ai-foot" id="aiFoot" hidden>
              <span class="ai-foot-hint" id="aiFootHint"></span>
              <a class="jp-btn is-sm is-primary" id="aiFullLink" href="#/settings">查看完整词条 →</a>
            </div>
          </aside>
        </div>
      </div>
    `;

    const stageEl = container.querySelector('#atlasStage');
    const inspectorEl = container.querySelector('#atlasInspector');
    const reopenBtn = container.querySelector('#atlasReopenBtn');
    const stepBackBtn = container.querySelector('#atlasStepBackBtn');
    const resetBtn = container.querySelector('#atlasResetBtn');
    const nostalgiaLoreBtn = container.querySelector('#atlasNostalgiaLoreBtn');
    const returnSognorBtn = container.querySelector('#atlasReturnSognorBtn');
    const eraBtn = container.querySelector('#atlasEraBtn');
    const glitchVeil = container.querySelector('#atlasGlitchVeil');
    const searchHitsEl = container.querySelector('#atlasSearchHits');

    const aiKicker = container.querySelector('#aiKicker');
    const aiBackBtn = container.querySelector('#aiBackBtn');
    const aiCloseBtn = container.querySelector('#aiCloseBtn');
    const aiTitle = container.querySelector('#aiTitle');
    const aiSub = container.querySelector('#aiSub');
    const aiBody = container.querySelector('#aiBody');
    const aiFoot = container.querySelector('#aiFoot');
    const aiFootHint = container.querySelector('#aiFootHint');
    const aiFullLink = container.querySelector('#aiFullLink');

    function setInspectorOpen(open) {
      if (!inspectorEl) return;
      inspectorEl.classList.toggle('is-open', !!open);
      inspectorEl.setAttribute('aria-hidden', String(!open));
      if (reopenBtn) reopenBtn.hidden = !!open || realm === 'nostalgia' || zoomLevel === 'world';
    }

    function setActiveEchoVisual(echoId) {
      container.querySelectorAll('.nostalgia-echo-pin').forEach(el => {
        el.classList.toggle('is-active', Boolean(echoId) && el.getAttribute('data-echo-id') === echoId);
      });
    }

    function setActivePinVisual(pinId) {
      container.querySelectorAll('.atlas-pin').forEach(p => {
        p.classList.toggle('is-active', pinId && p.getAttribute('data-pin-id') === pinId);
      });
    }

    function renderOverviewInspector() {
      // L1 全宽世界海图下不再占用右侧导览栏，让海图舒展铺满整页
      setInspectorOpen(false);
    }

    async function loadArticleProse(articleMeta) {
      if (!articleMeta) return null;
      const key = String(articleMeta.id);
      let full = stateCache.get(key) || null;
      if (!full && typeof getArticle === 'function') {
        try { full = await getArticle(articleMeta.id); } catch (e) { full = null; }
      }
      return full;
    }

    function renderRegionSubListsHtml(reg, activeLmId, activeCharName) {
      const lmHtml = (reg.landmarks || []).map(lm => {
        const hit = matchArticle(allSettings, lm);
        const isOn = activeLmId === lm.id;
        const shMeta = DATA.PIN_SHAPES.find(x => x.id === lm.shape) || DATA.PIN_SHAPES[0];
        return `
          <button type="button" class="ai-lm-chip${hit ? ' is-entry' : ''}${isOn ? ' is-active' : ''}" data-jump-pin="${escHtml(lm.id)}" data-jump-region="${reg.id}">
            <span style="color:${escHtml(lm.color || 'var(--accent)')}">${shMeta.glyph}</span>
            <span>${escHtml(lm.name)}</span>
            <span class="lm-tag">${hit ? '词条' : '注脚'}</span>
          </button>
        `;
      }).join('');

      const charHtml = (reg.characters || []).map(name => {
        const hit = matchArticle(allSettings, { name });
        const locked = hit && Number(hit.locked);
        const isOn = activeCharName === name;
        const sealChar = name.slice(-1);
        return `
          <button type="button" class="ai-char-pill${locked ? ' is-locked' : ''}${isOn ? ' is-active' : ''}" data-jump-char="${escHtml(name)}" data-jump-region="${reg.id}">
            <span class="ai-char-seal">${locked ? '🔒' : escHtml(sealChar)}</span>
            <span>${escHtml(name)}</span>
          </button>
        `;
      }).join('');

      return `
        <div>
          <div class="ai-section-label"><span>附属地标与机构（点击地图图钉或标签）</span><span>${(reg.landmarks || []).length} 处</span></div>
          <div class="ai-chip-wrap">${lmHtml || '<span style="font-size:12px;color:var(--ink-3)">暂无标注地标</span>'}</div>
        </div>
        <div>
          <div class="ai-section-label"><span>此地人物</span><span>${(reg.characters || []).length} 位</span></div>
          <div class="ai-char-grid">${charHtml || '<span style="font-size:12px;color:var(--ink-3)">暂无归属人物</span>'}</div>
        </div>
      `;
    }

    function showHighSeasArchipelagoInspector(reg) {
      loadSeq++;
      selectedItem = { type: 'highseas', regionId: reg.id, id: reg.id };
      setActivePinVisual(null);
      setInspectorOpen(true);

      aiKicker.textContent = `${reg.code} · ${reg.badge}`;
      aiTitle.textContent = '公海群岛';
      aiSub.textContent = '不受三大国任何一方管辖的广袤公海海域，十余座大小不一的岛屿散落其间。';
      aiBackBtn.hidden = false;
      aiBackBtn.textContent = '← 世界海图';
      aiBackBtn.dataset.backTarget = 'world';
      aiFoot.hidden = true;

      aiBody.innerHTML = `
        <div class="ai-prose">
          <p>在奥里亚联邦、辰海共和国与维洛利亚合众国的海域交界处，横亘着一片被商船与渔民统称为「公海群岛」的辽阔水域。这里没有统一国界，岛屿各自自治、彼此以渡轮与渔船维系往来。</p>
          <p>在官方航图上，位于群岛中偏南隅的 <strong>汐凪双屿</strong> 甚至只被随手圈了一道淡灰色的圆——没有人口数，没有行政归属，却正是《绘空事》故事展开的舞台。</p>
        </div>

        <button type="button" class="ai-shionagi-cta" data-enter-shionagi="1">
          <div class="asc-left">
            <span class="asc-kicker">✦ 重点岛屿 · 二次聚焦</span>
            <strong>深入探索：汐凪双屿精细地图</strong>
            <span>展开汐凪主岛、鲸落屿、跨海大桥及全岛地标坐标</span>
          </div>
          <span class="asc-go">放大 →</span>
        </button>

        <div>
          <div class="ai-section-label"><span>汐凪双屿附属地标快捷入口</span><span>${(reg.landmarks || []).length} 处</span></div>
          <div class="ai-chip-wrap">
            ${(reg.landmarks || []).map(lm => {
              const hit = matchArticle(allSettings, lm);
              const shMeta = DATA.PIN_SHAPES.find(x => x.id === lm.shape) || DATA.PIN_SHAPES[0];
              return `<button type="button" class="ai-lm-chip${hit ? ' is-entry' : ''}" data-jump-pin="${escHtml(lm.id)}" data-jump-region="highseas"><span style="color:${escHtml(lm.color || 'var(--accent)')}">${shMeta.glyph}</span><span>${escHtml(lm.name)}</span><span class="lm-tag">${hit ? '词条' : '注脚'}</span></button>`;
            }).join('')}
          </div>
        </div>
      `;
    }

    async function showRegionInspector(reg, isShionagiSub) {
      const seq = ++loadSeq;
      selectedItem = { type: 'region', regionId: reg.id, id: isShionagiSub ? 'shionagi' : reg.id };
      setActivePinVisual(null);
      setInspectorOpen(true);

      const artMeta = matchArticle(allSettings, reg);
      const sub = isShionagiSub && reg.subFocus ? reg.subFocus : null;
      aiKicker.textContent = sub ? `${sub.code} · ${sub.badge}` : `${reg.code} · ${reg.badge}`;
      aiTitle.textContent = sub ? sub.name : reg.name;
      aiSub.textContent = sub ? sub.tagline : reg.tagline;
      aiBackBtn.hidden = false;
      if (sub) {
        aiBackBtn.textContent = '← 公海群岛';
        aiBackBtn.dataset.backTarget = 'highseas';
      } else {
        aiBackBtn.textContent = '← 世界海图';
        aiBackBtn.dataset.backTarget = 'world';
      }

      if (artMeta && !Number(artMeta.locked)) {
        aiFoot.hidden = false;
        aiFootHint.textContent = '点击左侧小图钉查看附属设定';
        aiFullLink.href = '#/read/' + artMeta.id;
        aiFullLink.textContent = '完整词条 →';
      } else {
        aiFoot.hidden = true;
      }

      const subLists = renderRegionSubListsHtml(reg, null, null);
      aiBody.innerHTML = `<div class="ai-prose" id="aiProseSlot"><p style="color:var(--ink-3)">正在展开地域档案…</p></div>${subLists}`;

      const full = await loadArticleProse(artMeta);
      if (seq !== loadSeq) return;
      const slot = container.querySelector('#aiProseSlot');
      if (!slot) return;
      if (full && full.content) {
        const clean = sanitizeAtlasProse(full.content);
        slot.innerHTML = clean.html + (clean.imgCount ? `<div class="ai-prose-img-hint">本词条含 ${clean.imgCount} 张设定插图，点右下角「完整词条」查看原图。</div>` : '');
      } else {
        slot.innerHTML = `<p>${escHtml(sub ? sub.tagline : reg.tagline)}</p>`;
      }
    }

    async function showLandmarkInspector(reg, lm) {
      const seq = ++loadSeq;
      selectedItem = { type: 'landmark', regionId: reg.id, id: lm.id };
      setActivePinVisual(lm.id);
      setInspectorOpen(true);
      playSfx('paperPeek');

      const displayRegionName = reg.id === 'highseas' ? '汐凪双屿' : reg.name;
      const artMeta = matchArticle(allSettings, lm);
      aiKicker.textContent = `${displayRegionName} · ${artMeta ? '附属正式词条' : '地理风物注脚'}`;
      aiTitle.textContent = lm.name;
      aiSub.textContent = (lm.footnote && lm.footnote.subtitle) ? lm.footnote.subtitle : displayRegionName;
      aiBackBtn.hidden = false;
      aiBackBtn.textContent = `← 返回${displayRegionName}`;
      aiBackBtn.dataset.backTarget = reg.id === 'highseas' ? 'shionagi' : ('region:' + reg.id);

      const subLists = renderRegionSubListsHtml(reg, lm.id, null);

      if (artMeta && Number(artMeta.locked)) {
        playSfx('sealLock');
        aiFoot.hidden = true;
        aiBody.innerHTML = `
          <div class="ai-locked-box">
            <span class="alb-ico">🔒</span>
            <strong>剧透封印中</strong>
            <p>该附属设定涉及后续剧情，暂未开放阅览。</p>
          </div>
          ${subLists}
        `;
        return;
      }

      if (artMeta) {
        aiFoot.hidden = false;
        aiFootHint.textContent = '已关联世界观辞典正式词条';
        aiFullLink.href = '#/read/' + artMeta.id;
        aiFullLink.textContent = '完整词条 →';
        aiBody.innerHTML = `<div class="ai-prose" id="aiProseSlot"><p style="color:var(--ink-3)">正在翻阅词条笺…</p></div>${subLists}`;

        const full = await loadArticleProse(artMeta);
        if (seq !== loadSeq) return;
        const slot = container.querySelector('#aiProseSlot');
        if (slot && full && full.content) {
          const clean = sanitizeAtlasProse(full.content);
          slot.innerHTML = clean.html + (clean.imgCount ? `<div class="ai-prose-img-hint">本词条含 ${clean.imgCount} 张设定插图，点右下角「完整词条」查看原图。</div>` : '');
        }
      } else {
        aiFoot.hidden = true;
        const fn = lm.footnote || { summary: '暂未收录独立词条。', tags: [] };
        aiBody.innerHTML = `
          <div class="ai-footnote-box">
            <span class="ai-footnote-badge">地理注脚 · 可随时在后台「海图编排」中改绑正式词条</span>
            <div class="ai-prose"><p>${escHtml(fn.summary || '暂无简介。')}</p></div>
            ${fn.tags && fn.tags.length ? `<div class="ai-footnote-tags">${fn.tags.map(t => `<span>#${escHtml(t)}</span>`).join('')}</div>` : ''}
          </div>
          ${subLists}
        `;
      }
    }

    async function showCharacterInspector(reg, charName) {
      const seq = ++loadSeq;
      selectedItem = { type: 'char', regionId: reg.id, id: charName };
      setActivePinVisual(null);
      setInspectorOpen(true);

      const displayRegionName = reg.id === 'highseas' ? '汐凪双屿' : reg.name;
      const artMeta = matchArticle(allSettings, { name: charName });
      aiKicker.textContent = `${displayRegionName} · 此地人物`;
      aiTitle.textContent = charName;
      aiSub.textContent = artMeta && artMeta.excerpt ? artMeta.excerpt.slice(0, 44) + '…' : '关联人物档案';
      aiBackBtn.hidden = false;
      aiBackBtn.textContent = `← 返回${displayRegionName}`;
      aiBackBtn.dataset.backTarget = reg.id === 'highseas' ? 'shionagi' : ('region:' + reg.id);

      const subLists = renderRegionSubListsHtml(reg, null, charName);

      if (!artMeta) {
        aiFoot.hidden = true;
        aiBody.innerHTML = `<div class="ai-footnote-box"><p style="margin:0;font-size:13px">该人物暂未收录独立词条。</p></div>${subLists}`;
        return;
      }
      if (Number(artMeta.locked)) {
        playSfx('sealLock');
        aiFoot.hidden = true;
        aiBody.innerHTML = `
          <div class="ai-locked-box">
            <span class="alb-ico">🔒</span>
            <strong>人物档案封印中</strong>
            <p>「${escHtml(charName)}」的详细档案将在主线剧情推进后解封。</p>
          </div>
          ${subLists}
        `;
        return;
      }

      playSfx('paperPeek');
      aiFoot.hidden = false;
      aiFootHint.textContent = '人物设定档案';
      aiFullLink.href = '#/read/' + artMeta.id;
      aiFullLink.textContent = '完整人物页 →';
      aiBody.innerHTML = `<div class="ai-prose" id="aiProseSlot"><p style="color:var(--ink-3)">正在展开人物笺…</p></div>${subLists}`;

      const full = await loadArticleProse(artMeta);
      if (seq !== loadSeq) return;
      const slot = container.querySelector('#aiProseSlot');
      if (slot && full && full.content) {
        const clean = sanitizeAtlasProse(full.content);
        slot.innerHTML = clean.html + (clean.imgCount ? `<div class="ai-prose-img-hint">本词条含 ${clean.imgCount} 张设定插图，点右下角「完整人物页」查看原图。</div>` : '');
      }
    }

    function hydrateArtKey(key, immediate) {
      const targetKey = key === 'highseas' ? 'shionagi' : key;
      const imgEl = container.querySelector(`image[data-art-key="${targetKey}"]`);
      if (!imgEl) return;
      const src = imgEl.getAttribute('data-art-src');
      if (!src) return;
      if (immediate || isArtReady(src)) {
        imgEl.setAttribute('href', src);
        imgEl.removeAttribute('data-art-src');
        preloadArtUrl(src, true);
        return;
      }
      preloadArtUrl(src, true).then(() => {
        if (imgEl.isConnected && imgEl.getAttribute('data-art-src')) {
          imgEl.setAttribute('href', src);
          imgEl.removeAttribute('data-art-src');
        }
      });
    }

    function zoomToRegion(regionId, optLandmarkId) {
      const reg = getRegion(regionId);
      if (!reg) return;
      hydrateArtKey(reg.id, true);
      if (regionId === 'highseas' && optLandmarkId) {
        zoomToShionagi(optLandmarkId);
        return;
      }
      zoomLevel = 'region';
      zoomRegionId = reg.id;
      stageEl.setAttribute('data-zoom-mode', 'region');
      stageEl.setAttribute('data-zoom-region', reg.id);
      resetBtn.hidden = false;
      stepBackBtn.hidden = true;

      container.querySelectorAll('.atlas-region').forEach(g => {
        g.classList.toggle('is-focused', g.getAttribute('data-region') === reg.id);
      });
      const svg = container.querySelector('#atlasSvg');
      if (svg) {
        const par = (reg.id === 'aurea' || reg.id === 'chenhai') ? 'xMinYMin meet' : (reg.id === 'veloria' ? 'xMinYMax meet' : 'xMidYMid meet');
        svg.setAttribute('preserveAspectRatio', par);
      }
      animateViewBox(reg.zoomBox);
      playSfx('pageTurn');

      if (reg.id === 'highseas') {
        showHighSeasArchipelagoInspector(reg);
        return;
      }
      if (optLandmarkId) {
        const lm = (reg.landmarks || []).find(x => x.id === optLandmarkId);
        if (lm) { showLandmarkInspector(reg, lm); return; }
      }
      showRegionInspector(reg, false);
    }

    function zoomToShionagi(optLandmarkId) {
      const reg = getRegion('highseas');
      if (!reg || !reg.subFocus) return;
      hydrateArtKey('shionagi', true);
      zoomLevel = 'shionagi';
      zoomRegionId = 'highseas';
      stageEl.setAttribute('data-zoom-mode', 'region');
      stageEl.setAttribute('data-zoom-region', 'shionagi');
      resetBtn.hidden = false;
      stepBackBtn.hidden = false;

      container.querySelectorAll('.atlas-region').forEach(g => {
        g.classList.toggle('is-focused', g.getAttribute('data-region') === 'highseas');
      });
      const svg = container.querySelector('#atlasSvg');
      if (svg) svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      animateViewBox(reg.subFocus.zoomBox);
      playSfx('starlight');

      if (optLandmarkId) {
        const lm = (reg.landmarks || []).find(x => x.id === optLandmarkId);
        if (lm) { showLandmarkInspector(reg, lm); return; }
      }
      showRegionInspector(reg, true);
    }

    function renderNostalgiaEchoListHtml(activeEchoId) {
      if (!NOSTALGIA || !NOSTALGIA.echoes) return '';
      return `
        <div class="ai-sub-section">
          <div class="ai-sub-title">
            <span>残响坐标（点击定位或查阅）</span>
            <span>${NOSTALGIA.echoes.length} 处</span>
          </div>
          <div class="ai-pin-chips">
            ${NOSTALGIA.echoes.map(ec => `
              <button type="button" class="ai-pin-chip is-nostalgia-chip${activeEchoId === ec.id ? ' is-active' : ''}" data-open-echo="${escHtml(ec.id)}">
                <span class="ai-pin-sym">◈</span>
                <span>${escHtml(ec.name)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    async function showNostalgiaOverviewInspector() {
      if (!NOSTALGIA) return;
      const seq = ++loadSeq;
      selectedItem = { type: 'nostalgia-lore', id: 'nostalgia' };
      setActivePinVisual(null);
      setActiveEchoVisual(null);
      setInspectorOpen(true);

      const artMeta = matchArticle(allSettings, NOSTALGIA);
      aiKicker.textContent = NOSTALGIA.badge;
      aiTitle.textContent = NOSTALGIA.name;
      aiSub.textContent = NOSTALGIA.tagline;
      aiBackBtn.hidden = true;

      const echoList = renderNostalgiaEchoListHtml(null);
      if (artMeta && !Number(artMeta.locked)) {
        aiFoot.hidden = false;
        aiFootHint.textContent = '已抹除世界的残存记录';
        aiFullLink.href = '#/read/' + artMeta.id;
        aiFullLink.textContent = '完整档案 →';
        aiBody.innerHTML = `<div class="ai-prose" id="aiProseSlot"><p style="color:var(--ink-3)">正在解码残存信号…</p></div>${echoList}`;
        const full = await loadArticleProse(artMeta);
        if (seq !== loadSeq) return;
        const slot = container.querySelector('#aiProseSlot');
        if (slot && full && full.content) {
          const clean = sanitizeAtlasProse(full.content);
          slot.innerHTML = clean.html;
        }
      } else {
        aiFoot.hidden = true;
        aiBody.innerHTML = `<div class="ai-footnote-box"><p style="margin:0">诺斯塔伽 · 已毁灭，原因不详，暂未发现幸存者。</p></div>${echoList}`;
      }
    }

    function showNostalgiaEchoInspector(echo) {
      if (!echo || !NOSTALGIA) return;
      ++loadSeq;
      selectedItem = { type: 'nostalgia-echo', id: echo.id };
      setActivePinVisual(null);
      setActiveEchoVisual(echo.id);
      setInspectorOpen(true);
      playSfx('nostalgiaEcho');

      const artMeta = matchArticle(allSettings, NOSTALGIA);
      aiKicker.textContent = 'NOSTALGIA · 故障残响';
      aiTitle.textContent = echo.name;
      aiSub.textContent = echo.subtitle || '';
      aiBackBtn.hidden = false;
      aiBackBtn.textContent = '← 诺斯塔伽总档';
      aiBackBtn.dataset.backTarget = 'nostalgia:overview';

      if (artMeta && !Number(artMeta.locked)) {
        aiFoot.hidden = false;
        aiFootHint.textContent = '关联主词条：诺斯塔伽';
        aiFullLink.href = '#/read/' + artMeta.id;
        aiFullLink.textContent = '阅读《诺斯塔伽》→';
      } else {
        aiFoot.hidden = true;
      }

      const tagsHtml = (echo.tags || []).map(t => `<span>${escHtml(t)}</span>`).join('');
      const quoteHtml = echo.quote ? `<blockquote class="ai-echo-quote">${escHtml(echo.quote)}</blockquote>` : '';
      aiBody.innerHTML = `
        <div class="ai-footnote-box is-nostalgia-box">
          ${quoteHtml}
          <p class="ai-fn-summary">${escHtml(echo.summary || '')}</p>
          ${tagsHtml ? `<div class="ai-fn-tags">${tagsHtml}</div>` : ''}
        </div>
        ${renderNostalgiaEchoListHtml(echo.id)}
      `;
    }

    function switchRealm(targetRealm) {
      if (tearing || targetRealm === realm || !NOSTALGIA) return;
      tearing = true;
      tearTimers.forEach(t => clearTimeout(t));
      tearTimers = [];

      const entering = targetRealm === 'nostalgia';
      if (entering) hydrateArtKey('nostalgia', true);
      playSfx('realityTear');

      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const applyState = () => {
        realm = targetRealm;
        cancelAnimationFrame(tweenRaf);
        zoomLevel = 'world';
        zoomRegionId = null;
        selectedItem = null;
        setActivePinVisual(null);
        setActiveEchoVisual(null);
        setInspectorOpen(false);
        container.querySelectorAll('.atlas-region').forEach(g => g.classList.remove('is-focused'));

        const svg = container.querySelector('#atlasSvg');
        curViewBox = DATA.WORLD_VIEWBOX.slice();
        if (svg) {
          svg.setAttribute('preserveAspectRatio', window.innerWidth > 980 ? 'xMidYMid slice' : 'xMidYMid meet');
          svg.setAttribute('viewBox', curViewBox.map(v => v.toFixed(2)).join(' '));
        }

        stageEl.setAttribute('data-realm', realm);
        stageEl.setAttribute('data-zoom-mode', 'world');
        stageEl.setAttribute('data-zoom-region', entering ? 'nostalgia' : 'world');

        resetBtn.hidden = true;
        stepBackBtn.hidden = true;
        if (reopenBtn) reopenBtn.hidden = true;
        if (nostalgiaLoreBtn) nostalgiaLoreBtn.hidden = !entering;
        if (returnSognorBtn) returnSognorBtn.hidden = !entering;
        if (searchHitsEl) searchHitsEl.innerHTML = '';

        const nostLayer = container.querySelector('.nostalgia-realm-layer');
        if (nostLayer) nostLayer.setAttribute('aria-hidden', String(!entering));

        if (eraBtn) {
          eraBtn.textContent = entering ? NOSTALGIA.eraLabel : '星历 230 年 · 索格诺海域';
          eraBtn.setAttribute('aria-label', eraBtn.textContent);
        }
      };

      if (reduced) {
        applyState();
        tearing = false;
        return;
      }

      stageEl.classList.remove('is-tearing');
      void stageEl.offsetWidth;
      stageEl.classList.add('is-tearing');
      if (glitchVeil) glitchVeil.classList.add('is-active');

      tearTimers.push(setTimeout(() => {
        applyState();
      }, 780));

      tearTimers.push(setTimeout(() => {
        stageEl.classList.remove('is-tearing');
        if (glitchVeil) glitchVeil.classList.remove('is-active');
        tearing = false;
      }, 1720));
    }

    function resetToWorld() {
      zoomLevel = 'world';
      zoomRegionId = null;
      selectedItem = null;
      stageEl.setAttribute('data-zoom-mode', 'world');
      stageEl.setAttribute('data-zoom-region', 'world');
      resetBtn.hidden = true;
      stepBackBtn.hidden = true;
      container.querySelectorAll('.atlas-region').forEach(g => g.classList.remove('is-focused'));
      setActivePinVisual(null);
      const svg = container.querySelector('#atlasSvg');
      if (svg) svg.setAttribute('preserveAspectRatio', window.innerWidth > 980 ? 'xMidYMid slice' : 'xMidYMid meet');
      animateViewBox(DATA.WORLD_VIEWBOX);
      playSfx('paperPeek');
      renderOverviewInspector();
    }

    function applySearch(query) {
      const q = String(query || '').trim().toLowerCase();
      if (!q) {
        searchHitsEl.innerHTML = '';
        return;
      }
      const hits = [];
      for (const reg of regions) {
        if (reg.name.toLowerCase().includes(q) || reg.code.toLowerCase().includes(q) || reg.tagline.toLowerCase().includes(q)) {
          hits.push({ label: reg.name, tag: '海域', act: () => zoomToRegion(reg.id) });
        }
        if (reg.subFocus && (reg.subFocus.name.toLowerCase().includes(q) || '汐凪岛'.includes(q))) {
          hits.push({ label: reg.subFocus.name, tag: '公海群岛', act: () => zoomToShionagi() });
        }
        for (const lm of (reg.landmarks || [])) {
          const text = [lm.name, lm.short, (lm.footnote && lm.footnote.subtitle) || '', (lm.footnote && lm.footnote.tags || []).join(' ')].join(' ').toLowerCase();
          if (text.includes(q)) {
            hits.push({
              label: lm.name,
              tag: reg.id === 'highseas' ? '汐凪双屿' : reg.name,
              act: () => reg.id === 'highseas' ? zoomToShionagi(lm.id) : zoomToRegion(reg.id, lm.id),
            });
          }
        }
        for (const ch of (reg.characters || [])) {
          if (ch.toLowerCase().includes(q)) {
            hits.push({
              label: ch,
              tag: (reg.id === 'highseas' ? '汐凪双屿' : reg.name) + '·人物',
              act: () => {
                if (reg.id === 'highseas') zoomToShionagi();
                else zoomToRegion(reg.id);
                showCharacterInspector(reg, ch);
              },
            });
          }
        }
      }

      if (!hits.length) {
        searchHitsEl.innerHTML = `<span class="atlas-hit-chip" style="cursor:default">海图中未找到「${escHtml(query)}」</span>`;
        return;
      }
      searchHitsEl.innerHTML = hits.slice(0, 8).map((h, i) =>
        `<button type="button" class="atlas-hit-chip" data-hit-idx="${i}"><span>${escHtml(h.label)}</span><span class="ahc-reg">${escHtml(h.tag)}</span></button>`
      ).join('');
      searchHitsEl.querySelectorAll('[data-hit-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          const h = hits[Number(btn.getAttribute('data-hit-idx'))];
          if (h && h.act) h.act();
        });
      });
    }

    container.addEventListener('click', e => {
      if (realm === 'nostalgia') {
        const echoPin = e.target.closest('[data-echo-id], [data-open-echo]');
        if (echoPin && NOSTALGIA) {
          e.stopPropagation();
          const eid = echoPin.getAttribute('data-echo-id') || echoPin.getAttribute('data-open-echo');
          const hit = (NOSTALGIA.echoes || []).find(x => x.id === eid);
          if (hit) showNostalgiaEchoInspector(hit);
          return;
        }
        const loreBg = e.target.closest('[data-nostalgia-lore]');
        if (loreBg) {
          e.stopPropagation();
          playSfx('nostalgiaEcho');
          showNostalgiaOverviewInspector();
          return;
        }
        return;
      }

      const pin = e.target.closest('.atlas-pin');
      if (pin) {
        e.stopPropagation();
        const rid = pin.getAttribute('data-pin-region');
        const lmId = pin.getAttribute('data-pin-id');
        const reg = getRegion(rid);
        if (reg) {
          const lm = (reg.landmarks || []).find(x => x.id === lmId);
          if (lm) {
            if (rid === 'highseas' && zoomLevel !== 'shionagi') zoomToShionagi(lm.id);
            else if (rid !== 'highseas' && zoomRegionId !== rid) zoomToRegion(rid, lm.id);
            else showLandmarkInspector(reg, lm);
          }
        }
        return;
      }

      const enterShionagi = e.target.closest('[data-enter-shionagi]');
      if (enterShionagi) { e.stopPropagation(); zoomToShionagi(); return; }

      const subFocus = e.target.closest('[data-subfocus="shionagi"]');
      if (subFocus && zoomLevel === 'region' && zoomRegionId === 'highseas') {
        e.stopPropagation(); zoomToShionagi(); return;
      }

      const regEl = e.target.closest('.atlas-region');
      if (regEl) {
        const rid = regEl.getAttribute('data-region');
        if (zoomLevel === 'world' || zoomRegionId !== rid) zoomToRegion(rid);
        return;
      }

      const jumpReg = e.target.closest('[data-jump-region]');
      if (jumpReg) {
        const rid = jumpReg.getAttribute('data-jump-region');
        const pinId = jumpReg.getAttribute('data-jump-pin');
        const charName = jumpReg.getAttribute('data-jump-char');
        const reg = getRegion(rid);
        if (!reg) return;
        if (charName) {
          if (rid === 'highseas' && zoomLevel !== 'shionagi') zoomToShionagi();
          else if (rid !== 'highseas' && zoomRegionId !== rid) zoomToRegion(rid);
          showCharacterInspector(reg, charName);
        } else if (pinId) {
          const lm = (reg.landmarks || []).find(x => x.id === pinId);
          if (rid === 'highseas') zoomToShionagi(pinId);
          else if (zoomRegionId !== rid) zoomToRegion(rid, pinId);
          else if (lm) showLandmarkInspector(reg, lm);
        } else {
          zoomToRegion(rid);
        }
      }
    });

    resetBtn.addEventListener('click', resetToWorld);
    stepBackBtn.addEventListener('click', () => zoomToRegion('highseas'));
    if (nostalgiaLoreBtn) {
      nostalgiaLoreBtn.addEventListener('click', () => {
        playSfx('nostalgiaEcho');
        showNostalgiaOverviewInspector();
      });
    }
    if (returnSognorBtn) {
      returnSognorBtn.addEventListener('click', () => switchRealm('sognor'));
    }
    if (eraBtn) {
      const warmNostalgia = () => hydrateArtKey('nostalgia', false);
      eraBtn.addEventListener('pointerenter', warmNostalgia, { once: true, passive: true });
      eraBtn.addEventListener('focus', warmNostalgia, { once: true, passive: true });
      eraBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        switchRealm(realm === 'nostalgia' ? 'sognor' : 'nostalgia');
      });
    }
    if (aiCloseBtn) aiCloseBtn.addEventListener('click', () => setInspectorOpen(false));
    if (reopenBtn) reopenBtn.addEventListener('click', () => setInspectorOpen(true));
    aiBackBtn.addEventListener('click', () => {
      const target = aiBackBtn.dataset.backTarget || 'world';
      if (target === 'nostalgia:overview') { showNostalgiaOverviewInspector(); return; }
      if (target === 'highseas') { zoomToRegion('highseas'); return; }
      if (target === 'shionagi') { zoomToShionagi(); return; }
      if (target.startsWith('region:')) {
        const reg = getRegion(target.slice(7));
        if (reg) { showRegionInspector(reg, false); return; }
      }
      resetToWorld();
    });

    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (realm === 'nostalgia') {
        if (inspectorEl && inspectorEl.classList.contains('is-open')) setInspectorOpen(false);
        else switchRealm('sognor');
        return;
      }
      if (zoomLevel === 'shionagi') zoomToRegion('highseas');
      else if (zoomLevel !== 'world') resetToWorld();
    };
    document.addEventListener('keydown', onKey);

    // 悬停或轻触任意大陆/群岛时，抢先解码并挂载对应局部高清海图，确保点击缩放零闪烁
    const onRegionIntent = (e) => {
      const regEl = e.target && e.target.closest ? e.target.closest('.atlas-region') : null;
      if (regEl) hydrateArtKey(regEl.getAttribute('data-region'), false);
    };
    container.addEventListener('pointerover', onRegionIntent, { passive: true });
    container.addEventListener('touchstart', onRegionIntent, { passive: true });

    // 分层预加载：先确保 L1 世界海图优先解码，待 L1 就绪后在空闲时段逐张静默预热 L2/L2.5
    let destroyed = false;
    const arts = resolveArtUrls(ctx.artUrls);
    preloadArtUrl(arts.world, true).then(() => {
      if (destroyed || isSaveDataEnabled()) return;
      const warmL2 = () => {
        if (destroyed) return;
        const order = ['shionagi', 'aurea', 'veloria', 'chenhai'];
        let chain = Promise.resolve();
        order.forEach(k => {
          chain = chain.then(() => new Promise(res => {
            if (destroyed) { res(); return; }
            const run = () => {
              if (destroyed) { res(); return; }
              preloadArtUrl(arts[k], false).then(() => {
                if (!destroyed) hydrateArtKey(k, true);
                res();
              });
            };
            if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1400 });
            else setTimeout(run, 180);
          }));
        });
      };
      if (window.requestIdleCallback) window.requestIdleCallback(warmL2, { timeout: 1000 });
      else setTimeout(warmL2, 320);
    });

    renderOverviewInspector();

    return {
      applySearch,
      zoomToRegion,
      zoomToShionagi,
      resetToWorld,
      destroy() {
        destroyed = true;
        tearTimers.forEach(t => clearTimeout(t));
        cancelAnimationFrame(tweenRaf);
        document.removeEventListener('keydown', onKey);
      },
    };
  }

  /* ============================================================================
     店长后台「所见即所得 · 海图编排器」mountAdminEditor(container, ctx)
     - 选地域后，直接在放大海图上点击即可放点/移动当前地标坐标
     - 自定义图钉形状（7 种）、颜色（色票 + 取色器）、绑定词条与人物归属
     ============================================================================ */
  function mountAdminEditor(container, ctx) {
    const DATA = window.WorldAtlasData;
    if (!container || !DATA) return;

    const allSettings = ctx.allSettings || [];
    const toast = ctx.toast || function () {};
    const playSfx = ctx.playSfx || function () {};
    const isPreview = ctx.isPreview !== false;
    const onSave = typeof ctx.onSave === 'function' ? ctx.onSave : null;
    const onReset = typeof ctx.onReset === 'function' ? ctx.onReset : null;

    let regions = DATA.getEffectiveRegions(isPreview ? undefined : (ctx.customConfig || null));
    let activeRegionId = 'aurea';
    let selectedPinId = regions[0].landmarks[0] ? regions[0].landmarks[0].id : null;
    let saveTimer = null;

    const charPool = allSettings.filter(s => (s.setting_type || s.chapter_title) === '人物');
    const nonCharSettings = allSettings.filter(s => (s.setting_type || s.chapter_title) !== '人物');

    function curRegion() {
      return regions.find(r => r.id === activeRegionId) || regions[0];
    }
    function curPin() {
      const reg = curRegion();
      return (reg.landmarks || []).find(l => l.id === selectedPinId) || null;
    }

    function regionViewBox(reg) {
      if (reg.id === 'highseas' && reg.subFocus) return reg.subFocus.editorBox || reg.subFocus.zoomBox;
      return reg.editorBox || reg.zoomBox;
    }

    function persist(msg, debounceMs) {
      const payload = DATA.extractCustomPayload(regions);
      if (isPreview) {
        DATA.savePreviewCustom(regions);
        if (msg) toast(msg);
        return;
      }
      if (!onSave) return;
      const fire = () => {
        Promise.resolve(onSave(payload))
          .then(() => { if (msg) toast(msg); })
          .catch(err => toast((err && err.message) || '海图云端保存失败，请稍后重试'));
      };
      if (debounceMs > 0) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(fire, debounceMs);
      } else {
        clearTimeout(saveTimer);
        fire();
      }
    }

    preloadRegions(ctx.artUrls);

    function renderAll() {
      const reg = curRegion();
      if (!curPin() && reg.landmarks.length) selectedPinId = reg.landmarks[0].id;
      const pin = curPin();
      const vb = regionViewBox(reg);
      const isShionagi = reg.id === 'highseas';

      const pinsSvg = (reg.landmarks || []).map(lm => {
        const hit = matchArticle(allSettings, lm);
        return buildPinNodeSvg(lm, reg.id, !hit, pin && pin.id === lm.id);
      }).join('');

      const regionTabsHtml = regions.map(r => {
        const label = r.id === 'highseas' ? '汐凪双屿（公海）' : r.name;
        return `<button type="button" class="pill-tab${r.id === activeRegionId ? ' is-on' : ''}" data-ed-reg="${r.id}">${escHtml(label)} · ${(r.landmarks || []).length}</button>`;
      }).join('');

      const pinListHtml = (reg.landmarks || []).map(lm => {
        const shMeta = DATA.PIN_SHAPES.find(x => x.id === lm.shape) || DATA.PIN_SHAPES[0];
        const hit = matchArticle(allSettings, lm);
        return `
          <button type="button" class="ae-pin-item${pin && pin.id === lm.id ? ' is-on' : ''}" data-ed-select="${escHtml(lm.id)}">
            <span class="aepi-dot" style="color:${escHtml(lm.color || '#2e749e')}">${shMeta.glyph}</span>
            <span class="aepi-name">${escHtml(lm.name)}</span>
            <span class="aepi-tag">${hit ? '词条' : '注脚'}</span>
          </button>
        `;
      }).join('') || '<div style="font-size:12px;color:var(--ink-3);padding:8px 0">此地域暂无地标，点上方「＋ 新增地标」并在左侧海图上落点。</div>';

      const boundArticle = pin ? matchArticle(allSettings, pin) : null;
      const boundVal = pin ? (pin.articleId === 'none' ? 'none' : (boundArticle ? String(boundArticle.id) : 'none')) : 'none';

      const shapeBtnsHtml = pin ? DATA.PIN_SHAPES.map(sh => `
        <button type="button" class="ae-shape-btn${(pin.shape || 'diamond') === sh.id ? ' is-on' : ''}" data-ed-shape="${sh.id}" title="${sh.name}">
          <span>${sh.glyph}</span><small>${sh.name}</small>
        </button>
      `).join('') : '';

      const colorBtnsHtml = pin ? DATA.PIN_COLORS.map(c => `
        <button type="button" class="ae-swatch${(pin.color || '').toLowerCase() === c.hex.toLowerCase() ? ' is-on' : ''}" data-ed-color="${c.hex}" title="${c.name}" style="background:${c.hex}"></button>
      `).join('') : '';

      const charChecksHtml = charPool.map(ch => {
        const on = (reg.characters || []).includes(ch.title);
        return `
          <button type="button" class="ai-char-pill${on ? ' is-active' : ''}" data-ed-char="${escHtml(ch.title)}">
            <span class="ai-char-seal">${on ? '✓' : escHtml(ch.title.slice(-1))}</span>
            <span>${escHtml(ch.title)}</span>
          </button>
        `;
      }).join('');

      container.innerHTML = `
        <div class="atlas-editor-wrap stagger" style="--i:2">
          <div class="ae-toolbar">
            <div class="pill-tabs">${regionTabsHtml}</div>
            <div class="ae-tool-actions">
              <button type="button" class="jp-btn is-sm" id="aeResetDefaultBtn">↺ 恢复默认</button>
              <a class="jp-btn is-sm is-primary" href="#/settings">🗺 前往设定页查看效果 →</a>
            </div>
          </div>

          <div class="ae-grid">
            <!-- 左侧：可点击落点的所见即所得海图 -->
            <div class="ae-map-pane">
              <div class="ae-map-hint">
                <strong>点图落点模式</strong>：在海图任意位置点一下，立即将当前选中的地标移动到该坐标
              </div>
              <div class="atlas-stage-card ae-stage" data-zoom-mode="region" data-zoom-region="${isShionagi ? 'shionagi' : reg.id}">
                <div class="atlas-svg-wrap">
                  <svg class="atlas-svg ae-svg" id="aeMapSvg" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet">
                    <defs>
                      <linearGradient id="atlasLighthouseBeam" x1="100%" y1="50%" x2="0%" y2="50%">
                        <stop offset="0%" stop-color="#ffe7a3" stop-opacity="0.82"/>
                        <stop offset="100%" stop-color="#ffe7a3" stop-opacity="0"/>
                      </linearGradient>
                      <radialGradient id="shionagiFeatherGrad" cx="50%" cy="50%" r="50%">
                        <stop offset="82%" stop-color="#ffffff" stop-opacity="1"/>
                        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
                      </radialGradient>
                      <mask id="shionagiEdgeMask" maskContentUnits="objectBoundingBox">
                        <rect x="0" y="0" width="1" height="1" fill="url(#shionagiFeatherGrad)"/>
                      </mask>
                      <linearGradient id="fadeRightToBlack" x1="0.88" y1="0" x2="1" y2="0">
                        <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
                        <stop offset="100%" stop-color="#000000" stop-opacity="1"/>
                      </linearGradient>
                      <linearGradient id="fadeBottomToBlack" x1="0" y1="0.88" x2="0" y2="1">
                        <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
                        <stop offset="100%" stop-color="#000000" stop-opacity="1"/>
                      </linearGradient>
                      <mask id="aureaEdgeMask" maskContentUnits="objectBoundingBox">
                        <rect x="0" y="0" width="1" height="1" fill="#ffffff"/>
                        <rect x="0" y="0" width="1" height="1" fill="url(#fadeRightToBlack)"/>
                        <rect x="0" y="0" width="1" height="1" fill="url(#fadeBottomToBlack)"/>
                      </mask>
                      <linearGradient id="fadeTopToBlack" x1="0" y1="0.12" x2="0" y2="0">
                        <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
                        <stop offset="100%" stop-color="#000000" stop-opacity="1"/>
                      </linearGradient>
                      <mask id="veloriaEdgeMask" maskContentUnits="objectBoundingBox">
                        <rect x="0" y="0" width="1" height="1" fill="#ffffff"/>
                        <rect x="0" y="0" width="1" height="1" fill="url(#fadeRightToBlack)"/>
                        <rect x="0" y="0" width="1" height="1" fill="url(#fadeTopToBlack)"/>
                      </mask>
                      <linearGradient id="fadeLeftToBlack" x1="0.10" y1="0" x2="0" y2="0">
                        <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
                        <stop offset="100%" stop-color="#000000" stop-opacity="1"/>
                      </linearGradient>
                      <mask id="chenhaiEdgeMask" maskContentUnits="objectBoundingBox">
                        <rect x="0" y="0" width="1" height="1" fill="#ffffff"/>
                        <rect x="0" y="0" width="1" height="1" fill="url(#fadeLeftToBlack)"/>
                        <rect x="0" y="0" width="1" height="1" fill="url(#fadeRightToBlack)"/>
                      </mask>
                    </defs>
                    <g class="atlas-region is-focused" data-region="${reg.id}">
                      ${buildRegionTerrainSvg(reg.id, DATA, ctx.artUrls)}
                      <g class="${isShionagi ? 'shionagi-detail-layer' : 'reg-detail-layer'}" style="opacity:1;pointer-events:auto">
                        ${pinsSvg}
                      </g>
                    </g>
                  </svg>
                </div>
              </div>
            </div>

            <!-- 右侧：地标清单 + 属性面板 + 此地人物归属 -->
            <div class="ae-form-pane">
              <div class="ae-card">
                <div class="ae-card-head">
                  <strong>地标列表（${escHtml(isShionagi ? '汐凪双屿' : reg.name)}）</strong>
                  <button type="button" class="jp-btn is-sm is-primary" id="aeAddPinBtn">＋ 新增地标</button>
                </div>
                <div class="ae-pin-list">${pinListHtml}</div>
              </div>

              ${pin ? `
              <div class="ae-card">
                <div class="ae-card-head">
                  <strong>编辑图钉属性</strong>
                  <button type="button" class="jp-btn is-sm is-danger" id="aeDelPinBtn">删除此地标</button>
                </div>
                <div class="ae-fields">
                  <div class="ae-row-2">
                    <label class="ae-field">
                      <span>地标全名</span>
                      <input type="text" id="aeName" value="${escHtml(pin.name)}">
                    </label>
                    <label class="ae-field">
                      <span>地图短标</span>
                      <input type="text" id="aeShort" value="${escHtml(pin.short || pin.name)}">
                    </label>
                  </div>

                  <div class="ae-field">
                    <span>图钉形状（7 款精致几何造型）</span>
                    <div class="ae-shape-grid">${shapeBtnsHtml}</div>
                  </div>

                  <div class="ae-field">
                    <span>图钉颜色（推荐色票或自由取色）</span>
                    <div class="ae-color-row">
                      ${colorBtnsHtml}
                      <label class="ae-color-picker" title="自定义任意颜色">
                        <input type="color" id="aeColorCustom" value="${escHtml(pin.color || '#2e749e')}">
                        <span>自选</span>
                      </label>
                    </div>
                  </div>

                  <div class="ae-row-2">
                    <label class="ae-field">
                      <span>坐标 X（点左图自动拾取）</span>
                      <input type="number" step="0.5" id="aeX" value="${Number(pin.x).toFixed(1)}">
                    </label>
                    <label class="ae-field">
                      <span>坐标 Y（点左图自动拾取）</span>
                      <input type="number" step="0.5" id="aeY" value="${Number(pin.y).toFixed(1)}">
                    </label>
                  </div>

                  <label class="ae-field">
                    <span>关联正式设定词条</span>
                    <select id="aeArticleBind">
                      <option value="none"${boundVal === 'none' ? ' selected' : ''}>不绑定词条（显示下方地理注脚）</option>
                      <optgroup label="地点 / 组织 / 其它词条">
                        ${nonCharSettings.map(s => `<option value="${s.id}"${boundVal === String(s.id) ? ' selected' : ''}>${escHtml(s.title)}（${escHtml(s.setting_type || '设定')}）</option>`).join('')}
                      </optgroup>
                      <optgroup label="人物词条">
                        ${charPool.map(s => `<option value="${s.id}"${boundVal === String(s.id) ? ' selected' : ''}>${escHtml(s.title)}（人物）</option>`).join('')}
                      </optgroup>
                    </select>
                  </label>

                  <label class="ae-field">
                    <span>地理注脚副标题（未绑定词条时展示）</span>
                    <input type="text" id="aeFnSub" value="${escHtml((pin.footnote && pin.footnote.subtitle) || '')}" placeholder="例如：镜湾北岸 · 商业中心">
                  </label>
                  <label class="ae-field">
                    <span>地理注脚简介</span>
                    <textarea id="aeFnSummary" rows="2" placeholder="简短描述这个地点的风土或故事线索…">${escHtml((pin.footnote && pin.footnote.summary) || '')}</textarea>
                  </label>

                  <div style="display:flex;justify-content:flex-end">
                    <button type="button" class="jp-btn is-sm is-primary" id="aeSavePinBtn">💾 保存当前修改</button>
                  </div>
                </div>
              </div>
              ` : ''}

              <div class="ae-card">
                <div class="ae-card-head">
                  <strong>此地人物归属（点选即同步到海图侧栏）</strong>
                  <span style="font-size:11.5px;color:var(--ink-3)">已选 ${(reg.characters || []).length} 位</span>
                </div>
                <div class="ai-char-grid">${charChecksHtml}</div>
              </div>
            </div>
          </div>
        </div>
      `;

      bindEvents();
    }

    function syncFormToPin() {
      const pin = curPin();
      if (!pin) return;
      const nameEl = container.querySelector('#aeName');
      const shortEl = container.querySelector('#aeShort');
      const xEl = container.querySelector('#aeX');
      const yEl = container.querySelector('#aeY');
      const bindEl = container.querySelector('#aeArticleBind');
      const fnSubEl = container.querySelector('#aeFnSub');
      const fnSumEl = container.querySelector('#aeFnSummary');
      if (nameEl) pin.name = nameEl.value.trim() || '未命名地标';
      if (shortEl) pin.short = shortEl.value.trim() || pin.name;
      if (xEl && Number.isFinite(Number(xEl.value))) pin.x = Number(xEl.value);
      if (yEl && Number.isFinite(Number(yEl.value))) pin.y = Number(yEl.value);
      if (bindEl) {
        pin.articleId = bindEl.value === 'none' ? 'none' : Number(bindEl.value);
        if (bindEl.value === 'none') { delete pin.fallbackId; pin.matchTitles = []; }
      }
      if (!pin.footnote) pin.footnote = { subtitle: '', summary: '', tags: [] };
      if (fnSubEl) pin.footnote.subtitle = fnSubEl.value.trim();
      if (fnSumEl) pin.footnote.summary = fnSumEl.value.trim();
    }

    function bindEvents() {
      container.querySelectorAll('[data-ed-reg]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeRegionId = btn.getAttribute('data-ed-reg');
          const r = curRegion();
          selectedPinId = r.landmarks[0] ? r.landmarks[0].id : null;
          renderAll();
        });
      });

      container.querySelectorAll('[data-ed-select]').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedPinId = btn.getAttribute('data-ed-select');
          playSfx('paperPeek');
          renderAll();
        });
      });

      const svg = container.querySelector('#aeMapSvg');
      if (svg) {
        svg.addEventListener('click', e => {
          const hitPin = e.target.closest('.atlas-pin');
          if (hitPin) {
            selectedPinId = hitPin.getAttribute('data-pin-id');
            playSfx('paperPeek');
            renderAll();
            return;
          }
          const pin = curPin();
          if (!pin) return;
          const pt = svg.createSVGPoint();
          pt.x = e.clientX;
          pt.y = e.clientY;
          const ctm = svg.getScreenCTM();
          if (!ctm) return;
          const loc = pt.matrixTransform(ctm.inverse());
          pin.x = Number(loc.x.toFixed(1));
          pin.y = Number(loc.y.toFixed(1));
          playSfx('stamp');
          persist(`已将「${pin.name}」落点至 (${pin.x}, ${pin.y})`);
          renderAll();
        });
      }

      const addBtn = container.querySelector('#aeAddPinBtn');
      if (addBtn) {
        addBtn.addEventListener('click', () => {
          const reg = curRegion();
          const vb = regionViewBox(reg);
          const newPin = {
            id: 'custom-' + Date.now().toString(36),
            name: '新地标',
            short: '新地标',
            shape: 'star',
            color: '#c9822e',
            x: Number((vb[0] + vb[2] * 0.5).toFixed(1)),
            y: Number((vb[1] + vb[3] * 0.5).toFixed(1)),
            articleId: 'none',
            matchTitles: [],
            footnote: { subtitle: reg.name + ' · 自定义地点', summary: '点左侧海图任意位置调整落点，或绑定一篇正式设定词条。', tags: [] },
          };
          reg.landmarks.push(newPin);
          selectedPinId = newPin.id;
          playSfx('starlight');
          persist('已新建地标，点左侧海图即可落点摆放');
          renderAll();
        });
      }

      const delBtn = container.querySelector('#aeDelPinBtn');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          const reg = curRegion();
          const pin = curPin();
          if (!pin) return;
          reg.landmarks = reg.landmarks.filter(x => x.id !== pin.id);
          selectedPinId = reg.landmarks[0] ? reg.landmarks[0].id : null;
          persist(`已移除地标「${pin.name}」`);
          renderAll();
        });
      }

      container.querySelectorAll('[data-ed-shape]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pin = curPin();
          if (!pin) return;
          syncFormToPin();
          pin.shape = btn.getAttribute('data-ed-shape');
          playSfx('paperPeek');
          persist('已更新图钉形状');
          renderAll();
        });
      });

      container.querySelectorAll('[data-ed-color]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pin = curPin();
          if (!pin) return;
          syncFormToPin();
          pin.color = btn.getAttribute('data-ed-color');
          playSfx('paperPeek');
          persist('已更新图钉颜色');
          renderAll();
        });
      });

      const customColor = container.querySelector('#aeColorCustom');
      if (customColor) {
        customColor.addEventListener('input', () => {
          const pin = curPin();
          if (!pin) return;
          syncFormToPin();
          pin.color = customColor.value;
          persist(null, 360);
          renderAll();
        });
      }

      const saveBtn = container.querySelector('#aeSavePinBtn');
      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          syncFormToPin();
          playSfx('chimeOk');
          persist(isPreview ? '海图地标配置已保存到本机预览 ✓' : '海图地标配置已同步至云端 ✓');
          renderAll();
        });
      }

      container.querySelectorAll('[data-ed-char]').forEach(btn => {
        btn.addEventListener('click', () => {
          const reg = curRegion();
          const chName = btn.getAttribute('data-ed-char');
          const list = reg.characters || [];
          if (list.includes(chName)) reg.characters = list.filter(x => x !== chName);
          else reg.characters = [...list, chName];
          playSfx('paperPeek');
          persist(`已更新「${reg.name}」此地人物归属`);
          renderAll();
        });
      });

      const resetDefBtn = container.querySelector('#aeResetDefaultBtn');
      if (resetDefBtn) {
        resetDefBtn.addEventListener('click', () => {
          if (!confirm('确定要恢复海图默认地标与人物配置吗？')) return;
          if (isPreview) {
            DATA.resetPreviewCustom();
            regions = DATA.getEffectiveRegions();
            selectedPinId = curRegion().landmarks[0] ? curRegion().landmarks[0].id : null;
            toast('已恢复默认海图配置');
            renderAll();
            return;
          }
          const finish = () => {
            regions = DATA.getEffectiveRegions(null);
            selectedPinId = curRegion().landmarks[0] ? curRegion().landmarks[0].id : null;
            toast('已恢复默认海图配置并同步至云端');
            renderAll();
          };
          if (onReset) {
            Promise.resolve(onReset()).then(finish).catch(err => toast((err && err.message) || '恢复默认失败'));
          } else {
            finish();
          }
        });
      }
    }

    renderAll();
  }

  window.WorldAtlas = {
    mount,
    mountAdminEditor,
    renderPinShapeSvg,
    preloadWorld,
    preloadRegion,
    preloadRegions,
    getPreloadState,
  };
})();
