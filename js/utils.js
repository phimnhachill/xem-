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
      if (!str) return '';
      return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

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

    function formatImageUrl(path) {
      if (!path) return "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1200";
      if (path.startsWith('http://') || path.startsWith('https://')) return path;
      return "https://phimimg.com/" + path.replace(/^\//, '');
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


    function getMyUid() { return currentUser ? currentUser.uid : guestId; }
    function getMyName() { return currentUser ? (currentUser.displayName || currentUser.email.split('@')[0]) : `Khách #${guestId.slice(-4)}`; }
    
    function getMyAvatar() { 
      if (currentUser) {
        try {
          const localSaved = localStorage.getItem('phimnha_avatar_' + currentUser.uid);
          if (localSaved) return localSaved;
        } catch(e){}
        if (currentUser.photoURL && !currentUser.photoURL.includes('seed=Felix')) return currentUser.photoURL;
      }
      return `https://api.dicebear.com/7.x/bottts/svg?seed=${guestId}`; 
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
