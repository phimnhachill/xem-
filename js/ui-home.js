    // ========================================================
    // TIỆN ÍCH NHỎ & BẬT/TẮT TUYẾT GIÁNG SINH
    // ========================================================
    function safeSlugAttr(slug) {
      return escapeHtml(slug || '').replace(/'/g, '&#39;');
    }

    function initSnowPreference() {
      try {
        const isOff = localStorage.getItem('phimnha_snow_off') === '1';
        document.body.classList.toggle('snow-off', isOff);
        const btn = document.getElementById('btnToggleSnow');
        if (btn) btn.setAttribute('aria-pressed', String(!isOff));
      } catch (e) {}
    }

    function toggleSnowEffect() {
      const willTurnOff = !document.body.classList.contains('snow-off');
      document.body.classList.toggle('snow-off', willTurnOff);
      const btn = document.getElementById('btnToggleSnow');
      if (btn) btn.setAttribute('aria-pressed', String(!willTurnOff));
      try { localStorage.setItem('phimnha_snow_off', willTurnOff ? '1' : '0'); } catch (e) {}
      showToast(willTurnOff ? 'Đã tắt tuyết rơi.' : 'Đã bật tuyết rơi Giáng Sinh.');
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
    // TÌM KIẾM PHIM REALTIME & OVERLAY MOBILE
    // ========================================================
    const searchBox = document.getElementById('searchBoxContainer');
    const searchInput = document.getElementById('liveSearchInput');
    const dropdown = document.getElementById('searchResultsDropdown');
    const clearBtn = document.getElementById('searchClearBtn');
    let searchTimeout = null;

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const kw = e.target.value.trim();
        clearTimeout(searchTimeout);
        if (clearBtn) clearBtn.style.display = kw ? 'flex' : 'none';
        if (!kw) {
          if (dropdown) dropdown.style.display = 'none';
          return;
        }

        searchTimeout = setTimeout(async () => {
          try {
            const res = await fetch(`https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(kw)}&limit=8`);
            const data = await res.json();
            const items = (data && data.data && data.data.items) ? data.data.items : [];
            if (items.length > 0) {
              dropdown.innerHTML = items.map(m => {
                const safeName = escapeHtml(m.name || 'Không rõ tên');
                const safeSub = escapeHtml(`${m.year || 2026}`);
                return `
                  <div class="search-item" data-slug="${escapeHtml(m.slug || '')}">
                    <img src="${escapeHtml(formatImageUrl(m.thumb_url || m.poster_url))}" alt="${safeName}" loading="lazy">
                    <div class="search-item-body">
                      <div class="search-item-title">${safeName}</div>
                      <div class="search-item-sub">${safeSub}</div>
                    </div>
                  </div>
                `;
              }).join('');
            } else {
              dropdown.innerHTML = `<div class="grid-status-msg" style="padding:16px;">Không tìm thấy phim phù hợp.</div>`;
            }
            dropdown.style.display = 'block';
          } catch (err) {
            dropdown.innerHTML = `<div class="grid-status-msg" style="padding:16px;">Lỗi kết nối khi tìm kiếm.</div>`;
            dropdown.style.display = 'block';
          }
        }, 300);
      });

      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeSearch();
      });
    }

    function clearSearchInput(e) {
      if (e) e.stopPropagation();
      if (!searchInput) return;
      searchInput.value = '';
      if (clearBtn) clearBtn.style.display = 'none';
      if (dropdown) dropdown.style.display = 'none';
      searchInput.focus();
    }

    function closeSearch() {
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
        if (wasOpen && !isOpen && isSignedInMember()) {
          loadPersonalShelves(currentUser);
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

    function getSavedResumeSeconds(slug, epIndex) {
      if (!slug) return 0;
      return parseInt(localStorage.getItem(getResumeKey(slug, epIndex)) || '0', 10) || 0;
    }

    function estimateProgressPct(sec) {
      const estDuration = sec <= 2700 ? 2700 : (sec <= 7200 ? 7200 : sec * 1.15);
      return Math.min(95, Math.max(6, Math.round((sec / estDuration) * 100)));
    }

    // ========================================================
    // THẺ 16:9 DÙNG CHUNG CHO TẤT CẢ KỆ NGANG (thumb_url -> fallback poster_url)
    // ========================================================
    function buildCard16x9(m, { timeText = '', progressPct = 0 } = {}) {
      const safeName = escapeHtml(m.name || 'Không rõ tên');
      const primaryImg = escapeHtml(formatImageUrl(m.thumb_url || m.poster_url));
      const fallbackImg = escapeHtml(formatImageUrl(m.poster_url || m.thumb_url));
      const fallbackAttr = primaryImg !== fallbackImg ? ` data-fallback-src="${fallbackImg}"` : '';
      return `
        <article class="shelf-card-16x9" data-slug="${escapeHtml(m.slug || '')}" title="${safeName}">
          <div class="card16-thumb">
            <img src="${primaryImg}" alt="${safeName}" loading="lazy"${fallbackAttr}>
            <div class="card16-scrim"></div>
            <div class="card16-overlay">
              <span class="card16-title">${safeName}</span>
              ${timeText ? `<span class="card16-time">${escapeHtml(timeText)}</span>` : ''}
            </div>
            ${progressPct > 0 ? `<div class="shelf-progress-track"><div class="shelf-progress-fill" style="width:${progressPct}%;"></div></div>` : ''}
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
            const epIdx = m.epIndex !== undefined ? m.epIndex : 0;
            const savedSec = getSavedResumeSeconds(m.slug, epIdx);
            const hasProgress = savedSec > 10;
            return buildCard16x9(m, {
              timeText: hasProgress ? formatWatchTime(savedSec) : '',
              progressPct: hasProgress ? estimateProgressPct(savedSec) : 0
            });
          }).join('');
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

    function setHeroText({ badge, meta, title, desc, playText, slug }) {
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
      set('heroBadgeLabel', badge);
      set('heroYear', meta);
      set('heroTitle', title);
      set('heroDesc', desc);
      set('heroPlayText', playText);
      const btnPlay = document.getElementById('btnHeroPlay');
      if (btnPlay) btnPlay.onclick = () => openPlayer(slug);
      const btnDetail = document.getElementById('btnHeroDetail');
      if (btnDetail) btnDetail.onclick = () => openPlayer(slug);
    }

    function showContinueHero(m) {
      if (!m) return;
      if (heroInterval) { clearInterval(heroInterval); heroInterval = null; }
      const epIdx = m.epIndex !== undefined ? m.epIndex : 0;
      const epLabel = m.epName || `Tập ${epIdx + 1}`;
      const savedSec = getSavedResumeSeconds(m.slug, epIdx);
      setHeroImages(m);
      setHeroText({
        badge: 'XEM TIẾP',
        meta: epLabel,
        title: m.name || 'Tiếp tục xem',
        desc: savedSec > 10
          ? `Bạn đang dừng ở ${epLabel} • ${formatWatchTime(savedSec)}. Chạm để xem tiếp ngay.`
          : `Tiếp tục ${epLabel} của bộ phim bạn xem gần nhất.`,
        playText: 'Xem tiếp',
        slug: m.slug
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
            <img src="${escapeHtml(formatImageUrl(m.thumb_url || m.poster_url))}" alt="${safeName}" loading="lazy">
            <span class="comm-list-title">${safeName}</span>
          </div>
        `;
      };

      const hotWrap = document.getElementById('hotMoviesList');
      const favWrap = document.getElementById('favMoviesList');
      if (hotWrap) hotWrap.innerHTML = movies.slice(0, 5).map(buildItem).join('');
      if (favWrap) favWrap.innerHTML = movies.slice(5, 10).map(buildItem).join('');

      loadRealCommunityComments();
    }

    function renderGrid(containerId, movies) {
      const wrap = document.getElementById(containerId);
      if (!wrap) return;
      wrap.innerHTML = movies.map(m => {
        const safeName = escapeHtml(m.name || 'Không rõ tên');
        const safeMeta = escapeHtml(`${m.year || 2026}`);
        const safeEp = escapeHtml(m.episode_current || '');
        return `
          <article class="movie-card" data-slug="${escapeHtml(m.slug || '')}">
            <div class="movie-poster-wrap">
              <img src="${escapeHtml(formatImageUrl(m.poster_url))}" alt="${safeName}" loading="lazy">
              ${safeEp ? `<span class="badge-episode">${safeEp}</span>` : ''}
            </div>
            <div class="movie-info">
              <div class="movie-name">${safeName}</div>
              <div class="movie-meta">${safeMeta}</div>
            </div>
          </article>
        `;
      }).join('');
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
    window.addEventListener('resize', () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        renderPagination(currentPage, totalPages);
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
        if (img && img.tagName === 'IMG' && img.dataset.fallbackSrc) {
          const fb = img.dataset.fallbackSrc;
          delete img.dataset.fallbackSrc;
          img.src = fb;
        }
      }, true);
    }

    window.onload = async () => {
      initSnowPreference();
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
        auth.onAuthStateChanged((user) => loadPersonalShelves(user));
      }
      fetchMovies(1);
      initLazyCatalogShelves();
    };
