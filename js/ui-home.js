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
                const safeSlug = escapeHtml(m.slug || '').replace(/'/g, '&#39;');
                const safeName = escapeHtml(m.name || 'Không rõ tên');
                const safeSub = escapeHtml(`${m.year || 2026} • ${m.episode_current || 'FHD'}`);
                return `
                  <div class="search-item" onclick="openPlayer('${safeSlug}'); closeSearch();">
                    <img src="${escapeHtml(formatImageUrl(m.poster_url))}" alt="${safeName}" loading="lazy">
                    <div class="search-item-body">
                      <div class="search-item-title">${safeName}</div>
                      <div class="search-item-sub">${safeSub}</div>
                    </div>
                  </div>
                `;
              }).join('');
              dropdown.style.display = 'block';
            } else {
              dropdown.innerHTML = `<div style="padding:16px;text-align:center;color:var(--text-muted);font-size:0.88rem;">Không tìm thấy phim phù hợp.</div>`;
              dropdown.style.display = 'block';
            }
          } catch (err) {
            dropdown.innerHTML = `<div style="padding:16px;text-align:center;color:var(--text-muted);font-size:0.88rem;">Lỗi kết nối khi tìm kiếm.</div>`;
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

    function dockGoHome(e) {
      if (e) e.preventDefault();
      closeAccountSheet();
      if (searchBox) searchBox.classList.remove('mobile-search-open');
      if (dropdown) dropdown.style.display = 'none';
      setActiveDock('dockHome');
      if (currentActiveTopic) {
        currentActiveTopic = null;
        const titleEl = document.getElementById('sectionMainTitle');
        if (titleEl) titleEl.innerText = 'Danh Sách Phim Mới';
        fetchMovies(1);
      }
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
      if (typeof currentUser !== 'undefined' && currentUser) {
        openLibraryModal();
      } else {
        showToast('Vui lòng đăng nhập để mở Tủ phim!', true);
        const authModal = document.getElementById('authModal');
        if (authModal) authModal.style.display = 'flex';
      }
    }

    function dockToggleAccount() {
      const sheet = document.getElementById('accountSheet');
      if (!sheet) return;
      const isOpen = sheet.classList.contains('open');
      if (isOpen) {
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
      if (picked && picked.slug) {
        openPlayer(picked.slug);
      }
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
      const observer = new MutationObserver(syncDot);
      observer.observe(badge, { attributes: true, childList: true, characterData: true, subtree: true });
    }

    function initPlayerScrollLockObserver() {
      const modal = document.getElementById('playerModal');
      if (!modal) return;

      let wasOpen = false;
      const syncLock = () => {
        const isOpen = getComputedStyle(modal).display !== 'none';
        document.body.classList.toggle('player-open', isOpen);
        if (wasOpen && !isOpen && typeof currentUser !== 'undefined' && currentUser) {
          loadPersonalShelves(currentUser);
        }
        wasOpen = isOpen;
      };

      syncLock();
      const observer = new MutationObserver(syncLock);
      observer.observe(modal, { attributes: true, attributeFilter: ['style', 'class'] });
    }

    // ========================================================
    // KỆ XEM TIẾP & YÊU THÍCH (ẨN KỆ NẾU RỖNG, KHÔNG QUERY KHI CHƯA LOGIN)
    // ========================================================
    let continueHeroMovie = null;
    let trendingMoviesCache = [];

    function formatSavedSeconds(sec) {
      const mins = Math.floor(sec / 60);
      const rem = sec % 60;
      return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
    }

    async function loadPersonalShelves(user) {
      const contSection = document.getElementById('continueShelf');
      const contList = document.getElementById('continueShelfList');
      const favSection = document.getElementById('favoritesShelf');
      const favList = document.getElementById('favoritesShelfList');

      if (!user) {
        continueHeroMovie = null;
        if (contSection) contSection.style.display = 'none';
        if (favSection) favSection.style.display = 'none';
        if (contList) contList.innerHTML = '';
        if (favList) favList.innerHTML = '';
        if (trendingMoviesCache.length > 0) startHeroBanner(trendingMoviesCache);
        return;
      }

      try {
        const [histSnap, favSnap] = await Promise.all([
          db.collection('users').doc(user.uid).collection('history').orderBy('timestamp', 'desc').limit(12).get(),
          db.collection('users').doc(user.uid).collection('favorites').orderBy('timestamp', 'desc').limit(12).get()
        ]);

        // Kệ Xem tiếp
        if (histSnap.empty) {
          continueHeroMovie = null;
          if (contSection) contSection.style.display = 'none';
          if (contList) contList.innerHTML = '';
        } else {
          const histItems = [];
          histSnap.forEach(doc => histItems.push(doc.data()));
          if (contList) {
            contList.innerHTML = histItems.map(m => {
              const epIdx = m.epIndex !== undefined ? m.epIndex : 0;
              const epLabel = m.epName || `Tập ${epIdx + 1}`;
              const savedSec = parseInt(localStorage.getItem(getResumeKey(m.slug, epIdx)) || '0', 10) || 0;
              const hasProgress = savedSec > 10;
              const progressPct = hasProgress ? Math.min(92, Math.max(14, Math.round((savedSec / 1800) * 100))) : 0;
              const subText = hasProgress ? `${epLabel} • ${formatSavedSeconds(savedSec)}` : epLabel;
              const safeSlug = escapeHtml(m.slug || '').replace(/'/g, '&#39;');
              const safeName = escapeHtml(m.name || 'Không rõ tên');
              return `
                <article class="shelf-card" onclick="openPlayer('${safeSlug}')">
                  <div class="shelf-poster-wrap">
                    <img src="${escapeHtml(formatImageUrl(m.poster_url || m.thumb_url))}" alt="${safeName}" loading="lazy">
                    ${hasProgress ? `<div class="shelf-progress-track"><div class="shelf-progress-fill" style="width:${progressPct}%;"></div></div>` : ''}
                  </div>
                  <div class="shelf-card-name">${safeName}</div>
                  <div class="shelf-card-sub">${escapeHtml(subText)}</div>
                </article>
              `;
            }).join('');
          }
          if (contSection) contSection.style.display = 'block';

          // Ưu tiên phim đang xem dở mới nhất lên Hero
          continueHeroMovie = histItems[0] || null;
          if (continueHeroMovie) {
            showContinueHero(continueHeroMovie);
          }
        }

        // Kệ Yêu thích
        if (favSnap.empty) {
          if (favSection) favSection.style.display = 'none';
          if (favList) favList.innerHTML = '';
        } else {
          const favItems = [];
          favSnap.forEach(doc => favItems.push(doc.data()));
          if (favList) {
            favList.innerHTML = favItems.map(m => {
              const safeSlug = escapeHtml(m.slug || '').replace(/'/g, '&#39;');
              const safeName = escapeHtml(m.name || 'Không rõ tên');
              return `
                <article class="shelf-card" onclick="openPlayer('${safeSlug}')">
                  <div class="shelf-poster-wrap">
                    <img src="${escapeHtml(formatImageUrl(m.poster_url || m.thumb_url))}" alt="${safeName}" loading="lazy">
                  </div>
                  <div class="shelf-card-name">${safeName}</div>
                  <div class="shelf-card-sub">Đã lưu trong tủ</div>
                </article>
              `;
            }).join('');
          }
          if (favSection) favSection.style.display = 'block';
        }
      } catch (err) {
        if (contSection) contSection.style.display = 'none';
        if (favSection) favSection.style.display = 'none';
      }
    }

    function showContinueHero(m) {
      if (!m) return;
      if (heroInterval) {
        clearInterval(heroInterval);
        heroInterval = null;
      }
      const epIdx = m.epIndex !== undefined ? m.epIndex : 0;
      const epLabel = m.epName || `Tập ${epIdx + 1}`;
      const savedSec = parseInt(localStorage.getItem(getResumeKey(m.slug, epIdx)) || '0', 10) || 0;
      const desc = savedSec > 10
        ? `Bạn đang xem dở ${epLabel} tại ${formatSavedSeconds(savedSec)}. Chạm để tiếp tục ngay.`
        : `Tiếp tục cày ${epLabel} của bộ phim bạn đang theo dõi gần nhất.`;

      const backdrop = document.getElementById('heroBackdrop');
      if (backdrop) {
        const img = formatImageUrl(m.thumb_url || m.poster_url);
        backdrop.style.backgroundImage = `url('${img}')`;
        backdrop.style.opacity = '1';
      }
      const badgeEl = document.getElementById('heroBadgeLabel');
      if (badgeEl) badgeEl.innerText = 'XEM TIẾP';
      const elYear = document.getElementById('heroYear');
      if (elYear) elYear.innerText = epLabel;
      const elTitle = document.getElementById('heroTitle');
      if (elTitle) elTitle.innerText = m.name || 'Tiếp tục xem';
      const elDesc = document.getElementById('heroDesc');
      if (elDesc) elDesc.innerText = desc;
      const playText = document.getElementById('heroPlayText');
      if (playText) playText.innerText = 'Xem tiếp';
      const btnPlay = document.getElementById('btnHeroPlay');
      if (btnPlay) btnPlay.onclick = () => openPlayer(m.slug);
    }

    // ========================================================
    // SKELETON LOADING & TẢI DANH SÁCH PHIM / HERO BANNER
    // ========================================================
    function renderSkeletonGrid(containerId, count = 8) {
      const wrap = document.getElementById(containerId);
      if (!wrap) return;
      let html = '';
      for (let i = 0; i < count; i++) {
        html += `
          <div class="skeleton-card" aria-hidden="true">
            <div class="skeleton-poster"></div>
            <div class="skeleton-line"></div>
            <div class="skeleton-line short"></div>
          </div>
        `;
      }
      wrap.innerHTML = html;
    }

    let heroInterval = null;
    let heroIndex = 0;

    async function fetchMovies(page = 1) {
      currentPage = page;
      renderSkeletonGrid('mainMovieGrid', 8);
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
            if (!continueHeroMovie) {
              startHeroBanner(trendingMoviesCache);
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

    async function filterByTopic(topicSlug, topicTitle, page = 1) {
      currentActiveTopic = { slug: topicSlug, title: topicTitle };
      currentPage = page;

      document.getElementById('sectionMainTitle').innerText = `${topicTitle} (Trang ${page})`;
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
        } else if (topicSlug === 'au-my') {
          url = `https://phimapi.com/v1/api/quoc-gia/au-my?page=${page}&limit=24`;
        } else if (topicSlug === 'chieu-rap') {
          url = `https://phimapi.com/v1/api/danh-sach/phim-le?page=${page}`;
        } else if (topicSlug === '4k') {
          url = `https://phimapi.com/v1/api/tim-kiem?keyword=4k&limit=24`;
        } else {
          url = `https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(topicTitle)}&limit=24`;
        }

        const res = await fetch(url);
        const data = await res.json();
        const items = (data.data && data.data.items) ? data.data.items : (data.items || []);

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

      const hotWrap = document.getElementById('hotMoviesList');
      const favWrap = document.getElementById('favMoviesList');

      const buildItem = (m, idx) => {
        const safeSlug = escapeHtml(m.slug || '').replace(/'/g, '&#39;');
        const safeName = escapeHtml(m.name || 'Không rõ tên');
        return `
          <div class="comm-list-item" onclick="openPlayer('${safeSlug}')">
            <span class="comm-rank-num ${idx === 0 ? 'top1' : ''}">${idx + 1}</span>
            <img src="${escapeHtml(formatImageUrl(m.thumb_url || m.poster_url))}" alt="${safeName}" loading="lazy">
            <span class="comm-list-title">${safeName}</span>
          </div>
        `;
      };

      if (hotWrap) hotWrap.innerHTML = movies.slice(0, 5).map(buildItem).join('');
      if (favWrap) favWrap.innerHTML = movies.slice(5, 10).map(buildItem).join('');

      loadRealCommunityComments();
    }

    function renderGrid(containerId, movies) {
      const wrap = document.getElementById(containerId);
      if (!wrap) return;
      wrap.innerHTML = movies.map(m => {
        const safeSlug = escapeHtml(m.slug || '').replace(/'/g, '&#39;');
        const safeName = escapeHtml(m.name || 'Không rõ tên');
        const yearText = m.year || 2026;
        const typeOrEp = m.episode_current || m.type || 'FHD';
        const safeMeta = escapeHtml(`${yearText} • ${typeOrEp}`);
        const safeEp = escapeHtml(m.episode_current || '');
        return `
          <article class="movie-card" onclick="openPlayer('${safeSlug}')">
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

    function startHeroBanner(movies) {
      if (!movies || movies.length === 0) return;
      if (heroInterval) clearInterval(heroInterval);
      heroIndex = 0;
      updateHeroView(movies[0]);
      heroInterval = setInterval(() => {
        if (continueHeroMovie) return;
        heroIndex = (heroIndex + 1) % movies.length;
        updateHeroView(movies[heroIndex]);
      }, 6000);
    }

    function updateHeroView(m) {
      if (!m) return;
      const backdrop = document.getElementById('heroBackdrop');
      if (backdrop) {
        const img = formatImageUrl(m.thumb_url || m.poster_url);
        backdrop.style.opacity = '0.3';
        setTimeout(() => {
          backdrop.style.backgroundImage = `url('${img}')`;
          backdrop.style.opacity = '1';
        }, 180);
      }

      const badgeEl = document.getElementById('heroBadgeLabel');
      if (badgeEl) badgeEl.innerText = 'THỊNH HÀNH';
      const elTitle = document.getElementById('heroTitle');
      if (elTitle) elTitle.innerText = m.name || 'Phim mới';
      const elYear = document.getElementById('heroYear');
      if (elYear) elYear.innerText = m.year || 2026;
      const elDesc = document.getElementById('heroDesc');
      if (elDesc) elDesc.innerText = `${m.origin_name ? m.origin_name + ' — ' : ''}Chất lượng sắc nét, xem mượt và dịu mắt cho buổi tối của bạn.`;
      const playText = document.getElementById('heroPlayText');
      if (playText) playText.innerText = 'Xem Ngay';
      const btnPlay = document.getElementById('btnHeroPlay');
      if (btnPlay) btnPlay.onclick = () => openPlayer(m.slug);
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

      let html = `<button type="button" class="page-btn" aria-label="Trang trước" ${current === 1 ? 'disabled' : ''} onclick="goToPage(${current - 1})">${prevSvg}</button>`;
      html += `<button type="button" class="page-btn ${current === 1 ? 'active' : ''}" onclick="goToPage(1)">1</button>`;

      let range = [];
      for (let i = Math.max(2, current - delta); i <= Math.min(total - 1, current + delta); i++) range.push(i);
      if (range.length > 0 && range[0] > 2) html += `<span style="color:var(--text-muted);padding:0 4px;">...</span>`;
      range.forEach(p => { html += `<button type="button" class="page-btn ${p === current ? 'active' : ''}" onclick="goToPage(${p})">${p}</button>`; });
      if (range.length > 0 && range[range.length - 1] < total - 1) html += `<span style="color:var(--text-muted);padding:0 4px;">...</span>`;
      if (total > 1) html += `<button type="button" class="page-btn ${current === total ? 'active' : ''}" onclick="goToPage(${total})">${total}</button>`;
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
    window.addEventListener('resize', () => renderPagination(currentPage, totalPages));

    window.onload = async () => {
      initInboxDotObserver();
      initPlayerScrollLockObserver();
      await syncGlobalClock();
      checkDisclaimerNotice();
      updateOnlinePresence();
      initPokeListener();
      initInboxListener();
      initWatchTimeTracker();
      initVideoProgressTracking();
      initDoubleTapAndShortcuts();
      if (typeof auth !== 'undefined' && auth && typeof auth.onAuthStateChanged === 'function') {
        auth.onAuthStateChanged((user) => {
          loadPersonalShelves(user);
        });
      }
      fetchMovies(1);
    };
