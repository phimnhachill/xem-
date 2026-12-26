    let playbackLoadTimer = null;
    let nativeLoadedMetaHandler = null;
    let nativeErrorHandler = null;
    let resumeLoadedMetaHandler = null;
    let hlsNetworkRetries = 0;
    let hlsMediaRetries = 0;
    const MAX_HLS_RETRIES = 2;
    let isVideoProgressTrackingInit = false;

    const PLAYER_PREFS_KEY = 'phimnha_player_prefs';
    const PLAYBACK_RATES = [1, 1.25, 1.5, 2, 0.75];
    const PROGRESS_SAVE_INTERVAL_MS = 4000;
    let isApplyingPrefs = false;
    let prefsReleaseTimer = null;
    let lastProgressSaveAt = 0;
    let completedCurrentEp = false;
    let savedHomeScrollY = 0;
    let playerHudTimer = null;
    let seekLeftTimer = null;
    let seekRightTimer = null;

    function roundVolume(val) {
      const clamped = Math.min(1, Math.max(0, Number.isFinite(val) ? val : 1));
      return Math.round(clamped * 10) / 10;
    }

    function loadPlayerPrefs() {
      const defaults = { volume: 1, muted: false, rate: 1 };
      try {
        const raw = localStorage.getItem(PLAYER_PREFS_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return defaults;
        const vol = Number.isFinite(parsed.volume) ? roundVolume(parsed.volume) : 1;
        const rate = (Number.isFinite(parsed.rate) && parsed.rate >= 0.5 && parsed.rate <= 2.5) ? parsed.rate : 1;
        return { volume: vol, muted: Boolean(parsed.muted), rate };
      } catch (e) {
        return defaults;
      }
    }

    function updateSpeedButtonUI(rate) {
      const btn = document.getElementById('btnPlaybackRate');
      if (!btn) return;
      const r = Number.isFinite(rate) ? rate : 1;
      btn.textContent = `${r}x`;
      btn.classList.toggle('active', r !== 1);
    }

    function savePlayerPrefs(video) {
      if (isApplyingPrefs || !video) return;
      const prefs = {
        volume: roundVolume(video.volume),
        muted: Boolean(video.muted),
        rate: Number.isFinite(video.playbackRate) ? video.playbackRate : 1
      };
      updateSpeedButtonUI(prefs.rate);
      try {
        localStorage.setItem(PLAYER_PREFS_KEY, JSON.stringify(prefs));
      } catch (e) {}
    }

    function applyPlayerPrefs(video) {
      if (!video) return;
      const prefs = loadPlayerPrefs();
      isApplyingPrefs = true;
      if (prefsReleaseTimer) clearTimeout(prefsReleaseTimer);
      try {
        video.volume = prefs.volume;
        video.muted = prefs.muted;
        video.playbackRate = prefs.rate;
      } catch (e) {}
      updateSpeedButtonUI(prefs.rate);
      prefsReleaseTimer = setTimeout(() => {
        isApplyingPrefs = false;
        prefsReleaseTimer = null;
      }, 80);
    }

    function setBufferLoading(isLoading) {
      const el = document.getElementById('playerBufferSpinner');
      if (!el) return;
      el.classList.toggle('is-visible', Boolean(isLoading));
    }

    function showPlayerHud(iconClass, text) {
      const hud = document.getElementById('playerHud');
      const iconEl = document.getElementById('playerHudIcon');
      const textEl = document.getElementById('playerHudText');
      if (!hud || !iconEl || !textEl) return;
      iconEl.className = iconClass;
      textEl.textContent = text || '';
      hud.classList.remove('is-visible');
      void hud.offsetWidth;
      hud.classList.add('is-visible');
      if (playerHudTimer) clearTimeout(playerHudTimer);
      playerHudTimer = setTimeout(() => {
        hud.classList.remove('is-visible');
        playerHudTimer = null;
      }, 520);
    }

    function getCurrentEpisodeList() {
      const srv = allMovieEpisodes && allMovieEpisodes[currentServerIndex];
      return (srv && Array.isArray(srv.server_data)) ? srv.server_data : [];
    }

    function hideNextEpisodeButton() {
      const btn = document.getElementById('btnNextEpisode');
      if (btn) btn.style.display = 'none';
    }

    function updateNextEpisodeButton(video) {
      const btn = document.getElementById('btnNextEpisode');
      if (!btn) return;
      if (!currentPlayingMovie || !video || !Number.isFinite(video.duration) || video.duration <= 120) {
        btn.style.display = 'none';
        return;
      }
      const epData = getCurrentEpisodeList();
      const nextEp = epData[currentEpIndex + 1];
      if (!nextEp || !nextEp.link_m3u8) {
        btn.style.display = 'none';
        return;
      }
      const remaining = video.duration - video.currentTime;
      const ratio = video.currentTime / video.duration;
      if ((remaining <= 45 || ratio >= 0.92) && (remaining >= 0 || video.ended)) {
        const labelEl = document.getElementById('nextEpisodeLabel');
        if (labelEl) {
          labelEl.textContent = `Tập tiếp theo: ${nextEp.name || `Tập ${currentEpIndex + 2}`}`;
        }
        btn.style.display = 'inline-flex';
      } else {
        btn.style.display = 'none';
      }
    }

    function playNextEpisode(e) {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
        if (e.currentTarget && typeof e.currentTarget.blur === 'function') e.currentTarget.blur();
      }
      const epData = getCurrentEpisodeList();
      const nextIdx = currentEpIndex + 1;
      const nextEp = epData[nextIdx];
      if (!nextEp || !nextEp.link_m3u8) {
        hideNextEpisodeButton();
        return;
      }
      persistCurrentProgress(true);
      const btnEl = document.querySelector(`.btn-ep[data-ep-idx="${nextIdx}"]`);
      playEpisode(nextEp.link_m3u8, btnEl, nextIdx, 0);
      if (btnEl && typeof btnEl.scrollIntoView === 'function') {
        btnEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }

    function cyclePlaybackRate(btn) {
      if (btn && typeof btn.blur === 'function') btn.blur();
      const video = document.getElementById('videoPlayer');
      if (!video) return;
      const cur = Number.isFinite(video.playbackRate) ? video.playbackRate : 1;
      const idx = PLAYBACK_RATES.indexOf(cur);
      const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
      isApplyingPrefs = false;
      video.playbackRate = nextRate;
      savePlayerPrefs(video);
      showPlayerHud('fa-solid fa-gauge-high', `${nextRate}x`);
    }

    function syncPlayerUrl(slug, epIndex, epCount) {
      try {
        const url = new URL(window.location.href);
        if (slug) {
          url.searchParams.set('phim', slug);
          if (epCount > 1) {
            url.searchParams.set('tap', String((Number.isInteger(epIndex) ? epIndex : 0) + 1));
          } else {
            url.searchParams.delete('tap');
          }
        } else {
          url.searchParams.delete('phim');
          url.searchParams.delete('tap');
        }
        const nextUrl = url.pathname + url.search + url.hash;
        window.history.replaceState(null, '', nextUrl);
      } catch (e) {}
    }

    function copyMovieShareLink(btn) {
      if (btn && typeof btn.blur === 'function') btn.blur();
      if (!currentPlayingMovie || !currentPlayingMovie.slug) return;
      const epData = getCurrentEpisodeList();
      syncPlayerUrl(currentPlayingMovie.slug, currentEpIndex, epData.length);
      const shareUrl = window.location.href;

      const fallbackCopy = () => {
        try {
          const ta = document.createElement('textarea');
          ta.value = shareUrl;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          ta.style.pointerEvents = 'none';
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, shareUrl.length);
          const ok = document.execCommand('copy');
          document.body.removeChild(ta);
          if (ok) showToast('Đã sao chép link phim!');
          else showToast('Không thể tự sao chép, hãy copy trên thanh địa chỉ!', true);
        } catch (err) {
          showToast('Không thể tự sao chép, hãy copy trên thanh địa chỉ!', true);
        }
      };

      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(shareUrl)
          .then(() => showToast('Đã sao chép link phim!'))
          .catch(() => fallbackCopy());
      } else {
        fallbackCopy();
      }
    }

    function persistCurrentProgress(force = false) {
      if (!currentPlayingMovie || !currentPlayingMovie.slug) return;
      const video = document.getElementById('videoPlayer');
      if (!video || !Number.isFinite(video.duration) || video.duration <= 30) return;
      const curTime = video.currentTime;
      const duration = video.duration;
      if (!Number.isFinite(curTime) || curTime < 0) return;

      const ratio = curTime / duration;
      if (ratio >= 0.95) {
        if (!completedCurrentEp) {
          completedCurrentEp = true;
          clearMovieProgress(currentPlayingMovie.slug, currentEpIndex);
        }
        return;
      }
      if (completedCurrentEp) {
        if (ratio < 0.9) completedCurrentEp = false;
        else return;
      }

      const now = Date.now();
      if (!force && (now - lastProgressSaveAt < PROGRESS_SAVE_INTERVAL_MS)) return;
      if (curTime <= 10) return;

      const epData = getCurrentEpisodeList();
      const epName = (epData[currentEpIndex] && epData[currentEpIndex].name) || `Tập ${currentEpIndex + 1}`;
      saveMovieProgress(currentPlayingMovie.slug, {
        epIndex: currentEpIndex,
        epName,
        time: curTime,
        duration
      });
      lastProgressSaveAt = now;
    }

    let isDoubleTapAndShortcutsInit = false;

    function isPlayerFullscreenActive() {
      const video = document.getElementById('videoPlayer');
      return Boolean(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement ||
        (video && video.webkitDisplayingFullscreen)
      );
    }

    function syncFullscreenButtonUI() {
      const btn = document.getElementById('btnPlayerFullscreen');
      const icon = document.getElementById('playerFsIcon');
      if (!btn) return;
      const isFs = isPlayerFullscreenActive();
      btn.classList.toggle('active', isFs);
      const label = isFs ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)';
      btn.setAttribute('title', label);
      btn.setAttribute('aria-label', label);
      if (icon) {
        icon.className = isFs ? 'fa-solid fa-compress' : 'fa-solid fa-expand';
      }
    }

    function toggleFullscreenWrapper(btn) {
      if (btn && typeof btn.blur === 'function') btn.blur();
      const wrapper = document.getElementById('videoWrapper');
      const video = document.getElementById('videoPlayer');
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;

      if (fsEl) {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
        if (exitFn) {
          try {
            const ret = exitFn.call(document);
            if (ret && typeof ret.catch === 'function') ret.catch(() => {});
          } catch (e) {}
        }
        showPlayerHud('fa-solid fa-compress', 'Thoát toàn màn hình');
        return;
      }

      if (video && video.webkitDisplayingFullscreen && typeof video.webkitExitFullscreen === 'function') {
        try {
          video.webkitExitFullscreen();
          showPlayerHud('fa-solid fa-compress', 'Thoát toàn màn hình');
          return;
        } catch (e) {}
      }

      if (wrapper) {
        const reqFn = wrapper.requestFullscreen || wrapper.webkitRequestFullscreen || wrapper.mozRequestFullScreen || wrapper.msRequestFullscreen;
        if (reqFn) {
          try {
            const ret = reqFn.call(wrapper);
            if (ret && typeof ret.catch === 'function') {
              ret.catch(() => {
                if (video && typeof video.webkitEnterFullscreen === 'function') {
                  try { video.webkitEnterFullscreen(); } catch (err) {}
                }
              });
            }
            showPlayerHud('fa-solid fa-expand', 'Toàn màn hình');
            return;
          } catch (e) {}
        }
      }

      if (video && typeof video.webkitEnterFullscreen === 'function') {
        try {
          video.webkitEnterFullscreen();
          showPlayerHud('fa-solid fa-expand', 'Toàn màn hình');
        } catch (e) {}
      }
    }

    function togglePlayerFullscreen(btn) {
      toggleFullscreenWrapper(btn);
    }

    function clearPlaybackLoadTimer() {
      if (playbackLoadTimer) {
        clearTimeout(playbackLoadTimer);
        playbackLoadTimer = null;
      }
    }

    function clearNativeVideoListeners(video) {
      if (!video) return;
      if (nativeLoadedMetaHandler) {
        video.removeEventListener('loadedmetadata', nativeLoadedMetaHandler);
        nativeLoadedMetaHandler = null;
      }
      if (nativeErrorHandler) {
        video.removeEventListener('error', nativeErrorHandler);
        nativeErrorHandler = null;
      }
    }

    function clearResumeListener(video) {
      if (!video) return;
      if (resumeLoadedMetaHandler) {
        video.removeEventListener('loadedmetadata', resumeLoadedMetaHandler);
        resumeLoadedMetaHandler = null;
      }
    }

    function resetHlsRetryCounters() {
      hlsNetworkRetries = 0;
      hlsMediaRetries = 0;
    }

    function initVideoProgressTracking() {
      if (isVideoProgressTrackingInit) return;
      const video = document.getElementById('videoPlayer');
      if (!video) return;
      isVideoProgressTrackingInit = true;

      applyPlayerPrefs(video);

      video.addEventListener('loadstart', () => {
        if (currentPlayingMovie) setBufferLoading(true);
      });

      video.addEventListener('waiting', () => {
        if (currentPlayingMovie) setBufferLoading(true);
      });

      video.addEventListener('seeking', () => {
        if (currentPlayingMovie && (!video.paused || video.readyState < 3)) {
          setBufferLoading(true);
        }
      });

      video.addEventListener('loadedmetadata', () => {
        clearPlaybackLoadTimer();
        applyPlayerPrefs(video);
      });

      video.addEventListener('loadeddata', () => {
        setBufferLoading(false);
      });

      video.addEventListener('canplay', () => {
        clearPlaybackLoadTimer();
        setBufferLoading(false);
      });

      video.addEventListener('canplaythrough', () => {
        setBufferLoading(false);
      });

      video.addEventListener('playing', () => {
        clearPlaybackLoadTimer();
        resetHlsRetryCounters();
        setBufferLoading(false);
      });

      video.addEventListener('seeked', () => {
        setBufferLoading(false);
        updateNextEpisodeButton(video);
      });

      video.addEventListener('pause', () => {
        setBufferLoading(false);
        persistCurrentProgress(true);
      });

      video.addEventListener('error', () => {
        setBufferLoading(false);
      });

      video.addEventListener('volumechange', () => {
        savePlayerPrefs(video);
      });

      video.addEventListener('ratechange', () => {
        savePlayerPrefs(video);
      });

      video.addEventListener('timeupdate', () => {
        persistCurrentProgress(false);
        updateNextEpisodeButton(video);
      });

      video.addEventListener('ended', () => {
        setBufferLoading(false);
        if (currentPlayingMovie) {
          completedCurrentEp = true;
          clearMovieProgress(currentPlayingMovie.slug, currentEpIndex);
        }
        updateNextEpisodeButton(video);
      });

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) persistCurrentProgress(true);
      });

      window.addEventListener('pagehide', () => {
        persistCurrentProgress(true);
      });
    }

    function applyResumePlayback(slug, epIndex) {
      const video = document.getElementById('videoPlayer');
      clearResumeListener(video);
      let savedTimeStr = null;
      try { savedTimeStr = localStorage.getItem(getResumeKey(slug, epIndex)); } catch (e) {}
      if (!savedTimeStr) return;
      const savedSeconds = parseInt(savedTimeStr, 10);
      if (savedSeconds > 10) {
        const applyJump = () => {
          clearResumeListener(video);
          if (Number.isFinite(video.duration) && video.duration > 30 && savedSeconds / video.duration >= 0.95) {
            clearMovieProgress(slug, epIndex);
            return;
          }
          video.currentTime = savedSeconds;
          const mins = Math.floor(savedSeconds / 60);
          const secs = savedSeconds % 60;
          showToast(`⏱ Đang tiếp tục từ ${mins}:${secs < 10 ? '0' : ''}${secs}`);
        };
        if (video.readyState >= 1) {
          applyJump();
        } else {
          resumeLoadedMetaHandler = applyJump;
          video.addEventListener('loadedmetadata', resumeLoadedMetaHandler);
        }
      }
    }

    let lastTapLeft = 0;
    let lastTapRight = 0;

    function initDoubleTapAndShortcuts() {
      if (isDoubleTapAndShortcutsInit) return;
      const leftArea = document.getElementById('seekTouchLeft');
      const rightArea = document.getElementById('seekTouchRight');
      const video = document.getElementById('videoPlayer');
      if (!leftArea || !rightArea || !video) return;
      isDoubleTapAndShortcutsInit = true;

      leftArea.addEventListener('click', (e) => {
        const now = Date.now();
        if (now - lastTapLeft < 320) {
          e.preventDefault();
          video.currentTime = Math.max(0, video.currentTime - 10);
          showSeekAnim('left');
          lastTapLeft = 0;
        } else {
          lastTapLeft = now;
        }
      });

      rightArea.addEventListener('click', (e) => {
        const now = Date.now();
        if (now - lastTapRight < 320) {
          e.preventDefault();
          if (Number.isFinite(video.duration)) {
            video.currentTime = Math.min(video.duration, video.currentTime + 10);
          } else {
            video.currentTime = video.currentTime + 10;
          }
          showSeekAnim('right');
          lastTapRight = 0;
        } else {
          lastTapRight = now;
        }
      });

      // Blur nhẹ <video> sau khi click chuột để native Space không kích hoạt kép (giữ nguyên click play/pause & double-tap)
      video.addEventListener('pointerup', () => {
        setTimeout(() => {
          if (document.activeElement === video) video.blur();
        }, 0);
      });

      document.addEventListener('fullscreenchange', syncFullscreenButtonUI);
      document.addEventListener('webkitfullscreenchange', syncFullscreenButtonUI);
      video.addEventListener('webkitbeginfullscreen', syncFullscreenButtonUI);
      video.addEventListener('webkitendfullscreen', syncFullscreenButtonUI);
      syncFullscreenButtonUI();

      function isEditableFocus(el) {
        return Boolean(el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable));
      }

      window.addEventListener('keydown', (e) => {
        const modal = document.getElementById('playerModal');
        if (!modal || modal.style.display !== 'flex') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        const active = document.activeElement;
        if (isEditableFocus(active)) return;

        const key = e.key;
        const lower = key.toLowerCase();
        const isSpace = key === ' ' || e.code === 'Space';

        if (isSpace) {
          // Chặn hành vi mặc định trên <video controls> hoặc vùng không phải button điều hướng ngoài player
          const isExternalNavBtn = Boolean(active && active.tagName === 'BUTTON' && !modal.contains(active));
          if (isExternalNavBtn) return;
          e.preventDefault();
          e.stopPropagation();
          if (e.repeat) return;
          if (active === video) video.blur();
          if (video.paused) {
            video.play().catch(() => {});
            showPlayerHud('fa-solid fa-play', 'Phát');
          } else {
            video.pause();
            showPlayerHud('fa-solid fa-pause', 'Tạm dừng');
          }
          return;
        }

        if (lower === 'k') {
          e.preventDefault();
          e.stopPropagation();
          if (e.repeat) return;
          if (video.paused) {
            video.play().catch(() => {});
            showPlayerHud('fa-solid fa-play', 'Phát');
          } else {
            video.pause();
            showPlayerHud('fa-solid fa-pause', 'Tạm dừng');
          }
        } else if (key === 'ArrowRight' || lower === 'l') {
          e.preventDefault();
          e.stopPropagation();
          if (Number.isFinite(video.duration)) {
            video.currentTime = Math.min(video.duration, video.currentTime + 10);
          } else {
            video.currentTime = video.currentTime + 10;
          }
          showPlayerHud('fa-solid fa-forward', '+10s');
        } else if (key === 'ArrowLeft' || lower === 'j') {
          e.preventDefault();
          e.stopPropagation();
          video.currentTime = Math.max(0, video.currentTime - 10);
          showPlayerHud('fa-solid fa-backward', '-10s');
        } else if (key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          if (video.muted) video.muted = false;
          const nextVol = roundVolume(video.volume + 0.1);
          video.volume = nextVol;
          showPlayerHud('fa-solid fa-volume-high', `${Math.round(nextVol * 100)}%`);
        } else if (key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          const nextVol = roundVolume(video.volume - 0.1);
          video.volume = nextVol;
          showPlayerHud(nextVol === 0 ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-low', `${Math.round(nextVol * 100)}%`);
        } else if (lower === 'm') {
          e.preventDefault();
          e.stopPropagation();
          if (e.repeat) return;
          video.muted = !video.muted;
          if (video.muted) {
            showPlayerHud('fa-solid fa-volume-xmark', 'Tắt tiếng');
          } else {
            showPlayerHud('fa-solid fa-volume-high', `${Math.round(roundVolume(video.volume) * 100)}%`);
          }
        } else if (lower === 'f') {
          e.preventDefault();
          e.stopPropagation();
          if (e.repeat) return;
          toggleFullscreenWrapper();
        }
      }, { capture: true });

      window.addEventListener('keyup', (e) => {
        const modal = document.getElementById('playerModal');
        if (!modal || modal.style.display !== 'flex') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const isSpace = e.key === ' ' || e.code === 'Space';
        if (!isSpace) return;

        const active = document.activeElement;
        if (isEditableFocus(active)) return;
        const isNonVideoButton = Boolean(active && active.tagName === 'BUTTON' && active !== video && !modal.contains(active));
        if (isNonVideoButton) return;

        e.preventDefault();
        e.stopPropagation();
      }, { capture: true });
    }

    function showSeekAnim(direction) {
      const isLeft = direction === 'left';
      const ind = document.getElementById(isLeft ? 'seekIndicatorLeft' : 'seekIndicatorRight');
      if (!ind) return;
      ind.style.display = 'flex';
      if (isLeft) {
        if (seekLeftTimer) clearTimeout(seekLeftTimer);
        seekLeftTimer = setTimeout(() => { ind.style.display = 'none'; seekLeftTimer = null; }, 500);
      } else {
        if (seekRightTimer) clearTimeout(seekRightTimer);
        seekRightTimer = setTimeout(() => { ind.style.display = 'none'; seekRightTimer = null; }, 500);
      }
    }

    // ========================================================
    // TRÌNH PHÁT VIDEO & SERVERS
    // ========================================================
    function parseServerBadge(serverName) {
      const nameLower = serverName.toLowerCase();
      if (nameLower.includes('thuyết minh') || nameLower.includes('thuyet minh')) {
        return { text: '🎙️ Thuyết Minh', type: 'tm' };
      }
      if (nameLower.includes('lồng tiếng') || nameLower.includes('long tieng')) {
        return { text: '🗣️ Lồng Tiếng', type: 'lt' };
      }
      if (nameLower.includes('vietsub') || nameLower.includes('phụ đề') || nameLower.includes('phu de')) {
        return { text: '📝 Phụ Đề / Vietsub', type: 'sub' };
      }
      return { text: `📡 ${serverName}`, type: 'sub' };
    }

    async function openPlayer(slug, initialEpIndex = null) {
      const modal = document.getElementById('playerModal');
      if (modal && modal.style.display !== 'flex') {
        savedHomeScrollY = window.scrollY || window.pageYOffset || 0;
      } else {
        persistCurrentProgress(true);
      }

      try {
        const res = await fetch(`https://phimapi.com/phim/${slug}`);
        const data = await res.json();
        if (data.status) {
          const m = data.movie;
          currentPlayingMovie = m;
          allMovieEpisodes = data.episodes || [];

          document.getElementById('playerMovieTitle').innerText = m.name;
          document.getElementById('metaTitle').innerText = m.name;
          document.getElementById('metaYear').innerText = m.year || 2026;
          
          const parsedDoc = new DOMParser().parseFromString(String(m.content || ''), 'text/html');
          document.getElementById('metaDesc').innerText = (parsedDoc.body && parsedDoc.body.textContent) ? parsedDoc.body.textContent : "";
          document.getElementById('metaDirector').innerText = m.director && m.director[0] ? m.director.join(", ") : 'Đang cập nhật';
          const actorEl = document.getElementById('metaActor');
          const actorText = m.actor && m.actor[0] ? m.actor.join(", ") : 'Đang cập nhật';
          actorEl.innerText = actorText;
          actorEl.classList.remove('is-expanded');
          const castToggleBtn = document.getElementById('btnToggleCast');
          if (castToggleBtn) {
            castToggleBtn.textContent = 'Xem thêm';
            castToggleBtn.style.display = 'none';
          }
          
          const userPref = localStorage.getItem('phimnha_audio_pref') || 'tm';
          currentServerIndex = 0;
          if (userPref === 'tm') {
            const foundTmIdx = allMovieEpisodes.findIndex(s => {
              const n = s.server_name.toLowerCase();
              return n.includes('thuyết minh') || n.includes('thuyet minh') || n.includes('lồng tiếng');
            });
            if (foundTmIdx !== -1) currentServerIndex = foundTmIdx;
          }

          const currentServer = allMovieEpisodes[currentServerIndex];
          const epData = (currentServer && Array.isArray(currentServer.server_data)) ? currentServer.server_data : [];
          let targetEpIndex = 0;
          if (initialEpIndex !== null && initialEpIndex !== undefined && Number.isFinite(Number(initialEpIndex))) {
            targetEpIndex = Math.max(0, Math.min(Math.max(0, epData.length - 1), Math.floor(Number(initialEpIndex))));
          } else {
            const savedInfo = (typeof getLatestResumeInfo === 'function') ? getLatestResumeInfo(m.slug) : null;
            if (savedInfo && Number.isInteger(savedInfo.epIndex) && savedInfo.epIndex >= 0 && savedInfo.epIndex < epData.length) {
              targetEpIndex = savedInfo.epIndex;
            }
          }
          currentEpIndex = targetEpIndex;

          renderServerButtons();
          renderEpisodesList();
          updateSpeedButtonUI(loadPlayerPrefs().rate);

          const startEp = epData[currentEpIndex] || epData[0];
          const startIdx = epData[currentEpIndex] ? currentEpIndex : 0;
          const activeEpBtn = document.querySelector(`.btn-ep[data-ep-idx="${startIdx}"]`) || document.querySelector('.btn-ep');
          if (startEp && startEp.link_m3u8) {
            playEpisode(startEp.link_m3u8, activeEpBtn, startIdx);
          } else {
            setBufferLoading(false);
            hideNextEpisodeButton();
            syncPlayerUrl(m.slug, 0, epData.length);
            showToast("Phim hiện chưa có nguồn phát!", true);
          }
          
          initRelatedFilmstrip(m);
          
          checkFavoriteStatus(); 
          saveToHistory(m); 
          loadComments(m.slug);
          updateOnlinePresence();

          if (modal) {
            modal.style.display = 'flex';
            modal.scrollTo(0, 0);
          }
          requestAnimationFrame(syncCastToggleVisibility);
        }
      } catch (err) { showToast("Lỗi tải phim!", true); }
    }

    let isServerListDelegationBound = false;
    let isEpisodesListDelegationBound = false;

    function renderServerButtons() {
      const serverWrap = document.getElementById('serverList');
      if (!serverWrap) return;

      if (!isServerListDelegationBound) {
        isServerListDelegationBound = true;
        serverWrap.addEventListener('click', (e) => {
          const btn = e.target.closest('.btn-server[data-server-idx]');
          if (!btn) return;
          btn.blur();
          const idx = parseInt(btn.dataset.serverIdx, 10);
          if (!isNaN(idx)) switchServer(idx);
        });
      }

      if (!allMovieEpisodes || allMovieEpisodes.length <= 1) {
        const badge = allMovieEpisodes[0] ? parseServerBadge(allMovieEpisodes[0].server_name || '') : { text: 'Bản Chuẩn', type: 'sub' };
        serverWrap.innerHTML = `<button type="button" class="btn-server active ${escapeHtml(badge.type)}">${escapeHtml(badge.text)}</button>`;
        return;
      }

      serverWrap.innerHTML = allMovieEpisodes.map((s, idx) => {
        const badge = parseServerBadge(s.server_name || '');
        return `
          <button type="button" class="btn-server ${idx === currentServerIndex ? `active ${escapeHtml(badge.type)}` : ''}" data-server-idx="${idx}">
            ${escapeHtml(badge.text)}
          </button>
        `;
      }).join('');
    }

    function renderEpisodesList() {
      const epWrap = document.getElementById('episodesList');
      if (!epWrap) return;

      if (!isEpisodesListDelegationBound) {
        isEpisodesListDelegationBound = true;
        epWrap.addEventListener('click', (e) => {
          const btn = e.target.closest('.btn-ep[data-ep-idx]');
          if (!btn) return;
          btn.blur();
          const idx = parseInt(btn.dataset.epIdx, 10);
          const currentServer = allMovieEpisodes && allMovieEpisodes[currentServerIndex];
          const epData = (currentServer && Array.isArray(currentServer.server_data)) ? currentServer.server_data : [];
          const ep = epData[idx];
          if (ep) onEpisodeClick(ep.link_m3u8, btn, idx);
        });
      }

      const currentServer = allMovieEpisodes && allMovieEpisodes[currentServerIndex];
      const epData = (currentServer && Array.isArray(currentServer.server_data)) ? currentServer.server_data : [];
      epWrap.innerHTML = epData.map((ep, idx) => `
        <button type="button" class="btn-ep ${idx === currentEpIndex ? 'active' : ''}" data-ep-idx="${idx}">
          ${escapeHtml(ep.name || `Tập ${idx + 1}`)}
        </button>
      `).join('');
    }

    function onEpisodeClick(m3u8Url, btnElement, epIndex) {
      persistCurrentProgress(true);
      playEpisode(m3u8Url, btnElement, epIndex, null);
    }

    function switchServer(serverIdx) {
      if (serverIdx === currentServerIndex) return;
      if (!allMovieEpisodes || !allMovieEpisodes[serverIdx]) return;
      persistCurrentProgress(true);
      currentServerIndex = serverIdx;
      
      const badge = parseServerBadge(allMovieEpisodes[serverIdx].server_name);
      try {
        if (badge.type === 'tm' || badge.type === 'lt') localStorage.setItem('phimnha_audio_pref', 'tm');
        else localStorage.setItem('phimnha_audio_pref', 'sub');
      } catch (e) {}

      renderServerButtons();
      renderEpisodesList();

      const epData = Array.isArray(allMovieEpisodes[currentServerIndex].server_data)
        ? allMovieEpisodes[currentServerIndex].server_data
        : [];
      const targetEp = epData[currentEpIndex] || epData[0];
      if (!targetEp || !targetEp.link_m3u8) {
        showToast("Máy chủ này chưa có nguồn phát!", true);
        return;
      }

      const video = document.getElementById('videoPlayer');
      const curTime = (!isNaN(video.currentTime) && video.currentTime > 0) ? video.currentTime : 0;
      const actualEpIndex = epData[currentEpIndex] ? currentEpIndex : 0;
      
      playEpisode(targetEp.link_m3u8, document.querySelectorAll('.btn-ep')[actualEpIndex], actualEpIndex, curTime);
      showToast(`Đã chuyển sang: ${badge.text}`);
    }

    function playEpisode(m3u8Url, btnElement, epIndex = 0, seekTo = null) {
      currentEpIndex = epIndex;
      completedCurrentEp = false;
      lastProgressSaveAt = 0;
      hideNextEpisodeButton();
      if (currentPlayingMovie && currentPlayingMovie.slug) {
        syncPlayerUrl(currentPlayingMovie.slug, epIndex, getCurrentEpisodeList().length);
      }
      if (btnElement) { 
        document.querySelectorAll('.btn-ep').forEach(b => b.classList.remove('active')); 
        btnElement.classList.add('active'); 
      }
      const video = document.getElementById('videoPlayer');

      clearPlaybackLoadTimer();
      clearNativeVideoListeners(video);
      clearResumeListener(video);
      resetHlsRetryCounters();
      if (hlsInstance) {
        hlsInstance.destroy();
        hlsInstance = null;
      }

      const safeM3u8Url = sanitizeVideoUrl(m3u8Url);
      if (!safeM3u8Url) {
        setBufferLoading(false);
        if (video) {
          video.pause();
          video.removeAttribute('src');
          video.load();
        }
        showToast("Không tìm thấy đường dẫn phát hợp lệ cho tập này!", true);
        return;
      }

      setBufferLoading(true);

      playbackLoadTimer = setTimeout(() => {
        if (!video.duration || isNaN(video.duration)) {
          showToast("Video tải quá lâu, vui lòng tải lại hoặc đổi máy chủ khác!", true);
        }
      }, 11000);
      
      if (Hls.isSupported()) {
        hlsInstance = new Hls(); 
        hlsInstance.loadSource(safeM3u8Url); 
        hlsInstance.attachMedia(video); 
        hlsInstance.on(Hls.Events.MANIFEST_PARSED, function() {
          applyPlayerPrefs(video);
          video.play().catch(() => {});
          if (seekTo !== null && seekTo > 0) {
            video.currentTime = seekTo;
          } else if (seekTo === null && currentPlayingMovie) {
            applyResumePlayback(currentPlayingMovie.slug, currentEpIndex);
          }
        });
        hlsInstance.on(Hls.Events.ERROR, function(event, data) {
          if (!data || !data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR && hlsNetworkRetries < MAX_HLS_RETRIES) {
            hlsNetworkRetries++;
            hlsInstance.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR && hlsMediaRetries < MAX_HLS_RETRIES) {
            hlsMediaRetries++;
            hlsInstance.recoverMediaError();
          } else {
            clearPlaybackLoadTimer();
            setBufferLoading(false);
            if (hlsInstance) {
              hlsInstance.destroy();
              hlsInstance = null;
            }
            showToast("Không thể phát video! Vui lòng đổi máy chủ hoặc tải lại.", true);
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        nativeLoadedMetaHandler = function() {
          clearPlaybackLoadTimer();
          if (nativeLoadedMetaHandler) {
            video.removeEventListener('loadedmetadata', nativeLoadedMetaHandler);
            nativeLoadedMetaHandler = null;
          }
          applyPlayerPrefs(video);
          video.play().catch(() => {});
          if (seekTo !== null && seekTo > 0) {
            video.currentTime = seekTo;
          } else if (seekTo === null && currentPlayingMovie) {
            applyResumePlayback(currentPlayingMovie.slug, currentEpIndex);
          }
        };
        nativeErrorHandler = function() {
          clearPlaybackLoadTimer();
          setBufferLoading(false);
          showToast("Không thể phát video trên Safari! Vui lòng đổi máy chủ hoặc tải lại.", true);
        };
        video.addEventListener('loadedmetadata', nativeLoadedMetaHandler);
        video.addEventListener('error', nativeErrorHandler);
        video.src = safeM3u8Url;
      } else {
        clearPlaybackLoadTimer();
        setBufferLoading(false);
        showToast("Trình duyệt không hỗ trợ định dạng video HLS!", true);
      }
    }

    function closePlayerModal() { 
      persistCurrentProgress(true);
      setBufferLoading(false);
      hideNextEpisodeButton();
      syncPlayerUrl(null);
      const modal = document.getElementById('playerModal');
      if (modal) modal.style.display = 'none';
      const video = document.getElementById('videoPlayer');
      clearPlaybackLoadTimer();
      resetHlsRetryCounters();
      if (video) {
        clearNativeVideoListeners(video);
        clearResumeListener(video);
        video.pause();
      }
      if (hlsInstance) {
        hlsInstance.destroy();
        hlsInstance = null;
      }
      if (video) {
        video.removeAttribute('src');
        video.load();
      }
      if (unsubscribeComments) unsubscribeComments();
      teardownRelatedFilmstrip();
      currentPlayingMovie = null;
      completedCurrentEp = false;
      updateOnlinePresence();
      const restoreY = savedHomeScrollY;
      requestAnimationFrame(() => {
        window.scrollTo({ top: restoreY, behavior: 'instant' });
      });
    }

    let isCinemaMode = false;
    function toggleCinemaMode() { 
      isCinemaMode = !isCinemaMode; 
      const modal = document.getElementById('playerModal'); 
      if (isCinemaMode) { 
        modal.classList.add('cinema-mode-active'); 
        showToast("Đã bật Rạp Chiếu!"); 
      } else { 
        modal.classList.remove('cinema-mode-active'); 
      } 
    }

    function syncCastToggleVisibility() {
      const actorEl = document.getElementById('metaActor');
      const btn = document.getElementById('btnToggleCast');
      if (!actorEl || !btn) return;
      if (actorEl.classList.contains('is-expanded')) {
        btn.style.display = 'inline-block';
        return;
      }
      btn.style.display = (actorEl.scrollHeight - actorEl.clientHeight > 3) ? 'inline-block' : 'none';
    }

    function toggleCastExpand() {
      const actorEl = document.getElementById('metaActor');
      const btn = document.getElementById('btnToggleCast');
      if (!actorEl || !btn) return;
      const expanded = actorEl.classList.toggle('is-expanded');
      btn.textContent = expanded ? 'Thu gọn' : 'Xem thêm';
    }

    // ========================================================
    // DẢI PHIM 35MM VÔ HẠN (HORIZONTAL INFINITE PAGINATION)
    // ========================================================
    const RELATED_MAX_ITEMS = 120;
    const RELATED_BATCH_LIMIT = 16;
    const RELATED_MAX_EMPTY_STREAK = 3;
    const RELATED_PREFETCH_PX = 360;

    let currentWatchSessionId = 0;
    let relatedFeedState = null;
    let relatedObserver = null;
    let isRelatedScrollBound = false;
    let relatedScrollThrottleTimer = null;

    function buildRelatedSourceQueue(movie) {
      const queue = [];
      const seenKeys = new Set();
      const pushSource = (key, buildUrl) => {
        if (!key || seenKeys.has(key)) return;
        seenKeys.add(key);
        queue.push({ key, buildUrl });
      };

      if (movie && Array.isArray(movie.category)) {
        const primaryCat = movie.category.find(c => c && c.slug);
        if (primaryCat) {
          const slug = encodeURIComponent(primaryCat.slug);
          pushSource(`cat:${primaryCat.slug}`, (page) => `https://phimapi.com/v1/api/the-loai/${slug}?page=${page}&limit=${RELATED_BATCH_LIMIT}`);
        }
      }

      if (movie && Array.isArray(movie.country)) {
        const primaryCountry = movie.country.find(c => c && c.slug);
        if (primaryCountry) {
          const slug = encodeURIComponent(primaryCountry.slug);
          pushSource(`country:${primaryCountry.slug}`, (page) => `https://phimapi.com/v1/api/quoc-gia/${slug}?page=${page}&limit=${RELATED_BATCH_LIMIT}`);
        }
      }

      const typeMap = { single: 'phim-le', series: 'phim-bo', hoathinh: 'hoat-hinh' };
      const listSlug = movie && movie.type ? typeMap[movie.type] : '';
      if (listSlug) {
        pushSource(`type:${listSlug}`, (page) => `https://phimapi.com/v1/api/danh-sach/${listSlug}?page=${page}&limit=${RELATED_BATCH_LIMIT}`);
      }

      // Nguồn dự phòng ổn định: phim mới cập nhật (giống fetchMovies trong ui-home.js)
      pushSource('fallback:latest', (page) => `https://phimapi.com/danh-sach/phim-moi-cap-nhat?page=${page}`);
      return queue;
    }

    function teardownRelatedFilmstrip() {
      currentWatchSessionId++;
      if (relatedFeedState && relatedFeedState.abortController) {
        try { relatedFeedState.abortController.abort(); } catch (e) {}
      }
      if (relatedObserver) {
        relatedObserver.disconnect();
        relatedObserver = null;
      }
      if (relatedScrollThrottleTimer) {
        clearTimeout(relatedScrollThrottleTimer);
        relatedScrollThrottleTimer = null;
      }
      relatedFeedState = null;
    }

    function createRelatedCardElement(m) {
      const safeSlug = String(m.slug || '');
      const safeName = String(m.name || 'Không rõ tên');
      const safeMeta = String(m.year || 2026);
      const safeEp = String(m.episode_current || '');
      const imgUrl = formatImageUrl(m.poster_url || m.thumb_url);

      const article = document.createElement('article');
      article.className = 'movie-card';
      article.dataset.slug = safeSlug;

      const posterWrap = document.createElement('div');
      posterWrap.className = 'movie-poster-wrap';

      const img = document.createElement('img');
      img.className = 'img-fade';
      img.src = imgUrl;
      img.alt = safeName;
      img.loading = 'lazy';
      img.decoding = 'async';
      if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
      posterWrap.appendChild(img);

      if (safeEp) {
        const badge = document.createElement('span');
        badge.className = 'badge-episode';
        badge.textContent = safeEp;
        posterWrap.appendChild(badge);
      }

      const info = document.createElement('div');
      info.className = 'movie-info';

      const nameEl = document.createElement('div');
      nameEl.className = 'movie-name';
      nameEl.textContent = safeName;

      const metaEl = document.createElement('div');
      metaEl.className = 'movie-meta';
      metaEl.textContent = safeMeta;

      info.appendChild(nameEl);
      info.appendChild(metaEl);
      article.appendChild(posterWrap);
      article.appendChild(info);
      return article;
    }

    function clearRelatedTransientNodes(track) {
      if (!track) return;
      track.querySelectorAll('.filmstrip-skeleton-card, .filmstrip-retry-card, .filmstrip-end-card').forEach(el => el.remove());
    }

    function appendRelatedSkeletons(track, count = 3) {
      if (!track) return;
      const sentinel = track.querySelector('.filmstrip-sentinel');
      const frag = document.createDocumentFragment();
      for (let i = 0; i < count; i++) {
        const skel = document.createElement('div');
        skel.className = 'filmstrip-skeleton-card';
        skel.setAttribute('aria-hidden', 'true');
        skel.innerHTML = '<div class="filmstrip-skel-poster"></div><div class="filmstrip-skel-line"></div><div class="filmstrip-skel-line is-short"></div>';
        frag.appendChild(skel);
      }
      if (sentinel) track.insertBefore(frag, sentinel);
      else track.appendChild(frag);
    }

    function appendRelatedRetryTile(track) {
      if (!track || track.querySelector('.filmstrip-retry-card')) return;
      const sentinel = track.querySelector('.filmstrip-sentinel');
      const card = document.createElement('div');
      card.className = 'filmstrip-retry-card';
      card.innerHTML = `
        <span class="filmstrip-status-label">Mất kết nối tạm thời</span>
        <button type="button" class="filmstrip-status-btn" onclick="retryRelatedBatch()">Thử tải thêm</button>
      `;
      if (sentinel) track.insertBefore(card, sentinel);
      else track.appendChild(card);
    }

    function appendRelatedEndTile(track) {
      if (!track || track.querySelector('.filmstrip-end-card')) return;
      const sentinel = track.querySelector('.filmstrip-sentinel');
      const card = document.createElement('div');
      card.className = 'filmstrip-end-card';
      card.innerHTML = `
        <span class="filmstrip-status-label">Hết suất chiếu</span>
        <button type="button" class="filmstrip-status-btn" onclick="openFullCatalogFromPlayer()">Xem kho phim</button>
      `;
      if (sentinel) track.insertBefore(card, sentinel);
      else track.appendChild(card);
    }

    function openFullCatalogFromPlayer() {
      closePlayerModal();
      const sec = document.getElementById('moviesSection');
      if (sec) sec.scrollIntoView({ behavior: 'smooth' });
    }

    function updateRelatedNavButtons() {
      const track = document.getElementById('relatedMoviesGrid');
      const prevBtn = document.getElementById('btnRelatedPrev');
      const nextBtn = document.getElementById('btnRelatedNext');
      if (!track) return;

      if (prevBtn) {
        prevBtn.disabled = track.scrollLeft <= 2;
      }
      if (nextBtn) {
        const canScrollRight = (track.scrollLeft + track.clientWidth) < (track.scrollWidth - 4);
        const canLoadMore = Boolean(relatedFeedState && relatedFeedState.hasMore);
        nextBtn.disabled = !(canScrollRight || canLoadMore);
      }
    }

    function checkRelatedNearEndAndLoad() {
      const track = document.getElementById('relatedMoviesGrid');
      if (!track || !relatedFeedState) return;
      if (relatedFeedState.isLoading || !relatedFeedState.hasMore || relatedFeedState.hadError) return;
      if (track.scrollLeft + track.clientWidth >= track.scrollWidth - RELATED_PREFETCH_PX) {
        loadNextRelatedBatch();
      }
    }

    function bindRelatedTrackScroll(track) {
      if (!track || isRelatedScrollBound) return;
      isRelatedScrollBound = true;
      track.addEventListener('scroll', () => {
        updateRelatedNavButtons();
        if (relatedScrollThrottleTimer) return;
        relatedScrollThrottleTimer = setTimeout(() => {
          relatedScrollThrottleTimer = null;
          checkRelatedNearEndAndLoad();
        }, 120);
      }, { passive: true });
    }

    function initRelatedFilmstrip(movie) {
      teardownRelatedFilmstrip();
      const track = document.getElementById('relatedMoviesGrid');
      if (!track) return;

      const sessionId = currentWatchSessionId;
      relatedFeedState = {
        sessionId,
        seenSlugs: new Set(movie && movie.slug ? [movie.slug] : []),
        sourceQueue: buildRelatedSourceQueue(movie),
        sourceIndex: 0,
        page: 1,
        isLoading: false,
        hasMore: true,
        loadedCount: 0,
        maxItems: RELATED_MAX_ITEMS,
        emptyStreak: 0,
        hadError: false,
        abortController: null
      };

      track.innerHTML = '';
      track.scrollLeft = 0;

      const sentinel = document.createElement('div');
      sentinel.className = 'filmstrip-sentinel';
      sentinel.setAttribute('aria-hidden', 'true');
      track.appendChild(sentinel);

      bindRelatedTrackScroll(track);

      if ('IntersectionObserver' in window) {
        relatedObserver = new IntersectionObserver((entries) => {
          if (!entries.some(e => e.isIntersecting)) return;
          if (!relatedFeedState || relatedFeedState.sessionId !== currentWatchSessionId) return;
          if (!relatedFeedState.isLoading && relatedFeedState.hasMore && !relatedFeedState.hadError) {
            loadNextRelatedBatch();
          }
        }, {
          root: track,
          rootMargin: '0px 320px 0px 0px',
          threshold: 0.01
        });
        relatedObserver.observe(sentinel);
      }

      updateRelatedNavButtons();
      loadNextRelatedBatch();
    }

    function extractRelatedItemsFromPayload(data) {
      if (typeof extractApiItems === 'function') return extractApiItems(data);
      if (!data) return [];
      if (data.data && Array.isArray(data.data.items)) return data.data.items;
      if (Array.isArray(data.items)) return data.items;
      return [];
    }

    function extractTotalPagesFromPayload(data) {
      const pag = (data && data.data && data.data.params && data.data.params.pagination)
        || (data && data.pagination)
        || null;
      if (!pag) return 0;
      if (pag.totalPages) return Number(pag.totalPages) || 0;
      if (pag.totalItems && pag.totalItemsPerPage) {
        return Math.ceil(Number(pag.totalItems) / Number(pag.totalItemsPerPage)) || 0;
      }
      return 0;
    }

    async function loadNextRelatedBatch() {
      const state = relatedFeedState;
      const track = document.getElementById('relatedMoviesGrid');
      if (!state || !track) return;
      if (state.isLoading || !state.hasMore || state.hadError) return;
      if (state.loadedCount >= state.maxItems || state.sourceIndex >= state.sourceQueue.length) {
        state.hasMore = false;
        clearRelatedTransientNodes(track);
        appendRelatedEndTile(track);
        updateRelatedNavButtons();
        return;
      }

      state.isLoading = true;
      clearRelatedTransientNodes(track);
      appendRelatedSkeletons(track, state.loadedCount === 0 ? 4 : 3);
      updateRelatedNavButtons();

      const sessionId = state.sessionId;
      let appendedNow = 0;

      try {
        while (
          state.sessionId === currentWatchSessionId &&
          state.sourceIndex < state.sourceQueue.length &&
          state.loadedCount < state.maxItems &&
          appendedNow === 0
        ) {
          const src = state.sourceQueue[state.sourceIndex];
          const url = src.buildUrl(state.page);
          const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
          state.abortController = controller;

          const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
          if (state.sessionId !== currentWatchSessionId) return;
          if (!res.ok) throw new Error(`HTTP ${res.status}`);

          const data = await res.json();
          if (state.sessionId !== currentWatchSessionId) return;

          const rawItems = extractRelatedItemsFromPayload(data);
          const totalPages = extractTotalPagesFromPayload(data);

          const uniqueNew = [];
          for (const item of rawItems) {
            if (!item || !item.slug || state.seenSlugs.has(item.slug)) continue;
            if (state.loadedCount + uniqueNew.length >= state.maxItems) break;
            state.seenSlugs.add(item.slug);
            uniqueNew.push(item);
          }

          const reachedEndOfSource = rawItems.length === 0 || (totalPages > 0 && state.page >= totalPages);
          if (reachedEndOfSource) {
            state.sourceIndex++;
            state.page = 1;
          } else {
            state.page++;
          }

          if (uniqueNew.length > 0) {
            state.emptyStreak = 0;
            const sentinel = track.querySelector('.filmstrip-sentinel');
            clearRelatedTransientNodes(track);
            const frag = document.createDocumentFragment();
            uniqueNew.forEach(item => frag.appendChild(createRelatedCardElement(item)));
            if (sentinel) track.insertBefore(frag, sentinel);
            else track.appendChild(frag);
            state.loadedCount += uniqueNew.length;
            appendedNow = uniqueNew.length;
          } else {
            state.emptyStreak++;
            if (state.emptyStreak >= 2 && !reachedEndOfSource) {
              // Tránh lặp nhiều trang toàn phim trùng trên 1 nguồn -> chuyển sang nguồn kế tiếp
              state.sourceIndex++;
              state.page = 1;
            }
            if (state.emptyStreak >= RELATED_MAX_EMPTY_STREAK) {
              state.hasMore = false;
              break;
            }
          }
        }

        if (state.sessionId !== currentWatchSessionId) return;

        if (state.loadedCount >= state.maxItems || state.sourceIndex >= state.sourceQueue.length) {
          state.hasMore = false;
        }
        clearRelatedTransientNodes(track);
        if (!state.hasMore) {
          appendRelatedEndTile(track);
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (state.sessionId !== currentWatchSessionId) return;

        clearRelatedTransientNodes(track);
        // Nếu lô đầu lỗi mạng hoàn toàn, fallback nhẹ từ allMoviesCache sẵn có (không clone lặp) + nút thử lại
        if (state.loadedCount === 0 && Array.isArray(allMoviesCache) && allMoviesCache.length > 0) {
          const fallbackItems = [];
          for (const item of allMoviesCache) {
            if (!item || !item.slug || state.seenSlugs.has(item.slug)) continue;
            state.seenSlugs.add(item.slug);
            fallbackItems.push(item);
            if (fallbackItems.length >= 12) break;
          }
          if (fallbackItems.length > 0) {
            const sentinel = track.querySelector('.filmstrip-sentinel');
            const frag = document.createDocumentFragment();
            fallbackItems.forEach(item => frag.appendChild(createRelatedCardElement(item)));
            if (sentinel) track.insertBefore(frag, sentinel);
            else track.appendChild(frag);
            state.loadedCount += fallbackItems.length;
          }
        }
        state.hadError = true;
        appendRelatedRetryTile(track);
      } finally {
        if (state && state.sessionId === currentWatchSessionId) {
          state.isLoading = false;
          state.abortController = null;
          updateRelatedNavButtons();
        }
      }
    }

    function retryRelatedBatch() {
      if (!relatedFeedState) return;
      relatedFeedState.hadError = false;
      relatedFeedState.emptyStreak = 0;
      loadNextRelatedBatch();
    }

    function scrollRelatedStrip(dir) {
      const track = document.getElementById('relatedMoviesGrid');
      if (!track) return;
      const step = Math.max(260, Math.floor(track.clientWidth * 0.72));
      track.scrollBy({ left: dir * step, behavior: 'smooth' });
      if (dir > 0) {
        const projectedRight = track.scrollLeft + step + track.clientWidth;
        if (projectedRight >= track.scrollWidth - RELATED_PREFETCH_PX) {
          loadNextRelatedBatch();
        }
      }
      setTimeout(updateRelatedNavButtons, 260);
    }

    function triggerTrollQuality(val) {
      if (val === '4k') showToast("🛸 Đã kết nối NASA: Lên chuẩn 4K!"); 
      else if (val === '8k') showToast("🚀 Tín hiệu Sao Hỏa: 8K Siêu Nét!"); 
      else if (val === '144p') showToast("🍚 Chế độ Nồi Cơm Điện!"); 
      else showToast("✨ 1080p FHD: Siêu mượt!");
    }
    function triggerTrollLatency(val) {
      if (val === 'mars') alert("🪐 CẢNH BÁO: Tín hiệu bay qua vành đai thiên thạch. Chờ 14 phút 36 giây nhé!"); 
      else if (val === 'moon') showToast("🌕 Ping Mặt Trăng: 1.28 giây."); 
      else showToast("🌍 Ping Trái Đất: 0.01ms");
    }
