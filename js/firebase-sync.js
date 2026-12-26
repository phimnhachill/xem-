    // ========================================================
    // ĐỊNH VỊ CƠ BẢN (CHỈ LẤY THÀNH PHỐ, CACHE LOCALSTORAGE + COOLDOWN 429)
    // ========================================================
    const GEO_CACHE_KEY = 'phimnha_geo_cache_v1';
    const GEO_COOLDOWN_KEY = 'phimnha_geo_cooldown_until';
    const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
    const GEO_COOLDOWN_MS = 6 * 60 * 60 * 1000;

    function normalizeLocationCity(raw) {
      const val = typeof raw === 'string' ? raw.trim() : '';
      if (!val || val === '---' || val === 'Ẩn danh' || /^đang (dò tìm|lấy vị trí|tải)/i.test(val)) {
        return 'Trái Đất';
      }
      return val;
    }

    async function fetchMyLocationInfo() {
      myLocationData.org = "";
      const now = Date.now();
      let staleCachedCity = '';
      try {
        const rawCache = localStorage.getItem(GEO_CACHE_KEY);
        if (rawCache) {
          const parsed = JSON.parse(rawCache);
          if (parsed && typeof parsed.city === 'string' && parsed.city) {
            const cleanCached = normalizeLocationCity(parsed.city);
            if (cleanCached !== 'Trái Đất') staleCachedCity = cleanCached;
            if (now - (parsed.ts || 0) < GEO_CACHE_TTL_MS) {
              myLocationData.city = cleanCached;
              return;
            }
          }
        }
        const cooldownUntil = Number(localStorage.getItem(GEO_COOLDOWN_KEY) || 0);
        if (cooldownUntil > now) {
          myLocationData.city = staleCachedCity || normalizeLocationCity(myLocationData.city);
          return;
        }
      } catch (e) {}

      let timer = null;
      try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        if (controller) timer = setTimeout(() => controller.abort(), 4500);
        const res = await fetch('https://ipapi.co/json/', controller ? { signal: controller.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (res.status === 429 || !res.ok) {
          try { localStorage.setItem(GEO_COOLDOWN_KEY, String(now + GEO_COOLDOWN_MS)); } catch (e) {}
          myLocationData.city = staleCachedCity || "Trái Đất";
          return;
        }
        const data = await res.json();
        if (data && data.city) {
          myLocationData.city = normalizeLocationCity(`${data.city}, ${data.country_code || 'VN'}`);
          try {
            localStorage.setItem(GEO_CACHE_KEY, JSON.stringify({ city: myLocationData.city, ts: now }));
            localStorage.removeItem(GEO_COOLDOWN_KEY);
          } catch (e) {}
        } else {
          myLocationData.city = staleCachedCity || "Trái Đất";
        }
      } catch (e) {
        if (timer) clearTimeout(timer);
        try { localStorage.setItem(GEO_COOLDOWN_KEY, String(now + GEO_COOLDOWN_MS)); } catch (err) {}
        myLocationData.city = staleCachedCity || "Trái Đất";
      }
      myLocationData.org = "";
    }
    fetchMyLocationInfo();

    // ========================================================
    // HỆ THỐNG 10 DIỆN MẠO ADMIN ĐỘC QUYỀN (uid === ADMIN_UID)
    // ========================================================
    const ADMIN_THEME_STORAGE_KEY = 'phimnha_admin_theme_v1';
    const DEFAULT_ADMIN_THEME = 'obsidian-gold';
    const ADMIN_THEMES = [
      { id: 'obsidian-gold',   name: 'Cuống Vé Hoàng Gia', tag: 'Vương miện · Vé VIP',    watermark: 'NO. 001 · VIP', dot: '#e8c07d' },
      { id: 'ink-mountain',    name: 'Thủy Mặc Hắc Y',     tag: 'Vệt mực · Ấn chu sa',    watermark: 'MỰC · 01',      dot: '#c8cfd8' },
      { id: 'crimson-eclipse', name: 'Nhật Thực Đỏ Máu',   tag: 'Vòng nhật thực · Kiếm',  watermark: 'ECLIPSE · 00',  dot: '#e03242' },
      { id: 'cinema-35mm',     name: 'Cuộn Phim 35mm',     tag: 'Thước phim · Bánh xe',   watermark: '35MM · 5219',   dot: '#f2c47d' },
      { id: 'emerald-jade',    name: 'Bích Ngọc Trầm',     tag: 'Lệnh bài · Tua ngọc',    watermark: 'NGỌC · ẤN',     dot: '#4fd1a5' },
      { id: 'frost-noel',      name: 'Đêm Đông Tuyết Rơi', tag: 'Mái tuyết · Bông băng',  watermark: 'NOEL · 24.12',  dot: '#dce8f5' },
      { id: 'silver-noir',     name: 'Bạch Kim Noir',      tag: 'Rèm mành · Spotlight',   watermark: 'NOIR · 1954',   dot: '#d4d4d8' },
      { id: 'imperial-tet',    name: 'Sơn Mài Cành Đào',   tag: 'Sơn mài · Nhánh đào',    watermark: 'XUÂN · BÍNH',   dot: '#f0c96d' },
      { id: 'amethyst-velvet', name: 'Nhung Tím Đêm Muộn', tag: 'Trăng lưỡi liềm · Sao',  watermark: 'NOCTURNE · IX', dot: '#b794f4' },
      { id: 'bronze-deco',     name: 'Đồng Thau Premiere', tag: 'Art Deco 1920 · Quạt',   watermark: 'PREMIERE · 20', dot: '#c9945a' }
    ];

    // Họa tiết SVG tĩnh độc bản cho từng badge (tuyệt đối không nối input người dùng)
    const ADMIN_BADGE_ORNAMENTS = {
      'obsidian-gold':
        '<svg class="adm-orn adm-orn-crown" viewBox="0 0 18 11" fill="none">' +
          '<path d="M2 9.5 1 3.2 5.4 6 9 1.4 12.6 6 17 3.2 16 9.5Z" fill="#e8c07d" stroke="#1a0709" stroke-width="0.9" stroke-linejoin="round"/>' +
          '<circle cx="9" cy="1.4" r="1" fill="#fff3d1"/>' +
          '<line x1="2.4" y1="8.6" x2="15.6" y2="8.6" stroke="#9e111d" stroke-width="1"/>' +
        '</svg>',
      'ink-mountain':
        '<svg class="adm-orn adm-orn-ink-brush" viewBox="0 0 92 24" preserveAspectRatio="none" fill="none">' +
          '<path d="M10 13.5C15 5 26 2.5 46 3.5C64 4.3 79 4.5 91 11.5C82 18.5 67 21 46 20.5C27 20 15 19.5 8 15.5Z" fill="#0d0e12" fill-opacity="0.92"/>' +
          '<path d="M14 5.5C32 3.2 60 3.2 84 9.5" stroke="#c8cfd8" stroke-opacity="0.34" stroke-width="0.8" stroke-linecap="round"/>' +
          '<path d="M18 19C38 20.2 62 19.5 82 14.8" stroke="#c8cfd8" stroke-opacity="0.24" stroke-width="0.7" stroke-linecap="round"/>' +
        '</svg>' +
        '<svg class="adm-orn adm-orn-seal" viewBox="0 0 14 14" fill="none">' +
          '<rect x="1" y="1" width="12" height="12" rx="1.6" fill="#9e1b24" stroke="#e4e8ee" stroke-opacity="0.55" stroke-width="0.8"/>' +
          '<path d="M4.2 4.5H9.8M7 3.5V10.5M4.6 7.4H9.4M4.5 10.2H9.5" stroke="#fceef0" stroke-width="0.95" stroke-linecap="square"/>' +
        '</svg>',
      'crimson-eclipse':
        '<svg class="adm-orn adm-orn-eclipse" viewBox="0 0 18 18" fill="none">' +
          '<circle cx="9" cy="9" r="6.8" stroke="#e03242" stroke-opacity="0.45" stroke-width="1"/>' +
          '<path class="adm-spin-slow" d="M9 2.2A6.8 6.8 0 0 1 15.6 7.5" stroke="#ff7a85" stroke-width="1.4" stroke-linecap="round"/>' +
          '<circle cx="9" cy="9" r="5" fill="#090405" stroke="#c92230" stroke-width="0.9"/>' +
          '<path d="M11.6 4.9A5 5 0 0 1 13.6 10.8" stroke="#ffe4e6" stroke-width="0.9" stroke-linecap="round"/>' +
        '</svg>' +
        '<span class="adm-orn adm-orn-blade"></span>',
      'cinema-35mm':
        '<svg class="adm-orn adm-orn-reel" viewBox="0 0 16 16" fill="none">' +
          '<g class="adm-spin-reel">' +
            '<circle cx="8" cy="8" r="6.8" fill="#1a130c" stroke="#f2c47d" stroke-width="1.1"/>' +
            '<circle cx="8" cy="8" r="1.4" fill="#f2c47d"/>' +
            '<circle cx="8" cy="4.2" r="1.15" fill="#d9a45b"/>' +
            '<circle cx="11.6" cy="6.8" r="1.15" fill="#d9a45b"/>' +
            '<circle cx="10.2" cy="11.1" r="1.15" fill="#d9a45b"/>' +
            '<circle cx="5.8" cy="11.1" r="1.15" fill="#d9a45b"/>' +
            '<circle cx="4.4" cy="6.8" r="1.15" fill="#d9a45b"/>' +
          '</g>' +
        '</svg>',
      'emerald-jade':
        '<svg class="adm-orn adm-orn-jade-loop" viewBox="0 0 14 7" fill="none">' +
          '<path d="M3 6.5A4 4 0 0 1 11 6.5" stroke="#d9c598" stroke-width="1.2" stroke-linecap="round"/>' +
          '<circle cx="7" cy="2.2" r="1.2" fill="#4fd1a5"/>' +
        '</svg>' +
        '<svg class="adm-orn adm-orn-tassel" viewBox="0 0 12 16" fill="none">' +
          '<circle cx="6" cy="2.6" r="1.8" fill="#c92230" stroke="#d9c598" stroke-width="0.8"/>' +
          '<path class="adm-tassel-sway" d="M6 4.4V13.8M4.3 5.2L3.5 13M7.7 5.2L8.5 13" stroke="#d9c598" stroke-width="0.95" stroke-linecap="round"/>' +
        '</svg>',
      'frost-noel':
        '<svg class="adm-orn adm-orn-snowcap" viewBox="0 0 70 8" preserveAspectRatio="none" fill="none">' +
          '<path d="M1 3.2C8 0.6 15 5.4 23 3C32 0.8 41 5.6 51 2.8C58 1 64 4.2 69 2.6V0.5H1Z" fill="#eef6ff" fill-opacity="0.92"/>' +
        '</svg>' +
        '<svg class="adm-orn adm-orn-flake" viewBox="0 0 14 14" fill="none">' +
          '<g class="adm-spin-slow" stroke="#eef6ff" stroke-width="1.05" stroke-linecap="round">' +
            '<line x1="7" y1="1.2" x2="7" y2="12.8"/>' +
            '<line x1="2" y1="4.1" x2="12" y2="9.9"/>' +
            '<line x1="12" y1="4.1" x2="2" y2="9.9"/>' +
            '<circle cx="7" cy="7" r="1.3" fill="#b8202f" stroke="none"/>' +
          '</g>' +
        '</svg>',
      'silver-noir':
        '<svg class="adm-orn adm-orn-noir-frame" viewBox="0 0 80 24" preserveAspectRatio="none" fill="none">' +
          '<path d="M2 8V2H10" stroke="#f4f4f5" stroke-width="1.5" stroke-linecap="square"/>' +
          '<path d="M78 16V22H70" stroke="#f4f4f5" stroke-width="1.5" stroke-linecap="square"/>' +
          '<path d="M78 6V2H74" stroke="#a1a1aa" stroke-opacity="0.55" stroke-width="1"/>' +
          '<path d="M2 18V22H6" stroke="#a1a1aa" stroke-opacity="0.55" stroke-width="1"/>' +
        '</svg>' +
        '<span class="adm-orn adm-orn-rec-dot"></span>',
      'imperial-tet':
        '<svg class="adm-orn adm-orn-peach" viewBox="0 0 22 18" fill="none">' +
          '<path d="M2 15.5C6.5 11.5 11.5 8 19.5 4.2" stroke="#f0c96d" stroke-width="1.15" stroke-linecap="round"/>' +
          '<path d="M8.5 10.5C9.5 7.5 11 5.8 13 4.8" stroke="#f0c96d" stroke-width="0.9" stroke-linecap="round"/>' +
          '<g fill="#f29db5">' +
            '<circle cx="7.4" cy="7.4" r="1.7"/><circle cx="10.2" cy="7.4" r="1.7"/><circle cx="8.8" cy="5.5" r="1.7"/><circle cx="8" cy="9.2" r="1.6"/><circle cx="9.8" cy="9.2" r="1.6"/>' +
          '</g>' +
          '<circle cx="8.9" cy="7.7" r="1" fill="#f0c96d"/>' +
          '<g fill="#f29db5">' +
            '<circle cx="15.8" cy="4.2" r="1.35"/><circle cx="18" cy="4.2" r="1.35"/><circle cx="16.9" cy="2.7" r="1.35"/><circle cx="16.3" cy="5.5" r="1.3"/><circle cx="17.6" cy="5.5" r="1.3"/>' +
          '</g>' +
          '<circle cx="16.9" cy="4.3" r="0.8" fill="#f0c96d"/>' +
        '</svg>',
      'amethyst-velvet':
        '<svg class="adm-orn adm-orn-moon" viewBox="0 0 18 18" fill="none">' +
          '<path d="M11.6 2.8A6.2 6.2 0 1 0 15.2 12.6A5.1 5.1 0 1 1 11.6 2.8Z" fill="#e2daf5" stroke="#b794f4" stroke-width="0.7"/>' +
          '<path class="adm-star-twinkle" d="M13.8 3.2 14.3 4.7 15.8 5.2 14.3 5.7 13.8 7.2 13.3 5.7 11.8 5.2 13.3 4.7Z" fill="#f1eaff"/>' +
        '</svg>',
      'bronze-deco':
        '<svg class="adm-orn adm-orn-deco-crest" viewBox="0 0 28 9" fill="none">' +
          '<path d="M2 8.5 7 4.2 14 1.2 21 4.2 26 8.5" stroke="#c9945a" stroke-width="1" fill="#110c07"/>' +
          '<line x1="14" y1="1.6" x2="14" y2="8.5" stroke="#f2e5ce" stroke-width="1"/>' +
          '<line x1="9.5" y1="3.4" x2="11.4" y2="8.5" stroke="#c9945a" stroke-width="0.85"/>' +
          '<line x1="18.5" y1="3.4" x2="16.6" y2="8.5" stroke="#c9945a" stroke-width="0.85"/>' +
        '</svg>'
    };

    // Cảnh nền SVG nghệ thuật cho thẻ hồ sơ .is-admin-dossier & live mini-card
    const ADMIN_DOSSIER_SCENES = {
      'obsidian-gold':
        '<svg class="adm-scene-svg" viewBox="0 0 400 260" preserveAspectRatio="none" fill="none">' +
          '<path d="M14 42V14H44M14 218V246H44M386 218V246H356" stroke="#e8c07d" stroke-opacity="0.22" stroke-width="1"/>' +
          '<path d="M20 46V20H48M380 214V240H352" stroke="#9e111d" stroke-opacity="0.34" stroke-width="0.9"/>' +
        '</svg>',
      'ink-mountain':
        '<svg class="adm-scene-svg adm-scene-mountains" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" fill="none">' +
          '<defs>' +
            '<linearGradient id="admInkG1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c8cfd8" stop-opacity="0.13"/><stop offset="100%" stop-color="#0c0d10" stop-opacity="0"/></linearGradient>' +
            '<linearGradient id="admInkG2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c8cfd8" stop-opacity="0.18"/><stop offset="100%" stop-color="#0c0d10" stop-opacity="0.06"/></linearGradient>' +
            '<linearGradient id="admInkG3" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1a1d24" stop-opacity="0.65"/><stop offset="100%" stop-color="#0c0d10" stop-opacity="0.9"/></linearGradient>' +
          '</defs>' +
          '<path class="adm-mtn-back" d="M-40 260C18 196 66 178 122 198C178 218 220 156 286 176C340 192 382 174 440 202V260Z" fill="url(#admInkG1)"/>' +
          '<path class="adm-mtn-mid" d="M-30 260C44 214 96 190 156 214C214 236 266 178 334 202C374 216 406 200 436 218V260Z" fill="url(#admInkG2)"/>' +
          '<path class="adm-mtn-front" d="M-20 260C52 228 118 216 184 232C252 248 310 212 420 228V260Z" fill="url(#admInkG3)"/>' +
        '</svg>',
      'crimson-eclipse':
        '<svg class="adm-scene-svg adm-scene-eclipse" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" fill="none">' +
          '<g class="adm-scene-rot-cw">' +
            '<circle cx="200" cy="88" r="64" stroke="#e03242" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="18 10 6 12"/>' +
          '</g>' +
          '<g class="adm-scene-rot-ccw">' +
            '<circle cx="200" cy="88" r="52" stroke="#ff7a85" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="32 22"/>' +
          '</g>' +
          '<line x1="18" y1="88" x2="382" y2="88" stroke="#e03242" stroke-opacity="0.16" stroke-width="1"/>' +
        '</svg>',
      'cinema-35mm':
        '<svg class="adm-scene-svg adm-scene-film" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" fill="none">' +
          '<g class="adm-film-drift" transform="rotate(-14 294 172)">' +
            '<rect x="242" y="28" width="94" height="270" fill="#d9a45b" fill-opacity="0.05" stroke="#d9a45b" stroke-opacity="0.18" stroke-width="1"/>' +
            '<line x1="258" y1="28" x2="258" y2="298" stroke="#d9a45b" stroke-opacity="0.16" stroke-width="1"/>' +
            '<line x1="320" y1="28" x2="320" y2="298" stroke="#d9a45b" stroke-opacity="0.16" stroke-width="1"/>' +
            '<rect x="246" y="42" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="246" y="74" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="246" y="106" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="246" y="138" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="246" y="170" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="246" y="202" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="324" y="42" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="324" y="74" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="324" y="106" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="324" y="138" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="324" y="170" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
            '<rect x="324" y="202" width="8" height="12" rx="1.5" fill="#d9a45b" fill-opacity="0.22"/>' +
          '</g>' +
        '</svg>',
      'emerald-jade':
        '<svg class="adm-scene-svg adm-scene-jade" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" fill="none">' +
          '<circle class="adm-jade-ripple r1" cx="200" cy="88" r="46" stroke="#4fd1a5" stroke-opacity="0.26" stroke-width="1.2"/>' +
          '<circle class="adm-jade-ripple r2" cx="200" cy="88" r="46" stroke="#d9c598" stroke-opacity="0.22" stroke-width="1"/>' +
          '<path d="M16 38L34 20H62M16 226L34 244H62M384 226L366 244H338" stroke="#4fd1a5" stroke-opacity="0.24" stroke-width="1.1"/>' +
        '</svg>',
      'frost-noel':
        '<svg class="adm-scene-svg adm-scene-frost" viewBox="0 0 400 260" preserveAspectRatio="xMidYMin slice" fill="none">' +
          '<path d="M0 9C52 1 104 14 162 7C222 0 280 12 340 5C368 2 386 7 400 4V0H0Z" fill="#dce8f5" fill-opacity="0.09"/>' +
          '<g transform="translate(52 68)" stroke="#dce8f5" stroke-opacity="0.22" stroke-width="1" stroke-linecap="round">' +
            '<line x1="0" y1="-22" x2="0" y2="22"/><line x1="-19" y1="-11" x2="19" y2="11"/><line x1="19" y1="-11" x2="-19" y2="11"/>' +
            '<path d="M-4 -15L0 -11L4 -15M-4 15L0 11L4 15M-14 -4L-10 -6L-11 -10M14 4L10 6L11 10M11 -10L10 -6L14 -4M-11 10L-10 6L-14 4"/>' +
          '</g>' +
          '<g transform="translate(338 164) scale(0.72)" stroke="#dce8f5" stroke-opacity="0.16" stroke-width="1.1" stroke-linecap="round">' +
            '<line x1="0" y1="-22" x2="0" y2="22"/><line x1="-19" y1="-11" x2="19" y2="11"/><line x1="19" y1="-11" x2="-19" y2="11"/>' +
            '<path d="M-4 -15L0 -11L4 -15M-4 15L0 11L4 15M-14 -4L-10 -6L-11 -10M14 4L10 6L11 10"/>' +
          '</g>' +
        '</svg>',
      'silver-noir':
        '<svg class="adm-scene-svg adm-scene-noir" viewBox="0 0 400 260" preserveAspectRatio="none" fill="none">' +
          '<defs>' +
            '<linearGradient id="admNoirSpot" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f4f4f5" stop-opacity="0.14"/><stop offset="55%" stop-color="#d4d4d8" stop-opacity="0.04"/><stop offset="100%" stop-color="#0b0b0c" stop-opacity="0"/></linearGradient>' +
          '</defs>' +
          '<polygon points="0,0 168,0 320,260 112,260" fill="url(#admNoirSpot)"/>' +
          '<g transform="rotate(-18 200 130)" fill="#f4f4f5" fill-opacity="0.032">' +
            '<rect x="-40" y="12" width="480" height="12"/>' +
            '<rect x="-40" y="42" width="480" height="12"/>' +
            '<rect x="-40" y="72" width="480" height="12"/>' +
            '<rect x="-40" y="102" width="480" height="12"/>' +
            '<rect x="-40" y="132" width="480" height="12"/>' +
            '<rect x="-40" y="162" width="480" height="12"/>' +
            '<rect x="-40" y="192" width="480" height="12"/>' +
          '</g>' +
        '</svg>',
      'imperial-tet':
        '<svg class="adm-scene-svg adm-scene-tet" viewBox="0 0 400 260" preserveAspectRatio="xMinYMin slice" fill="none">' +
          '<path d="M-12 96C26 78 58 64 96 48C118 39 138 30 162 24C138 34 118 44 96 55C60 72 28 88 -12 108Z" fill="#d9aa52" fill-opacity="0.34"/>' +
          '<path d="M46 66C74 70 98 82 124 98C100 86 76 76 46 72Z" fill="#d9aa52" fill-opacity="0.28"/>' +
          '<path d="M88 50C106 34 124 22 146 14C126 25 110 38 94 52Z" fill="#d9aa52" fill-opacity="0.26"/>' +
          '<g transform="translate(66 54)">' +
            '<g fill="#f29db5" fill-opacity="0.46"><ellipse cx="0" cy="-5.2" rx="3" ry="4.4"/><ellipse cx="5" cy="-1.6" rx="3" ry="4.4" transform="rotate(72 5 -1.6)"/><ellipse cx="3.1" cy="4.2" rx="3" ry="4.4" transform="rotate(144 3.1 4.2)"/><ellipse cx="-3.1" cy="4.2" rx="3" ry="4.4" transform="rotate(216 -3.1 4.2)"/><ellipse cx="-5" cy="-1.6" rx="3" ry="4.4" transform="rotate(288 -5 -1.6)"/></g>' +
            '<circle cx="0" cy="0" r="2.2" fill="#f7d88b" fill-opacity="0.82"/>' +
          '</g>' +
          '<g transform="translate(114 88) scale(0.76)">' +
            '<g fill="#f29db5" fill-opacity="0.42"><ellipse cx="0" cy="-5.2" rx="3" ry="4.4"/><ellipse cx="5" cy="-1.6" rx="3" ry="4.4" transform="rotate(72 5 -1.6)"/><ellipse cx="3.1" cy="4.2" rx="3" ry="4.4" transform="rotate(144 3.1 4.2)"/><ellipse cx="-3.1" cy="4.2" rx="3" ry="4.4" transform="rotate(216 -3.1 4.2)"/><ellipse cx="-5" cy="-1.6" rx="3" ry="4.4" transform="rotate(288 -5 -1.6)"/></g>' +
            '<circle cx="0" cy="0" r="2.1" fill="#f7d88b" fill-opacity="0.78"/>' +
          '</g>' +
          '<g transform="translate(140 24) scale(0.62)">' +
            '<g fill="#f29db5" fill-opacity="0.38"><ellipse cx="0" cy="-5.2" rx="3" ry="4.4"/><ellipse cx="5" cy="-1.6" rx="3" ry="4.4" transform="rotate(72 5 -1.6)"/><ellipse cx="3.1" cy="4.2" rx="3" ry="4.4" transform="rotate(144 3.1 4.2)"/><ellipse cx="-3.1" cy="4.2" rx="3" ry="4.4" transform="rotate(216 -3.1 4.2)"/><ellipse cx="-5" cy="-1.6" rx="3" ry="4.4" transform="rotate(288 -5 -1.6)"/></g>' +
            '<circle cx="0" cy="0" r="2" fill="#f7d88b" fill-opacity="0.75"/>' +
          '</g>' +
        '</svg>',
      'amethyst-velvet':
        '<svg class="adm-scene-svg adm-scene-velvet" viewBox="0 0 400 260" preserveAspectRatio="xMinYMin slice" fill="none">' +
          '<path d="M62 42A24 24 0 1 0 88 76A20.5 20.5 0 1 1 62 42Z" fill="#e2daf5" fill-opacity="0.11" stroke="#c4a6f7" stroke-opacity="0.46" stroke-width="1.05" stroke-linejoin="round"/>' +
          '<path class="adm-star-twinkle" d="M98 46L99.6 50.8L104.4 52.4L99.6 54L98 58.8L96.4 54L91.6 52.4L96.4 50.8Z" fill="#e2daf5" fill-opacity="0.62"/>' +
          '<path class="adm-star-twinkle" d="M44 96L45.1 99.2L48.3 100.3L45.1 101.4L44 104.6L42.9 101.4L39.7 100.3L42.9 99.2Z" fill="#b794f4" fill-opacity="0.58"/>' +
          '<path class="adm-star-twinkle" d="M332 142L333.2 145.6L336.8 146.8L333.2 148L332 151.6L330.8 148L327.2 146.8L330.8 145.6Z" fill="#e2daf5" fill-opacity="0.46"/>' +
        '</svg>',
      'bronze-deco':
        '<svg class="adm-scene-svg adm-scene-deco" viewBox="0 0 400 260" preserveAspectRatio="xMidYMin slice" fill="none">' +
          '<g stroke="#c9945a" stroke-opacity="0.22" stroke-width="1">' +
            '<line x1="200" y1="90" x2="200" y2="0"/>' +
            '<line x1="200" y1="90" x2="132" y2="0"/><line x1="200" y1="90" x2="268" y2="0"/>' +
            '<line x1="200" y1="90" x2="62" y2="12"/><line x1="200" y1="90" x2="338" y2="12"/>' +
            '<line x1="200" y1="90" x2="12" y2="54"/><line x1="200" y1="90" x2="388" y2="54"/>' +
            '<path d="M124 90A76 76 0 0 1 276 90"/>' +
            '<path d="M150 90A50 50 0 0 1 250 90" stroke="#f2e5ce" stroke-opacity="0.22"/>' +
          '</g>' +
          '<path d="M14 28H24V18H36M14 232H24V242H36M386 232H376V242H364" stroke="#f2e5ce" stroke-opacity="0.26" stroke-width="1.1"/>' +
        '</svg>'
    };

    function normalizeAdminThemeId(rawId) {
      const val = typeof rawId === 'string' ? rawId.trim() : '';
      return ADMIN_THEMES.some(t => t.id === val) ? val : DEFAULT_ADMIN_THEME;
    }

    function getAdminThemeMeta(themeId) {
      const validId = normalizeAdminThemeId(themeId);
      return ADMIN_THEMES.find(t => t.id === validId) || ADMIN_THEMES[0];
    }

    function getAdminBadgeOrnamentSvg(themeId) {
      const validId = normalizeAdminThemeId(themeId);
      return ADMIN_BADGE_ORNAMENTS[validId] || ADMIN_BADGE_ORNAMENTS[DEFAULT_ADMIN_THEME];
    }

    function getAdminDossierSceneSvg(themeId) {
      const validId = normalizeAdminThemeId(themeId);
      return ADMIN_DOSSIER_SCENES[validId] || ADMIN_DOSSIER_SCENES[DEFAULT_ADMIN_THEME];
    }

    let currentAdminTheme = (() => {
      try {
        return normalizeAdminThemeId(localStorage.getItem(ADMIN_THEME_STORAGE_KEY));
      } catch (e) {
        return DEFAULT_ADMIN_THEME;
      }
    })();
    let savedAdminTheme = currentAdminTheme;
    let isAdminThemeGridBound = false;

    function applyAdminThemeToDom(themeId = currentAdminTheme) {
      const validId = normalizeAdminThemeId(themeId);
      const meta = getAdminThemeMeta(validId);
      const ornamentHtml = getAdminBadgeOrnamentSvg(validId);
      const sceneHtml = getAdminDossierSceneSvg(validId);

      document.querySelectorAll('.role-badge-admin:not(.is-preview)').forEach(el => {
        el.setAttribute('data-admin-theme', validId);
        const ornEl = el.querySelector('.admin-badge-ornament');
        if (ornEl) {
          ornEl.innerHTML = ornamentHtml;
        } else {
          el.innerHTML = getAdminBadgeInnerHtml(validId, false);
        }
      });

      document.querySelectorAll(
        '.admin-avatar-frame, .online-user-avatar.is-admin-ring, .rank-avatar.is-admin-ring, .share-user-avatar.is-admin-ring, .comment-item.is-admin-comment, .top-cmt-card.is-admin-comment'
      ).forEach(el => {
        el.setAttribute('data-admin-theme', validId);
      });

      const editCard = document.getElementById('profileEditCard');
      if (editCard) {
        if (editCard.classList.contains('is-admin-edit')) editCard.setAttribute('data-admin-theme', validId);
        else editCard.removeAttribute('data-admin-theme');
      }
      const editScene = document.getElementById('adminEditScene');
      if (editScene) {
        editScene.innerHTML = (editCard && editCard.classList.contains('is-admin-edit')) ? sceneHtml : '';
      }

      const publicCard = document.getElementById('publicUserCard');
      if (publicCard) {
        if (publicCard.classList.contains('is-admin-dossier')) publicCard.setAttribute('data-admin-theme', validId);
        else publicCard.removeAttribute('data-admin-theme');
      }
      const dossierScene = document.getElementById('adminDossierScene');
      if (dossierScene) {
        dossierScene.innerHTML = (publicCard && publicCard.classList.contains('is-admin-dossier')) ? sceneHtml : '';
      }

      const pokeToast = document.getElementById('pokeNotification');
      if (pokeToast) {
        if (pokeToast.classList.contains('is-admin-toast')) pokeToast.setAttribute('data-admin-theme', validId);
        else pokeToast.removeAttribute('data-admin-theme');
      }

      const shareToast = document.getElementById('shareNotification');
      if (shareToast) {
        if (shareToast.classList.contains('is-admin-toast')) shareToast.setAttribute('data-admin-theme', validId);
        else shareToast.removeAttribute('data-admin-theme');
      }

      const watermarkEl = document.getElementById('adminDossierWatermark');
      if (watermarkEl) watermarkEl.textContent = meta.watermark;

      const themeSec = document.getElementById('adminThemeSection');
      if (themeSec) themeSec.setAttribute('data-admin-theme', validId);
      const curNameEl = document.getElementById('adminThemeCurrentName');
      if (curNameEl) curNameEl.textContent = meta.name;
      const dotEl = document.getElementById('adminThemeToggleDot');
      if (dotEl) dotEl.style.background = meta.dot;

      document.querySelectorAll('#adminThemeGrid .admin-theme-card').forEach(btn => {
        const selected = btn.dataset.themeId === validId;
        btn.classList.toggle('is-selected', selected);
        btn.setAttribute('aria-checked', String(selected));
      });
    }

    function setCachedAdminTheme(rawId, { persist = true, apply = true } = {}) {
      const validId = normalizeAdminThemeId(rawId);
      currentAdminTheme = validId;
      savedAdminTheme = validId;
      if (persist) {
        try { localStorage.setItem(ADMIN_THEME_STORAGE_KEY, validId); } catch (e) {}
      }
      if (apply) applyAdminThemeToDom(validId);
      return validId;
    }

    function renderAdminThemeSelector() {
      const grid = document.getElementById('adminThemeGrid');
      if (!grid) return;
      if (!isWebAdmin(currentUser)) {
        grid.innerHTML = '';
        return;
      }

      grid.innerHTML = ADMIN_THEMES.map(t => {
        const isSelected = t.id === currentAdminTheme;
        return `
          <button type="button" class="admin-theme-card${isSelected ? ' is-selected' : ''}" data-theme-id="${escapeHtml(t.id)}" data-admin-theme="${escapeHtml(t.id)}" role="radio" aria-checked="${isSelected ? 'true' : 'false'}">
            <span class="admin-mini-mist" aria-hidden="true"></span>
            <span class="admin-mini-scene" aria-hidden="true">${getAdminDossierSceneSvg(t.id)}</span>
            <span class="admin-mini-wm" aria-hidden="true">${escapeHtml(t.watermark)}</span>
            <span class="admin-mini-badge-stage">
              <span class="role-badge role-badge-admin is-preview" data-admin-theme="${escapeHtml(t.id)}" aria-hidden="true">${getAdminBadgeInnerHtml(t.id, true)}</span>
            </span>
            <span class="admin-theme-card-name">${escapeHtml(t.name)}</span>
            <span class="admin-theme-card-tag">${escapeHtml(t.tag)}</span>
          </button>
        `;
      }).join('');

      if (!isAdminThemeGridBound) {
        isAdminThemeGridBound = true;
        grid.addEventListener('click', (e) => {
          const card = e.target.closest('.admin-theme-card[data-theme-id]');
          if (!card || !isWebAdmin(currentUser)) return;
          selectAdminThemePreview(card.dataset.themeId);
        });
      }
      applyAdminThemeToDom(currentAdminTheme);
    }

    function toggleAdminThemeDrawer(forceOpen = null) {
      if (!isWebAdmin(currentUser)) return;
      const drawer = document.getElementById('adminThemeDrawer');
      const btn = document.getElementById('btnToggleAdminThemeDrawer');
      if (!drawer) return;
      const isOpenNow = drawer.style.display !== 'none';
      const nextOpen = forceOpen !== null ? Boolean(forceOpen) : !isOpenNow;
      drawer.style.display = nextOpen ? 'block' : 'none';
      if (btn) {
        btn.classList.toggle('is-open', nextOpen);
        btn.setAttribute('aria-expanded', String(nextOpen));
      }
      if (nextOpen) renderAdminThemeSelector();
    }

    function selectAdminThemePreview(themeId) {
      if (!isWebAdmin(currentUser)) return;
      currentAdminTheme = normalizeAdminThemeId(themeId);
      applyAdminThemeToDom(currentAdminTheme);
    }

    async function saveAdminTheme() {
      if (!isWebAdmin(currentUser)) return;
      const nextId = normalizeAdminThemeId(currentAdminTheme);
      const meta = getAdminThemeMeta(nextId);
      const saveBtn = document.getElementById('btnSaveAdminTheme');
      if (saveBtn) saveBtn.disabled = true;
      try {
        await db.collection('user_stats').doc(currentUser.uid).set({ adminTheme: nextId }, { merge: true });
        setCachedAdminTheme(nextId, { persist: true, apply: true });
        showToast(`Đã lưu diện mạo: ${meta.name}!`);
      } catch (e) {
        showToast("Lỗi lưu diện mạo Admin! Kiểm tra Firestore Rules.", true);
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    }

    function previewAdminDossier() {
      if (!isWebAdmin(currentUser)) return;
      const avt = sanitizeUrl(getMyAvatar(), defaultAvatar);
      const name = currentUser.displayName || (currentUser.email ? currentUser.email.split('@')[0] : 'Admin');
      const bioInput = document.getElementById('inputUserBio');
      const watchEl = document.getElementById('statWatchTime');
      const locEl = document.getElementById('statLocation');

      document.getElementById('publicModalAvatar').src = avt;
      document.getElementById('publicModalName').textContent = name;
      const pubBadge = document.getElementById('publicModalRoleBadge');
      if (pubBadge) {
        applyRoleBadgeElement(pubBadge, 'admin');
        pubBadge.style.display = 'inline-flex';
      }
      renderPublicBio(bioInput ? bioInput.value : '');
      document.getElementById('publicModalWatchTime').textContent = watchEl ? watchEl.textContent : '0 phút';
      document.getElementById('publicModalLocation').textContent = locEl ? locEl.textContent : 'Trái Đất';
      renderPublicStatusBadge(true);

      const statStrip = document.getElementById('publicStatStrip');
      if (statStrip) statStrip.style.display = 'grid';

      const publicMsgWrap = document.getElementById('publicAdminPokeMsgWrap');
      if (publicMsgWrap) publicMsgWrap.style.display = 'none';

      const btnPoke = document.getElementById('btnPublicPokeAction');
      if (btnPoke) {
        btnPoke.textContent = 'Đóng xem thử hồ sơ';
        btnPoke.onclick = (e) => {
          e.stopPropagation();
          closePublicUserModal();
        };
      }

      const card = document.getElementById('publicUserCard');
      const modal = document.getElementById('publicUserModal');
      if (card) {
        card.classList.remove('is-admin-dossier');
        void card.offsetWidth;
        card.classList.add('is-admin-dossier');
        card.setAttribute('data-admin-theme', currentAdminTheme);
      }
      const watermarkEl = document.getElementById('adminDossierWatermark');
      if (watermarkEl) watermarkEl.textContent = getAdminThemeMeta(currentAdminTheme).watermark;
      const dossierScene = document.getElementById('adminDossierScene');
      if (dossierScene) dossierScene.innerHTML = getAdminDossierSceneSvg(currentAdminTheme);
      if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('is-open');
      }
    }

    // ========================================================
    // CỤM NHẬN DIỆN ADMIN 4 TẦNG (VÉ VIP + ONLINE + ĐÓNG DẤU)
    // ========================================================
    const ADMIN_STAR_SVG = '<svg class="admin-avatar-star" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M6 0.6 7.45 4.55 11.4 6 7.45 7.45 6 11.4 4.55 7.45 0.6 6 4.55 4.55Z"/></svg>';
    const ADMIN_STAMP_COLORS = ['#ffd166', '#ff9f43', '#e5484d', '#e8c07d', '#ff9f43'];
    let isAdminBadgeStampBound = false;

    function isAdminCurrentlyOnline() {
      return Array.isArray(window.currentOnlineList) && window.currentOnlineList.some(u => isAdminUid(u && u.uid));
    }

    function getAdminBadgeInnerHtml(themeId = currentAdminTheme, isPreview = false) {
      const validId = normalizeAdminThemeId(themeId);
      const ornamentHtml = '<span class="admin-badge-ornament" aria-hidden="true">' + getAdminBadgeOrnamentSvg(validId) + '</span>';
      const faceHtml =
        '<span class="admin-ticket-face">' +
          '<span class="admin-ticket-foil" aria-hidden="true"></span>' +
          '<span class="admin-ticket-label">Admin</span>' +
        '</span>';
      if (isPreview) {
        return ornamentHtml + faceHtml;
      }
      return (
        ornamentHtml +
        faceHtml +
        '<span class="admin-badge-embers" aria-hidden="true">' +
          '<span class="admin-ember e1"></span>' +
          '<span class="admin-ember e2"></span>' +
          '<span class="admin-ember e3"></span>' +
        '</span>' +
        '<span class="admin-online-dot" aria-hidden="true"></span>'
      );
    }

    function renderAdminVipBadgeHtml() {
      const onlineCls = isAdminCurrentlyOnline() ? ' is-admin-online' : '';
      return `<span class="role-badge role-badge-admin${onlineCls}" data-admin-badge="1" data-admin-theme="${escapeHtml(currentAdminTheme)}" role="button" tabindex="0" aria-label="Huy hiệu Admin">${getAdminBadgeInnerHtml(currentAdminTheme, false)}</span>`;
    }

    function renderIdentityBadgeHtml(uid, isMember = false) {
      if (isAdminUid(uid)) return renderAdminVipBadgeHtml();
      return renderRoleBadgeHtml(uid, isMember);
    }

    function applyRoleBadgeElement(el, role) {
      if (!el) return;
      if (role === 'admin') {
        el.className = 'role-badge role-badge-admin' + (isAdminCurrentlyOnline() ? ' is-admin-online' : '');
        el.setAttribute('data-admin-badge', '1');
        el.setAttribute('data-admin-theme', currentAdminTheme);
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', 'Huy hiệu Admin');
        el.innerHTML = getAdminBadgeInnerHtml(currentAdminTheme, false);
      } else {
        el.removeAttribute('data-admin-badge');
        el.removeAttribute('data-admin-theme');
        el.removeAttribute('role');
        el.removeAttribute('tabindex');
        el.removeAttribute('aria-label');
        el.className = role === 'guest' ? 'role-badge role-badge-guest' : 'role-badge role-badge-member';
        el.textContent = role === 'guest' ? 'Khách' : 'Thành viên';
      }
    }

    function renderAdminAvatarWrapHtml(imgHtml, sizeClass = '') {
      const cls = sizeClass ? `admin-avatar-frame ${sizeClass}` : 'admin-avatar-frame';
      return `<span class="${cls}" data-admin-theme="${escapeHtml(currentAdminTheme)}"><span class="admin-avatar-halo" aria-hidden="true"></span>${imgHtml}${ADMIN_STAR_SVG}<span class="admin-avatar-online-dot" aria-hidden="true"></span></span>`;
    }

    function syncAdminOnlineState() {
      const online = isAdminCurrentlyOnline();
      document.querySelectorAll('.role-badge-admin, .is-admin-comment').forEach(el => {
        el.classList.toggle('is-admin-online', online);
      });
    }

    function triggerAdminBadgeStamp(badge) {
      if (!badge) return;
      const now = Date.now();
      if (badge._adminStampAt && now - badge._adminStampAt < 450) return;
      badge._adminStampAt = now;

      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }

      badge.classList.remove('is-stamping');
      void badge.offsetWidth;
      badge.classList.add('is-stamping');
      setTimeout(() => badge.classList.remove('is-stamping'), 360);

      const fx = document.createElement('span');
      fx.className = 'admin-stamp-fx';
      fx.setAttribute('aria-hidden', 'true');

      const ring = document.createElement('span');
      ring.className = 'admin-stamp-ring';
      fx.appendChild(ring);

      const angles = [-145, -95, -45, 25, 155];
      angles.forEach((deg, idx) => {
        const spark = document.createElement('span');
        spark.className = 'admin-stamp-spark';
        const rad = (deg + (Math.random() * 18 - 9)) * (Math.PI / 180);
        const dist = 15 + Math.random() * 9;
        spark.style.setProperty('--tx', `${Math.round(Math.cos(rad) * dist)}px`);
        spark.style.setProperty('--ty', `${Math.round(Math.sin(rad) * dist)}px`);
        spark.style.background = ADMIN_STAMP_COLORS[idx % ADMIN_STAMP_COLORS.length];
        fx.appendChild(spark);
      });

      badge.appendChild(fx);
      setTimeout(() => {
        if (fx.parentNode) fx.parentNode.removeChild(fx);
      }, 580);
    }

    function bindAdminBadgeStampDelegation() {
      if (isAdminBadgeStampBound) return;
      isAdminBadgeStampBound = true;
      document.addEventListener('click', (e) => {
        const badge = e.target.closest('.role-badge-admin[data-admin-badge="1"]');
        if (!badge) return;
        e.preventDefault();
        e.stopPropagation();
        triggerAdminBadgeStamp(badge);
      });
      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const badge = e.target.closest('.role-badge-admin[data-admin-badge="1"]');
        if (!badge) return;
        e.preventDefault();
        e.stopPropagation();
        triggerAdminBadgeStamp(badge);
      });
    }
    bindAdminBadgeStampDelegation();

    // ========================================================
    // HỒ SƠ CÁ NHÂN (CHỈ DÀNH CHO THÀNH VIÊN ĐÃ ĐĂNG NHẬP)
    // ========================================================
    let isPresetAvatarDelegationBound = false;
    let isCatCabinetDelegationBound = false;
    let activeCatAvatarFilter = 'all';
    let selectedPresetAvatarUrl = '';

    function getCatCatalogList() {
      if (typeof CAT_AVATAR_CATALOG !== 'undefined' && Array.isArray(CAT_AVATAR_CATALOG)) {
        return CAT_AVATAR_CATALOG;
      }
      return (presetAvatarsList || []).map((url, idx) => ({
        url,
        name: `Mèo #${idx + 1}`,
        group: 'Rạp phim'
      }));
    }

    function updateCatCabinetCaption(url) {
      const cap = document.getElementById('catCabinetCaption');
      if (!cap) return;
      const found = getCatCatalogList().find(c => c.url === url);
      cap.textContent = found ? `Đang chọn: ${found.name}` : 'Chọn chú mèo đại diện của bạn';
    }

    function renderCompactAvatarPresets(currentAvt) {
      const wrap = document.getElementById('avatarPresetsWrap');
      if (!wrap) return;
      const catalog = getCatCatalogList();
      const featured = catalog.slice(0, 5);
      const currentEntry = catalog.find(c => c.url === currentAvt);
      const displayList = (currentEntry && !featured.some(c => c.url === currentEntry.url))
        ? [currentEntry, ...featured.slice(0, 4)]
        : featured;
      const remainCount = Math.max(0, catalog.length - displayList.length);

      wrap.innerHTML = displayList.map(cat => {
        const safeUrl = sanitizeUrl(cat.url, defaultAvatar);
        const safeName = escapeHtml(cat.name);
        return `<img src="${escapeHtml(safeUrl)}" class="preset-img ${currentAvt === safeUrl ? 'active' : ''}" data-avatar-url="${escapeHtml(safeUrl)}" title="${safeName}" alt="${safeName}" loading="lazy" decoding="async">`;
      }).join('') + (remainCount > 0 ? `<button type="button" class="avatar-more-pill" onclick="toggleCatCabinet()" title="Mở Tủ 23 Mèo" aria-label="Xem thêm ${remainCount} avatar mèo">+${remainCount}</button>` : '');
    }

    function renderCatCabinetGrid() {
      const grid = document.getElementById('catCabinetGrid');
      if (!grid) return;
      const catalog = getCatCatalogList();
      const list = activeCatAvatarFilter === 'all'
        ? catalog
        : catalog.filter(c => c.group === activeCatAvatarFilter);

      grid.innerHTML = list.map(cat => {
        const safeUrl = sanitizeUrl(cat.url, defaultAvatar);
        const safeName = escapeHtml(cat.name);
        const isActive = selectedPresetAvatarUrl === safeUrl;
        return `
          <button type="button" class="cat-cabinet-item ${isActive ? 'active' : ''}" data-avatar-url="${escapeHtml(safeUrl)}" data-cat-name="${safeName}" title="${safeName}" aria-label="${safeName}">
            <img src="${escapeHtml(safeUrl)}" alt="${safeName}" loading="lazy" decoding="async">
          </button>
        `;
      }).join('');

      if (!isCatCabinetDelegationBound) {
        isCatCabinetDelegationBound = true;
        grid.addEventListener('click', (e) => {
          const btn = e.target.closest('.cat-cabinet-item[data-avatar-url]');
          if (!btn) return;
          selectPresetAvatar(btn.dataset.avatarUrl, btn);
        });
        grid.addEventListener('mouseover', (e) => {
          const btn = e.target.closest('.cat-cabinet-item[data-cat-name]');
          if (!btn) return;
          const cap = document.getElementById('catCabinetCaption');
          if (cap) cap.textContent = btn.dataset.catName;
        });
        grid.addEventListener('mouseleave', () => {
          updateCatCabinetCaption(selectedPresetAvatarUrl);
        });
      }
    }

    function toggleCatCabinet(forceOpen = null) {
      const drawer = document.getElementById('catCabinetDrawer');
      const btn = document.getElementById('btnToggleCatCabinet');
      if (!drawer) return;
      const isCurrentlyOpen = drawer.style.display !== 'none';
      const nextOpen = forceOpen !== null ? Boolean(forceOpen) : !isCurrentlyOpen;
      drawer.style.display = nextOpen ? 'block' : 'none';
      if (btn) {
        btn.classList.toggle('is-open', nextOpen);
        btn.setAttribute('aria-expanded', String(nextOpen));
        btn.textContent = nextOpen ? 'Thu gọn' : 'Tất cả (23)';
      }
      if (nextOpen) {
        renderCatCabinetGrid();
        updateCatCabinetCaption(selectedPresetAvatarUrl);
      }
    }

    function setCatAvatarFilter(group) {
      activeCatAvatarFilter = group || 'all';
      document.querySelectorAll('#catFilterRow .cat-filter-chip').forEach(chip => {
        chip.classList.toggle('active', chip.dataset.catGroup === activeCatAvatarFilter);
      });
      renderCatCabinetGrid();
    }

    function switchProfileTab(tabName) {
      const isAccount = tabName === 'account';
      const infoBtn = document.getElementById('profileTabBtnInfo');
      const accBtn = document.getElementById('profileTabBtnAccount');
      const infoPanel = document.getElementById('profileTabInfo');
      const accPanel = document.getElementById('profileTabAccount');
      if (infoBtn) {
        infoBtn.classList.toggle('active', !isAccount);
        infoBtn.setAttribute('aria-selected', String(!isAccount));
      }
      if (accBtn) {
        accBtn.classList.toggle('active', isAccount);
        accBtn.setAttribute('aria-selected', String(isAccount));
      }
      if (infoPanel) infoPanel.style.display = isAccount ? 'none' : 'block';
      if (accPanel) accPanel.style.display = isAccount ? 'block' : 'none';
    }

    function closeProfileModal() {
      if (currentAdminTheme !== savedAdminTheme) {
        currentAdminTheme = savedAdminTheme;
        applyAdminThemeToDom(savedAdminTheme);
      }
      const modal = document.getElementById('profileModal');
      if (!modal) return;
      modal.classList.remove('is-open');
      modal.style.display = 'none';
    }

    function closePublicUserModal() {
      closeAdminPokePopover();
      const modal = document.getElementById('publicUserModal');
      const card = document.getElementById('publicUserCard');
      if (card) {
        card.classList.remove('is-admin-dossier');
        card.removeAttribute('data-admin-theme');
      }
      if (!modal) return;
      modal.classList.remove('is-open');
      modal.style.display = 'none';
    }

    function setProfileBioPreview(bioText) {
      const el = document.getElementById('profileModalBioPreview');
      if (!el) return;
      const trimmed = typeof bioText === 'string' ? bioText.trim() : '';
      if (trimmed) {
        el.textContent = trimmed;
        el.style.display = 'block';
      } else {
        el.textContent = '';
        el.style.display = 'none';
      }
    }

    function openProfileModal() {
      if (!isSignedInMember()) return;
      const currentAvt = getMyAvatar();
      document.getElementById('profileModalAvatar').src = sanitizeUrl(currentAvt, defaultAvatar);
      document.getElementById('profileModalName').innerText = currentUser.displayName || (currentUser.email ? currentUser.email.split('@')[0] : 'Thành viên');
      document.getElementById('profileModalEmail').innerText = currentUser.email || '';
      const roleBadge = document.getElementById('profileModalRoleBadge');
      const adminFlag = isWebAdmin(currentUser);
      if (roleBadge) {
        applyRoleBadgeElement(roleBadge, adminFlag ? 'admin' : 'member');
      }
      const avatarWrap = document.getElementById('profileAvatarWrap');
      if (avatarWrap) {
        avatarWrap.classList.toggle('is-admin-avatar', adminFlag);
      }
      const editCard = document.getElementById('profileEditCard');
      if (editCard) {
        editCard.classList.toggle('is-admin-edit', adminFlag);
        if (adminFlag) editCard.setAttribute('data-admin-theme', currentAdminTheme);
        else editCard.removeAttribute('data-admin-theme');
      }
      const adminWishBox = document.getElementById('adminWishBox');
      if (adminWishBox) {
        adminWishBox.style.display = adminFlag ? 'block' : 'none';
      }
      const adminThemeSec = document.getElementById('adminThemeSection');
      if (adminThemeSec) {
        adminThemeSec.style.display = adminFlag ? 'block' : 'none';
        if (adminFlag) {
          toggleAdminThemeDrawer(false);
          applyAdminThemeToDom(currentAdminTheme);
        } else {
          const themeGrid = document.getElementById('adminThemeGrid');
          if (themeGrid) themeGrid.innerHTML = '';
        }
      }
      if (window.SeasonalFX && typeof window.SeasonalFX.syncAdminPreviewUI === 'function') {
        window.SeasonalFX.syncAdminPreviewUI();
      }
      document.getElementById('inputNewDisplayName').value = currentUser.displayName || '';
      document.getElementById('statLocation').textContent = normalizeLocationCity(myLocationData.city);
      switchProfileTab('info');

      selectedPresetAvatarUrl = sanitizeUrl(currentAvt, defaultAvatar);
      activeCatAvatarFilter = 'all';
      document.querySelectorAll('#catFilterRow .cat-filter-chip').forEach(chip => {
        chip.classList.toggle('active', chip.dataset.catGroup === 'all');
      });
      toggleCatCabinet(false);
      renderCompactAvatarPresets(selectedPresetAvatarUrl);

      const wrap = document.getElementById('avatarPresetsWrap');
      if (!isPresetAvatarDelegationBound && wrap) {
        isPresetAvatarDelegationBound = true;
        wrap.addEventListener('click', (e) => {
          const img = e.target.closest('.preset-img[data-avatar-url]');
          if (!img) return;
          selectPresetAvatar(img.dataset.avatarUrl, img);
        });
      }

      loadProfileStats();
      const modal = document.getElementById('profileModal');
      modal.style.display = 'flex';
      modal.classList.add('is-open');
    }

    function selectPresetAvatar(url, el) {
      const safeUrl = sanitizeUrl(url, '');
      if (!safeUrl) return;
      selectedPresetAvatarUrl = safeUrl;
      document.querySelectorAll('.preset-img, .cat-cabinet-item').forEach(x => {
        x.classList.toggle('active', x.dataset.avatarUrl === safeUrl);
      });
      document.getElementById('inputCustomAvatarUrl').value = safeUrl;
      updateCatCabinetCaption(safeUrl);
      renderCompactAvatarPresets(safeUrl);
    }

    const ALLOWED_AVATAR_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
    const MAX_AVATAR_FILE_BYTES = 3 * 1024 * 1024; // 3 MB

    function handleAvatarFileUpload(event) {
      if (!isSignedInMember()) return showToast("Vui lòng đăng nhập để đổi ảnh đại diện!", true);
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (!ALLOWED_AVATAR_MIMES.includes(file.type)) {
        event.target.value = '';
        return showToast("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP!", true);
      }
      if (file.size > MAX_AVATAR_FILE_BYTES) {
        event.target.value = '';
        return showToast("Ảnh quá lớn! Vui lòng chọn ảnh <= 3 MB.", true);
      }

      showToast("⏳ Đang xử lý ảnh...");
      const reader = new FileReader();
      reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
          const canvas = document.createElement('canvas');
          const MAX_SIZE = 128;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > MAX_SIZE) {
              height = Math.round(height * (MAX_SIZE / width));
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width = Math.round(width * (MAX_SIZE / height));
              height = MAX_SIZE;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.78);
          document.getElementById('profileModalAvatar').src = compressedDataUrl;
          document.getElementById('inputCustomAvatarUrl').value = compressedDataUrl;
          applyAvatarUpdate(compressedDataUrl);
        };
        img.onerror = function() {
          showToast("Không thể đọc tệp ảnh này!", true);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    async function applyAvatarUpdate(url) {
      if (!isSignedInMember()) return;
      const safeUrl = sanitizeUrl(url, '');
      if (!safeUrl) {
        return showToast("URL ảnh đại diện không hợp lệ! Chỉ chấp nhận https://, http:// hoặc ảnh tải lên.", true);
      }
      try {
        localStorage.setItem('phimnha_avatar_' + currentUser.uid, safeUrl);
        document.getElementById('profileModalAvatar').src = safeUrl;
        renderAuthUI(currentUser);

        db.collection('users').doc(currentUser.uid).set({ avatar: safeUrl }, { merge: true }).catch(() => {});
        db.collection('user_stats').doc(currentUser.uid).set({ avatar: safeUrl }, { merge: true }).catch(() => {});

        if (safeUrl.length < 2000 && !safeUrl.startsWith('data:')) {
          currentUser.updateProfile({ photoURL: safeUrl }).catch(() => {});
        }

        lastSyncedPresenceAvatar = null;
        updateLocalUserProfileCache(currentUser.uid, { avatar: safeUrl });
        updateOnlinePresence(true);
        updateCommentInputUI();
        refreshOpenCommentLists();
        showToast("Đã cập nhật ảnh đại diện mới!");
      } catch (e) {
        showToast("Lỗi thay đổi avatar!", true);
      }
    }

    function updateProfileAvatar() {
      const url = document.getElementById('inputCustomAvatarUrl').value.trim();
      if (!url) return showToast("Vui lòng chọn hoặc dán URL ảnh!", true);
      applyAvatarUpdate(url);
    }

    async function updateProfileName() {
      if (!isSignedInMember()) return;
      const newName = document.getElementById('inputNewDisplayName').value.trim();
      if (!newName) return showToast("Tên không được để trống!", true);
      if (newName.length > 40) return showToast("Tên hiển thị tối đa 40 ký tự!", true);
      try {
        await currentUser.updateProfile({ displayName: newName });
        db.collection('users').doc(currentUser.uid).set({ name: newName }, { merge: true }).catch(() => {});
        db.collection('user_stats').doc(currentUser.uid).set({ name: newName }, { merge: true }).catch(() => {});
        updateLocalUserProfileCache(currentUser.uid, { name: newName });
        updateOnlinePresence(false);
        document.getElementById('profileModalName').innerText = newName;
        renderAuthUI(currentUser);
        refreshOpenCommentLists();
        showToast("Đã cập nhật biệt danh!");
      } catch (e) {
        showToast("Lỗi cập nhật tên!", true);
      }
    }

    async function updateProfileBio() {
      if (!isSignedInMember()) return;
      const bio = document.getElementById('inputUserBio').value.trim().slice(0, 80);
      try {
        await db.collection('user_stats').doc(currentUser.uid).set({ bio: bio }, { merge: true });
        setProfileBioPreview(bio);
        showToast("Đã cập nhật tiểu sử!");
      } catch (e) {
        showToast("Lỗi lưu tiểu sử!", true);
      }
    }

    async function updateProfilePassword() {
      if (!isSignedInMember()) return;
      const newPass = document.getElementById('inputNewPassword').value;
      if (!newPass || newPass.length < 6) return showToast("Mật khẩu mới phải từ 6 ký tự trở lên!", true);
      try {
        await currentUser.updatePassword(newPass);
        document.getElementById('inputNewPassword').value = '';
        showToast("Đổi mật khẩu thành công!");
      } catch (err) {
        if (err.code === 'auth/requires-recent-login') {
          showToast("Vui lòng đăng xuất và đăng nhập lại để đổi mật khẩu!", true);
        } else {
          showToast("Lỗi đổi mật khẩu. Vui lòng thử lại!", true);
        }
      }
    }

    async function loadProfileStats() {
      if (!isSignedInMember()) return;
      try {
        const userDoc = await db.collection('users').doc(currentUser.uid).get();
        if (userDoc.exists && userDoc.data().avatar) {
          const safeAvt = sanitizeUrl(userDoc.data().avatar, defaultAvatar);
          localStorage.setItem('phimnha_avatar_' + currentUser.uid, safeAvt);
          document.getElementById('profileModalAvatar').src = safeAvt;
          renderAuthUI(currentUser);
        }

        const doc = await db.collection('user_stats').doc(currentUser.uid).get();
        if (doc.exists) {
          const data = doc.data();
          updateLocalUserProfileCache(targetUid, { name: data.name, avatar: data.avatar });
          const totalMin = Math.round(data.watchMinutes || 0);
          const hours = Math.floor(totalMin / 60);
          const mins = totalMin % 60;
          document.getElementById('statWatchTime').innerText = hours > 0 ? `${hours}h ${mins}p` : `${mins} phút`;
          const cleanBio = typeof data.bio === 'string' ? data.bio.trim() : '';
          document.getElementById('inputUserBio').value = cleanBio;
          setProfileBioPreview(cleanBio);
          const savedCity = data.locationInfo && data.locationInfo.city ? normalizeLocationCity(data.locationInfo.city) : 'Trái Đất';
          const resolvedCity = savedCity !== 'Trái Đất' ? savedCity : normalizeLocationCity(myLocationData.city);
          document.getElementById('statLocation').textContent = resolvedCity;
          if (isAdminUid(currentUser.uid) && data.adminTheme) {
            setCachedAdminTheme(data.adminTheme, { persist: true, apply: true });
          }
        } else {
          setProfileBioPreview('');
          document.getElementById('statLocation').textContent = normalizeLocationCity(myLocationData.city);
        }
        const favSnap = await db.collection('users').doc(currentUser.uid).collection('favorites').get();
        document.getElementById('statFavoritesCount').innerText = favSnap.size;
      } catch (e) {
        document.getElementById('statLocation').textContent = normalizeLocationCity(myLocationData.city);
      }
    }

    function logoutAccount() {
      if (confirm("Bạn có chắc muốn đăng xuất?")) {
        anonSignInAttempted = false;
        stopPresenceHeartbeat();
        if (window.SeasonalFX && typeof window.SeasonalFX.clearAdminPreview === 'function') {
          window.SeasonalFX.clearAdminPreview();
        }
        auth.signOut();
        closeProfileModal();
        showToast("Đã đăng xuất tài khoản.");
      }
    }

    function renderPublicStatusBadge(isOnline) {
      const statusEl = document.getElementById('publicModalStatus');
      if (!statusEl) return;
      statusEl.classList.toggle('is-online', Boolean(isOnline));
      statusEl.classList.toggle('is-offline', !isOnline);
      statusEl.innerHTML = `<span class="public-status-dot" aria-hidden="true"></span><span>${isOnline ? 'Trực tuyến' : 'Ngoại tuyến'}</span>`;
    }

    function renderPublicBio(rawBio) {
      const bioEl = document.getElementById('publicModalBio');
      if (!bioEl) return;
      const trimmed = typeof rawBio === 'string' ? rawBio.trim() : '';
      if (trimmed) {
        bioEl.textContent = `"${trimmed}"`;
        bioEl.style.display = 'block';
      } else {
        bioEl.textContent = '';
        bioEl.style.display = 'none';
      }
    }

    async function viewUserProfile(targetUid, targetName, targetAvatar) {
      if (!targetUid) return;
      if (isSignedInMember() && targetUid === currentUser.uid) {
        return openProfileModal();
      }

      const isAdminTarget = isAdminUid(targetUid);
      const onlineMatch = (window.currentOnlineList || []).find(u => u && u.uid === targetUid);
      const isGuestTarget = !isAdminTarget && ((onlineMatch && !onlineMatch.isMember) || String(targetUid).startsWith('guest_'));

      document.getElementById('publicModalAvatar').src = sanitizeUrl(targetAvatar, defaultAvatar);
      document.getElementById('publicModalName').textContent = (targetName || 'Người dùng').trim() || 'Người dùng';

      const pubBadge = document.getElementById('publicModalRoleBadge');
      if (pubBadge) {
        if (isAdminTarget) {
          applyRoleBadgeElement(pubBadge, 'admin');
          pubBadge.style.display = 'inline-flex';
        } else if (isGuestTarget) {
          applyRoleBadgeElement(pubBadge, 'guest');
          pubBadge.style.display = 'inline-flex';
        } else {
          applyRoleBadgeElement(pubBadge, 'member');
          pubBadge.style.display = 'inline-flex';
        }
      }

      renderPublicBio('');
      document.getElementById('publicModalWatchTime').textContent = '0 phút';
      document.getElementById('publicModalLocation').textContent = 'Trái Đất';
      renderPublicStatusBadge(Boolean(onlineMatch));

      const statStrip = document.getElementById('publicStatStrip');
      if (statStrip) {
        statStrip.style.display = isGuestTarget ? 'none' : 'grid';
      }

      const publicMsgWrap = document.getElementById('publicAdminPokeMsgWrap');
      const publicMsgInput = document.getElementById('publicAdminPokeMsg');
      const isAdminViewer = isWebAdmin(currentUser);
      if (publicMsgWrap) {
        publicMsgWrap.style.display = isAdminViewer ? 'block' : 'none';
      }
      if (publicMsgInput) {
        publicMsgInput.value = '';
        publicMsgInput.onkeydown = isAdminViewer ? (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const customNote = publicMsgInput.value;
            publicMsgInput.value = '';
            closeAdminPokePopover();
            pokeUser(targetUid, targetName, 'normal', customNote);
          }
        } : null;
      }

      const btnPoke = document.getElementById('btnPublicPokeAction');
      if (btnPoke) {
        btnPoke.textContent = '👉 Chọc bạn này ngay!';
        btnPoke.onclick = (e) => {
          e.stopPropagation();
          if (isWebAdmin(currentUser) && typeof openAdminPokePopover === 'function') {
            const draftNote = publicMsgInput ? publicMsgInput.value : '';
            openAdminPokePopover(btnPoke, targetUid, targetName, draftNote);
          } else {
            pokeUser(targetUid, targetName);
          }
        };
      }

      const card = document.getElementById('publicUserCard');
      const modal = document.getElementById('publicUserModal');
      if (card) {
        card.classList.remove('is-admin-dossier');
        card.removeAttribute('data-admin-theme');
        if (isAdminTarget) {
          void card.offsetWidth;
          card.classList.add('is-admin-dossier');
          card.setAttribute('data-admin-theme', currentAdminTheme);
          const watermarkEl = document.getElementById('adminDossierWatermark');
          if (watermarkEl) watermarkEl.textContent = getAdminThemeMeta(currentAdminTheme).watermark;
          const dossierScene = document.getElementById('adminDossierScene');
          if (dossierScene) dossierScene.innerHTML = getAdminDossierSceneSvg(currentAdminTheme);
        } else {
          const dossierScene = document.getElementById('adminDossierScene');
          if (dossierScene) dossierScene.innerHTML = '';
        }
      }
      if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('is-open');
      }

      if (isGuestTarget) return;

      try {
        const doc = await db.collection('user_stats').doc(targetUid).get();
        if (doc.exists) {
          const data = doc.data();
          updateLocalUserProfileCache(targetUid, { name: data.name, avatar: data.avatar });
          const totalMin = Math.round(data.watchMinutes || 0);
          const hours = Math.floor(totalMin / 60);
          const mins = totalMin % 60;
          document.getElementById('publicModalWatchTime').textContent = hours > 0 ? `${hours}h ${mins}p` : `${mins} phút`;
          renderPublicBio(data.bio || '');
          if (data.avatar) document.getElementById('publicModalAvatar').src = sanitizeUrl(data.avatar, defaultAvatar);
          document.getElementById('publicModalLocation').textContent = normalizeLocationCity(data.locationInfo && data.locationInfo.city);
          if (isAdminTarget && data.adminTheme) {
            setCachedAdminTheme(data.adminTheme, { persist: true, apply: true });
          }
        } else {
          document.getElementById('publicModalWatchTime').textContent = '0 phút';
          renderPublicBio('');
          document.getElementById('publicModalLocation').textContent = 'Trái Đất';
        }
      } catch (e) {
        document.getElementById('publicModalWatchTime').textContent = '0 phút';
        renderPublicBio('');
        document.getElementById('publicModalLocation').textContent = 'Trái Đất';
      }
    }

    // ========================================================
    // CHỌC BẠN BÈ & 3 CHIÊU CHỌC MÈO ĐẶC QUYỀN CHO ADMIN
    // ========================================================
    const ADMIN_POKE_TYPES = [
      'santa_cat_gift',
      'cat_combo_punch',
      'cat_kiss',
      'jade_emperor_cat',
      'santa_wish_card',
      'karma_rewrite'
    ];
    const ADMIN_POKE_META = {
      normal: { label: 'Chọc thường', toastSent: 'Đã gửi đòn chọc tới' },
      santa_cat_gift: {
        label: 'Mèo Noel thả quà',
        msg: 'Mèo cam Noel cưỡi tuần lộc thả mưa quà xuống cho bạn nè!',
        toastSent: 'Đã thả Mèo Noel tặng quà tới'
      },
      cat_combo_punch: {
        label: 'Mèo liên hoàn đấm',
        msg: 'Mèo cam tung liên hoàn đấm tốc độ ánh sáng! Cày phim mau lên!',
        toastSent: 'Đã tung Mèo liên hoàn đấm tới'
      },
      cat_kiss: {
        label: 'Mèo hôn gió',
        msg: 'Mèo cam gửi một nụ hôn gió siêu cấp đáng yêu tới bạn!',
        toastSent: 'Đã gửi Mèo hôn gió tới'
      },
      jade_emperor_cat: {
        label: 'Ngọc Hoàng Mèo Cam',
        msg: 'Ngọc Hoàng Mèo Cam Đại Đế giáng Thánh Chỉ Ban Phim!',
        toastSent: 'Đã giáng Ngọc Hoàng Mèo Cam tới'
      },
      santa_wish_card: {
        label: 'Thiệp Điều Ước Noel',
        msg: 'Santa Đại Đế Admin vừa gửi cho bạn một tấm Thiệp Điều Ước Noel!',
        toastSent: 'Đã gửi Thiệp Điều Ước Noel tới'
      },
      karma_rewrite: {
        label: 'Thiên Mệnh Biên Kịch',
        msg: 'Thiên Đạo vừa cắt cảnh và nghịch chuyển kịch bản của bạn!',
        toastSent: 'Đã kích hoạt Thiên Mệnh Biên Kịch tới'
      }
    };

    const pokeCooldowns = {};
    async function pokeUser(targetUid, targetName, requestedType = 'normal', customMessage = null) {
      if (!currentUser) return showToast("Đang kết nối phiên truy cập, thử lại sau giây lát!", true);
      const now = getSyncedNow();
      if (targetUid === getMyUid()) return showToast("Bạn không thể tự chọc chính mình!", true);

      const adminNow = isWebAdmin(currentUser);
      const cooldownMs = adminNow ? 3000 : 15000;
      if (pokeCooldowns[targetUid] && (now - pokeCooldowns[targetUid] < cooldownMs)) {
        const remain = Math.ceil((cooldownMs - (now - pokeCooldowns[targetUid])) / 1000);
        return showToast(`Chờ ${remain}s để chọc lại ${targetName}!`, true);
      }

      const pokeType = (adminNow && ADMIN_POKE_TYPES.includes(requestedType)) ? requestedType : 'normal';
      const meta = ADMIN_POKE_META[pokeType] || ADMIN_POKE_META.normal;
      let pokeMsg = '';
      if (pokeType === 'normal') {
        pokeMsg = adminNow
          ? (typeof customMessage === 'string' ? customMessage.trim().slice(0, 160) : '')
          : '';
      } else {
        pokeMsg = meta.msg;
      }

      pokeCooldowns[targetUid] = now;

      const safePokeAvatar = getSafePresenceAvatar();

      try {
        await db.collection('pokes').add({
          fromUid: getMyUid(),
          fromName: getMyName().slice(0, 50),
          fromAvatar: safePokeAvatar,
          toUid: targetUid,
          pokeType: pokeType,
          message: pokeMsg.slice(0, 160),
          timestamp: now
        });
        showToast(`${meta.toastSent} ${targetName}!`);
      } catch (e) {
        showToast("Lỗi gửi chọc!", true);
      }
    }

    let activePokePopover = null;
    let isPokePopoverListenersBound = false;

    function closeAdminPokePopover() {
      if (activePokePopover) {
        activePokePopover.remove();
        activePokePopover = null;
      }
    }

    function openAdminPokePopover(anchorBtn, targetUid, targetName, initialNote = '') {
      if (!isWebAdmin(currentUser) || !anchorBtn) return;

      if (activePokePopover && activePokePopover.dataset.anchorUid === targetUid) {
        closeAdminPokePopover();
        return;
      }
      closeAdminPokePopover();

      const safeUid = escapeHtml(targetUid || '');
      const safeName = escapeHtml(targetName || 'Người dùng');
      const sfxOn = (typeof isPokeSfxEnabled === 'function') ? isPokeSfxEnabled() : true;
      const pop = document.createElement('div');
      pop.className = 'admin-poke-popover';
      pop.setAttribute('role', 'menu');
      pop.dataset.anchorUid = targetUid;
      pop.innerHTML = `
        <div class="admin-poke-popover-head">
          <span>Chọn chiêu chọc</span>
          <button type="button" class="poke-sfx-toggle ${sfxOn ? 'is-on' : ''}" data-action="toggle-sfx" title="Bật hoặc tắt tiếng hiệu ứng" aria-pressed="${sfxOn ? 'true' : 'false'}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${sfxOn ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>' : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'}</svg>
            <span>${sfxOn ? 'Tiếng' : 'Tắt'}</span>
          </button>
        </div>
        <div class="admin-poke-row">
          <button type="button" class="admin-poke-option" data-target-uid="${safeUid}" data-target-name="${safeName}" data-poke-type="normal">
            <span class="poke-opt-dot"></span><span>Chọc thường</span>
          </button>
          <button type="button" class="poke-preview-btn" data-preview-type="normal" title="Xem thử cục bộ">Xem thử</button>
        </div>
        <div class="admin-poke-note-row">
          <input type="text" class="admin-poke-note-input" data-role="normal-poke-note" placeholder="Lời nhắn kèm khi chọc (bỏ trống cũng được)..." maxlength="160" autocomplete="off">
        </div>
        <div class="admin-poke-row">
          <button type="button" class="admin-poke-option is-special" data-target-uid="${safeUid}" data-target-name="${safeName}" data-poke-type="santa_cat_gift">
            <svg class="poke-opt-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>
            <span>Mèo Noel thả quà</span>
          </button>
          <button type="button" class="poke-preview-btn" data-preview-type="santa_cat_gift" title="Xem thử cục bộ">Xem thử</button>
        </div>
        <div class="admin-poke-row">
          <button type="button" class="admin-poke-option is-special" data-target-uid="${safeUid}" data-target-name="${safeName}" data-poke-type="cat_combo_punch">
            <svg class="poke-opt-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>
            <span>Mèo liên hoàn đấm</span>
          </button>
          <button type="button" class="poke-preview-btn" data-preview-type="cat_combo_punch" title="Xem thử cục bộ">Xem thử</button>
        </div>
        <div class="admin-poke-row">
          <button type="button" class="admin-poke-option is-special" data-target-uid="${safeUid}" data-target-name="${safeName}" data-poke-type="cat_kiss">
            <svg class="poke-opt-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
            <span>Mèo hôn</span>
          </button>
          <button type="button" class="poke-preview-btn" data-preview-type="cat_kiss" title="Xem thử cục bộ">Xem thử</button>
        </div>
        <div class="admin-poke-row">
          <button type="button" class="admin-poke-option is-special" data-target-uid="${safeUid}" data-target-name="${safeName}" data-poke-type="jade_emperor_cat">
            <svg class="poke-opt-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/></svg>
            <span>Ngọc Hoàng Mèo Cam</span>
          </button>
          <button type="button" class="poke-preview-btn" data-preview-type="jade_emperor_cat" title="Xem thử cục bộ">Xem thử</button>
        </div>
        <div class="admin-poke-row">
          <button type="button" class="admin-poke-option is-special" data-target-uid="${safeUid}" data-target-name="${safeName}" data-poke-type="santa_wish_card">
            <svg class="poke-opt-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
            <span>Thiệp Điều Ước Noel</span>
          </button>
          <button type="button" class="poke-preview-btn" data-preview-type="santa_wish_card" title="Xem thử cục bộ">Xem thử</button>
        </div>
        <div class="admin-poke-row">
          <button type="button" class="admin-poke-option is-special" data-target-uid="${safeUid}" data-target-name="${safeName}" data-poke-type="karma_rewrite">
            <svg class="poke-opt-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 8.5 14"/></svg>
            <span>Thiên Mệnh Biên Kịch</span>
          </button>
          <button type="button" class="poke-preview-btn" data-preview-type="karma_rewrite" title="Xem thử cục bộ">Xem thử</button>
        </div>
      `;

      const noteInput = pop.querySelector('input[data-role="normal-poke-note"]');
      if (noteInput) {
        noteInput.value = typeof initialNote === 'string' ? initialNote.slice(0, 160) : '';
        noteInput.addEventListener('click', (e) => e.stopPropagation());
        noteInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            if (typeof getAudioContext === 'function') getAudioContext();
            const customNote = noteInput.value;
            const pubInput = document.getElementById('publicAdminPokeMsg');
            if (pubInput) pubInput.value = '';
            closeAdminPokePopover();
            pokeUser(targetUid, targetName, 'normal', customNote);
          }
        });
      }

      pop.addEventListener('click', (e) => {
        const sfxBtn = e.target.closest('button[data-action="toggle-sfx"]');
        if (sfxBtn) {
          e.stopPropagation();
          const nowOn = (typeof togglePokeSfx === 'function') ? togglePokeSfx() : true;
          sfxBtn.classList.toggle('is-on', nowOn);
          sfxBtn.setAttribute('aria-pressed', String(nowOn));
          sfxBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${nowOn ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>' : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'}</svg><span>${nowOn ? 'Tiếng' : 'Tắt'}</span>`;
          showToast(nowOn ? 'Đã bật tiếng hiệu ứng chọc mèo.' : 'Đã tắt tiếng hiệu ứng chọc mèo.');
          return;
        }

        const previewBtn = e.target.closest('button[data-preview-type]');
        if (previewBtn) {
          e.stopPropagation();
          if (typeof getAudioContext === 'function') getAudioContext();
          const previewType = previewBtn.dataset.previewType;
          closeAdminPokePopover();
          if (typeof playPokeFx === 'function') playPokeFx(previewType, 'Xem thử', { isPreview: true });
          return;
        }

        const opt = e.target.closest('.admin-poke-option[data-poke-type]');
        if (!opt) return;
        e.stopPropagation();
        if (typeof getAudioContext === 'function') getAudioContext();
        const uid = opt.dataset.targetUid;
        const name = opt.dataset.targetName;
        const type = opt.dataset.pokeType;
        const customNote = (type === 'normal' && noteInput) ? noteInput.value : null;
        if (type === 'normal') {
          const pubInput = document.getElementById('publicAdminPokeMsg');
          if (pubInput) pubInput.value = '';
        }
        closeAdminPokePopover();
        pokeUser(uid, name, type, customNote);
      });

      document.body.appendChild(pop);
      activePokePopover = pop;

      const rect = anchorBtn.getBoundingClientRect();
      const popW = pop.offsetWidth || 256;
      const popH = pop.offsetHeight || 200;
      let left = rect.right - popW;
      if (left < 10) left = 10;
      if (left + popW > window.innerWidth - 10) left = window.innerWidth - popW - 10;
      let top = rect.bottom + 6;
      if (top + popH > window.innerHeight - 12) {
        top = Math.max(12, rect.top - popH - 6);
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;

      if (!isPokePopoverListenersBound) {
        isPokePopoverListenersBound = true;
        document.addEventListener('click', (e) => {
          if (!activePokePopover) return;
          if (!e.target.closest('.admin-poke-popover') && !e.target.closest('button[data-action="poke"]')) {
            closeAdminPokePopover();
          }
        });
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') closeAdminPokePopover();
        });
      }
    }

    let isInitialPokeLoad = true;
    let pokeNotificationTimeout = null;
    let unsubscribePokes = null;

    function initPokeListener() {
      if (unsubscribePokes) {
        unsubscribePokes();
        unsubscribePokes = null;
      }
      if (!currentUser) return;
      isInitialPokeLoad = true;

      unsubscribePokes = db.collection('pokes')
        .where('toUid', '==', getMyUid())
        .onSnapshot(snapshot => {
          if (isInitialPokeLoad) {
            isInitialPokeLoad = false;
            return;
          }
          snapshot.docChanges().forEach(change => {
            if (change.type === 'added') {
              const data = change.doc.data();
              if (data.fromUid !== getMyUid()) {
                triggerPokeNotice(data);
              }
            }
          });
        }, err => console.warn(err));
    }

    function resolveNoticeAvatar(fromUid, rawAvatar) {
      const cleaned = sanitizeUrl(rawAvatar, '');
      if (cleaned && cleaned !== defaultAvatar) return cleaned;
      if (fromUid && Array.isArray(window.currentOnlineList)) {
        const match = window.currentOnlineList.find(u => u && u.uid === fromUid);
        if (match && match.avatar) {
          const onlineAvt = sanitizeUrl(match.avatar, '');
          if (onlineAvt && onlineAvt !== defaultAvatar) return onlineAvt;
        }
      }
      return cleaned || defaultAvatar;
    }

    function setToastAvatarImg(imgEl, fromUid, rawAvatar) {
      if (!imgEl) return;
      imgEl.onerror = function() {
        this.onerror = null;
        this.src = defaultAvatar;
      };
      imgEl.src = resolveNoticeAvatar(fromUid, rawAvatar);
    }

    function hidePokeNotice() {
      clearTimeout(pokeNotificationTimeout);
      const toast = document.getElementById('pokeNotification');
      if (!toast) return;
      toast.style.display = 'none';
      toast.classList.remove('is-open', 'active-shake', 'is-cat-slapped', 'is-admin-toast');
      toast.removeAttribute('data-admin-theme');
    }

    function triggerPokeNotice(data) {
      const dndUntil = localStorage.getItem('phimnha_dnd_until');
      if (dndUntil && getSyncedNow() < parseInt(dndUntil, 10)) return;

      const isFromAdmin = isAdminUid(data.fromUid);
      const isAdminSpecialPoke = isFromAdmin && ADMIN_POKE_TYPES.includes(data.pokeType);
      const isNormalPoke = !isAdminSpecialPoke && (data.pokeType === 'normal' || !data.pokeType);

      if (isAdminSpecialPoke) {
        if (typeof playPokeFx === 'function') {
          playPokeFx(data.pokeType, data.fromName || 'Admin');
        }
      } else if (!isNormalPoke) {
        if (typeof playPokeFx === 'function') {
          playPokeFx('normal', data.fromName || 'Ai đó');
        } else {
          playSoftChime();
        }
      }

      if (navigator.vibrate) {
        try { navigator.vibrate([150, 80, 150, 80, 200]); } catch (e) {}
      }

      const toast = document.getElementById('pokeNotification');
      if (!toast) return;
      setToastAvatarImg(document.getElementById('pokeSenderAvatar'), data.fromUid, data.fromAvatar);
      document.getElementById('pokeSenderName').textContent = `${data.fromName || 'Ai đó'} vừa chọc bạn!`;

      const adminPill = document.getElementById('pokeAdminPill');
      if (adminPill) adminPill.style.display = isFromAdmin ? 'inline-flex' : 'none';

      const quoteEl = document.getElementById('pokeSenderQuote');
      const rawMsg = typeof data.message === 'string' ? data.message.trim() : '';
      if (quoteEl) {
        if (isFromAdmin && rawMsg) {
          quoteEl.textContent = rawMsg;
          quoteEl.style.display = 'block';
        } else {
          quoteEl.textContent = '';
          quoteEl.style.display = 'none';
        }
      }

      const btnBack = document.getElementById('btnPokeBack');
      if (btnBack) {
        btnBack.onclick = () => {
          pokeUser(data.fromUid, data.fromName || 'Người dùng', 'normal');
          hidePokeNotice();
        };
      }

      toast.classList.remove('is-open', 'active-shake', 'is-cat-slapped', 'is-admin-toast');
      toast.removeAttribute('data-admin-theme');
      if (isFromAdmin) {
        toast.classList.add('is-admin-toast');
        toast.setAttribute('data-admin-theme', currentAdminTheme);
      }
      toast.style.display = 'block';
      void toast.offsetWidth;
      toast.classList.add('is-open');
      if (isNormalPoke) {
        toast.classList.add('is-cat-slapped');
        if (typeof playNormalCatSlapFx === 'function') {
          playNormalCatSlapFx(toast, { isAdmin: isFromAdmin });
        } else {
          playSoftChime();
        }
      } else if (!isFromAdmin) {
        toast.classList.add('active-shake');
      }

      clearTimeout(pokeNotificationTimeout);
      pokeNotificationTimeout = setTimeout(() => {
        hidePokeNotice();
      }, 10000);
    }

    function mutePoke24h() {
      const until = getSyncedNow() + (24 * 60 * 60 * 1000);
      localStorage.setItem('phimnha_dnd_until', until.toString());
      hidePokeNotice();
      showToast("🔕 Đã kích hoạt khiên chống trêu trong 24 giờ!");
    }

    // ========================================================
    // ĐẾM GIỜ CÀY PHIM (CHỈ GHI USER_STATS CHO THÀNH VIÊN)
    // ========================================================
    let watchTimeTrackerInterval = null;
    function initWatchTimeTracker() {
      if (watchTimeTrackerInterval) clearInterval(watchTimeTrackerInterval);
      watchTimeTrackerInterval = setInterval(() => {
        if (!isSignedInMember()) return;
        const video = document.getElementById('videoPlayer');
        if (video && !video.paused && !video.ended && document.visibilityState === 'visible') {
          const uid = currentUser.uid;
          const payload = {
            name: getMyName(),
            watchMinutes: firebase.firestore.FieldValue.increment(0.5),
            lastUpdated: getSyncedNow(),
            locationInfo: { city: myLocationData.city || "Ẩn danh" }
          };
          const myAvt = getMyAvatar();
          if (myAvt && !myAvt.startsWith('data:') && myAvt.length < 2000) {
            payload.avatar = myAvt;
          }
          db.collection('user_stats').doc(uid).set(payload, { merge: true }).catch(() => {});
        }
      }, 30000);
    }

    // ========================================================
    // BẢNG XẾP HẠNG CÀY PHIM
    // ========================================================
    let isLeaderboardDelegationBound = false;

    async function openLeaderboard() {
      const modal = document.getElementById('leaderboardModal');
      const listWrap = document.getElementById('leaderboardList');
      modal.style.display = 'flex';
      listWrap.innerHTML = `<p style="text-align:center; padding:20px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải bảng vàng...</p>`;

      if (!isLeaderboardDelegationBound && listWrap) {
        isLeaderboardDelegationBound = true;
        listWrap.addEventListener('click', (e) => {
          const item = e.target.closest('.rank-item[data-uid]');
          if (!item) return;
          viewUserProfile(item.dataset.uid, item.dataset.name, item.dataset.avatar);
        });
      }

      try {
        const snap = await db.collection('user_stats').orderBy('watchMinutes', 'desc').limit(10).get();
        if (snap.empty) {
          listWrap.innerHTML = `<p style="text-align:center; padding:20px; color:var(--text-muted);">Chưa có dữ liệu cày phim.</p>`;
          return;
        }

        let html = '';
        let rank = 1;
        let syncedAdminThemeFromBoard = null;
        snap.forEach(doc => {
          const u = doc.data();
          const targetUid = doc.id;
          if (isAdminUid(targetUid) && u.adminTheme) {
            syncedAdminThemeFromBoard = u.adminTheme;
            setCachedAdminTheme(u.adminTheme, { persist: true, apply: false });
          }
          const safeName = escapeHtml(u.name || 'Thành viên');
          const cleanBio = typeof u.bio === 'string' ? u.bio.trim() : '';
          const safeBio = escapeHtml(cleanBio || 'Mọt phim chân chính');
          const safeAvatar = sanitizeUrl(u.avatar, defaultAvatar);
          const totalMin = Math.round(u.watchMinutes || 0);
          const hours = Math.floor(totalMin / 60);
          const mins = totalMin % 60;
          const timeText = hours > 0 ? `${hours}h ${mins}p` : `${mins} phút`;
          const rankNum = String(rank).padStart(2, '0');
          const tierCls = rank <= 3 ? ` is-top-${rank}` : '';
          const isTargetAdmin = isAdminUid(targetUid);
          const adminBadgeHtml = isTargetAdmin ? renderAdminVipBadgeHtml() : '';
          const adminThemeAttr = isTargetAdmin ? ` data-admin-theme="${escapeHtml(currentAdminTheme)}"` : '';
          const cleanCity = (u.locationInfo && u.locationInfo.city) ? normalizeLocationCity(u.locationInfo.city) : '';
          const locHtml = cleanCity && cleanCity !== 'Trái Đất'
            ? `<div class="rank-sub-loc">${escapeHtml(cleanCity)}</div>`
            : '';

          html += `
            <div class="rank-item${tierCls}" data-uid="${escapeHtml(targetUid)}" data-name="${safeName}" data-avatar="${escapeHtml(safeAvatar)}" title="Bấm để xem trang cá nhân">
              <div class="rank-medal">${rankNum}</div>
              <img src="${escapeHtml(safeAvatar)}" class="rank-avatar${isTargetAdmin ? ' is-admin-ring' : ''}"${adminThemeAttr} alt="${safeName}">
              <div class="rank-info-col">
                <div class="rank-name-row">
                  <span class="rank-name">${safeName}</span>${adminBadgeHtml}
                </div>
                <div class="rank-bio-line">${safeBio}</div>
                ${locHtml}
              </div>
              <div class="rank-hours">${escapeHtml(timeText)}</div>
            </div>
          `;
          rank++;
        });
        listWrap.innerHTML = html;
        if (syncedAdminThemeFromBoard) applyAdminThemeToDom(currentAdminTheme);
      } catch (e) {
        listWrap.innerHTML = `<p style="text-align:center; color:#ef4444; padding:20px;">Lỗi tải bảng xếp hạng!</p>`;
      }
    }

    // ========================================================
    // ĐỒNG BỘ ONLINE (CHỜ AUTH READY, CỬA SỔ 3 PHÚT, CHỐNG SÓT PENDING WRITE)
    // ========================================================
    let presenceInterval = null;
    let lastSyncedPresenceAvatar = null;
    let lastCleanedPresenceUid = null;
    let unsubscribeOnlinePresence = null;
    let isOnlineListDelegationBound = false;
    const ONLINE_ACTIVE_WINDOW_MS = 180000; // 3 phút để tránh rớt người dùng khi iPhone/tab ngủ ngắn

    function getSafePresenceAvatar() {
      const myAvt = getMyAvatar();
      if (myAvt) {
        if (!myAvt.startsWith('data:') && myAvt.length <= 2000) return myAvt;
        if (myAvt.startsWith('data:image/') && myAvt.length <= 25000) return myAvt;
      }
      if (isSignedInMember(currentUser) && currentUser.photoURL) {
        const safePhoto = sanitizeUrl(currentUser.photoURL, '');
        if (safePhoto && !safePhoto.startsWith('data:') && safePhoto.length <= 2000) {
          return safePhoto;
        }
      }
      return defaultAvatar;
    }

    function updateOnlinePresence(forceAvatar = false) {
      if (!currentUser || document.visibilityState === 'hidden') return;
      const uid = currentUser.uid;
      const isWatching = currentPlayingMovie ? currentPlayingMovie.name : null;
      const safeAvatar = getSafePresenceAvatar();
      const baseFields = {
        uid: uid,
        name: getMyName().slice(0, 50),
        isMember: isSignedInMember(),
        status: isWatching ? `Đang xem: ${String(isWatching).slice(0, 80)}` : 'Đang lướt web',
        lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
        locationInfo: { city: String(myLocationData.city || "Ẩn danh").slice(0, 60) }
      };

      const needsFullWrite = forceAvatar || lastCleanedPresenceUid !== uid || lastSyncedPresenceAvatar !== safeAvatar;
      const docRef = db.collection('online_presence').doc(uid);

      if (needsFullWrite) {
        const fullPayload = { ...baseFields, avatar: safeAvatar };
        docRef.set(fullPayload).then(() => {
          lastCleanedPresenceUid = uid;
          lastSyncedPresenceAvatar = safeAvatar;
        }).catch(err => {
          console.warn('[online_presence] Cập nhật thất bại:', err && err.code ? err.code : err, err && err.message ? err.message : '');
        });
      } else {
        docRef.update(baseFields).catch(err => {
          if (err && err.code === 'not-found') {
            lastCleanedPresenceUid = null;
            updateOnlinePresence(true);
            return;
          }
          console.warn('[online_presence] Cập nhật nhịp thất bại:', err && err.code ? err.code : err, err && err.message ? err.message : '');
        });
      }
    }

    function startPresenceHeartbeat() {
      stopPresenceHeartbeat();
      if (!currentUser) return;
      if (document.visibilityState === 'visible') {
        updateOnlinePresence(true);
        presenceInterval = setInterval(() => {
          if (document.visibilityState === 'visible') {
            updateOnlinePresence(false);
          }
        }, 25000);
      }
    }

    function stopPresenceHeartbeat() {
      if (presenceInterval) {
        clearInterval(presenceInterval);
        presenceInterval = null;
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (currentUser) startPresenceHeartbeat();
      } else {
        stopPresenceHeartbeat();
      }
    });

    function initOnlinePresenceListener() {
      if (unsubscribeOnlinePresence) {
        unsubscribeOnlinePresence();
        unsubscribeOnlinePresence = null;
      }
      if (!currentUser) return;

      unsubscribeOnlinePresence = db.collection('online_presence').onSnapshot(snapshot => {
        const docsList = [];
        let latestServerTime = 0;

        snapshot.forEach(doc => {
          try {
            const d = doc.data() || {};
            const uid = d.uid || doc.id;
            const pending = Boolean(doc.metadata && doc.metadata.hasPendingWrites);
            let ts = 0;
            if (d.lastSeen && typeof d.lastSeen.toMillis === 'function') {
              ts = d.lastSeen.toMillis();
              if (ts > latestServerTime) latestServerTime = ts;
            } else if (typeof d.lastSeen === 'number' && Number.isFinite(d.lastSeen)) {
              ts = d.lastSeen;
            }
            docsList.push({ ...d, uid, _ts: ts, _pending: pending });
          } catch (e) {}
        });

        const baseClock = Math.max(latestServerTime, getSyncedNow());
        const myUid = getMyUid();
        const dedupMap = new Map();

        docsList.forEach(data => {
          const isMe = data.uid === myUid;
          const effectiveTs = (data._pending || (isMe && !data._ts)) ? baseClock : data._ts;
          if (!effectiveTs) return;
          if (Math.abs(baseClock - effectiveTs) < ONLINE_ACTIVE_WINDOW_MS || isMe) {
            const existing = dedupMap.get(data.uid);
            if (!existing || effectiveTs >= existing._effectiveTs) {
              dedupMap.set(data.uid, { ...data, _effectiveTs: effectiveTs });
            }
          }
        });

        const activeUsers = Array.from(dedupMap.values()).sort((a, b) => {
          const rank = (u) => {
            if (u.uid === myUid) return 0;
            if (isAdminUid(u.uid)) return 1;
            if (u.isMember) return 2;
            return 3;
          };
          const diff = rank(a) - rank(b);
          if (diff !== 0) return diff;
          return (b._effectiveTs || 0) - (a._effectiveTs || 0);
        });

        window.currentOnlineList = activeUsers;
        syncOnlinePresenceProfileMap(activeUsers);
        syncAdminOnlineState();
        const count = Math.max(activeUsers.length, 1);
        const countEl = document.getElementById('onlineCountText');
        if (countEl) countEl.innerText = count;
        const sheetCountEl = document.getElementById('sheetOnlineCount');
        if (sheetCountEl) sheetCountEl.innerText = count;
        const modalCount = document.getElementById('modalOnlineCount');
        if (modalCount) modalCount.innerText = count;

        const onlineModal = document.getElementById('onlineUsersModal');
        if (onlineModal && onlineModal.style.display === 'flex') {
          renderOnlineUsersList();
        }
      }, err => console.warn("Lỗi online_presence:", err));
    }

    function renderOnlineUsersList() {
      const list = window.currentOnlineList || [];
      const wrap = document.getElementById('onlineUsersListContent');
      if (!wrap) return;

      if (!isOnlineListDelegationBound) {
        isOnlineListDelegationBound = true;
        wrap.addEventListener('click', (e) => {
          const btn = e.target.closest('button[data-action]');
          if (btn) {
            e.stopPropagation();
            const action = btn.dataset.action;
            if (action === 'poke') {
              if (isWebAdmin(currentUser)) {
                openAdminPokePopover(btn, btn.dataset.uid, btn.dataset.name);
              } else {
                pokeUser(btn.dataset.uid, btn.dataset.name, 'normal');
              }
            } else if (action === 'admin-msg') {
              closeAdminPokePopover();
              openAdminDirectMsgModal(btn.dataset.uid, btn.dataset.name);
            }
            return;
          }
          const item = e.target.closest('.online-user-item[data-uid]');
          if (item) {
            closeAdminPokePopover();
            viewUserProfile(item.dataset.uid, item.dataset.name, item.dataset.avatar);
          }
        });
      }

      if (!list || list.length === 0) {
        wrap.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:20px;">Đang tải danh sách người dùng...</p>`;
      } else {
        const myUid = getMyUid();
        const adminMode = isWebAdmin(currentUser);
        wrap.innerHTML = list.map(u => {
          try {
            const safeUid = escapeHtml(u.uid || '');
            const safeName = escapeHtml(u.name || 'Người dùng');
            const safeAvatar = sanitizeUrl(u.avatar, defaultAvatar);
            const rawStatus = String(u.status || 'Đang trực tuyến').replace(/^🎬\s*/, '').replace(/^🟢\s*/, '');
            const isWatching = rawStatus.startsWith('Đang xem:');
            const statusPrefix = isWatching ? SVG_FILM_ICON : '<span class="online-status-dot" aria-hidden="true"></span>';
            const roleBadgeHtml = renderIdentityBadgeHtml(u.uid, Boolean(u.isMember));
            const isTargetAdmin = isAdminUid(u.uid);
            const adminThemeAttr = isTargetAdmin ? ` data-admin-theme="${escapeHtml(currentAdminTheme)}"` : '';

            return `
              <div class="online-user-item" data-uid="${safeUid}" data-name="${safeName}" data-avatar="${escapeHtml(safeAvatar)}" title="Bấm để xem hồ sơ">
                <img src="${escapeHtml(safeAvatar)}" class="online-user-avatar${isTargetAdmin ? ' is-admin-ring' : ''}"${adminThemeAttr} alt="${safeName}">
                <div style="flex:1; min-width:0;">
                  <div style="font-weight:700; font-size:0.9rem; display:flex; align-items:center; gap:6px; min-width:0;">
                    <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${safeName}</span>
                    ${roleBadgeHtml}
                  </div>
                  <div class="online-status-line">
                    ${statusPrefix}<span style="overflow:hidden; text-overflow:ellipsis;">${escapeHtml(rawStatus)}</span>
                  </div>
                </div>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                  ${u.uid !== myUid ? `<button type="button" class="btn-poke" data-action="poke" data-uid="${safeUid}" data-name="${safeName}">👉 Chọc${adminMode ? ' ▾' : ''}</button>` : ''}
                  ${(adminMode && u.uid !== myUid) ? `<button type="button" class="btn-poke" data-action="admin-msg" data-uid="${safeUid}" data-name="${safeName}">💬 Nhắn</button>` : ''}
                </div>
              </div>
            `;
          } catch (e) {
            return '';
          }
        }).join('');
      }
    }

    function showOnlineUsersModal() {
      closeAdminPokePopover();
      renderOnlineUsersList();
      document.getElementById('onlineUsersModal').style.display = 'flex';
    }

    // ========================================================
    // HỆ THỐNG HÒM THƯ & ADMIN NHẮN TIN TRỰC TIẾP (CHỈ THÀNH VIÊN)
    // ========================================================
    function openAdminDirectMsgModal(targetUid, targetName) {
      if (!isWebAdmin()) return;
      const text = prompt(`👑 [Admin Phim Nhà] Nhập tin nhắn gửi tới ${targetName}:`);
      if (text && text.trim()) {
        sendDirectAdminMessage(targetUid, targetName, text.trim());
      }
    }

    async function sendDirectAdminMessage(targetUid, targetName, msgContent) {
      if (!isWebAdmin()) return;
      const payload = {
        fromUid: currentUser.uid,
        fromName: "👑 Admin",
        fromAvatar: getSafePresenceAvatar(),
        toUid: targetUid,
        movieSlug: currentPlayingMovie ? (currentPlayingMovie.slug || '') : '',
        movieName: currentPlayingMovie ? (currentPlayingMovie.name || '') : '',
        moviePoster: currentPlayingMovie ? formatImageUrl(currentPlayingMovie.poster_url || currentPlayingMovie.thumb_url) : '',
        message: msgContent.slice(0, 300),
        timestamp: Date.now(),
        read: false
      };

      try {
        await db.collection('inbox_messages').add(payload);
        showToast(`Đã gửi tin nhắn tới ${targetName}!`);
      } catch (e) {
        console.error("Lỗi gửi tin nhắn Admin:", e);
        showToast("Không có quyền gửi tin nhắn!", true);
      }
    }

    let isShareListDelegationBound = false;

    function openShareModal() {
      if (!isSignedInMember()) {
        showToast("Vui lòng đăng nhập thành viên để gửi phim qua hòm thư!", true);
        openAuthModal('login');
        return;
      }
      if (!currentPlayingMovie) return showToast("Vui lòng mở phim để chia sẻ!", true);

      const adminBox = document.getElementById('adminMsgBox');
      if (adminBox) adminBox.style.display = isWebAdmin() ? 'block' : 'none';

      const wrap = document.getElementById('shareUsersList');
      if (!isShareListDelegationBound && wrap) {
        isShareListDelegationBound = true;
        wrap.addEventListener('click', (e) => {
          const btn = e.target.closest('.btn-share-target[data-uid]');
          if (!btn || btn.disabled) return;
          sendMovieToTarget(btn.dataset.uid, btn.dataset.name, btn);
        });
      }

      const users = (window.currentOnlineList || []).filter(u => u.uid !== getMyUid() && u.isMember);

      if (users.length === 0) {
        wrap.innerHTML = `<div class="boutique-empty-state share-empty-state"><span>Chưa có bạn bè nào đang online</span><small>Khi thành viên khác mở rạp, tên họ sẽ xuất hiện tại đây.</small></div>`;
      } else {
        wrap.innerHTML = users.map(u => {
          const safeUid = escapeHtml(u.uid || '');
          const safeName = escapeHtml(u.name || 'Thành viên');
          const safeAvatar = sanitizeUrl(u.avatar, defaultAvatar);
          const isTargetAdmin = isAdminUid(u.uid);
          const adminBadgeHtml = isTargetAdmin ? renderAdminVipBadgeHtml() : '';
          const adminThemeAttr = isTargetAdmin ? ` data-admin-theme="${escapeHtml(currentAdminTheme)}"` : '';
          return `
            <div class="share-user-row">
              <div class="share-user-info">
                <img src="${escapeHtml(safeAvatar)}" class="share-user-avatar${isTargetAdmin ? ' is-admin-ring' : ''}"${adminThemeAttr} alt="${safeName}">
                <div class="share-user-meta">
                  <div class="share-user-name-row">
                    <span class="share-user-name">${safeName}</span>
                    ${adminBadgeHtml}
                  </div>
                </div>
              </div>
              <button type="button" class="btn-share-target" data-uid="${safeUid}" data-name="${safeName}">Gửi ${SVG_FILM_ICON}</button>
            </div>
          `;
        }).join('');
      }

      document.getElementById('shareModal').style.display = 'flex';
    }

    let shareModalCloseTimer = null;

    async function sendMovieToTarget(targetUid, targetName, triggerBtn) {
      if (!isSignedInMember() || !currentPlayingMovie) return;
      if (triggerBtn && triggerBtn.disabled) return;
      if (triggerBtn) triggerBtn.disabled = true;

      let adminMsg = '';
      if (isWebAdmin()) {
        const inputEl = document.getElementById('adminCustomMsg');
        if (inputEl && inputEl.value.trim()) {
          adminMsg = inputEl.value.trim().slice(0, 150);
        }
      }

      const payload = {
        fromUid: currentUser.uid,
        fromName: getMyName() || 'Thành viên',
        fromAvatar: getSafePresenceAvatar(),
        toUid: targetUid || '',
        movieSlug: currentPlayingMovie.slug || '',
        movieName: currentPlayingMovie.name || '',
        moviePoster: formatImageUrl(currentPlayingMovie.poster_url || currentPlayingMovie.thumb_url),
        message: adminMsg,
        timestamp: Date.now(),
        read: false
      };

      try {
        await db.collection('inbox_messages').add(payload);
        if (typeof playShareSound === 'function') playShareSound('send');
        if (isWebAdmin() && document.getElementById('adminCustomMsg')) {
          document.getElementById('adminCustomMsg').value = '';
        }
        showToast(`Đã gửi phim "${currentPlayingMovie.name}" tới ${targetName}!`);

        if (triggerBtn) {
          triggerBtn.classList.add('is-sent');
          triggerBtn.textContent = 'Đã gửi';
          if (shareModalCloseTimer) clearTimeout(shareModalCloseTimer);
          shareModalCloseTimer = setTimeout(() => {
            const modal = document.getElementById('shareModal');
            if (modal) modal.style.display = 'none';
            shareModalCloseTimer = null;
          }, 520);
        } else {
          document.getElementById('shareModal').style.display = 'none';
        }
      } catch (e) {
        if (triggerBtn) triggerBtn.disabled = false;
        console.error("Lỗi gửi phim:", e);
        showToast("Không thể gửi phim. Kiểm tra quyền truy cập!", true);
      }
    }

    let isInitialInboxLoad = true;
    let unsubscribeInbox = null;
    let currentInboxList = [];
    let isInboxDelegationBound = false;

    function clearInboxState() {
      if (unsubscribeInbox) {
        unsubscribeInbox();
        unsubscribeInbox = null;
      }
      currentInboxList = [];
      const badgeEl = document.getElementById('inboxBadge');
      if (badgeEl) {
        badgeEl.innerText = '0';
        badgeEl.style.display = 'none';
      }
    }

    function initInboxListener() {
      clearInboxState();
      if (!isSignedInMember()) return;
      isInitialInboxLoad = true;

      unsubscribeInbox = db.collection('inbox_messages')
        .where('toUid', '==', currentUser.uid)
        .onSnapshot(snapshot => {
          let list = [];
          snapshot.forEach(doc => {
            list.push({ id: doc.id, ...doc.data() });
          });
          list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
          currentInboxList = list;

          const unreadCount = list.filter(m => !m.read).length;
          const badgeEl = document.getElementById('inboxBadge');
          if (badgeEl) {
            badgeEl.innerText = unreadCount;
            badgeEl.style.display = unreadCount > 0 ? 'inline-block' : 'none';
          }

          if (isInitialInboxLoad) {
            isInitialInboxLoad = false;
            return;
          }

          snapshot.docChanges().forEach(change => {
            if (change.type === 'added') {
              const data = change.doc.data();
              if (data.fromUid !== currentUser.uid && !data.read) {
                triggerShareNotice(data, change.doc.id);
              }
            }
          });

          if (document.getElementById('inboxModal').style.display === 'flex') {
            renderInboxContent();
          }
        }, err => console.warn(err));
    }

    let shareNotificationTimeout = null;

    function hideShareNotice() {
      clearTimeout(shareNotificationTimeout);
      const toast = document.getElementById('shareNotification');
      if (!toast) return;
      toast.style.display = 'none';
      toast.classList.remove('is-open', 'is-admin-toast');
      toast.removeAttribute('data-admin-theme');
    }

    function triggerShareNotice(data, docId) {
      const muteUntil = localStorage.getItem('phimnha_share_mute_until');
      if (muteUntil && Date.now() < parseInt(muteUntil, 10)) return;

      if (typeof playShareSound === 'function') {
        playShareSound('receive');
      } else {
        playSoftChime();
      }
      const toast = document.getElementById('shareNotification');
      if (!toast) return;
      const isFromAdmin = isAdminUid(data.fromUid);
      setToastAvatarImg(document.getElementById('shareNoticeAvatar'), data.fromUid, data.fromAvatar);

      const adminPill = document.getElementById('shareNoticeAdminPill');
      if (adminPill) adminPill.style.display = isFromAdmin ? 'inline-flex' : 'none';

      const senderName = data.fromName || 'Thành viên';
      document.getElementById('shareNoticeTitle').textContent = data.movieName
        ? `${senderName} gửi bạn một phim`
        : `${senderName} vừa gửi tin!`;

      const movieEl = document.getElementById('shareNoticeMovie');
      if (data.movieName) {
        movieEl.textContent = data.message ? `${data.movieName} — "${data.message}"` : data.movieName;
      } else {
        movieEl.textContent = data.message ? `"${data.message}"` : '';
      }

      const btnOpen = document.getElementById('btnOpenFromNotice');
      if (data.movieSlug) {
        btnOpen.style.display = 'inline-flex';
        btnOpen.textContent = 'Xem ngay';
        btnOpen.onclick = () => {
          openMovieFromInbox(docId, data.movieSlug);
          hideShareNotice();
        };
      } else {
        btnOpen.style.display = 'inline-flex';
        btnOpen.textContent = 'Xem hòm thư';
        btnOpen.onclick = () => {
          openInboxModal();
          hideShareNotice();
        };
      }

      toast.classList.remove('is-open', 'is-admin-toast');
      toast.removeAttribute('data-admin-theme');
      if (isFromAdmin) {
        toast.classList.add('is-admin-toast');
        toast.setAttribute('data-admin-theme', currentAdminTheme);
      }
      toast.style.display = 'block';
      void toast.offsetWidth;
      toast.classList.add('is-open');

      clearTimeout(shareNotificationTimeout);
      shareNotificationTimeout = setTimeout(() => {
        hideShareNotice();
      }, 9000);
    }

    function muteShare24h() {
      const until = Date.now() + (24 * 60 * 60 * 1000);
      localStorage.setItem('phimnha_share_mute_until', until.toString());
      hideShareNotice();
      showToast("🔕 Đã chặn thông báo chia sẻ trong 24 giờ!");
    }

    function openInboxModal() {
      if (!isSignedInMember()) {
        showToast("Vui lòng đăng nhập để mở Hòm Thư!", true);
        openAuthModal('login');
        return;
      }
      renderInboxContent();
      document.getElementById('inboxModal').style.display = 'flex';
    }

    function renderInboxContent() {
      const wrap = document.getElementById('inboxListContent');
      if (!wrap) return;

      if (!isInboxDelegationBound) {
        isInboxDelegationBound = true;
        wrap.addEventListener('click', (e) => {
          const item = e.target.closest('.inbox-item[data-doc-id]');
          if (!item) return;
          const docId = item.dataset.docId;
          const slug = item.dataset.slug;
          if (slug) {
            openMovieFromInbox(docId, slug);
          } else if (docId) {
            db.collection('inbox_messages').doc(docId).update({ read: true }).catch(() => {});
          }
        });
      }

      if (!currentInboxList || currentInboxList.length === 0) {
        wrap.innerHTML = `<div class="boutique-empty-state"><i class="fa-regular fa-envelope-open" aria-hidden="true"></i><span>Hòm thư đang trống</span><small>Thiệp chúc và phim bạn bè gửi sẽ xuất hiện tại đây.</small></div>`;
        return;
      }

      wrap.innerHTML = currentInboxList.map(item => {
        const safeId = escapeHtml(item.id || '');
        const safeSlug = escapeHtml(item.movieSlug || '');
        const safePoster = sanitizeUrl(item.moviePoster, '');
        const safeAvatar = sanitizeUrl(item.fromAvatar, defaultAvatar);
        const safeSender = escapeHtml(item.fromName || 'Thành viên');
        const safeMovie = escapeHtml(item.movieName || '');
        const safeMsg = escapeHtml(item.message || '');
        const senderBadge = isAdminUid(item.fromUid) ? renderAdminVipBadgeHtml() : '';

        return `
          <div class="inbox-item ${!item.read ? 'unread' : ''}" data-doc-id="${safeId}" data-slug="${safeSlug}">
            ${safePoster ? `<img src="${escapeHtml(safePoster)}" class="inbox-item-poster" alt="${safeMovie}">` : `<div class="inbox-fallback-icon"><i class="fa-regular fa-comment-dots" aria-hidden="true"></i></div>`}
            <div class="inbox-item-info">
              <div>
                <div class="inbox-item-sender">
                  <img src="${escapeHtml(safeAvatar)}" class="inbox-sender-avt" alt="${safeSender}">
                  <span class="inbox-sender-name">${safeSender}</span>${senderBadge}
                </div>
                ${safeMovie ? `<div class="inbox-item-movie">${SVG_FILM_ICON} ${safeMovie}</div>` : ''}
                ${safeMsg ? `<div class="inbox-admin-msg">"${safeMsg}"</div>` : ''}
              </div>
              <div class="inbox-item-time">${escapeHtml(formatTimeAgo(item.timestamp))} · ${safeSlug ? 'Chạm để xem phim' : 'Chạm để đánh dấu đã đọc'}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    // ========================================================
    // HÒM THƯ ĐIỀU ƯỚC NOEL (GỬI TỪ THIỆP & CHỈ ADMIN ĐỌC/QUẢN LÝ REALTIME)
    // ========================================================
    window.submitSantaWish = async function ({ fromName, wishText }) {
      if (!currentUser || !currentUser.uid) {
        const err = new Error('Phiên truy cập chưa sẵn sàng. Hãy chờ vài giây rồi thử lại!');
        err.code = 'auth/not-ready';
        throw err;
      }
      const cleanName = String(fromName || getMyName() || 'Khách Noel').trim().slice(0, 60);
      const cleanWish = String(wishText || '').trim().slice(0, 300);
      if (!cleanWish) {
        const err = new Error('Nội dung điều ước không được để trống!');
        err.code = 'invalid-argument';
        throw err;
      }

      await db.collection('santa_wishes').add({
        fromUid: currentUser.uid,
        fromName: cleanName,
        wishText: cleanWish,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        isRead: false
      });
    };

    let unsubscribeSantaWishes = null;
    let currentSantaWishesList = [];
    let santaWishesLoaded = false;
    let santaWishesError = null;
    let currentSantaWishFilter = 'all';
    let isInitialWishLoad = true;
    let isSantaWishesDelegationBound = false;
    let pendingDeleteWishId = null;
    let pendingDeleteWishTimer = null;

    function syncAdminWishDot(unreadCount) {
      const badge = document.getElementById('santaWishUnreadBadge');
      if (badge) {
        badge.innerText = unreadCount;
        badge.style.display = unreadCount > 0 ? 'inline-block' : 'none';
      }
      const dockDot = document.getElementById('dockAccountDot');
      if (dockDot && unreadCount > 0) {
        dockDot.style.display = 'block';
      }
      const avatarDot = document.getElementById('adminAvatarWishDot');
      if (avatarDot) {
        avatarDot.style.display = unreadCount > 0 ? 'block' : 'none';
      }
    }

    function clearAdminWishState() {
      if (unsubscribeSantaWishes) {
        unsubscribeSantaWishes();
        unsubscribeSantaWishes = null;
      }
      currentSantaWishesList = [];
      santaWishesLoaded = false;
      santaWishesError = null;
      isInitialWishLoad = true;
      pendingDeleteWishId = null;
      if (pendingDeleteWishTimer) {
        clearTimeout(pendingDeleteWishTimer);
        pendingDeleteWishTimer = null;
      }
      syncAdminWishDot(0);
    }

    function initAdminWishListener() {
      clearAdminWishState();
      if (!isWebAdmin(currentUser)) return;

      unsubscribeSantaWishes = db.collection('santa_wishes')
        .orderBy('createdAt', 'desc')
        .limit(50)
        .onSnapshot(snapshot => {
          santaWishesError = null;
          santaWishesLoaded = true;
          const list = [];
          snapshot.forEach(doc => {
            list.push({ id: doc.id, ...doc.data() });
          });
          currentSantaWishesList = list;

          const unread = list.filter(w => !w.isRead).length;
          syncAdminWishDot(unread);

          if (isInitialWishLoad) {
            isInitialWishLoad = false;
          } else {
            snapshot.docChanges().forEach(change => {
              if (change.type === 'added') {
                const d = change.doc.data() || {};
                if (!d.isRead) {
                  showToast(`Thiệp điều ước mới từ ${d.fromName || 'Khách Noel'}!`);
                }
              }
            });
          }

          const modal = document.getElementById('santaWishesModal');
          if (modal && modal.style.display === 'flex') {
            renderSantaWishesList();
          }
        }, err => {
          santaWishesLoaded = true;
          santaWishesError = err || { code: 'unknown', message: 'Không thể tải danh sách điều ước.' };
          const modal = document.getElementById('santaWishesModal');
          if (modal && modal.style.display === 'flex') {
            renderSantaWishesList();
          }
        });
    }

    function setSantaWishFilter(filterMode) {
      currentSantaWishFilter = (filterMode === 'unread') ? 'unread' : 'all';
      const tabAll = document.getElementById('wishTabAll');
      const tabUnread = document.getElementById('wishTabUnread');
      if (tabAll) tabAll.classList.toggle('active', currentSantaWishFilter === 'all');
      if (tabUnread) tabUnread.classList.toggle('active', currentSantaWishFilter === 'unread');
      renderSantaWishesList();
    }

    function openSantaWishesModal() {
      if (!isWebAdmin(currentUser)) return showToast('Chỉ Admin mới có quyền mở Hòm Thư Điều Ước!', true);
      if (!unsubscribeSantaWishes) initAdminWishListener();
      setSantaWishFilter(currentSantaWishFilter);
      const modal = document.getElementById('santaWishesModal');
      if (modal) modal.style.display = 'flex';
    }

    function renderSantaWishesList() {
      const wrap = document.getElementById('santaWishesListContent');
      if (!wrap) return;

      if (!isSantaWishesDelegationBound) {
        isSantaWishesDelegationBound = true;
        wrap.addEventListener('click', async (e) => {
          const btn = e.target.closest('button[data-wish-action]');
          if (!btn || !isWebAdmin(currentUser)) return;
          const id = btn.dataset.wishId;
          const action = btn.dataset.wishAction;

          try {
            if (action === 'retry') {
              initAdminWishListener();
              renderSantaWishesList();
              return;
            }
            if (!id) return;

            if (action === 'read') {
              await db.collection('santa_wishes').doc(id).update({ isRead: true });
              showToast('Đã đánh dấu đã đọc!');
            } else if (action === 'poke-back') {
              const targetUid = btn.dataset.fromUid;
              const targetName = btn.dataset.fromName || 'Khách Noel';
              if (!targetUid) return showToast('Không tìm thấy UID người gửi!', true);
              if (targetUid === currentUser.uid) return showToast('Đây là thiệp do chính bạn gửi!', true);
              pokeUser(targetUid, targetName, 'normal');
            } else if (action === 'delete') {
              if (pendingDeleteWishId !== id) {
                pendingDeleteWishId = id;
                if (pendingDeleteWishTimer) clearTimeout(pendingDeleteWishTimer);
                pendingDeleteWishTimer = setTimeout(() => {
                  pendingDeleteWishId = null;
                  renderSantaWishesList();
                }, 4000);
                renderSantaWishesList();
                return;
              }
              pendingDeleteWishId = null;
              if (pendingDeleteWishTimer) clearTimeout(pendingDeleteWishTimer);
              await db.collection('santa_wishes').doc(id).delete();
              showToast('Đã xóa điều ước!');
            }
          } catch (err) {
            const msg = (err && err.code === 'permission-denied')
              ? 'Firestore từ chối quyền thao tác (kiểm tra lại Rules santa_wishes)!'
              : 'Thao tác thất bại, thử lại sau!';
            showToast(msg, true);
          }
        });
      }

      if (santaWishesError) {
        const isPerm = santaWishesError.code === 'permission-denied';
        const errTitle = isPerm ? 'Firestore đang chặn quyền đọc Hòm Thư Điều Ước' : 'Không tải được Hòm Thư Điều Ước';
        const errDetail = isPerm
          ? 'Hãy kiểm tra lại block match /santa_wishes/{wishId} trên Firebase Console -> Firestore Database -> Rules và bấm Publish.'
          : (santaWishesError.message || 'Lỗi kết nối mạng hoặc phiên đăng nhập.');
        wrap.innerHTML = `
          <div class="wish-error-box">
            <div class="wish-error-title">${escapeHtml(errTitle)}</div>
            <div class="wish-error-desc">${escapeHtml(errDetail)}</div>
            <button type="button" class="btn-poke" data-wish-action="retry" style="margin-top:10px;">Thử tải lại</button>
          </div>
        `;
        return;
      }

      if (!santaWishesLoaded) {
        wrap.innerHTML = `<div style="text-align:center; padding:28px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải Hòm Thư Điều Ước...</div>`;
        return;
      }

      const filtered = currentSantaWishFilter === 'unread'
        ? currentSantaWishesList.filter(w => !w.isRead)
        : currentSantaWishesList;

      if (!filtered || filtered.length === 0) {
        const emptyText = currentSantaWishFilter === 'unread'
          ? 'Không còn điều ước chưa đọc nào!'
          : 'Chưa có điều ước Noel nào gửi tới!';
        wrap.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);">${escapeHtml(emptyText)}</div>`;
        return;
      }

      const onlineUidSet = new Set((window.currentOnlineList || []).map(u => u.uid));
      const waxSealMiniSvg = `<svg class="wish-mini-seal" viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="12.5" fill="#b91c1c" stroke="rgba(245,242,237,0.45)" stroke-width="1.2"/><path d="M8.5 11.5 L7.2 7 L11.5 9.5 Z M16.5 9.5 L20.8 7 L19.5 11.5 Z" fill="#e88b3d"/><ellipse cx="14" cy="15.2" rx="6.4" ry="5.4" fill="#e88b3d"/><circle cx="11.8" cy="14.6" r="1" fill="#1a120d"/><circle cx="16.2" cy="14.6" r="1" fill="#1a120d"/></svg>`;

      wrap.innerHTML = filtered.map(w => {
        const safeId = escapeHtml(w.id || '');
        const safeUid = escapeHtml(w.fromUid || '');
        const safeName = escapeHtml(w.fromName || 'Khách Noel');
        const safeText = escapeHtml(w.wishText || '');
        const tsMs = (w.createdAt && typeof w.createdAt.toMillis === 'function')
          ? w.createdAt.toMillis()
          : (typeof w.createdAt === 'number' ? w.createdAt : Date.now());
        const timeStr = escapeHtml(formatTimeAgo(tsMs));
        const canPokeBack = Boolean(w.fromUid && w.fromUid !== currentUser.uid);
        const isOnlineNow = Boolean(w.fromUid && onlineUidSet.has(w.fromUid));
        const isConfirmingDel = pendingDeleteWishId === w.id;

        return `
          <article class="wish-card-mini ${!w.isRead ? 'unread' : ''}">
            <div class="wish-card-head">
              <div class="wish-card-sender">
                ${waxSealMiniSvg}
                <div style="min-width:0;">
                  <div class="wish-sender-row">
                    <strong>${safeName}</strong>
                    ${!w.isRead ? '<span class="wish-new-pill"><span class="wish-new-dot"></span>Mới</span>' : ''}
                  </div>
                  <div class="wish-inbox-time">${timeStr}${isOnlineNow ? ' • Đang online' : ''}</div>
                </div>
              </div>
            </div>
            <div class="wish-inbox-text">${safeText}</div>
            <div class="wish-inbox-actions">
              ${!w.isRead ? `<button type="button" class="btn-poke" data-wish-action="read" data-wish-id="${safeId}">Đã đọc</button>` : '<span class="wish-read-tag">Đã đọc</span>'}
              ${canPokeBack ? `<button type="button" class="btn-poke-mute" data-wish-action="poke-back" data-wish-id="${safeId}" data-from-uid="${safeUid}" data-from-name="${safeName}">Chọc lại</button>` : ''}
              <button type="button" class="btn-poke-mute ${isConfirmingDel ? 'is-confirm-del' : ''}" data-wish-action="delete" data-wish-id="${safeId}">${isConfirmingDel ? 'Xác nhận xóa?' : 'Xóa'}</button>
            </div>
          </article>
        `;
      }).join('');
    }

    async function openMovieFromInbox(docId, movieSlug) {
      document.getElementById('inboxModal').style.display = 'none';
      if (docId) db.collection('inbox_messages').doc(docId).update({ read: true }).catch(() => {});
      if (movieSlug) openPlayer(movieSlug);
    }

    // ========================================================
    // QUẢN LÝ TÀI KHOẢN, ANONYMOUS AUTH & TÁCH ĐĂNG NHẬP / ĐĂNG KÝ
    // ========================================================
    let anonSignInAttempted = false;
    let currentAuthMode = 'login';

    function openAuthModal(mode = 'login') {
      setAuthMode(mode);
      const modal = document.getElementById('authModal');
      if (modal) modal.style.display = 'flex';
    }

    function setAuthMode(mode) {
      currentAuthMode = (mode === 'register') ? 'register' : 'login';
      const tabLogin = document.getElementById('authTabLogin');
      const tabRegister = document.getElementById('authTabRegister');
      const submitBtn = document.getElementById('authSubmitBtn');
      const errEl = document.getElementById('authErrorMsg');

      if (tabLogin) tabLogin.classList.toggle('active', currentAuthMode === 'login');
      if (tabRegister) tabRegister.classList.toggle('active', currentAuthMode === 'register');
      if (submitBtn) submitBtn.innerText = currentAuthMode === 'register' ? 'TẠO TÀI KHOẢN' : 'ĐĂNG NHẬP';
      if (errEl) {
        errEl.style.display = 'none';
        errEl.innerText = '';
      }
    }

    auth.onAuthStateChanged(async user => {
      if (!user) {
        currentUser = null;
        clearInboxState();
        clearAdminWishState();
        stopPresenceHeartbeat();
        renderAuthUI(null);
        if (!anonSignInAttempted) {
          anonSignInAttempted = true;
          try {
            await auth.signInAnonymously();
          } catch (e) {
            console.warn("Anonymous Auth chưa được bật hoặc lỗi kết nối:", e.code || e.message);
          }
        }
        return;
      }

      currentUser = user;
      lastSyncedPresenceAvatar = null;

      if (isSignedInMember(user)) {
        const localAvt = localStorage.getItem('phimnha_avatar_' + user.uid);
        if (!localAvt) {
          try {
            const uDoc = await db.collection('users').doc(user.uid).get();
            if (uDoc.exists && uDoc.data().avatar) {
              const safeAvt = sanitizeUrl(uDoc.data().avatar, '');
              if (safeAvt) localStorage.setItem('phimnha_avatar_' + user.uid, safeAvt);
            }
          } catch (e) {}
        }
        initInboxListener();
        if (isWebAdmin(user)) initAdminWishListener();
        else clearAdminWishState();
      } else {
        clearInboxState();
        clearAdminWishState();
      }

      renderAuthUI(user);
      initOnlinePresenceListener();
      startPresenceHeartbeat();
      initPokeListener();
      if (document.getElementById('playerModal').style.display === 'flex') updateCommentInputUI();
    });

    function renderAuthUI(user) {
      const authContainer = document.getElementById('authContainer');
      const btnLib = document.getElementById('btnLibrary');
      const btnInbox = document.getElementById('btnInbox');
      if (!authContainer) return;

      if (isSignedInMember(user)) {
        const name = user.displayName || (user.email ? user.email.split('@')[0] : 'Thành viên');
        const photo = sanitizeUrl(getMyAvatar(), defaultAvatar);
        const isAdminUser = isWebAdmin(user);
        const adminBadge = isAdminUser ? renderAdminVipBadgeHtml() : '';
        const adminDot = isAdminUser ? '<span id="adminAvatarWishDot" class="admin-avatar-wish-dot" style="display:none;" aria-hidden="true"></span>' : '';
        const rawAvatarImg = `<img src="${escapeHtml(photo)}" class="user-avatar-img" alt="${escapeHtml(name)}">`;
        const avatarBlock = isAdminUser
          ? renderAdminAvatarWrapHtml(rawAvatarImg, 'is-hero')
          : `<span class="user-hero-avatar-plain">${rawAvatarImg}</span>`;
        authContainer.innerHTML = `
          <div class="user-profile-btn${isAdminUser ? ' is-admin-hero' : ''}" onclick="openProfileModal()" title="Mở Hồ Sơ Cá Nhân" role="button" tabindex="0">
            <span class="user-hero-avatar-slot">${avatarBlock}${adminDot}</span>
            <span class="user-hero-meta">
              <span class="user-hero-name-row">
                <span class="user-hero-name">${escapeHtml(name)}</span>${adminBadge}
              </span>
              <span class="user-hero-sub">Hồ sơ &amp; tùy chỉnh</span>
            </span>
            <span class="user-hero-chevron" aria-hidden="true">›</span>
          </div>
        `;
        if (btnLib) btnLib.style.display = 'flex';
        if (btnInbox) btnInbox.style.display = 'flex';
      } else {
        authContainer.innerHTML = `<button type="button" class="btn-auth" onclick="closeAccountSheet(); openAuthModal('login')"><i class="fa-regular fa-user"></i> Đăng nhập</button>`;
        if (btnLib) btnLib.style.display = 'none';
        if (btnInbox) btnInbox.style.display = 'none';
      }
    }

    async function handleAuthSubmit() {
      const u = document.getElementById('authUsername').value.trim();
      const p = document.getElementById('authPassword').value;
      if (!u || p.length < 6) return showError("Nhập tên tài khoản và mật khẩu (>= 6 ký tự)!");
      if (!/^[a-zA-Z0-9._-]{3,30}$/.test(u)) {
        return showError("Tên tài khoản chỉ gồm chữ, số, dấu . _ - (3 đến 30 ký tự)!");
      }

      const email = u.toLowerCase() + "@phimnha.vn";
      const submitBtn = document.getElementById('authSubmitBtn');
      if (submitBtn) submitBtn.disabled = true;

      try {
        if (currentAuthMode === 'register') {
          const cred = await auth.createUserWithEmailAndPassword(email, p);
          await cred.user.updateProfile({
            displayName: u,
            photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(u)}`
          });
          document.getElementById('authModal').style.display = 'none';
          document.getElementById('authPassword').value = '';
          showToast("Đăng ký thành công!");
        } else {
          await auth.signInWithEmailAndPassword(email, p);
          document.getElementById('authModal').style.display = 'none';
          document.getElementById('authPassword').value = '';
          showToast("Đăng nhập thành công!");
        }
      } catch (err) {
        const code = err && err.code ? err.code : '';
        if (currentAuthMode === 'login') {
          if (
            code === 'auth/invalid-credential' ||
            code === 'auth/invalid-login-credentials' ||
            code === 'auth/wrong-password' ||
            code === 'auth/user-not-found'
          ) {
            showError("Sai tài khoản hoặc mật khẩu!");
          } else if (code === 'auth/too-many-requests') {
            showError("Bạn thử quá nhiều lần. Vui lòng đợi một lát!");
          } else {
            showError("Đăng nhập thất bại. Vui lòng kiểm tra lại!");
          }
        } else {
          if (code === 'auth/email-already-in-use') {
            showError("Tên tài khoản này đã tồn tại! Hãy chuyển sang tab Đăng nhập.");
          } else if (code === 'auth/weak-password') {
            showError("Mật khẩu quá yếu (cần tối thiểu 6 ký tự)!");
          } else if (code === 'auth/invalid-email') {
            showError("Tên tài khoản không hợp lệ!");
          } else {
            showError("Đăng ký thất bại. Vui lòng thử lại!");
          }
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    }

    function showError(msg) {
      const el = document.getElementById('authErrorMsg');
      if (!el) return;
      el.innerText = msg;
      el.style.display = 'block';
    }

    // ========================================================
    // ĐỒNG BỘ HỒ SƠ LIVE (TÊN & AVATAR) THEO UID KHI RENDER
    // ========================================================
    const userProfileCache = new Map();
    const userProfileInflight = new Set();
    const onlinePresenceProfileMap = new Map();
    const pendingHydrateCallbacks = new Set();
    let profileHydrateDebounceTimer = null;
    const PROFILE_HYDRATE_DEBOUNCE_MS = 60;

    function scheduleProfileHydrateCallbacks(cb) {
      if (typeof cb === 'function') pendingHydrateCallbacks.add(cb);
      if (profileHydrateDebounceTimer) clearTimeout(profileHydrateDebounceTimer);
      profileHydrateDebounceTimer = setTimeout(() => {
        profileHydrateDebounceTimer = null;
        const callbacks = Array.from(pendingHydrateCallbacks);
        pendingHydrateCallbacks.clear();
        callbacks.forEach(fn => {
          try { fn(); } catch (e) {}
        });
      }, PROFILE_HYDRATE_DEBOUNCE_MS);
    }

    function updateLocalUserProfileCache(uid, partial = {}) {
      if (!uid || typeof uid !== 'string') return;
      const prev = userProfileCache.get(uid) || { name: '', avatar: '', exists: true };
      const nextName = (typeof partial.name === 'string' && partial.name.trim()) ? partial.name.trim() : prev.name;
      const nextAvatar = (typeof partial.avatar === 'string' && partial.avatar.trim())
        ? sanitizeUrl(partial.avatar, prev.avatar || '')
        : prev.avatar;
      userProfileCache.set(uid, { name: nextName, avatar: nextAvatar, exists: true });
    }

    function syncOnlinePresenceProfileMap(activeUsers) {
      let changed = false;
      const nextUids = new Set();
      (Array.isArray(activeUsers) ? activeUsers : []).forEach(u => {
        if (!u || !u.uid) return;
        const uid = String(u.uid);
        const name = typeof u.name === 'string' ? u.name.trim() : '';
        const avatar = u.avatar ? sanitizeUrl(u.avatar, '') : '';
        nextUids.add(uid);
        const prev = onlinePresenceProfileMap.get(uid);
        if (!prev || prev.name !== name || prev.avatar !== avatar) {
          onlinePresenceProfileMap.set(uid, { name, avatar });
          changed = true;
        }
      });
      onlinePresenceProfileMap.forEach((_, uid) => {
        if (!nextUids.has(uid)) {
          onlinePresenceProfileMap.delete(uid);
        }
      });
      if (changed) {
        scheduleProfileHydrateCallbacks(refreshOpenCommentLists);
      }
    }

    function resolveLiveProfile(uid, fallbackName = 'Thành viên', fallbackAvatar = defaultAvatar) {
      const uidStr = (typeof uid === 'string' && uid.trim()) ? uid.trim() : '';
      let resolvedName = '';
      let resolvedAvatar = '';

      if (uidStr && isSignedInMember(currentUser) && uidStr === currentUser.uid) {
        const myName = getMyName();
        const myAvt = sanitizeUrl(getMyAvatar(), '');
        if (myName && myName.trim()) resolvedName = myName.trim();
        if (myAvt) resolvedAvatar = myAvt;
      }

      if (uidStr && (!resolvedName || !resolvedAvatar)) {
        const liveOnline = onlinePresenceProfileMap.get(uidStr);
        if (liveOnline) {
          if (!resolvedName && liveOnline.name) resolvedName = liveOnline.name;
          if (!resolvedAvatar && liveOnline.avatar) resolvedAvatar = liveOnline.avatar;
        }
      }

      if (uidStr && (!resolvedName || !resolvedAvatar)) {
        const cached = userProfileCache.get(uidStr);
        if (cached) {
          if (!resolvedName && cached.name) resolvedName = cached.name;
          if (!resolvedAvatar && cached.avatar) resolvedAvatar = cached.avatar;
        }
      }

      if (!resolvedName) {
        resolvedName = (typeof fallbackName === 'string' && fallbackName.trim()) ? fallbackName.trim() : 'Thành viên';
      }
      if (!resolvedAvatar) {
        resolvedAvatar = sanitizeUrl(fallbackAvatar, defaultAvatar);
      } else {
        resolvedAvatar = sanitizeUrl(resolvedAvatar, defaultAvatar);
      }

      return { name: resolvedName, avatar: resolvedAvatar };
    }

    function hydrateProfilesForUids(uids, onHydrated) {
      if (!Array.isArray(uids) || uids.length === 0) return;
      const selfUid = isSignedInMember(currentUser) ? currentUser.uid : '';
      const uniqueUids = [];
      const seen = new Set();

      uids.forEach(rawUid => {
        if (typeof rawUid !== 'string') return;
        const uid = rawUid.trim();
        if (!uid || uid.startsWith('guest_') || uid === selfUid) return;
        if (seen.has(uid) || userProfileCache.has(uid) || userProfileInflight.has(uid)) return;
        seen.add(uid);
        uniqueUids.push(uid);
      });

      if (uniqueUids.length === 0) return;

      uniqueUids.forEach(uid => {
        userProfileInflight.add(uid);
        db.collection('user_stats').doc(uid).get()
          .then(snap => {
            if (snap.exists) {
              const data = snap.data() || {};
              const cleanName = typeof data.name === 'string' ? data.name.trim() : '';
              const cleanAvatar = data.avatar ? sanitizeUrl(data.avatar, '') : '';
              userProfileCache.set(uid, { name: cleanName, avatar: cleanAvatar, exists: true });

              if (isAdminUid(uid) && typeof data.adminTheme === 'string') {
                const trimmedTheme = data.adminTheme.trim();
                if (ADMIN_THEMES.some(t => t.id === trimmedTheme)) {
                  setCachedAdminTheme(trimmedTheme, { persist: true, apply: true });
                }
              }

              if (cleanName || cleanAvatar) {
                scheduleProfileHydrateCallbacks(onHydrated);
              }
            } else {
              userProfileCache.set(uid, { name: '', avatar: '', exists: false });
            }
          })
          .catch(() => {
            userProfileCache.set(uid, { name: '', avatar: '', exists: false, error: true });
          })
          .finally(() => {
            userProfileInflight.delete(uid);
          });
      });
    }

    // ========================================================
    // BÌNH LUẬN CỘNG ĐỒNG REALTIME
    // ========================================================
    let isCommunityCommentsDelegationBound = false;
    let latestCommunityCommentsData = [];
    let hasLoadedCommunityComments = false;
    let latestMovieCommentsData = [];
    let latestMovieCommentsSlug = '';
    let hasLoadedMovieComments = false;

    function refreshOpenCommentLists() {
      if (hasLoadedCommunityComments) renderCommunityCommentsSection();
      if (hasLoadedMovieComments) renderMovieCommentsList();
    }

    function renderCommunityCommentsSection() {
      const topRow = document.getElementById('topCommentsRow');
      const recentWrap = document.getElementById('recentCommunityComments');
      const allComments = latestCommunityCommentsData;

      if (!allComments || allComments.length === 0) {
        if (topRow) {
          topRow.classList.remove('is-count-4');
          topRow.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 22px; background: rgba(255,255,255,0.02); border-radius: 12px; border: 1px dashed var(--border);">
              <i class="fa-regular fa-comment-dots" style="font-size: 1.5rem; margin-bottom: 8px; display: block; color: var(--primary);"></i>
              Chưa có bình luận nào! Hãy vào xem phim và để lại bình luận đầu tiên nhé.
            </div>`;
        }
        if (recentWrap) recentWrap.innerHTML = `<p style="font-size:0.8rem; color:var(--text-muted); padding:8px;">Chưa có bình luận mới.</p>`;
        return;
      }

      const topLiked = [...allComments].sort((a, b) => {
        const diffLikes = (b.likes || []).length - (a.likes || []).length;
        if (diffLikes !== 0) return diffLikes;
        const diffTime = (b.timestamp || 0) - (a.timestamp || 0);
        if (diffTime !== 0) return diffTime;
        return b.id.localeCompare(a.id);
      }).slice(0, 4);

      const latest = allComments.slice(0, 5);
      const adminOnlineNow = isAdminCurrentlyOnline();

      if (topRow) {
        topRow.classList.toggle('is-count-4', topLiked.length === 4);
        topRow.innerHTML = topLiked.map(c => {
          const liveProfile = resolveLiveProfile(c.uid, c.name, c.avatar);
          const safeName = escapeHtml(liveProfile.name);
          const safeAvatar = liveProfile.avatar;
          const likeCount = (c.likes || []).length;
          const timeAgo = escapeHtml(formatTimeAgo(c.timestamp));
          const safeSlug = escapeHtml(c.movieSlug || '');
          const isAdminCmt = isAdminUid(c.uid);
          const adminCls = isAdminCmt ? ` is-admin-comment${adminOnlineNow ? ' is-admin-online' : ''}` : '';
          const adminThemeAttr = isAdminCmt ? ` data-admin-theme="${escapeHtml(currentAdminTheme)}"` : '';
          const avatarImg = `<img src="${escapeHtml(safeAvatar)}" class="top-cmt-avatar" alt="${safeName}">`;
          const avatarHtml = isAdminCmt ? renderAdminAvatarWrapHtml(avatarImg, 'is-comm') : avatarImg;
          const movieBadge = c.movieName
            ? `<div style="font-size:0.7rem; color:var(--accent-text); font-weight:700; margin-bottom:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:flex; align-items:center; gap:4px;">${SVG_FILM_ICON}<span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.movieName)}</span></div>`
            : '';

          return `
            <div class="top-cmt-card${adminCls}"${adminThemeAttr} data-slug="${safeSlug}" title="Bấm để xem phim này">
              ${avatarHtml}
              <div class="top-cmt-body">
                ${movieBadge}
                <div class="top-cmt-user"><span class="top-cmt-user-name">${safeName}</span>${renderIdentityBadgeHtml(c.uid, false)}</div>
                <div class="top-cmt-text">${escapeHtml(c.content || '')}</div>
                <div class="top-cmt-footer">
                  <span>${timeAgo}</span>
                  <span class="top-cmt-likes">${SVG_THUMB_ICON} ${likeCount}</span>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }

      if (recentWrap) {
        recentWrap.innerHTML = latest.map(c => {
          const liveProfile = resolveLiveProfile(c.uid, c.name, c.avatar);
          const safeName = escapeHtml(liveProfile.name);
          const safeAvatar = liveProfile.avatar;
          const timeAgo = escapeHtml(formatTimeAgo(c.timestamp));
          const safeSlug = escapeHtml(c.movieSlug || '');
          const isAdminCmt = isAdminUid(c.uid);
          const adminCls = isAdminCmt ? ` is-admin-comment${adminOnlineNow ? ' is-admin-online' : ''}` : '';
          const adminThemeAttr = isAdminCmt ? ` data-admin-theme="${escapeHtml(currentAdminTheme)}"` : '';
          const avatarImg = `<img src="${escapeHtml(safeAvatar)}" class="recent-cmt-avatar" alt="${safeName}">`;
          const avatarHtml = isAdminCmt ? renderAdminAvatarWrapHtml(avatarImg, 'is-xs') : avatarImg;

          return `
            <div class="comm-list-item${adminCls}"${adminThemeAttr} data-slug="${safeSlug}" style="gap:10px;" title="Bấm để xem phim">
              ${avatarHtml}
              <div style="min-width:0;flex:1;">
                <div class="recent-cmt-head">
                  <span class="recent-cmt-name">${safeName}</span>${renderIdentityBadgeHtml(c.uid, false)}
                  <span class="recent-cmt-time">• ${timeAgo}</span>
                </div>
                <div style="font-size:0.76rem;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  ${escapeHtml(c.content || '')}
                </div>
              </div>
            </div>
          `;
        }).join('');
      }

      const displayedUids = [
        ...topLiked.map(c => c.uid),
        ...latest.map(c => c.uid)
      ];
      hydrateProfilesForUids(displayedUids, renderCommunityCommentsSection);
    }

    function loadRealCommunityComments() {
      const topRow = document.getElementById('topCommentsRow');
      const recentWrap = document.getElementById('recentCommunityComments');

      if (!isCommunityCommentsDelegationBound) {
        isCommunityCommentsDelegationBound = true;
        const handleOpenMovie = (e) => {
          const card = e.target.closest('[data-slug]');
          if (!card || !card.dataset.slug) return;
          openPlayer(card.dataset.slug);
        };
        if (topRow) topRow.addEventListener('click', handleOpenMovie);
        if (recentWrap) recentWrap.addEventListener('click', handleOpenMovie);
      }

      if (unsubscribeCommunityComments) unsubscribeCommunityComments();

      unsubscribeCommunityComments = db.collection('recent_comments')
        .orderBy('timestamp', 'desc')
        .limit(20)
        .onSnapshot(snap => {
          const allComments = [];
          snap.forEach(doc => {
            allComments.push({ id: doc.id, ...doc.data() });
          });
          latestCommunityCommentsData = allComments;
          hasLoadedCommunityComments = true;
          renderCommunityCommentsSection();
        }, err => {
          console.warn("Lỗi realtime comments:", err);
        });
    }

    // ========================================================
    // BÌNH LUẬN & ĐÁNH GIÁ (LIKE / DISLIKE / PHẢN HỒI)
    // ========================================================
    let isCommentListDelegationBound = false;

    function renderMovieCommentsList() {
      const list = document.getElementById('commentList');
      if (!list) return;
      const comments = latestMovieCommentsData;
      const countEl = document.getElementById('commentCount');
      if (countEl) countEl.innerText = comments.length;

      if (!comments || comments.length === 0) {
        list.innerHTML = '<p style="color:var(--text-muted); text-align:center;">Chưa có bình luận nào!</p>';
        return;
      }

      const safeSlug = escapeHtml(latestMovieCommentsSlug || '');
      const memberUid = isSignedInMember() ? currentUser.uid : null;
      const adminOnlineNow = isAdminCurrentlyOnline();
      const uidsToHydrate = [];
      let html = '';

      comments.forEach(c => {
        const cId = c.id;
        const safeCid = escapeHtml(cId);
        const safeUid = escapeHtml(c.uid || '');
        const liveProfile = resolveLiveProfile(c.uid, c.name, c.avatar);
        const safeName = escapeHtml(liveProfile.name);
        const safeAvatar = liveProfile.avatar;
        if (c.uid) uidsToHydrate.push(c.uid);

        const timeStr = escapeHtml(new Date(c.timestamp).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }));
        const isLiked = Boolean(memberUid && (c.likes || []).includes(memberUid));
        const isDisliked = Boolean(memberUid && (c.dislikes || []).includes(memberUid));
        const safeContent = escapeHtml(c.content || '');
        const cIsAdmin = isAdminUid(c.uid);
        const cAdminCls = cIsAdmin ? ` is-admin-comment${adminOnlineNow ? ' is-admin-online' : ''}` : '';
        const cAdminThemeAttr = cIsAdmin ? ` data-admin-theme="${escapeHtml(currentAdminTheme)}"` : '';
        const cAvatarImg = `<img src="${escapeHtml(safeAvatar)}" data-action="profile" data-uid="${safeUid}" data-name="${safeName}" data-avatar="${escapeHtml(safeAvatar)}" title="Soi hồ sơ" alt="${safeName}">`;
        const cAvatarHtml = cIsAdmin ? renderAdminAvatarWrapHtml(cAvatarImg) : cAvatarImg;

        let repliesHtml = '';
        if (Array.isArray(c.replies) && c.replies.length > 0) {
          repliesHtml = c.replies.map(r => {
            const rUid = escapeHtml(r.uid || '');
            const rLiveProfile = resolveLiveProfile(r.uid, r.name, r.avatar);
            const rName = escapeHtml(rLiveProfile.name);
            const rAvatar = rLiveProfile.avatar;
            if (r.uid) uidsToHydrate.push(r.uid);

            const rTime = escapeHtml(new Date(r.timestamp).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
            const rIsAdmin = isAdminUid(r.uid);
            const rAdminCls = rIsAdmin ? ` is-admin-comment${adminOnlineNow ? ' is-admin-online' : ''}` : '';
            const rAdminThemeAttr = rIsAdmin ? ` data-admin-theme="${escapeHtml(currentAdminTheme)}"` : '';
            const rAvatarImg = `<img src="${escapeHtml(rAvatar)}" style="width:32px;height:32px;" data-action="profile" data-uid="${rUid}" data-name="${rName}" data-avatar="${escapeHtml(rAvatar)}" title="Soi hồ sơ" alt="${rName}">`;
            const rAvatarHtml = rIsAdmin ? renderAdminAvatarWrapHtml(rAvatarImg, 'is-sm') : rAvatarImg;
            return `
              <div class="comment-item${rAdminCls}"${rAdminThemeAttr} style="margin-top:12px;">
                ${rAvatarHtml}
                <div class="comment-content-box" style="padding:10px;">
                  <div class="c-name"><span class="c-author-wrap"><span class="clickable-name" data-action="profile" data-uid="${rUid}" data-name="${rName}" data-avatar="${escapeHtml(rAvatar)}">${rName}</span>${renderIdentityBadgeHtml(r.uid, false)}</span><span class="c-time">${rTime}</span></div>
                  <div class="c-text" style="font-size:0.88rem; margin-bottom:0;">${escapeHtml(r.content || '')}</div>
                </div>
              </div>
            `;
          }).join('');
        }

        html += `
          <div class="comment-item${cAdminCls}"${cAdminThemeAttr}>
            ${cAvatarHtml}
            <div class="comment-content-box">
              <div class="c-name"><span class="c-author-wrap"><span class="clickable-name" data-action="profile" data-uid="${safeUid}" data-name="${safeName}" data-avatar="${escapeHtml(safeAvatar)}">${safeName}</span>${renderIdentityBadgeHtml(c.uid, false)}</span><span class="c-time">${timeStr}</span></div>
              <div class="c-text">${safeContent}</div>
              <div class="c-actions">
                <button type="button" class="btn-action ${isLiked ? 'liked' : ''}" data-action="vote" data-slug="${safeSlug}" data-cid="${safeCid}" data-vote="like"><i class="${isLiked ? 'fa-solid' : 'fa-regular'} fa-thumbs-up"></i> ${(c.likes || []).length || ''}</button>
                <button type="button" class="btn-action ${isDisliked ? 'disliked' : ''}" data-action="vote" data-slug="${safeSlug}" data-cid="${safeCid}" data-vote="dislike"><i class="${isDisliked ? 'fa-solid' : 'fa-regular'} fa-thumbs-down"></i> ${(c.dislikes || []).length || ''}</button>
                <button type="button" class="btn-action" data-action="toggle-reply" data-cid="${safeCid}"><i class="fa-solid fa-reply"></i> Phản hồi</button>
              </div>
              ${repliesHtml}
              <div id="replyBox-${safeCid}" style="display:none; margin-top:12px; gap:8px;" class="comment-input-wrap">
                <textarea id="txtReply-${safeCid}" placeholder="Viết phản hồi..." style="flex:1; background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:8px; color:#fff; outline:none; resize:none; min-height:40px; font-family:inherit;"></textarea>
                <button type="button" class="btn-send-cmt" style="padding:8px 12px; height:fit-content;" data-action="submit-reply" data-slug="${safeSlug}" data-cid="${safeCid}"><i class="fa-solid fa-paper-plane"></i></button>
              </div>
            </div>
          </div>
        `;
      });

      list.innerHTML = html;
      hydrateProfilesForUids(uidsToHydrate, renderMovieCommentsList);
    }

    function loadComments(slug) {
      if (unsubscribeComments) unsubscribeComments();
      const list = document.getElementById('commentList');
      if (!list) return;

      if (!isCommentListDelegationBound) {
        isCommentListDelegationBound = true;
        list.addEventListener('click', (e) => {
          const el = e.target.closest('[data-action]');
          if (!el) return;
          const action = el.dataset.action;
          if (action === 'profile') {
            viewUserProfile(el.dataset.uid, el.dataset.name, el.dataset.avatar);
          } else if (action === 'vote') {
            voteComment(el.dataset.slug, el.dataset.cid, el.dataset.vote);
          } else if (action === 'toggle-reply') {
            toggleReplyBox(el.dataset.cid);
          } else if (action === 'submit-reply') {
            submitReply(el.dataset.slug, el.dataset.cid);
          }
        });
      }

      latestMovieCommentsSlug = slug || '';
      latestMovieCommentsData = [];
      hasLoadedMovieComments = false;
      list.innerHTML = '<p style="color:var(--text-muted); text-align:center;">Đang tải...</p>';

      unsubscribeComments = db.collection('movie_comments').doc(slug).collection('comments').orderBy('timestamp', 'desc')
        .onSnapshot(snapshot => {
          const items = [];
          snapshot.forEach(doc => {
            items.push({ id: doc.id, ...doc.data() });
          });
          latestMovieCommentsData = items;
          hasLoadedMovieComments = true;
          renderMovieCommentsList();
        });
      updateCommentInputUI();
    }

    function updateCommentInputUI() {
      const box = document.getElementById('commentInputBox');
      if (!box) return;
      if (isSignedInMember()) {
        const safeAvt = sanitizeUrl(getMyAvatar(), defaultAvatar);
        box.innerHTML = `<div class="comment-input-wrap"><img src="${escapeHtml(safeAvt)}" alt="Avatar"><div class="comment-input-area"><textarea id="txtComment" placeholder="Viết cảm nghĩ của bạn về bộ phim..."></textarea><div class="comment-input-foot"><span class="comment-input-hint">Enter để xuống dòng</span><button type="button" class="btn-send-cmt" onclick="submitComment()">Gửi Bình Luận</button></div></div></div>`;
      } else {
        box.innerHTML = `<div style="text-align:center; padding: 20px; background:rgba(255,255,255,0.03); border-radius:12px; border:1px dashed rgba(255,255,255,0.2); margin-bottom:24px;"><p style="margin-bottom:12px; color:var(--text-muted);">Vui lòng đăng nhập để bình luận</p><button type="button" class="btn-auth" style="margin:0 auto;" onclick="openAuthModal('login')">Đăng Nhập</button></div>`;
      }
    }

    async function submitComment() {
      if (!isSignedInMember() || !currentPlayingMovie) return showToast("Vui lòng đăng nhập để bình luận!", true);
      const txt = document.getElementById('txtComment').value.trim();
      if (!txt) return showToast("Vui lòng nhập nội dung!", true);

      const now = getSyncedNow();
      const myAvt = getMyAvatar();
      const safeAvt = (!myAvt.startsWith('data:') || myAvt.length < 25000) ? myAvt : defaultAvatar;
      const commentData = {
        uid: currentUser.uid,
        name: getMyName().slice(0, 50),
        avatar: safeAvt,
        content: txt.slice(0, 1000),
        timestamp: now,
        likes: [],
        dislikes: [],
        replies: [],
        movieSlug: currentPlayingMovie.slug,
        movieName: currentPlayingMovie.name
      };

      try {
        const docRef = await db.collection('movie_comments').doc(currentPlayingMovie.slug).collection('comments').add(commentData);

        await db.collection('recent_comments').doc(docRef.id).set({
          ...commentData,
          commentId: docRef.id
        });

        document.getElementById('txtComment').value = '';
        showToast("Đã gửi bình luận!");
      } catch (e) {
        console.error("Lỗi gửi bình luận:", e);
        showToast("Lỗi gửi bình luận!", true);
      }
    }

    function toggleReplyBox(cId) {
      if (!isSignedInMember()) return showToast("Đăng nhập để phản hồi!", true);
      const box = document.getElementById('replyBox-' + cId);
      if (box) box.style.display = box.style.display === 'none' ? 'flex' : 'none';
    }

    async function submitReply(slug, cId) {
      if (!isSignedInMember()) return showToast("Đăng nhập để phản hồi!", true);
      const inputEl = document.getElementById('txtReply-' + cId);
      const txt = inputEl ? inputEl.value.trim() : '';
      if (!txt) return;
      const myAvt = getMyAvatar();
      const safeAvt = (!myAvt.startsWith('data:') || myAvt.length < 25000) ? myAvt : defaultAvatar;
      try {
        const ref = db.collection('movie_comments').doc(slug).collection('comments').doc(cId);
        await ref.update({
          replies: firebase.firestore.FieldValue.arrayUnion({
            uid: currentUser.uid,
            name: getMyName().slice(0, 50),
            avatar: safeAvt,
            content: txt.slice(0, 500),
            timestamp: getSyncedNow()
          })
        });
        if (inputEl) inputEl.value = '';
        showToast("Đã trả lời!");
      } catch (e) {
        showToast("Lỗi gửi phản hồi!", true);
      }
    }

    async function voteComment(slug, cId, type) {
      if (!isSignedInMember()) return showToast("Vui lòng đăng nhập để thích!", true);
      const ref = db.collection('movie_comments').doc(slug).collection('comments').doc(cId);
      const uid = currentUser.uid;

      try {
        const doc = await ref.get();
        if (!doc.exists) return;

        const data = doc.data();
        let likes = Array.isArray(data.likes) ? [...data.likes] : [];
        let dislikes = Array.isArray(data.dislikes) ? [...data.dislikes] : [];

        if (type === 'like') {
          if (likes.includes(uid)) {
            likes = likes.filter(id => id !== uid);
          } else {
            likes.push(uid);
            dislikes = dislikes.filter(id => id !== uid);
          }
        } else {
          if (dislikes.includes(uid)) {
            dislikes = dislikes.filter(id => id !== uid);
          } else {
            dislikes.push(uid);
            likes = likes.filter(id => id !== uid);
          }
        }

        await ref.update({ likes: likes, dislikes: dislikes });
        db.collection('recent_comments').doc(cId).update({ likes: likes, dislikes: dislikes }).catch(() => {});

      } catch (err) {
        console.error("Lỗi vote comment:", err);
        showToast("Không thể thực hiện đánh giá!", true);
      }
    }

    // ========================================================
    // LỊCH SỬ & YÊU THÍCH (CHỈ THÀNH VIÊN)
    // ========================================================
    function saveToHistory(m) {
      if (!isSignedInMember()) return;
      const epData = (allMovieEpisodes[currentServerIndex] && allMovieEpisodes[currentServerIndex].server_data) ? allMovieEpisodes[currentServerIndex].server_data : [];
      const epObj = epData[currentEpIndex] || null;
      const epName = epObj ? epObj.name : `Tập ${currentEpIndex + 1}`;

      db.collection('users').doc(currentUser.uid).collection('history').doc(m.slug).set({
        slug: m.slug,
        name: m.name,
        poster_url: m.poster_url || m.thumb_url || '',
        thumb_url: m.thumb_url || m.poster_url || '',
        epIndex: currentEpIndex,
        epName: epName,
        timestamp: getSyncedNow()
      }, { merge: true }).catch(() => {});
    }

    async function checkFavoriteStatus() {
      const btn = document.getElementById('btnToggleFav');
      if (!isSignedInMember() || !currentPlayingMovie) {
        if (btn) {
          btn.classList.remove('active');
          document.getElementById('favIcon').className = 'fa-regular fa-heart';
          document.getElementById('favText').innerText = 'Yêu Thích';
        }
        return;
      }
      try {
        const doc = await db.collection('users').doc(currentUser.uid).collection('favorites').doc(currentPlayingMovie.slug).get();
        if (doc.exists) {
          btn.classList.add('active');
          document.getElementById('favIcon').className = 'fa-solid fa-heart';
          document.getElementById('favText').innerText = 'Đã Lưu';
        } else {
          btn.classList.remove('active');
          document.getElementById('favIcon').className = 'fa-regular fa-heart';
          document.getElementById('favText').innerText = 'Yêu Thích';
        }
      } catch (e) {}
    }

    async function toggleFavorite() {
      if (!isSignedInMember()) return showToast("Vui lòng đăng nhập!", true);
      const ref = db.collection('users').doc(currentUser.uid).collection('favorites').doc(currentPlayingMovie.slug);
      const btn = document.getElementById('btnToggleFav');
      if (btn.classList.contains('active')) {
        await ref.delete();
        showToast("Đã bỏ yêu thích!");
      } else {
        await ref.set({
          slug: currentPlayingMovie.slug,
          name: currentPlayingMovie.name,
          poster_url: currentPlayingMovie.poster_url || currentPlayingMovie.thumb_url || '',
          thumb_url: currentPlayingMovie.thumb_url || currentPlayingMovie.poster_url || '',
          timestamp: getSyncedNow()
        });
        showToast("Đã lưu vào Tủ!");
      }
      checkFavoriteStatus();
    }

    function openLibraryModal() {
      if (!isSignedInMember()) {
        showToast("Vui lòng đăng nhập để mở Tủ phim!", true);
        openAuthModal('login');
        return;
      }
      document.getElementById('libraryModal').style.display = 'flex';
      switchLibTab('history');
    }

    let currentLibTab = 'history';
    let isLibGridDelegationBound = false;

    function switchLibTab(tab) {
      currentLibTab = tab;
      document.getElementById('tabHistory').classList.toggle('active', tab === 'history');
      document.getElementById('tabFavorites').classList.toggle('active', tab === 'favorites');
      loadLibraryData();
    }

    async function loadLibraryData() {
      if (!isSignedInMember()) return;
      const grid = document.getElementById('libContentGrid');
      if (!grid) return;

      if (!isLibGridDelegationBound) {
        isLibGridDelegationBound = true;
        grid.addEventListener('click', (e) => {
          const card = e.target.closest('.lib-card-item[data-slug]');
          if (!card || !card.dataset.slug) return;
          document.getElementById('libraryModal').style.display = 'none';
          openPlayer(card.dataset.slug);
        });
      }

      grid.innerHTML = '<p style="text-align:center; padding:30px; color:var(--text-muted); grid-column:1/-1;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</p>';

      try {
        const snap = await db.collection('users').doc(currentUser.uid)
          .collection(currentLibTab)
          .orderBy('timestamp', 'desc')
          .limit(30)
          .get();

        if (snap.empty) {
          grid.innerHTML = `
            <div class="boutique-empty-state" style="grid-column:1/-1;">
              <i class="${currentLibTab === 'history' ? 'fa-solid fa-clock-rotate-left' : 'fa-regular fa-heart'}" aria-hidden="true"></i>
              <span>${currentLibTab === 'history' ? 'Chưa có lịch sử xem' : 'Tủ Yêu thích đang trống'}</span>
              <small>${currentLibTab === 'history' ? 'Phim bạn đang xem dở sẽ được lưu tự động tại đây.' : 'Bấm Yêu Thích trong phòng chiếu để lưu phim hay.'}</small>
            </div>`;
          return;
        }

        let html = '';
        snap.forEach(doc => {
          const m = doc.data();
          const imgUrl = formatImageUrl(m.poster_url || m.thumb_url);
          const safeSlug = escapeHtml(m.slug || '');
          const safeName = escapeHtml(m.name || 'Không rõ tên');
          const epDisplay = escapeHtml(m.epName || (m.epIndex !== undefined ? `Tập ${m.epIndex + 1}` : 'Tập 1'));

          let timeBadge = '';
          const resumeKey = getResumeKey(m.slug, m.epIndex !== undefined ? m.epIndex : 0);
          const savedSec = parseInt(localStorage.getItem(resumeKey) || '0', 10);
          if (savedSec > 10) {
            const mins = Math.floor(savedSec / 60);
            const secs = savedSec % 60;
            timeBadge = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
          }

          if (currentLibTab === 'history') {
            html += `
              <div class="lib-card-item" data-slug="${safeSlug}">
                <div class="lib-card-poster">
                  <img src="${escapeHtml(imgUrl)}" loading="lazy" alt="${safeName}">
                  <span class="lib-badge-ep">${epDisplay}</span>
                  ${timeBadge ? `<span class="lib-badge-time"><i class="fa-solid fa-clock"></i> ${escapeHtml(timeBadge)}</span>` : ''}
                </div>
                <div class="lib-card-info">
                  <div class="lib-card-name" title="${safeName}">${safeName}</div>
                  <div class="lib-card-sub">
                    ${timeBadge ? `<span style="color:var(--accent);">Đang dừng tại ${escapeHtml(timeBadge)}</span>` : `<span style="color:#22c55e;">Đã xem ${epDisplay}</span>`}
                  </div>
                </div>
              </div>
            `;
          } else {
            html += `
              <div class="lib-card-item" data-slug="${safeSlug}">
                <div class="lib-card-poster">
                  <img src="${escapeHtml(imgUrl)}" loading="lazy" alt="${safeName}">
                  <span class="lib-badge-fav"><i class="fa-solid fa-heart"></i> Yêu Thích</span>
                </div>
                <div class="lib-card-info">
                  <div class="lib-card-name" title="${safeName}">${safeName}</div>
                  <div class="lib-card-sub" style="color:var(--accent); font-weight:700; display:flex; align-items:center; gap:4px;">Xem ngay ${SVG_FILM_ICON}</div>
                </div>
              </div>
            `;
          }
        });
        grid.innerHTML = html;
      } catch (err) {
        grid.innerHTML = '<p style="text-align:center; color:#ef4444; grid-column:1/-1;">Lỗi tải dữ liệu!</p>';
      }
    }
