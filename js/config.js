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

    const pokeQuotes = [
      "🍿 Ê mọt phim! Chúc bạn xem phim vui vẻ, bớt cô đơn lại nhé!",
      "🥀 Người ta có đôi có cặp đi chơi, còn bạn ở đây cày phim một mình à?",
      "💔 Nghe nói người yêu cũ của bạn vừa có người yêu mới rồi đấy...",
      "🚗 Chúc mừng bạn đã thăng cấp thành 'Lốp Dự Phòng Kim Cương'!",
      "👀 Chúng ta chỉ là mập mờ thôi, đừng nghĩ sẽ có danh phận nhé!",
      "👑 Bá khí ngút trời nhưng trong lòng toàn là vết thương tình cảm!",
      "💬 Nhắn tin cả ngày không rep, mà thấy online cày phim là sao ta?",
      "🧊 Trái tim người ta lạnh giá rồi, phim này có sưởi ấm được đâu!",
      "🚶‍♂️ Cô ấy bỏ bạn đi rồi, thôi ở lại đây cày nốt tập phim đi bạn hiền...",
      "☕ Uống ngụm nước, xem tập phim rồi quên kẻ vô tâm đó đi nào!",
      "🎭 Diễn viên trong phim diễn đạt lắm, nhưng chưa bằng người ta diễn yêu bạn đâu!",
      "🚨 CẢNH BÁO: Bạn vừa bị chọc thủng màng tim vì quá rảnh rỗi!",
      "✨ Chúc bạn một buổi xem phim siêu cuốn, drama ngoài đời cứ kệ đi!",
      "🌧️ Ngoài trời mưa rơi tầm tã, trong lòng bạn đã có ai lau nước mắt chưa?"
    ];

    let serverTimeOffset = 0;

    let guestId = 'guest_' + Math.random().toString(36).substring(2, 9);
    try {
      const saved = localStorage.getItem('phimnha_guest_id');
      if (saved) guestId = saved;
      else localStorage.setItem('phimnha_guest_id', guestId);
    } catch(e){}
