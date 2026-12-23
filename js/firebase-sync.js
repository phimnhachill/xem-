    async function fetchMyLocationInfo() {
      try {
        const res = await fetch('https://ipapi.co/json/');
        const data = await res.json();
        if (data && data.city) {
          myLocationData.city = `${data.city}, ${data.country_code || 'VN'}`;
          myLocationData.org = data.org || "Không xác định";
        } else {
          myLocationData.city = "Trái Đất";
        }
      } catch (e) {
        myLocationData.city = "Hệ Mặt Trời";
      }
    }
    // Lấy vị trí ngay khi mở web
    fetchMyLocationInfo();

    function openProfileModal() {
      if (!currentUser) return;
      const currentAvt = getMyAvatar();
      document.getElementById('profileModalAvatar').src = currentAvt;
      document.getElementById('profileModalName').innerText = currentUser.displayName || currentUser.email.split('@')[0];
      document.getElementById('profileModalEmail').innerText = currentUser.email;
      document.getElementById('inputNewDisplayName').value = currentUser.displayName || '';

      const wrap = document.getElementById('avatarPresetsWrap');
      wrap.innerHTML = presetAvatarsList.map(url => `
        <img src="${url}" class="preset-img ${currentAvt === url ? 'active' : ''}" onclick="selectPresetAvatar('${url}', this)">
      `).join('');

      loadProfileStats();
      document.getElementById('profileModal').style.display = 'flex';
    }

    function selectPresetAvatar(url, el) {
      document.querySelectorAll('.preset-img').forEach(x => x.classList.remove('active'));
      el.classList.add('active');
      document.getElementById('inputCustomAvatarUrl').value = url;
    }

    function handleAvatarFileUpload(event) {
      const file = event.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) return showToast("Vui lòng chọn file hình ảnh!", true);

      showToast("⏳ Đang xử lý ảnh...");
      const reader = new FileReader();
      reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
          const canvas = document.createElement('canvas');
          const MAX_SIZE = 160;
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

          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          document.getElementById('profileModalAvatar').src = compressedDataUrl;
          document.getElementById('inputCustomAvatarUrl').value = compressedDataUrl;
          applyAvatarUpdate(compressedDataUrl);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    }

    async function applyAvatarUpdate(url) {
      if (!currentUser) return;
      try {
        localStorage.setItem('phimnha_avatar_' + currentUser.uid, url);
        document.getElementById('profileModalAvatar').src = url;
        renderAuthUI(currentUser);

        db.collection('users').doc(currentUser.uid).set({ avatar: url }, { merge: true }).catch(()=>{});
        db.collection('user_stats').doc(currentUser.uid).set({ avatar: url }, { merge: true }).catch(()=>{});

        if (url.length < 2000) {
          currentUser.updateProfile({ photoURL: url }).catch(()=>{});
        }

        updateOnlinePresence();
        showToast("✅ Đã cập nhật ảnh đại diện mới!");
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
      if (!currentUser) return;
      const newName = document.getElementById('inputNewDisplayName').value.trim();
      if (!newName) return showToast("Tên không được để trống!", true);
      try {
        await currentUser.updateProfile({ displayName: newName });
        db.collection('users').doc(currentUser.uid).set({ name: newName }, { merge: true }).catch(()=>{});
        db.collection('user_stats').doc(currentUser.uid).set({ name: newName }, { merge: true }).catch(()=>{});
        updateOnlinePresence();
        document.getElementById('profileModalName').innerText = newName;
        renderAuthUI(currentUser);
        showToast("✅ Đã cập nhật biệt danh!");
      } catch (e) {
        showToast("Lỗi cập nhật tên!", true);
      }
    }

    async function updateProfileBio() {
      if (!currentUser) return;
      const bio = document.getElementById('inputUserBio').value.trim();
      try {
        await db.collection('user_stats').doc(currentUser.uid).set({ bio: bio }, { merge: true });
        updateOnlinePresence();
        showToast("✅ Đã cập nhật tiểu sử!");
      } catch (e) {
        showToast("Lỗi lưu tiểu sử!", true);
      }
    }

    async function updateProfilePassword() {
      if (!currentUser) return;
      const newPass = document.getElementById('inputNewPassword').value;
      if (!newPass || newPass.length < 6) return showToast("Mật khẩu mới phải từ 6 ký tự trở lên!", true);
      try {
        await currentUser.updatePassword(newPass);
        document.getElementById('inputNewPassword').value = '';
        showToast("✅ Đổi mật khẩu thành công!");
      } catch (err) {
        if (err.code === 'auth/requires-recent-login') {
          showToast("⚠ Vui lòng đăng xuất và đăng nhập lại để đổi mật khẩu!", true);
        } else {
          showToast("Lỗi: " + err.message, true);
        }
      }
    }

    async function loadProfileStats() {
      if (!currentUser) return;
      try {
        const userDoc = await db.collection('users').doc(currentUser.uid).get();
        if (userDoc.exists && userDoc.data().avatar) {
          const avt = userDoc.data().avatar;
          localStorage.setItem('phimnha_avatar_' + currentUser.uid, avt);
          document.getElementById('profileModalAvatar').src = avt;
          renderAuthUI(currentUser);
        }

        const doc = await db.collection('user_stats').doc(currentUser.uid).get();
        if (doc.exists) {
          const data = doc.data();
          const totalMin = Math.round(data.watchMinutes || 0);
          const hours = Math.floor(totalMin / 60);
          const mins = totalMin % 60;
          document.getElementById('statWatchTime').innerText = hours > 0 ? `${hours}h ${mins}p` : `${mins} phút`;
          document.getElementById('inputUserBio').value = data.bio || '';
          
          // Bật hiển thị Vị trí 
          document.getElementById('statLocation').innerText = (data.locationInfo && data.locationInfo.city) 
              ? `${data.locationInfo.city} (${data.locationInfo.org})` 
              : `${myLocationData.city} (${myLocationData.org})`;
        }
        const favSnap = await db.collection('users').doc(currentUser.uid).collection('favorites').get();
        document.getElementById('statFavoritesCount').innerText = favSnap.size;
      } catch (e) {}
    }

    function logoutAccount() {
      if (confirm("Bạn có chắc muốn đăng xuất?")) {
        auth.signOut();
        document.getElementById('profileModal').style.display = 'none';
        showToast("Đã đăng xuất tài khoản.");
      }
    }

    async function viewUserProfile(targetUid, targetName, targetAvatar) {
      if (!targetUid) return;
      if (currentUser && targetUid === currentUser.uid) {
        return openProfileModal();
      }

      document.getElementById('publicModalAvatar').src = targetAvatar || defaultAvatar;
      document.getElementById('publicModalName').innerText = targetName || 'Người dùng';
      document.getElementById('publicModalBio').innerText = "Đang tải thông tin...";
      document.getElementById('publicModalWatchTime').innerText = "...";
      document.getElementById('publicModalLocation').innerText = "Đang tải...";
      document.getElementById('publicModalStatus').innerText = "🟢 Trực tuyến";

      const btnPoke = document.getElementById('btnPublicPokeAction');
      btnPoke.onclick = () => { pokeUser(targetUid, targetName); };

      document.getElementById('publicUserModal').style.display = 'flex';

      try {
        const doc = await db.collection('user_stats').doc(targetUid).get();
        if (doc.exists) {
          const data = doc.data();
          const totalMin = Math.round(data.watchMinutes || 0);
          const hours = Math.floor(totalMin / 60);
          const mins = totalMin % 60;
          document.getElementById('publicModalWatchTime').innerText = hours > 0 ? `${hours}h ${mins}p` : `${mins} phút`;
          document.getElementById('publicModalBio').innerText = data.bio ? `"${data.bio}"` : `"Mọt phim chính hiệu 🍿"`;
          if (data.avatar) document.getElementById('publicModalAvatar').src = data.avatar;
          
          // Bổ sung Vị trí từ db vào Modal soi thông tin
          if (data.locationInfo && data.locationInfo.city) {
            document.getElementById('publicModalLocation').innerText = `${data.locationInfo.city} - ${data.locationInfo.org}`;
          } else {
            document.getElementById('publicModalLocation').innerText = "Ẩn danh";
          }
        } else {
          document.getElementById('publicModalWatchTime').innerText = "0 phút";
          document.getElementById('publicModalBio').innerText = `"Mọt phim chính hiệu 🍿"`;
          document.getElementById('publicModalLocation').innerText = "Ẩn danh";
        }
      } catch(e) {}
    }

    const pokeCooldowns = {};
    async function pokeUser(targetUid, targetName) {
      const now = getSyncedNow();
      if (targetUid === getMyUid()) return showToast("Bạn không thể tự chọc chính mình!", true);
      if (pokeCooldowns[targetUid] && (now - pokeCooldowns[targetUid] < 15000)) {
        const remain = Math.ceil((15000 - (now - pokeCooldowns[targetUid])) / 1000);
        return showToast(`⏳ Chờ ${remain}s để chọc lại ${targetName}!`, true);
      }

      const randomQuote = pokeQuotes[Math.floor(Math.random() * pokeQuotes.length)];
      pokeCooldowns[targetUid] = now;

      try {
        await db.collection('pokes').add({
          fromUid: getMyUid(),
          fromName: getMyName(),
          fromAvatar: getMyAvatar(),
          toUid: targetUid,
          message: randomQuote,
          timestamp: now
        });
        showToast(`👉 Đã gửi đòn chọc siêu bá khí tới ${targetName}!`);
      } catch (e) {
        showToast("Lỗi gửi chọc!", true);
      }
    }

    let isInitialPokeLoad = true;
    let pokeNotificationTimeout = null;
    let unsubscribePokes = null;

    function initPokeListener() {
      if (unsubscribePokes) unsubscribePokes();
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

    function triggerPokeNotice(data) {
      const dndUntil = localStorage.getItem('phimnha_dnd_until');
      if (dndUntil && getSyncedNow() < parseInt(dndUntil)) return;

      playSoftChime();
      if (navigator.vibrate) {
        try { navigator.vibrate([150, 80, 150, 80, 200]); } catch(e){}
      }

      const toast = document.getElementById('pokeNotification');
      document.getElementById('pokeSenderAvatar').src = data.fromAvatar || defaultAvatar;
      document.getElementById('pokeSenderName').innerText = `${data.fromName} vừa chọc bạn!`;
      document.getElementById('pokeSenderQuote').innerText = data.message ? `"${data.message}"` : `"👉 Ê cày tiếp phim đi kìa!"`;
      
      const btnBack = document.getElementById('btnPokeBack');
      btnBack.onclick = () => {
        pokeUser(data.fromUid, data.fromName);
        toast.style.display = 'none';
        toast.classList.remove('active-shake');
      };

      toast.style.display = 'flex';
      toast.classList.remove('active-shake');
      void toast.offsetWidth;
      toast.classList.add('active-shake');

      clearTimeout(pokeNotificationTimeout);
      pokeNotificationTimeout = setTimeout(() => { 
        toast.style.display = 'none'; 
        toast.classList.remove('active-shake');
      }, 10000);
    }

    function mutePoke24h() {
      const until = getSyncedNow() + (24 * 60 * 60 * 1000);
      localStorage.setItem('phimnha_dnd_until', until.toString());
      const toast = document.getElementById('pokeNotification');
      toast.style.display = 'none';
      toast.classList.remove('active-shake');
      showToast("🔕 Đã kích hoạt khiên chống trêu trong 24 giờ!");
    }

    let watchTimeTrackerInterval = null;
    function initWatchTimeTracker() {
      if (watchTimeTrackerInterval) clearInterval(watchTimeTrackerInterval);
      watchTimeTrackerInterval = setInterval(() => {
        const video = document.getElementById('videoPlayer');
        if (video && !video.paused && !video.ended && document.visibilityState === 'visible') {
          const uid = getMyUid();
          db.collection('user_stats').doc(uid).set({
            name: getMyName(),
            avatar: getMyAvatar(),
            watchMinutes: firebase.firestore.FieldValue.increment(0.5),
            lastUpdated: getSyncedNow(),
            locationInfo: myLocationData // LƯU VỊ TRÍ VÀO STATS
          }, { merge: true }).catch(() => {});
        }
      }, 30000);
    }

    async function openLeaderboard() {
      const modal = document.getElementById('leaderboardModal');
      const listWrap = document.getElementById('leaderboardList');
      modal.style.display = 'flex';
      listWrap.innerHTML = `<p style="text-align:center; padding:20px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải bảng vàng...</p>`;

      try {
        const snap = await db.collection('user_stats').orderBy('watchMinutes', 'desc').limit(10).get();
        if (snap.empty) {
          listWrap.innerHTML = `<p style="text-align:center; padding:20px; color:var(--text-muted);">Chưa có dữ liệu cày phim.</p>`;
          return;
        }

        const medals = ['👑🥇', '🥈', '🥉'];
        let html = '';
        let rank = 1;
        snap.forEach(doc => {
          const u = doc.data();
          const targetUid = doc.id;
          const totalMin = Math.round(u.watchMinutes || 0);
          const hours = Math.floor(totalMin / 60);
          const mins = totalMin % 60;
          const timeText = hours > 0 ? `${hours}h ${mins}p` : `${mins} phút`;
          const medal = rank <= 3 ? medals[rank - 1] : `#${rank}`;
          
          // BỔ SUNG THÔNG TIN VỊ TRÍ (NẾU CÓ)
          const locHtml = (u.locationInfo && u.locationInfo.city) 
            ? `<div style="font-size:0.75rem; color:#f59e0b;"><i class="fa-solid fa-location-dot"></i> ${u.locationInfo.city}</div>` 
            : '';

          html += `
            <div class="rank-item" onclick="viewUserProfile('${targetUid}', '${u.name}', '${u.avatar || defaultAvatar}')" title="Bấm để xem trang cá nhân">
              <div class="rank-medal">${medal}</div>
              <img src="${u.avatar || defaultAvatar}" class="rank-avatar">
              <div style="flex:1; overflow:hidden;">
                <div class="rank-name" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${u.name}</div>
                <div style="font-size:0.75rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${u.bio ? u.bio : 'Mọt phim chân chính'}</div>
                ${locHtml}
              </div>
              <div class="rank-hours"><i class="fa-regular fa-clock"></i> ${timeText}</div>
            </div>
          `;
          rank++;
        });
        listWrap.innerHTML = html;
      } catch (e) {
        listWrap.innerHTML = `<p style="text-align:center; color:#ef4444; padding:20px;">Lỗi tải bảng xếp hạng!</p>`;
      }
    }

    // ========================================================
    // ĐỒNG BỘ ONLINE QUA MÁY CHỦ GOOGLE (TRỊ LỆCH GIỜ ĐIỆN THOẠI)
    // ========================================================
    function updateOnlinePresence() {
      const uid = getMyUid();
      const isWatching = currentPlayingMovie ? currentPlayingMovie.name : null;

      db.collection('online_presence').doc(uid).set({
        uid: uid,
        name: getMyName(),
        avatar: getMyAvatar(),
        isMember: !!currentUser,
        status: isWatching ? `🎬 Đang xem: ${isWatching}` : '🟢 Đang lướt web',
        lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
        locationInfo: myLocationData // LƯU VỊ TRÍ KHI ONLINE
      }, { merge: true }).catch(() => {});
    }

    setInterval(updateOnlinePresence, 20000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') updateOnlinePresence();
    });

    db.collection('online_presence').onSnapshot(snapshot => {
      let allDocs = [];
      let latestServerTime = 0;

      snapshot.forEach(doc => {
        const d = doc.data();
        if (d.lastSeen && d.lastSeen.toMillis) {
          const t = d.lastSeen.toMillis();
          if (t > latestServerTime) latestServerTime = t;
        }
        allDocs.push(d);
      });

      const baseClock = latestServerTime > 0 ? latestServerTime : Date.now();
      let activeUsers = [];

      allDocs.forEach(data => {
        if (data.lastSeen) {
          const uTime = data.lastSeen.toMillis ? data.lastSeen.toMillis() : (typeof data.lastSeen === 'number' ? data.lastSeen : baseClock);
          if (Math.abs(baseClock - uTime) < 90000) {
            activeUsers.push(data);
          }
        }
      });

      window.currentOnlineList = activeUsers;
      const count = Math.max(activeUsers.length, 1);
      document.getElementById('onlineCountText').innerText = count;
      const modalCount = document.getElementById('modalOnlineCount');
      if (modalCount) modalCount.innerText = count;

      if (document.getElementById('onlineUsersModal').style.display === 'flex') {
        renderOnlineUsersList();
      }
    }, err => console.warn(err));

    function renderOnlineUsersList() {
      const list = window.currentOnlineList || [];
      const wrap = document.getElementById('onlineUsersListContent');
      if (!list || list.length === 0) {
        wrap.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:20px;">Đang tải danh sách người dùng...</p>`;
      } else {
        wrap.innerHTML = list.map(u => `
          <div class="online-user-item" onclick="viewUserProfile('${u.uid}', '${u.name}', '${u.avatar}')" title="Bấm để xem hồ sơ">
            <img src="${u.avatar}" class="online-user-avatar">
            <div style="flex:1; overflow:hidden;">
              <div style="font-weight:700; font-size:0.9rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:flex; align-items:center; gap:6px;">
                ${u.name}
                ${u.isMember ? '<span style="font-size:0.68rem; background:rgba(229,9,20,0.2); color:var(--primary); padding:2px 6px; border-radius:4px;">Thành viên</span>' : ''}
              </div>
              <div style="font-size:0.75rem; color:#10b981; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${u.status || '🟢 Đang trực tuyến'}
              </div>
            </div>
            <div style="display:flex; gap:6px; flex-shrink:0;">
              ${u.uid !== getMyUid() ? `<button class="btn-poke" onclick="event.stopPropagation(); pokeUser('${u.uid}', '${u.name}')">👉 Chọc</button>` : ''}
              ${(isWebAdmin() && u.uid !== getMyUid()) ? `<button class="btn-poke" style="background:rgba(245,158,11,0.2); color:#f59e0b; border-color:rgba(245,158,11,0.4);" onclick="event.stopPropagation(); openAdminDirectMsgModal('${u.uid}', '${u.name}')">💬 Nhắn</button>` : ''}
            </div>
          </div>
        `).join('');
      }
    }

    function showOnlineUsersModal() {
      renderOnlineUsersList();
      document.getElementById('onlineUsersModal').style.display = 'flex';
    }

    // ========================================================
    // HỆ THỐNG HÒM THƯ & ADMIN NHẮN TIN TRỰC TIẾP
    // ========================================================
    function isWebAdmin() {
      return currentUser && currentUser.email === 'chunha@phimnha.vn';
    }

    function openAdminDirectMsgModal(targetUid, targetName) {
      const text = prompt(`👑 [Admin Phim Nhà] Nhập tin nhắn gửi tới ${targetName}:`);
      if (text && text.trim()) {
        sendDirectAdminMessage(targetUid, targetName, text.trim());
      }
    }

    async function sendDirectAdminMessage(targetUid, targetName, msgContent) {
      const payload = {
        fromUid: getMyUid(),
        fromName: "👑 Admin",
        fromAvatar: getMyAvatar(),
        toUid: targetUid,
        movieSlug: currentPlayingMovie ? (currentPlayingMovie.slug || '') : '',
        movieName: currentPlayingMovie ? (currentPlayingMovie.name || '') : '',
        moviePoster: currentPlayingMovie ? formatImageUrl(currentPlayingMovie.poster_url || currentPlayingMovie.thumb_url) : '',
        message: msgContent,
        timestamp: Date.now(),
        read: false
      };

      try {
        await db.collection('inbox_messages').add(payload);
        showToast(`✅ Đã gửi tin nhắn tới ${targetName}!`);
      } catch (e) {
        console.error("Lỗi gửi tin nhắn Admin:", e);
        showToast(`Lỗi: ${e.message}`, true);
      }
    }

    function openShareModal() {
      if (!currentPlayingMovie) return showToast("Vui lòng mở phim để chia sẻ!", true);

      const adminBox = document.getElementById('adminMsgBox');
      if (adminBox) adminBox.style.display = isWebAdmin() ? 'block' : 'none';

      const wrap = document.getElementById('shareUsersList');
      const users = (window.currentOnlineList || []).filter(u => u.uid !== getMyUid());

      if (users.length === 0) {
        wrap.innerHTML = `<p style="text-align:center; padding:20px; color:var(--text-muted); font-size:0.85rem;">Hiện chưa có bạn bè nào online để gửi!</p>`;
      } else {
        wrap.innerHTML = users.map(u => `
          <div style="display:flex; align-items:center; justify-content:space-between; background:rgba(255,255,255,0.03); padding:8px 12px; border-radius:10px; border:1px solid var(--border);">
            <div style="display:flex; align-items:center; gap:10px; overflow:hidden;">
              <img src="${u.avatar}" style="width:34px; height:34px; border-radius:50%; object-fit:cover;">
              <div style="font-weight:700; font-size:0.86rem; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${u.name}</div>
            </div>
            <button class="btn-share-target" onclick="sendMovieToTarget('${u.uid}', '${u.name}')">Gửi 🎬</button>
          </div>
        `).join('');
      }

      document.getElementById('shareModal').style.display = 'flex';
    }

    async function sendMovieToTarget(targetUid, targetName) {
      if (!currentPlayingMovie) return;

      let adminMsg = '';
      if (isWebAdmin()) {
        const inputEl = document.getElementById('adminCustomMsg');
        if (inputEl && inputEl.value.trim()) {
          adminMsg = inputEl.value.trim();
        }
      }

      const payload = {
        fromUid: getMyUid() || '',
        fromName: getMyName() || 'Thành viên',
        fromAvatar: getMyAvatar() || defaultAvatar,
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
        document.getElementById('shareModal').style.display = 'none';
        if (isWebAdmin() && document.getElementById('adminCustomMsg')) {
          document.getElementById('adminCustomMsg').value = '';
        }
        showToast(`✅ Đã gửi phim "${currentPlayingMovie.name}" tới ${targetName}!`);
      } catch (e) {
        console.error("Lỗi gửi phim:", e);
        showToast(`Lỗi gửi: ${e.message || 'Không có quyền'}!`, true);
      }
    }

    let isInitialInboxLoad = true;
    let unsubscribeInbox = null;
    let currentInboxList = [];

    function initInboxListener() {
      if (unsubscribeInbox) unsubscribeInbox();
      isInitialInboxLoad = true;

      unsubscribeInbox = db.collection('inbox_messages')
        .where('toUid', '==', getMyUid())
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
              if (data.fromUid !== getMyUid() && !data.read) {
                triggerShareNotice(data, change.doc.id);
              }
            }
          });

          if (document.getElementById('inboxModal').style.display === 'flex') {
            renderInboxContent();
          }
        }, err => console.warn(err));
    }

    function triggerShareNotice(data, docId) {
      const muteUntil = localStorage.getItem('phimnha_share_mute_until');
      if (muteUntil && Date.now() < parseInt(muteUntil)) return;

      playSoftChime();
      const toast = document.getElementById('shareNotification');
      document.getElementById('shareNoticeAvatar').src = data.fromAvatar || defaultAvatar;
      document.getElementById('shareNoticeTitle').innerText = `${data.fromName} vừa gửi tin!`;
      
      if (data.movieName) {
        document.getElementById('shareNoticeMovie').innerText = data.message ? `🎬 ${data.movieName} ("${data.message}")` : `🎬 ${data.movieName}`;
      } else {
        document.getElementById('shareNoticeMovie').innerText = `💬 "${data.message}"`;
      }

      const btnOpen = document.getElementById('btnOpenFromNotice');
      if (data.movieSlug) {
        btnOpen.style.display = 'inline-block';
        btnOpen.innerText = 'Xem ngay 🎬';
        btnOpen.onclick = () => {
          openMovieFromInbox(docId, data.movieSlug);
          toast.style.display = 'none';
        };
      } else {
        btnOpen.style.display = 'inline-block';
        btnOpen.innerText = 'Xem hòm thư 📬';
        btnOpen.onclick = () => {
          openInboxModal();
          toast.style.display = 'none';
        };
      }

      toast.style.display = 'flex';
      setTimeout(() => { toast.style.display = 'none'; }, 9000);
    }

    function muteShare24h() {
      const until = Date.now() + (24 * 60 * 60 * 1000);
      localStorage.setItem('phimnha_share_mute_until', until.toString());
      document.getElementById('shareNotification').style.display = 'none';
      showToast("🔕 Đã chặn thông báo chia sẻ trong 24 giờ!");
    }

    function openInboxModal() {
      renderInboxContent();
      document.getElementById('inboxModal').style.display = 'flex';
    }

    function renderInboxContent() {
      const wrap = document.getElementById('inboxListContent');
      if (!currentInboxList || currentInboxList.length === 0) {
        wrap.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);"><i class="fa-regular fa-envelope-open" style="font-size:2rem; margin-bottom:8px; display:block;"></i>Hòm thư trống. Chưa có ai gửi tin cho bạn!</div>`;
        return;
      }

      wrap.innerHTML = currentInboxList.map(item => `
        <div class="inbox-item ${!item.read ? 'unread' : ''}" onclick="${item.movieSlug ? `openMovieFromInbox('${item.id}', '${item.movieSlug}')` : `db.collection('inbox_messages').doc('${item.id}').update({read:true})`}">
          ${item.moviePoster ? `<img src="${item.moviePoster}" class="inbox-item-poster">` : `<div style="width:50px;height:50px;border-radius:8px;background:rgba(245,158,11,0.2);display:flex;align-items:center;justify-content:center;font-size:1.4rem;color:#f59e0b;">💬</div>`}
          <div class="inbox-item-info">
            <div>
              <div class="inbox-item-sender">
                <img src="${item.fromAvatar}" style="width:18px;height:18px;border-radius:50%;">
                <span>${item.fromName}:</span>
              </div>
              ${item.movieName ? `<div class="inbox-item-movie">🎬 ${item.movieName}</div>` : ''}
              ${item.message ? `<div class="inbox-admin-msg">💬 "${item.message}"</div>` : ''}
            </div>
            <div class="inbox-item-time">${formatTimeAgo(item.timestamp)} • ${item.movieSlug ? 'Chạm để xem từ đầu 👉' : 'Chạm để đánh dấu đã đọc'}</div>
          </div>
        </div>
      `).join('');
    }

    async function openMovieFromInbox(docId, movieSlug) {
      document.getElementById('inboxModal').style.display = 'none';
      db.collection('inbox_messages').doc(docId).update({ read: true }).catch(() => {});
      if (movieSlug) openPlayer(movieSlug);
    }

    // ========================================================
    // QUẢN LÝ TÀI KHOẢN & ĐĂNG NHẬP
    // ========================================================
   auth.onAuthStateChanged(async user => {
      currentUser = user;
      if (user) {
        const localAvt = localStorage.getItem('phimnha_avatar_' + user.uid);
        if (!localAvt) {
          try {
            const uDoc = await db.collection('users').doc(user.uid).get();
            if (uDoc.exists && uDoc.data().avatar) {
              localStorage.setItem('phimnha_avatar_' + user.uid, uDoc.data().avatar);
            }
          } catch(e) {}
        }
      }
      renderAuthUI(user);
      updateOnlinePresence();
      initPokeListener();
      initInboxListener();
      if (document.getElementById('playerModal').style.display === 'flex') updateCommentInputUI();
    });

    function renderAuthUI(user) {
      const authContainer = document.getElementById('authContainer');
      const btnLib = document.getElementById('btnLibrary');
      if (user) {
        const name = user.displayName || user.email.split('@')[0];
        const photo = getMyAvatar();
        authContainer.innerHTML = `
          <div class="user-profile-btn" onclick="openProfileModal()" title="Mở Hồ Sơ Cá Nhân">
            <img src="${photo}" class="user-avatar-img">
            <span style="font-size:0.85rem;font-weight:700;padding:0 4px;">${name}</span>
          </div>
        `;
        if (btnLib) btnLib.style.display = 'flex';
      } else {
        authContainer.innerHTML = `<button class="btn-auth" onclick="document.getElementById('authModal').style.display='flex'"><i class="fa-regular fa-user"></i></button>`;
        if (btnLib) btnLib.style.display = 'none';
      }
    }

    async function handleAuthSubmit() {
      const u = document.getElementById('authUsername').value.trim(); 
      const p = document.getElementById('authPassword').value;
      if (!u || p.length < 6) return showError("Tài khoản và mật khẩu (>=6 ký tự)!");
      const email = u + "@phimnha.vn";
      try { 
        await auth.signInWithEmailAndPassword(email, p); 
        document.getElementById('authModal').style.display='none'; 
        showToast("Đăng nhập thành công!"); 
      } catch (e) {
        try { 
          const cred = await auth.createUserWithEmailAndPassword(email, p); 
          await cred.user.updateProfile({ displayName: u, photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${u}` }); 
          document.getElementById('authModal').style.display='none'; 
          showToast("Đăng ký thành công!"); 
        } catch(err) { 
          showError("Lỗi: " + err.message); 
        }
      }
    }
    function showError(msg) { 
      document.getElementById('authErrorMsg').innerText = msg; 
      document.getElementById('authErrorMsg').style.display='block'; 
    }


    function loadRealCommunityComments() {
      const topRow = document.getElementById('topCommentsRow');
      const recentWrap = document.getElementById('recentCommunityComments');

      if (unsubscribeCommunityComments) unsubscribeCommunityComments();

      unsubscribeCommunityComments = db.collection('recent_comments')
        .orderBy('timestamp', 'desc')
        .limit(20)
        .onSnapshot(snap => {
          if (snap.empty) {
            if (topRow) topRow.innerHTML = `
              <div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 22px; background: rgba(255,255,255,0.02); border-radius: 12px; border: 1px dashed var(--border);">
                <i class="fa-regular fa-comment-dots" style="font-size: 1.5rem; margin-bottom: 8px; display: block; color: var(--primary);"></i>
                Chưa có bình luận nào! Hãy vào xem phim và để lại bình luận đầu tiên nhé.
              </div>`;
            if (recentWrap) recentWrap.innerHTML = `<p style="font-size:0.8rem; color:var(--text-muted); padding:8px;">Chưa có bình luận mới.</p>`;
            return;
          }

          let allComments = [];
          snap.forEach(doc => {
            allComments.push({ id: doc.id, ...doc.data() });
          });

          const topLiked = [...allComments].sort((a, b) => {
            const diffLikes = (b.likes || []).length - (a.likes || []).length;
            if (diffLikes !== 0) return diffLikes;
            const diffTime = (b.timestamp || 0) - (a.timestamp || 0);
            if (diffTime !== 0) return diffTime;
            return b.id.localeCompare(a.id);
          }).slice(0, 4);

          if (topRow) {
            topRow.innerHTML = topLiked.map(c => {
              const likeCount = (c.likes || []).length;
              const timeAgo = formatTimeAgo(c.timestamp);
              const movieBadge = c.movieName ? `<div style="font-size:0.7rem; color:var(--primary); font-weight:700; margin-bottom:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">🎬 ${escapeHtml(c.movieName)}</div>` : '';
              const clickEvt = c.movieSlug ? `onclick="openPlayer('${c.movieSlug}')"` : '';

              return `
                <div class="top-cmt-card" ${clickEvt} title="Bấm để xem phim này">
                  <img src="${c.avatar || defaultAvatar}" class="top-cmt-avatar">
                  <div class="top-cmt-body">
                    ${movieBadge}
                    <div class="top-cmt-user">${escapeHtml(c.name || 'Thành viên')}</div>
                    <div class="top-cmt-text">${escapeHtml(c.content || '')}</div>
                    <div class="top-cmt-footer">
                      <span>${timeAgo}</span>
                      <span><i class="fa-solid fa-thumbs-up" style="color:#38bdf8;"></i> ${likeCount}</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('');
          }

          const latest = allComments.slice(0, 5);
          if (recentWrap) {
            recentWrap.innerHTML = latest.map(c => {
              const timeAgo = formatTimeAgo(c.timestamp);
              const clickEvt = c.movieSlug ? `onclick="openPlayer('${c.movieSlug}')"` : '';

              return `
                <div class="comm-list-item" ${clickEvt} style="gap:10px;" title="Bấm để xem phim">
                  <img src="${c.avatar || defaultAvatar}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;flex-shrink:0;">
                  <div style="overflow:hidden;flex:1;">
                    <div style="font-weight:700;font-size:0.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                      ${escapeHtml(c.name || 'Thành viên')} 
                      <span style="font-size:0.68rem;color:var(--text-muted);font-weight:normal;">• ${timeAgo}</span>
                    </div>
                    <div style="font-size:0.76rem;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                      ${escapeHtml(c.content || '')}
                    </div>
                  </div>
                </div>
              `;
            }).join('');
          }

        }, err => {
          console.warn("Lỗi realtime comments:", err);
        });
    }

    // ========================================================
    // BÌNH LUẬN & ĐÁNH GIÁ (LIKE / DISLIKE / PHẢN HỒI)
    // ========================================================
    function loadComments(slug) {
      if (unsubscribeComments) unsubscribeComments();
      const list = document.getElementById('commentList');
      list.innerHTML = '<p style="color:var(--text-muted); text-align:center;">Đang tải...</p>';
      
      unsubscribeComments = db.collection('movie_comments').doc(slug).collection('comments').orderBy('timestamp', 'desc')
        .onSnapshot(snapshot => {
           document.getElementById('commentCount').innerText = snapshot.size;
           if (snapshot.empty) { list.innerHTML = '<p style="color:var(--text-muted); text-align:center;">Chưa có bình luận nào!</p>'; return; }
           let html = '';
           snapshot.forEach(doc => {
             const c = doc.data(); const cId = doc.id;
             const timeStr = new Date(c.timestamp).toLocaleString('vi-VN', {hour: '2-digit', minute:'2-digit', day:'2-digit', month:'2-digit', year:'numeric'});
             const isLiked = currentUser && (c.likes||[]).includes(currentUser.uid); const isDisliked = currentUser && (c.dislikes||[]).includes(currentUser.uid);
             const safeContent = c.content.replace(/</g, "&lt;").replace(/>/g, "&gt;");
             
             let repliesHtml = '';
             if(c.replies && c.replies.length > 0) {
                repliesHtml = c.replies.map(r => `
                  <div class="comment-item" style="margin-top:12px;">
                    <img src="${r.avatar}" style="width:32px;height:32px;" onclick="viewUserProfile('${r.uid}', '${r.name}', '${r.avatar}')" title="Soi hồ sơ">
                    <div class="comment-content-box" style="padding:10px;">
                      <div class="c-name"><span class="clickable-name" onclick="viewUserProfile('${r.uid}', '${r.name}', '${r.avatar}')">${r.name}</span> <span class="c-time">${new Date(r.timestamp).toLocaleString('vi-VN', {hour: '2-digit', minute:'2-digit'})}</span></div>
                      <div class="c-text" style="font-size:0.88rem; margin-bottom:0;">${r.content.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>
                    </div>
                  </div>
                `).join('');
             }

             html += `
               <div class="comment-item">
                 <img src="${c.avatar}" onclick="viewUserProfile('${c.uid}', '${c.name}', '${c.avatar}')" title="Soi hồ sơ">
                 <div class="comment-content-box">
                   <div class="c-name"><span class="clickable-name" onclick="viewUserProfile('${c.uid}', '${c.name}', '${c.avatar}')">${c.name}</span> <span class="c-time">${timeStr}</span></div>
                   <div class="c-text">${safeContent}</div>
                   <div class="c-actions">
                     <button class="btn-action ${isLiked ? 'liked' : ''}" onclick="voteComment('${slug}', '${cId}', 'like')"><i class="${isLiked ? 'fa-solid' : 'fa-regular'} fa-thumbs-up"></i> ${(c.likes||[]).length || ''}</button>
                     <button class="btn-action ${isDisliked ? 'disliked' : ''}" onclick="voteComment('${slug}', '${cId}', 'dislike')"><i class="${isDisliked ? 'fa-solid' : 'fa-regular'} fa-thumbs-down"></i> ${(c.dislikes||[]).length || ''}</button>
                     <button class="btn-action" onclick="toggleReplyBox('${cId}')"><i class="fa-solid fa-reply"></i> Phản hồi</button>
                   </div>
                   ${repliesHtml}
                   <div id="replyBox-${cId}" style="display:none; margin-top:12px; gap:8px;" class="comment-input-wrap">
                     <textarea id="txtReply-${cId}" placeholder="Viết phản hồi..." style="flex:1; background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:8px; color:#fff; outline:none; resize:none; min-height:40px; font-family:inherit;"></textarea>
                     <button class="btn-send-cmt" style="padding:8px 12px; height:fit-content;" onclick="submitReply('${slug}', '${cId}')"><i class="fa-solid fa-paper-plane"></i></button>
                   </div>
                 </div>
               </div>
             `;
           });
           list.innerHTML = html;
        });
        updateCommentInputUI();
    }

    function updateCommentInputUI() {
      const box = document.getElementById('commentInputBox');
      if (!box) return;
      if (currentUser) {
        box.innerHTML = `<div class="comment-input-wrap"><img src="${getMyAvatar()}"><div class="comment-input-area"><textarea id="txtComment" placeholder="Bình luận (Enter để xuống dòng)..."></textarea><button class="btn-send-cmt" onclick="submitComment()">Gửi Bình Luận</button></div></div>`;
      } else {
        box.innerHTML = `<div style="text-align:center; padding: 20px; background:rgba(255,255,255,0.03); border-radius:12px; border:1px dashed rgba(255,255,255,0.2); margin-bottom:24px;"><p style="margin-bottom:12px; color:var(--text-muted);">Vui lòng đăng nhập để bình luận</p><button class="btn-auth" style="margin:0 auto;" onclick="document.getElementById('authModal').style.display='flex'">Đăng Nhập</button></div>`;
      }
    }

    async function submitComment() {
       if (!currentUser || !currentPlayingMovie) return;
       const txt = document.getElementById('txtComment').value.trim(); 
       if (!txt) return showToast("Vui lòng nhập nội dung!", true);

       const now = getSyncedNow();
       const commentData = {
         uid: currentUser.uid, 
         name: currentUser.displayName || currentUser.email.split('@')[0], 
         avatar: getMyAvatar(), 
         content: txt, 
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
       } catch(e) {
         console.error("Lỗi gửi bình luận:", e);
         showToast("Lỗi gửi bình luận!", true);
       }
    }

    function toggleReplyBox(cId) {
      if(!currentUser) return showToast("Đăng nhập để phản hồi!", true);
      const box = document.getElementById('replyBox-' + cId);
      box.style.display = box.style.display === 'none' ? 'flex' : 'none';
    }

    async function submitReply(slug, cId) {
      const txt = document.getElementById('txtReply-' + cId).value.trim(); 
      if(!txt) return;
      try {
        const ref = db.collection('movie_comments').doc(slug).collection('comments').doc(cId);
        await ref.update({ replies: firebase.firestore.FieldValue.arrayUnion({ uid: currentUser.uid, name: currentUser.displayName || currentUser.email.split('@')[0], avatar: getMyAvatar(), content: txt, timestamp: getSyncedNow() }) });
        showToast("Đã trả lời!");
      } catch (e) {}
    }

    async function voteComment(slug, cId, type) {
      if (!currentUser) return showToast("Vui lòng đăng nhập để thích!", true);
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

function saveToHistory(m) {
      if(!currentUser) return;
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
      }, { merge: true }).catch(()=>{});
    }

    async function checkFavoriteStatus() {
      if(!currentUser || !currentPlayingMovie) return;
      const doc = await db.collection('users').doc(currentUser.uid).collection('favorites').doc(currentPlayingMovie.slug).get();
      const btn = document.getElementById('btnToggleFav');
      if(doc.exists) { 
        btn.classList.add('active'); 
        document.getElementById('favIcon').className = 'fa-solid fa-heart'; 
        document.getElementById('favText').innerText = 'Đã Lưu'; 
      } else { 
        btn.classList.remove('active'); 
        document.getElementById('favIcon').className = 'fa-regular fa-heart'; 
        document.getElementById('favText').innerText = 'Yêu Thích'; 
      }
    }

    async function toggleFavorite() {
      if(!currentUser) return showToast("Vui lòng đăng nhập!", true);
      const ref = db.collection('users').doc(currentUser.uid).collection('favorites').doc(currentPlayingMovie.slug);
      const btn = document.getElementById('btnToggleFav');
      if(btn.classList.contains('active')) { 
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
      if(!currentUser) return; 
      document.getElementById('libraryModal').style.display = 'flex'; 
      switchLibTab('history'); 
    }

    let currentLibTab = 'history';
    function switchLibTab(tab) { 
      currentLibTab = tab; 
      document.getElementById('tabHistory').classList.toggle('active', tab === 'history'); 
      document.getElementById('tabFavorites').classList.toggle('active', tab === 'favorites'); 
      loadLibraryData(); 
    }
    
    async function loadLibraryData() {
      const grid = document.getElementById('libContentGrid');
      grid.innerHTML = '<p style="text-align:center; padding:30px; color:var(--text-muted); grid-column:1/-1;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải...</p>';
      
      try {
        const snap = await db.collection('users').doc(currentUser.uid)
          .collection(currentLibTab)
          .orderBy('timestamp', 'desc')
          .limit(30)
          .get();

        if(snap.empty) {
          grid.innerHTML = `
            <div style="grid-column:1/-1; text-align:center; padding:40px 20px; color:var(--text-muted);">
              <i class="${currentLibTab === 'history' ? 'fa-solid fa-clock-rotate-left' : 'fa-solid fa-heart-crack'}" style="font-size:2.5rem; margin-bottom:12px; display:block; opacity:0.6;"></i>
              ${currentLibTab === 'history' ? 'Bạn chưa xem phim nào!' : 'Chưa có phim nào trong mục Yêu thích!'}
            </div>`;
          return;
        }

        let html = '';
        snap.forEach(doc => {
          const m = doc.data();
          const imgUrl = formatImageUrl(m.poster_url || m.thumb_url);
          const epDisplay = m.epName || (m.epIndex !== undefined ? `Tập ${m.epIndex + 1}` : 'Tập 1');
          
          let timeBadge = '';
          const resumeKey = getResumeKey(m.slug, m.epIndex !== undefined ? m.epIndex : 0);
          const savedSec = parseInt(localStorage.getItem(resumeKey) || 0);
          if (savedSec > 10) {
            const mins = Math.floor(savedSec / 60);
            const secs = savedSec % 60;
            timeBadge = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
          }

          if (currentLibTab === 'history') {
            html += `
              <div class="lib-card-item" onclick="document.getElementById('libraryModal').style.display='none'; openPlayer('${m.slug}')">
                <div class="lib-card-poster">
                  <img src="${imgUrl}" loading="lazy">
                  <span class="lib-badge-ep">${epDisplay}</span>
                  ${timeBadge ? `<span class="lib-badge-time"><i class="fa-solid fa-clock"></i> ${timeBadge}</span>` : ''}
                </div>
                <div class="lib-card-info">
                  <div class="lib-card-name" title="${escapeHtml(m.name)}">${escapeHtml(m.name)}</div>
                  <div class="lib-card-sub">
                    ${timeBadge ? `<span style="color:#38bdf8;">Đang dừng tại ${timeBadge}</span>` : `<span style="color:#10b981;">Đã xem ${epDisplay}</span>`}
                  </div>
                </div>
              </div>
            `;
          } else {
            html += `
              <div class="lib-card-item" onclick="document.getElementById('libraryModal').style.display='none'; openPlayer('${m.slug}')">
                <div class="lib-card-poster">
                  <img src="${imgUrl}" loading="lazy">
                  <span class="lib-badge-fav"><i class="fa-solid fa-heart"></i> Yêu Thích</span>
                </div>
                <div class="lib-card-info">
                  <div class="lib-card-name" title="${escapeHtml(m.name)}">${escapeHtml(m.name)}</div>
                  <div class="lib-card-sub" style="color:var(--primary); font-weight:700;">Xem ngay 🎬</div>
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
