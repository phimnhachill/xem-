    async function syncGlobalClock() {
      try {
        const start = Date.now();
        const res = await fetch('https://phimapi.com/danh-sach/phim-moi-cap-nhat?page=1', { method: 'HEAD' });
        const serverDateHeader = res.headers.get('date');
        if (serverDateHeader) {
          const serverTime = new Date(serverDateHeader).getTime();
          const latency = (Date.now() - start) / 2;
          serverTimeOffset = (serverTime + latency) - Date.now();
        }
      } catch (e) {}
    }
    function getSyncedNow() { return Date.now() + serverTimeOffset; }

    function formatTimeAgo(ts) {
      if (!ts) return "Vừa xong";
      const diff = Math.max(0, Date.now() - ts);
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return "Vừa xong";
      if (mins < 60) return `${mins} phút trước`;
      const hours = Math.floor(mins / 60);
      if (hours < 24) return `${hours} giờ trước`;
      const days = Math.floor(hours / 24);
      return `${days} ngày trước`;
    }

    function escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function sanitizeUrl(url, fallback = '') {
      if (!url || typeof url !== 'string') return fallback;
      const trimmed = url.trim();
      if (!trimmed) return fallback;
      if (trimmed.startsWith('//') || trimmed.startsWith('\\\\')) return fallback;

      if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
        return trimmed.replace(/\s+/g, '');
      }

      if (/^https?:\/\//i.test(trimmed)) {
        try {
          const parsed = new URL(trimmed);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.href;
          }
        } catch (e) {
          return fallback;
        }
        return fallback;
      }

      if (/^(?:\.\/)?[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(trimmed) && !trimmed.includes('..')) {
        return trimmed;
      }

      return fallback;
    }

    function sanitizeVideoUrl(url) {
      if (!url || typeof url !== 'string') return '';
      const trimmed = url.trim();
      if (!trimmed || trimmed.startsWith('//') || !/^https?:\/\//i.test(trimmed)) return '';
      try {
        const parsed = new URL(trimmed);
        return (parsed.protocol === 'http:' || parsed.protocol === 'https:') ? parsed.href : '';
      } catch (e) {
        return '';
      }
    }

    const SVG_FILM_ICON = '<svg class="inline-svg-icon" viewBox="0 0 24 24" fill="none" stroke="#e5484d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5"/></svg>';
    const SVG_THUMB_ICON = '<svg class="inline-svg-icon" viewBox="0 0 24 24" fill="none" stroke="#e5484d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>';

    function checkDisclaimerNotice() {
      try {
        const accepted = sessionStorage.getItem('phimnha_disclaimer_accepted');
        if (!accepted) document.getElementById('disclaimerModal').style.display = 'flex';
      } catch(e) {}
    }
    function closeDisclaimer() {
      try { sessionStorage.setItem('phimnha_disclaimer_accepted', 'true'); } catch(e){}
      document.getElementById('disclaimerModal').style.display = 'none';
      showToast("Chúc bạn xem phim vui vẻ!");
    }

    const FALLBACK_MOVIE_IMG = "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1200";
    function formatImageUrl(path) {
      if (!path || typeof path !== 'string') return FALLBACK_MOVIE_IMG;
      const trimmed = path.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('\\\\')) return FALLBACK_MOVIE_IMG;
      if (/^assets\/avatars\/cat-(0[1-9]|1[0-9]|2[0-3])\.svg$/.test(trimmed)) {
        return trimmed;
      }
      if (/^https?:\/\//i.test(trimmed)) {
        return sanitizeUrl(trimmed, FALLBACK_MOVIE_IMG);
      }
      if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
        return FALLBACK_MOVIE_IMG;
      }
      const cleanPath = trimmed.replace(/^\/+/, '');
      return sanitizeUrl("https://phimimg.com/" + cleanPath, FALLBACK_MOVIE_IMG);
    }

    function showToast(msg, isError = false) {
      const toastEl = document.getElementById('toastMsg');
      if (!toastEl) return;
      const iconEl = toastEl.querySelector('i');
      if (iconEl) {
        if (isError) {
          iconEl.className = 'fa-solid fa-triangle-exclamation';
          iconEl.style.color = '#ef4444';
          toastEl.style.borderColor = '#ef4444';
        } else {
          iconEl.className = 'fa-solid fa-circle-check';
          iconEl.style.color = '#10b981';
          toastEl.style.borderColor = 'var(--primary)';
        }
      }
      document.getElementById('toastContent').innerText = msg;
      toastEl.style.display = 'flex';
      setTimeout(() => { toastEl.style.display = 'none'; }, 3500);
    }

    function isSignedInMember(user) {
      const target = arguments.length > 0 ? user : currentUser;
      return Boolean(target && !target.isAnonymous);
    }

    function isAdminUid(uid) {
      return Boolean(uid && typeof ADMIN_UID === 'string' && ADMIN_UID.length > 0 && uid === ADMIN_UID);
    }

    function isWebAdmin(user) {
      const target = arguments.length > 0 ? user : currentUser;
      return Boolean(isSignedInMember(target) && isAdminUid(target.uid));
    }

    function renderRoleBadgeHtml(uid, isMember = false) {
      if (isAdminUid(uid)) {
        return '<span class="role-badge role-badge-admin">Admin</span>';
      }
      if (isMember) {
        return '<span class="role-badge role-badge-member">Thành viên</span>';
      }
      return '';
    }

    function getMyUid() {
      return (currentUser && currentUser.uid) ? currentUser.uid : guestId;
    }

    function getMyName() {
      if (isSignedInMember(currentUser)) {
        return currentUser.displayName || (currentUser.email ? currentUser.email.split('@')[0] : 'Thành viên');
      }
      return `Khách #${getMyUid().slice(-4)}`;
    }
    
    let sessionGuestCatAvatar = '';
    function getGuestRandomCatAvatar() {
      const pool = (typeof presetAvatarsList !== 'undefined' && Array.isArray(presetAvatarsList) && presetAvatarsList.length > 0)
        ? presetAvatarsList
        : [defaultAvatar];
      try {
        const saved = localStorage.getItem('phimnha_guest_avatar');
        if (saved && pool.includes(saved)) {
          sessionGuestCatAvatar = saved;
          return saved;
        }
      } catch (e) {}
      if (sessionGuestCatAvatar && pool.includes(sessionGuestCatAvatar)) {
        return sessionGuestCatAvatar;
      }
      const picked = pool[Math.floor(Math.random() * pool.length)] || defaultAvatar;
      sessionGuestCatAvatar = picked;
      try { localStorage.setItem('phimnha_guest_avatar', picked); } catch (e) {}
      return picked;
    }

    function getMyAvatar() { 
      if (isSignedInMember(currentUser)) {
        try {
          const localSaved = localStorage.getItem('phimnha_avatar_' + currentUser.uid);
          const safeLocal = sanitizeUrl(localSaved, '');
          if (safeLocal) return safeLocal;
        } catch(e){}
        if (currentUser.photoURL && !currentUser.photoURL.includes('seed=Felix')) {
          const safePhoto = sanitizeUrl(currentUser.photoURL, '');
          if (safePhoto) return safePhoto;
        }
        return defaultAvatar;
      }
      return getGuestRandomCatAvatar();
    }

    let globalAudioCtx = null;
    function getAudioContext() {
      try {
        if (!globalAudioCtx) {
          const AudioContext = window.AudioContext || window.webkitAudioContext;
          if (AudioContext) globalAudioCtx = new AudioContext();
        }
        if (globalAudioCtx && globalAudioCtx.state === 'suspended') {
          globalAudioCtx.resume().catch(() => {});
        }
        return globalAudioCtx;
      } catch (e) {
        return null;
      }
    }

    ['click', 'touchstart'].forEach(evt => {
      document.addEventListener(evt, () => { getAudioContext(); }, { once: true });
    });

    // Đổi mùa âm thanh chia sẻ phim tại 1 dòng duy nhất: 'noel' | 'tet' | 'default'
    const SHARE_SOUND_SEASON = 'noel';

    function _playShareTone(ctx, freq, startTime, duration, peakGain, type, harmonicRatio) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        try { osc.disconnect(); gain.disconnect(); } catch (e) {}
      };
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);

      if (harmonicRatio && harmonicRatio > 0) {
        const over = ctx.createOscillator();
        const overGain = ctx.createGain();
        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * 2, startTime);
        overGain.gain.setValueAtTime(0.0001, startTime);
        overGain.gain.linearRampToValueAtTime(peakGain * harmonicRatio, startTime + 0.006);
        overGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.65);

        over.connect(overGain);
        overGain.connect(ctx.destination);
        over.onended = () => {
          try { over.disconnect(); overGain.disconnect(); } catch (e) {}
        };
        over.start(startTime);
        over.stop(startTime + duration * 0.65 + 0.02);
      }
    }

    function _playNoelShimmer(ctx, startTime, duration, peakGain) {
      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        channel[i] = (Math.random() * 2 - 1);
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(6200, startTime);
      filter.Q.setValueAtTime(4.5, startTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.onended = () => {
        try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch (e) {}
      };
      src.start(startTime);
      src.stop(startTime + duration + 0.02);
    }

    function playShareSound(mode) {
      try {
        const isReceive = mode === 'receive';
        if (isReceive) {
          const muteUntil = localStorage.getItem('phimnha_share_mute_until');
          if (muteUntil && Date.now() < parseInt(muteUntil, 10)) return;
        }

        const ctx = getAudioContext();
        if (!ctx) return;
        // Nếu phía người nhận chưa có user gesture và trình duyệt chặn autoplay -> bỏ qua im lặng
        if (isReceive && ctx.state !== 'running') return;

        const now = ctx.currentTime + 0.01;
        const season = SHARE_SOUND_SEASON;

        if (season === 'noel') {
          // Hộp nhạc + chuông lắc nhỏ cực dịu (~0.55–0.62s)
          const notes = isReceive ? [659.25, 830.61, 987.77] : [783.99, 987.77, 1174.66];
          const step = 0.064;
          const peak = isReceive ? 0.105 : 0.135;
          notes.forEach((freq, idx) => {
            const t = now + idx * step;
            const dur = idx === notes.length - 1 ? 0.44 : 0.34;
            _playShareTone(ctx, freq, t, dur, peak * (idx === 0 ? 0.92 : 1), 'sine', 0.16);
          });
          _playNoelShimmer(ctx, now + 0.08, 0.16, isReceive ? 0.014 : 0.02);
        } else if (season === 'tet') {
          // Khánh / ngũ cung sáng gọn (~0.42s)
          const notes = isReceive ? [783.99, 880.0, 1174.66] : [1046.5, 1174.66, 1567.98];
          const step = 0.06;
          const peak = isReceive ? 0.10 : 0.13;
          notes.forEach((freq, idx) => {
            const t = now + idx * step;
            const dur = idx === notes.length - 1 ? 0.28 : 0.2;
            _playShareTone(ctx, freq, t, dur, peak, 'sine', 0.22);
          });
        } else {
          // Default: chuông rạp / cuống vé trầm ấm ngắn (~0.25s)
          const notes = isReceive ? [523.25, 783.99] : [587.33, 880.0];
          const peak = isReceive ? 0.10 : 0.13;
          _playShareTone(ctx, notes[0], now, 0.15, peak, 'sine', 0);
          _playShareTone(ctx, notes[1], now + 0.065, 0.18, peak * 0.95, 'sine', 0);
        }
      } catch (e) {}
    }

    function playSoftChime() {
      try {
        const audioCtx = getAudioContext();
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.41);
      } catch (e) {}
    }

    function getResumeKey(slug, epIndex) { return `resume_${slug}_ep${epIndex}`; }

    function getProgressKey(slug) { return `phimnha_progress_${slug}`; }

    function normalizeVi(str) {
      if (!str) return '';
      return String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
    }

    function clearMovieProgress(slug, epIndex) {
      if (!slug) return;
      try {
        const raw = localStorage.getItem(getProgressKey(slug));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Number.isInteger(parsed.epIndex)) {
            localStorage.removeItem(getResumeKey(slug, parsed.epIndex));
          }
        }
        localStorage.removeItem(getProgressKey(slug));
        if (epIndex !== undefined && epIndex !== null) {
          localStorage.removeItem(getResumeKey(slug, epIndex));
        }
      } catch (e) {}
    }

    function saveMovieProgress(slug, info) {
      if (!slug || !info) return;
      const duration = Number(info.duration);
      const time = Number(info.time);
      const epIndex = Number.isInteger(info.epIndex) ? info.epIndex : 0;
      if (!Number.isFinite(duration) || duration <= 30 || !Number.isFinite(time) || time < 0) return;

      const ratio = time / duration;
      if (ratio >= 0.95) {
        clearMovieProgress(slug, epIndex);
        return;
      }
      if (time <= 10) return;

      const sec = Math.floor(time);
      const payload = {
        epIndex,
        epName: String(info.epName || ''),
        time: sec,
        duration: Math.floor(duration),
        updatedAt: Date.now()
      };
      try {
        localStorage.setItem(getResumeKey(slug, epIndex), String(sec));
        localStorage.setItem(getProgressKey(slug), JSON.stringify(payload));
      } catch (e) {}
    }

    function getMovieProgress(slug) {
      if (!slug) return null;
      try {
        const raw = localStorage.getItem(getProgressKey(slug));
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !Number.isFinite(data.duration) || data.duration <= 30 || !Number.isFinite(data.time) || data.time <= 0) {
          return null;
        }
        const ratio = data.time / data.duration;
        if (ratio <= 0.05 || ratio >= 0.95) return null;
        return {
          epIndex: Number.isInteger(data.epIndex) ? data.epIndex : 0,
          epName: String(data.epName || ''),
          time: Math.floor(data.time),
          duration: Math.floor(data.duration),
          ratio,
          pct: Math.min(95, Math.max(5, Math.round(ratio * 100)))
        };
      } catch (e) {
        return null;
      }
    }

    function getLatestResumeInfo(slug) {
      if (!slug) return null;
      try {
        const raw = localStorage.getItem(getProgressKey(slug));
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !Number.isFinite(data.duration) || data.duration <= 30 || !Number.isFinite(data.time) || data.time <= 10) {
          return null;
        }
        const ratio = data.time / data.duration;
        if (ratio >= 0.95) return null;
        return {
          epIndex: Number.isInteger(data.epIndex) ? data.epIndex : 0,
          epName: String(data.epName || ''),
          time: Math.floor(data.time),
          duration: Math.floor(data.duration),
          ratio
        };
      } catch (e) {
        return null;
      }
    }
