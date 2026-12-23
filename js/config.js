    const firebaseConfig = { apiKey: "AIzaSyCnOlja6uMcv5N93bT2soO3fnjZscSlVh8", authDomain: "web-phim-chill.firebaseapp.com", projectId: "web-phim-chill" };
    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth(); const db = firebase.firestore();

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

    // ========================================================
    // 2 BỘ HỘP QUÀ THÔNG ĐIỆP (LẬT TỪNG CÂU & LỜI CHÚC CUỐI)
    // ========================================================
    const giftPacks = [
      [
        "Bạn đang trong độ tuổi đẹp nhất cuộc đời. Đây là khoảng thời gian đẹp mà bạn sẽ không bao giờ quay lại được.",
        "Vậy nên hãy làm những điều khiến trái tim mình vui, trước khi mọi thứ trở thành ký ức.",
        "Rồi bạn sẽ nhận ra điều đáng tiếc nhất không phải là đã sai, mà là chưa từng dám sống.",
        "Vì thế, hãy cứ sống, cứ trải nghiệm và chọn những điều khiến mình hạnh phúc.",
        "Hãy đi những nơi muốn đi, làm những điều muốn làm và sống một cuộc đời khiến mình tự hào.",
        "Bạn sẽ không bao giờ quay lại độ tuổi này nữa, nên hãy làm những điều khiến bản thân mình hạnh phúc.",
        "Chúc bạn một ngày tốt lành, hi vọng cuộc sống sau này sẽ tốt hơn."
      ],
      [
        "Hãy hạnh phúc. Vì cuộc đời này ngắn lắm, đừng để những chuyện không đáng lấy mất niềm vui.",
        "Hãy khỏe mạnh. Vì còn rất nhiều điều đẹp đẽ đang chờ bạn ở phía trước.",
        "Hãy tự tin. Chính vì bạn là điều đặc biệt nhất.",
        "Hãy là phiên bản tốt nhất. Vì bạn chỉ có một cuộc đời.",
        "Hãy hạnh phúc, hãy khỏe mạnh, hãy tự tin, hãy là phiên bản tốt nhất và hãy tự hào về chính mình.",
        "Chúc bạn một ngày tốt lành, hi vọng cuộc sống sau này sẽ tốt hơn."
      ]
    ];
