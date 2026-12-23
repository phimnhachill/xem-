    // ========================================================
    // POKE VFX ENGINE — MULTI-PHASE ANIME CUT-IN, CANVAS 2D & WEBAUDIO REVERB
    // Hỗ trợ: normal, santa_cat_gift, cat_combo_punch, cat_kiss,
    //         jade_emperor_cat, santa_wish_card
    // ========================================================
    (function () {
      const SFX_STORAGE_KEY = 'phimnha_poke_sfx_off';
      let activeSession = null;
      let cachedReverbNode = null;
      let cachedReverbCtx = null;

      function isPokeSfxEnabled() {
        try {
          return localStorage.getItem(SFX_STORAGE_KEY) !== '1';
        } catch (e) {
          return true;
        }
      }

      function togglePokeSfx() {
        const nextOff = isPokeSfxEnabled();
        try {
          localStorage.setItem(SFX_STORAGE_KEY, nextOff ? '1' : '0');
        } catch (e) {}
        return !nextOff;
      }

      function getRawAudioCtx() {
        try {
          return (typeof getAudioContext === 'function') ? getAudioContext() : null;
        } catch (e) {
          return null;
        }
      }

      function getSafeAudioCtx() {
        if (!isPokeSfxEnabled()) return null;
        try {
          const ctx = getRawAudioCtx();
          if (!ctx) return null;
          if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
            ctx.resume().catch(() => {});
          }
          return ctx.state === 'running' ? ctx : null;
        } catch (e) {
          return null;
        }
      }

      // ---- Procedural Impulse Reverb (ConvolverNode) ----
      function getReverbNode(ctx) {
        if (cachedReverbNode && cachedReverbCtx === ctx) return cachedReverbNode;
        try {
          const duration = 1.45;
          const length = Math.floor(ctx.sampleRate * duration);
          const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
          for (let ch = 0; ch < 2; ch++) {
            const data = impulse.getChannelData(ch);
            for (let i = 0; i < length; i++) {
              const decay = Math.pow(1 - i / length, 2.6);
              data[i] = (Math.random() * 2 - 1) * decay * 0.45;
            }
          }
          const convolver = ctx.createConvolver();
          convolver.buffer = impulse;
          cachedReverbNode = convolver;
          cachedReverbCtx = ctx;
          return convolver;
        } catch (e) {
          return null;
        }
      }

      function connectWithReverb(ctx, node, wetAmount) {
        node.connect(ctx.destination);
        if (wetAmount > 0) {
          const rev = getReverbNode(ctx);
          if (rev) {
            const wetGain = ctx.createGain();
            wetGain.gain.setValueAtTime(wetAmount, ctx.currentTime);
            node.connect(wetGain);
            wetGain.connect(rev);
            rev.connect(ctx.destination);
          }
        }
      }

      // ---- Web Audio API Synthesizer (thuần tổng hợp, không file ngoài) ----
      function playSfxNote(ctx, freq, startOffset, duration, type, volume, freqEnd, wet) {
        try {
          const now = ctx.currentTime + startOffset;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type || 'sine';
          osc.frequency.setValueAtTime(freq, now);
          if (freqEnd) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
          }
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.018, duration * 0.25));
          gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
          osc.connect(gain);
          connectWithReverb(ctx, gain, wet || 0);
          osc.start(now);
          osc.stop(now + duration + 0.04);
        } catch (e) {}
      }

      function playSfxNoise(ctx, startOffset, duration, volume, filterFreq, filterType, wet) {
        try {
          const now = ctx.currentTime + startOffset;
          const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
          const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < sampleCount; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.48));
          }
          const src = ctx.createBufferSource();
          src.buffer = buffer;

          const filter = ctx.createBiquadFilter();
          filter.type = filterType || 'bandpass';
          filter.frequency.setValueAtTime(filterFreq || 1200, now);

          const gain = ctx.createGain();
          gain.gain.setValueAtTime(volume, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

          src.connect(filter);
          filter.connect(gain);
          connectWithReverb(ctx, gain, wet || 0);
          src.start(now);
          src.stop(now + duration + 0.04);
        } catch (e) {}
      }

      function playReverseSwellNoise(ctx, startOffset, duration, volume, filterFreq) {
        try {
          const now = ctx.currentTime + startOffset;
          const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
          const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < sampleCount; i++) {
            const ramp = Math.pow(i / sampleCount, 2.2);
            data[i] = (Math.random() * 2 - 1) * ramp;
          }
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(filterFreq * 0.45, now);
          filter.frequency.exponentialRampToValueAtTime(filterFreq * 1.8, now + duration);
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(volume, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.05);
          src.connect(filter);
          filter.connect(gain);
          connectWithReverb(ctx, gain, 0.35);
          src.start(now);
          src.stop(now + duration + 0.06);
        } catch (e) {}
      }

      function triggerSynthesizedSfx(type) {
        const ctx = getSafeAudioCtx();
        if (!ctx) return false;

        if (type === 'normal') {
          playSfxNote(ctx, 210, 0, 0.11, 'sine', 0.14, 95, 0.1);
          playSfxNote(ctx, 640, 0.03, 0.12, 'triangle', 0.07, 880, 0.15);
          return true;
        }

        if (type === 'santa_cat_gift') {
          [1760, 2093, 2349, 2637, 2093, 2637, 3136].forEach((f, idx) => {
            playSfxNote(ctx, f, 0.12 + idx * 0.16, 0.26, 'triangle', 0.065, f * 1.01, 0.35);
            playSfxNoise(ctx, 0.12 + idx * 0.16, 0.09, 0.032, 5200, 'highpass', 0.2);
          });
          playSfxNote(ctx, 180, 2.08, 0.22, 'sine', 0.17, 52, 0.2);
          playSfxNoise(ctx, 2.08, 0.25, 0.1, 2400, 'bandpass', 0.25);
          [1046, 1318, 1568, 2093].forEach((f, i) => {
            playSfxNote(ctx, f, 2.12 + i * 0.06, 0.34, 'sine', 0.075, null, 0.4);
          });
          return true;
        }

        if (type === 'cat_combo_punch') {
          playSfxNoise(ctx, 0.05, 0.22, 0.09, 900, 'bandpass', 0.15);
          playSfxNote(ctx, 780, 0.06, 0.18, 'sawtooth', 0.048, 220, 0.15);
          for (let i = 0; i < 12; i++) {
            const t = 0.62 + i * 0.1;
            playSfxNote(ctx, 175 + (i % 3) * 35, t, 0.08, 'triangle', 0.12, 48, 0.12);
            playSfxNoise(ctx, t, 0.06, 0.075, 1100 + (i % 4) * 300, 'bandpass', 0.1);
          }
          playSfxNote(ctx, 130, 2.05, 0.44, 'sine', 0.25, 32, 0.35);
          playSfxNoise(ctx, 2.05, 0.36, 0.15, 650, 'lowpass', 0.3);
          playSfxNoise(ctx, 2.08, 0.24, 0.11, 4800, 'highpass', 0.25);
          playSfxNote(ctx, 2400, 2.09, 0.16, 'triangle', 0.05, 1100, 0.3);
          return true;
        }

        if (type === 'cat_kiss') {
          playSfxNote(ctx, 392, 0.15, 0.35, 'sine', 0.06, 587, 0.3);
          playSfxNote(ctx, 980, 1.02, 0.09, 'sine', 0.17, 240, 0.15);
          playSfxNote(ctx, 320, 1.09, 0.12, 'triangle', 0.13, 1280, 0.25);
          [1046, 1318, 1568, 1975, 2093, 2637].forEach((f, idx) => {
            playSfxNote(ctx, f, 1.18 + idx * 0.07, 0.36, 'sine', 0.07, null, 0.45);
          });
          return true;
        }

        if (type === 'jade_emperor_cat') {
          // Pha 1: Sub-bass nén không gian + gió hút ngược + chuông đạo quan vọng sâu
          playSfxNote(ctx, 82, 0.02, 1.45, 'sine', 0.22, 38, 0.45);
          playReverseSwellNoise(ctx, 0.08, 1.25, 0.09, 950);
          playSfxNote(ctx, 196, 0.32, 1.7, 'triangle', 0.11, 192, 0.65);
          playSfxNote(ctx, 392, 0.32, 1.4, 'sine', 0.065, 388, 0.65);

          // Pha 2: Hợp âm ngũ cung cổ cầm khi mở mắt (~1.95s)
          [293.66, 329.63, 440, 587.33, 659.25, 880].forEach((f, idx) => {
            playSfxNote(ctx, f, 1.92 + idx * 0.085, 0.95, 'triangle', 0.075, f * 0.995, 0.55);
          });

          // Pha 3: Rút kiếm kim loại bén ngót (keng!) + sấm nổ khi bổ kiếm (~3.15s - 3.45s)
          playSfxNote(ctx, 2950, 3.05, 0.32, 'sine', 0.09, 1980, 0.5);
          playSfxNote(ctx, 4180, 3.05, 0.24, 'triangle', 0.06, 2800, 0.45);
          playSfxNoise(ctx, 3.05, 0.18, 0.07, 5600, 'highpass', 0.35);

          // Sấm nổ bổ kiếm
          playSfxNote(ctx, 118, 3.42, 0.65, 'sine', 0.28, 28, 0.55);
          playSfxNoise(ctx, 3.42, 0.55, 0.18, 420, 'lowpass', 0.5);
          playSfxNoise(ctx, 3.44, 0.32, 0.11, 2600, 'bandpass', 0.4);

          // Chuỗi chuông ngọc rơi theo 6 poster phim
          [1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32].forEach((f, idx) => {
            playSfxNote(ctx, f, 3.85 + idx * 0.13, 0.48, 'sine', 0.07, null, 0.55);
          });
          return true;
        }

        if (type === 'santa_wish_card') {
          // Lục lạc tuần lộc
          [2093, 2637, 3136, 2637].forEach((f, i) => {
            playSfxNote(ctx, f, 0.05 + i * 0.13, 0.22, 'triangle', 0.055, null, 0.4);
            playSfxNoise(ctx, 0.05 + i * 0.13, 0.07, 0.025, 5800, 'highpass', 0.25);
          });
          // Gió mở phong thư
          playSfxNoise(ctx, 0.72, 0.34, 0.065, 1600, 'bandpass', 0.35);
          // Nhạc hộp Noel êm tai (celesta / music box motif)
          const notes = [
            [659.25, 1.05], [659.25, 1.25], [659.25, 1.45],
            [659.25, 1.72], [659.25, 1.92], [659.25, 2.12],
            [659.25, 2.38], [783.99, 2.58], [523.25, 2.78], [587.33, 2.98], [659.25, 3.18]
          ];
          notes.forEach(([f, t]) => {
            playSfxNote(ctx, f, t, 0.45, 'sine', 0.068, null, 0.55);
            playSfxNote(ctx, f * 2, t, 0.22, 'triangle', 0.022, null, 0.45);
          });
          return true;
        }

        if (type === 'santa_wish_send') {
          // Đóng dấu sáp trầm + sparkle arpeggio bay lên + chuông nhỏ dần
          playSfxNote(ctx, 165, 0, 0.2, 'sine', 0.18, 62, 0.25);
          playSfxNoise(ctx, 0, 0.09, 0.07, 700, 'lowpass', 0.15);
          [783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32, 3135.96].forEach((f, idx) => {
            playSfxNote(ctx, f, 0.14 + idx * 0.07, 0.48, 'sine', 0.075 * (1 - idx * 0.08), null, 0.6);
          });
          return true;
        }

        return false;
      }

      // ---- Pill "Chạm để nghe âm thanh" khi AudioContext đang suspended ----
      function maybeShowAudioUnlockPill(overlay, session, type) {
        if (!isPokeSfxEnabled()) return;
        const rawCtx = getRawAudioCtx();
        if (!rawCtx || rawCtx.state === 'running') return;

        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'poke-audio-unlock-pill';
        pill.textContent = 'Chạm để nghe âm thanh';
        pill.addEventListener('click', (e) => {
          e.stopPropagation();
          try {
            const ctx = getRawAudioCtx();
            if (ctx && typeof ctx.resume === 'function') {
              ctx.resume().then(() => {
                triggerSynthesizedSfx(type);
              }).catch(() => {});
            }
          } catch (err) {}
          pill.remove();
        });
        overlay.appendChild(pill);
        scheduleFx(session, 3800, () => {
          if (pill.parentNode) pill.remove();
        });
      }

      // ---- Dọn dẹp phiên VFX tạm (KHÔNG đụng vào thiệp Noel hoặc khay Thánh Chỉ đang mở) ----
      function cleanupPokeFx() {
        if (!activeSession) {
          document.body.classList.remove('fx-shake-light', 'fx-shake-med', 'fx-shake-heavy');
          return;
        }
        const s = activeSession;
        activeSession = null;
        s.stopped = true;
        if (s.rafId) cancelAnimationFrame(s.rafId);
        s.timers.forEach(id => clearTimeout(id));
        if (s.onResize) window.removeEventListener('resize', s.onResize);
        if (s.overlay && s.overlay.parentNode) s.overlay.remove();
        document.body.classList.remove('fx-shake-light', 'fx-shake-med', 'fx-shake-heavy');
      }

      function scheduleFx(session, delayMs, fn) {
        const id = setTimeout(() => {
          if (session.stopped) return;
          fn();
        }, delayMs);
        session.timers.push(id);
      }

      function triggerContentShake(session, levelClass, durationMs) {
        if (session.reducedMotion) return;
        document.body.classList.remove('fx-shake-light', 'fx-shake-med', 'fx-shake-heavy');
        void document.body.offsetWidth;
        document.body.classList.add(levelClass);
        scheduleFx(session, durationMs, () => {
          document.body.classList.remove(levelClass);
        });
      }

      function createCanvasLayer(overlay, session) {
        const canvas = document.createElement('canvas');
        canvas.className = 'poke-fx-canvas';
        overlay.appendChild(canvas);
        const ctx = canvas.getContext('2d');

        function resize() {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = window.innerWidth;
          const h = window.innerHeight;
          canvas.width = Math.max(1, Math.floor(w * dpr));
          canvas.height = Math.max(1, Math.floor(h * dpr));
          canvas.style.width = w + 'px';
          canvas.style.height = h + 'px';
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          session.w = w;
          session.h = h;
        }

        resize();
        session.onResize = resize;
        window.addEventListener('resize', resize);
        return { canvas, ctx };
      }

      // ---- Các helper vẽ Canvas 2D ----
      function drawStar(ctx, x, y, r, color, alpha) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = color;
        ctx.translate(x, y);
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.34), Math.sin(a + Math.PI / 4) * (r * 0.34));
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      function drawHeart(ctx, x, y, size, color, alpha, rot) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(x, y);
        ctx.rotate(rot || 0);
        ctx.fillStyle = color;
        ctx.beginPath();
        const s = size * 0.5;
        ctx.moveTo(0, s * 0.35);
        ctx.bezierCurveTo(-s, -s * 0.45, -s * 1.15, s * 0.85, 0, s * 1.45);
        ctx.bezierCurveTo(s * 1.15, s * 0.85, s, -s * 0.45, 0, s * 0.35);
        ctx.fill();
        ctx.restore();
      }

      function drawGiftBox(ctx, g) {
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rot);
        ctx.scale(g.sx, g.sy);
        const s = g.size;
        const half = s / 2;
        ctx.fillStyle = g.bodyColor;
        ctx.fillRect(-half, -half, s, s);
        ctx.fillStyle = g.ribbonColor;
        ctx.fillRect(-s * 0.14, -half, s * 0.28, s);
        ctx.fillRect(-half, -s * 0.14, s, s * 0.28);
        ctx.fillStyle = g.lidColor;
        ctx.fillRect(-half - 2, -half - 4, s + 4, s * 0.28);
        ctx.strokeStyle = g.ribbonColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(-s * 0.18, -half - 6, s * 0.18, s * 0.11, -0.4, 0, Math.PI * 2);
        ctx.ellipse(s * 0.18, -half - 6, s * 0.18, s * 0.11, 0.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      function drawCatPaw(ctx, x, y, size, rot, alpha) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = '#e88b3d';
        ctx.strokeStyle = '#f5f2ed';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f0949c';
        ctx.beginPath();
        ctx.ellipse(0, size * 0.1, size * 0.25, size * 0.19, 0, 0, Math.PI * 2);
        ctx.fill();
        [
          [-size * 0.22, -size * 0.18],
          [0, -size * 0.26],
          [size * 0.22, -size * 0.18]
        ].forEach(([tx, ty]) => {
          ctx.beginPath();
          ctx.arc(tx, ty, size * 0.11, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      // ---- Đọc động 6 phim nổi nhất năm 2026 từ dữ liệu phim sẵn có trên web ----
      function getTopMovies2026(limit = 6) {
        const seen = new Set();
        const pool = [];
        const addList = (arr) => {
          if (!Array.isArray(arr)) return;
          arr.forEach(m => {
            if (!m || !m.slug || seen.has(m.slug)) return;
            seen.add(m.slug);
            pool.push(m);
          });
        };

        if (typeof trendingMoviesCache !== 'undefined') addList(trendingMoviesCache);
        if (typeof allMoviesCache !== 'undefined') addList(allMoviesCache);

        const movies2026 = pool.filter(m => String(m.year || '') === '2026');
        const others = pool.filter(m => String(m.year || '') !== '2026');
        return [...movies2026, ...others].slice(0, limit);
      }

      // ========================================================
      // 1. CHỌC THƯỜNG ('normal')
      // ========================================================
      function runNormalPokeFx(session, overlay) {
        overlay.classList.add('fx-normal');
        const paw = document.createElement('div');
        paw.className = 'normal-paw-stage';
        paw.innerHTML = `
          <div class="normal-paw-ripple"></div>
          <svg class="normal-paw-svg" viewBox="0 0 88 88" fill="none">
            <circle cx="44" cy="46" r="28" fill="#e88b3d" stroke="#f5f2ed" stroke-width="2.5"/>
            <ellipse cx="44" cy="52" rx="13" ry="10" fill="#f0949c"/>
            <circle cx="31" cy="36" r="5.5" fill="#f0949c"/>
            <circle cx="44" cy="31" r="6" fill="#f0949c"/>
            <circle cx="57" cy="36" r="5.5" fill="#f0949c"/>
          </svg>
        `;
        overlay.appendChild(paw);
        triggerSynthesizedSfx('normal');
        scheduleFx(session, 1250, cleanupPokeFx);
      }

      // ========================================================
      // 2. MÈO NOEL CƯỠI TUẦN LỘC THẢ QUÀ ('santa_cat_gift') — 3.7s
      // ========================================================
      function runSantaCatGiftFx(session, overlay, sender) {
        overlay.classList.add('fx-santa');
        const backdrop = document.createElement('div');
        backdrop.className = 'fx-backdrop fx-backdrop-xmas';
        overlay.appendChild(backdrop);

        if (session.reducedMotion) {
          const reducedCard = document.createElement('div');
          reducedCard.className = 'fx-reduced-center';
          reducedCard.innerHTML = buildSantaSvgMarkup() + `<div class="fx-reduced-tag">QUÀ TỪ ADMIN</div>`;
          overlay.appendChild(reducedCard);
          if (typeof showToast === 'function') showToast(`${sender} gửi Mèo Noel tặng quà cho bạn!`);
          scheduleFx(session, 2800, cleanupPokeFx);
          return;
        }

        const { ctx } = createCanvasLayer(overlay, session);
        const sleighWrap = document.createElement('div');
        sleighWrap.className = 'santa-arc-runner';
        sleighWrap.innerHTML = buildSantaSvgMarkup();
        overlay.appendChild(sleighWrap);

        const bannerWrap = document.createElement('div');
        bannerWrap.className = 'santa-labels-layer';
        overlay.appendChild(bannerWrap);

        if (!triggerSynthesizedSfx('santa_cat_gift')) {
          maybeShowAudioUnlockPill(overlay, session, 'santa_cat_gift');
        }
        if (typeof showToast === 'function') showToast(`${sender} gửi Mèo Noel thả mưa quà cho bạn!`);

        const particles = [];
        const gifts = [];
        const snow = [];
        const MAX_PARTICLES = 110;

        for (let i = 0; i < 36; i++) {
          snow.push({
            x: Math.random() * session.w,
            y: Math.random() * session.h,
            vx: -2.2 - Math.random() * 2.4,
            vy: 1.6 + Math.random() * 2.2,
            r: 1.5 + Math.random() * 2.6,
            a: 0.35 + Math.random() * 0.55
          });
        }

        const giftColors = [
          { body: '#e5484d', lid: '#f06165', ribbon: '#f5f2ed' },
          { body: '#f5f2ed', lid: '#e5484d', ribbon: '#e5484d' },
          { body: '#b91c1c', lid: '#ef4444', ribbon: '#fde68a' }
        ];
        const giftCount = 7;
        for (let i = 0; i < giftCount; i++) {
          scheduleFx(session, 420 + i * 165, () => {
            const frac = (i + 0.7) / (giftCount + 0.5);
            const c = giftColors[i % giftColors.length];
            gifts.push({
              x: session.w * (0.12 + frac * 0.76),
              y: session.h * (0.2 + Math.sin(frac * Math.PI) * 0.08),
              vx: (Math.random() - 0.5) * 1.6,
              vy: -1.2 + Math.random() * 1.2,
              rot: (Math.random() - 0.5) * 0.5,
              vrot: (Math.random() - 0.5) * 0.08,
              size: 28 + (i % 2) * 5,
              sx: 1,
              sy: 1,
              bounces: 0,
              exploded: false,
              bodyColor: c.body,
              lidColor: c.lid,
              ribbonColor: c.ribbon
            });
          });
        }

        scheduleFx(session, 2080, () => {
          triggerContentShake(session, 'fx-shake-light', 320);
          const confettiPalette = ['#e5484d', '#f5f2ed', '#fde68a', '#f06165', '#ffffff'];
          gifts.forEach((g) => {
            g.exploded = true;
            for (let k = 0; k < 12; k++) {
              if (particles.length >= MAX_PARTICLES) particles.shift();
              const ang = (Math.PI * 2 * k) / 12 + Math.random() * 0.4;
              const spd = 3.2 + Math.random() * 6.5;
              particles.push({
                kind: k % 3 === 0 ? 'star' : 'confetti',
                x: g.x,
                y: g.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 3.5,
                g: 0.16,
                drag: 0.97,
                size: 5 + Math.random() * 6,
                rot: Math.random() * Math.PI,
                vrot: (Math.random() - 0.5) * 0.25,
                color: confettiPalette[Math.floor(Math.random() * confettiPalette.length)],
                life: 1,
                decay: 0.015 + Math.random() * 0.01
              });
            }
          });

          ['QUÀ TỪ ADMIN', 'CHÚC XEM PHIM VUI', 'NOEL AN LÀNH'].forEach((txt, idx) => {
            const el = document.createElement('div');
            el.className = `santa-pop-label l${idx + 1}`;
            el.textContent = txt;
            bannerWrap.appendChild(el);
          });
        });

        const startTs = performance.now();
        function frame(now) {
          if (session.stopped) return;
          const elapsed = now - startTs;
          const w = session.w;
          const h = session.h;
          ctx.clearRect(0, 0, w, h);

          if (elapsed > 150 && elapsed < 1950 && Math.random() < 0.72) {
            const t = (elapsed - 150) / 1800;
            const sx = -80 + t * (w + 180);
            const sy = h * 0.24 - Math.sin(t * Math.PI) * (h * 0.1);
            if (particles.length < MAX_PARTICLES) {
              particles.push({
                kind: 'star',
                x: sx - 25 + (Math.random() - 0.5) * 24,
                y: sy + (Math.random() - 0.5) * 18,
                vx: -1.5 - Math.random() * 1.4,
                vy: (Math.random() - 0.5) * 0.9,
                g: 0.02,
                drag: 0.96,
                size: 4 + Math.random() * 5,
                color: Math.random() < 0.5 ? '#fde68a' : '#f5f2ed',
                life: 1,
                decay: 0.032
              });
            }
          }

          ctx.fillStyle = '#f5f2ed';
          for (let i = 0; i < snow.length; i++) {
            const sn = snow[i];
            sn.x += sn.vx;
            sn.y += sn.vy;
            if (sn.x < -10) sn.x = w + 10;
            if (sn.y > h + 10) { sn.y = -10; sn.x = Math.random() * w; }
            ctx.globalAlpha = sn.a * (elapsed > 3100 ? Math.max(0, 1 - (elapsed - 3100) / 600) : 1);
            ctx.beginPath();
            ctx.arc(sn.x, sn.y, sn.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          const floorY = h - 92;
          for (let i = 0; i < gifts.length; i++) {
            const g = gifts[i];
            if (g.exploded) continue;
            g.vy += 0.42;
            g.x += g.vx;
            g.y += g.vy;
            g.rot += g.vrot;
            g.sx += (1 - g.sx) * 0.22;
            g.sy += (1 - g.sy) * 0.22;

            if (g.y >= floorY) {
              g.y = floorY;
              if (g.bounces < 2) {
                g.vy = -Math.max(4.5, Math.abs(g.vy) * 0.52);
                g.vx *= 0.7;
                g.vrot *= 0.6;
                g.sx = 1.28;
                g.sy = 0.74;
                g.bounces++;
              } else {
                g.vy = 0;
                g.vx *= 0.85;
                g.rot *= 0.85;
              }
            }
            drawGiftBox(ctx, g);
          }

          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.vy += p.g;
            p.vx *= p.drag;
            p.vy *= p.drag;
            p.x += p.vx;
            p.y += p.vy;
            p.life -= p.decay;
            if (p.life <= 0) {
              particles.splice(i, 1);
              continue;
            }
            if (p.kind === 'star') {
              drawStar(ctx, p.x, p.y, p.size, p.color, p.life);
            } else {
              ctx.save();
              ctx.globalAlpha = p.life;
              ctx.translate(p.x, p.y);
              ctx.rotate((p.rot += p.vrot));
              ctx.fillStyle = p.color;
              ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
              ctx.restore();
            }
          }

          session.rafId = requestAnimationFrame(frame);
        }
        session.rafId = requestAnimationFrame(frame);
        scheduleFx(session, 3700, cleanupPokeFx);
      }

      function buildSantaSvgMarkup() {
        return `
          <svg class="santa-cat-hero-svg" viewBox="0 0 210 96" fill="none">
            <path d="M12 40 C26 30, 42 36, 54 44 L36 52 C24 52, 14 48, 12 40 Z" fill="#e5484d"/>
            <path d="M98 48 C118 44, 134 40, 148 36" stroke="#fde68a" stroke-width="1.8" stroke-dasharray="3 2"/>
            <g transform="translate(132,18)">
              <path d="M20 14 L15 2 M18 8 L12 6 M27 14 L33 2 M29 8 L36 6" stroke="#c89a6b" stroke-width="2.2" stroke-linecap="round"/>
              <ellipse cx="24" cy="34" rx="18" ry="10" fill="#9c6b3f"/>
              <circle cx="38" cy="22" r="9" fill="#9c6b3f"/>
              <circle cx="48" cy="22" r="3.4" fill="#e5484d"/>
              <circle cx="48" cy="22" r="6" fill="#e5484d" opacity="0.28"/>
              <circle cx="39" cy="20" r="1.6" fill="#1a120d"/>
              <path d="M12 42 L6 56 M20 43 L17 57 M32 43 L37 56 M39 40 L46 54" stroke="#7c522d" stroke-width="2.6" stroke-linecap="round"/>
            </g>
            <path d="M22 64 H92 C102 64 108 58 110 50" stroke="#f5f2ed" stroke-width="3" stroke-linecap="round"/>
            <path d="M30 48 H92 L85 62 H34 Z" fill="#e5484d"/>
            <rect x="34" y="48" width="56" height="3.2" fill="#f5f2ed"/>
            <g transform="translate(46,12)">
              <path d="M8 16 L6 6 L16 12 Z" fill="#e88b3d"/>
              <path d="M26 12 L33 5 L34 16 Z" fill="#e88b3d"/>
              <ellipse cx="21" cy="24" rx="13" ry="11.2" fill="#e88b3d"/>
              <ellipse cx="24" cy="27" rx="6.5" ry="4.5" fill="#f7e4cd"/>
              <circle cx="17" cy="22" r="1.7" fill="#1a120d"/>
              <circle cx="26" cy="22" r="1.7" fill="#1a120d"/>
              <path d="M21 25 h2.8 l-1.4 1.8 z" fill="#f0949c"/>
              <path d="M19 28.5 c1 1.1 2.2 1.1 3 0 c.8 1.1 2 1.1 3 0" stroke="#7a3b18" stroke-width="1.5" stroke-linecap="round"/>
              <path d="M8 15 C13 4, 24 0, 34 6 C30 8, 28 11, 28 15 Z" fill="#e5484d"/>
              <rect x="7" y="13.5" width="21" height="3.6" rx="1.8" fill="#f5f2ed"/>
              <circle cx="35.5" cy="6.5" r="2.6" fill="#f5f2ed"/>
            </g>
          </svg>
        `;
      }

      // ========================================================
      // 3. MÈO LIÊN HOÀN ĐẤM ANIME CUT-IN ('cat_combo_punch') — 3.6s
      // ========================================================
      function runCatComboPunchFx(session, overlay, sender) {
        overlay.classList.add('fx-punch');
        const backdrop = document.createElement('div');
        backdrop.className = 'fx-backdrop fx-backdrop-dark';
        overlay.appendChild(backdrop);

        if (session.reducedMotion) {
          const reducedCard = document.createElement('div');
          reducedCard.className = 'fx-reduced-center';
          reducedCard.innerHTML = buildAnimeCatCutinSvg() + `<div class="fx-reduced-tag">LIÊN HOÀN ĐẤM!</div>`;
          overlay.appendChild(reducedCard);
          if (typeof showToast === 'function') showToast(`${sender} tung Mèo liên hoàn đấm vào bạn!`);
          scheduleFx(session, 2600, cleanupPokeFx);
          return;
        }

        const { ctx } = createCanvasLayer(overlay, session);

        const cutin = document.createElement('div');
        cutin.className = 'anime-cutin-banner';
        cutin.innerHTML = `
          <div class="anime-cutin-inner">
            ${buildAnimeCatCutinSvg()}
            <div class="anime-cutin-text">
              <span>ADMIN SPECIAL</span>
              <strong>LIÊN HOÀN MÈO ĐẤM!</strong>
            </div>
          </div>
        `;
        overlay.appendChild(cutin);

        const flashEl = document.createElement('div');
        flashEl.className = 'punch-impact-flash';
        overlay.appendChild(flashEl);

        const crackWrap = document.createElement('div');
        crackWrap.className = 'glass-crack-layer';
        crackWrap.innerHTML = `
          <svg class="glass-crack-svg" viewBox="0 0 360 360" fill="none">
            <g stroke="#f5f2ed" stroke-linecap="round">
              <circle cx="180" cy="180" r="18" stroke-width="2.2" opacity="0.9"/>
              <circle cx="180" cy="180" r="44" stroke-width="1.4" opacity="0.65"/>
              <circle cx="180" cy="180" r="82" stroke-width="1.1" opacity="0.45"/>
              <circle cx="180" cy="180" r="126" stroke-width="0.9" opacity="0.3"/>
              <path d="M180 180 L186 24 M180 180 L282 54 M180 180 L340 162 M180 180 L316 274 M180 180 L212 344 M180 180 L88 326 M180 180 L22 224 M180 180 L58 84" stroke-width="1.8" opacity="0.88"/>
              <path d="M180 180 L236 108 L266 116 M180 180 L118 142 L94 120 M180 180 L244 242 L286 232 M180 180 L132 252 L114 292" stroke-width="1.2" opacity="0.68"/>
            </g>
            <circle cx="180" cy="180" r="24" fill="#ffffff" opacity="0.14"/>
          </svg>
        `;
        overlay.appendChild(crackWrap);

        if (!triggerSynthesizedSfx('cat_combo_punch')) {
          maybeShowAudioUnlockPill(overlay, session, 'cat_combo_punch');
        }
        if (typeof showToast === 'function') showToast(`${sender} tung Mèo liên hoàn đấm vào bạn!`);

        const punches = [];
        const rings = [];
        const sparks = [];
        const comics = [];
        const comicWords = ['BỐP!', 'CHÁT!', 'ĐÙNG!', 'BỊCH!'];
        let speedLinesActive = true;
        let hitstopUntil = 0;
        let megaPunch = null;

        for (let i = 0; i < 18; i++) {
          scheduleFx(session, 580 + i * 72, () => {
            const w = session.w;
            const h = session.h;
            const side = i % 4;
            let sx = 0, sy = 0;
            if (side === 0) { sx = -40; sy = h * (0.2 + Math.random() * 0.6); }
            else if (side === 1) { sx = w + 40; sy = h * (0.2 + Math.random() * 0.6); }
            else if (side === 2) { sx = w * (0.15 + Math.random() * 0.7); sy = -40; }
            else { sx = w * (0.15 + Math.random() * 0.7); sy = h + 40; }

            const tx = w * (0.24 + Math.random() * 0.52);
            const ty = h * (0.24 + Math.random() * 0.52);
            const angle = Math.atan2(ty - sy, tx - sx);

            punches.push({ sx, sy, tx, ty, angle, t: 0, size: 46 + Math.random() * 20, hit: false });
            if (i === 2) triggerContentShake(session, 'fx-shake-light', 450);
            if (i === 10) triggerContentShake(session, 'fx-shake-med', 600);
          });
        }

        scheduleFx(session, 1960, () => { hitstopUntil = performance.now() + 90; });

        scheduleFx(session, 2050, () => {
          const cx = session.w / 2;
          const cy = session.h / 2;
          megaPunch = { x: cx, y: cy, scale: 0.35, alpha: 1 };
          flashEl.classList.add('is-flashing');
          triggerContentShake(session, 'fx-shake-heavy', 480);

          rings.push({ x: cx, y: cy, r: 16, maxR: Math.max(session.w, session.h) * 0.55, alpha: 0.95, color: '#e5484d', lw: 6 });
          rings.push({ x: cx, y: cy, r: 8, maxR: Math.max(session.w, session.h) * 0.38, alpha: 0.85, color: '#f5f2ed', lw: 3 });

          for (let k = 0; k < 28; k++) {
            const a = (Math.PI * 2 * k) / 28 + Math.random() * 0.25;
            const sp = 5 + Math.random() * 11;
            sparks.push({
              x: cx, y: cy,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp,
              color: k % 3 === 0 ? '#f5f2ed' : '#e5484d',
              size: 4 + Math.random() * 5,
              life: 1,
              decay: 0.025,
              smoke: k % 4 === 0
            });
          }

          scheduleFx(session, 90, () => {
            speedLinesActive = false;
            crackWrap.classList.add('is-visible');
          });
        });

        scheduleFx(session, 3050, () => { crackWrap.classList.add('is-fading'); });

        function frame(now) {
          if (session.stopped) return;
          const w = session.w;
          const h = session.h;
          if (now < hitstopUntil) {
            session.rafId = requestAnimationFrame(frame);
            return;
          }
          ctx.clearRect(0, 0, w, h);

          if (speedLinesActive) {
            const cx = w / 2;
            const cy = h / 2;
            const maxR = Math.hypot(cx, cy);
            ctx.save();
            ctx.strokeStyle = 'rgba(245, 242, 237, 0.22)';
            for (let i = 0; i < 34; i++) {
              const a = (i / 34) * Math.PI * 2 + (now * 0.0025);
              const inner = maxR * (0.38 + (i % 3) * 0.11);
              ctx.lineWidth = (i % 4 === 0) ? 2.4 : 1.2;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
              ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
              ctx.stroke();
            }
            ctx.restore();
          }

          for (let i = punches.length - 1; i >= 0; i--) {
            const p = punches[i];
            p.t += 0.16;
            const prog = Math.min(1, p.t);
            const curX = p.sx + (p.tx - p.sx) * prog;
            const curY = p.sy + (p.ty - p.sy) * prog;
            const alpha = p.t > 1 ? Math.max(0, 1 - (p.t - 1) * 2.4) : 1;

            ctx.save();
            ctx.globalAlpha = alpha * 0.55;
            ctx.strokeStyle = '#e5484d';
            ctx.lineWidth = p.size * 0.34;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(curX - Math.cos(p.angle) * 65, curY - Math.sin(p.angle) * 65);
            ctx.lineTo(curX, curY);
            ctx.stroke();
            ctx.restore();

            drawCatPaw(ctx, curX, curY, p.size, p.angle + Math.PI / 2, alpha);

            if (prog >= 1 && !p.hit) {
              p.hit = true;
              rings.push({ x: p.tx, y: p.ty, r: 8, maxR: 62, alpha: 0.9, color: '#f5f2ed', lw: 3 });
              comics.push({
                text: comicWords[Math.floor(Math.random() * comicWords.length)],
                x: p.tx + (Math.random() - 0.5) * 26,
                y: p.ty - 14,
                rot: (Math.random() - 0.5) * 0.4,
                life: 1
              });
              for (let s = 0; s < 5; s++) {
                if (sparks.length > 90) sparks.shift();
                const sa = Math.random() * Math.PI * 2;
                const ss = 3 + Math.random() * 6;
                sparks.push({
                  x: p.tx, y: p.ty,
                  vx: Math.cos(sa) * ss,
                  vy: Math.sin(sa) * ss,
                  color: s % 2 === 0 ? '#e5484d' : '#fde68a',
                  size: 3 + Math.random() * 3,
                  life: 1,
                  decay: 0.05,
                  smoke: false
                });
              }
            }
            if (alpha <= 0) punches.splice(i, 1);
          }

          if (megaPunch) {
            megaPunch.scale += (2.4 - megaPunch.scale) * 0.28;
            megaPunch.alpha -= 0.045;
            if (megaPunch.alpha > 0) drawCatPaw(ctx, megaPunch.x, megaPunch.y, 92 * megaPunch.scale, 0, megaPunch.alpha);
            else megaPunch = null;
          }

          for (let i = rings.length - 1; i >= 0; i--) {
            const r = rings[i];
            r.r += (r.maxR - r.r) * 0.22;
            r.alpha -= 0.055;
            if (r.alpha <= 0) { rings.splice(i, 1); continue; }
            ctx.save();
            ctx.globalAlpha = r.alpha;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = r.lw;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          for (let i = sparks.length - 1; i >= 0; i--) {
            const sp = sparks[i];
            sp.x += sp.vx;
            sp.y += sp.vy;
            sp.vx *= 0.93;
            sp.vy *= 0.93;
            sp.life -= sp.decay;
            if (sp.life <= 0) { sparks.splice(i, 1); continue; }
            ctx.save();
            ctx.globalAlpha = sp.smoke ? sp.life * 0.35 : sp.life;
            ctx.fillStyle = sp.smoke ? '#cbd5e1' : sp.color;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.smoke ? sp.size * (2.2 - sp.life) : sp.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          for (let i = comics.length - 1; i >= 0; i--) {
            const cm = comics[i];
            cm.y -= 1.1;
            cm.life -= 0.042;
            if (cm.life <= 0) { comics.splice(i, 1); continue; }
            ctx.save();
            ctx.globalAlpha = cm.life;
            ctx.translate(cm.x, cm.y);
            ctx.rotate(cm.rot);
            ctx.font = '900 22px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#0a0a0c';
            ctx.strokeText(cm.text, 0, 0);
            ctx.fillStyle = '#e5484d';
            ctx.fillText(cm.text, 0, 0);
            ctx.restore();
          }

          session.rafId = requestAnimationFrame(frame);
        }
        session.rafId = requestAnimationFrame(frame);
        scheduleFx(session, 3600, cleanupPokeFx);
      }

      function buildAnimeCatCutinSvg() {
        return `
          <svg class="anime-cat-face-svg" viewBox="0 0 140 96" fill="none">
            <path d="M22 34 L16 8 L46 22 Z" fill="#e88b3d"/>
            <path d="M94 22 L124 8 L118 34 Z" fill="#e88b3d"/>
            <ellipse cx="70" cy="54" rx="46" ry="36" fill="#e88b3d"/>
            <path d="M52 22 L56 36 M70 18 L70 34 M88 22 L84 36" stroke="#b85c1b" stroke-width="3.5" stroke-linecap="round"/>
            <ellipse cx="70" cy="64" rx="22" ry="14" fill="#f7e4cd"/>
            <path d="M36 38 L58 46 M104 38 L82 46" stroke="#1a120d" stroke-width="4" stroke-linecap="round"/>
            <circle cx="49" cy="49" r="6" fill="#e5484d"/>
            <circle cx="91" cy="49" r="6" fill="#e5484d"/>
            <path d="M49 36 V62 M36 49 H62 M91 36 V62 M78 49 H104" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
            <path d="M52 67 Q70 59 88 67 Q70 81 52 67 Z" fill="#7a1f24"/>
            <path d="M58 66 L62 72 L66 66 M74 66 L78 72 L82 66" fill="#ffffff"/>
          </svg>
        `;
      }

      // ========================================================
      // 4. MÈO HÔN GIÓ ĐỂ LẠI DẤU SON TRÊN KÍNH ('cat_kiss') — 3.5s
      // ========================================================
      function runCatKissFx(session, overlay, sender) {
        overlay.classList.add('fx-kiss');
        const backdrop = document.createElement('div');
        backdrop.className = 'fx-backdrop fx-backdrop-kiss';
        overlay.appendChild(backdrop);

        if (session.reducedMotion) {
          const reducedCard = document.createElement('div');
          reducedCard.className = 'fx-reduced-center';
          reducedCard.innerHTML = buildKissCatSvg() + `<div class="fx-reduced-tag">CHỤT!</div>`;
          overlay.appendChild(reducedCard);
          if (typeof showToast === 'function') showToast(`${sender} gửi một nụ hôn mèo cam tới bạn!`);
          scheduleFx(session, 2600, cleanupPokeFx);
          return;
        }

        const { ctx } = createCanvasLayer(overlay, session);

        const catActor = document.createElement('div');
        catActor.className = 'kiss-cat-actor';
        catActor.innerHTML = buildKissCatSvg();
        overlay.appendChild(catActor);

        const lipMark = document.createElement('div');
        lipMark.className = 'kiss-glass-mark';
        lipMark.innerHTML = `
          <div class="kiss-frost-patch"></div>
          <svg class="kiss-lip-svg" viewBox="0 0 140 90" fill="none">
            <path d="M12 46 C30 16, 54 14, 70 30 C86 14, 110 16, 128 46 C106 38, 86 44, 70 42 C54 44, 34 38, 12 46 Z" fill="#e5484d"/>
            <path d="M16 50 C38 78, 102 78, 124 50 C102 58, 84 54, 70 55 C56 54, 38 58, 16 50 Z" fill="#d93840"/>
            <path d="M38 62 Q70 72 102 62" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.38"/>
          </svg>
          <div class="kiss-chut-label">CHỤT!</div>
        `;
        overlay.appendChild(lipMark);

        if (!triggerSynthesizedSfx('cat_kiss')) {
          maybeShowAudioUnlockPill(overlay, session, 'cat_kiss');
        }
        if (typeof showToast === 'function') showToast(`${sender} gửi một nụ hôn mèo cam tới bạn!`);

        const bokeh = [];
        const hearts = [];
        const shockwaves = [];

        for (let i = 0; i < 24; i++) {
          bokeh.push({
            x: Math.random() * session.w,
            y: session.h + Math.random() * 120,
            vy: -(0.7 + Math.random() * 1.4),
            r: 8 + Math.random() * 20,
            a: 0.12 + Math.random() * 0.22,
            color: i % 2 === 0 ? '#f472b6' : '#e5484d'
          });
        }

        scheduleFx(session, 1020, () => {
          const cx = session.w / 2;
          const cy = session.h / 2;
          lipMark.classList.add('is-stamped');
          shockwaves.push({ x: cx, y: cy, size: 22, maxSize: Math.min(session.w, session.h) * 0.65, alpha: 0.92 });

          for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
            const spd = 2.4 + Math.random() * 5.2;
            hearts.push({
              kind: i % 3 === 0 ? 'petal' : 'heart',
              x: cx,
              y: cy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 1.2,
              swirl: (Math.random() - 0.5) * 0.08,
              rot: Math.random() * Math.PI,
              size: 11 + Math.random() * 10,
              color: i % 3 === 0 ? '#fbcfe8' : (i % 2 === 0 ? '#f472b6' : '#e5484d'),
              life: 1,
              decay: 0.011 + Math.random() * 0.008
            });
          }
        });

        scheduleFx(session, 2150, () => { lipMark.classList.add('is-sliding'); });

        function frame() {
          if (session.stopped) return;
          const w = session.w;
          const h = session.h;
          ctx.clearRect(0, 0, w, h);

          for (let i = 0; i < bokeh.length; i++) {
            const b = bokeh[i];
            b.y += b.vy;
            if (b.y < -40) { b.y = h + 40; b.x = Math.random() * w; }
            ctx.save();
            ctx.globalAlpha = b.a;
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.size += (sw.maxSize - sw.size) * 0.14;
            sw.alpha -= 0.032;
            if (sw.alpha <= 0) { shockwaves.splice(i, 1); continue; }
            ctx.save();
            ctx.globalAlpha = sw.alpha;
            ctx.strokeStyle = '#f472b6';
            ctx.lineWidth = 4;
            ctx.translate(sw.x, sw.y);
            const s = sw.size * 0.5;
            ctx.beginPath();
            ctx.moveTo(0, -s * 0.15);
            ctx.bezierCurveTo(-s, -s * 0.9, -s * 1.1, s * 0.45, 0, s);
            ctx.bezierCurveTo(s * 1.1, s * 0.45, s, -s * 0.9, 0, -s * 0.15);
            ctx.stroke();
            ctx.restore();
          }

          for (let i = hearts.length - 1; i >= 0; i--) {
            const hItem = hearts[i];
            hItem.x += hItem.vx;
            hItem.y += hItem.vy;
            hItem.vx *= 0.975;
            hItem.vy = hItem.vy * 0.975 - 0.03;
            hItem.rot += hItem.swirl;
            hItem.life -= hItem.decay;
            if (hItem.life <= 0) { hearts.splice(i, 1); continue; }
            if (hItem.kind === 'heart') {
              drawHeart(ctx, hItem.x, hItem.y, hItem.size, hItem.color, hItem.life, hItem.rot);
            } else {
              ctx.save();
              ctx.globalAlpha = hItem.life;
              ctx.translate(hItem.x, hItem.y);
              ctx.rotate(hItem.rot);
              ctx.fillStyle = hItem.color;
              ctx.beginPath();
              ctx.ellipse(0, 0, hItem.size * 0.55, hItem.size * 0.28, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          session.rafId = requestAnimationFrame(frame);
        }
        session.rafId = requestAnimationFrame(frame);
        scheduleFx(session, 3500, cleanupPokeFx);
      }

      function buildKissCatSvg() {
        return `
          <svg class="kiss-cat-hero-svg" viewBox="0 0 140 120" fill="none">
            <path d="M28 42 L20 14 L48 28 Z" fill="#e88b3d"/>
            <path d="M30 37 L25 22 L43 30 Z" fill="#f0949c"/>
            <path d="M92 28 L120 14 L112 42 Z" fill="#e88b3d"/>
            <path d="M97 30 L114 22 L109 37 Z" fill="#f0949c"/>
            <ellipse cx="70" cy="64" rx="44" ry="36" fill="#e88b3d"/>
            <ellipse cx="70" cy="74" rx="22" ry="14" fill="#f7e4cd"/>
            <path d="M44 56 Q52 46 60 56" stroke="#1a120d" stroke-width="3.6" stroke-linecap="round"/>
            <path d="M80 56 Q88 46 96 56" stroke="#1a120d" stroke-width="3.6" stroke-linecap="round"/>
            <ellipse cx="42" cy="68" rx="8.5" ry="4.5" fill="#f472b6" opacity="0.7"/>
            <ellipse cx="98" cy="68" rx="8.5" ry="4.5" fill="#f472b6" opacity="0.7"/>
            <path d="M66 66 h8 l-4 4 z" fill="#f0949c"/>
            <path d="M61 78 Q70 72 79 78 Q70 86 61 78 Z" fill="#e5484d"/>
          </svg>
        `;
      }

      // ========================================================
      // 5. CHIÊU #4 — ĐẦU ẢNH NGỌC HOÀNG MÈO CAM ĐẠI ĐẾ ('jade_emperor_cat')
      // ========================================================
      function buildJadeEmperorCatSvg() {
        return `
          <svg class="jade-emperor-svg" viewBox="0 0 260 240" fill="none">
            <!-- Vòng kim quang sau gáy -->
            <g class="jade-halo-spin">
              <circle cx="130" cy="126" r="88" stroke="#ffd166" stroke-width="2.2" stroke-dasharray="10 6" opacity="0.85"/>
              <circle cx="130" cy="126" r="74" stroke="#ffea94" stroke-width="1.4" opacity="0.6"/>
              <path d="M130 22 V42 M130 210 V230 M26 126 H46 M214 126 H234 M56 52 L70 66 M190 186 L204 200 M204 52 L190 66 M70 186 L56 200" stroke="#ffd166" stroke-width="2.5" stroke-linecap="round"/>
            </g>
            <!-- Tai & Đầu Mèo Cam Đại Đế -->
            <path d="M74 106 L64 68 L104 88 Z" fill="#e88b3d"/>
            <path d="M78 100 L72 78 L98 90 Z" fill="#f0949c"/>
            <path d="M156 88 L196 68 L186 106 Z" fill="#e88b3d"/>
            <path d="M162 90 L188 78 L182 100 Z" fill="#f0949c"/>
            <ellipse cx="130" cy="134" rx="58" ry="48" fill="#e88b3d" stroke="#ffd166" stroke-width="2"/>
            <path d="M108 92 L113 108 M130 88 L130 106 M152 92 L147 108" stroke="#b85c1b" stroke-width="4" stroke-linecap="round"/>
            <ellipse cx="130" cy="150" rx="28" ry="18" fill="#f7e4cd"/>
            <path d="M125 142 h10 l-5 5.5 z" fill="#f0949c"/>
            <path d="M114 156 Q130 148 146 156" stroke="#7a1f24" stroke-width="2.6" stroke-linecap="round"/>

            <!-- Mũ miện bình thiên Ngọc Hoàng + rèm hạt ngọc -->
            <g class="jade-crown-group">
              <path d="M62 72 L130 56 L198 72 L130 84 Z" fill="#1a120d" stroke="#ffd166" stroke-width="2.6"/>
              <rect x="92" y="76" width="76" height="16" rx="4" fill="#b91c1c" stroke="#ffd166" stroke-width="2"/>
              <circle cx="130" cy="84" r="5" fill="#ffd166"/>
              <!-- Chuỗi hạt ngọc rủ trước trán -->
              <g stroke="#ffea94" stroke-width="1.4" opacity="0.9">
                <line x1="84" y1="78" x2="84" y2="112"/><circle cx="84" cy="92" r="2.2" fill="#ffea94"/><circle cx="84" cy="108" r="2.6" fill="#ffd166"/>
                <line x1="102" y1="81" x2="102" y2="115"/><circle cx="102" cy="95" r="2.2" fill="#ffea94"/><circle cx="102" cy="112" r="2.6" fill="#ffd166"/>
                <line x1="120" y1="83" x2="120" y2="114"/><circle cx="120" cy="97" r="2.2" fill="#ffea94"/><circle cx="120" cy="112" r="2.6" fill="#ffd166"/>
                <line x1="140" y1="83" x2="140" y2="114"/><circle cx="140" cy="97" r="2.2" fill="#ffea94"/><circle cx="140" cy="112" r="2.6" fill="#ffd166"/>
                <line x1="158" y1="81" x2="158" y2="115"/><circle cx="158" cy="95" r="2.2" fill="#ffea94"/><circle cx="158" cy="112" r="2.6" fill="#ffd166"/>
                <line x1="176" y1="78" x2="176" y2="112"/><circle cx="176" cy="92" r="2.2" fill="#ffea94"/><circle cx="176" cy="108" r="2.6" fill="#ffd166"/>
              </g>
            </g>

            <!-- Mắt nhắm ban đầu -> mở bừng ánh kim/đỏ khinh thường ở 2.0s -->
            <g class="jade-eyes-closed">
              <path d="M94 128 Q106 134 118 128" stroke="#1a120d" stroke-width="3.2" stroke-linecap="round"/>
              <path d="M142 128 Q154 134 166 128" stroke="#1a120d" stroke-width="3.2" stroke-linecap="round"/>
            </g>
            <g class="jade-eyes-open">
              <!-- Mí nửa khép uy nghiêm -->
              <path d="M90 124 L120 128 Q106 138 90 124 Z" fill="#ffd166" stroke="#1a120d" stroke-width="2"/>
              <path d="M170 124 L140 128 Q154 138 170 124 Z" fill="#ffd166" stroke="#1a120d" stroke-width="2"/>
              <!-- Con ngươi dọc đỏ #e5484d -->
              <ellipse cx="106" cy="129" rx="2.6" ry="5.5" fill="#e5484d"/>
              <ellipse cx="154" cy="129" rx="2.6" ry="5.5" fill="#e5484d"/>
              <!-- Tia lóe -->
              <path d="M106 118 V140 M96 129 H116 M154 118 V140 M144 129 H164" stroke="#ffea94" stroke-width="1.6" stroke-linecap="round"/>
            </g>
          </svg>
        `;
      }

      function closeJadeEdictTray(resumePausedVideo) {
        const tray = document.getElementById('jadeEdictTrayRoot');
        if (tray) tray.remove();
        if (resumePausedVideo) {
          const video = document.getElementById('videoPlayer');
          if (video && video.paused && video.src) {
            video.play().catch(() => {});
          }
        }
      }

      function openJadeEdictMovieTray(wasVideoPlaying, sender) {
        closeJadeEdictTray(false);
        const movies = getTopMovies2026(6);

        const root = document.createElement('div');
        root.id = 'jadeEdictTrayRoot';
        root.className = 'jade-edict-tray-backdrop';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Thánh Chỉ Phim Nổi 2026');

        const cardsHtml = movies.length > 0
          ? movies.map((m, idx) => {
              const safeSlug = escapeHtml(m.slug || '');
              const safeName = escapeHtml(m.name || 'Phim nổi bật');
              const safeYear = escapeHtml(String(m.year || 2026));
              const safeImg = escapeHtml(sanitizeUrl(formatImageUrl(m.poster_url || m.thumb_url), ''));
              return `
                <article class="edict-movie-card" style="--drop-delay:${idx * 90}ms;" data-edict-slug="${safeSlug}">
                  <div class="edict-poster-wrap">
                    <img src="${safeImg}" alt="${safeName}" loading="lazy">
                    <span class="edict-year-tag">${safeYear}</span>
                  </div>
                  <div class="edict-movie-name" title="${safeName}">${safeName}</div>
                  <button type="button" class="edict-play-btn" data-edict-slug="${safeSlug}">Xem ngay</button>
                </article>
              `;
            }).join('')
          : `<p class="edict-empty-msg">Kho phim đang tải, hãy thử lại sau giây lát!</p>`;

        root.innerHTML = `
          <div class="jade-edict-card">
            <div class="jade-edict-head">
              <div>
                <div class="jade-edict-kicker">THÁNH CHỈ TỪ ${escapeHtml(String(sender || 'ADMIN').toUpperCase())}</div>
                <h3 class="jade-edict-title">Thánh Chỉ Phim Nổi 2026</h3>
              </div>
              <button type="button" class="btn-tool" data-edict-close="1" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="jade-edict-grid">${cardsHtml}</div>
            <div class="jade-edict-foot">
              <button type="button" class="edict-close-btn" data-edict-close="1">${wasVideoPlaying ? 'Đóng & Xem tiếp phim cũ' : 'Đóng Thánh Chỉ'}</button>
            </div>
          </div>
        `;

        root.addEventListener('click', (e) => {
          if (e.target === root || e.target.closest('[data-edict-close]')) {
            closeJadeEdictTray(wasVideoPlaying);
            return;
          }
          const target = e.target.closest('[data-edict-slug]');
          if (target && target.dataset.edictSlug) {
            const slug = target.dataset.edictSlug;
            closeJadeEdictTray(false);
            if (typeof openPlayer === 'function') openPlayer(slug);
          }
        });

        document.body.appendChild(root);
      }

      function runJadeEmperorCatFx(session, overlay, sender) {
        overlay.classList.add('fx-jade');

        // Tạm dừng <video> nếu đang chạy (KHÔNG xóa/reload iframe.src)
        const video = document.getElementById('videoPlayer');
        const wasVideoPlaying = Boolean(video && !video.paused && !video.ended);
        if (wasVideoPlaying) {
          try { video.pause(); } catch (e) {}
        }

        if (session.reducedMotion) {
          // Bỏ rung/flash, bỏ khóa ngay, mở thẳng khay Thánh Chỉ + thông báo
          if (typeof showToast === 'function') showToast(`${sender} giáng Thánh Chỉ Ngọc Hoàng Mèo Cam!`);
          openJadeEdictMovieTray(wasVideoPlaying, sender);
          scheduleFx(session, 400, cleanupPokeFx);
          return;
        }

        // Pha 1: Lớp đóng băng không gian (pointer-events: auto tạm khóa ~3.8s, watchdog mở khóa chắc chắn)
        overlay.classList.add('is-space-locked');
        const freezeLayer = document.createElement('div');
        freezeLayer.className = 'jade-freeze-backdrop';
        overlay.appendChild(freezeLayer);

        // Watchdog an toàn tuyệt đối: không bao giờ kẹt khóa màn hình
        scheduleFx(session, 5600, () => {
          overlay.classList.remove('is-space-locked');
        });

        const { ctx } = createCanvasLayer(overlay, session);

        // Trận pháp Bát Quái SVG xoay ngược hút sáng
        const arrayWrap = document.createElement('div');
        arrayWrap.className = 'jade-bagua-array';
        arrayWrap.innerHTML = `
          <svg viewBox="0 0 280 280" fill="none">
            <circle cx="140" cy="140" r="126" stroke="#ffd166" stroke-width="2" stroke-dasharray="14 8" opacity="0.8"/>
            <circle cx="140" cy="140" r="98" stroke="#ffea94" stroke-width="1.4" opacity="0.65"/>
            <polygon points="140,22 224,56 258,140 224,224 140,258 56,224 22,140 56,56" stroke="#ffd166" stroke-width="1.8" opacity="0.72"/>
            <polygon points="140,46 206,74 234,140 206,206 140,234 74,206 46,140 74,74" stroke="#ffea94" stroke-width="1.2" opacity="0.5"/>
          </svg>
        `;
        overlay.appendChild(arrayWrap);

        // Pha 2: Đầu ảnh Ngọc Hoàng Mèo Cam Đại Đế + câu thoại (textContent)
        const emperorStage = document.createElement('div');
        emperorStage.className = 'jade-emperor-stage';
        emperorStage.innerHTML = buildJadeEmperorCatSvg();
        const quoteEl = document.createElement('div');
        quoteEl.className = 'jade-emperor-quote';
        quoteEl.textContent = 'Phàm nhân, tiếp Thánh Chỉ Phim Nổi 2026!';
        emperorStage.appendChild(quoteEl);
        overlay.appendChild(emperorStage);

        // Pha 3: Thanh kim kiếm hư ảnh bổ xuống + flash trắng-kim + vệt chém
        const swordWrap = document.createElement('div');
        swordWrap.className = 'jade-sword-strike';
        swordWrap.innerHTML = `
          <svg viewBox="0 0 120 420" fill="none">
            <path d="M60 10 L76 74 L70 330 L60 408 L50 330 L44 74 Z" fill="url(#jadeSwordGrad)" stroke="#ffea94" stroke-width="2"/>
            <rect x="24" y="66" width="72" height="14" rx="6" fill="#ffd166" stroke="#b45309" stroke-width="2"/>
            <rect x="52" y="20" width="16" height="48" rx="4" fill="#b91c1c" stroke="#ffd166" stroke-width="2"/>
            <defs>
              <linearGradient id="jadeSwordGrad" x1="60" y1="10" x2="60" y2="408" gradientUnits="userSpaceOnUse">
                <stop stop-color="#ffffff"/>
                <stop offset="0.35" stop-color="#ffea94"/>
                <stop offset="1" stop-color="#ffd166"/>
              </linearGradient>
            </defs>
          </svg>
        `;
        overlay.appendChild(swordWrap);

        const slashLine = document.createElement('div');
        slashLine.className = 'jade-slash-scar';
        overlay.appendChild(slashLine);

        const flashEl = document.createElement('div');
        flashEl.className = 'jade-gold-flash';
        overlay.appendChild(flashEl);

        if (!triggerSynthesizedSfx('jade_emperor_cat')) {
          maybeShowAudioUnlockPill(overlay, session, 'jade_emperor_cat');
        }
        if (typeof showToast === 'function') showToast(`${sender} giáng Đầu Ảnh Ngọc Hoàng Mèo Cam Đại Đế!`);

        // Timeline các pha
        scheduleFx(session, 1450, () => {
          emperorStage.classList.add('is-descended');
        });
        scheduleFx(session, 1980, () => {
          emperorStage.classList.add('is-eyes-open');
        });
        scheduleFx(session, 3150, () => {
          swordWrap.classList.add('is-striking');
        });

        let hitstopUntil = 0;
        const goldParticles = [];
        const shockwaves = [];
        let phaseMode = 'inward';

        scheduleFx(session, 3320, () => {
          hitstopUntil = performance.now() + 100;
        });

        scheduleFx(session, 3420, () => {
          phaseMode = 'burst';
          flashEl.classList.add('is-flashing');
          slashLine.classList.add('is-visible');
          triggerContentShake(session, 'fx-shake-heavy', 550);

          const cx = session.w / 2;
          const cy = session.h / 2;
          shockwaves.push({ x: cx, y: cy, r: 24, maxR: Math.max(session.w, session.h) * 0.72, alpha: 0.95, color: '#ffd166', lw: 7 });
          shockwaves.push({ x: cx, y: cy, r: 10, maxR: Math.max(session.w, session.h) * 0.5, alpha: 0.9, color: '#ffffff', lw: 3 });

          for (let i = 0; i < 48; i++) {
            const a = (Math.PI * 2 * i) / 48 + Math.random() * 0.2;
            const spd = 4 + Math.random() * 10;
            goldParticles.push({
              x: cx, y: cy,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              size: 3.5 + Math.random() * 5,
              color: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#ffd166' : '#ffea94'),
              life: 1,
              decay: 0.018 + Math.random() * 0.012
            });
          }
        });

        // Quét tan khóa không gian & mở khay 6 phim nổi 2026
        scheduleFx(session, 3820, () => {
          overlay.classList.remove('is-space-locked');
          freezeLayer.classList.add('is-clearing');
          emperorStage.classList.add('is-fading');
          arrayWrap.classList.add('is-fading');
          openJadeEdictMovieTray(wasVideoPlaying, sender);
        });

        function frame(now) {
          if (session.stopped) return;
          if (now < hitstopUntil) {
            session.rafId = requestAnimationFrame(frame);
            return;
          }
          const w = session.w;
          const h = session.h;
          const cx = w / 2;
          const cy = h / 2;
          ctx.clearRect(0, 0, w, h);

          if (phaseMode === 'inward' && goldParticles.length < 75 && Math.random() < 0.85) {
            const ang = Math.random() * Math.PI * 2;
            const dist = Math.max(w, h) * (0.35 + Math.random() * 0.25);
            goldParticles.push({
              x: cx + Math.cos(ang) * dist,
              y: cy + Math.sin(ang) * dist,
              vx: -Math.cos(ang) * (3.5 + Math.random() * 3.5),
              vy: -Math.sin(ang) * (3.5 + Math.random() * 3.5),
              size: 2.5 + Math.random() * 4,
              color: Math.random() < 0.5 ? '#ffd166' : '#ffea94',
              life: 1,
              decay: 0.022
            });
          }

          for (let i = shockwaves.length - 1; i >= 0; i--) {
            const r = shockwaves[i];
            r.r += (r.maxR - r.r) * 0.16;
            r.alpha -= 0.032;
            if (r.alpha <= 0) { shockwaves.splice(i, 1); continue; }
            ctx.save();
            ctx.globalAlpha = r.alpha;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = r.lw;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          for (let i = goldParticles.length - 1; i >= 0; i--) {
            const p = goldParticles[i];
            p.x += p.vx;
            p.y += p.vy;
            if (phaseMode === 'burst') {
              p.vx *= 0.95;
              p.vy *= 0.95;
            }
            p.life -= p.decay;
            if (p.life <= 0) { goldParticles.splice(i, 1); continue; }
            drawStar(ctx, p.x, p.y, p.size, p.color, p.life);
          }

          session.rafId = requestAnimationFrame(frame);
        }
        session.rafId = requestAnimationFrame(frame);
        scheduleFx(session, 5600, cleanupPokeFx);
      }

      // ========================================================
      // 6. CHIÊU #5 — THIỆP NOEL SANTA ĐẠI ĐẾ ADMIN ('santa_wish_card')
      // Tách DOM thiệp độc lập khỏi cleanupPokeFx() để không mất chữ khi có poke khác
      // ========================================================
      let lastWishSentAt = 0;

      function openSantaWishCardModal(sender, isPreview) {
        const existing = document.getElementById('santaWishCardRoot');
        if (existing) existing.remove();

        const root = document.createElement('div');
        root.id = 'santaWishCardRoot';
        root.className = 'santa-wish-root';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Thiệp Noel Santa Đại Đế Admin');

        const defaultName = (typeof getMyName === 'function') ? getMyName() : '';
        const safeSender = escapeHtml(sender || 'Santa Đại Đế Admin');

        root.innerHTML = `
          <div class="santa-wish-envelope is-opening" id="santaWishEnvelope">
            <div class="santa-env-flap"></div>
            <div class="santa-env-body">
              <div class="santa-wax-seal" aria-hidden="true">
                <svg viewBox="0 0 44 44" fill="none">
                  <circle cx="22" cy="22" r="20" fill="#b91c1c" stroke="#f5f2ed" stroke-width="1.6"/>
                  <path d="M13 18 L11 11 L18 15 Z M26 15 L33 11 L31 18 Z" fill="#e88b3d"/>
                  <ellipse cx="22" cy="24" rx="10" ry="8.5" fill="#e88b3d"/>
                  <path d="M13 16 C16 9, 25 8, 31 12 C28 13, 27 15, 27 17 Z" fill="#e5484d"/>
                  <rect x="12" y="15.5" width="16" height="2.6" rx="1.3" fill="#f5f2ed"/>
                  <circle cx="18.5" cy="23" r="1.4" fill="#1a120d"/>
                  <circle cx="25.5" cy="23" r="1.4" fill="#1a120d"/>
                  <path d="M20.5 26.5 c.8.8 1.8.8 2.4 0" stroke="#7a3b18" stroke-width="1.3" stroke-linecap="round"/>
                </svg>
              </div>
            </div>

            <div class="santa-wish-card" id="santaWishPaper">
              <div class="santa-wish-head">
                <div>
                  <div class="santa-wish-kicker">THIỆP GIÁNG SINH ĐẶC BIỆT</div>
                  <h3 class="santa-wish-title">Thư gửi ${safeSender}</h3>
                </div>
                <button type="button" class="btn-tool" data-wish-close="1" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>
              </div>

              <p class="santa-wish-intro" id="santaWishIntroText"></p>
              ${isPreview ? '<div class="santa-wish-demo-note">Chế độ Xem thử cục bộ — bấm gửi chỉ chạy hoạt ảnh, không ghi vào Firestore.</div>' : ''}

              <div class="santa-wish-field">
                <label for="santaWishNameInput">Tên của bạn:</label>
                <input type="text" id="santaWishNameInput" maxlength="60" placeholder="Nhập tên của bạn...">
              </div>

              <div class="santa-wish-field">
                <label for="santaWishTextInput">Điều ước / Bộ phim muốn tìm:</label>
                <textarea id="santaWishTextInput" rows="3" maxlength="300" placeholder="Viết điều ước Noel hoặc tên phim bạn muốn Santa Đại Đế tìm giúp..."></textarea>
              </div>

              <div class="santa-quick-chips">
                <button type="button" class="santa-chip" data-quick-wish="Santa Đại Đế tìm giúp mình bộ phim: ">Tìm giúp bộ phim</button>
                <button type="button" class="santa-chip" data-quick-wish="Chúc Santa Đại Đế và mọi người mùa Giáng Sinh thật ấm áp, xem phim siêu vui!">Chúc Noel vui</button>
                <button type="button" class="santa-chip" data-quick-wish="Ước mùa Noel này có người cùng cày phim xuyên đêm!">Ước có người xem cùng</button>
              </div>

              <div class="santa-wish-actions">
                <button type="button" class="btn-poke-mute" data-wish-close="1">Để sau</button>
                <button type="button" class="btn-hero-play santa-wish-send-btn" id="btnSendSantaWish">Niêm phong &amp; Gửi Santa Đại Đế</button>
              </div>
            </div>
          </div>
        `;

        const introEl = root.querySelector('#santaWishIntroText');
        if (introEl) {
          introEl.textContent = 'Mùa Noel đến rồi! Gửi một điều ước nhỏ hoặc tên bộ phim bạn đang tìm kiếm tới Hòm Thư Điều Ước của Santa Đại Đế nhé.';
        }
        const nameInput = root.querySelector('#santaWishNameInput');
        if (nameInput) nameInput.value = defaultName;

        root.addEventListener('click', async (e) => {
          if (e.target.closest('[data-wish-close]')) {
            root.remove();
            return;
          }

          const chip = e.target.closest('[data-quick-wish]');
          if (chip) {
            const ta = root.querySelector('#santaWishTextInput');
            if (ta) {
              ta.value = chip.dataset.quickWish;
              ta.focus();
            }
            return;
          }

          const sendBtn = e.target.closest('#btnSendSantaWish');
          if (!sendBtn) return;

          if (typeof getAudioContext === 'function') getAudioContext();

          const fromNameVal = (nameInput ? nameInput.value.trim() : '') || defaultName || 'Khách Noel';
          const textInput = root.querySelector('#santaWishTextInput');
          const wishTextVal = textInput ? textInput.value.trim() : '';
          if (!wishTextVal) {
            if (typeof showToast === 'function') showToast('Hãy viết điều ước hoặc tên phim trước khi niêm phong!', true);
            if (textInput) textInput.focus();
            return;
          }

          const now = Date.now();
          if (!isPreview && now - lastWishSentAt < 15000) {
            const remain = Math.ceil((15000 - (now - lastWishSentAt)) / 1000);
            if (typeof showToast === 'function') showToast(`Vui lòng chờ ${remain}s trước khi gửi tiếp điều ước!`, true);
            return;
          }

          sendBtn.disabled = true;
          try {
            if (!isPreview && typeof window.submitSantaWish === 'function') {
              await window.submitSantaWish({
                fromName: fromNameVal.slice(0, 60),
                wishText: wishTextVal.slice(0, 300)
              });
              lastWishSentAt = Date.now();
            }

            triggerSynthesizedSfx('santa_wish_send');
            const envEl = root.querySelector('#santaWishEnvelope');
            if (envEl) {
              envEl.classList.remove('is-opening');
              envEl.classList.add('is-sealing-fly');
            }
            if (typeof showToast === 'function') {
              showToast(isPreview ? 'Đã chạy thử niêm phong & bay lên trời (không lưu DB)!' : 'Đã niêm phong & gửi điều ước tới Santa Đại Đế!');
            }
            setTimeout(() => {
              if (root.parentNode) root.remove();
            }, 1350);
          } catch (err) {
            sendBtn.disabled = false;
            if (typeof showToast === 'function') showToast('Không thể gửi điều ước lúc này. Thử lại sau!', true);
          }
        });

        document.body.appendChild(root);
      }

      function runSantaWishCardFx(session, overlay, sender, opts) {
        const isPreview = Boolean(opts && opts.isPreview);
        overlay.classList.add('fx-wish-intro');

        const backdrop = document.createElement('div');
        backdrop.className = 'fx-backdrop fx-backdrop-xmas';
        overlay.appendChild(backdrop);

        if (!triggerSynthesizedSfx('santa_wish_card')) {
          maybeShowAudioUnlockPill(overlay, session, 'santa_wish_card');
        }

        if (session.reducedMotion) {
          openSantaWishCardModal(sender, isPreview);
          scheduleFx(session, 500, cleanupPokeFx);
          return;
        }

        const { ctx } = createCanvasLayer(overlay, session);
        const snow = [];
        for (let i = 0; i < 32; i++) {
          snow.push({
            x: Math.random() * session.w,
            y: Math.random() * session.h,
            vx: -0.6 + Math.random() * 1.2,
            vy: 0.9 + Math.random() * 1.6,
            r: 1.5 + Math.random() * 2.4,
            a: 0.35 + Math.random() * 0.5
          });
        }

        function frame() {
          if (session.stopped) return;
          const w = session.w;
          const h = session.h;
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = '#f5f2ed';
          for (let i = 0; i < snow.length; i++) {
            const s = snow[i];
            s.x += s.vx;
            s.y += s.vy;
            if (s.y > h + 8) { s.y = -8; s.x = Math.random() * w; }
            ctx.globalAlpha = s.a;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          session.rafId = requestAnimationFrame(frame);
        }
        session.rafId = requestAnimationFrame(frame);

        scheduleFx(session, 350, () => {
          openSantaWishCardModal(sender, isPreview);
        });
        scheduleFx(session, 2400, cleanupPokeFx);
      }

      // ---- Entry point dùng chung ----
      function playPokeFx(pokeType, fromName, opts) {
        cleanupPokeFx();

        const validTypes = [
          'normal',
          'santa_cat_gift',
          'cat_combo_punch',
          'cat_kiss',
          'jade_emperor_cat',
          'santa_wish_card'
        ];
        const safeType = validTypes.includes(pokeType) ? pokeType : 'normal';
        const reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

        const overlay = document.createElement('div');
        overlay.id = 'adminCatPokeOverlay';
        overlay.className = 'poke-fx-overlay' + (reducedMotion ? ' is-reduced' : '');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.appendChild(overlay);

        const session = {
          stopped: false,
          rafId: null,
          timers: [],
          overlay: overlay,
          reducedMotion: reducedMotion,
          onResize: null,
          w: window.innerWidth,
          h: window.innerHeight
        };
        activeSession = session;

        const sender = fromName || 'Admin';
        if (safeType === 'santa_cat_gift') runSantaCatGiftFx(session, overlay, sender);
        else if (safeType === 'cat_combo_punch') runCatComboPunchFx(session, overlay, sender);
        else if (safeType === 'cat_kiss') runCatKissFx(session, overlay, sender);
        else if (safeType === 'jade_emperor_cat') runJadeEmperorCatFx(session, overlay, sender);
        else if (safeType === 'santa_wish_card') runSantaWishCardFx(session, overlay, sender, opts);
        else runNormalPokeFx(session, overlay);
      }

      window.playPokeFx = playPokeFx;
      window.cleanupPokeFx = cleanupPokeFx;
      window.isPokeSfxEnabled = isPokeSfxEnabled;
      window.togglePokeSfx = togglePokeSfx;
    })();
