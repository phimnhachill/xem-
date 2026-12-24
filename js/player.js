    let playbackLoadTimer = null;
    let nativeLoadedMetaHandler = null;
    let nativeErrorHandler = null;
    let resumeLoadedMetaHandler = null;
    let hlsNetworkRetries = 0;
    let hlsMediaRetries = 0;
    const MAX_HLS_RETRIES = 2;
    let isVideoProgressTrackingInit = false;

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

      video.addEventListener('loadedmetadata', () => {
        clearPlaybackLoadTimer();
      });

      video.addEventListener('canplay', () => {
        clearPlaybackLoadTimer();
      });

      video.addEventListener('playing', () => {
        clearPlaybackLoadTimer();
        resetHlsRetryCounters();
      });

      video.addEventListener('timeupdate', () => {
        if (!currentPlayingMovie || !video.duration || video.duration <= 30) return;

        if (video.currentTime > 10 && (video.duration - video.currentTime > 15)) {
          localStorage.setItem(getResumeKey(currentPlayingMovie.slug, currentEpIndex), Math.floor(video.currentTime).toString());
        }
      });

      video.addEventListener('ended', () => {
        if (currentPlayingMovie) {
          localStorage.removeItem(getResumeKey(currentPlayingMovie.slug, currentEpIndex));
        }
      });
    }

    function applyResumePlayback(slug, epIndex) {
      const video = document.getElementById('videoPlayer');
      clearResumeListener(video);
      const savedTimeStr = localStorage.getItem(getResumeKey(slug, epIndex));
      if (!savedTimeStr) return;
      const savedSeconds = parseInt(savedTimeStr);
      if (savedSeconds > 10) {
        resumeLoadedMetaHandler = () => {
          clearResumeListener(video);
          video.currentTime = savedSeconds;
          const mins = Math.floor(savedSeconds / 60);
          const secs = savedSeconds % 60;
          showToast(`⏱ Đang tiếp tục từ ${mins}:${secs < 10 ? '0' : ''}${secs}`);
        };
        video.addEventListener('loadedmetadata', resumeLoadedMetaHandler);
      }
    }

    let lastTapLeft = 0;
    let lastTapRight = 0;

    function initDoubleTapAndShortcuts() {
      const leftArea = document.getElementById('seekTouchLeft');
      const rightArea = document.getElementById('seekTouchRight');
      const video = document.getElementById('videoPlayer');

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
          video.currentTime = Math.min(video.duration, video.currentTime + 10);
          showSeekAnim('right');
          lastTapRight = 0;
        } else {
          lastTapRight = now;
        }
      });

      window.addEventListener('keydown', (e) => {
        if (document.getElementById('playerModal').style.display !== 'flex') return;
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

        if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'l') {
          video.currentTime = Math.min(video.duration, video.currentTime + 10);
          showSeekAnim('right');
        } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'j') {
          video.currentTime = Math.max(0, video.currentTime - 10);
          showSeekAnim('left');
        } else if (e.key === ' ' || e.key.toLowerCase() === 'k') {
          e.preventDefault();
          video.paused ? video.play() : video.pause();
        }
      });
    }

    function showSeekAnim(direction) {
      const ind = document.getElementById(direction === 'left' ? 'seekIndicatorLeft' : 'seekIndicatorRight');
      ind.style.display = 'flex';
      setTimeout(() => { ind.style.display = 'none'; }, 500);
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

    async function openPlayer(slug) {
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

          renderServerButtons();
          renderEpisodesList();

          const currentServer = allMovieEpisodes[currentServerIndex];
          const epData = (currentServer && Array.isArray(currentServer.server_data)) ? currentServer.server_data : [];
          currentEpIndex = 0;
          if (epData[0] && epData[0].link_m3u8) {
            playEpisode(epData[0].link_m3u8, document.querySelector('.btn-ep'), 0);
          } else {
            showToast("Phim hiện chưa có nguồn phát!", true);
          }
          
          const related = allMoviesCache.filter(x => x.slug !== m.slug).sort(() => 0.5 - Math.random()).slice(0, 8);
          renderGrid('relatedMoviesGrid', related);
          
          checkFavoriteStatus(); 
          saveToHistory(m); 
          loadComments(m.slug);
          updateOnlinePresence();

          document.getElementById('playerModal').style.display = 'flex'; 
          document.getElementById('playerModal').scrollTo(0,0);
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
      playEpisode(m3u8Url, btnElement, epIndex, null);
    }

    function switchServer(serverIdx) {
      if (serverIdx === currentServerIndex) return;
      if (!allMovieEpisodes || !allMovieEpisodes[serverIdx]) return;
      currentServerIndex = serverIdx;
      
      const badge = parseServerBadge(allMovieEpisodes[serverIdx].server_name);
      if (badge.type === 'tm' || badge.type === 'lt') localStorage.setItem('phimnha_audio_pref', 'tm');
      else localStorage.setItem('phimnha_audio_pref', 'sub');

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
        if (video) {
          video.pause();
          video.removeAttribute('src');
          video.load();
        }
        showToast("Không tìm thấy đường dẫn phát hợp lệ cho tập này!", true);
        return;
      }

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
          video.play().catch(() => {});
          if (seekTo !== null && seekTo > 0) {
            video.currentTime = seekTo;
          } else if (currentPlayingMovie) {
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
          video.play().catch(() => {});
          if (seekTo !== null && seekTo > 0) {
            video.currentTime = seekTo;
          } else if (currentPlayingMovie) {
            applyResumePlayback(currentPlayingMovie.slug, currentEpIndex);
          }
        };
        nativeErrorHandler = function() {
          clearPlaybackLoadTimer();
          showToast("Không thể phát video trên Safari! Vui lòng đổi máy chủ hoặc tải lại.", true);
        };
        video.addEventListener('loadedmetadata', nativeLoadedMetaHandler);
        video.addEventListener('error', nativeErrorHandler);
        video.src = safeM3u8Url;
      } else {
        clearPlaybackLoadTimer();
        showToast("Trình duyệt không hỗ trợ định dạng video HLS!", true);
      }
    }

    function closePlayerModal() { 
      document.getElementById('playerModal').style.display = 'none'; 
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
      currentPlayingMovie = null;
      updateOnlinePresence();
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

    function scrollRelatedStrip(dir) {
      const track = document.getElementById('relatedMoviesGrid');
      if (!track) return;
      const step = Math.max(260, Math.floor(track.clientWidth * 0.72));
      track.scrollBy({ left: dir * step, behavior: 'smooth' });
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
