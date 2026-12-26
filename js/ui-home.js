    // ========================================================
    // TIỆN ÍCH NHỎ, FADE-IN ẢNH SỚM & MÈO CAM THƯƠNG HIỆU
    // ========================================================
    function markFadeImgLoaded(img) {
      if (img && img.tagName === 'IMG' && img.classList.contains('img-fade')) {
        img.classList.add('is-loaded');
      }
    }

    function revealCachedFadeImages(root) {
      if (!root) return;
      root.querySelectorAll('img.img-fade').forEach(img => {
        if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
      });
    }

    document.addEventListener('load', (e) => {
      markFadeImgLoaded(e.target);
    }, true);

    function safeSlugAttr(slug) {
      return escapeHtml(slug || '').replace(/'/g, '&#39;');
    }

    function initBrandCatPurr() {
      const catBtn = document.getElementById('brandCatBtn');
      if (!catBtn) return;
      let purrTimer = null;

      catBtn.addEventListener('click', () => {
        clearTimeout(purrTimer);
        if (catBtn.classList.contains('is-purring')) {
          catBtn.classList.remove('is-purring');
          void catBtn.offsetWidth;
        }
        catBtn.classList.add('is-purring');
        purrTimer = setTimeout(() => {
          catBtn.classList.remove('is-purring');
        }, 1800);
      });
    }

    // ========================================================
    // TÌM KIẾM PHIM REALTIME (KHÔNG DẤU, PHÍM /, ↑/↓, ENTER) & OVERLAY MOBILE
    // ========================================================
    const searchBox = document.getElementById('searchBoxContainer');
    const searchInput = document.getElementById('liveSearchInput');
    const dropdown = document.getElementById('searchResultsDropdown');
    const clearBtn = document.getElementById('searchClearBtn');
    let searchTimeout = null;
    let searchRequestId = 0;
    let searchAbortController = null;
    let searchActiveIndex = -1;

    function resetSearchHighlight() {
      searchActiveIndex = -1;
      if (!dropdown) return;
      dropdown.querySelectorAll('.search-item.is-active').forEach(el => el.classList.remove('is-active'));
    }

    function setSearchHighlight(nextIndex) {
      if (!dropdown) return;
      const items = dropdown.querySelectorAll('.search-item[data-slug]');
      if (items.length === 0) {
        searchActiveIndex = -1;
        return;
      }
      const wrapped = ((nextIndex % items.length) + items.length) % items.length;
      searchActiveIndex = wrapped;
      items.forEach((el, idx) => {
        el.classList.toggle('is-active', idx === wrapped);
      });
      if (items[wrapped] && typeof items[wrapped].scrollIntoView === 'function') {
        items[wrapped].scrollIntoView({ block: 'nearest' });
      }
    }

    function isAnyOverlayModalOpen() {
      const modalIds = [
        'playerModal', 'disclaimerModal', 'profileModal', 'publicUserModal',
        'leaderboardModal', 'onlineUsersModal', 'shareModal', 'inboxModal',
        'santaWishesModal', 'trollModal', 'libraryModal', 'authModal'
      ];
      for (const id of modalIds) {
        const el = document.getElementById(id);
        if (el && getComputedStyle(el).display !== 'none') return true;
      }
      const sheet = document.getElementById('accountSheet');
      if (sheet && sheet.classList.contains('open')) return true;
      return false;
    }

    function scoreSearchMatch(movie, normKw) {
      if (!normKw) return 0;
      const nameNorm = normalizeVi(movie.name || '');
      const originNorm = normalizeVi(movie.origin_name || '');
      if (nameNorm === normKw || originNorm === normKw) return 4;
      if (nameNorm.startsWith(normKw) || originNorm.startsWith(normKw)) return 3;
      if (nameNorm.includes(normKw) || originNorm.includes(normKw)) return 2;
      return 1;
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const kw = e.target.value.trim();
        clearTimeout(searchTimeout);
        resetSearchHighlight();
        if (clearBtn) clearBtn.style.display = kw ? 'flex' : 'none';
        if (!kw) {
          searchRequestId++;
          if (searchAbortController) {
            try { searchAbortController.abort(); } catch (err) {}
            searchAbortController = null;
          }
          if (dropdown) dropdown.style.display = 'none';
          return;
        }

        searchTimeout = setTimeout(async () => {
          const reqId = ++searchRequestId;
          if (searchAbortController) {
            try { searchAbortController.abort(); } catch (err) {}
          }
          const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
          searchAbortController = controller;
          const fetchOpts = controller ? { signal: controller.signal } : undefined;
          const normKw = normalizeVi(kw);

          try {
            const seen = new Map();
            const addItems = (list) => {
              if (!Array.isArray(list)) return;
              for (const m of list) {
                if (m && m.slug && !seen.has(m.slug)) seen.set(m.slug, m);
              }
            };

            const res = await fetch(`https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(kw)}&limit=8`, fetchOpts);
            if (reqId !== searchRequestId) return;
            const data = await res.json();
            if (reqId !== searchRequestId) return;
            addItems(data && data.data && data.data.items);

            if (seen.size < 4 && normKw && normKw !== kw.toLowerCase()) {
              try {
                const resNorm = await fetch(`https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(normKw)}&limit=8`, fetchOpts);
                if (reqId !== searchRequestId) return;
                const dataNorm = await resNorm.json();
                if (reqId !== searchRequestId) return;
                addItems(dataNorm && dataNorm.data && dataNorm.data.items);
              } catch (subErr) {
                if (subErr && subErr.name === 'AbortError') return;
              }
            }

            if (normKw && Array.isArray(allMoviesCache) && allMoviesCache.length > 0) {
              const localMatches = allMoviesCache.filter(m => {
                if (!m || !m.slug) return false;
                return normalizeVi(m.name || '').includes(normKw) || normalizeVi(m.origin_name || '').includes(normKw);
              });
              addItems(localMatches);
            }

            const items = Array.from(seen.values())
              .sort((a, b) => scoreSearchMatch(b, normKw) - scoreSearchMatch(a, normKw))
              .slice(0, 8);

            if (reqId !== searchRequestId) return;

            resetSearchHighlight();
            if (items.length > 0) {
              dropdown.innerHTML = items.map(m => {
                const safeName = escapeHtml(m.name || 'Không rõ tên');
                const safeSub = escapeHtml(`${m.year || 2026}`);
                return `
                  <div class="search-item" data-slug="${escapeHtml(m.slug || '')}">
                    <img class="img-fade" src="${escapeHtml(formatImageUrl(m.thumb_url || m.poster_url))}" alt="${safeName}" loading="lazy" decoding="async">
                    <div class="search-item-body">
                      <div class="search-item-title">${safeName}</div>
                      <div class="search-item-sub">${safeSub}</div>
                    </div>
                  </div>
                `;
              }).join('');
              revealCachedFadeImages(dropdown);
            } else {
              dropdown.innerHTML = `<div class="grid-status-msg" style="padding:16px;">Không tìm thấy phim phù hợp.</div>`;
            }
            dropdown.style.display = 'block';
          } catch (err) {
            if (err && err.name === 'AbortError') return;
            if (reqId !== searchRequestId) return;
            resetSearchHighlight();
            dropdown.innerHTML = `<div class="grid-status-msg" style="padding:16px;">Lỗi kết nối khi tìm kiếm.</div>`;
            dropdown.style.display = 'block';
          }
        }, 300);
      });

      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeSearch();
          return;
        }
        const isDropdownOpen = dropdown && dropdown.style.display === 'block';
        if (!isDropdownOpen) return;
        const items = dropdown.querySelectorAll('.search-item[data-slug]');
        if (items.length === 0) return;

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSearchHighlight(searchActiveIndex < 0 ? 0 : searchActiveIndex + 1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSearchHighlight(searchActiveIndex < 0 ? items.length - 1 : searchActiveIndex - 1);
        } else if (e.key === 'Enter' && searchActiveIndex >= 0 && items[searchActiveIndex]) {
          e.preventDefault();
          const slug = items[searchActiveIndex].dataset.slug;
          if (slug) {
            openPlayer(slug);
            closeSearch();
          }
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!searchInput || window.innerWidth <= 768) return;
      const active = document.activeElement;
      if (active && (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.isContentEditable)) return;
      if (isAnyOverlayModalOpen()) return;
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    });

    function clearSearchInput(e) {
      if (e) e.stopPropagation();
      if (!searchInput) return;
      searchRequestId++;
      if (searchAbortController) {
        try { searchAbortController.abort(); } catch (err) {}
        searchAbortController = null;
      }
      resetSearchHighlight();
      searchInput.value = '';
      if (clearBtn) clearBtn.style.display = 'none';
      if (dropdown) dropdown.style.display = 'none';
      searchInput.focus();
    }

    function closeSearch() {
      searchRequestId++;
      if (searchAbortController) {
        try { searchAbortController.abort(); } catch (err) {}
        searchAbortController = null;
      }
      resetSearchHighlight();
      if (dropdown) dropdown.style.display = 'none';
      if (searchInput) {
        searchInput.value = '';
        searchInput.blur();
      }
      if (clearBtn) clearBtn.style.display = 'none';
      if (searchBox) searchBox.classList.remove('mobile-search-open');
      setActiveDock('dockHome');
    }

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-box') && !e.target.closest('#dockSearch')) {
        resetSearchHighlight();
        if (dropdown) dropdown.style.display = 'none';
        if (searchBox && searchBox.classList.contains('mobile-search-open')) {
          searchBox.classList.remove('mobile-search-open');
          setActiveDock('dockHome');
        }
      }
    });

    // ========================================================
    // ĐIỀU HƯỚNG FLOATING DOCK & SHEET CÁ NHÂN
    // ========================================================
    function setActiveDock(activeId) {
      ['dockHome', 'dockSearch', 'dockLibrary', 'dockAccount'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', id === activeId);
      });
    }

    function resetToAllMovies(shouldScroll = false) {
      currentActiveTopic = null;
      const sel = document.getElementById('topicFilterSelect');
      if (sel) sel.value = '';
      const titleEl = document.getElementById('sectionMainTitle');
      if (titleEl) titleEl.innerText = 'DANH SÁCH PHIM MỚI';
      fetchMovies(1);
      if (shouldScroll) {
        const sec = document.getElementById('moviesSection');
        if (sec) sec.scrollIntoView({ behavior: 'smooth' });
      }
    }

    function dockGoHome(e) {
      if (e) e.preventDefault();
      closeAccountSheet();
      if (searchBox) searchBox.classList.remove('mobile-search-open');
      if (dropdown) dropdown.style.display = 'none';
      setActiveDock('dockHome');
      if (currentActiveTopic) resetToAllMovies(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function dockToggleSearch() {
      closeAccountSheet();
      if (!searchBox || !searchInput) return;
      if (window.innerWidth <= 768) {
        const willOpen = !searchBox.classList.contains('mobile-search-open');
        searchBox.classList.toggle('mobile-search-open', willOpen);
        setActiveDock(willOpen ? 'dockSearch' : 'dockHome');
        if (willOpen) {
          setTimeout(() => searchInput.focus(), 60);
        } else {
          if (dropdown) dropdown.style.display = 'none';
          searchInput.blur();
        }
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setActiveDock('dockSearch');
        setTimeout(() => searchInput.focus(), 60);
      }
    }

    function dockOpenLibrary() {
      closeAccountSheet();
      if (isSignedInMember()) {
        openLibraryModal();
      } else {
        showToast('Vui lòng đăng nhập để mở Tủ phim!', true);
        if (typeof openAuthModal === 'function') openAuthModal('login');
        else {
          const authModal = document.getElementById('authModal');
          if (authModal) authModal.style.display = 'flex';
        }
      }
    }

    function openLibraryHistory() {
      if (isSignedInMember()) {
        openLibraryModal();
        if (typeof switchLibTab === 'function') switchLibTab('history');
      } else {
        dockOpenLibrary();
      }
    }

    function openLibraryFavorites() {
      if (isSignedInMember()) {
        openLibraryModal();
        if (typeof switchLibTab === 'function') switchLibTab('favorites');
      } else {
        dockOpenLibrary();
      }
    }

    function dockToggleAccount() {
      const sheet = document.getElementById('accountSheet');
      if (!sheet) return;
      if (sheet.classList.contains('open')) {
        closeAccountSheet();
      } else {
        sheet.classList.add('open');
        setActiveDock('dockAccount');
      }
    }

    function closeAccountSheet() {
      const sheet = document.getElementById('accountSheet');
      if (sheet) sheet.classList.remove('open');
      setActiveDock('dockHome');
    }

    function openRandomMovie() {
      if (!Array.isArray(allMoviesCache) || allMoviesCache.length === 0) {
        showToast('Danh sách phim đang tải, thử lại sau giây lát!', true);
        return;
      }
      const picked = allMoviesCache[Math.floor(Math.random() * allMoviesCache.length)];
      if (picked && picked.slug) openPlayer(picked.slug);
    }

    // ========================================================
    // OBSERVER: CHẤM BÁO #inboxBadge & KHÓA CUỘN #playerModal
    // ========================================================
    function initInboxDotObserver() {
      const badge = document.getElementById('inboxBadge');
      const dot = document.getElementById('dockAccountDot');
      if (!badge || !dot) return;

      const syncDot = () => {
        const count = parseInt((badge.textContent || '0').trim(), 10) || 0;
        const visible = getComputedStyle(badge).display !== 'none' && count > 0;
        dot.style.display = visible ? 'block' : 'none';
      };

      syncDot();
      new MutationObserver(syncDot).observe(badge, { attributes: true, childList: true, characterData: true, subtree: true });
    }

    function initPlayerScrollLockObserver() {
      const modal = document.getElementById('playerModal');
      if (!modal) return;

      let wasOpen = false;
      const syncLock = () => {
        const isOpen = getComputedStyle(modal).display !== 'none';
        document.body.classList.toggle('player-open', isOpen);
        if (window.SeasonalFX && typeof window.SeasonalFX.syncPlaybackState === 'function') {
          window.SeasonalFX.syncPlaybackState();
        }
        if (wasOpen && !isOpen) {
          if (isSignedInMember()) {
            loadPersonalShelves(currentUser);
          }
          syncVisibleCardProgress();
        }
        wasOpen = isOpen;
      };

      syncLock();
      new MutationObserver(syncLock).observe(modal, { attributes: true, attributeFilter: ['style', 'class'] });
    }

    // ========================================================
    // ĐỊNH DẠNG THỜI LƯỢNG: M:SS (< 1 giờ) hoặc H:MM:SS (>= 1 giờ)
    // ========================================================
    function formatWatchTime(totalSec) {
      const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      const ss = String(s).padStart(2, '0');
      return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
    }

    function formatHeroClock(totalSec) {
      const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      const mm = String(m).padStart(2, '0');
      const ss = String(s).padStart(2, '0');
      return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
    }

    function getSavedResumeSeconds(slug, epIndex) {
      if (!slug) return 0;
      try {
        return parseInt(localStorage.getItem(getResumeKey(slug, epIndex)) || '0', 10) || 0;
      } catch (e) {
        return 0;
      }
    }

    function estimateProgressPct(sec) {
      const estDuration = sec <= 2700 ? 2700 : (sec <= 7200 ? 7200 : sec * 1.15);
      return Math.min(95, Math.max(6, Math.round((sec / estDuration) * 100)));
    }

    function syncVisibleCardProgress() {
      document.querySelectorAll('.shelf-card-16x9[data-slug], .movie-card[data-slug]').forEach(card => {
        const slug = card.dataset.slug;
        if (!slug) return;
        const p = (typeof getMovieProgress === 'function') ? getMovieProgress(slug) : null;
        const host = card.querySelector('.card16-thumb, .movie-poster-wrap');
        if (!host) return;
        let track = host.querySelector('.shelf-progress-track');
        if (p && p.pct > 0) {
          if (!track) {
            track = document.createElement('div');
            track.className = 'shelf-progress-track';
            track.innerHTML = `<div class="shelf-progress-fill" style="width:${p.pct}%;"></div>`;
            host.appendChild(track);
          } else {
            const fill = track.querySelector('.shelf-progress-fill');
            if (fill) fill.style.width = `${p.pct}%`;
          }
        } else if (track && !card.closest('#continueShelfList')) {
          track.remove();
        }
      });
    }

    // ========================================================
    // THẺ 16:9 DÙNG CHUNG CHO TẤT CẢ KỆ NGANG (thumb_url -> fallback poster_url)
    // ========================================================
    function buildCard16x9(m, { timeText = '', progressPct = 0 } = {}) {
      const safeName = escapeHtml(m.name || 'Không rõ tên');
      const primaryImg = escapeHtml(formatImageUrl(m.thumb_url || m.poster_url));
      const fallbackImg = escapeHtml(formatImageUrl(m.poster_url || m.thumb_url));
      const fallbackAttr = primaryImg !== fallbackImg ? ` data-fallback-src="${fallbackImg}"` : '';
      let finalTime = timeText;
      let finalPct = progressPct;
      if (!finalPct && m.slug && typeof getMovieProgress === 'function') {
        const localProg = getMovieProgress(m.slug);
        if (localProg) {
          finalPct = localProg.pct;
          if (!finalTime) finalTime = formatWatchTime(localProg.time);
        }
      }
      return `
        <article class="shelf-card-16x9" data-slug="${escapeHtml(m.slug || '')}" title="${safeName}">
          <div class="card16-thumb">
            <img class="img-fade" src="${primaryImg}" alt="${safeName}" loading="lazy" decoding="async"${fallbackAttr}>
            <div class="card16-scrim"></div>
            <div class="card16-overlay">
              <span class="card16-title">${safeName}</span>
              ${finalTime ? `<span class="card16-time">${escapeHtml(finalTime)}</span>` : ''}
            </div>
            ${finalPct > 0 ? `<div class="shelf-progress-track"><div class="shelf-progress-fill" style="width:${finalPct}%;"></div></div>` : ''}
          </div>
        </article>
      `;
    }

    function renderShelfSkeleton16x9(listEl, count = 5) {
      if (!listEl) return;
      listEl.innerHTML = Array.from({ length: count }, () => `<div class="shelf-skel-16x9" aria-hidden="true"></div>`).join('');
    }

    // ========================================================
    // KỆ CÁ NHÂN: XEM TIẾP & YÊU THÍCH
    // ========================================================
    let continueHeroMovie = null;
    let trendingMoviesCache = [];

    function applyPersonalShelfState(sectionId, listId, count, gridWhenTwoOrLess) {
      const section = document.getElementById(sectionId);
      const list = document.getElementById(listId);
      if (!section || !list) return;
      list.classList.toggle('is-grid-2', Boolean(gridWhenTwoOrLess) && count > 0 && count <= 2);
      list.scrollLeft = 0;
      section.style.display = count > 0 ? 'block' : 'none';
      requestAnimationFrame(() => updateShelfNav(listId));
    }

    async function loadPersonalShelves(user) {
      const contList = document.getElementById('continueShelfList');
      const favList = document.getElementById('favoritesShelfList');

      if (!isSignedInMember(user)) {
        continueHeroMovie = null;
        if (contList) contList.innerHTML = '';
        if (favList) favList.innerHTML = '';
        applyPersonalShelfState('continueShelf', 'continueShelfList', 0, false);
        applyPersonalShelfState('favoritesShelf', 'favoritesShelfList', 0, true);
        if (trendingMoviesCache.length > 0) startHeroBanner(trendingMoviesCache);
        return;
      }

      try {
        const userRef = db.collection('users').doc(user.uid);
        const [histSnap, favSnap] = await Promise.all([
          userRef.collection('history').orderBy('timestamp', 'desc').limit(12).get(),
          userRef.collection('favorites').orderBy('timestamp', 'desc').limit(12).get()
        ]);

        const histItems = [];
        histSnap.forEach(doc => histItems.push(doc.data()));
        if (contList) {
          contList.innerHTML = histItems.map(m => {
            const localProg = (typeof getMovieProgress === 'function') ? getMovieProgress(m.slug) : null;
            if (localProg) {
              return buildCard16x9(m, {
                timeText: formatWatchTime(localProg.time),
                progressPct: localProg.pct
              });
            }
            const epIdx = m.epIndex !== undefined ? m.epIndex : 0;
            const savedSec = getSavedResumeSeconds(m.slug, epIdx);
            const hasProgress = savedSec > 10;
            return buildCard16x9(m, {
              timeText: hasProgress ? formatWatchTime(savedSec) : '',
              progressPct: hasProgress ? estimateProgressPct(savedSec) : 0
            });
          }).join('');
          revealCachedFadeImages(contList);
        }
        applyPersonalShelfState('continueShelf', 'continueShelfList', histItems.length, false);

        continueHeroMovie = histItems[0] || null;
        if (continueHeroMovie) {
          showContinueHero(continueHeroMovie);
        } else if (trendingMoviesCache.length > 0) {
          startHeroBanner(trendingMoviesCache);
        }

        const favItems = [];
        favSnap.forEach(doc => favItems.push(doc.data()));
        if (favList) {
          favList.innerHTML = favItems.map(m => buildCard16x9(m)).join('');
          revealCachedFadeImages(favList);
        }
        applyPersonalShelfState('favoritesShelf', 'favoritesShelfList', favItems.length, true);
      } catch (err) {
        applyPersonalShelfState('continueShelf', 'continueShelfList', 0, false);
        applyPersonalShelfState('favoritesShelf', 'favoritesShelfList', 0, true);
      }
    }

    // ========================================================
    // CHUỖI KỆ DANH MỤC 16:9 (LAZY-LOAD QUA INTERSECTIONOBSERVER)
    // ========================================================
    const CATALOG_SHELVES = {
      'xmas': {
        listId: 'shelfList-xmas',
        minItems: 3,
        urls: [
          'https://phimapi.com/v1/api/tim-kiem?keyword=giang%20sinh&limit=12',
          'https://phimapi.com/v1/api/tim-kiem?keyword=christmas&limit=12',
          'https://phimapi.com/v1/api/tim-kiem?keyword=noel&limit=12'
        ]
      },
      'trending': { listId: 'shelfList-trending', urls: ['https://phimapi.com/danh-sach/phim-moi-cap-nhat?page=2'] },
      'chieu-rap': { listId: 'shelfList-chieu-rap', urls: ['https://phimapi.com/v1/api/danh-sach/phim-le?page=1&limit=12'] },
      'phim-bo': { listId: 'shelfList-phim-bo', urls: ['https://phimapi.com/v1/api/danh-sach/phim-bo?page=1&limit=12'] },
      'hoat-hinh': { listId: 'shelfList-hoat-hinh', urls: ['https://phimapi.com/v1/api/the-loai/hoat-hinh?page=1&limit=12'] },
      'han-quoc': { listId: 'shelfList-han-quoc', urls: ['https://phimapi.com/v1/api/quoc-gia/han-quoc?page=1&limit=12'] },
      'thai-lan': { listId: 'shelfList-thai-lan', urls: ['https://phimapi.com/v1/api/quoc-gia/thai-lan?page=1&limit=12'] },
      'au-my': { listId: 'shelfList-au-my', urls: ['https://phimapi.com/v1/api/quoc-gia/au-my?page=1&limit=12'] },
      'viet-nam': { listId: 'shelfList-viet-nam', urls: ['https://phimapi.com/v1/api/quoc-gia/viet-nam?page=1&limit=12'] }
    };

    const loadedCatalogKeys = new Set();

    function extractApiItems(data) {
      if (!data) return [];
      if (data.data && Array.isArray(data.data.items)) return data.data.items;
      if (Array.isArray(data.items)) return data.items;
      return [];
    }

    async function loadCatalogShelf(key, sectionEl) {
      if (loadedCatalogKeys.has(key)) return;
      loadedCatalogKeys.add(key);

      const cfg = CATALOG_SHELVES[key];
      if (!cfg || !sectionEl) return;
      const listEl = document.getElementById(cfg.listId);
      if (!listEl) return;

      renderShelfSkeleton16x9(listEl, 5);
      const minRequired = cfg.minItems || 1;
      const seenSlugs = new Set();
      const collected = [];

      for (const url of cfg.urls) {
        try {
          const res = await fetch(url);
          const data = await res.json();
          const items = extractApiItems(data);
          for (const item of items) {
            if (item && item.slug && !seenSlugs.has(item.slug)) {
              seenSlugs.add(item.slug);
              collected.push(item);
            }
          }
          if (collected.length >= 10) break;
        } catch (err) {}
      }

      if (collected.length < minRequired) {
        sectionEl.style.display = 'none';
        listEl.innerHTML = '';
        return;
      }

      listEl.innerHTML = collected.slice(0, 14).map(m => buildCard16x9(m)).join('');
      revealCachedFadeImages(listEl);
      sectionEl.style.display = 'block';
      requestAnimationFrame(() => updateShelfNav(cfg.listId));
    }

    function initLazyCatalogShelves() {
      // Kệ Giáng Sinh tải sớm (nhẹ, 1-2 call) để hiện ngay nếu có phim thật
      const xmasEl = document.getElementById('shelf-xmas');
      if (xmasEl) loadCatalogShelf('xmas', xmasEl);

      const sections = Array.from(document.querySelectorAll('.shelf-section[data-catalog]'))
        .filter(el => el.dataset.catalog !== 'xmas');

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              const el = entry.target;
              io.unobserve(el);
              loadCatalogShelf(el.dataset.catalog, el);
            }
          });
        }, { rootMargin: '260px 0px' });

        sections.forEach(el => {
          const cfg = CATALOG_SHELVES[el.dataset.catalog];
          if (cfg) renderShelfSkeleton16x9(document.getElementById(cfg.listId), 5);
          io.observe(el);
        });
      } else {
        sections.forEach(el => loadCatalogShelf(el.dataset.catalog, el));
      }
    }

    // Mũi tên cuộn ngang cho chuột trên PC (>= 769px + hover)
    function updateShelfNav(listId) {
      if (window.innerWidth <= 768) return;
      const list = document.getElementById(listId);
      if (!list) return;
      const section = list.closest('.shelf-section');
      const overflow = !list.classList.contains('is-grid-2') && list.scrollWidth > list.clientWidth + 4;
      if (section) section.classList.toggle('has-overflow', overflow);
      const maxScroll = list.scrollWidth - list.clientWidth - 4;
      document.querySelectorAll(`.shelf-arrow[data-shelf="${listId}"]`).forEach(btn => {
        const dir = parseInt(btn.dataset.dir, 10);
        btn.disabled = dir < 0 ? list.scrollLeft <= 4 : list.scrollLeft >= maxScroll;
      });
    }

    function initShelfNav() {
      document.querySelectorAll('.shelf-scroll').forEach(list => {
        if (list.id) {
          list.addEventListener('scroll', () => updateShelfNav(list.id), { passive: true });
        }
      });
      document.querySelectorAll('.shelf-arrow').forEach(btn => {
        btn.addEventListener('click', () => {
          const list = document.getElementById(btn.dataset.shelf);
          if (!list) return;
          const dir = parseInt(btn.dataset.dir, 10) || 1;
          list.scrollBy({ left: dir * Math.max(260, list.clientWidth * 0.82), behavior: 'smooth' });
        });
      });
    }

    // ========================================================
    // HERO: preload + fallback chống khoảng đen + 2 nút Xem ngay / Chi tiết
    // ========================================================
    let heroInterval = null;
    let heroIndex = 0;
    let heroRenderToken = 0;

    function setHeroImages(m) {
      const token = ++heroRenderToken;
      const backdrop = document.getElementById('heroBackdrop');
      const wideUrl = formatImageUrl(m.thumb_url || m.poster_url);
      const tallUrl = formatImageUrl(m.poster_url || m.thumb_url);

      if (backdrop) {
        backdrop.style.opacity = '0.35';
        const pre = new Image();
        pre.fetchPriority = 'high';
        pre.decoding = 'async';
        const apply = (url) => {
          if (token !== heroRenderToken) return;
          backdrop.style.backgroundImage = `url("${url.replace(/"/g, '%22')}")`;
          backdrop.style.opacity = '1';
        };
        pre.onload = () => apply(wideUrl);
        pre.onerror = () => apply(tallUrl);
        pre.src = wideUrl;
      }
    }

    function setHeroText({ badge, meta, title, desc, playText, slug, epIndex = null }) {
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
      set('heroBadgeLabel', badge);
      set('heroYear', meta);
      set('heroTitle', title);
      set('heroDesc', desc);
      set('heroPlayText', playText);
      const btnPlay = document.getElementById('btnHeroPlay');
      if (btnPlay) btnPlay.onclick = () => openPlayer(slug, epIndex);
      const btnDetail = document.getElementById('btnHeroDetail');
      if (btnDetail) btnDetail.onclick = () => openPlayer(slug, epIndex);
    }

    function showContinueHero(m) {
      if (!m) return;
      if (heroInterval) { clearInterval(heroInterval); heroInterval = null; }
      const localProg = (typeof getMovieProgress === 'function') ? getMovieProgress(m.slug) : null;
      const epIdx = localProg ? localProg.epIndex : (m.epIndex !== undefined ? m.epIndex : 0);
      const epLabel = (localProg && localProg.epName) || m.epName || `Tập ${epIdx + 1}`;
      const savedSec = localProg ? localProg.time : getSavedResumeSeconds(m.slug, epIdx);
      const showExactResume = Boolean(localProg) || savedSec > 10;
      const playText = showExactResume
        ? `Xem tiếp ${epLabel} — ${formatHeroClock(savedSec)}`
        : 'Xem tiếp';
      setHeroImages(m);
      setHeroText({
        badge: 'XEM TIẾP',
        meta: epLabel,
        title: m.name || 'Tiếp tục xem',
        desc: showExactResume
          ? `Bạn đang dừng ở ${epLabel} • ${formatWatchTime(savedSec)}. Chạm để xem tiếp ngay.`
          : `Tiếp tục ${epLabel} của bộ phim bạn xem gần nhất.`,
        playText,
        slug: m.slug,
        epIndex: epIdx
      });
    }

    function startHeroBanner(movies) {
      if (!movies || movies.length === 0) return;
      if (heroInterval) clearInterval(heroInterval);
      heroIndex = 0;
      updateHeroView(movies[0]);
      heroInterval = setInterval(() => {
        if (continueHeroMovie) return;
        heroIndex = (heroIndex + 1) % movies.length;
        updateHeroView(movies[heroIndex]);
      }, 7000);
    }

    function updateHeroView(m) {
      if (!m || continueHeroMovie) return;
      setHeroImages(m);
      setHeroText({
        badge: 'THỊNH HÀNH',
        meta: String(m.year || 2026),
        title: m.name || 'Phim mới',
        desc: `${m.origin_name ? m.origin_name + ' — ' : ''}Chất lượng sắc nét, xem mượt và dịu mắt cho buổi tối của bạn.`,
        playText: 'Xem ngay',
        slug: m.slug
      });
    }

    // ========================================================
    // SKELETON LOADING, KHO PHIM ĐẦY ĐỦ & BỘ LỌC DROPDOWN
    // ========================================================
    function renderSkeletonGrid(containerId, count = 8) {
      const wrap = document.getElementById(containerId);
      if (!wrap) return;
      wrap.innerHTML = Array.from({ length: count }, () => `
        <div class="skeleton-card" aria-hidden="true">
          <div class="skeleton-poster"></div>
          <div class="skeleton-line"></div>
          <div class="skeleton-line short"></div>
        </div>
      `).join('');
    }

    async function fetchMovies(page = 1) {
      currentPage = page;
      renderSkeletonGrid('mainMovieGrid', 8);
      if (page === 1) {
        renderShelfSkeleton16x9(document.getElementById('shelfList-latest'), 5);
      }
      try {
        const res = await fetch(`https://phimapi.com/danh-sach/phim-moi-cap-nhat?page=${page}`);
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          if (data.pagination) totalPages = data.pagination.totalPages;
          allMoviesCache = data.items;
          renderGrid('mainMovieGrid', data.items);
          renderPagination(currentPage, totalPages);
          if (page === 1) {
            trendingMoviesCache = data.items.slice(0, 6);
            if (!continueHeroMovie) startHeroBanner(trendingMoviesCache);
            const latestList = document.getElementById('shelfList-latest');
            if (latestList) {
              latestList.innerHTML = data.items.slice(0, 14).map(m => buildCard16x9(m)).join('');
              revealCachedFadeImages(latestList);
              requestAnimationFrame(() => updateShelfNav('shelfList-latest'));
            }
            renderCommunityWidgets(data.items);
          }
        } else {
          document.getElementById('mainMovieGrid').innerHTML = `<div class="grid-status-msg">Chưa có phim mới để hiển thị.</div>`;
        }
      } catch (e) {
        document.getElementById('mainMovieGrid').innerHTML = `<div class="grid-status-msg">Không tải được danh sách phim. Kiểm tra kết nối mạng và thử lại.</div>`;
      }
    }

    let currentActiveTopic = null;

    function handleTopicSelectChange(selectEl) {
      if (!selectEl) return;
      const val = selectEl.value;
      if (!val) {
        resetToAllMovies(false);
        return;
      }
      const label = selectEl.options[selectEl.selectedIndex] ? selectEl.options[selectEl.selectedIndex].text : val;
      filterByTopic(val, label, 1);
    }

    async function filterByTopic(topicSlug, topicTitle, page = 1) {
      currentActiveTopic = { slug: topicSlug, title: topicTitle };
      currentPage = page;

      const sel = document.getElementById('topicFilterSelect');
      if (sel && sel.value !== topicSlug) sel.value = topicSlug;

      document.getElementById('sectionMainTitle').innerText = `${topicTitle.toUpperCase()} (TRANG ${page})`;
      renderSkeletonGrid('mainMovieGrid', 8);
      document.getElementById('moviesSection').scrollIntoView({ behavior: 'smooth' });

      try {
        let url = '';
        if (topicSlug === 'hoat-hinh') {
          url = `https://phimapi.com/v1/api/the-loai/hoat-hinh?page=${page}&limit=24`;
        } else if (topicSlug === 'co-trang') {
          url = `https://phimapi.com/v1/api/the-loai/co-trang?page=${page}&limit=24`;
        } else if (topicSlug === 'kinh-di') {
          url = `https://phimapi.com/v1/api/the-loai/kinh-di?page=${page}&limit=24`;
        } else if (topicSlug === 'han-quoc') {
          url = `https://phimapi.com/v1/api/quoc-gia/han-quoc?page=${page}&limit=24`;
        } else if (topicSlug === 'thai-lan') {
          url = `https://phimapi.com/v1/api/quoc-gia/thai-lan?page=${page}&limit=24`;
        } else if (topicSlug === 'au-my') {
          url = `https://phimapi.com/v1/api/quoc-gia/au-my?page=${page}&limit=24`;
        } else if (topicSlug === 'viet-nam') {
          url = `https://phimapi.com/v1/api/quoc-gia/viet-nam?page=${page}&limit=24`;
        } else if (topicSlug === 'chieu-rap') {
          url = `https://phimapi.com/v1/api/danh-sach/phim-le?page=${page}&limit=24`;
        } else if (topicSlug === 'phim-bo') {
          url = `https://phimapi.com/v1/api/danh-sach/phim-bo?page=${page}&limit=24`;
        } else if (topicSlug === 'giang-sinh') {
          url = `https://phimapi.com/v1/api/tim-kiem?keyword=giang%20sinh&limit=24`;
        } else if (topicSlug === '4k') {
          url = `https://phimapi.com/v1/api/tim-kiem?keyword=4k&limit=24`;
        } else {
          url = `https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(topicTitle)}&limit=24`;
        }

        const res = await fetch(url);
        const data = await res.json();
        const items = extractApiItems(data);

        const pag = (data.data && data.data.params && data.data.params.pagination) || data.pagination || {};
        totalPages = pag.totalPages || Math.ceil((pag.totalItems || 24) / 24) || 1;

        if (items.length > 0) {
          renderGrid('mainMovieGrid', items);
          renderPagination(currentPage, totalPages);
          showToast(`Đã lọc: ${topicTitle}!`);
        } else {
          document.getElementById('mainMovieGrid').innerHTML = `<div class="grid-status-msg">Chưa có dữ liệu cho mục này.</div>`;
          renderPagination(1, 0);
        }
      } catch (e) {
        document.getElementById('mainMovieGrid').innerHTML = `<div class="grid-status-msg">Lỗi tải danh mục phim. Vui lòng thử lại.</div>`;
        showToast("Lỗi tải danh mục phim!", true);
      }
    }

    function renderCommunityWidgets(movies) {
      if (!movies || movies.length === 0) return;

      const buildItem = (m, idx) => {
        const safeName = escapeHtml(m.name || 'Không rõ tên');
        return `
          <div class="comm-list-item" data-slug="${escapeHtml(m.slug || '')}">
            <span class="comm-rank-num ${idx === 0 ? 'top1' : ''}">${idx + 1}</span>
            <img class="img-fade" src="${escapeHtml(formatImageUrl(m.thumb_url || m.poster_url))}" alt="${safeName}" loading="lazy" decoding="async">
            <span class="comm-list-title">${safeName}</span>
          </div>
        `;
      };

      const hotWrap = document.getElementById('hotMoviesList');
      const favWrap = document.getElementById('favMoviesList');
      if (hotWrap) {
        hotWrap.innerHTML = movies.slice(0, 5).map(buildItem).join('');
        revealCachedFadeImages(hotWrap);
      }
      if (favWrap) {
        favWrap.innerHTML = movies.slice(5, 10).map(buildItem).join('');
        revealCachedFadeImages(favWrap);
      }

      loadRealCommunityComments();
    }

    function renderGrid(containerId, movies) {
      const wrap = document.getElementById(containerId);
      if (!wrap) return;
      wrap.innerHTML = movies.map(m => {
        const safeName = escapeHtml(m.name || 'Không rõ tên');
        const safeMeta = escapeHtml(`${m.year || 2026}`);
        const safeEp = escapeHtml(m.episode_current || '');
        const localProg = (m.slug && typeof getMovieProgress === 'function') ? getMovieProgress(m.slug) : null;
        return `
          <article class="movie-card" data-slug="${escapeHtml(m.slug || '')}">
            <div class="movie-poster-wrap">
              <img class="img-fade" src="${escapeHtml(formatImageUrl(m.poster_url))}" alt="${safeName}" loading="lazy" decoding="async">
              ${safeEp ? `<span class="badge-episode">${safeEp}</span>` : ''}
              ${localProg ? `<div class="shelf-progress-track"><div class="shelf-progress-fill" style="width:${localProg.pct}%;"></div></div>` : ''}
            </div>
            <div class="movie-info">
              <div class="movie-name">${safeName}</div>
              <div class="movie-meta">${safeMeta}</div>
            </div>
          </article>
        `;
      }).join('');
      revealCachedFadeImages(wrap);
    }

    function renderPagination(current, total) {
      const bar = document.getElementById('paginationBar');
      if (!bar) return;

      if (total <= 1) {
        bar.innerHTML = '';
        bar.style.display = 'none';
        return;
      }

      bar.style.display = 'flex';
      const delta = window.innerWidth <= 680 ? 1 : 2;
      const prevSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>`;
      const nextSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>`;
      const dots = `<span style="color:var(--text-muted);padding:0 4px;">...</span>`;

      let html = `<button type="button" class="page-btn" aria-label="Trang trước" ${current === 1 ? 'disabled' : ''} onclick="goToPage(${current - 1})">${prevSvg}</button>`;
      html += `<button type="button" class="page-btn ${current === 1 ? 'active' : ''}" onclick="goToPage(1)">1</button>`;

      const range = [];
      for (let i = Math.max(2, current - delta); i <= Math.min(total - 1, current + delta); i++) range.push(i);
      if (range.length > 0 && range[0] > 2) html += dots;
      range.forEach(p => { html += `<button type="button" class="page-btn ${p === current ? 'active' : ''}" onclick="goToPage(${p})">${p}</button>`; });
      if (range.length > 0 && range[range.length - 1] < total - 1) html += dots;
      html += `<button type="button" class="page-btn ${current === total ? 'active' : ''}" onclick="goToPage(${total})">${total}</button>`;
      html += `<button type="button" class="page-btn" aria-label="Trang sau" ${current === total ? 'disabled' : ''} onclick="goToPage(${current + 1})">${nextSvg}</button>`;

      bar.innerHTML = html;
    }

    function goToPage(page) {
      if (page < 1 || page > totalPages || page === currentPage) return;
      if (currentActiveTopic) {
        filterByTopic(currentActiveTopic.slug, currentActiveTopic.title, page);
      } else {
        fetchMovies(page);
      }
      document.getElementById('moviesSection').scrollIntoView({ behavior: 'smooth' });
    }

    let resizeRaf = null;
    let lastCompactPagination = window.innerWidth <= 680;
    window.addEventListener('resize', () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        const isCompactPagination = window.innerWidth <= 680;
        if (isCompactPagination !== lastCompactPagination) {
          lastCompactPagination = isCompactPagination;
          renderPagination(currentPage, totalPages);
        }
        document.querySelectorAll('.shelf-scroll').forEach(list => {
          if (list.id) updateShelfNav(list.id);
        });
      });
    });

    function initHomeDelegatedEvents() {
      if (dropdown) {
        dropdown.addEventListener('click', (e) => {
          const item = e.target.closest('.search-item[data-slug]');
          if (!item || !item.dataset.slug) return;
          openPlayer(item.dataset.slug);
          closeSearch();
        });
      }

      document.addEventListener('click', (e) => {
        const card = e.target.closest('.shelf-card-16x9[data-slug], .movie-card[data-slug], #hotMoviesList .comm-list-item[data-slug], #favMoviesList .comm-list-item[data-slug]');
        if (!card || !card.dataset.slug) return;
        openPlayer(card.dataset.slug);
      });

      document.addEventListener('error', (e) => {
        const img = e.target;
        if (img && img.tagName === 'IMG') {
          if (img.dataset.fallbackSrc) {
            const fb = img.dataset.fallbackSrc;
            delete img.dataset.fallbackSrc;
            img.src = fb;
          } else {
            markFadeImgLoaded(img);
          }
        }
      }, true);
    }

    function openMovieFromUrlQuery() {
      try {
        const params = new URLSearchParams(window.location.search);
        const phimSlug = (params.get('phim') || '').trim();
        if (!phimSlug || !/^[a-z0-9-]+$/i.test(phimSlug)) return;
        const tapRaw = parseInt(params.get('tap') || '', 10);
        const initialEpIndex = (Number.isInteger(tapRaw) && tapRaw >= 1) ? (tapRaw - 1) : null;
        openPlayer(phimSlug, initialEpIndex);
      } catch (e) {}
    }

    window.onload = async () => {
      if (window.SeasonalFX && typeof window.SeasonalFX.init === 'function') {
        window.SeasonalFX.init();
      }
      initBrandCatPurr();
      initInboxDotObserver();
      initPlayerScrollLockObserver();
      initShelfNav();
      initHomeDelegatedEvents();
      await syncGlobalClock();
      checkDisclaimerNotice();
      initWatchTimeTracker();
      initVideoProgressTracking();
      initDoubleTapAndShortcuts();
      if (typeof auth !== 'undefined' && auth && typeof auth.onAuthStateChanged === 'function') {
        auth.onAuthStateChanged((user) => {
          loadPersonalShelves(user);
          if (window.SeasonalFX && typeof window.SeasonalFX.syncAdminPreviewUI === 'function') {
            window.SeasonalFX.syncAdminPreviewUI();
          }
        });
      }
      fetchMovies(1);
      initLazyCatalogShelves();
      openMovieFromUrlQuery();
    };
