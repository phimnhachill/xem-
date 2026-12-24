    const firebaseConfig = { apiKey: "AIzaSyCnOlja6uMcv5N93bT2soO3fnjZscSlVh8", authDomain: "web-phim-chill.firebaseapp.com", projectId: "web-phim-chill" };
    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth(); const db = firebase.firestore();

    // User UID của tài khoản Admin (chunha@phimnha.vn)
    const ADMIN_UID = "snmMskRF09PkXA06U3YfDDDifTD3";

    let currentUser = null; 
    let currentPlayingMovie = null; 
    let allMovieEpisodes = []; 
    let currentServerIndex = 0; 
    let currentEpIndex = 0; 
    let hlsInstance = null; 
    let unsubscribeComments = null;
    let unsubscribeCommunityComments = null;
    let allMoviesCache = []; 
    let currentPage = 1; 
    let totalPages = 50;
    const defaultAvatar = "assets/avatars/cat-01.svg";

    // --- LOGIC VỊ TRÍ & NHÀ MẠNG ---
    let myLocationData = { city: "Đang dò tìm...", org: "---" };

    const CAT_AVATAR_CATALOG = [
      { url: "assets/avatars/cat-01.svg", name: "Mướp Rạp Trưởng", group: "Rạp phim" },
      { url: "assets/avatars/cat-02.svg", name: "Cam Noel", group: "Lễ & Tết" },
      { url: "assets/avatars/cat-03.svg", name: "Hắc Y Cổ Trang", group: "Ngầu" },
      { url: "assets/avatars/cat-04.svg", name: "Tam Thể Quý Cô", group: "Dễ thương" },
      { url: "assets/avatars/cat-05.svg", name: "Tuxedo Quản Gia", group: "Rạp phim" },
      { url: "assets/avatars/cat-06.svg", name: "Xiêm Thám Tử", group: "Rạp phim" },
      { url: "assets/avatars/cat-07.svg", name: "Bò Sữa Hoodie", group: "Ngầu" },
      { url: "assets/avatars/cat-08.svg", name: "Cam Kính Râm", group: "Ngầu" },
      { url: "assets/avatars/cat-09.svg", name: "Trắng Mùa Đông", group: "Lễ & Tết" },
      { url: "assets/avatars/cat-10.svg", name: "Xám Nga DJ", group: "Rạp phim" },
      { url: "assets/avatars/cat-11.svg", name: "Vàng Nón Lá", group: "Lễ & Tết" },
      { url: "assets/avatars/cat-12.svg", name: "Đen Phù Thủy", group: "Lễ & Tết" },
      { url: "assets/avatars/cat-13.svg", name: "Calico Họa Sĩ", group: "Dễ thương" },
      { url: "assets/avatars/cat-14.svg", name: "Cam Đầu Bếp", group: "Dễ thương" },
      { url: "assets/avatars/cat-15.svg", name: "Khói Phi Hành Gia", group: "Ngầu" },
      { url: "assets/avatars/cat-16.svg", name: "Vằn Hổ Võ Sĩ", group: "Ngầu" },
      { url: "assets/avatars/cat-17.svg", name: "Kem Áo Dài Tết", group: "Lễ & Tết" },
      { url: "assets/avatars/cat-18.svg", name: "Nâu Học Giả", group: "Dễ thương" },
      { url: "assets/avatars/cat-19.svg", name: "Mun Ninja", group: "Ngầu" },
      { url: "assets/avatars/cat-20.svg", name: "Mướp Ngủ Gật", group: "Dễ thương" },
      { url: "assets/avatars/cat-21.svg", name: "Bạc Điệp Viên", group: "Rạp phim" },
      { url: "assets/avatars/cat-22.svg", name: "Xuân Hoa Đào", group: "Lễ & Tết" },
      { url: "assets/avatars/cat-23.svg", name: "Vua Rạp Phim", group: "Rạp phim" }
    ];

    const presetAvatarsList = CAT_AVATAR_CATALOG.map(c => c.url);

    const pokeQuotes = [];

    let serverTimeOffset = 0;

    let guestId = 'guest_' + Math.random().toString(36).substring(2, 9);
    try {
      const saved = localStorage.getItem('phimnha_guest_id');
      if (saved) guestId = saved;
      else localStorage.setItem('phimnha_guest_id', guestId);
    } catch(e){}
