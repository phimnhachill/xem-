/* ==========================================================================
   PHIM NHÀ — Hiệu ứng 4 mùa tự động theo thời gian (Canvas nhẹ, dịu mắt)
   Chỉnh nhanh mật độ, tốc độ, độ mờ và bảng màu ngay tại SEASONAL_FX_CONFIG.
   ========================================================================== */
(function (global) {
  'use strict';

  // ========================================================================
  // 1. CẤU HÌNH TRUNG TÂM 4 MÙA (DỄ CHỈNH MẬT ĐỘ / TỐC ĐỘ / THẨM MỸ)
  // ========================================================================
  const SEASONAL_FX_CONFIG = {
    timeZone: 'Asia/Ho_Chi_Minh',
    storageKeyOffSeason: 'phimnha_seasonal_off',
    legacySnowStorageKey: 'phimnha_snow_off',
    mobileBreakpoint: 768,
    resizeDebounceMs: 150,
    maxDprMobile: 1.5,
    maxDprDesktop: 2,
    maxCanvasWidth: 2560,
    maxCanvasHeight: 1600,

    // 3 tầng chiều sâu parallax: xa (nhỏ, mờ, chậm) -> gần (lớn vừa, rõ hơn)
    depthLayers: [
      { weight: 0.42, scale: 0.64, speed: 0.60, opacity: [0.22, 0.34], sway: 0.65 },
      { weight: 0.36, scale: 0.94, speed: 0.90, opacity: [0.34, 0.48], sway: 0.95 },
      { weight: 0.22, scale: 1.22, speed: 1.18, opacity: [0.46, 0.64], sway: 1.20 }
    ],

    seasons: {
      spring: {
        name: 'Xuân',
        effectLabel: 'hoa rơi mùa Xuân',
        shape: 'petal',
        count: { mobile: 16, desktop: 26 },
        size: [5.5, 8.8],
        speedY: [15, 27],
        driftX: [-5, 7],
        swayAmp: [12, 26],
        swayFreq: [0.35, 0.65],
        rotSpeed: [-0.42, 0.42],
        flutterFreq: [0.55, 1.05],
        opacityScale: 0.96,
        fadeOutStart: 0.84,
        fadeOutEnd: 1.0,
        colors: ['#dca3b3', '#cf8fa2', '#e5c1cb', '#ece3df'],
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<circle cx="12" cy="12" r="2.1"></circle>' +
          '<path d="M12 9.9C10.5 7.4 10.6 4.2 12 3.2c1.4 1 1.5 4.2 0 6.7"></path>' +
          '<path d="M14 11.3c2.5-1.1 5.6-.4 6.5 1.1-1.3 1.2-4.4.9-6.5-1.1"></path>' +
          '<path d="M13.2 13.7c1.9 2.1 2.2 5.3 1 6.5-1.6-.6-2.3-3.7-1-6.5"></path>' +
          '<path d="M10.8 13.7c-1.9 2.1-2.2 5.3-1 6.5 1.6-.6 2.3-3.7 1-6.5"></path>' +
          '<path d="M10 11.3c-2.5-1.1-5.6-.4-6.5 1.1 1.3 1.2 4.4.9 6.5-1.1"></path>' +
          '</svg>'
      },

      summer: {
        name: 'Hè',
        effectLabel: 'mưa đêm mùa Hè',
        shape: 'rain',
        count: { mobile: 22, desktop: 36 },
        size: [15, 25],          // Chiều dài sợi mưa mảnh
        lineWidth: [0.75, 1.15], // Siêu mảnh, không rối poster
        speedY: [108, 156],
        angleDeg: 8.5,           // Góc xiên nhẹ nhàng
        driftX: [0, 0],
        swayAmp: [0, 0],
        swayFreq: [0, 0],
        rotSpeed: [0, 0],
        flutterFreq: [0, 0],
        opacityScale: 0.72,      // Mờ dịu (0.16–0.46)
        fadeOutStart: 0.66,      // Mờ dần trước khi chạm đáy
        fadeOutEnd: 0.93,
        colors: ['#b7cada', '#c8d6e2', '#9eb5c9'],
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M12 3.2c-3.4 4.7-5.5 7.9-5.5 10.6a5.5 5.5 0 0 0 11 0c0-2.7-2.1-5.9-5.5-10.6Z"></path>' +
          '<path d="M9.6 14.3a2.6 2.6 0 0 0 2.4 2.3"></path>' +
          '</svg>'
      },

      autumn: {
        name: 'Thu',
        effectLabel: 'lá phong mùa Thu',
        shape: 'leaf',
        count: { mobile: 15, desktop: 25 },
        size: [8.8, 13.4],
        speedY: [16, 28],
        driftX: [3, 11],
        swayAmp: [18, 34],
        swayFreq: [0.30, 0.56],
        rotSpeed: [-0.30, 0.30],
        flutterFreq: [0.42, 0.85],
        opacityScale: 0.96,
        fadeOutStart: 0.84,
        fadeOutEnd: 1.0,
        colors: ['#d6993a', '#c97e2f', '#deab4b', '#ba6b2a'],
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M12 2.8 14.2 7.6l4.4-1.4-1.5 4.2 3.5 2-4.4 3.2-4.2-.5-4.2.5-4.4-3.2 3.5-2-1.5-4.2 4.4 1.4L12 2.8Z"></path>' +
          '<path d="M12 10.5v10.7"></path>' +
          '</svg>'
      },

      winter: {
        name: 'Đông',
        effectLabel: 'tuyết rơi mùa Đông',
        shape: 'snow',
        count: { mobile: 18, desktop: 28 },
        size: [2.2, 5.0],
        speedY: [13, 24],
        driftX: [-4, 7],
        swayAmp: [8, 18],
        swayFreq: [0.28, 0.54],
        rotSpeed: [-0.26, 0.26],
        flutterFreq: [0, 0],
        opacityScale: 0.95,
        fadeOutStart: 0.86,
        fadeOutEnd: 1.0,
        colors: ['#f5f2ed', '#eae7e1', '#e2e8f0'],
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M12 2v20M4.93 7l14.14 10M19.07 7 4.93 17"></path>' +
          '<path d="m10 4 2 2 2-2M10 20l2-2 2 2"></path>' +
          '</svg>'
      }
    }
  };

  // ========================================================================
  // 2. XÁC ĐỊNH MÙA THEO MÚI GIỜ VIỆT NAM (Asia/Ho_Chi_Minh) & ?season=
  // ========================================================================
  function isValidSeason(key) {
    return typeof key === 'string' && Object.prototype.hasOwnProperty.call(SEASONAL_FX_CONFIG.seasons, key);
  }

  function getQuerySeason() {
    try {
      const raw = new URLSearchParams(global.location.search).get('season');
      if (!raw) return null;
      const normalized = raw.trim().toLowerCase();
      return isValidSeason(normalized) ? normalized : null;
    } catch (e) {
      return null;
    }
  }

  function getVietnamMonth(now) {
    const date = now || new Date();
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: SEASONAL_FX_CONFIG.timeZone,
        month: 'numeric'
      }).formatToParts(date);
      const monthPart = parts.find(function (p) { return p.type === 'month'; });
      const month = monthPart ? parseInt(monthPart.value, 10) : NaN;
      if (month >= 1 && month <= 12) return month;
    } catch (e) {}
    const utcMs = date.getTime() + date.getTimezoneOffset() * 60000;
    return new Date(utcMs + 7 * 3600000).getMonth() + 1;
  }

  function getSeasonFromMonth(month) {
    if (month >= 3 && month <= 5) return 'spring';
    if (month >= 6 && month <= 8) return 'summer';
    if (month >= 9 && month <= 11) return 'autumn';
    return 'winter';
  }

  function resolveSeason() {
    if (state.previewSeason && isValidSeason(state.previewSeason) && canUseAdminPreview()) {
      return state.previewSeason;
    }
    return getQuerySeason() || getSeasonFromMonth(getVietnamMonth());
  }

  function canUseAdminPreview() {
    return Boolean(typeof global.isWebAdmin === 'function' && global.isWebAdmin());
  }

  // ========================================================================
  // 3. LƯU TRẠNG THÁI TẮT THEO TÊN MÙA TRONG localStorage
  // ========================================================================
  function readMutedSeason() {
    try {
      const saved = global.localStorage.getItem(SEASONAL_FX_CONFIG.storageKeyOffSeason);
      if (isValidSeason(saved)) return saved;
      // Chuyển tiếp nhẹ từ key tắt tuyết cũ (nếu có) sang mùa Đông
      if (global.localStorage.getItem(SEASONAL_FX_CONFIG.legacySnowStorageKey) === '1') {
        global.localStorage.setItem(SEASONAL_FX_CONFIG.storageKeyOffSeason, 'winter');
        global.localStorage.removeItem(SEASONAL_FX_CONFIG.legacySnowStorageKey);
        return 'winter';
      }
    } catch (e) {}
    return null;
  }

  function writeMutedSeason(seasonKeyOrNull) {
    try {
      if (isValidSeason(seasonKeyOrNull)) {
        global.localStorage.setItem(SEASONAL_FX_CONFIG.storageKeyOffSeason, seasonKeyOrNull);
      } else {
        global.localStorage.removeItem(SEASONAL_FX_CONFIG.storageKeyOffSeason);
      }
      global.localStorage.removeItem(SEASONAL_FX_CONFIG.legacySnowStorageKey);
    } catch (e) {}
  }

  // ========================================================================
  // 4. TIỆN ÍCH TOÁN HỌC & TẠO HẠT DÙNG CHUNG
  // ========================================================================
  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function pickDepthLayer() {
    const r = Math.random();
    let acc = 0;
    const layers = SEASONAL_FX_CONFIG.depthLayers;
    for (let i = 0; i < layers.length; i++) {
      acc += layers[i].weight;
      if (r <= acc) return i;
    }
    return layers.length - 1;
  }

  function createParticle(seasonCfg, viewW, viewH, randomY, fixedLayerIdx) {
    const layerIdx = typeof fixedLayerIdx === 'number' ? fixedLayerIdx : pickDepthLayer();
    const layer = SEASONAL_FX_CONFIG.depthLayers[layerIdx];
    const baseSize = randRange(seasonCfg.size[0], seasonCfg.size[1]);
    const size = baseSize * layer.scale;
    const speedY = randRange(seasonCfg.speedY[0], seasonCfg.speedY[1]) * layer.speed;
    const baseOpacity = randRange(layer.opacity[0], layer.opacity[1]) * (seasonCfg.opacityScale || 1);
    const color = seasonCfg.colors[Math.floor(Math.random() * seasonCfg.colors.length)];

    let driftX = randRange(seasonCfg.driftX[0], seasonCfg.driftX[1]) * layer.speed;
    let slantRad = 0;
    if (seasonCfg.shape === 'rain' && seasonCfg.angleDeg) {
      slantRad = (seasonCfg.angleDeg * Math.PI) / 180;
      driftX = Math.tan(slantRad) * speedY;
    }

    const padY = Math.max(24, size * 2);
    return {
      layerIdx: layerIdx,
      x: randRange(-20, viewW + 20),
      y: randomY ? randRange(-padY, viewH) : randRange(-padY * 1.6, -size - 6),
      size: size,
      lineWidth: seasonCfg.lineWidth
        ? randRange(seasonCfg.lineWidth[0], seasonCfg.lineWidth[1]) * (0.78 + layerIdx * 0.16)
        : 1,
      speedY: speedY,
      driftX: driftX,
      slantRad: slantRad,
      swayAmp: randRange(seasonCfg.swayAmp[0], seasonCfg.swayAmp[1]) * layer.sway,
      swayFreq: randRange(seasonCfg.swayFreq[0], seasonCfg.swayFreq[1]),
      phase: randRange(0, Math.PI * 2),
      angle: randRange(0, Math.PI * 2),
      rotSpeed: randRange(seasonCfg.rotSpeed[0], seasonCfg.rotSpeed[1]),
      flutterFreq: seasonCfg.flutterFreq ? randRange(seasonCfg.flutterFreq[0], seasonCfg.flutterFreq[1]) : 0,
      flutterPhase: randRange(0, Math.PI * 2),
      opacity: baseOpacity,
      color: color
    };
  }

  // ========================================================================
  // 5. BỘ VẼ HẠT TỐI GIẢN DÙNG CHUNG (4 DÁNG KHÔNG DÙNG EMOJI)
  // ========================================================================
  function drawPetal(ctx, p, t) {
    const flutter = p.flutterFreq > 0 ? 0.72 + 0.28 * Math.sin(t * p.flutterFreq + p.flutterPhase) : 1;
    const len = p.size;
    const wid = p.size * 0.56;

    ctx.rotate(p.angle);
    ctx.scale(1, flutter);

    ctx.beginPath();
    ctx.moveTo(0, -len * 0.52);
    ctx.bezierCurveTo(wid * 0.95, -len * 0.28, wid * 0.85, len * 0.32, wid * 0.14, len * 0.52);
    ctx.quadraticCurveTo(0, len * 0.40, -wid * 0.14, len * 0.52);
    ctx.bezierCurveTo(-wid * 0.85, len * 0.32, -wid * 0.95, -len * 0.28, 0, -len * 0.52);
    ctx.closePath();
    ctx.fillStyle = p.color;
    ctx.fill();

    // Đường gân nhẹ bên trong giúp cánh hoa mềm có chiều sâu
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.34);
    ctx.quadraticCurveTo(wid * 0.08, 0, 0, len * 0.28);
    ctx.strokeStyle = 'rgba(255, 245, 247, 0.22)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }

  function drawRain(ctx, p, alpha) {
    const dx = Math.sin(p.slantRad) * p.size;
    const dy = Math.cos(p.slantRad) * p.size;
    const x0 = -dx * 0.5;
    const y0 = -dy * 0.5;
    const x1 = 0;
    const y1 = 0;
    const x2 = dx * 0.5;
    const y2 = dy * 0.5;

    ctx.strokeStyle = p.color;
    ctx.lineCap = 'round';
    ctx.lineWidth = p.lineWidth;

    // 2 đoạn nối tiếp tạo cảm giác đuôi mưa mờ dần không tốn cấp phát gradient
    ctx.globalAlpha = alpha * 0.32;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawLeaf(ctx, p, t) {
    const flutter = p.flutterFreq > 0 ? 0.78 + 0.22 * Math.sin(t * p.flutterFreq + p.flutterPhase) : 1;
    const swayTilt = Math.cos(t * p.swayFreq + p.phase) * 0.32;
    const r = p.size * 0.58;

    ctx.rotate(p.angle + swayTilt);
    ctx.scale(1, flutter);

    // Dáng lá phong 5 thùy nhọn đối xứng (giống lá phong vàng cam mùa thu)
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.04);
    // Thùy giữa -> mép răng cưa nhẹ -> khe trên phải
    ctx.lineTo(r * 0.13, -r * 0.74);
    ctx.lineTo(r * 0.24, -r * 0.77);
    ctx.lineTo(r * 0.25, -r * 0.44);
    // Thùy trên phải (xòe chéo)
    ctx.lineTo(r * 0.49, -r * 0.60);
    ctx.lineTo(r * 0.50, -r * 0.49);
    ctx.lineTo(r * 0.82, -r * 0.50);
    ctx.lineTo(r * 0.63, -r * 0.24);
    ctx.lineTo(r * 0.69, -r * 0.17);
    ctx.lineTo(r * 0.46, -r * 0.08);
    // Thùy dưới phải (xòe ngang)
    ctx.lineTo(r * 0.94, r * 0.09);
    ctx.lineTo(r * 0.60, r * 0.27);
    ctx.lineTo(r * 0.45, r * 0.35);
    ctx.quadraticCurveTo(r * 0.22, r * 0.37, r * 0.05, r * 0.46);
    // Gốc lá -> đối xứng nửa trái
    ctx.lineTo(-r * 0.05, r * 0.46);
    ctx.quadraticCurveTo(-r * 0.22, r * 0.37, -r * 0.45, r * 0.35);
    ctx.lineTo(-r * 0.60, r * 0.27);
    ctx.lineTo(-r * 0.94, r * 0.09);
    // Thùy dưới trái -> khe giữa trái
    ctx.lineTo(-r * 0.46, -r * 0.08);
    ctx.lineTo(-r * 0.69, -r * 0.17);
    ctx.lineTo(-r * 0.63, -r * 0.24);
    // Thùy trên trái
    ctx.lineTo(-r * 0.82, -r * 0.50);
    ctx.lineTo(-r * 0.50, -r * 0.49);
    ctx.lineTo(-r * 0.49, -r * 0.60);
    ctx.lineTo(-r * 0.25, -r * 0.44);
    ctx.lineTo(-r * 0.24, -r * 0.77);
    ctx.lineTo(-r * 0.13, -r * 0.74);
    ctx.closePath();

    ctx.fillStyle = p.color;
    ctx.fill();

    // Cuống lá và hệ gân chân vịt nâu đỏ ấm tỏa ra 5 thùy
    ctx.beginPath();
    // Cuống mảnh hơi cong nhẹ
    ctx.moveTo(0, r * 0.44);
    ctx.quadraticCurveTo(r * 0.04, r * 0.68, r * 0.02, r * 0.88);
    // Gân chính giữa
    ctx.moveTo(0, r * 0.44);
    ctx.lineTo(0, -r * 0.80);
    // 2 gân thùy trên
    ctx.moveTo(0, r * 0.40);
    ctx.lineTo(r * 0.62, -r * 0.36);
    ctx.moveTo(0, r * 0.40);
    ctx.lineTo(-r * 0.62, -r * 0.36);
    // 2 gân thùy dưới (vẽ trên lớp trung/gần để giữ nét mảnh sạch)
    if (p.layerIdx > 0) {
      ctx.moveTo(0, r * 0.42);
      ctx.lineTo(r * 0.72, r * 0.07);
      ctx.moveTo(0, r * 0.42);
      ctx.lineTo(-r * 0.72, r * 0.07);
    }
    ctx.strokeStyle = 'rgba(130, 38, 12, 0.44)';
    ctx.lineWidth = Math.max(0.55, r * 0.095);
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function drawSnow(ctx, p) {
    // Tầng xa vẽ hạt mềm mảnh như tuyết gốc; tầng trung/gần vẽ bông tuyết 6 cánh tối giản
    if (p.layerIdx === 0 || p.size < 2.8) {
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.0, p.size * 0.46), 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      return;
    }

    const r = p.size * 0.68;
    ctx.rotate(p.angle);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.layerIdx === 2 ? 0.85 : 0.72;
    ctx.lineCap = 'round';

    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      const cx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      ctx.moveTo(-cx, -sy);
      ctx.lineTo(cx, sy);
    }
    ctx.stroke();

    // Nhân tuyết nhỏ mềm ở tâm
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.7, r * 0.24), 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }

  // ========================================================================
  // 6. BỘ ĐIỀU KHIỂN CHÍNH (VÒNG ĐỜI, TẠM DỪNG, RESIZE, DỌN DẸP)
  // ========================================================================
  const state = {
    initialized: false,
    canvas: null,
    ctx: null,
    button: null,
    seasonKey: 'winter',
    previewSeason: null,
    viewW: 0,
    viewH: 0,
    scale: 1,
    isMobile: false,
    particles: [],
    rafId: null,
    lastFrameMs: 0,
    elapsedSec: 0,
    resizeTimer: null,
    reducedMotionMql: null,
    prefersReducedMotion: false,
    userOverrodeReducedMotion: false,
    isEnabled: true,
    isVideoFullscreen: false,
    lastObservedPlayerOpen: false,
    playerObserver: null,
    bodyObserver: null,
    boundHandlers: null
  };

  function isPlayerOpen() {
    if (document.body && document.body.classList.contains('player-open')) return true;
    const modal = document.getElementById('playerModal');
    if (!modal) return false;
    return global.getComputedStyle(modal).display !== 'none';
  }

  function isFullscreenActive() {
    if (state.isVideoFullscreen) return true;
    if (document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement) {
      return true;
    }
    const video = document.getElementById('videoPlayer');
    if (video && video.webkitDisplayingFullscreen) return true;
    return false;
  }

  function shouldRunAnimation() {
    if (!state.initialized || !state.canvas || !state.ctx) return false;
    if (!state.isEnabled) return false;
    if (state.prefersReducedMotion && !state.userOverrodeReducedMotion) return false;
    if (document.hidden) return false;
    if (isPlayerOpen()) return false;
    if (isFullscreenActive()) return false;
    return true;
  }

  function computeInitialEnabled(seasonKey) {
    const mutedSeason = readMutedSeason();
    if (mutedSeason === seasonKey) return false;
    if (state.prefersReducedMotion && !state.userOverrodeReducedMotion) return false;
    return true;
  }

  function getTargetParticleCount(seasonCfg) {
    return state.isMobile ? seasonCfg.count.mobile : seasonCfg.count.desktop;
  }

  function rebuildParticles(spreadAcrossViewport) {
    const seasonCfg = SEASONAL_FX_CONFIG.seasons[state.seasonKey];
    if (!seasonCfg || state.viewW <= 0 || state.viewH <= 0) {
      state.particles = [];
      return;
    }
    const targetCount = getTargetParticleCount(seasonCfg);
    const list = new Array(targetCount);
    for (let i = 0; i < targetCount; i++) {
      list[i] = createParticle(seasonCfg, state.viewW, state.viewH, spreadAcrossViewport);
    }
    // Vẽ từ xa đến gần để giữ chiều sâu tự nhiên
    list.sort(function (a, b) { return a.layerIdx - b.layerIdx; });
    state.particles = list;
  }

  function resizeCanvas() {
    if (!state.canvas || !state.ctx) return;
    const vw = Math.max(1, global.innerWidth || document.documentElement.clientWidth || 1);
    const vh = Math.max(1, global.innerHeight || document.documentElement.clientHeight || 1);
    const prevW = state.viewW;
    const prevH = state.viewH;
    const wasMobile = state.isMobile;

    state.viewW = vw;
    state.viewH = vh;
    state.isMobile = vw < SEASONAL_FX_CONFIG.mobileBreakpoint;

    const rawDpr = global.devicePixelRatio || 1;
    const maxDpr = state.isMobile ? SEASONAL_FX_CONFIG.maxDprMobile : SEASONAL_FX_CONFIG.maxDprDesktop;
    const dpr = Math.min(rawDpr, maxDpr);
    const scaleCapW = SEASONAL_FX_CONFIG.maxCanvasWidth / vw;
    const scaleCapH = SEASONAL_FX_CONFIG.maxCanvasHeight / vh;
    const effectiveScale = Math.max(0.5, Math.min(dpr, scaleCapW, scaleCapH));

    state.scale = effectiveScale;
    state.canvas.width = Math.max(1, Math.round(vw * effectiveScale));
    state.canvas.height = Math.max(1, Math.round(vh * effectiveScale));
    state.ctx.setTransform(effectiveScale, 0, 0, effectiveScale, 0, 0);

    if (state.particles.length === 0 || wasMobile !== state.isMobile || prevW <= 0 || prevH <= 0) {
      rebuildParticles(true);
    } else {
      const ratioX = vw / prevW;
      const ratioY = vh / prevH;
      for (let i = 0; i < state.particles.length; i++) {
        state.particles[i].x *= ratioX;
        state.particles[i].y *= ratioY;
      }
    }
  }

  function clearCanvas() {
    if (!state.ctx || !state.canvas) return;
    state.ctx.save();
    state.ctx.setTransform(1, 0, 0, 1, 0, 0);
    state.ctx.clearRect(0, 0, state.canvas.width, state.canvas.height);
    state.ctx.restore();
  }

  function stopLoop() {
    if (state.rafId !== null) {
      global.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.lastFrameMs = 0;
  }

  function updateBodyAndButtonUI() {
    const seasonCfg = SEASONAL_FX_CONFIG.seasons[state.seasonKey];
    const active = state.isEnabled && (!state.prefersReducedMotion || state.userOverrodeReducedMotion);

    if (document.body) {
      document.body.dataset.season = state.seasonKey;
      document.body.classList.toggle('seasonal-off', !active);
      document.body.classList.toggle('snow-off', !active);
    }

    if (state.canvas) {
      state.canvas.classList.toggle('is-user-enabled', active && state.userOverrodeReducedMotion);
    }

    const btn = state.button || document.getElementById('btnToggleSnow');
    state.button = btn;
    if (btn && seasonCfg) {
      if (btn.dataset.season !== state.seasonKey) {
        btn.innerHTML = seasonCfg.iconSvg;
        btn.dataset.season = state.seasonKey;
      }
      btn.setAttribute('aria-pressed', String(active));
      const actionText = active ? 'Tắt ' : 'Bật ';
      const label = actionText + seasonCfg.effectLabel;
      btn.setAttribute('title', label);
      btn.setAttribute('aria-label', label);
    }

    syncAdminPreviewUI();
  }

  function syncAdminPreviewUI() {
    const isAdmin = canUseAdminPreview();
    if (!isAdmin && state.previewSeason !== null) {
      clearAdminPreview();
      return;
    }

    const section = document.getElementById('adminSeasonSection');
    if (!section) return;
    section.style.display = isAdmin ? 'block' : 'none';
    if (!isAdmin) return;

    const currentMode = state.previewSeason || 'auto';
    const labelEl = document.getElementById('adminSeasonCurrentLabel');
    if (labelEl) {
      if (state.previewSeason && SEASONAL_FX_CONFIG.seasons[state.previewSeason]) {
        labelEl.textContent = 'Xem trước · ' + SEASONAL_FX_CONFIG.seasons[state.previewSeason].name;
      } else {
        const autoKey = getQuerySeason() || getSeasonFromMonth(getVietnamMonth());
        const autoName = SEASONAL_FX_CONFIG.seasons[autoKey] ? SEASONAL_FX_CONFIG.seasons[autoKey].name : '';
        labelEl.textContent = autoName ? ('Tự động (' + autoName + ')') : 'Tự động';
      }
    }

    const chips = section.querySelectorAll('.admin-season-chip[data-season-mode]');
    for (let i = 0; i < chips.length; i++) {
      const chip = chips[i];
      const selected = chip.dataset.seasonMode === currentMode;
      chip.classList.toggle('is-active', selected);
      chip.setAttribute('aria-checked', String(selected));
    }
  }

  function setAdminSeasonPreview(mode) {
    if (!canUseAdminPreview()) return false;
    if (!state.initialized) init();

    const normalized = typeof mode === 'string' ? mode.trim().toLowerCase() : 'auto';
    if (!normalized || normalized === 'auto') {
      state.previewSeason = null;
      const actualSeason = resolveSeason();
      state.seasonKey = actualSeason;
      state.isEnabled = computeInitialEnabled(actualSeason);
      rebuildParticles(true);
      syncPlaybackState();
      if (typeof global.showToast === 'function') {
        const cfg = SEASONAL_FX_CONFIG.seasons[actualSeason];
        global.showToast('Đã quay về mùa tự động' + (cfg ? ' (' + cfg.name + ')' : '') + '.');
      }
      return true;
    }

    if (!isValidSeason(normalized)) return false;
    state.previewSeason = normalized;
    state.seasonKey = normalized;
    state.isEnabled = true;
    if (state.prefersReducedMotion) {
      state.userOverrodeReducedMotion = true;
    }
    rebuildParticles(true);
    syncPlaybackState();

    if (typeof global.showToast === 'function') {
      const cfg = SEASONAL_FX_CONFIG.seasons[normalized];
      global.showToast('Đang xem trước ' + (cfg ? cfg.effectLabel : normalized) + '.');
    }
    return true;
  }

  function clearAdminPreview() {
    if (state.previewSeason === null) {
      syncAdminPreviewUI();
      return;
    }
    state.previewSeason = null;
    const actualSeason = resolveSeason();
    state.seasonKey = actualSeason;
    state.isEnabled = computeInitialEnabled(actualSeason);
    rebuildParticles(true);
    syncPlaybackState();
  }

  function renderFrame(nowMs) {
    if (!shouldRunAnimation()) {
      stopLoop();
      if (state.canvas) state.canvas.classList.add('is-hidden');
      clearCanvas();
      return;
    }

    if (!state.lastFrameMs) state.lastFrameMs = nowMs;
    const dt = Math.min(Math.max((nowMs - state.lastFrameMs) / 1000, 0), 0.05);
    state.lastFrameMs = nowMs;
    state.elapsedSec += dt;

    const ctx = state.ctx;
    const vw = state.viewW;
    const vh = state.viewH;
    const seasonCfg = SEASONAL_FX_CONFIG.seasons[state.seasonKey];
    const t = state.elapsedSec;
    const fadeStartY = vh * (seasonCfg.fadeOutStart || 0.85);
    const fadeEndY = vh * (seasonCfg.fadeOutEnd || 1.0);
    const fadeSpan = Math.max(1, fadeEndY - fadeStartY);
    const fadeInSpan = Math.max(18, vh * 0.06);

    ctx.clearRect(0, 0, vw, vh);

    const list = state.particles;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.y += p.speedY * dt;
      p.x += p.driftX * dt;
      p.angle += p.rotSpeed * dt;

      const swayOffset = p.swayAmp > 0 ? Math.sin(t * p.swayFreq + p.phase) * p.swayAmp : 0;
      const drawX = p.x + swayOffset;
      const drawY = p.y;

      // Vòng lại đỉnh màn hình khi chạm đáy / vượt vùng mờ dần (giữ nguyên tầng parallax)
      if (p.y > fadeEndY + p.size * 1.4) {
        list[i] = createParticle(seasonCfg, vw, vh, false, p.layerIdx);
        continue;
      }

      // Vòng ngang nhẹ nhàng nếu gió đẩy ra ngoài mép
      if (p.x < -40) p.x = vw + 24;
      else if (p.x > vw + 40) p.x = -24;

      // Tính độ mờ mượt ở đầu vào & cuối rơi (không giật/nháy)
      let edgeFactor = 1;
      if (drawY < fadeInSpan) {
        edgeFactor = Math.max(0, Math.min(1, (drawY + p.size) / (fadeInSpan + p.size)));
      } else if (drawY > fadeStartY) {
        edgeFactor = Math.max(0, 1 - (drawY - fadeStartY) / fadeSpan);
      }

      const alpha = p.opacity * edgeFactor;
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(drawX, drawY);

      if (seasonCfg.shape === 'petal') {
        drawPetal(ctx, p, t);
      } else if (seasonCfg.shape === 'rain') {
        drawRain(ctx, p, alpha);
      } else if (seasonCfg.shape === 'leaf') {
        drawLeaf(ctx, p, t);
      } else {
        drawSnow(ctx, p);
      }

      ctx.restore();
    }

    state.rafId = global.requestAnimationFrame(renderFrame);
  }

  function syncPlaybackState() {
    if (!state.initialized) return;
    updateBodyAndButtonUI();

    if (shouldRunAnimation()) {
      if (state.canvas) state.canvas.classList.remove('is-hidden');
      if (state.particles.length === 0) rebuildParticles(true);
      if (state.rafId === null) {
        state.lastFrameMs = 0;
        state.rafId = global.requestAnimationFrame(renderFrame);
      }
    } else {
      stopLoop();
      if (state.canvas) state.canvas.classList.add('is-hidden');
      clearCanvas();
    }
  }

  function applySeason(nextSeason, forceRebuild) {
    if (!isValidSeason(nextSeason)) return;
    const changed = state.seasonKey !== nextSeason;
    state.seasonKey = nextSeason;
    state.isEnabled = computeInitialEnabled(nextSeason);

    if (changed || forceRebuild) {
      rebuildParticles(true);
    }
    syncPlaybackState();
  }

  function checkAndUpdateSeason() {
    const resolved = resolveSeason();
    if (resolved !== state.seasonKey) {
      applySeason(resolved, true);
    } else {
      syncPlaybackState();
    }
  }

  function toggleEffect() {
    if (!state.initialized) init();
    const seasonCfg = SEASONAL_FX_CONFIG.seasons[state.seasonKey];
    const currentlyActive = state.isEnabled && (!state.prefersReducedMotion || state.userOverrodeReducedMotion);
    const willTurnOn = !currentlyActive;

    state.isEnabled = willTurnOn;
    if (state.prefersReducedMotion) {
      state.userOverrodeReducedMotion = willTurnOn;
    }

    // Lưu trạng thái tắt theo tên mùa; bật lại thì xóa trạng thái tắt
    writeMutedSeason(willTurnOn ? null : state.seasonKey);
    syncPlaybackState();

    if (typeof global.showToast === 'function' && seasonCfg) {
      global.showToast((willTurnOn ? 'Đã bật ' : 'Đã tắt ') + seasonCfg.effectLabel + '.');
    }
  }

  function attachListeners() {
    const onVisibilityChange = function () {
      if (document.hidden) {
        syncPlaybackState();
      } else {
        // Quay lại tab mở xuyên đêm qua đầu tháng -> tự kiểm tra mùa mới
        checkAndUpdateSeason();
      }
    };

    const onResize = function () {
      if (state.resizeTimer) global.clearTimeout(state.resizeTimer);
      state.resizeTimer = global.setTimeout(function () {
        state.resizeTimer = null;
        resizeCanvas();
        if (shouldRunAnimation() && state.rafId === null) {
          syncPlaybackState();
        }
      }, SEASONAL_FX_CONFIG.resizeDebounceMs);
    };

    const onFullscreenChange = function () {
      syncPlaybackState();
    };

    const onVideoBeginFs = function () {
      state.isVideoFullscreen = true;
      syncPlaybackState();
    };

    const onVideoEndFs = function () {
      state.isVideoFullscreen = false;
      syncPlaybackState();
    };

    const onReducedMotionChange = function (e) {
      state.prefersReducedMotion = Boolean(e && e.matches);
      if (state.prefersReducedMotion) {
        state.userOverrodeReducedMotion = false;
        state.isEnabled = false;
      } else {
        state.isEnabled = readMutedSeason() !== state.seasonKey;
      }
      syncPlaybackState();
    };

    const onPageHide = function () {
      stopLoop();
      clearCanvas();
    };

    const onPageShow = function () {
      checkAndUpdateSeason();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    global.addEventListener('resize', onResize, { passive: true });
    global.addEventListener('orientationchange', onResize, { passive: true });
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    global.addEventListener('pagehide', onPageHide);
    global.addEventListener('pageshow', onPageShow);

    const videoEl = document.getElementById('videoPlayer');
    if (videoEl) {
      videoEl.addEventListener('webkitbeginfullscreen', onVideoBeginFs);
      videoEl.addEventListener('webkitendfullscreen', onVideoEndFs);
    }

    if (typeof global.matchMedia === 'function') {
      state.reducedMotionMql = global.matchMedia('(prefers-reduced-motion: reduce)');
      state.prefersReducedMotion = Boolean(state.reducedMotionMql.matches);
      if (typeof state.reducedMotionMql.addEventListener === 'function') {
        state.reducedMotionMql.addEventListener('change', onReducedMotionChange);
      } else if (typeof state.reducedMotionMql.addListener === 'function') {
        state.reducedMotionMql.addListener(onReducedMotionChange);
      }
    }

    // Theo dõi trạng thái mở/đóng trình phát phim để ẩn và dừng frame lập tức
    state.lastObservedPlayerOpen = isPlayerOpen();
    const onPlayerStateMutation = function () {
      const nowOpen = isPlayerOpen();
      if (nowOpen !== state.lastObservedPlayerOpen) {
        state.lastObservedPlayerOpen = nowOpen;
        syncPlaybackState();
      }
    };
    const playerModal = document.getElementById('playerModal');
    if (playerModal && typeof MutationObserver === 'function') {
      state.playerObserver = new MutationObserver(onPlayerStateMutation);
      state.playerObserver.observe(playerModal, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    if (document.body && typeof MutationObserver === 'function') {
      state.bodyObserver = new MutationObserver(onPlayerStateMutation);
      state.bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    state.boundHandlers = {
      onVisibilityChange: onVisibilityChange,
      onResize: onResize,
      onFullscreenChange: onFullscreenChange,
      onVideoBeginFs: onVideoBeginFs,
      onVideoEndFs: onVideoEndFs,
      onReducedMotionChange: onReducedMotionChange,
      onPageHide: onPageHide,
      onPageShow: onPageShow,
      videoEl: videoEl
    };
  }

  function destroy() {
    if (!state.initialized) return;
    stopLoop();

    if (state.resizeTimer) {
      global.clearTimeout(state.resizeTimer);
      state.resizeTimer = null;
    }

    if (state.playerObserver) {
      state.playerObserver.disconnect();
      state.playerObserver = null;
    }
    if (state.bodyObserver) {
      state.bodyObserver.disconnect();
      state.bodyObserver = null;
    }

    const h = state.boundHandlers;
    if (h) {
      document.removeEventListener('visibilitychange', h.onVisibilityChange);
      global.removeEventListener('resize', h.onResize);
      global.removeEventListener('orientationchange', h.onResize);
      document.removeEventListener('fullscreenchange', h.onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', h.onFullscreenChange);
      global.removeEventListener('pagehide', h.onPageHide);
      global.removeEventListener('pageshow', h.onPageShow);

      if (h.videoEl) {
        h.videoEl.removeEventListener('webkitbeginfullscreen', h.onVideoBeginFs);
        h.videoEl.removeEventListener('webkitendfullscreen', h.onVideoEndFs);
      }
      if (state.reducedMotionMql) {
        if (typeof state.reducedMotionMql.removeEventListener === 'function') {
          state.reducedMotionMql.removeEventListener('change', h.onReducedMotionChange);
        } else if (typeof state.reducedMotionMql.removeListener === 'function') {
          state.reducedMotionMql.removeListener(h.onReducedMotionChange);
        }
      }
      state.boundHandlers = null;
    }

    clearCanvas();
    if (state.canvas) state.canvas.classList.add('is-hidden');
    state.particles = [];
    state.reducedMotionMql = null;
    state.initialized = false;
  }

  function init() {
    if (state.initialized) {
      checkAndUpdateSeason();
      return;
    }

    const canvas = document.getElementById('seasonalCanvas');
    if (!canvas || typeof canvas.getContext !== 'function') return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    state.canvas = canvas;
    state.ctx = ctx;
    state.button = document.getElementById('btnToggleSnow');
    state.initialized = true;

    attachListeners();
    state.seasonKey = resolveSeason();
    state.isEnabled = computeInitialEnabled(state.seasonKey);
    resizeCanvas();
    syncPlaybackState();
  }

  // Xuất API gọn & giữ tương thích ngược với onclick="toggleSnowEffect()"
  global.SEASONAL_FX_CONFIG = SEASONAL_FX_CONFIG;
  global.SeasonalFX = {
    init: init,
    destroy: destroy,
    toggle: toggleEffect,
    syncPlaybackState: syncPlaybackState,
    checkAndUpdateSeason: checkAndUpdateSeason,
    syncAdminPreviewUI: syncAdminPreviewUI,
    setAdminSeasonPreview: setAdminSeasonPreview,
    clearAdminPreview: clearAdminPreview,
    getSeason: function () { return state.seasonKey; },
    getPreviewSeason: function () { return state.previewSeason; },
    resolveSeason: resolveSeason,
    getVietnamMonth: getVietnamMonth
  };
  global.toggleSeasonalEffect = toggleEffect;
  global.toggleSnowEffect = toggleEffect;
  global.setAdminSeasonPreview = setAdminSeasonPreview;

  // Khởi chạy sớm ngay khi DOM sẵn sàng để tránh nháy sai icon mùa
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})(window);
