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
    const defaultAvatar = "https://api.dicebear.com/7.x/bottts/svg?seed=Felix";

    // --- LOGIC VỊ TRÍ & NHÀ MẠNG ---
    let myLocationData = { city: "Đang dò tìm...", org: "---" };

    const presetAvatarsList = [
      "https://api.dicebear.com/7.x/bottts/svg?seed=Felix",
      "https://api.dicebear.com/7.x/bottts/svg?seed=Shadow",
      "https://api.dicebear.com/7.x/bottts/svg?seed=King",
      "https://api.dicebear.com/7.x/bottts/svg?seed=Queen",
      "https://api.dicebear.com/7.x/bottts/svg?seed=Ninja",
      "meme-meo-like.jpg"
    ];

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
