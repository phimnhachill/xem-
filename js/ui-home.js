    // ========================================================
    // TÌM KIẾM PHIM REALTIME
    // ========================================================
    const searchInput = document.getElementById('liveSearchInput');
    const dropdown = document.getElementById('searchResultsDropdown');
    const clearBtn = document.getElementById('searchClearBtn');
    let searchTimeout = null;

    searchInput.addEventListener('input', (e) => {
      const kw = e.target.value.trim();
      clearTimeout(searchTimeout);
      clearBtn.style.display = kw ? 'block' : 'none';
      if (!kw) { dropdown.style.display = 'none'; return; }
      
      searchTimeout = setTimeout(async () => {
        try {
          const res = await fetch(`https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(kw)}&limit=8`);
          const data = await res.json();
          if (data && data.data && data.data.items && data.data.items.length > 0) {
            dropdown.innerHTML = data.data.items.map(m => `
              <div class="search-item" onclick="openPlayer('${m.slug}'); closeSearch();">
                <img src="${formatImageUrl(m.poster_url)}">
                <div style="flex:1; overflow:hidden;">
                  <div style="font-weight:700;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${m.name}</div>
                  <div style="font-size:0.75rem;color:var(--text-muted);">${m.year || 2026} • <span style="color:#38bdf8;">${m.episode_current || 'FHD'}</span></div>
                </div>
              </div>
            `).join('');
            dropdown.style.display = 'block';
          } else {
            dropdown.innerHTML = `<div style="padding:16px;text-align:center;color:var(--text-muted);font-size:0.88rem;">Không tìm thấy phim!</div>`;
            dropdown.style.display = 'block';
          }
        } catch (err) {}
      }, 300);
    });

    function clearSearchInput(e) {
      e.stopPropagation();
      searchInput.value = '';
      clearBtn.style.display = 'none';
      dropdown.style.display = 'none';
      searchInput.focus();
    }
    function closeSearch() {
      dropdown.style.display = 'none';
      searchInput.value = '';
      clearBtn.style.display = 'none';
      searchInput.blur();
    }
    document.addEventListener('click', (e) => { if(!e.target.closest('.search-box')) dropdown.style.display='none'; });

    // ========================================================
    // TẢI DANH SÁCH PHIM & PHÂN TRANG & HERO BANNER
    // ========================================================
    let heroInterval = null;
    let heroIndex = 0;

    async function fetchMovies(page = 1) {
      currentPage = page;
      document.getElementById('mainMovieGrid').innerHTML = `<p style="padding:20px;grid-column:1/-1;text-align:center;">Đang tải danh sách phim...</p>`;
      try {
        const res = await fetch(`https://phimapi.com/danh-sach/phim-moi-cap-nhat?page=${page}`);
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          if (data.pagination) totalPages = data.pagination.totalPages;
          allMoviesCache = data.items;
          renderGrid('mainMovieGrid', data.items);
          renderPagination(currentPage, totalPages);
          if (page === 1) {
            startHeroBanner(data.items.slice(0, 6));
            renderCommunityWidgets(data.items);
          }
        }
      } catch (e) {}
    }

 let currentActiveTopic = null; 

    async function filterByTopic(topicSlug, topicTitle, page = 1) {
      currentActiveTopic = { slug: topicSlug, title: topicTitle };
      currentPage = page;

      document.getElementById('sectionMainTitle').innerText = `${topicTitle} (Trang ${page})`;
      document.getElementById('mainMovieGrid').innerHTML = `<p style="padding:20px;grid-column:1/-1;text-align:center;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải ${topicTitle}...</p>`;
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
          document.getElementById('mainMovieGrid').innerHTML = `<p style="padding:20px;grid-column:1/-1;text-align:center;">Chưa có dữ liệu cho mục này!</p>`;
          renderPagination(1, 0);
        }
      } catch (e) {
        showToast("Lỗi tải danh mục phim!", true);
      }
    }

    function renderCommunityWidgets(movies) {
      if (!movies || movies.length === 0) return;

      const hotWrap = document.getElementById('hotMoviesList');
      const favWrap = document.getElementById('favMoviesList');

      if (hotWrap) {
        hotWrap.innerHTML = movies.slice(0, 5).map((m, idx) => `
          <div class="comm-list-item" onclick="openPlayer('${m.slug}')">
            <span class="comm-rank-num ${idx === 0 ? 'top1' : ''}">${idx + 1}</span>
            <img src="${formatImageUrl(m.thumb_url || m.poster_url)}" style="width:28px;height:38px;border-radius:4px;object-fit:cover;">
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${m.name}</span>
          </div>
        `).join('');
      }

      if (favWrap) {
        favWrap.innerHTML = movies.slice(5, 10).map((m, idx) => `
          <div class="comm-list-item" onclick="openPlayer('${m.slug}')">
            <span class="comm-rank-num ${idx === 0 ? 'top1' : ''}">${idx + 1}</span>
            <img src="${formatImageUrl(m.thumb_url || m.poster_url)}" style="width:28px;height:38px;border-radius:4px;object-fit:cover;">
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${m.name}</span>
          </div>
        `).join('');
      }

      loadRealCommunityComments();
    }
    function renderGrid(containerId, movies) {
      const wrap = document.getElementById(containerId);
      if (!wrap) return;
      wrap.innerHTML = movies.map(m => `
        <div class="movie-card" onclick="openPlayer('${m.slug}')">
          <div class="movie-poster-wrap"><img src="${formatImageUrl(m.poster_url)}" loading="lazy"><span class="badge-episode">${m.episode_current || 'FHD'}</span></div>
          <div class="movie-info"><div class="movie-name">${m.name}</div><div class="movie-meta"><span>${m.year||2026}</span></div></div>
        </div>`).join('');
    }

    function startHeroBanner(movies) {
      if (!movies || movies.length === 0) return;
      if (heroInterval) clearInterval(heroInterval);
      heroIndex = 0;
      updateHeroView(movies[0]);
      heroInterval = setInterval(() => {
        heroIndex = (heroIndex + 1) % movies.length;
        updateHeroView(movies[heroIndex]);
      }, 5000);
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
        }, 200);
      }

      const elTitle = document.getElementById('heroTitle');
      if (elTitle) elTitle.innerText = m.name;
      const elYear = document.getElementById('heroYear');
      if (elYear) elYear.innerText = m.year || 2026;
      const elDesc = document.getElementById('heroDesc');
      if (elDesc) elDesc.innerText = `Tuyệt phẩm "${m.name}" (${m.origin_name || 'Bản quyền'}) đang làm mưa làm gió. Xem ngay với hình ảnh siêu sắc nét, không quảng cáo rác.`;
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
      let html = `<button class="page-btn" ${current === 1 ? 'disabled' : ''} onclick="goToPage(${current - 1})"><i class="fa-solid fa-chevron-left"></i></button>`;
      html += `<button class="page-btn ${current === 1 ? 'active' : ''}" onclick="goToPage(1)">1</button>`;
      
      let range = [];
      for (let i = Math.max(2, current - delta); i <= Math.min(total - 1, current + delta); i++) range.push(i);
      if (range.length > 0 && range[0] > 2) html += `<span style="color:var(--text-muted);padding:0 4px;">...</span>`;
      range.forEach(p => { html += `<button class="page-btn ${p === current ? 'active' : ''}" onclick="goToPage(${p})">${p}</button>`; });
      if (range.length > 0 && range[range.length - 1] < total - 1) html += `<span style="color:var(--text-muted);padding:0 4px;">...</span>`;
      if (total > 1) html += `<button class="page-btn ${current === total ? 'active' : ''}" onclick="goToPage(${total})">${total}</button>`;
      html += `<button class="page-btn" ${current === total ? 'disabled' : ''} onclick="goToPage(${current + 1})"><i class="fa-solid fa-chevron-right"></i></button>`;
      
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
      await syncGlobalClock();
      checkDisclaimerNotice();
      updateOnlinePresence();
      initPokeListener();
      initInboxListener();
      initWatchTimeTracker();
      initVideoProgressTracking();
      initDoubleTapAndShortcuts();
      fetchMovies(1);
    };
