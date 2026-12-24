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
      if (!globalAudioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) globalAudioCtx = new AudioContext();
      }
      if (globalAudioCtx && globalAudioCtx.state === 'suspended') {
        globalAudioCtx.resume().catch(()=>{});
      }
      return globalAudioCtx;
    }

    ['click', 'touchstart'].forEach(evt => {
      document.addEventListener(evt, () => { getAudioContext(); }, { once: true });
    });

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
