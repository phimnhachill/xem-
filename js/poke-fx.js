    // ========================================================
    // POKE VFX ENGINE — MULTI-PHASE ANIME CUT-IN, CANVAS 2D & WEBAUDIO REVERB
    // Hỗ trợ: normal, santa_cat_gift, cat_combo_punch, cat_kiss,
    //         jade_emperor_cat, santa_wish_card
    // ========================================================
    (function () {
      const SFX_STORAGE_KEY = 'phimnha_poke_sfx_off';
      // Đổi USE_CUSTOM_JADE_ART = true nếu bạn đặt file PNG vẽ sẵn tại assets/jade-emperor-cat.png
      const JADE_EMPEROR_ART_URL = 'assets/jade-emperor-cat.png';
      const USE_CUSTOM_JADE_ART = false;
      let activeSession = null;
      let activeKarmaSession = null;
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
          // Hồi 1 (0.0-1.4s): Sub-bass đạo quan trầm sâu + chuông đồng cổ ngân dài
          playSfxNote(ctx, 44, 0.02, 1.5, 'sine', 0.25, 34, 0.5);
          playReverseSwellNoise(ctx, 0.06, 1.25, 0.09, 820);
          playSfxNote(ctx, 164.81, 0.26, 2.1, 'triangle', 0.12, 162, 0.72);
          playSfxNote(ctx, 329.63, 0.26, 1.7, 'sine', 0.065, 327, 0.7);

          // Hồi 2 (1.4-9.9s): 5 câu Thiên Đạo — mỗi câu 1 nốt đàn tranh/chuông ngũ cung leo dần cao độ + gió xoáy chữ
          const daoPentatonic = [261.63, 293.66, 329.63, 392.0, 440.0];
          daoPentatonic.forEach((f, idx) => {
            const tLine = 1.45 + idx * 1.7;
            playSfxNote(ctx, f, tLine, 1.15, 'triangle', 0.09, f * 0.996, 0.62);
            playSfxNote(ctx, f * 2, tLine + 0.06, 0.75, 'sine', 0.045, null, 0.58);
            playSfxNoise(ctx, tLine + 0.12, 0.45, 0.045, 1100 + idx * 240, 'bandpass', 0.35);
          });
          // Nhấn mở mắt ở câu 5 (~8.5s)
          playSfxNote(ctx, 587.33, 8.5, 0.9, 'triangle', 0.08, 582, 0.65);

          // Hồi 3 (9.9-11.5s): Hút năng lượng xoắn lên -> NỔ ảnh chiếu trầm nặng + chuông vàng vỡ vang + rèn kiếm keng!
          playReverseSwellNoise(ctx, 9.92, 0.78, 0.13, 1800);
          playSfxNote(ctx, 140, 9.95, 0.75, 'sawtooth', 0.045, 520, 0.4);
          // Vụ nổ ảnh chiếu ở 10.72s
          playSfxNote(ctx, 92, 10.72, 0.72, 'sine', 0.29, 28, 0.62);
          playSfxNoise(ctx, 10.72, 0.52, 0.18, 460, 'lowpass', 0.52);
          [587.33, 880, 1174.66, 1760].forEach((f, i) => {
            playSfxNote(ctx, f, 10.74 + i * 0.03, 0.85, 'triangle', 0.065, f * 0.97, 0.65);
          });
          // Tiếng rèn kiếm keng! ở 11.25s
          playSfxNote(ctx, 3200, 11.25, 0.25, 'sine', 0.1, 2200, 0.5);

          // Hồi 4 (11.5-12.1s): Rising metallic whoosh (11.50-11.98s) -> CẮT CÂM 120ms (11.98-12.10s)
          playSfxNote(ctx, 1500, 11.50, 0.46, 'sawtooth', 0.05, 3600, 0.38);
          playSfxNoise(ctx, 11.50, 0.46, 0.085, 3800, 'bandpass', 0.32);

          // Hồi 5 (12.10s+): KENG! cực mạnh + kính vỡ nhiều lớp + sấm rền + 6 chuông ngọc rơi theo poster
          playSfxNote(ctx, 3750, 12.10, 0.35, 'sine', 0.15, 2400, 0.58);
          playSfxNote(ctx, 5400, 12.10, 0.25, 'triangle', 0.095, 3200, 0.5);
          playSfxNote(ctx, 108, 12.11, 0.75, 'sine', 0.3, 26, 0.62);
          playSfxNoise(ctx, 12.11, 0.55, 0.2, 480, 'lowpass', 0.52);
          // Kính vỡ tan tành nhiều lớp
          playSfxNoise(ctx, 12.14, 0.42, 0.17, 4300, 'bandpass', 0.45);
          for (let g = 0; g < 14; g++) {
            const tGlass = 12.16 + g * 0.036 + (g % 3) * 0.012;
            const fGlass = 2600 + (g * 437) % 3400;
            playSfxNote(ctx, fGlass, tGlass, 0.16, 'triangle', 0.055 * (1 - g * 0.045), fGlass * 0.88, 0.5);
          }
          // 6 chuông ngọc rơi theo 6 poster phim ngẫu nhiên
          [1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32].forEach((f, idx) => {
            playSfxNote(ctx, f, 12.75 + idx * 0.12, 0.52, 'sine', 0.072, null, 0.58);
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

        if (type === 'karma_rewrite') {
          // Hồi 1 (0.0-1.5s): Tape slowdown (pitch hạ mượt xuống trầm sâu) + clapperboard CẠCH!
          playSfxNote(ctx, 440, 0.02, 0.72, 'sawtooth', 0.055, 52, 0.3);
          playSfxNote(ctx, 220, 0.02, 0.85, 'sine', 0.16, 36, 0.35);
          playSfxNoise(ctx, 0.55, 0.085, 0.19, 2800, 'bandpass', 0.42);
          playSfxNote(ctx, 1400, 0.55, 0.05, 'triangle', 0.12, 260, 0.25);

          // Hồi 2 (1.5-3.2s): Reversed swell thật + kim đồng hồ tick ngược tăng tốc dần
          playReverseSwellNoise(ctx, 1.55, 1.55, 0.11, 1400);
          playSfxNote(ctx, 90, 1.6, 1.5, 'sine', 0.12, 320, 0.35);
          let tickT = 1.58;
          let step = 0.17;
          for (let i = 0; i < 13 && tickT < 3.12; i++) {
            playSfxNote(ctx, 1800 + i * 75, tickT, 0.035, 'triangle', 0.075, 900, 0.18);
            tickT += step;
            step = Math.max(0.055, step * 0.88);
          }

          // Hồi 3 (3.2-5.0s): CẮT CÂM HOÀN TOÀN ~600ms (3.20s -> 3.80s)
          // Tiếng gõ phím tối giản rất khẽ theo nhịp typewriter (3.80s -> 4.45s)
          for (let k = 0; k < 14; k++) {
            playSfxNoise(ctx, 3.80 + k * 0.045, 0.02, 0.028, 3200 + (k % 3) * 400, 'bandpass', 0.05);
          }
          // Tiếng quẹt cọ sắc gạch ngang (4.55s)
          playSfxNoise(ctx, 4.55, 0.16, 0.11, 2100, 'bandpass', 0.25);
          playSfxNote(ctx, 920, 4.55, 0.14, 'sawtooth', 0.045, 320, 0.2);

          // Trống taiko trầm + chuông đồng lúc dập con dấu triện (4.82s)
          playSfxNote(ctx, 108, 4.82, 0.58, 'sine', 0.28, 34, 0.5);
          playSfxNoise(ctx, 4.82, 0.22, 0.12, 480, 'lowpass', 0.35);
          playSfxNote(ctx, 293.66, 4.83, 1.45, 'triangle', 0.095, 290, 0.7);
          playSfxNote(ctx, 587.33, 4.83, 1.1, 'sine', 0.055, 584, 0.65);
          return true;
        }

        if (type === 'karma_restore') {
          // Hồi 5: Reverse swell ngắn vọt lên vỡ thành hợp âm thủy tinh trong trẻo + tiếng khánh ngân dài
          playReverseSwellNoise(ctx, 0.0, 0.32, 0.085, 2200);
          [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((f, idx) => {
            playSfxNote(ctx, f, 0.30 + idx * 0.045, 0.75, 'sine', 0.068, null, 0.62);
          });
          playSfxNote(ctx, 1567.98, 0.34, 1.4, 'triangle', 0.055, 1562, 0.72);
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

      function cleanupKarmaRewrite() {
        if (!activeKarmaSession) return;
        const ks = activeKarmaSession;
        activeKarmaSession = null;
        ks.stopped = true;
        if (ks.rafId) cancelAnimationFrame(ks.rafId);
        ks.timers.forEach(id => clearTimeout(id));
        if (ks.onResize) window.removeEventListener('resize', ks.onResize);
        if (ks.onMouseMove) window.removeEventListener('mousemove', ks.onMouseMove);
        if (ks.root && ks.root.parentNode) ks.root.remove();
        document.body.classList.remove('fx-shake-light', 'fx-shake-med', 'fx-shake-heavy');
      }

      // ---- Dọn dẹp phiên VFX tạm (KHÔNG đụng vào thiệp Noel / khay Thánh Chỉ / karma_rewrite khi nhận poke normal) ----
      function cleanupPokeFx(includeInteractive = false) {
        if (includeInteractive) {
          cleanupKarmaRewrite();
        }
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

      // ---- Bốc NGẪU NHIÊN 6 phim từ toàn bộ kho phim (Fisher-Yates, bỏ lọc 2026/trending/hot) ----
      function getRandomMoviesFromCatalog(limit = 6) {
        const seen = new Set();
        const pool = [];

        const pushMovie = (m) => {
          if (!m) return;
          const slug = String(m.slug || '').trim();
          const name = String(m.name || '').trim();
          const key = slug || name.toLowerCase();
          if (!key || seen.has(key)) return;
          seen.add(key);
          pool.push({
            slug: slug,
            name: name || 'Phim hữu duyên',
            year: m.year || '',
            poster_url: m.poster_url || '',
            thumb_url: m.thumb_url || ''
          });
        };

        if (typeof allMoviesCache !== 'undefined' && Array.isArray(allMoviesCache)) {
          allMoviesCache.forEach(pushMovie);
        }
        if (typeof trendingMoviesCache !== 'undefined' && Array.isArray(trendingMoviesCache)) {
          trendingMoviesCache.forEach(pushMovie);
        }

        // Bổ sung / fallback từ các thẻ phim đang có trên DOM (kệ ngang + lưới chính)
        try {
          const domCards = document.querySelectorAll('.movie-card[data-slug], .shelf-card-16x9[data-slug]');
          domCards.forEach(card => {
            const slug = card.dataset.slug || '';
            if (!slug) return;
            const imgEl = card.querySelector('img');
            const titleEl = card.querySelector('.movie-name, .card16-title');
            const name = (titleEl && titleEl.textContent) ? titleEl.textContent.trim() : (card.getAttribute('title') || '');
            const imgSrc = imgEl ? (imgEl.getAttribute('src') || '') : '';
            pushMovie({
              slug: slug,
              name: name,
              poster_url: imgSrc,
              thumb_url: imgSrc
            });
          });
        } catch (e) {}

        // Xáo trộn bằng thuật toán Fisher-Yates chuẩn
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = pool[i];
          pool[i] = pool[j];
          pool[j] = tmp;
        }

        return pool.slice(0, limit);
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
      // 5. CHIÊU #4 — NGỌC HOÀNG MÈO CAM ĐẠI ĐẾ ĐẠI THUẬT (DOMAIN EXPANSION 6.8s)
      // ========================================================
      function buildJadeEmperorBustSvg() {
        const tassels = Array.from({ length: 12 }, (_, idx) => {
          const x = 148 + idx * 11.3;
          const delay = (idx % 4) * 0.18;
          return `
            <g class="jade-tassel-strand" style="--tassel-delay:${delay}s; transform-origin:${x}px 96px;">
              <line x1="${x}" y1="96" x2="${x}" y2="146" stroke="#ffea94" stroke-width="1.35" opacity="0.92"/>
              <circle cx="${x}" cy="112" r="2.1" fill="#ffea94"/>
              <circle cx="${x}" cy="128" r="2.1" fill="#ffd166"/>
              <circle cx="${x}" cy="145" r="2.7" fill="#ffd166" stroke="#e5484d" stroke-width="0.7"/>
            </g>
          `;
        }).join('');

        return `
          <svg class="jade-bust-svg" viewBox="0 0 420 460" fill="none">
            <defs>
              <linearGradient id="jadeRobeGrad" x1="210" y1="220" x2="210" y2="455" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#160708"/>
                <stop offset="55%" stop-color="#6b1116"/>
                <stop offset="100%" stop-color="#e5484d"/>
              </linearGradient>
              <linearGradient id="jadeArmorGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#ffea94"/>
                <stop offset="50%" stop-color="#ffd166"/>
                <stop offset="100%" stop-color="#b45309"/>
              </linearGradient>
              <linearGradient id="jadeFurGrad" x1="210" y1="100" x2="210" y2="245" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#f59e42"/>
                <stop offset="65%" stop-color="#d97324"/>
                <stop offset="100%" stop-color="#9a4412"/>
              </linearGradient>
            </defs>

            <!-- 3 vòng Thần Hoàn xoay ngược nhau sau gáy -->
            <g class="jade-halo-ring-1">
              <circle cx="210" cy="175" r="144" stroke="#ffd166" stroke-width="2" stroke-dasharray="14 8" opacity="0.72"/>
            </g>
            <g class="jade-halo-ring-2">
              <circle cx="210" cy="175" r="118" stroke="#ffea94" stroke-width="1.6" stroke-dasharray="6 10" opacity="0.82"/>
              <polygon points="210,58 292,92 326,175 292,258 210,292 128,258 94,175 128,92" stroke="#ffd166" stroke-width="1.3" opacity="0.55"/>
            </g>
            <g class="jade-halo-ring-3">
              <circle cx="210" cy="175" r="92" stroke="#e5484d" stroke-width="1.5" stroke-dasharray="20 6" opacity="0.7"/>
            </g>

            <!-- Bán thân Hoàng Bào vai rộng + giáp vai long lân + rim light mạnh -->
            <path d="M46 456 L78 278 C96 244, 146 226, 210 226 C274 226, 324 244, 342 278 L374 456 Z" fill="url(#jadeRobeGrad)" stroke="#ffd166" stroke-width="2.6"/>
            <!-- Cổ áo cao viền vàng -->
            <path d="M148 230 L176 284 L210 264 L244 284 L272 230 L254 218 L210 242 L166 218 Z" fill="#160708" stroke="url(#jadeArmorGold)" stroke-width="2.4"/>
            <!-- Giáp vai long lân trái & phải -->
            <path d="M62 288 C74 248, 114 232, 152 246 L136 296 C106 292, 80 296, 62 288 Z" fill="url(#jadeArmorGold)" stroke="#7c2d12" stroke-width="2"/>
            <path d="M358 288 C346 248, 306 232, 268 246 L284 296 C314 292, 340 296, 358 288 Z" fill="url(#jadeArmorGold)" stroke="#7c2d12" stroke-width="2"/>
            <!-- Đai ngọc Thiên Đạo phát sáng trước ngực -->
            <path d="M150 320 L210 294 L270 320 L254 356 L210 374 L166 356 Z" fill="#1a0b0d" stroke="#ffd166" stroke-width="2.4"/>
            <circle cx="210" cy="334" r="18" fill="#e5484d" stroke="#ffea94" stroke-width="2.4"/>
            <path d="M210 318 L215 334 L210 350 L205 334 Z" fill="#ffea94"/>

            <!-- Đầu Mèo Cam Đại Đế sắc lạnh kiểu linh miêu/hổ -->
            <!-- Tai tam giác sắc có viền kim quang -->
            <path d="M146 140 L124 72 L182 114 Z" fill="url(#jadeFurGrad)" stroke="#ffea94" stroke-width="2"/>
            <path d="M148 130 L136 92 L172 118 Z" fill="#7a1f24"/>
            <path d="M274 140 L296 72 L238 114 Z" fill="url(#jadeFurGrad)" stroke="#ffea94" stroke-width="2"/>
            <path d="M272 130 L284 92 L248 118 Z" fill="#7a1f24"/>
            <!-- Khung mặt góc cạnh uy nghiêm -->
            <path d="M142 146 C140 112, 170 98, 210 98 C250 98, 280 112, 278 146 L270 198 L242 232 L210 242 L178 232 L150 198 Z" fill="url(#jadeFurGrad)" stroke="#ffd166" stroke-width="2.2"/>
            <!-- Sọc vương trên trán + Ấn ký Thiên Đạo rực đỏ-vàng -->
            <path d="M188 108 L194 126 M232 108 L226 126" stroke="#7c2d12" stroke-width="3.6" stroke-linecap="round"/>
            <path d="M210 110 L218 128 L210 144 L202 128 Z" fill="#e5484d" stroke="#ffea94" stroke-width="1.8"/>
            <!-- Mõm sắc + râu dài hất ngược theo gió linh khí -->
            <path d="M180 196 L210 184 L240 196 L230 226 L210 234 L190 226 Z" fill="#f7e4cd"/>
            <path d="M203 196 H217 L210 205 Z" fill="#991b1b"/>
            <path d="M192 215 Q210 206 228 215" stroke="#5c1317" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M150 190 C112 184, 84 166, 62 148 M152 204 C112 206, 82 198, 56 184 M270 190 C308 184, 336 166, 358 148 M268 204 C308 206, 338 198, 364 184" stroke="#ffea94" stroke-width="1.8" stroke-linecap="round" opacity="0.88"/>

            <!-- Mắt nhắm -> mở bừng ánh kim/đỏ + tia lens flare ngang -->
            <g class="jade-eyes-closed">
              <path d="M162 164 L196 171" stroke="#1a120d" stroke-width="3.4" stroke-linecap="round"/>
              <path d="M258 164 L224 171" stroke="#1a120d" stroke-width="3.4" stroke-linecap="round"/>
            </g>
            <g class="jade-eyes-open">
              <path d="M158 158 L198 168 L184 178 L160 172 Z" fill="#ffea94" stroke="#1a120d" stroke-width="2"/>
              <path d="M262 158 L222 168 L236 178 L260 172 Z" fill="#ffea94" stroke="#1a120d" stroke-width="2"/>
              <ellipse cx="179" cy="169" rx="2.8" ry="6.8" fill="#e5484d"/>
              <ellipse cx="241" cy="169" rx="2.8" ry="6.8" fill="#e5484d"/>
              <line x1="120" y1="169" x2="300" y2="169" stroke="#ffea94" stroke-width="2" opacity="0.85" class="jade-eye-flare"/>
            </g>

            <!-- Mũ miện Bình Thiên rộng đen-vàng chạm rồng + 12 chuỗi miện lưu -->
            <g class="jade-crown-group">
              <path d="M104 82 L210 60 L316 82 L210 98 Z" fill="#140d0e" stroke="url(#jadeArmorGold)" stroke-width="3"/>
              <rect x="152" y="88" width="116" height="18" rx="4" fill="#7f1d1d" stroke="#ffd166" stroke-width="2.2"/>
              <circle cx="210" cy="97" r="6" fill="#ffd166" stroke="#ffea94" stroke-width="1.5"/>
              ${tassels}
            </g>

            <!-- Tay phải nắm Kim Kiếm (ẩn khi chuyển sang Hồi 3 Kiếm trực chỉ camera) -->
            <g class="jade-right-sword-arm">
              <path d="M332 346 L392 178 L404 184 L350 356 Z" fill="url(#jadeArmorGold)" stroke="#e5484d" stroke-width="1.8"/>
              <rect x="318" y="344" width="44" height="10" rx="4" transform="rotate(20 340 349)" fill="#ffd166" stroke="#7c2d12" stroke-width="1.6"/>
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

      const JADE_DAO_LINES = [
        {
          text: 'Thiên Đạo vô tình, xem vạn cổ nhân sinh chẳng qua một cuộn phim dài.',
          orbitTokens: ['Thiên Đạo', 'vô tình', 'vạn cổ nhân sinh', 'một cuộn phim dài'],
          stamp: 'Thiên Đạo'
        },
        {
          text: 'Ngươi trốn trong màn ảnh tìm vui, nào biết chính mình cũng đang bị kẻ khác dõi theo.',
          orbitTokens: ['màn ảnh tìm vui', 'kẻ khác dõi theo'],
          stamp: 'Dõi Theo'
        },
        {
          text: 'Cái gọi là định mệnh, chỉ là kịch bản kẻ mạnh viết sẵn cho kẻ yếu diễn tròn vai.',
          orbitTokens: ['định mệnh', 'kịch bản kẻ mạnh', 'diễn tròn vai'],
          stamp: 'Định Mệnh'
        },
        {
          text: 'Màn sáng rồi màn tắt — phàm nhân khóc cười vì ảo ảnh, mà chẳng nhìn rõ chân tâm.',
          orbitTokens: ['màn sáng màn tắt', 'khóc cười ảo ảnh', 'chân tâm'],
          stamp: 'Chân Tâm'
        },
        {
          text: 'Đã gặp bản đế, thì hãy để Thiên Đạo soi lại nhân quả của ngươi.',
          orbitTokens: ['Thiên Đạo', 'soi lại nhân quả', 'nhân quả'],
          stamp: 'Nhân Quả'
        }
      ];

      const JADE_DAO_KEYWORDS = ['Thiên Đạo', 'vô tình', 'định mệnh', 'chân tâm', 'nhân quả', 'KIẾM KHAI THIÊN MÔN'];

      function openJadeEdictMovieTray(wasVideoPlaying, sender) {
        closeJadeEdictTray(false);
        const movies = getRandomMoviesFromCatalog(6);

        const root = document.createElement('div');
        root.id = 'jadeEdictTrayRoot';
        root.className = 'jade-edict-tray-backdrop';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Thánh Chỉ Ngọc Hoàng');

        const cardsHtml = movies.length > 0
          ? movies.map((m, idx) => {
              const safeSlug = escapeHtml(m.slug || '');
              const safeName = escapeHtml(m.name || 'Phim hữu duyên');
              const safeYear = m.year ? `<span class="edict-year-tag">${escapeHtml(String(m.year))}</span>` : '';
              const safeImg = escapeHtml(sanitizeUrl(formatImageUrl(m.poster_url || m.thumb_url), ''));
              return `
                <article class="edict-movie-card is-rift-burst" style="--drop-delay:${idx * 85}ms;" data-edict-slug="${safeSlug}">
                  <div class="edict-poster-wrap">
                    <img src="${safeImg}" alt="${safeName}" loading="lazy">
                    ${safeYear}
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
                <h3 class="jade-edict-title">Thánh Chỉ Ngọc Hoàng</h3>
                <div class="jade-edict-subtitle">6 bộ phim hữu duyên do bản đế tùy ý ban thưởng</div>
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

      function buildVoronoiGlassShards(w, h, count) {
        const cx = w / 2;
        const cy = h / 2;
        const shards = [];
        const rings = [0, 0.22, 0.52, 0.95];
        const sectors = Math.max(8, Math.floor(count / 3));
        const maxR = Math.hypot(cx, cy) * 1.15;

        for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
          const r1 = maxR * rings[rIdx];
          const r2 = maxR * rings[rIdx + 1];
          for (let s = 0; s < sectors; s++) {
            const a1 = (s / sectors) * Math.PI * 2 + (rIdx * 0.14);
            const a2 = ((s + 1) / sectors) * Math.PI * 2 + (rIdx * 0.14);
            const midA = (a1 + a2) / 2;
            const midR = (r1 + r2) / 2;
            const j1 = (Math.random() - 0.5) * 0.08;
            const j2 = (Math.random() - 0.5) * 0.08;

            const pts = rIdx === 0
              ? [
                  [0, 0],
                  [Math.cos(a1 + j1) * r2, Math.sin(a1 + j1) * r2],
                  [Math.cos(a2 + j2) * r2, Math.sin(a2 + j2) * r2]
                ]
              : [
                  [Math.cos(a1) * r1, Math.sin(a1) * r1],
                  [Math.cos(a1 + j1) * r2, Math.sin(a1 + j1) * r2],
                  [Math.cos(a2 + j2) * r2, Math.sin(a2 + j2) * r2],
                  [Math.cos(a2) * r1, Math.sin(a2) * r1]
                ];

            const px = cx + Math.cos(midA) * midR;
            const py = cy + Math.sin(midA) * midR;
            const localPts = pts.map(([x, y]) => [x - Math.cos(midA) * midR, y - Math.sin(midA) * midR]);
            const push = 7 + Math.random() * 14;

            shards.push({
              x: px,
              y: py,
              vx: Math.cos(midA) * push,
              vy: Math.sin(midA) * push - 2.5,
              rot: 0,
              vrot: (Math.random() - 0.5) * 0.18,
              scale: 1,
              vscale: 0.02 + Math.random() * 0.03,
              pts: localPts,
              edgeColor: (s + rIdx) % 2 === 0 ? '#7dd3fc' : '#ffd166',
              alpha: 0.92
            });
          }
        }
        return shards;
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
          if (typeof showToast === 'function') showToast(`${sender} giáng Thánh Chỉ Ngọc Hoàng Mèo Cam!`);
          openJadeEdictMovieTray(wasVideoPlaying, sender);
          scheduleFx(session, 400, cleanupPokeFx);
          return;
        }

        // HỒI 1 (0.0-1.4s): Đóng băng không gian (watchdog 16.5s chắc chắn mở khóa)
        overlay.classList.add('is-space-locked');
        const freezeLayer = document.createElement('div');
        freezeLayer.className = 'jade-freeze-backdrop';
        overlay.appendChild(freezeLayer);

        scheduleFx(session, 16500, () => {
          overlay.classList.remove('is-space-locked');
        });

        const { ctx } = createCanvasLayer(overlay, session);

        // 2 tầng Canvas 2D riêng cho dải nước & chữ uốn cong 3D: sau lưng (z=2) & trước mặt (z=4)
        const ribbonBackCanvas = document.createElement('canvas');
        ribbonBackCanvas.className = 'jade-ribbon-canvas jade-ribbon-back';
        overlay.appendChild(ribbonBackCanvas);
        const ctxBack = ribbonBackCanvas.getContext('2d');

        // Bán thân Ngọc Hoàng Mèo Cam Đại Đế + 2 lớp ảnh chiếu (afterimage) khi nổ + Hạo Bàn 3D
        const emperorStage = document.createElement('div');
        emperorStage.className = 'jade-emperor-stage';

        const bustPrimaryWrap = document.createElement('div');
        bustPrimaryWrap.className = 'jade-bust-layer is-primary';
        if (USE_CUSTOM_JADE_ART) {
          const customImg = document.createElement('img');
          customImg.className = 'jade-custom-art';
          customImg.src = sanitizeUrl(JADE_EMPEROR_ART_URL, '');
          customImg.alt = '';
          customImg.addEventListener('error', () => {
            customImg.remove();
            bustPrimaryWrap.insertAdjacentHTML('afterbegin', buildJadeEmperorBustSvg());
          });
          bustPrimaryWrap.appendChild(customImg);
        } else {
          bustPrimaryWrap.insertAdjacentHTML('afterbegin', buildJadeEmperorBustSvg());
        }
        emperorStage.appendChild(bustPrimaryWrap);

        // 2 lớp ảnh chiếu tách bóng khi sắp nổ ở Hồi 3
        const projGold = document.createElement('div');
        projGold.className = 'jade-bust-layer is-proj-gold';
        projGold.innerHTML = buildJadeEmperorBustSvg();
        emperorStage.appendChild(projGold);

        const projRed = document.createElement('div');
        projRed.className = 'jade-bust-layer is-proj-red';
        projRed.innerHTML = buildJadeEmperorBustSvg();
        emperorStage.appendChild(projRed);

        // Hạo Bàn 3D nghiêng phối cảnh (tay trái nâng)
        const haoBan = document.createElement('div');
        haoBan.className = 'jade-haoban-3d';
        haoBan.innerHTML = `
          <div class="haoban-beam"></div>
          <svg class="haoban-disc" viewBox="0 0 220 220" fill="none">
            <circle cx="110" cy="110" r="102" stroke="#ffd166" stroke-width="2.4" stroke-dasharray="14 6" class="hb-r1"/>
            <circle cx="110" cy="110" r="82" stroke="#ffea94" stroke-width="1.6" stroke-dasharray="6 8" class="hb-r2"/>
            <polygon points="110,18 175,45 202,110 175,175 110,202 45,175 18,110 45,45" stroke="#ffd166" stroke-width="1.6" class="hb-r3"/>
            <circle cx="110" cy="110" r="46" stroke="#e5484d" stroke-width="2" stroke-dasharray="10 5" class="hb-r4"/>
            <circle cx="110" cy="110" r="16" fill="#ffea94" opacity="0.85"/>
          </svg>
        `;
        emperorStage.appendChild(haoBan);
        overlay.appendChild(emperorStage);

        const ribbonFrontCanvas = document.createElement('canvas');
        ribbonFrontCanvas.className = 'jade-ribbon-canvas jade-ribbon-front';
        overlay.appendChild(ribbonFrontCanvas);
        const ctxFront = ribbonFrontCanvas.getContext('2d');

        // Layer front DOM cho Pháp Ấn Chữ Dọc Đối Xứng
        const orbitFrontLayer = document.createElement('div');
        orbitFrontLayer.className = 'jade-orbit-front';
        overlay.appendChild(orbitFrontLayer);

        // Đồng bộ kích thước 2 canvas dải nước với DPR <= 2 (Safari iPhone 11)
        const baseResize = session.onResize;
        function syncRibbonCanvases() {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = window.innerWidth;
          const h = window.innerHeight;
          [ribbonBackCanvas, ribbonFrontCanvas].forEach((c, idx) => {
            c.width = Math.max(1, Math.floor(w * dpr));
            c.height = Math.max(1, Math.floor(h * dpr));
            c.style.width = w + 'px';
            c.style.height = h + 'px';
            const c2d = idx === 0 ? ctxBack : ctxFront;
            c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
          });
        }
        syncRibbonCanvases();
        if (baseResize) window.removeEventListener('resize', baseResize);
        const combinedResize = () => {
          if (baseResize) baseResize();
          syncRibbonCanvases();
        };
        session.onResize = combinedResize;
        window.addEventListener('resize', combinedResize);

        // Phụ đề Thiên Đạo Pháp Ngôn (gán bằng textContent)
        const subtitleEl = document.createElement('div');
        subtitleEl.className = 'jade-dao-subtitle';
        overlay.appendChild(subtitleEl);

        // HỒI 4: Mũi Kim Kiếm trực chỉ 100% tâm camera phóng ra từ tâm nổ
        const swordPoint = document.createElement('div');
        swordPoint.className = 'jade-sword-foreshorten';
        swordPoint.innerHTML = `
          <svg viewBox="0 0 260 260" fill="none">
            <rect x="30" y="120" width="200" height="20" rx="8" fill="#ffd166" stroke="#b45309" stroke-width="3"/>
            <rect x="118" y="34" width="24" height="192" rx="10" fill="#7f1d1d" stroke="#ffd166" stroke-width="3"/>
            <polygon points="130,84 176,130 130,176 84,130" fill="#ffea94" stroke="#e5484d" stroke-width="3"/>
            <polygon points="130,104 156,130 130,156 104,130" fill="#ffffff"/>
            <circle cx="130" cy="130" r="14" fill="#ffffff"/>
            <path d="M130 88 V172 M88 130 H172" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
          </svg>
        `;
        overlay.appendChild(swordPoint);

        // HỒI 5: 3-frame anime impact flash + Khe nứt không gian giữ đôi mắt Đại Đế
        const impact3Frame = document.createElement('div');
        impact3Frame.className = 'jade-impact-3frame';
        impact3Frame.innerHTML = `
          <svg class="jade-silhouette-bolt" viewBox="0 0 360 360" fill="none">
            <path d="M180 20 L145 155 L205 155 L165 340 L235 170 L175 170 Z" fill="#ffd166"/>
          </svg>
        `;
        overlay.appendChild(impact3Frame);

        const riftBackdrop = document.createElement('div');
        riftBackdrop.className = 'jade-space-rift';
        riftBackdrop.innerHTML = `
          <div class="jade-rift-eyes">
            <svg viewBox="0 0 240 60" fill="none">
              <path d="M24 22 L98 32 L78 44 L28 38 Z" fill="#ffd166"/>
              <path d="M216 22 L142 32 L162 44 L212 38 Z" fill="#ffd166"/>
              <ellipse cx="64" cy="33" rx="4.5" ry="10" fill="#e5484d"/>
              <ellipse cx="176" cy="33" rx="4.5" ry="10" fill="#e5484d"/>
            </svg>
          </div>
        `;
        overlay.appendChild(riftBackdrop);

        if (!triggerSynthesizedSfx('jade_emperor_cat')) {
          maybeShowAudioUnlockPill(overlay, session, 'jade_emperor_cat');
        }
        if (typeof showToast === 'function') showToast(`${sender} giáng Ngọc Hoàng Mèo Cam Đại Đế Đại Thuật!`);

        // Trạng thái 5 hồi
        // phase: 1 arrive, 2 dao_orbit, 30 freeze_pressure (150ms), 31 converge_cubic, 4 proj_explode, 5 sword_lunge, 6 glass_hang, 7 glass_burst
        let phase = 1;
        let hitstopUntil = 0;
        let daoLevel = 0;
        let lightningTimer = 0;
        let convergeStartTs = 0;
        const particles = [];
        const rings = [{ x: session.w / 2, y: session.h * 0.48, r: 16, maxR: Math.max(session.w, session.h) * 0.65, alpha: 0.9, color: '#ffd166', lw: 5 }];
        let shards = [];

        // Tách cụm chữ tiếng Việt có dấu an toàn bằng Intl.Segmenter
        function splitVietnameseGraphemes(str) {
          if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
            try {
              const seg = new Intl.Segmenter('vi', { granularity: 'grapheme' });
              return Array.from(seg.segment(str), s => s.segment);
            } catch (e) {}
          }
          return Array.from(str);
        }

        // 3 dải nước cuộn 3D nghiêng đan chéo hài hòa quanh thân Ngọc Hoàng
        const LIQUID_BANDS = [
          { yRatio: 0.30, rxFactor: 0.94, ryRatio: 0.36, tiltRad: -18 * Math.PI / 180, waveAmpMobile: 9, waveAmpDesk: 13, waveFreq: 2, waveSpeed: 2.3, flowSpeed: 0.82, headTheta: 2.35, active: false, chars: [], appearProg: 0 },
          { yRatio: 0.47, rxFactor: 1.0, ryRatio: 0.40, tiltRad: 14 * Math.PI / 180, waveAmpMobile: 11, waveAmpDesk: 15, waveFreq: 2, waveSpeed: 2.6, flowSpeed: 0.95, headTheta: 2.55, active: false, chars: [], appearProg: 0 },
          { yRatio: 0.63, rxFactor: 0.96, ryRatio: 0.34, tiltRad: -7 * Math.PI / 180, waveAmpMobile: 8, waveAmpDesk: 12, waveFreq: 3, waveSpeed: 2.1, flowSpeed: 0.78, headTheta: 2.25, active: false, chars: [], appearProg: 0 }
        ];

        const RIBBON_FONT_FAMILY = '"Palatino Linotype", "Book Antiqua", "Times New Roman", Georgia, serif';

        function setRibbonText(bandIdx, tokens) {
          const band = LIQUID_BANDS[bandIdx % LIQUID_BANDS.length];
          if (!band) return;
          const textStr = tokens.join('  ✦  ') + '  ✦  ';
          const graphemes = splitVietnameseGraphemes(textStr);
          const minDim = Math.min(session.w || 360, session.h || 640);
          const isCompact = (session.w <= 520) || (session.h <= 520);
          const fontSize = Math.max(13, Math.min(isCompact ? 16 : 21, Math.round(minDim * 0.044)));
          ctxFront.save();
          ctxFront.font = `900 ${fontSize}px ${RIBBON_FONT_FAMILY}`;
          const chars = graphemes.map(ch => ({
            ch: ch,
            w: Math.max(5.5, ctxFront.measureText(ch).width)
          }));
          ctxFront.restore();

          band.chars = chars;
          band.fontSize = fontSize;
          band.active = true;
          band.appearProg = 0;
          band.headTheta = 2.65;
        }

        function evalRibbonPoint(band, theta, timeSec, w, h, collapseProg) {
          const isCompact = w <= 520 || h <= 520;
          const baseRx = Math.min(w * (isCompact ? 0.42 : 0.34), h * 0.44, isCompact ? 175 : 340);
          const shrink = 1 - collapseProg * 0.94;
          const rx = baseRx * band.rxFactor * shrink;
          const ry = Math.min(rx * band.ryRatio, h * 0.16);
          const hScale = Math.min(1, h / 520);
          const waveAmp = (isCompact ? band.waveAmpMobile : band.waveAmpDesk) * hScale * shrink;

          const cosT = Math.cos(band.tiltRad);
          const sinT = Math.sin(band.tiltRad);
          const cx = w / 2;
          const cy = h * band.yRatio + (h * 0.48 - h * band.yRatio) * collapseProg;

          const xBase = rx * Math.cos(theta);
          const z = Math.sin(theta); // z >= 0: TRƯỚC nhân vật, z < 0: SAU lưng
          const wave = waveAmp * Math.sin(band.waveFreq * theta - timeSec * band.waveSpeed);
          const yBase = ry * z + wave;

          return {
            x: cx + xBase * cosT - yBase * sinT,
            y: cy + xBase * sinT + yBase * cosT,
            z: z,
            rx: rx
          };
        }

        function drawLiquidRibbonLayer(targetCtx, band, isFrontLayer, timeSec, w, h, collapseProg, jitterPx) {
          const samples = 88;
          const step = (Math.PI * 2) / samples;
          const alphaBoost = band.appearProg * (1 - collapseProg * 0.65);
          if (alphaBoost <= 0.02) return;

          // Thu thập các đoạn liền mạch thuộc mặt trước (z >= 0) hoặc mặt sau (z < 0)
          const segments = [];
          let currentSeg = [];
          for (let i = 0; i <= samples; i++) {
            const th = i * step;
            const pt = evalRibbonPoint(band, th, timeSec, w, h, collapseProg);
            const belongs = isFrontLayer ? (pt.z >= 0) : (pt.z < 0);
            if (belongs) {
              currentSeg.push({
                x: pt.x + (jitterPx ? (Math.random() - 0.5) * jitterPx : 0),
                y: pt.y + (jitterPx ? (Math.random() - 0.5) * jitterPx : 0),
                z: pt.z,
                th: th
              });
            } else if (currentSeg.length > 1) {
              segments.push(currentSeg);
              currentSeg = [];
            } else {
              currentSeg = [];
            }
          }
          if (currentSeg.length > 1) segments.push(currentSeg);

          const isMobile = w <= 520;
          const baseWidth = isMobile ? 20 : 28;
          const layerAlphaScale = isFrontLayer ? 1 : 0.42;

          targetCtx.save();
          targetCtx.lineCap = 'round';
          targetCtx.lineJoin = 'round';

          segments.forEach(seg => {
            if (seg.length < 2) return;

            // Vẽ 3 lớp stroke bán trong suốt không dùng shadowBlur
            const passes = [
              { widthMult: 1.55, color: `rgba(255, 200, 90, ${(0.14 * alphaBoost * layerAlphaScale).toFixed(3)})` },
              { widthMult: 0.92, color: `rgba(255, 224, 140, ${(0.30 * alphaBoost * layerAlphaScale).toFixed(3)})` }
            ];

            passes.forEach(pass => {
              for (let j = 1; j < seg.length; j++) {
                const p0 = seg[j - 1];
                const p1 = seg[j];
                const midZ = Math.abs((p0.z + p1.z) * 0.5);
                const taper = 0.25 + 0.75 * Math.pow(midZ, 0.6);
                targetCtx.strokeStyle = pass.color;
                targetCtx.lineWidth = Math.max(1.2, baseWidth * pass.widthMult * taper);
                targetCtx.beginPath();
                targetCtx.moveTo(p0.x, p0.y);
                targetCtx.lineTo(p1.x, p1.y);
                targetCtx.stroke();
              }
            });

            // 2 sợi gợn nước sáng mảnh lệch pha sóng chạy dọc thân ribbon
            [
              { offsetAmp: 4.2, phaseShift: 0.0, lw: 1.5, color: `rgba(255, 248, 220, ${(0.72 * alphaBoost * layerAlphaScale).toFixed(3)})` },
              { offsetAmp: -3.6, phaseShift: 1.7, lw: 1.1, color: `rgba(255, 209, 102, ${(0.48 * alphaBoost * layerAlphaScale).toFixed(3)})` }
            ].forEach(strand => {
              targetCtx.strokeStyle = strand.color;
              targetCtx.lineWidth = strand.lw;
              targetCtx.beginPath();
              for (let j = 0; j < seg.length; j++) {
                const p = seg[j];
                const ripple = strand.offsetAmp * Math.sin(p.th * 4 - timeSec * 4.2 + strand.phaseShift) * Math.abs(p.z);
                if (j === 0) targetCtx.moveTo(p.x, p.y + ripple);
                else targetCtx.lineTo(p.x, p.y + ripple);
              }
              targetCtx.stroke();
            });
          });

          targetCtx.restore();
        }

        function drawCurvedRibbonText(targetCtx, band, isFrontLayer, timeSec, w, h, collapseProg, jitterPx, isBurning) {
          if (!band.active || !band.chars || band.chars.length === 0) return;
          const alphaBoost = band.appearProg * (1 - collapseProg * 0.72);
          if (alphaBoost <= 0.02) return;

          const isMobile = w <= 520;
          const fontSize = band.fontSize || (isMobile ? 16 : 21);
          const extraGap = isMobile ? 2.6 : 3.4;
          const eps = 0.015;

          targetCtx.save();
          targetCtx.font = `900 ${fontSize}px ${RIBBON_FONT_FAMILY}`;
          targetCtx.textAlign = 'center';
          targetCtx.textBaseline = 'middle';

          const basePt = evalRibbonPoint(band, Math.PI / 2, timeSec, w, h, collapseProg);
          const effRx = Math.max(70, basePt.rx);

          let accTheta = 0;
          for (let i = 0; i < band.chars.length; i++) {
            const item = band.chars[i];
            const charStep = (item.w + extraGap) / effRx;
            const theta = band.headTheta - (accTheta + charStep * 0.5);
            accTheta += charStep;
            if (accTheta > Math.PI * 1.92) break;

            const pt = evalRibbonPoint(band, theta, timeSec, w, h, collapseProg);
            const belongs = isFrontLayer ? (pt.z >= 0) : (pt.z < 0);
            if (!belongs || item.ch === ' ') continue;

            // Fade êm tại điểm ngoặt |z| < 0.14 để chuyển cảnh mượt giữa trước & sau
            const absZ = Math.abs(pt.z);
            const edgeFade = absZ < 0.14 ? Math.max(0, absZ / 0.14) : 1;
            if (edgeFade <= 0.03) continue;

            // Tính góc tiếp tuyến bám đúng độ cong sóng nước
            const p1 = evalRibbonPoint(band, theta + eps, timeSec, w, h, collapseProg);
            const p2 = evalRibbonPoint(band, theta - eps, timeSec, w, h, collapseProg);
            let tangentAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            if (!isFrontLayer) {
              // Mặt sau lật chiều tiếp tuyến để chữ không bị chổng ngược
              tangentAngle = Math.atan2(p1.y - p2.y, p1.x - p2.x);
            }

            // Bóp phối cảnh ngang quanh khúc cua (ép mỏng khi dạt sang 2 mép trái-phải)
            const foreshorten = 0.22 + 0.78 * Math.pow(Math.max(0, absZ), 0.55);
            const depthScale = isFrontLayer
              ? (0.95 + absZ * 0.19) * (1 - collapseProg * 0.5)
              : (0.68 + absZ * 0.14) * (1 - collapseProg * 0.5);

            const charAlpha = (isFrontLayer ? (0.78 + absZ * 0.22) : (0.20 + absZ * 0.18)) * edgeFade * alphaBoost;
            const drawX = pt.x + (jitterPx ? (Math.random() - 0.5) * jitterPx : 0);
            const drawY = pt.y + (jitterPx ? (Math.random() - 0.5) * jitterPx : 0);

            targetCtx.save();
            targetCtx.globalAlpha = Math.max(0, Math.min(1, charAlpha));
            targetCtx.translate(drawX, drawY);
            targetCtx.rotate(tangentAngle);
            targetCtx.scale(foreshorten * depthScale, depthScale);

            // Không dùng shadowBlur: nét chữ sắc gọn + viền sáng mỏng
            if (isBurning) {
              targetCtx.lineWidth = 2.6;
              targetCtx.strokeStyle = 'rgba(229, 72, 77, 0.85)';
              targetCtx.strokeText(item.ch, 0, 0);
              targetCtx.fillStyle = '#ffffff';
              targetCtx.fillText(item.ch, 0, 0);
            } else if (isFrontLayer) {
              targetCtx.lineWidth = 2.4;
              targetCtx.strokeStyle = 'rgba(180, 50, 52, 0.68)';
              targetCtx.strokeText(item.ch, 0, 0);
              targetCtx.fillStyle = item.ch === '✦' ? '#ffd166' : '#fffdf5';
              targetCtx.fillText(item.ch, 0, 0);
            } else {
              targetCtx.fillStyle = '#d4b475';
              targetCtx.fillText(item.ch, 0, 0);
            }
            targetCtx.restore();

            // Tia kim quang nối vào ngực khi đang hút ngược ở pha 31
            if (phase === 31 && isFrontLayer && i % 4 === 0) {
              targetCtx.save();
              targetCtx.globalAlpha = (1 - collapseProg * 0.5) * 0.45;
              targetCtx.strokeStyle = '#ffd166';
              targetCtx.lineWidth = 1.4;
              targetCtx.beginPath();
              targetCtx.moveTo(drawX, drawY);
              targetCtx.lineTo(w / 2, h * 0.48);
              targetCtx.stroke();
              targetCtx.restore();
            }
          }

          targetCtx.restore();
        }

        // Pháp Ấn Chữ Dọc Đối Xứng (display:flex; flex-direction:column, không dùng writing-mode)
        function spawnVerticalStamp(stampText, lineIdx) {
          if (!stampText) return;
          const wrap = document.createElement('div');
          wrap.className = `jade-vertical-stamp ${lineIdx % 2 === 0 ? 'is-left' : 'is-right'}`;
          const lineBar = document.createElement('span');
          lineBar.className = 'jade-stamp-inkbar';
          wrap.appendChild(lineBar);

          const col = document.createElement('div');
          col.className = 'jade-stamp-col';
          stampText.split(/\s+/).forEach(word => {
            const wSpan = document.createElement('span');
            wSpan.textContent = word;
            col.appendChild(wSpan);
          });
          wrap.appendChild(col);
          orbitFrontLayer.appendChild(wrap);

          scheduleFx(session, 1620, () => {
            if (wrap.parentNode) wrap.remove();
          });
        }

        // HỒI 1 (0.0-1.4s): Ngọc Hoàng Mèo Cam trồi lên ngay từ đầu
        scheduleFx(session, 180, () => {
          emperorStage.classList.add('is-descended');
        });

        // HỒI 2 (1.4-9.9s): 5 câu Thiên Đạo Pháp Ngôn × 1.7s -> bơm vào 3 dải nước cuộn 3D
        JADE_DAO_LINES.forEach((item, idx) => {
          scheduleFx(session, 1400 + idx * 1700, () => {
            phase = 2;
            daoLevel = idx + 1;
            subtitleEl.classList.remove('is-show', 'is-climax');
            void subtitleEl.offsetWidth;
            subtitleEl.textContent = item.text;
            subtitleEl.classList.add('is-show');

            setRibbonText(idx % LIQUID_BANDS.length, item.orbitTokens);
            spawnVerticalStamp(item.stamp, idx);

            const cx = session.w / 2;
            const cy = session.h * 0.46;
            for (let k = 0; k < 10; k++) {
              if (particles.length > 90) particles.shift();
              const a = Math.random() * Math.PI * 2;
              const sp = 2.5 + Math.random() * 5;
              particles.push({
                x: cx, y: cy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                size: 3 + Math.random() * 4,
                color: k % 2 === 0 ? '#ffea94' : '#e5484d',
                life: 1,
                decay: 0.03
              });
            }

            if (idx === 4) {
              emperorStage.classList.add('is-eyes-open');
              haoBan.classList.add('is-overdrive');
            }
          });
        });

        // HỒI 3 (9.9-11.5s):
        // 9.90s -> 10.05s: KHỰNG PHẮT ~150ms giữa không trung + rung vi mô tích tụ áp lực
        scheduleFx(session, 9900, () => {
          phase = 30;
          subtitleEl.classList.remove('is-show');
          void subtitleEl.offsetWidth;
          subtitleEl.textContent = 'Mộng cảnh tàn rồi — KIẾM KHAI THIÊN MÔN!';
          subtitleEl.classList.add('is-show', 'is-climax');
          emperorStage.classList.add('is-splitting');
        });

        // 10.05s -> 10.72s: Hút xoáy 3 dải nước & chữ về đúng tâm ngực/Hạo Bàn
        scheduleFx(session, 10050, () => {
          phase = 31;
          convergeStartTs = performance.now();
        });

        // 10.72s: PHÁT NỔ ảnh chiếu Ngọc Hoàng Mèo
        scheduleFx(session, 10720, () => {
          phase = 4;
          emperorStage.classList.add('is-exploded');
          subtitleEl.classList.remove('is-show');
          triggerContentShake(session, 'fx-shake-med', 420);
          LIQUID_BANDS.forEach(b => { b.active = false; b.chars = []; });
          ctxBack.clearRect(0, 0, session.w, session.h);
          ctxFront.clearRect(0, 0, session.w, session.h);

          const cx = session.w / 2;
          const cy = session.h * 0.48;
          rings.push({ x: cx, y: cy, r: 22, maxR: Math.max(session.w, session.h) * 0.85, alpha: 0.98, color: '#ffd166', lw: 8 });
          rings.push({ x: cx, y: cy, r: 12, maxR: Math.max(session.w, session.h) * 0.62, alpha: 0.9, color: '#e5484d', lw: 4 });
          for (let i = 0; i < 48; i++) {
            const a = (Math.PI * 2 * i) / 48 + Math.random() * 0.18;
            const sp = 5 + Math.random() * 12;
            particles.push({
              x: cx, y: cy,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp,
              size: 3.5 + Math.random() * 5,
              color: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#ffd166' : '#e5484d'),
              life: 1,
              decay: 0.018 + Math.random() * 0.01
            });
          }
        });

        // HỒI 4 (11.5-12.1s): 1 thanh Kim Kiếm ngưng tụ từ tâm nổ chĩa thẳng camera -> lao xuyên
        scheduleFx(session, 11500, () => {
          phase = 5;
          swordPoint.classList.add('is-fast-lunge');
        });

        // HỒI 5 (12.1-13.7s): Hitstop 110ms + 3-frame flash + vỡ kính Voronoi khựng 0.25s -> bung vỡ -> 6 phim ngẫu nhiên
        scheduleFx(session, 12100, () => {
          hitstopUntil = performance.now() + 110;
          impact3Frame.classList.add('is-flashing');
          triggerContentShake(session, 'fx-shake-heavy', 620);
        });

        scheduleFx(session, 12210, () => {
          phase = 6;
          swordPoint.classList.remove('is-fast-lunge');
          riftBackdrop.classList.add('is-open');
          shards = buildVoronoiGlassShards(session.w, session.h, 32);
          rings.push({ x: session.w / 2, y: session.h / 2, r: 22, maxR: Math.max(session.w, session.h) * 0.85, alpha: 0.95, color: '#ffffff', lw: 7 });
        });

        scheduleFx(session, 12460, () => {
          phase = 7;
          const cx = session.w / 2;
          const cy = session.h / 2;
          for (let i = 0; i < 40; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 4 + Math.random() * 12;
            particles.push({
              x: cx, y: cy,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp,
              size: 2.5 + Math.random() * 4,
              color: i % 3 === 0 ? '#7dd3fc' : (i % 2 === 0 ? '#ffffff' : '#ffd166'),
              life: 1,
              decay: 0.02
            });
          }
        });

        scheduleFx(session, 12750, () => {
          overlay.classList.remove('is-space-locked');
          freezeLayer.classList.add('is-clearing');
          openJadeEdictMovieTray(wasVideoPlaying, sender);
        });

        scheduleFx(session, 13700, cleanupPokeFx);

        let lastFrameTs = performance.now();
        function frame(now) {
          if (session.stopped) return;
          const dt = Math.min(0.05, Math.max(0.004, (now - lastFrameTs) / 1000));
          lastFrameTs = now;
          if (now < hitstopUntil) {
            session.rafId = requestAnimationFrame(frame);
            return;
          }
          const w = session.w;
          const h = session.h;
          const cx = w / 2;
          const cy = h / 2;
          const timeSec = now * 0.001;
          ctx.clearRect(0, 0, w, h);

          const isDaoPhase = (phase === 1 || phase === 2 || phase === 30 || phase === 31);

          // God rays sau lưng trong Hồi 1, 2, 3
          if (isDaoPhase) {
            const maxR = Math.hypot(cx, cy) * 1.15;
            const rayCount = 18;
            const intensity = 0.22 + daoLevel * 0.045 + (phase >= 30 ? 0.14 : 0);
            const rotBase = now * (0.00035 + daoLevel * 0.00012 + (phase >= 30 ? 0.0009 : 0));
            ctx.save();
            ctx.translate(cx, h * 0.44);
            for (let i = 0; i < rayCount; i++) {
              const a = rotBase + (i / rayCount) * Math.PI * 2;
              const spread = 0.062;
              const grad = ctx.createLinearGradient(0, 0, Math.cos(a) * maxR, Math.sin(a) * maxR);
              grad.addColorStop(0, i % 2 === 0 ? `rgba(255, 209, 102, ${intensity.toFixed(2)})` : `rgba(255, 159, 28, ${(intensity * 0.72).toFixed(2)})`);
              grad.addColorStop(1, 'rgba(255, 209, 102, 0)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(a - spread) * maxR, Math.sin(a - spread) * maxR);
              ctx.lineTo(Math.cos(a + spread) * maxR, Math.sin(a + spread) * maxR);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();

            lightningTimer++;
            if (phase >= 2 && lightningTimer % (phase >= 30 ? 6 : 14) === 0) {
              ctx.save();
              ctx.strokeStyle = lightningTimer % 28 === 0 ? '#ffd166' : '#e5484d';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              let lx = cx + (Math.random() < 0.5 ? -1 : 1) * (w * 0.2 + Math.random() * 48);
              let ly = h * 0.14;
              ctx.moveTo(lx, ly);
              for (let step = 0; step < 5; step++) {
                lx += (Math.random() - 0.5) * 40;
                ly += h * 0.11;
                ctx.lineTo(lx, ly);
              }
              ctx.stroke();
              ctx.restore();
            }
          }

          // Vẽ 3 dải nước cuộn 3D + chữ uốn cong mềm mại phân lớp sau (ctxBack) & trước (ctxFront)
          if (phase === 2 || phase === 30 || phase === 31) {
            ctxBack.clearRect(0, 0, w, h);
            ctxFront.clearRect(0, 0, w, h);

            let collapseProg = 0;
            if (phase === 31) {
              const t = Math.min(1, (now - convergeStartTs) / 640);
              collapseProg = t * t * t; // ease-in cubic hút vào ngực
            }
            const jitterPx = phase === 30 ? 3 : 0;
            const isBurning = phase === 30 || phase === 31;

            for (let bi = 0; bi < LIQUID_BANDS.length; bi++) {
              const band = LIQUID_BANDS[bi];
              if (!band.active) continue;
              if (band.appearProg < 1) band.appearProg = Math.min(1, band.appearProg + dt * 2.8);

              if (phase === 2) {
                band.headTheta -= band.flowSpeed * (1 + daoLevel * 0.08) * dt;
                if (band.headTheta < -Math.PI * 2) band.headTheta += Math.PI * 2;
              } else if (phase === 31) {
                band.headTheta -= band.flowSpeed * 3.2 * dt;
              }

              // Dải nước + chữ mặt SAU lưng (ctxBack)
              drawLiquidRibbonLayer(ctxBack, band, false, timeSec, w, h, collapseProg, jitterPx);
              drawCurvedRibbonText(ctxBack, band, false, timeSec, w, h, collapseProg, jitterPx, isBurning);

              // Dải nước + chữ mặt TRƯỚC nhân vật (ctxFront)
              drawLiquidRibbonLayer(ctxFront, band, true, timeSec, w, h, collapseProg, jitterPx);
              drawCurvedRibbonText(ctxFront, band, true, timeSec, w, h, collapseProg, jitterPx, isBurning);

              // Thả nhẹ hạt sương / tia kim quang tí hon trôi lệch khỏi đường tiếp tuyến của ribbon
              if (phase === 2 && particles.length < 85 && Math.random() < 0.25) {
                const sampleTh = Math.random() * Math.PI; // chủ yếu phía trước
                const spPt = evalRibbonPoint(band, sampleTh, timeSec, w, h, 0);
                particles.push({
                  x: spPt.x + (Math.random() - 0.5) * 10,
                  y: spPt.y + (Math.random() - 0.5) * 8,
                  vx: (Math.random() - 0.5) * 1.4,
                  vy: -0.6 - Math.random() * 1.2,
                  size: 1.8 + Math.random() * 2.4,
                  color: Math.random() < 0.7 ? '#ffea94' : '#e5484d',
                  life: 0.85,
                  decay: 0.032
                });
              }
            }
          }

          // Hồi 4: Radial speed lines xoáy tụ vào mũi kiếm ở tâm
          if (phase === 5) {
            const maxR = Math.hypot(cx, cy);
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 234, 148, 0.42)';
            for (let i = 0; i < 40; i++) {
              const a = (i / 40) * Math.PI * 2 + now * 0.006;
              const inner = maxR * (0.12 + (i % 3) * 0.09);
              ctx.lineWidth = (i % 4 === 0) ? 2.8 : 1.3;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
              ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Hồi 5: 32 mảnh kính Voronoi khựng 0.25s -> bung vỡ
          if ((phase === 6 || phase === 7) && shards.length > 0) {
            for (let i = shards.length - 1; i >= 0; i--) {
              const sh = shards[i];
              if (phase === 7) {
                sh.x += sh.vx;
                sh.y += sh.vy;
                sh.vy += 0.42;
                sh.rot += sh.vrot;
                sh.scale += sh.vscale;
                sh.alpha -= 0.022;
              }
              if (sh.alpha <= 0) { shards.splice(i, 1); continue; }
              ctx.save();
              ctx.globalAlpha = sh.alpha;
              ctx.translate(sh.x, sh.y);
              ctx.rotate(sh.rot);
              ctx.scale(sh.scale, sh.scale);
              ctx.beginPath();
              sh.pts.forEach(([px, py], idx) => {
                if (idx === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              });
              ctx.closePath();
              ctx.fillStyle = 'rgba(18, 22, 32, 0.45)';
              ctx.fill();
              ctx.strokeStyle = sh.edgeColor;
              ctx.lineWidth = 1.6;
              ctx.stroke();
              ctx.restore();
            }
          }

          // Vòng shockwave
          for (let i = rings.length - 1; i >= 0; i--) {
            const r = rings[i];
            r.r += (r.maxR - r.r) * 0.16;
            r.alpha -= 0.032;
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

          // Hạt ánh sáng / tàn chữ
          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= p.decay;
            if (p.life <= 0) { particles.splice(i, 1); continue; }
            drawStar(ctx, p.x, p.y, p.size, p.color, p.life);
          }

          session.rafId = requestAnimationFrame(frame);
        }
        session.rafId = requestAnimationFrame(frame);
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
              ${isPreview ? '<div class="santa-wish-demo-note">Bản xem thử — không gửi vào hòm thư.</div>' : ''}
              <div class="santa-wish-error-inline" id="santaWishErrorInline" style="display:none;"></div>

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
          const errInline = root.querySelector('#santaWishErrorInline');
          if (errInline) {
            errInline.style.display = 'none';
            errInline.textContent = '';
          }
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
              showToast(isPreview ? 'Bản xem thử — không gửi vào hòm thư!' : 'Đã niêm phong & gửi điều ước tới Santa Đại Đế!');
            }
            setTimeout(() => {
              if (root.parentNode) root.remove();
            }, 1350);
          } catch (err) {
            sendBtn.disabled = false;
            const errCode = err && err.code ? err.code : '';
            const errMsg = errCode === 'permission-denied'
              ? 'Firestore đang chặn quyền gửi điều ước (permission-denied). Admin hãy kiểm tra lại Rules santa_wishes!'
              : (err && err.message ? err.message : 'Không thể gửi điều ước lúc này. Thử lại sau!');
            if (errInline) {
              errInline.textContent = errMsg;
              errInline.style.display = 'block';
            }
            if (typeof showToast === 'function') showToast(errMsg, true);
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

      // ========================================================
      // 7. CHIÊU #6 — THIÊN MỆNH BIÊN KỊCH: NGHỊCH CHUYỂN NHÂN QUẢ ('karma_rewrite')
      // Tách DOM tương tác (#karmaRewriteRoot) khỏi cleanupPokeFx() của poke normal
      // ========================================================
      function pickSurpriseMovieForKarma() {
        const pool = Array.isArray(typeof allMoviesCache !== 'undefined' ? allMoviesCache : null)
          ? allMoviesCache.filter(m => m && m.slug)
          : [];
        if (pool.length === 0) return null;

        const heroSlugs = new Set(
          Array.isArray(typeof trendingMoviesCache !== 'undefined' ? trendingMoviesCache : null)
            ? trendingMoviesCache.map(m => m && m.slug).filter(Boolean)
            : []
        );
        const nonHero = pool.filter(m => !heroSlugs.has(m.slug));
        const candidates = nonHero.length > 0 ? nonHero : pool;
        return candidates[Math.floor(Math.random() * candidates.length)];
      }

      function openKarmaFateMovieCard(movie) {
        const oldCard = document.getElementById('karmaFateCardRoot');
        if (oldCard) oldCard.remove();

        if (!movie || !movie.slug) {
          if (typeof showToast === 'function') showToast('Kho phim đang cập nhật, hãy thử lại sau giây lát!', true);
          return;
        }

        const root = document.createElement('div');
        root.id = 'karmaFateCardRoot';
        root.className = 'karma-fate-backdrop';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Mệnh Thư Ẩn Số');

        const safeSlug = escapeHtml(movie.slug || '');
        const safeName = escapeHtml(movie.name || 'Phim Ẩn Số');
        const safeOrigin = escapeHtml(movie.origin_name || '');
        const safeYear = escapeHtml(String(movie.year || 2026));
        const safeImg = escapeHtml(sanitizeUrl(formatImageUrl(movie.poster_url || movie.thumb_url), ''));

        root.innerHTML = `
          <div class="karma-fate-card">
            <div class="karma-fate-head">
              <div>
                <div class="karma-fate-kicker">MỆNH THƯ ẨN SỐ</div>
                <h3 class="karma-fate-title">Kịch Bản Đã Được Viết Lại</h3>
              </div>
              <button type="button" class="btn-tool" data-fate-close="1" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="karma-fate-body">
              <img src="${safeImg}" alt="${safeName}" class="karma-fate-poster">
              <div class="karma-fate-info">
                <div class="karma-fate-name" id="karmaFateMovieName"></div>
                <div class="karma-fate-sub" id="karmaFateMovieSub"></div>
                <p class="karma-fate-note">Thiên Đạo vừa cắt bỏ lối mòn cũ và chọn riêng bộ phim này cho bạn.</p>
                <div class="karma-fate-actions">
                  <button type="button" class="btn-hero-play karma-fate-play" data-fate-slug="${safeSlug}">Xem ngay</button>
                  <button type="button" class="btn-poke-mute" data-fate-close="1">Để sau</button>
                </div>
              </div>
            </div>
          </div>
        `;

        const nameEl = root.querySelector('#karmaFateMovieName');
        if (nameEl) nameEl.textContent = movie.name || 'Phim Ẩn Số';
        const subEl = root.querySelector('#karmaFateMovieSub');
        if (subEl) subEl.textContent = safeOrigin ? `${movie.origin_name} • ${safeYear}` : `Năm ${safeYear}`;

        root.addEventListener('click', (e) => {
          if (e.target === root || e.target.closest('[data-fate-close]')) {
            root.remove();
            return;
          }
          const playBtn = e.target.closest('[data-fate-slug]');
          if (playBtn && playBtn.dataset.fateSlug) {
            const slug = playBtn.dataset.fateSlug;
            root.remove();
            if (typeof openPlayer === 'function') openPlayer(slug);
          }
        });

        document.body.appendChild(root);
      }

      function measureVisibleCardsForDirectorCut() {
        const playerModal = document.getElementById('playerModal');
        const isPlayerOpen = Boolean(playerModal && getComputedStyle(playerModal).display !== 'none');
        const w = window.innerWidth;
        const h = window.innerHeight;

        if (!isPlayerOpen) {
          const nodes = Array.from(document.querySelectorAll('.movie-card, .shelf-card-16x9'));
          const rects = [];
          for (let i = 0; i < nodes.length && rects.length < 5; i++) {
            const r = nodes[i].getBoundingClientRect();
            if (r.width >= 60 && r.height >= 60 && r.bottom > 56 && r.top < h - 56 && r.right > 0 && r.left < w) {
              rects.push({ left: r.left, top: r.top, width: r.width, height: r.height });
            }
          }
          if (rects.length > 0) return rects;
        }

        // Fallback khi đang mở playerModal hoặc chưa có thẻ phim trong viewport: đánh dấu quanh mép viewport
        const pad = Math.min(28, w * 0.06);
        return [{ left: pad, top: 68, width: w - pad * 2, height: h - 148 }];
      }

      function runKarmaRewriteFx(sender, opts) {
        cleanupPokeFx(true);

        const reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        const video = document.getElementById('videoPlayer');
        const wasVideoPlaying = Boolean(video && !video.paused && !video.ended);
        if (wasVideoPlaying) {
          try { video.pause(); } catch (e) {}
        }

        const root = document.createElement('div');
        root.id = 'karmaRewriteRoot';
        root.className = 'karma-root' + (reducedMotion ? ' is-reduced' : '');
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Thiên Mệnh Biên Kịch: Nghịch Chuyển Nhân Quả');
        document.body.appendChild(root);

        const ks = {
          stopped: false,
          rafId: null,
          timers: [],
          root: root,
          reducedMotion: reducedMotion,
          onResize: null,
          onMouseMove: null,
          w: window.innerWidth,
          h: window.innerHeight,
          resolved: false
        };
        activeKarmaSession = ks;

        const scheduleK = (ms, fn) => {
          const id = setTimeout(() => {
            if (ks.stopped) return;
            fn();
          }, ms);
          ks.timers.push(id);
        };

        // Lớp backdrop đen trắng điện ảnh (cố định backdrop-filter, chỉ fade opacity)
        const filmBackdrop = document.createElement('div');
        filmBackdrop.className = 'karma-film-backdrop';
        root.appendChild(filmBackdrop);

        // Lớp tối Hồi 3 & Hồi 4
        const darkCurtain = document.createElement('div');
        darkCurtain.className = 'karma-dark-curtain';
        root.appendChild(darkCurtain);

        // Canvas 2D cho film grain, bụi tro bay ngược, mực loang & sóng hoàn nguyên
        const { ctx } = createCanvasLayer(root, ks);

        // Lớp Hồi 1: Bút đỏ đạo diễn khoanh thẻ phim + mộc "CẮT!"
        const cutMarksLayer = document.createElement('div');
        cutMarksLayer.className = 'karma-cut-marks';
        root.appendChild(cutMarksLayer);

        // Lớp Hồi 2: Thiên Bàn Thời Không + đồng hồ số tua ngược
        const clockStage = document.createElement('div');
        clockStage.className = 'karma-clock-stage';
        clockStage.innerHTML = `
          <svg class="karma-chrono-wheel" viewBox="0 0 280 280" fill="none" aria-hidden="true">
            <circle cx="140" cy="140" r="126" stroke="rgba(245,242,237,0.32)" stroke-width="2" stroke-dasharray="10 8"/>
            <circle cx="140" cy="140" r="102" stroke="#e5484d" stroke-width="1.6" stroke-dasharray="18 6"/>
            <circle cx="140" cy="140" r="76" stroke="rgba(245,242,237,0.22)" stroke-width="1.2"/>
            ${Array.from({ length: 12 }, (_, idx) => {
              const a = (idx / 12) * Math.PI * 2;
              const x = (140 + Math.cos(a) * 114).toFixed(1);
              const y = (140 + Math.sin(a) * 114).toFixed(1);
              return `<rect x="${x}" y="${y}" width="6" height="9" rx="1.5" transform="translate(-3,-4.5) rotate(${idx * 30} ${x} ${y})" fill="rgba(245,242,237,0.45)"/>`;
            }).join('')}
            <line x1="140" y1="140" x2="140" y2="54" stroke="#f5f2ed" stroke-width="2.4" stroke-linecap="round" class="karma-hand-min"/>
            <line x1="140" y1="140" x2="196" y2="140" stroke="#e5484d" stroke-width="2" stroke-linecap="round" class="karma-hand-sec"/>
            <circle cx="140" cy="140" r="5" fill="#e5484d"/>
          </svg>
          <div class="karma-digital-clock" id="karmaDigitalClock">00:00:00</div>
          <div class="karma-clock-sub">NGHỊCH LƯU THỜI GIAN</div>
        `;
        root.appendChild(clockStage);

        // Lớp Hồi 3 & 4: Sợi chỉ đỏ + Silhouette Mèo Đế + Typewriter + Con dấu + 2 nút chọn
        const fateStage = document.createElement('div');
        fateStage.className = 'karma-fate-stage';
        fateStage.innerHTML = `
          <div class="karma-red-thread" aria-hidden="true"></div>
          <div class="karma-cat-silhouette" id="karmaCatSilhouette" aria-hidden="true">
            <svg viewBox="0 0 260 220" fill="none">
              <circle cx="130" cy="110" r="96" stroke="rgba(245,242,237,0.12)" stroke-width="1.5" stroke-dasharray="8 8"/>
              <path d="M84 96 L72 48 L112 76 Z M176 96 L188 48 L148 76 Z" fill="#0d0d11" stroke="rgba(229,72,77,0.35)" stroke-width="1.5"/>
              <path d="M80 100 C80 74, 102 64, 130 64 C158 64, 180 74, 180 100 L174 146 L152 172 L130 178 L108 172 L86 146 Z" fill="#0d0d11" stroke="rgba(245,242,237,0.12)" stroke-width="1.4"/>
              <!-- Đôi mắt sáng đỏ #e5484d -->
              <path d="M95 110 L121 116 L111 124 L96 119 Z" fill="#e5484d"/>
              <path d="M165 110 L139 116 L149 124 L164 119 Z" fill="#e5484d"/>
              <ellipse cx="109" cy="117" rx="1.8" ry="4.5" fill="#f5f2ed"/>
              <ellipse cx="151" cy="117" rx="1.8" ry="4.5" fill="#f5f2ed"/>
            </svg>
          </div>
          <div class="karma-monologue-box">
            <div class="karma-line" id="karmaLine1"></div>
            <div class="karma-line" id="karmaLine2"></div>
            <div class="karma-line" id="karmaLine3">
              <span id="karmaLine3Prefix"></span>
              <span class="karma-strike-wrap" id="karmaStrikeWrap" style="display:none;">
                <span class="karma-strike-text" id="karmaStrikeText"></span>
                <svg class="karma-brush-svg" viewBox="0 0 180 28" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M4 18 C46 10, 128 16, 176 11" stroke="#e5484d" stroke-width="5" stroke-linecap="round"/>
                </svg>
              </span>
            </div>
            <div class="karma-stamp-seal" id="karmaStampSeal">DUYỆT • NGHỊCH MỆNH</div>
          </div>

          <div class="karma-choices-wrap" id="karmaChoicesWrap">
            <button type="button" class="karma-choice-btn is-defy" data-karma-choice="defy">NGHỊCH MỆNH</button>
            <button type="button" class="karma-choice-btn is-yield" data-karma-choice="yield">THUẬN ĐẠO</button>
          </div>
          <div class="karma-timer-bar" id="karmaTimerBar"><div class="karma-timer-fill" id="karmaTimerFill"></div></div>
        `;
        root.appendChild(fateStage);

        // Nút đóng dự phòng góc trên phải
        const closeCornerBtn = document.createElement('button');
        closeCornerBtn.type = 'button';
        closeCornerBtn.className = 'karma-escape-btn';
        closeCornerBtn.setAttribute('aria-label', 'Đóng');
        closeCornerBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        closeCornerBtn.addEventListener('click', (e) => {
          resolveKarmaChoice('yield', e.clientX || ks.w / 2, e.clientY || ks.h / 2);
        });
        root.appendChild(closeCornerBtn);

        // Chuẩn bị dữ liệu người xem & giờ thật
        const nowDate = new Date();
        const pad2 = (n) => String(n).padStart(2, '0');
        const hhmm = `${pad2(nowDate.getHours())}:${pad2(nowDate.getMinutes())}`;
        const rawViewerName = (typeof getMyName === 'function') ? getMyName() : '';
        const viewerName = (rawViewerName && rawViewerName.trim()) ? rawViewerName.trim() : 'mọt phim ẩn danh';

        const line1Text = `> [THIÊN ĐẠO]: Phát hiện ${viewerName} đang trôi vào lối mòn lúc ${hhmm}.`;
        const line2Text = '> Đang ghi đè kịch bản gốc...';
        const line3Prefix = '> XÓA BỎ: ';
        const line3Target = 'Kết cục tầm thường';

        // Âm thanh Web Audio
        if (!triggerSynthesizedSfx('karma_rewrite')) {
          maybeShowAudioUnlockPill(root, ks, 'karma_rewrite');
        }

        let fxPhase = 1; // 1: cut/grain, 2: reverse_ash, 3: ink_dark, 4: choice, 5: restore_wave
        const ashParticles = [];
        const inkBlobs = [];
        let restoreWave = null;

        // Parallax nhẹ theo chuột trên PC cho silhouette Mèo Đế
        const silEl = root.querySelector('#karmaCatSilhouette');
        if (!reducedMotion && window.matchMedia && window.matchMedia('(hover: hover)').matches) {
          ks.onMouseMove = (ev) => {
            if (!silEl) return;
            const dx = ((ev.clientX / Math.max(1, ks.w)) - 0.5) * 18;
            const dy = ((ev.clientY / Math.max(1, ks.h)) - 0.5) * 14;
            silEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
          };
          window.addEventListener('mousemove', ks.onMouseMove, { passive: true });
        }

        function resolveKarmaChoice(choice, clickX, clickY) {
          if (ks.resolved || ks.stopped) return;
          ks.resolved = true;
          fxPhase = 5;

          const cx = Number.isFinite(clickX) && clickX > 0 ? clickX : ks.w / 2;
          const cy = Number.isFinite(clickY) && clickY > 0 ? clickY : ks.h / 2;
          restoreWave = {
            x: cx,
            y: cy,
            r: 18,
            maxR: Math.hypot(ks.w, ks.h) * 1.15,
            alpha: 0.95
          };

          if (typeof getAudioContext === 'function') getAudioContext();
          triggerSynthesizedSfx('karma_restore');

          root.classList.add('is-restoring');
          filmBackdrop.style.opacity = '0';
          darkCurtain.style.opacity = '0';
          fateStage.classList.add('is-fading');
          clockStage.classList.remove('is-active');
          cutMarksLayer.style.opacity = '0';

          scheduleK(820, () => {
            cleanupKarmaRewrite();
            if (choice === 'defy') {
              const picked = pickSurpriseMovieForKarma();
              openKarmaFateMovieCard(picked);
            } else {
              if (wasVideoPlaying) {
                const v = document.getElementById('videoPlayer');
                if (v && v.paused && v.src) v.play().catch(() => {});
              }
              if (typeof showToast === 'function') {
                showToast('Dòng thời gian đã được khôi phục.');
              }
            }
          });
        }

        fateStage.addEventListener('click', (e) => {
          const btn = e.target.closest('button[data-karma-choice]');
          if (!btn) return;
          resolveKarmaChoice(btn.dataset.karmaChoice, e.clientX, e.clientY);
        });

        // Chế độ giảm chuyển động: hiện thẳng monologue + 2 nút chọn gọn gàng
        if (reducedMotion) {
          darkCurtain.classList.add('is-active');
          fateStage.classList.add('is-active', 'is-choices-open');
          const l1 = root.querySelector('#karmaLine1');
          const l2 = root.querySelector('#karmaLine2');
          const l3p = root.querySelector('#karmaLine3Prefix');
          const sw = root.querySelector('#karmaStrikeWrap');
          const st = root.querySelector('#karmaStrikeText');
          const seal = root.querySelector('#karmaStampSeal');
          if (l1) l1.textContent = line1Text;
          if (l2) l2.textContent = line2Text;
          if (l3p) l3p.textContent = line3Prefix;
          if (sw) sw.style.display = 'inline-block';
          if (st) st.textContent = line3Target;
          if (sw) sw.classList.add('is-struck');
          if (seal) seal.classList.add('is-stamped');
          const fillEl = root.querySelector('#karmaTimerFill');
          if (fillEl) fillEl.classList.add('is-running');
          scheduleK(10000, () => resolveKarmaChoice('yield', ks.w / 2, ks.h / 2));
          return;
        }

        // ---- HỒI 1 (0.0-1.5s): Bút đỏ đạo diễn khoanh tối đa 5 thẻ phim + mộc "CẮT!" ----
        const rects = measureVisibleCardsForDirectorCut();
        rects.forEach((r, idx) => {
          scheduleK(140 + idx * 170, () => {
            const box = document.createElement('div');
            box.className = 'karma-cut-box';
            box.style.left = `${Math.round(r.left)}px`;
            box.style.top = `${Math.round(r.top)}px`;
            box.style.width = `${Math.round(r.width)}px`;
            box.style.height = `${Math.round(r.height)}px`;
            box.innerHTML = `
              <svg class="karma-red-pen-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d="M8 14 C35 4, 86 6, 94 24 C98 54, 92 88, 72 93 C36 98, 10 92, 6 66 C4 38, 14 18, 28 10" stroke="#e5484d" stroke-width="3.2" fill="none" stroke-linecap="round"/>
                <path d="M12 12 L88 88 M88 12 L12 88" stroke="#e5484d" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/>
              </svg>
              <span class="karma-cut-stamp">CẮT!</span>
            `;
            cutMarksLayer.appendChild(box);
          });
        });

        // ---- HỒI 2 (1.5-3.2s): Nghịch lưu thời gian + Đồng hồ thật tua ngược ----
        const digitalClockEl = root.querySelector('#karmaDigitalClock');
        const startSecOfDay = nowDate.getHours() * 3600 + nowDate.getMinutes() * 60 + nowDate.getSeconds();
        let clockRewindStart = 0;

        scheduleK(1500, () => {
          fxPhase = 2;
          cutMarksLayer.classList.add('is-fading');
          clockStage.classList.add('is-active');
          clockRewindStart = performance.now();
        });

        // ---- HỒI 3 (3.2-5.0s): Hắc ám độc bạch + Typewriter + Gạch bỏ + Con dấu triện ----
        function typeLine(el, fullText, durationMs, doneCb) {
          if (!el) return;
          const len = fullText.length;
          const stepMs = Math.max(12, Math.floor(durationMs / Math.max(1, len)));
          let idx = 0;
          function tick() {
            if (ks.stopped) return;
            idx++;
            el.textContent = fullText.slice(0, idx);
            if (idx < len) {
              scheduleK(stepMs, tick);
            } else if (doneCb) {
              doneCb();
            }
          }
          tick();
        }

        scheduleK(3200, () => {
          fxPhase = 3;
          clockStage.classList.remove('is-active');
          darkCurtain.classList.add('is-active');
          fateStage.classList.add('is-active');

          // Sinh 5 mảng mực tàu loang mờ trên Canvas
          for (let i = 0; i < 5; i++) {
            inkBlobs.push({
              x: ks.w * (0.15 + Math.random() * 0.7),
              y: ks.h * (0.15 + Math.random() * 0.7),
              r: 20,
              maxR: 110 + Math.random() * 140,
              alpha: 0.22
            });
          }

          // Sau 600ms im lặng tuyệt đối -> gõ 3 dòng (3.80s -> 4.65s)
          scheduleK(600, () => {
            const l1 = root.querySelector('#karmaLine1');
            const l2 = root.querySelector('#karmaLine2');
            const l3p = root.querySelector('#karmaLine3Prefix');
            const sw = root.querySelector('#karmaStrikeWrap');
            const st = root.querySelector('#karmaStrikeText');

            typeLine(l1, line1Text, 420, () => {
              typeLine(l2, line2Text, 240, () => {
                if (l3p) l3p.textContent = line3Prefix;
                if (sw) sw.style.display = 'inline-block';
                if (st) st.textContent = line3Target;
                scheduleK(140, () => {
                  if (sw) sw.classList.add('is-struck');
                });
              });
            });
          });

          // Dập con dấu triện đỏ "DUYỆT • NGHỊCH MỆNH" ở ~4.82s
          scheduleK(1620, () => {
            const seal = root.querySelector('#karmaStampSeal');
            if (seal) seal.classList.add('is-stamped');
            triggerContentShake(ks, 'fx-shake-med', 340);
          });
        });

        // ---- HỒI 4 (5.0s, tối đa 10s auto-resolve về THUẬN ĐẠO) ----
        scheduleK(5050, () => {
          fxPhase = 4;
          fateStage.classList.add('is-choices-open');
          const fillEl = root.querySelector('#karmaTimerFill');
          if (fillEl) fillEl.classList.add('is-running');
          scheduleK(10000, () => {
            resolveKarmaChoice('yield', ks.w / 2, ks.h / 2);
          });
        });

        // ---- Vòng lặp Canvas 2D ----
        function frame(now) {
          if (ks.stopped) return;
          const w = ks.w;
          const h = ks.h;
          ctx.clearRect(0, 0, w, h);

          // Hồi 1: Scanline & film grain nhẹ
          if (fxPhase === 1) {
            ctx.fillStyle = 'rgba(245, 242, 237, 0.045)';
            for (let y = (Math.floor(now * 0.08) % 6); y < h; y += 6) {
              ctx.fillRect(0, y, w, 1);
            }
            ctx.fillStyle = 'rgba(229, 72, 77, 0.14)';
            for (let i = 0; i < 16; i++) {
              ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
            }
          }

          // Hồi 2: Đồng hồ tua ngược nhanh dần về 00:00:00 -> --:--:-- + bụi tro bay ngược lên trời
          if (fxPhase === 2) {
            const elapsed = Math.max(0, now - clockRewindStart);
            const prog = Math.min(1, elapsed / 1450);
            if (digitalClockEl) {
              if (prog >= 0.94) {
                digitalClockEl.textContent = '--:--:--';
              } else {
                const eased = Math.pow(prog / 0.94, 2.2);
                const remSec = Math.max(0, Math.floor(startSecOfDay * (1 - eased)));
                const hh = Math.floor(remSec / 3600);
                const mm = Math.floor((remSec % 3600) / 60);
                const ss = remSec % 60;
                digitalClockEl.textContent = `${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
              }
            }

            if (ashParticles.length < 75 && Math.random() < 0.9) {
              ashParticles.push({
                x: Math.random() * w,
                y: h + 12,
                vy: -(5 + Math.random() * 9),
                len: 10 + Math.random() * 24,
                a: 0.25 + Math.random() * 0.55,
                red: Math.random() < 0.25
              });
            }
            for (let i = ashParticles.length - 1; i >= 0; i--) {
              const p = ashParticles[i];
              p.y += p.vy;
              if (p.y < -30) { ashParticles.splice(i, 1); continue; }
              ctx.strokeStyle = p.red ? `rgba(229, 72, 77, ${p.a})` : `rgba(245, 242, 237, ${p.a})`;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p.x, p.y + p.len);
              ctx.stroke();
            }
          }

          // Hồi 3 & 4: Mực tàu loang mờ trên Canvas
          if (fxPhase === 3 || fxPhase === 4) {
            for (let i = 0; i < inkBlobs.length; i++) {
              const b = inkBlobs[i];
              b.r += (b.maxR - b.r) * 0.03;
              const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
              grad.addColorStop(0, 'rgba(229, 72, 77, 0.12)');
              grad.addColorStop(0.6, 'rgba(20, 12, 16, 0.18)');
              grad.addColorStop(1, 'rgba(5, 5, 7, 0)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Hồi 5: Sóng xung kích hoàn nguyên từ tọa độ chạm
          if (fxPhase === 5 && restoreWave) {
            restoreWave.r += (restoreWave.maxR - restoreWave.r) * 0.16;
            restoreWave.alpha -= 0.03;
            if (restoreWave.alpha > 0) {
              ctx.save();
              ctx.globalAlpha = restoreWave.alpha;
              ctx.strokeStyle = '#f5f2ed';
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.arc(restoreWave.x, restoreWave.y, restoreWave.r, 0, Math.PI * 2);
              ctx.stroke();
              ctx.strokeStyle = '#e5484d';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(restoreWave.x, restoreWave.y, Math.max(0, restoreWave.r - 18), 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          ks.rafId = requestAnimationFrame(frame);
        }
        ks.rafId = requestAnimationFrame(frame);
      }

      // ---- Entry point dùng chung ----
      function playPokeFx(pokeType, fromName, opts) {
        const validTypes = [
          'normal',
          'santa_cat_gift',
          'cat_combo_punch',
          'cat_kiss',
          'jade_emperor_cat',
          'santa_wish_card',
          'karma_rewrite'
        ];
        const safeType = validTypes.includes(pokeType) ? pokeType : 'normal';

        // Nếu đang ở chiêu thường 'normal', KHÔNG hủy màn chọn karma_rewrite đang mở
        if (safeType === 'karma_rewrite') {
          runKarmaRewriteFx(fromName || 'Admin', opts);
          return;
        }
        cleanupPokeFx(safeType !== 'normal');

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

      // ---- Hiệu ứng "Mèo vả" gọn vui thuần client (chỉ cho normal poke từ người thường/khách) ----
      let activeCatSlapCleanup = null;

      function triggerCatSlapSfx() {
        try {
          if (!isPokeSfxEnabled()) return;
          const ctx = getSafeAudioCtx();
          if (!ctx) return;
          // Đồng bộ với khoảnh khắc vả (~0.17s sau khi bắt đầu) — âm lượng thấp <= 0.14
          playSfxNoise(ctx, 0.165, 0.065, 0.11, 1650, 'bandpass', 0.08);
          playSfxNote(ctx, 185, 0.165, 0.085, 'triangle', 0.12, 78, 0.06);
        } catch (e) {}
      }

      function playNormalCatSlapFx(toastEl, opts) {
        if (typeof activeCatSlapCleanup === 'function') {
          activeCatSlapCleanup();
          activeCatSlapCleanup = null;
        }

        const isAdminSlap = Boolean(opts && opts.isAdmin);
        const reducedMotion = Boolean(
          window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        );
        triggerCatSlapSfx();
        if (reducedMotion || !toastEl) return;

        const rect = toastEl.getBoundingClientRect();
        if (!rect || (rect.width === 0 && rect.height === 0)) return;

        const vw = window.innerWidth || document.documentElement.clientWidth || 375;
        const vh = window.innerHeight || document.documentElement.clientHeight || 667;
        const impactX = Math.max(48, Math.min(vw - 24, rect.right - 10));
        const impactY = Math.max(48, Math.min(vh - 48, rect.top + Math.min(34, rect.height * 0.42)));

        const overlay = document.createElement('div');
        overlay.className = 'cat-slap-overlay';
        overlay.setAttribute('aria-hidden', 'true');

        const rig = document.createElement('div');
        rig.className = 'cat-slap-rig';
        rig.style.left = `${Math.round(impactX)}px`;
        rig.style.top = `${Math.round(impactY)}px`;

        const impactStrokeMain = isAdminSlap ? '#e8c07d' : '#f5f2ed';
        const impactStrokeSub = isAdminSlap ? '#c92230' : '#d4828c';
        const pawOutline = isAdminSlap ? '#2b1218' : '#18151b';
        const pawCuff = isAdminSlap ? '#c92230' : '#d8cec2';
        const pawPad = isAdminSlap ? '#d88c8f' : '#d4828c';
        const adminGoldTrim = isAdminSlap
          ? '<path d="M62 21C58 29 58 44 61 52" stroke="#e8c07d" stroke-width="2.2" stroke-linecap="round"/>'
          : '';

        rig.innerHTML = `
          <svg class="cat-slap-impact" viewBox="0 0 44 44" fill="none" aria-hidden="true">
            <line x1="20" y1="22" x2="7" y2="11" stroke="${impactStrokeMain}" stroke-width="2" stroke-linecap="round"/>
            <line x1="18" y1="24" x2="4" y2="25" stroke="${impactStrokeSub}" stroke-width="2" stroke-linecap="round"/>
            <line x1="21" y1="27" x2="10" y2="37" stroke="${impactStrokeMain}" stroke-width="1.8" stroke-linecap="round"/>
          </svg>
          <svg class="cat-slap-paw" viewBox="0 0 92 78" fill="none" aria-hidden="true">
            <path d="M54 14C66 13 80 18 89 24L89 56C78 60 64 62 52 60C38 58 26 52 21 43C17 36 18 26 26 20C33 15 43 14.5 54 14Z" fill="#ece4da" stroke="${pawOutline}" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M23 25C15 24 10 29 11 35C12 40 18 42 25 40" fill="#ece4da" stroke="${pawOutline}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M27 19C20 14 14 17 14 23C14 28 20 31 27 29" fill="#ece4da" stroke="${pawOutline}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M36 16C31 10 24 11 23 17C22 22 27 26 34 25" fill="#ece4da" stroke="${pawOutline}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M29 45C22 46 18 52 21 57C24 61 31 60 36 55" fill="#ece4da" stroke="${pawOutline}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M62 21C70 20 79 23 86 27L86 49C78 52 69 53 61 52C57 44 57 29 62 21Z" fill="${pawCuff}"/>
            ${adminGoldTrim}
            <ellipse cx="42" cy="39" rx="10.5" ry="9" transform="rotate(-10 42 39)" fill="${pawPad}"/>
            <ellipse cx="21" cy="33" rx="4.2" ry="3.2" transform="rotate(-16 21 33)" fill="${pawPad}"/>
            <ellipse cx="24" cy="23" rx="4" ry="3.1" transform="rotate(-8 24 23)" fill="${pawPad}"/>
            <ellipse cx="32" cy="18.5" rx="3.9" ry="3" transform="rotate(8 32 18.5)" fill="${pawPad}"/>
            <ellipse cx="28" cy="51.5" rx="4" ry="3" transform="rotate(-24 28 51.5)" fill="${pawPad}"/>
          </svg>
        `;

        overlay.appendChild(rig);
        document.body.appendChild(overlay);

        let cleaned = false;
        let fallbackTimer = null;
        const cleanup = () => {
          if (cleaned) return;
          cleaned = true;
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
          if (activeCatSlapCleanup === cleanup) activeCatSlapCleanup = null;
        };
        activeCatSlapCleanup = cleanup;

        const pawEl = rig.querySelector('.cat-slap-paw');
        if (pawEl) {
          pawEl.addEventListener('animationend', cleanup, { once: true });
        }
        fallbackTimer = setTimeout(cleanup, 700);
      }

      window.playPokeFx = playPokeFx;
      window.playNormalCatSlapFx = playNormalCatSlapFx;
      window.cleanupPokeFx = cleanupPokeFx;
      window.cleanupKarmaRewrite = cleanupKarmaRewrite;
      window.isPokeSfxEnabled = isPokeSfxEnabled;
      window.togglePokeSfx = togglePokeSfx;
    })();
