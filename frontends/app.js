/* IIITKOverflow frontend engine (Connects to real Node.js/MongoDB backend)
   - Real JWT-based auth
   - Real API calls via fetch
   - Shared navbar + role based UI + theme switching
   - Times New Roman requirement enforced
*/

const APP = (() => {
  const KEYS = {
    session: "iiitk.session", // Keeps user metadata
    token: "token",           // JWT
    theme: "iiitk.theme",     // Dark/Light
  };

  const readJSON = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  };
  const writeJSON = (key, value) => localStorage.setItem(key, JSON.stringify(value));

  const db = {
    session: () => readJSON(KEYS.session, null),
    setSession: (v) => writeJSON(KEYS.session, v),
    token: () => localStorage.getItem(KEYS.token),
    setToken: (v) => localStorage.setItem(KEYS.token, v),
    theme: () => localStorage.getItem(KEYS.theme) || "dark",
    setTheme: (v) => localStorage.setItem(KEYS.theme, v),
  };

  const api = {
    get: async (path) => {
      try {
        const headers = {};
        const token = db.token();
        if (token) headers['x-auth-token'] = token;
        
        const res = await fetch(`${CONFIG.API_URL}${path}`, { headers });
        if (res.status === 401) auth.logout();
        return res.json();
      } catch (err) {
        console.error("API GET Error:", err);
        return [];
      }
    },
    post: async (path, data) => {
      try {
        const headers = { 'Content-Type': 'application/json' };
        const token = db.token();
        if (token) headers['x-auth-token'] = token;

        const res = await fetch(`${CONFIG.API_URL}${path}`, {
          method: 'POST',
          headers,
          body: JSON.stringify(data)
        });
        
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const json = await res.json();
          if (res.status === 401) auth.logout();
          return json;
        } else {
          const text = await res.text();
          return { msg: text || "Server returned non-JSON response" };
        }
      } catch (err) {
        console.error("API POST Error:", err);
        return { msg: "Connection failed: " + err.message };
      }
    },
    upload: async (path, formData) => {
      try {
        const headers = {};
        const token = db.token();
        if (token) headers['x-auth-token'] = token;

        const res = await fetch(`${CONFIG.API_URL}${path}`, {
          method: 'POST',
          headers,
          body: formData
        });
        
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const json = await res.json();
          if (res.status === 401) auth.logout();
          return json;
        } else {
          const text = await res.text();
          return { msg: text || "Server returned non-JSON response" };
        }
      } catch (err) {
        console.error("API UPLOAD Error:", err);
        return { msg: "Upload failed: " + err.message };
      }
    },
    put: async (path, data) => {
      try {
        const headers = { 'Content-Type': 'application/json' };
        const token = db.token();
        if (token) headers['x-auth-token'] = token;

        const res = await fetch(`${CONFIG.API_URL}${path}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(data)
        });
        return res.json();
      } catch (err) {
        console.error("API PUT Error:", err);
        return { msg: "Update failed" };
      }
    },
    delete: async (path) => {
      try {
        const headers = {};
        const token = db.token();
        if (token) headers['x-auth-token'] = token;

        const res = await fetch(`${CONFIG.API_URL}${path}`, {
          method: 'DELETE',
          headers
        });
        if (res.status === 401) auth.logout();
        return res.json();
      } catch (err) {
        console.error("API DELETE Error:", err);
        return { msg: "Delete failed" };
      }
    }
  };

  const auth = {
    current: () => db.session(),
    isLoggedIn: () => !!db.token(),
    logout: () => {
      localStorage.clear();
      window.location.href = "login.html";
    },
    signup: async (data) => {
      const res = await api.post('/auth/register', data);
      if (res.token) {
        db.setToken(res.token);
        db.setSession(res.user);
        return res.user;
      } else {
        throw new Error(res.msg || "Signup failed");
      }
    },
    forgotPassword: async (email) => {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.msg) return res.msg;
      throw new Error(res.msg || "Failed to send reset code");
    },
    resetPassword: async (data) => {
      const res = await api.post('/auth/reset-password', data);
      if (res.msg) return res.msg;
      throw new Error(res.msg || "Failed to reset password");
    },
    login: async (data) => {
      const res = await api.post('/auth/login', data);
      if (res.token) {
        db.setToken(res.token);
        db.setSession(res.user);
        return res.user;
      } else {
        throw new Error(res.msg || "Login failed");
      }
    },
    check: () => {
      const token = db.token();
      const path = window.location.href;
      const isAuthPage = ['login.html', 'signup.html', 'index.html', 'forgot-password.html'].some(p => path.includes(p)) || path.endsWith('/') || path.endsWith('/index.html');
      
      if (!token && !isAuthPage) {
        window.location.href = 'login.html';
      }
      if (token && (path.includes('login.html') || path.includes('signup.html'))) {
        window.location.href = 'dashboard.html';
      }
    }
  };

  const theme = {
    current: () => db.theme(),
    toggle: () => {
      const current = db.theme();
      const newTheme = current === "dark" ? "light" : "dark";
      db.setTheme(newTheme);
      theme.apply();
      return newTheme;
    },
    apply: () => {
      const currentTheme = db.theme();
      document.documentElement.setAttribute("data-theme", currentTheme);
      document.body.classList.remove("light-theme", "dark-theme");
      document.body.classList.add(currentTheme === "light" ? "light-theme" : "dark-theme");
    },
  };

  const helpers = {
    fmtDate: (iso) => new Date(iso).toLocaleString(),
    escape: (s) => {
      if (!s) return "";
      return String(s)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
    }
  };

  const showToast = (message, type = 'info') => {
    const colorClass = type === 'success' ? 'border-green-500/50 text-green-400' :
                       type === 'error'   ? 'border-red-500/50 text-red-400' :
                                            'border-cyan-500/50 text-cyan-400';
    const toast = document.createElement('div');
    toast.className = `fixed bottom-6 right-6 z-[9999] bg-black border ${colorClass} px-6 py-4 rounded-2xl text-sm font-bold uppercase tracking-wide shadow-2xl max-w-xs`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => { toast.style.transition = 'opacity 0.5s'; toast.style.opacity = '0'; setTimeout(() => toast.remove(), 500); }, 4000);
  };

  const injectNavbar = async () => {
    const user = auth.current();
    const currentTheme = theme.current();
    const role = user?.role || "guest";
    
    // Non-blocking notification count fetch
    let unreadCount = 0;
    const notifPromise = user ? api.get('/notifications').then(notes => {
      unreadCount = Array.isArray(notes) ? notes.filter(n => !n.read).length : 0;
      const badge = document.getElementById('navNotifBadge');
      if (badge) {
        badge.textContent = unreadCount;
        badge.style.display = unreadCount > 0 ? 'flex' : 'none';
      }
    }).catch(() => {}) : Promise.resolve();

    const accountArea = user 
      ? `
        <div class="flex items-center gap-4">
          <a href="notifications.html" class="relative w-8 h-8 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition">
            🔔
            <span id="navNotifBadge" class="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] font-black w-4 h-4 rounded-full items-center justify-center animate-pulse" style="display:none">0</span>
          </a>
          <button id="themeToggleBtn" class="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition">
            ${currentTheme === "dark" ? "☀️" : "🌙"}
          </button>
          <a href="${role === 'faculty' ? 'profile-teacher.html' : 'profile-student.html'}" class="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center hover:border-cyan-500/50 transition text-sm">👤</a>
          <button id="logoutBtn" class="text-[10px] font-black uppercase tracking-widest text-red-400 hover:text-red-300 transition hidden sm:block">Exit</button>
          <button id="mobileMenuBtn" class="lg:hidden w-8 h-8 flex flex-col items-center justify-center gap-1">
            <span class="w-5 h-0.5 bg-white rounded"></span>
            <span class="w-5 h-0.5 bg-white rounded"></span>
            <span class="w-4 h-0.5 bg-white rounded"></span>
          </button>
        </div>
      `
      : `
        <div class="flex items-center gap-4">
          <button id="themeToggleBtn" class="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition">
            ${currentTheme === "dark" ? "☀️" : "🌙"}
          </button>
          <a href="login.html" class="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white transition">Log In</a>
          <a href="signup.html" class="bg-cyan-500 text-black px-6 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest hover:bg-white transition shadow-lg shadow-cyan-500/20">Join</a>
        </div>
      `;

    const navLinksArr = user ? [
      { href: 'dashboard.html', label: 'Dashboard', icon: '🏠' },
      { href: 'feed.html', label: 'Feed', icon: '📰' },
      { href: 'forum.html', label: 'Forum', icon: '💬' },
      { href: 'focus.html', label: 'Focus', icon: '🎧' },
      { href: 'resources.html', label: 'Resources', icon: '📚' },
      { href: 'calendar.html', label: 'Calendar', icon: '📅' },
      { href: 'slots.html', label: 'Slots', icon: '⏰' },
      { href: 'chat.html', label: 'Chat', icon: '✉️' },
      { href: 'blog.html', label: 'Blogs', icon: '✍️' },
      { href: 'clubs.html', label: 'Clubs', icon: '🎭' },
      { href: 'leaderboard.html', label: 'Rankings', icon: '🏆' },
      ...(role === 'faculty' ? [{ href: 'faculty-gate.html', label: 'Moderation', icon: '🛡️' }] : []),
    ] : [
      { href: 'index.html', label: 'Home', icon: '🏠' },
      { href: 'feed.html', label: 'Feed', icon: '📰' },
      { href: 'blog.html', label: 'Blogs', icon: '✍️' },
    ];

    const desktopLinks = navLinksArr.map(l => 
      `<a href="${l.href}" class="hover:text-cyan-400 transition whitespace-nowrap">${l.label}</a>`
    ).join('');

    const mobileLinks = navLinksArr.map(l => 
      `<a href="${l.href}" class="flex items-center gap-3 px-4 py-3 hover:bg-white/5 rounded-xl transition">
        <span>${l.icon}</span>
        <span class="text-sm font-bold">${l.label}</span>
      </a>`
    ).join('');

    const navbarHTML = `
      <nav class="navbar-element fixed top-0 left-0 w-full z-[1000] bg-black/80 backdrop-blur-xl border-b border-white/10 px-4 md:px-6 py-3 flex justify-between items-center transition-all duration-300">
        <div class="flex items-center gap-6">
          <a href="${user ? 'dashboard.html' : 'index.html'}" class="text-xl font-black italic tracking-tighter uppercase text-white group">
            IIITK<span class="text-cyan-400 group-hover:text-white transition-colors duration-300">_O</span>
          </a>
          <div class="hidden lg:flex gap-4 text-[10px] font-black uppercase tracking-[0.15em] text-gray-400 flex-wrap">
            ${desktopLinks}
          </div>
        </div>
        ${accountArea}
      </nav>
      <div id="mobileMenu" class="fixed inset-0 z-[999] hidden">
        <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" id="mobileMenuOverlay"></div>
        <div class="absolute right-0 top-0 h-full w-72 bg-black/95 border-l border-white/10 p-6 pt-20 overflow-y-auto mobile-menu-panel">
          ${user ? `
            <div class="mb-6 pb-4 border-b border-white/10">
              <div class="text-sm font-black text-white">${helpers.escape(user.name)}</div>
              <div class="text-[10px] text-cyan-400 uppercase font-bold mt-1">${helpers.escape(role)}</div>
            </div>
          ` : ''}
          <div class="space-y-1">
            ${mobileLinks}
          </div>
          ${user ? `
            <div class="mt-6 pt-4 border-t border-white/10 space-y-1">
              <a href="${role === 'faculty' ? 'profile-teacher.html' : 'profile-student.html'}" class="flex items-center gap-3 px-4 py-3 hover:bg-white/5 rounded-xl transition">
                <span>👤</span><span class="text-sm font-bold">Profile</span>
              </a>
              <a href="notifications.html" class="flex items-center gap-3 px-4 py-3 hover:bg-white/5 rounded-xl transition">
                <span>🔔</span><span class="text-sm font-bold">Notifications</span>
              </a>
              <button id="mobileLogoutBtn" class="flex items-center gap-3 px-4 py-3 hover:bg-red-500/10 rounded-xl transition w-full text-left text-red-400">
                <span>🚪</span><span class="text-sm font-bold">Logout</span>
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    if (document.querySelector('.navbar-element')) document.querySelector('.navbar-element').remove();
    if (document.getElementById('mobileMenu')) document.getElementById('mobileMenu').remove();
    document.body.insertAdjacentHTML("afterbegin", navbarHTML);
    
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) logoutBtn.addEventListener("click", auth.logout);
    const mobileLogoutBtn = document.getElementById("mobileLogoutBtn");
    if (mobileLogoutBtn) mobileLogoutBtn.addEventListener("click", auth.logout);
    
    const themeToggleBtn = document.getElementById("themeToggleBtn");
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener("click", () => {
        const newTheme = theme.toggle();
        themeToggleBtn.textContent = newTheme === "dark" ? "☀️" : "🌙";
      });
    }

    // Mobile menu toggle
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mobileMenu = document.getElementById('mobileMenu');
    const mobileMenuOverlay = document.getElementById('mobileMenuOverlay');
    if (mobileMenuBtn && mobileMenu) {
      mobileMenuBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
      if (mobileMenuOverlay) mobileMenuOverlay.addEventListener('click', () => mobileMenu.classList.add('hidden'));
    }

    // Fire async notification badge update
    notifPromise;
  };

  const applyRoleVisibility = () => {
    const user = auth.current();
    if (!user) return;
    document.body.classList.remove('role-student', 'role-teacher', 'role-faculty');
    document.body.classList.add(`role-${user.role === 'teacher' ? 'teacher' : user.role}`);
  };

  const pages = {
    login: () => {
      const form = document.getElementById("loginForm");
      const err = document.getElementById("loginError");
      if (!form) return;
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (err) err.textContent = "";
        const email = form.querySelector('input[name="email"]')?.value || "";
        const password = form.querySelector('input[name="password"]')?.value || "";
        try {
          await auth.login({ email, password });
          window.location.href = "feed.html";
        } catch (ex) {
          if (err) err.textContent = ex.message || "Login failed.";
        }
      });
    },
    signup: () => {
      const form = document.getElementById("signupForm");
      const err = document.getElementById("signupError");

      if (!form) return;

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (err) err.textContent = "";
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        try {
          await auth.signup(data);
          window.location.href = "feed.html";
        } catch (ex) {
          if (err) err.textContent = ex.message || "Signup failed.";
        }
      });
    },
    forgotPassword: () => {
      const form = document.getElementById("forgotForm");
      const err = document.getElementById("forgotError");
      const success = document.getElementById("forgotSuccess");
      const sendOtpBtn = document.getElementById("sendResetOtpBtn");
      const emailInput = document.getElementById("forgotEmail");
      const emailStep = document.getElementById("emailStep");
      const resetStep = document.getElementById("resetStep");

      if (!form) return;

      if (sendOtpBtn) {
        sendOtpBtn.onclick = async () => {
          const email = emailInput.value;
          if (!email) return (err.textContent = "Email required");
          try {
            sendOtpBtn.disabled = true;
            await auth.forgotPassword(email);
            emailStep.classList.add("hidden");
            resetStep.classList.remove("hidden");
            err.textContent = "";
          } catch (ex) {
            err.textContent = ex.message;
            sendOtpBtn.disabled = false;
          }
        };
      }

      form.onsubmit = async (e) => {
        e.preventDefault();
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        try {
          await auth.resetPassword({
            email: data.email,
            otp: data.otp,
            newPassword: data.newPassword
          });
          success.textContent = "Password reset! Redirecting to login...";
          setTimeout(() => window.location.href = "login.html", 2000);
        } catch (ex) {
          err.textContent = ex.message;
        }
      };
    },
    feed: async () => {
      const list = document.getElementById("feedList");
      const search = document.getElementById("feedSearch");
      const sort = document.getElementById("feedSort");
      const tagChips = document.getElementById("tagChips");
      if (!list) return;

      let selectedTag = "";
      let allAvailableTags = new Set();

      const render = async () => {
        const query = search?.value || "";
        const sortBy = sort?.value || "recent";
        let url = `/posts?sort=${sortBy}&search=${query}`;
        if (selectedTag) url += `&tag=${selectedTag}`;
        
        const posts = await api.get(url);
        
        // Update allAvailableTags only if not filtering
        if (!selectedTag && !query) {
          posts.forEach(p => (p.tags || []).forEach(t => allAvailableTags.add(t)));
        }
        
        // Render Tag Chips
        if (tagChips) {
          const tagsToShow = allAvailableTags.size > 0 ? Array.from(allAvailableTags) : 
            Array.from(posts.reduce((acc, p) => {
              (p.tags || []).forEach(t => acc.add(t));
              return acc;
            }, new Set()));

          tagChips.innerHTML = tagsToShow.map(t => `
            <button onclick="APP.pages.feed.filterByTag('${helpers.escape(t)}')" 
                    class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border transition
                    ${selectedTag === t ? 'bg-cyan-500 text-black border-cyan-500' : 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20'}">
              ${helpers.escape(t)}
            </button>
          `).join('');

          if (selectedTag) {
            tagChips.innerHTML += `
              <button onclick="APP.pages.feed.filterByTag('')" class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition">
                Clear ×
              </button>
            `;
          }
        }

        list.innerHTML = posts.map(p => `
          <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.03] hover:border-white/20 transition cursor-pointer" onclick="window.location.href='post-detail.html?id=${p._id}'">
            <div class="flex justify-between items-start gap-6">
              <div>
                <div class="text-[10px] uppercase tracking-widest text-gray-500">${helpers.escape(p.user?.name || 'Anonymous')} • ${helpers.fmtDate(p.date)}</div>
                <h2 class="text-2xl font-black tracking-tighter mt-2">${helpers.escape(p.title)}</h2>
                <p class="text-gray-400 mt-4 leading-relaxed line-clamp-2">${helpers.escape(p.content)}</p>
                ${p.imageUrl ? `<img src="${p.imageUrl}" class="mt-4 rounded-xl max-h-[150px] w-auto border border-white/5" alt="Post Image">` : ''}
              </div>
              <div class="text-right">
                <div class="text-2xl font-black text-cyan-400">${(p.upvotes?.length || 0) - (p.downvotes?.length || 0)}</div>
                <div class="text-[8px] uppercase font-black text-gray-600 tracking-tighter">Net Votes</div>
              </div>
            </div>
            <div class="flex justify-between items-center mt-8">
              <div class="flex gap-2">
                ${(p.tags || []).map(t => `
                  <button onclick="event.stopPropagation(); APP.pages.feed.filterByTag('${helpers.escape(t)}')" 
                          class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20 transition">
                    ${helpers.escape(t)}
                  </button>
                `).join('')}
                ${(!p.tags || p.tags.length === 0) ? `
                  <button onclick="event.stopPropagation(); APP.pages.feed.filterByTag('Academics')" 
                          class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20 transition">
                    Academics
                  </button>
                ` : ''}
              </div>
              <div class="text-[10px] font-black uppercase tracking-widest text-gray-500">${p.comments?.length || 0} ANSWERS</div>
            </div>
          </div>
        `).join("");
      };

      APP.pages.feed.filterByTag = (tag) => {
        selectedTag = tag;
        render();
      };

      if (search) search.addEventListener("input", render);
      if (sort) sort.addEventListener("change", render);
      window.addEventListener('realtime:new_post', render);
      window.addEventListener('realtime:delete_post', render);
      render();
    },
    forum: async () => {
      const list = document.getElementById('feedList');
      const search = document.getElementById('feedSearch');
      const sort = document.getElementById('feedSort');
      const tagChips = document.getElementById('tagChips');
      const newThreadBtn = document.getElementById('newThreadBtn');
      const threadModal = document.getElementById('threadModal');
      const closeThreadModal = document.getElementById('closeThreadModal');
      const threadForm = document.getElementById('threadForm');
      if (!list) return;

      const currentUser = auth.current();
      const currentUserId = currentUser?.id || currentUser?._id;

      let selectedTag = '';
      let allTags = new Set();
      let viewMode = 'list'; // 'list' | 'detail'
      let currentDoubtId = null;

      const renderDoubtDetail = async (doubtId) => {
        currentDoubtId = doubtId;
        viewMode = 'detail';
        const doubt = await api.get(`/posts/${doubtId}`);
        if (!doubt || doubt.msg) {
          list.innerHTML = `<div class="text-red-400 p-8">Could not load discussion.</div>`;
          return;
        }
        const doubtAuthorId = doubt.user?._id?.toString() || doubt.user?.toString();
        const isOwnDoubt = doubtAuthorId === currentUserId;
        list.innerHTML = `
          <button onclick="APP.pages.forum.backToList()" class="mb-6 text-xs text-cyan-400 uppercase font-black hover:underline">← Back to Discussions</button>
          <div class="p-10 rounded-[3rem] border border-white/10 bg-white/[0.03] mb-8">
            <div class="text-xs uppercase tracking-[0.2em] text-gray-500">${helpers.escape(doubt.user?.name || 'Anonymous')} • ${helpers.fmtDate(doubt.date)}</div>
            <div class="flex justify-between items-start gap-4 mt-4 mb-4">
              <h1 class="text-4xl font-black tracking-tighter">${helpers.escape(doubt.title)}</h1>
              ${isOwnDoubt ? `
                <div class="flex items-center gap-2">
                  <button onclick="APP.pages.forum.editDoubt('${doubtId}')" class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10">Edit</button>
                  <button onclick="APP.pages.forum.deleteDoubt('${doubtId}')" class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10">Delete</button>
                </div>
              ` : ''}
            </div>
            <p class="text-xl text-gray-300 leading-relaxed">${helpers.escape(doubt.content)}</p>
            ${doubt.imageUrl ? `<img src="${doubt.imageUrl}" class="mt-6 rounded-2xl max-h-[400px] w-auto border border-white/10" alt="Doubt">` : ''}
            <div class="flex gap-2 mt-6">
              ${(doubt.tags || []).map(t => `<span class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">${helpers.escape(t)}</span>`).join('')}
            </div>
          </div>

          <h2 class="text-xs uppercase tracking-[0.3em] font-black text-gray-600 mb-6">${doubt.comments?.length || 0} ANSWERS</h2>
          <div id="answerList" class="space-y-6">
            ${(doubt.comments || []).map(a => {
              const aId = a._id?.toString();
              const aAuthorId = a.user?._id?.toString() || a.user?.toString();
              const isOwn = aAuthorId === currentUserId;
              const upvotes = a.upvotes?.length || 0;
              const downvotes = a.downvotes?.length || 0;
              const alreadyUpvoted = (a.upvotes || []).some(u => u.user?.toString() === currentUserId || u.user?._id?.toString() === currentUserId);
              const alreadyDownvoted = (a.downvotes || []).some(u => u.user?.toString() === currentUserId || u.user?._id?.toString() === currentUserId);
              const encodedText = encodeURIComponent(a.text || '');
              return `
              <div class="p-8 rounded-[2rem] border border-white/10 bg-white/[0.02]">
                <p class="text-lg text-gray-300 leading-relaxed">${helpers.escape(a.text)}</p>
                ${a.imageUrl ? `<img src="${a.imageUrl}" class="mt-4 rounded-xl max-h-[300px] w-auto border border-white/5" alt="Answer Image">` : ''}
                <div class="mt-6 flex items-center gap-4">
                  <div class="flex items-center gap-2 text-[10px] uppercase font-black tracking-widest text-gray-600 flex-1">
                    <div class="w-6 h-6 rounded-full bg-cyan-900/30 flex items-center justify-center">👤</div>
                    <span>${helpers.escape(a.user?.name || 'Anonymous')} • ${helpers.fmtDate(a.date)}</span>
                  </div>
                  <div class="flex items-center gap-2">
                    ${currentUserId && !isOwn ? `
                      <button onclick="APP.pages.forum.voteAnswer('${doubtId}', '${aId}', 'upvote')"
                        class="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border transition
                          ${alreadyUpvoted ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400' : 'border-white/20 text-gray-400 hover:border-cyan-500 hover:text-cyan-400'}">
                        👍 ${upvotes}
                      </button>
                      <button onclick="APP.pages.forum.voteAnswer('${doubtId}', '${aId}', 'downvote')"
                        class="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border transition
                          ${alreadyDownvoted ? 'bg-red-500/20 border-red-500 text-red-400' : 'border-white/20 text-gray-400 hover:border-red-500 hover:text-red-400'}">
                        👎 ${downvotes}
                      </button>
                    ` : `
                      <div class="flex items-center gap-2">
                        <span class="text-xs text-gray-600">👍 ${upvotes} 👎 ${downvotes}</span>
                        ${isOwn ? `
                          <button onclick="APP.pages.forum.editAnswer('${doubtId}', '${aId}', '${encodedText}')" class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10">Edit</button>
                          <button onclick="APP.pages.forum.deleteAnswer('${doubtId}', '${aId}')" class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10">Delete</button>
                        ` : ''}
                      </div>
                    `}
                  </div>
                </div>
              </div>`;
            }).join('') || '<div class="text-gray-600 p-6 text-center">No answers yet. Be the first to answer!</div>'}
          </div>

          <form id="forumAnswerForm" class="mt-10 space-y-4">
            <h3 class="text-xs uppercase tracking-[0.3em] font-black text-gray-500">Your Answer</h3>
            <textarea name="text" required placeholder="Share your knowledge..." class="w-full bg-white/[0.03] border border-white/10 p-6 rounded-[1.5rem] outline-none focus:border-cyan-500 text-lg text-gray-300 min-h-[160px]"></textarea>
            <div class="relative flex items-center gap-4 flex-wrap">
              <input type="file" id="forumAnswerFileInput" name="image" accept="image/*" class="file-input-sr-only">
              <label for="forumAnswerFileInput" class="cursor-pointer bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 px-4 py-2 rounded-full text-xs font-semibold hover:bg-cyan-500/20 transition select-none">📎 Attach Image</label>
              <span id="forumAnswerFileName" class="text-xs text-gray-500">No file chosen</span>
            </div>
            <button type="submit" class="bg-cyan-500 text-black px-10 py-4 rounded-2xl font-black uppercase text-xs tracking-[0.2em] hover:bg-white transition-all duration-300">Post Answer</button>
          </form>
        `;

        const forumFileInput = document.getElementById('forumAnswerFileInput');
        const forumFileNameSpan = document.getElementById('forumAnswerFileName');
        if (forumFileInput && forumFileNameSpan) {
          forumFileInput.addEventListener('change', () => {
            forumFileNameSpan.textContent = forumFileInput.files[0] ? forumFileInput.files[0].name : 'No file chosen';
          });
        }

        const answerForm = document.getElementById('forumAnswerForm');
        if (answerForm) {
          answerForm.onsubmit = async (e) => {
            e.preventDefault();
            const btn = answerForm.querySelector('[type="submit"]');
            if (btn) btn.disabled = true;
            const fd = new FormData(answerForm);
            const forumImg = fd.get('image');
            if (forumImg && forumImg.size === 0) fd.delete('image');
            const res = await api.upload(`/posts/comment/${doubtId}`, fd);
            if (res && Array.isArray(res)) {
              showToast('✓ Answer posted!', 'success');
              renderDoubtDetail(doubtId);
            } else {
              showToast(res?.msg || 'Failed to post answer', 'error');
              if (btn) btn.disabled = false;
            }
          };
        }
      };

      APP.pages.forum.backToList = () => {
        viewMode = 'list';
        currentDoubtId = null;
        renderList();
      };

      APP.pages.forum.voteAnswer = async (doubtId, answerId, type) => {
        await api.post(`/posts/comment/${doubtId}/${answerId}/${type}vote`, {});
        renderDoubtDetail(doubtId);
      };

      APP.pages.forum.editDoubt = async (doubtId) => {
        const doubt = await api.get(`/posts/${doubtId}`);
        if (!doubt || doubt.msg) return showToast('Could not load discussion.', 'error');
        const nextTitle = window.prompt('Edit title', doubt.title || '');
        if (nextTitle === null) return;
        const nextContent = window.prompt('Edit description', doubt.content || '');
        if (nextContent === null) return;
        const nextTags = window.prompt('Edit tags (comma separated)', (doubt.tags || []).join(', '));
        const payload = {
          title: nextTitle.trim(),
          content: nextContent.trim(),
          tags: nextTags === null ? '' : nextTags.trim(),
        };
        const updated = await api.put(`/posts/${doubtId}`, payload);
        if (updated && !updated.msg) {
          showToast('✓ Discussion updated!', 'success');
          renderDoubtDetail(doubtId);
        } else {
          showToast(updated?.msg || 'Failed to update discussion', 'error');
        }
      };

      APP.pages.forum.deleteDoubt = async (doubtId) => {
        if (!window.confirm('Delete this discussion permanently?')) return;
        const res = await api.delete(`/posts/${doubtId}`);
        if (res && !res.msg) {
          showToast('✓ Discussion deleted!', 'success');
          APP.pages.forum.backToList();
        } else {
          showToast(res?.msg || 'Failed to delete discussion', 'error');
        }
      };

      APP.pages.forum.editAnswer = async (doubtId, answerId, encodedExistingText) => {
        const existingText = decodeURIComponent(encodedExistingText || '');
        const nextText = window.prompt('Edit your answer', existingText);
        if (nextText === null) return;
        if (!nextText.trim()) return showToast('Answer cannot be empty', 'error');
        const res = await api.put(`/posts/comment/${doubtId}/${answerId}`, { text: nextText.trim() });
        if (res && !res.msg) {
          showToast('✓ Answer updated!', 'success');
          renderDoubtDetail(doubtId);
        } else {
          showToast(res?.msg || 'Failed to update answer', 'error');
        }
      };

      APP.pages.forum.deleteAnswer = async (doubtId, answerId) => {
        if (!window.confirm('Delete this answer permanently?')) return;
        const res = await api.delete(`/posts/comment/${doubtId}/${answerId}`);
        if (res && !res.msg) {
          showToast('✓ Answer deleted!', 'success');
          renderDoubtDetail(doubtId);
        } else {
          showToast(res?.msg || 'Failed to delete answer', 'error');
        }
      };

      const renderList = async () => {
        viewMode = 'list';
        const query = search?.value || '';
        const sortBy = sort?.value || 'recent';
        // Connect to actual backend API for posts instead of dummy values
        const doubts = await api.get(`/posts?search=${query}&sort=${sortBy}`);

        if (!doubts || doubts.msg || (Array.isArray(doubts) && doubts.length === 0)) {
          list.innerHTML = '<div class="text-gray-500 p-8 text-center text-xs uppercase tracking-widest font-bold">No discussions found.</div>';
          if (tagChips) tagChips.innerHTML = '';
          return;
        }

        let filtered = doubts;
        if (selectedTag) filtered = doubts.filter(d => (d.tags || []).includes(selectedTag));
        if (query) filtered = filtered.filter(d =>
          d.title?.toLowerCase().includes(query.toLowerCase()) ||
          d.content?.toLowerCase().includes(query.toLowerCase())
        );
        if (sortBy === 'popular') filtered.sort((a, b) => (b.comments?.length || 0) - (a.comments?.length || 0));
        if (sortBy === 'unanswered') filtered = filtered.filter(d => !d.comments?.length);

        doubts.forEach(d => (d.tags || []).forEach(t => allTags.add(t)));
        if (tagChips) {
          tagChips.innerHTML = Array.from(allTags).map(t => `
            <button onclick="APP.pages.forum.filterTag('${helpers.escape(t)}')"
              class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border transition
              ${selectedTag === t ? 'bg-cyan-500 text-black border-cyan-500' : 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20'}">
              ${helpers.escape(t)}
            </button>
          `).join('') + (selectedTag ? `<button onclick="APP.pages.forum.filterTag('')" class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400">Clear ×</button>` : '');
        }

        list.innerHTML = filtered.length === 0
          ? '<div class="text-gray-500 p-8 text-center">No discussions found.</div>'
          : filtered.map(d => `
            <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.03] hover:border-white/20 transition cursor-pointer"
                 onclick="APP.pages.forum.openDoubt('${d._id}')">
              <div class="flex justify-between items-start gap-6">
                <div class="flex-1">
                  <div class="text-[10px] uppercase tracking-widest text-gray-500">${helpers.escape(d.user?.name || 'Anonymous')} • ${helpers.fmtDate(d.date)}</div>
                  <h2 class="text-2xl font-black tracking-tighter mt-2">${helpers.escape(d.title)}</h2>
                  <p class="text-gray-400 mt-3 leading-relaxed line-clamp-2">${helpers.escape(d.content)}</p>
                </div>
                <div class="text-right min-w-[60px]">
                  <div class="text-2xl font-black text-cyan-400">${d.comments?.length || 0}</div>
                  <div class="text-[8px] uppercase font-black text-gray-600 tracking-tighter">Answers</div>
                </div>
              </div>
              <div class="flex justify-between items-center mt-6">
                <div class="flex gap-2 flex-wrap">
                  ${(d.tags || []).map(t => `<span class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">${helpers.escape(t)}</span>`).join('')}
                </div>
                <div class="text-[10px] font-black uppercase tracking-widest text-gray-500">
                  ${(d.comments || []).reduce((acc, a) => acc + (a.upvotes?.length || 0), 0)} upvotes
                </div>
              </div>
            </div>
          `).join('');
      };

      APP.pages.forum.openDoubt = (id) => renderDoubtDetail(id);
      APP.pages.forum.filterTag = (tag) => { selectedTag = tag; renderList(); };

      if (newThreadBtn) newThreadBtn.onclick = () => threadModal?.classList.remove('hidden');
      if (closeThreadModal) closeThreadModal.onclick = () => threadModal?.classList.add('hidden');

      if (threadForm) {
        threadForm.onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(threadForm);
          const title = fd.get('title');
          const content = fd.get('content');
          const tags = fd.get('tags');
          if (!title || !content) {
            showToast('Title and description are required', 'error');
            return;
          }
          const payload = new FormData();
          payload.append('title', title);
          payload.append('content', content);
          if (tags) payload.append('tags', tags);
          const res = await api.upload('/posts', payload);
          if (res._id) {
            showToast('✓ Discussion posted!', 'success');
            threadModal?.classList.add('hidden');
            threadForm.reset();
            renderList();
          } else {
            showToast(res.msg || 'Failed to post', 'error');
          }
        };
      }

      if (search) search.addEventListener('input', () => { if (viewMode === 'list') renderList(); });
      if (sort) sort.addEventListener('change', () => { if (viewMode === 'list') renderList(); });
      window.addEventListener('realtime:new_post', () => { if (viewMode === 'list') renderList(); });
      window.addEventListener('realtime:new_comment', (e) => { if (viewMode === 'detail' && e.detail?.postId === currentDoubtId) renderDoubtDetail(currentDoubtId); });

      renderList();
    },
    play: async () => {
      const lectureGrid = document.getElementById('lectureGrid');
      const conceptFilters = document.querySelectorAll('.concept-filter');
      const uploadVideoBtn = document.getElementById('uploadVideoBtn');
      const videoUploadModal = document.getElementById('videoUploadModal');
      const lectureUploadForm = document.getElementById('lectureUploadForm');
      const videoFileInput = document.getElementById('videoFileInput');
      const videoFileName = document.getElementById('videoFileName');
      const submitVideoBtn = document.getElementById('submitVideoBtn');
      
      const user = auth.current();
      if (user && user.role === 'faculty' && uploadVideoBtn) {
        uploadVideoBtn.classList.remove('hidden');
      }

      let currentConcept = 'all';

      // Gamification State
      const xpKey = 'iiitk.videoXP';
      let currentXP = parseInt(localStorage.getItem(xpKey) || '0');
      
      const levels = [
        { name: "Novice", xp: 0, emoji: "🎓" },
        { name: "Initiate", xp: 100, emoji: "📘" },
        { name: "Scholar", xp: 300, emoji: "🔬" },
        { name: "Master", xp: 600, emoji: "👑" },
        { name: "Legend", xp: 1000, emoji: "🌟" }
      ];

      const updateGamificationUI = () => {
        const panel = document.getElementById('gamificationPanel');
        if(!panel) return;
        panel.classList.remove('hidden');

        let currentLevel = levels[0];
        let nextLevel = levels[1];
        
        for (let i = 0; i < levels.length; i++) {
          if (currentXP >= levels[i].xp) {
            currentLevel = levels[i];
            nextLevel = levels[i+1] || levels[i];
          }
        }

        document.getElementById('totalXP').textContent = currentXP;
        document.getElementById('learnerLevel').textContent = currentLevel.name;
        document.getElementById('userBadge').textContent = currentLevel.emoji;
        
        if (currentLevel === nextLevel) {
          document.getElementById('nextLevelName').textContent = "Max Level";
          document.getElementById('xpProgress').textContent = currentXP;
          document.getElementById('xpTarget').textContent = "MAX";
          document.getElementById('xpBar').style.width = '100%';
        } else {
          document.getElementById('nextLevelName').textContent = nextLevel.name;
          const xpInLevel = currentXP - currentLevel.xp;
          const xpRequired = nextLevel.xp - currentLevel.xp;
          document.getElementById('xpProgress').textContent = currentXP;
          document.getElementById('xpTarget').textContent = nextLevel.xp;
          document.getElementById('xpBar').style.width = Math.min(100, (xpInLevel / xpRequired) * 100) + '%';
        }
      };

      const awardXP = (amount, reason) => {
        const oldLevel = levels.slice().reverse().find(l => currentXP >= l.xp);
        currentXP += amount;
        localStorage.setItem(xpKey, currentXP);
        const newLevel = levels.slice().reverse().find(l => currentXP >= l.xp);
        
        updateGamificationUI();
        showToast(`+${amount} XP: ${reason}`, 'success');
        
        if (oldLevel && newLevel && oldLevel.name !== newLevel.name) {
          setTimeout(() => showToast(`🎉 Level Up! You are now a ${newLevel.name} Learner!`, 'success'), 1500);
        }
      };

      updateGamificationUI();

      const renderLectures = async () => {
        const lectures = await api.get(`/lectures?concept=${currentConcept}`);
        if (!lectures || lectures.msg) {
          if (lectureGrid) lectureGrid.innerHTML = '<div class="text-red-400 p-8">Failed to load lectures</div>';
          return;
        }

        if (lectures.length === 0) {
          if (lectureGrid) lectureGrid.innerHTML = '<div class="text-gray-500 p-8 col-span-3 text-center text-xs uppercase tracking-widest font-bold">No lectures found for this concept</div>';
          return;
        }

        if (lectureGrid) {
          lectureGrid.innerHTML = lectures.map(l => `
            <div class="bg-white/[0.03] border border-white/10 rounded-[2rem] overflow-hidden hover:border-cyan-500/30 transition group">
              <video src="${helpers.escape(l.videoUrl)}" controls controlsList="nodownload" class="w-full h-56 object-cover bg-black gamified-video"></video>
              <div class="p-6">
                <div class="flex justify-between items-start mb-4">
                  <span class="text-[10px] uppercase tracking-widest text-cyan-400 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/20">${helpers.escape(l.concept)}</span>
                  <span class="text-[10px] uppercase tracking-widest text-gray-500">${helpers.fmtDate(l.date)}</span>
                </div>
                <h3 class="text-xl font-black tracking-tighter text-white mb-2 line-clamp-2">${helpers.escape(l.title)}</h3>
                <p class="text-xs text-gray-400 uppercase tracking-wider font-bold">Prof. ${helpers.escape(l.user?.name || 'Unknown')}</p>
              </div>
            </div>
          `).join('');

          // Wire Gamification Listeners
          const videos = lectureGrid.querySelectorAll('.gamified-video');
          videos.forEach(vid => {
            let hasAwardedPlay = false;
            vid.addEventListener('play', () => {
              if (!hasAwardedPlay) {
                awardXP(10, "Started a lecture");
                hasAwardedPlay = true;
              }
            });
            vid.addEventListener('timeupdate', () => {
              // Award XP at 80% completion
              if (vid.duration > 0 && vid.currentTime > vid.duration * 0.8 && !vid.dataset.finished) {
                vid.dataset.finished = 'true';
                awardXP(40, "Completed a lecture");
              }
            });
          });
        }
      };

      conceptFilters.forEach(btn => {
        btn.addEventListener('click', (e) => {
          conceptFilters.forEach(b => {
             b.classList.remove('bg-cyan-500', 'text-black');
             b.classList.add('bg-white/5', 'text-gray-300');
          });
          e.target.classList.remove('bg-white/5', 'text-gray-300');
          e.target.classList.add('bg-cyan-500', 'text-black');
          
          currentConcept = e.target.dataset.concept;
          renderLectures();
        });
      });

      if (uploadVideoBtn && videoUploadModal) {
        uploadVideoBtn.addEventListener('click', () => {
          videoUploadModal.classList.remove('hidden');
        });
      }

      if (videoFileInput && videoFileName) {
        videoFileInput.addEventListener('change', (e) => {
          if (e.target.files.length > 0) {
            videoFileName.textContent = e.target.files[0].name;
            videoFileName.classList.add('text-white');
          } else {
            videoFileName.textContent = 'Select Video File (MP4)';
            videoFileName.classList.remove('text-white');
          }
        });
      }

      if (lectureUploadForm) {
        lectureUploadForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          submitVideoBtn.disabled = true;
          submitVideoBtn.textContent = 'UPLOADING...';
          submitVideoBtn.classList.add('opacity-50', 'animate-pulse');

          const formData = new FormData(lectureUploadForm);
          const res = await api.upload('/lectures', formData);

          submitVideoBtn.disabled = false;
          submitVideoBtn.textContent = 'Upload Lecture';
          submitVideoBtn.classList.remove('opacity-50', 'animate-pulse');

          if (res._id) {
            showToast('✓ Lecture uploaded successfully!', 'success');
            videoUploadModal.classList.add('hidden');
            lectureUploadForm.reset();
            videoFileName.textContent = 'Select Video File (MP4)';
            videoFileName.classList.remove('text-white');
            renderLectures();
          } else {
            showToast(res.msg || 'Upload failed', 'error');
          }
        });
      }

      renderLectures();
    },
    postDetail: async () => {
      const id = new URLSearchParams(window.location.search).get('id');
      const container = document.getElementById('questionDetail');
      if (!container) return;

      const currentUser = auth.current();

      const render = async () => {
        const post = await api.get(`/posts/${id}`);

        const currentUserId = currentUser?.id || currentUser?._id;
        const postAuthorId = post.user?._id?.toString() || post.user?.toString();
        const isOwnPost = postAuthorId === currentUserId;

        const answerSectionHTML = `
            <form id="commentForm" class="mt-16 space-y-6">
              <h3 class="text-xs uppercase tracking-[0.3em] font-black text-gray-500">Your Answer</h3>
              <textarea name="text" required placeholder="Contribute your expertise..." class="w-full bg-white/[0.03] border border-white/10 p-8 rounded-[2rem] outline-none focus:border-cyan-500 text-lg text-gray-300 min-h-[200px]"></textarea>
              <div class="relative flex items-center gap-4 flex-wrap">
                <input type="file" id="commentFileInput" name="image" accept="image/*" class="file-input-sr-only">
                <label for="commentFileInput" class="cursor-pointer bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 px-4 py-2 rounded-full text-xs font-semibold hover:bg-cyan-500/20 transition select-none">📎 Attach Image</label>
                <span id="commentFileName" class="text-xs text-gray-500">No file chosen</span>
                <button type="submit" class="ml-auto bg-cyan-500 text-black px-10 py-4 rounded-2xl font-black uppercase text-xs tracking-[0.2em] hover:bg-white transition-all duration-300">Submit Answer</button>
              </div>
            </form>`;

        container.innerHTML = `
          <div class="space-y-12">
            <div class="p-10 rounded-[3rem] border border-white/10 bg-white/[0.03]">
              <div class="flex justify-between items-start gap-10">
                <div class="flex-1">
                  <div class="text-xs uppercase tracking-[0.2em] text-gray-500">${helpers.escape(post.user?.name)} • ${helpers.fmtDate(post.date)}</div>
                  ${isOwnPost ? `
                    <div class="mt-4 flex items-center gap-2">
                      <button onclick="APP.pages.postDetail.editPost('${post._id}')" class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10">Edit</button>
                      <button onclick="APP.pages.postDetail.deletePost('${post._id}')" class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500/10">Delete</button>
                    </div>
                  ` : ''}
                  <h1 class="text-5xl font-black tracking-tighter mt-4 leading-none">${helpers.escape(post.title)}</h1>
                  <div class="flex gap-2 mt-4">
                    ${(post.tags || []).map(t => `
                      <span class="text-[10px] uppercase tracking-widest px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                        ${helpers.escape(t)}
                      </span>
                    `).join('')}
                  </div>
                  <p class="text-xl text-gray-300 mt-8 leading-relaxed">${helpers.escape(post.content)}</p>
                  ${post.imageUrl ? `<img src="${post.imageUrl}" class="mt-8 rounded-2xl max-h-[500px] w-auto border border-white/10" alt="Doubt Image">` : ''}
                </div>
                <div class="flex flex-col items-center gap-4 bg-white/5 p-4 rounded-3xl border border-white/10">
                  <button onclick="APP.pages.postDetail.vote('${post._id}', 'upvote')" class="text-3xl hover:text-cyan-400 transition">▲</button>
                  <div class="text-3xl font-black">${(post.upvotes?.length || 0) - (post.downvotes?.length || 0)}</div>
                  <button onclick="APP.pages.postDetail.vote('${post._id}', 'downvote')" class="text-3xl hover:text-red-400 transition">▼</button>
                </div>
              </div>
            </div>

            <div class="space-y-6">
              <h2 class="text-xs uppercase tracking-[0.3em] font-black text-gray-600 mb-8">${post.comments?.length || 0} CONTRIBUTED ANSWERS</h2>
              ${post.comments.map(c => {
                const cId = c._id?.toString() || c._id;
                const cAuthorId = c.user?._id?.toString() || c.user?.toString();
                const alreadyUpvoted = (c.upvotes || []).some(u => u.user?.toString() === currentUserId || u.user?._id?.toString() === currentUserId);
                const isOwnComment = cAuthorId === currentUserId;
                const upvoteCount = c.upvotes?.length || 0;
                return `
                <div class="p-8 rounded-[2rem] border border-white/10 bg-white/[0.02]">
                  <p class="text-lg text-gray-300 leading-relaxed">${helpers.escape(c.text)}</p>
                  ${c.imageUrl ? `<img src="${c.imageUrl}" class="mt-4 rounded-xl max-h-[300px] w-auto border border-white/5" alt="Comment Image">` : ''}
                  <div class="mt-6 flex items-center gap-4">
                    <div class="flex items-center gap-4 text-[10px] uppercase font-black tracking-widest text-gray-600 flex-1">
                      <div class="w-6 h-6 rounded-full bg-cyan-900/30 flex items-center justify-center">👤</div>
                      <span>${helpers.escape(c.user?.name)} • ${helpers.fmtDate(c.date)}</span>
                    </div>
                    ${currentUserId && !isOwnComment ? `
                      <button onclick="APP.pages.postDetail.upvoteComment('${post._id}', '${cId}')"
                        class="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border transition
                          ${alreadyUpvoted ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400 cursor-default' : 'border-white/20 text-gray-400 hover:border-cyan-500 hover:text-cyan-400'}">
                        👍 <span>${upvoteCount}</span>
                      </button>
                    ` : `<span class="text-xs text-gray-600">👍 ${upvoteCount}</span>`}
                  </div>
                </div>`;
              }).join('')}
            </div>

            ${answerSectionHTML}
          </div>
        `;

        // Wire custom file input label
        const fileInput = document.getElementById('commentFileInput');
        const fileNameSpan = document.getElementById('commentFileName');
        if (fileInput && fileNameSpan) {
          fileInput.addEventListener('change', () => {
            fileNameSpan.textContent = fileInput.files[0] ? fileInput.files[0].name : 'No file chosen';
          });
        }

        const form = document.getElementById('commentForm');
        if (form) {
          form.onsubmit = async (e) => {
            e.preventDefault();
            const submitBtn = form.querySelector('[type="submit"]');
            if (submitBtn) submitBtn.disabled = true;
            try {
              const formData = new FormData(form);
              const imageFile = formData.get('image');
              if (imageFile && imageFile.size === 0) {
                formData.delete('image');
              }
              await api.upload(`/posts/comment/${id}`, formData);
              showToast('✓ Your answer has been submitted!', 'success');
              render();
            } catch (err) {
              console.error("Comment Error:", err);
              alert("Could not post comment.");
              if (submitBtn) submitBtn.disabled = false;
            }
          };
        }
      };

      APP.pages.postDetail.vote = async (postId, type) => {
        await api.post(`/posts/${type}/${postId}`, {});
        render();
      };

      APP.pages.postDetail.editPost = async (postId) => {
        const post = await api.get(`/posts/${postId}`);
        if (!post || post.msg) return showToast('Could not load post.', 'error');
        const nextTitle = window.prompt('Edit title', post.title || '');
        if (nextTitle === null) return;
        const nextContent = window.prompt('Edit description', post.content || '');
        if (nextContent === null) return;
        const nextTags = window.prompt('Edit tags (comma separated)', (post.tags || []).join(', '));
        const payload = {
          title: nextTitle.trim(),
          content: nextContent.trim(),
          tags: nextTags === null ? '' : nextTags.trim(),
        };
        const updated = await api.put(`/posts/${postId}`, payload);
        if (updated && !updated.msg) {
          showToast('✓ Post updated!', 'success');
          render();
        } else {
          showToast(updated?.msg || 'Failed to update post', 'error');
        }
      };

      APP.pages.postDetail.deletePost = async (postId) => {
        if (!window.confirm('Delete this post permanently?')) return;
        const res = await api.delete(`/posts/${postId}`);
        if (res && !res.msg) {
          showToast('✓ Post deleted!', 'success');
          window.location.href = 'feed.html';
        } else {
          showToast(res?.msg || 'Failed to delete post', 'error');
        }
      };

      APP.pages.postDetail.upvoteComment = async (postId, commentId) => {
        try {
          await api.post(`/posts/comment/${postId}/${commentId}/upvote`, {});
          render();
        } catch (err) {
          showToast('Could not upvote this answer.', 'error');
        }
      };

      window.addEventListener('realtime:new_comment', (e) => {
        if (e.detail && e.detail.postId === id) render();
      });
      window.addEventListener('realtime:vote_update', (e) => {
        if (e.detail && e.detail.postId === id) render();
      });

      render();
    },
    resources: async () => {
      const grid = document.getElementById("resourceGrid");
      const search = document.getElementById("resourceSearch");
      const filter = document.getElementById("resourceFilter");
      if (!grid) return;

      const render = async () => {
        const q = search?.value || "";
        const cat = filter?.value || "all";
        const resources = await api.get(`/resources?category=${cat}&search=${q}`);
        
        grid.innerHTML = resources.map(r => `
          <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.03] hover:border-white/20 transition">
            <div class="flex justify-between items-start mb-6">
              <div class="w-12 h-12 bg-cyan-500/20 text-cyan-300 flex items-center justify-center rounded-xl font-bold">PDF</div>
              <span class="text-[9px] font-bold px-3 py-1 rounded-full uppercase tracking-tighter ${r.verified ? 'text-cyan-300 bg-cyan-500/10 border border-cyan-500/30' : 'text-amber-300 bg-amber-500/10 border border-amber-500/30'}">${r.verified ? 'Verified' : 'Pending'}</span>
            </div>
            <h3 class="text-xl font-bold mb-2">${helpers.escape(r.title)}</h3>
            <p class="text-gray-500 text-xs mb-6 font-medium">Contributed by: ${helpers.escape(r.user?.name || 'Anonymous')}</p>
            <div class="flex justify-between items-center gap-4">
              <span class="text-[10px] text-gray-400 font-mono italic uppercase">${helpers.escape(r.category || 'General')} • ${helpers.escape(r.subject || 'Academic')}</span>
              <a href="${CONFIG.SOCKET_URL}${r.fileLink}" target="_blank" class="text-white text-xs font-bold underline underline-offset-8 decoration-cyan-500 hover:text-cyan-400 transition">Download</a>
            </div>
          </div>
        `).join("");
      };

      if (search) search.addEventListener("input", render);
      if (filter) filter.addEventListener("change", render);
      render();
    },
    resourcesUpload: async () => {
      const dropZone = document.getElementById('dropZone');
      const fileInput = document.getElementById('fileInput');
      const fileInfo = document.getElementById('fileInfo');
      const fileName = document.getElementById('fileName');
      const form = document.getElementById('resourceForm');
      const teacherSelect = document.getElementById('teacherSelect');
      if (!dropZone || !fileInput || !form) return;

      // Populate teachers dropdown
      if (teacherSelect) {
        const users = await api.get('/auth/users');
        const teachers = users.filter(u => u.role === 'teacher' || u.role === 'faculty');
        teacherSelect.innerHTML = `
          <option value="">Select a teacher for approval</option>
          ${teachers.map(t => `<option value="${t._id}">${t.name} (${t.department || 'Faculty'})</option>`).join('')}
        `;
      }

      dropZone.onclick = () => fileInput.click();
      dropZone.ondragover = (e) => { e.preventDefault(); dropZone.style.backgroundColor = 'rgba(34, 211, 238, 0.1)'; };
      dropZone.ondragleave = () => { dropZone.style.backgroundColor = ''; };
      dropZone.ondrop = (e) => {
        e.preventDefault();
        dropZone.style.backgroundColor = '';
        fileInput.files = e.dataTransfer.files;
        updateFileInfo();
      };

      fileInput.onchange = updateFileInfo;

      function updateFileInfo() {
        if (fileInput.files.length > 0) {
          fileName.textContent = fileInput.files[0].name;
          fileInfo.classList.remove('hidden');
        }
      }

      form.onsubmit = async (e) => {
        e.preventDefault();
        if (!fileInput.files.length) {
          showToast('Please select a file to upload.', 'error');
          return;
        }
        const submitBtn = form.querySelector('[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        const formData = new FormData(form);
        const res = await api.upload('/resources', formData);
        if (res._id) {
          showToast('Resource submitted! Faculty will review it shortly.', 'success');
          form.reset();
          fileInfo.classList.add('hidden');
        } else {
          showToast(res.msg || 'Upload failed', 'error');
        }
        if (submitBtn) submitBtn.disabled = false;
      };
    },
    chat: async () => {
      if (typeof io === 'undefined') return;
      const socket = io(CONFIG.SOCKET_URL);
      const user = auth.current();
      if (!user) return;
      
      const userId = user.id || user._id;
      socket.emit('join', userId);

      const list = document.getElementById('conversationsList');
      const container = document.getElementById('messagesContainer');
      const form = document.getElementById('messageForm');
      const input = document.getElementById('messageInput');
      const searchInput = document.getElementById('searchUsers');
      let currentChat = null;
      let allUsers = [];
      let conversations = [];

      const isMatch = (id1, id2) => {
        if (!id1 || !id2) return false;
        return String(id1) === String(id2);
      };

      const render = () => {
        if (!list) return;
        const searchTerm = searchInput?.value.toLowerCase() || "";
        
        // Filter users
        const filteredUsers = allUsers.filter(u => {
          if (!u) return false;
          const uId = u._id || u.id;
          const uName = (u.name || "").toLowerCase();
          const uRole = (u.role || "").toLowerCase();
          
          return !isMatch(uId, userId) && 
                 (uName.includes(searchTerm) || uRole.includes(searchTerm));
        });

        // Get IDs of users we already have conversations with
        const convoPartnerIds = conversations.map(c => {
          const p = c.partner;
          return p?._id || p?.id;
        }).filter(Boolean);

        let html = '';

        // Show Conversations
        if (conversations.length > 0 && !searchTerm) {
          html += '<div class="px-4 py-2 text-[10px] uppercase font-black text-gray-600 tracking-widest">Recent Chats</div>';
          html += conversations.map(c => {
            const partner = c.partner;
            if (!partner) return '';
            const partnerId = partner._id || partner.id;
            return `
              <div class="p-4 hover:bg-white/5 cursor-pointer flex items-center gap-3 border-b border-white/5 conversation-list-item ${isMatch(currentChat, partnerId) ? 'active' : ''}" 
                   id="convo-${partnerId}"
                   onclick="APP.pages.chat.select('${partnerId}', '${partner.name}')">
                <div class="w-10 h-10 rounded-full bg-cyan-900/50 flex items-center justify-center">👤</div>
                <div class="flex-1 overflow-hidden">
                  <div class="flex justify-between items-baseline">
                    <p class="font-bold text-sm truncate">${helpers.escape(partner.name)}</p>
                    <span class="text-[8px] text-gray-600">${helpers.fmtDate(c.updatedAt)}</span>
                  </div>
                  <p class="text-[10px] text-gray-500 truncate">${helpers.escape(c.lastMessage || 'No messages yet')}</p>
                </div>
              </div>
            `;
          }).join('');
        }

        // Show All Users / Directory
        const otherUsers = filteredUsers.filter(u => {
          const uId = u._id || u.id;
          return !convoPartnerIds.some(cpId => isMatch(uId, cpId));
        });

        if (otherUsers.length > 0) {
          html += `<div class="px-4 py-2 text-[10px] uppercase font-black text-gray-600 tracking-widest mt-4">${searchTerm ? 'Search Results' : 'Directory'}</div>`;
          html += otherUsers.map(u => {
            const uId = u._id || u.id;
            return `
              <div class="p-4 hover:bg-white/5 cursor-pointer flex items-center gap-3 border-b border-white/5 conversation-list-item ${isMatch(currentChat, uId) ? 'active' : ''}" 
                   id="convo-${uId}"
                   onclick="APP.pages.chat.select('${uId}', '${u.name}')">
                <div class="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center">👤</div>
                <div>
                  <p class="font-bold text-sm">${helpers.escape(u.name)}</p>
                  <p class="text-[10px] text-gray-500 uppercase">${helpers.escape(u.role)}</p>
                </div>
              </div>
            `;
          }).join('');
        }

        if (html === '') {
          html = '<div class="p-8 text-center text-gray-500 text-xs italic">No users found.</div>';
        }

        list.innerHTML = html;
      };

      const fetchData = async () => {
        const [usersRes, convosRes] = await Promise.all([
          api.get('/auth/users'),
          api.get('/messages/conversations')
        ]);
        allUsers = Array.isArray(usersRes) ? usersRes : [];
        conversations = Array.isArray(convosRes) ? convosRes : [];
        render();
      };

      if (searchInput) {
        searchInput.oninput = render;
      }

      APP.pages.chat.select = async (id, name) => {
        currentChat = id;
        render(); // Update active class

        const chatNameEl = document.getElementById('chatName');
        const chatAreaEl = document.getElementById('chatArea');
        if (chatNameEl) chatNameEl.textContent = name;
        if (chatAreaEl) chatAreaEl.classList.remove('hidden');
        
        if (input) input.disabled = false;
        const sendBtn = document.getElementById('sendBtn');
        if (sendBtn) sendBtn.disabled = false;
        
        if (container) container.innerHTML = `<div class="text-center text-gray-500 mt-10 italic">Loading conversation with ${helpers.escape(name)}...</div>`;
        
        // Load message history
        try {
          const history = await api.get(`/messages/${id}`);
          if (container) {
            if (history && Array.isArray(history) && history.length > 0) {
              container.innerHTML = history.map(msg => {
                const isSent = isMatch(msg.sender, userId);
                return `
                  <div class="flex ${isSent ? 'justify-end' : 'justify-start'}">
                    <div class="message-bubble p-4 ${isSent ? 'message-sent' : 'message-received'}">
                      ${helpers.escape(msg.text)}
                    </div>
                  </div>
                `;
              }).join('');
              container.scrollTop = container.scrollHeight;
            } else {
              container.innerHTML = `<div class="text-center text-gray-500 mt-10 italic">No messages yet. Send a greeting!</div>`;
            }
          }
        } catch (err) {
          console.error("History Error:", err);
          if (container) container.innerHTML = `<div class="text-center text-red-500 mt-10 italic">Failed to load history.</div>`;
        }
      };

      // Handle direct chat from URL
      const urlParams = new URLSearchParams(window.location.search);
      const targetId = urlParams.get('id');
      if (targetId) {
        // Wait for allUsers to be populated
        const checkUsers = setInterval(() => {
          if (allUsers.length > 0) {
            const targetUser = allUsers.find(u => isMatch(u._id || u.id, targetId));
            if (targetUser) {
              APP.pages.chat.select(targetId, targetUser.name);
            }
            clearInterval(checkUsers);
          }
        }, 100);
        setTimeout(() => clearInterval(checkUsers), 5000); // Stop after 5s
      }

      if (form) {
        form.onsubmit = (e) => {
          e.preventDefault();
          const text = input.value.trim();
          if (!text || !currentChat) return;
          
          const msgData = { 
            recipient: currentChat, 
            sender: userId, 
            senderName: user.name, 
            text, 
            createdAt: new Date() 
          };
          
          socket.emit('chat message', msgData);
          input.value = '';
          
          // Instant UI update for better UX
          const msgHtml = `
            <div class="flex justify-end w-full">
              <div class="message-bubble p-4 message-sent">
                ${helpers.escape(text)}
              </div>
            </div>
          `;
          if (container) {
            if (container.innerHTML.includes('italic')) container.innerHTML = '';
            container.innerHTML += msgHtml;
            container.scrollTop = container.scrollHeight;
          }
        };
      }

      socket.on('chat message', (msg) => {
        // If message belongs to current chat window
        const isCurrentChat = (isMatch(msg.sender, currentChat) && isMatch(msg.recipient, userId)) || 
                             (isMatch(msg.sender, userId) && isMatch(msg.recipient, currentChat));
        
        if (isCurrentChat) {
          // If I'm the sender, I already added it to UI for UX
          if (isMatch(msg.sender, userId)) {
            // Already added in form.onsubmit
          } else {
            const msgHtml = `
              <div class="flex justify-start w-full">
                <div class="message-bubble p-4 message-received">
                  ${helpers.escape(msg.text)}
                </div>
              </div>
            `;
            if (container) {
              if (container.innerHTML.includes('italic')) container.innerHTML = '';
              container.innerHTML += msgHtml;
              container.scrollTop = container.scrollHeight;
            }
          }
        }
        
        // Always refresh sidebar to show latest snippet and update order
        fetchData();
      });

      fetchData();
    },
    slots: async () => {
      const facultySelect = document.getElementById('facultySelect');
      const dateInput = document.getElementById('bookingDate');
      const slotGrid = document.getElementById('slotGrid');
      const bookBtn = document.getElementById('bookBtn');
      const myBookings = document.getElementById('myBookings');
      const user = auth.current();
      if (!user || !facultySelect) return;

      // Set default date to today
      if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.value = today;
        dateInput.min = today;
      }

      const TIMES = ["10:00", "11:30", "16:00", "17:00"];
      let selectedTime = "";
      let teachers = [];

      const render = async () => {
        if (teachers.length === 0) {
          const users = await api.get('/auth/users');
          teachers = users.filter(u => u.role === 'teacher' || u.role === 'faculty');
          facultySelect.innerHTML = teachers.map(t => `
            <option class="bg-black text-white" value="${t._id}">${t.name} (${t.expertise?.[0] || 'Faculty'})</option>
          `).join('');
        }

        const bookings = await api.get('/bookings');
        const mine = bookings.filter(b => b.student?._id === user.id || b.student === user.id);
        
        myBookings.innerHTML = mine.length === 0 
          ? '<p class="text-sm text-gray-500">No active bookings.</p>'
          : mine.map(b => `
            <div class="p-4 rounded-xl border border-white/10 bg-white/[0.02] flex justify-between items-center">
              <div>
                <p class="font-bold">${helpers.escape(b.teacher?.name || 'Faculty')}</p>
                <p class="text-xs text-gray-500 uppercase">${helpers.escape(b.bookingDate)} at ${helpers.escape(b.slot)} • ${helpers.escape(b.status)}</p>
              </div>
              <button onclick="APP.pages.slots.sync('${helpers.escape(b.teacher?.name)}', '${helpers.escape(b.slot)}', '${helpers.escape(b.bookingDate)}')" class="text-[10px] text-cyan-400 font-black uppercase hover:underline">Sync</button>
            </div>
          `).join('');

        const teacherId = facultySelect.value;
        const selectedDate = dateInput.value;
        const bookedTimes = new Set(bookings.filter(b => 
          (b.teacher?._id === teacherId || b.teacher === teacherId) && 
          b.bookingDate === selectedDate &&
          b.status !== 'cancelled'
        ).map(b => b.slot));
        
        slotGrid.innerHTML = TIMES.map(t => {
          const booked = bookedTimes.has(t);
          const selected = selectedTime === t;
          return `
            <button class="py-4 rounded-xl border ${booked ? 'bg-white/10 text-gray-600 border-white/10 cursor-not-allowed' : selected ? 'bg-cyan-500 text-black border-cyan-500 font-bold' : 'border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10'}" 
                    ${booked ? 'disabled' : ''} 
                    onclick="APP.pages.slots.select('${t}')">
                ${t}
            </button>
          `;
        }).join('');

        if (bookBtn) {
           bookBtn.disabled = !selectedTime || user.role === 'faculty';
           if (user.role === 'faculty') bookBtn.textContent = "FACULTY VIEW";
        }
      };

      APP.pages.slots.select = (t) => {
        selectedTime = t;
        render();
      };

      APP.pages.slots.sync = (teacher, slot, date) => {
        const datePart = date.replace(/-/g, '');
        const timePart = slot.replace(':', '');
        const start = `${datePart}T${timePart}00`;
        const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`IIITDMK: ${teacher}`)}&dates=${start}/${start}&details=Booked via IIITKOverflow`;
        window.open(url, '_blank');
      };

      if (bookBtn) {
        bookBtn.onclick = async () => {
          if (!selectedTime) return;
          const res = await api.post('/bookings', { 
            teacher: facultySelect.value, 
            slot: selectedTime,
            date: dateInput.value 
          });
          if (res._id || res.status === 'pending') {
            selectedTime = "";
            render();
            alert("Booking request sent!");
          } else {
            alert(res.msg || "Booking failed");
          }
        };
      }

      facultySelect.onchange = render;
      if (dateInput) dateInput.onchange = render;
      render();
    },
    leaderboard: async () => {
      const tabStudents = document.getElementById('tab-students');
      const tabTeachers = document.getElementById('tab-teachers');
      const tabAchievements = document.getElementById('tab-achievements');
      if (!tabStudents) return;

      const session = auth.current();
      const myId = session?.id || null;
      const myRole = session?.role || 'student';

      // Re-usable card builder
      const cardHTML = (entry, rank, isCenter = false, accentClass = 'text-cyan-400', borderClass = 'border-yellow-500') => {
        if (!entry) return `<div class="opacity-0"></div>`;
        const name = entry.user?.name || 'Scholar';
        const points = entry.points || 0;
        const sub = entry.user?.year ? `${entry.user.year} Year • ${entry.user?.branch || 'CSE'}` : (entry.user?.department || 'Faculty');
        if (isCenter) {
          return `
            <div class="bg-gradient-to-b from-amber-900/30 to-yellow-900/20 rounded-lg p-8 border-2 ${borderClass} order-1 md:order-2 md:scale-105">
              <div class="flex items-center gap-4 mb-4">
                <div class="rank-badge rank-1">👑</div>
                <div>
                  <h3 class="font-bold text-xl">${helpers.escape(name)}</h3>
                  <p class="text-gray-400 text-sm">${sub}</p>
                </div>
              </div>
              <div class="bg-yellow-900/20 p-4 rounded border border-yellow-600">
                <div class="text-3xl font-bold text-yellow-400">${points.toLocaleString()}</div>
                <div class="text-gray-300 text-sm font-semibold">Answer Upvotes</div>
              </div>
              <div class="mt-4 flex gap-1"><span class="text-lg">⭐</span><span class="text-lg">⭐</span><span class="text-lg">⭐</span></div>
            </div>`;
        }
        return `
          <div class="bg-gradient-to-b from-gray-900 to-gray-800 rounded-lg p-6 border border-gray-700 ${rank === 2 ? 'order-2 md:order-1' : 'order-3'}">
            <div class="flex items-center gap-4 mb-4">
              <div class="rank-badge rank-${rank}">${rank}</div>
              <div>
                <h3 class="font-bold text-lg">${helpers.escape(name)}</h3>
                <p class="text-gray-400 text-sm">${sub}</p>
              </div>
            </div>
            <div class="bg-gray-900 p-4 rounded">
              <div class="text-2xl font-bold ${accentClass}">${points.toLocaleString()}</div>
              <div class="text-gray-400 text-sm">Answer Upvotes</div>
            </div>
          </div>`;
      };

      const rowHTML = (entry, rank, accentClass = 'text-cyan-400') => {
        const name = entry.user?.name || 'Anonymous';
        const sub = entry.user?.year ? `${entry.user.year} Year • ${entry.user?.branch || 'CSE'}` : (entry.user?.department || 'Faculty');
        return `
          <div class="p-6 hover:bg-white/[0.02] transition flex items-center justify-between border-b border-white/5 last:border-0">
            <div class="flex items-center gap-6 flex-1">
              <span class="text-2xl font-black text-gray-700 w-8">${rank}</span>
              <div>
                <h4 class="font-bold text-lg text-white">${helpers.escape(name)}</h4>
                <div class="text-[9px] uppercase tracking-widest text-gray-500">${sub}</div>
              </div>
            </div>
            <div class="text-right">
              <div class="font-black ${accentClass} text-2xl">${entry.points}</div>
              <div class="text-[8px] text-gray-600 uppercase font-black tracking-tighter">Answer Upvotes</div>
            </div>
          </div>`;
      };

      const renderTab = async (roleKey) => {
        const isTeacher = roleKey === 'teachers';
        const top3El = document.getElementById(`top3Cards-${roleKey}`);
        const listEl = document.getElementById(`leaderboardList-${roleKey}`);
        const myRankEl = document.getElementById(`myRank-${roleKey}`);
        const myRankNumEl = document.getElementById(`myRankNum-${roleKey}`);
        const myRankPtsEl = document.getElementById(`myRankPts-${roleKey}`);
        const myRankNameEl = document.getElementById(`myRankName-${roleKey}`);
        const accentClass = isTeacher ? 'text-purple-400' : 'text-cyan-400';
        const borderClass = isTeacher ? 'border-purple-500' : 'border-yellow-500';

        if (!listEl) return;
        listEl.innerHTML = '<div class="p-6 text-gray-500">Loading…</div>';

        try {
          await api.post('/leaderboard/calculate', {});
        } catch (e) {
          console.warn('Leaderboard recalc not available');
        }

        const apiRole = isTeacher ? 'teacher' : 'student';
        const list = await api.get(`/leaderboard?role=${apiRole}`);

        if (top3El) {
          const top1 = list[0] || null;
          const top2 = list[1] || null;
          const top3 = list[2] || null;
          top3El.innerHTML = `
            ${cardHTML(top2, 2, false, accentClass, borderClass)}
            ${cardHTML(top1, 1, true, accentClass, borderClass)}
            ${cardHTML(top3, 3, false, accentClass, borderClass)}
          `;
        }

        listEl.innerHTML = list.slice(3).map((entry, idx) => rowHTML(entry, idx + 4, accentClass)).join('') ||
          '<div class="p-6 text-gray-500">No entries yet.</div>';

        // Show "your rank" box
        if (myId && myRankEl) {
          const myEntry = list.find(e => e.user?._id === myId || e.user === myId);
          const myRank = myEntry ? list.indexOf(myEntry) + 1 : null;
          const showBox = isTeacher ? ['teacher', 'faculty'].includes(myRole) : myRole === 'student';
          if (showBox && myEntry) {
            myRankEl.classList.remove('hidden');
            if (myRankNumEl) myRankNumEl.textContent = `#${myRank}`;
            if (myRankPtsEl) myRankPtsEl.textContent = myEntry.points;
            if (myRankNameEl) myRankNameEl.textContent = myEntry.user?.name || '—';
          }
        }
      };

      // Tab switching
      const allTabs = [
        { btn: tabStudents, content: document.getElementById('content-students'), key: 'students' },
        { btn: tabTeachers, content: document.getElementById('content-teachers'), key: 'teachers' },
        { btn: tabAchievements, content: document.getElementById('content-achievements'), key: null },
      ];

      const activateTab = (activeKey) => {
        allTabs.forEach(({ btn, content }) => {
          btn.classList.remove('tab-active');
          btn.classList.add('text-gray-400');
          if (content) content.classList.add('hidden');
        });
        const active = allTabs.find(t => t.key === activeKey || (activeKey === 'achievements' && t.key === null));
        if (active) {
          active.btn.classList.add('tab-active');
          active.btn.classList.remove('text-gray-400');
          if (active.content) active.content.classList.remove('hidden');
        }
      };

      tabStudents.addEventListener('click', () => { activateTab('students'); renderTab('students'); });
      tabTeachers.addEventListener('click', () => { activateTab('teachers'); renderTab('teachers'); });
      tabAchievements.addEventListener('click', () => activateTab('achievements'));

      // Load student tab by default
      activateTab('students');
      renderTab('students');
    },
    blog: async () => {
      const list = document.getElementById('blogList');
      const search = document.getElementById('blogSearch');
      const filter = document.getElementById('blogFilter');
      if (!list) return;

      const render = async () => {
        const cat = filter?.value || "all";
        const q = search?.value || "";
        const blogs = await api.get(`/blogs?category=${cat}&search=${q}`);
        
        list.innerHTML = blogs.map(b => `
          <article class="p-10 bg-white/[0.02] border border-white/10 rounded-[3rem] hover:border-white/20 transition">
            <div class="flex justify-between items-start mb-6">
              <h3 class="text-3xl font-black tracking-tighter">${helpers.escape(b.title)}</h3>
              <span class="text-[10px] border border-cyan-500/50 text-cyan-400 px-4 py-1.5 rounded-full uppercase font-black tracking-widest">${helpers.escape(b.category || 'PHD')}</span>
            </div>
            <p class="text-gray-400 leading-relaxed text-lg mb-8 line-clamp-3">${helpers.escape(b.content)}</p>
            ${b.imageUrl ? `<img src="${b.imageUrl}" class="mb-8 rounded-2xl max-h-[300px] w-auto border border-white/10" alt="Blog Image">` : ''}
            <div class="flex items-center justify-between pt-8 border-t border-white/5">
              <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-full bg-cyan-900/50 flex items-center justify-center text-[10px]">👤</div>
                <span class="text-xs font-black uppercase tracking-widest text-gray-300">${helpers.escape(b.user?.name || 'Scholar')}</span>
              </div>
              <span class="text-[10px] text-gray-600 font-black uppercase tracking-[0.2em]">${helpers.fmtDate(b.date)}</span>
            </div>
          </article>
        `).join('');
      };

      if (search) search.oninput = render;
      if (filter) filter.onchange = render;
      window.addEventListener('realtime:new_blog', render);
      window.addEventListener('realtime:delete_blog', render);
      render();
    },
    writeBlog: () => {
      const form = document.getElementById('blogForm');
      if (!form) return;
      form.onsubmit = async (e) => {
        e.preventDefault();
        try {
          const formData = new FormData(form);
          const imageFile = formData.get('image');
          if (imageFile && imageFile.size === 0) {
            formData.delete('image');
          }
          const content = formData.get('body');
          if (content) {
            formData.set('content', content);
            formData.delete('body');
          }
          formData.append('category', auth.current().role === 'faculty' ? 'faculty' : 'student');
          
          const res = await api.upload('/blogs', formData);
          if (res._id) window.location.href = 'blog.html';
          else alert(res.msg || "Failed to post blog");
        } catch (err) {
          console.error("Blog Error:", err);
          alert("An error occurred while publishing your blog.");
        }
      };
    },
    teachers: async () => {
      const grid = document.getElementById('teachersGrid');
      const searchInput = document.getElementById('searchInput');
      const deptFilter = document.getElementById('deptFilter');
      const expertiseFilter = document.getElementById('expertiseFilter');
      const sortFilter = document.getElementById('sortFilter');
      if (!grid) return;

      const render = async () => {
        const users = await api.get('/auth/users');
        const search = searchInput?.value.toLowerCase() || "";
        const dept = deptFilter?.value || "";
        const expertise = expertiseFilter?.value || "";
        const sort = sortFilter?.value || "name";

        const teachers = users.filter(u => u.role === 'faculty' || u.role === 'teacher').map(t => ({
          ...t,
          rating: 4.5 + (t.name.length % 5) * 0.1,
          sessionsCompleted: (t.name.length * 7) % 50
        }));

        let filteredTeachers = teachers.filter(t => {
          const matchName = t.name.toLowerCase().includes(search) || t.email.toLowerCase().includes(search);
          const matchDept = !dept || t.department === dept;
          const matchExpertise = !expertise || (t.expertise && t.expertise.includes(expertise));
          return matchName && matchDept && matchExpertise;
        });

        if (sort === 'rating') filteredTeachers.sort((a, b) => b.rating - a.rating);
        else filteredTeachers.sort((a, b) => a.name.localeCompare(b.name));

        const noResults = document.getElementById('noResults');
        if (noResults) noResults.classList.toggle('hidden', filteredTeachers.length > 0);

        grid.innerHTML = filteredTeachers.map(t => `
          <div class="teacher-card p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.03] hover:border-cyan-500/30 transition text-center">
            <div class="w-20 h-20 rounded-full border-2 border-amber-500/50 bg-amber-900/20 mx-auto flex items-center justify-center text-4xl mb-6">👨‍🏫</div>
            <h3 class="text-2xl font-black tracking-tighter">${helpers.escape(t.name)}</h3>
            <p class="text-amber-400 font-black text-[10px] uppercase tracking-widest mt-2">${helpers.escape(t.department || 'CSE')} FACULTY</p>
            <div class="mt-6 flex justify-center gap-8 border-y border-white/5 py-6">
              <div>
                <div class="text-xl font-black text-white">${t.rating.toFixed(1)}</div>
                <div class="text-[8px] text-gray-600 font-black uppercase tracking-tighter">Rating</div>
              </div>
              <div>
                <div class="text-xl font-black text-white">${t.sessionsCompleted}</div>
                <div class="text-[8px] text-gray-600 font-black uppercase tracking-tighter">Sessions</div>
              </div>
            </div>
            <div class="mt-8 flex gap-3">
              <a href="chat.html?id=${t._id}" class="flex-1 bg-white/5 border border-white/10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-white hover:text-black transition">Message</a>
              <a href="slots.html?faculty=${t._id}" class="flex-1 bg-cyan-500 text-black py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-white transition">Book Slot</a>
            </div>
          </div>
        `).join("");
      };

      if (searchInput) searchInput.oninput = render;
      if (deptFilter) deptFilter.onchange = render;
      if (expertiseFilter) expertiseFilter.onchange = render;
      if (sortFilter) sortFilter.onchange = render;
      render();
    },
    users: async () => {
      const grid = document.getElementById('usersGrid');
      const searchInput = document.getElementById('searchInput');
      if (!grid) return;

      const render = async () => {
        const users = await api.get('/auth/users');
        const search = (searchInput?.value || "").trim().toLowerCase();
        const current = auth.current();

        let students = users.filter(u => (u.role || "").toLowerCase() === 'student' && u._id !== current.id);
        if (search) {
          students = students.filter(s => {
            const name = (s.name || "").toLowerCase();
            const email = (s.email || "").toLowerCase();
            return name.includes(search) || email.includes(search);
          });
        }

        grid.innerHTML = students.map(u => `
          <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.03] hover:border-cyan-500/30 transition">
            <div class="flex items-center gap-6 mb-6">
              <div class="w-16 h-16 rounded-full bg-cyan-900/30 border border-cyan-500/20 flex items-center justify-center text-2xl">👤</div>
              <div>
                <h3 class="text-xl font-bold">${helpers.escape(u.name)}</h3>
                <p class="text-[10px] text-gray-500 font-black uppercase tracking-widest">${helpers.escape(u.year || '1st')} YEAR • ${helpers.escape(u.branch || 'CSE')}</p>
              </div>
            </div>
            <div class="flex gap-3">
              <a href="chat.html?id=${u._id}" class="flex-1 bg-cyan-500 text-black py-3 rounded-2xl text-center text-[10px] font-black uppercase tracking-widest hover:bg-white transition">Message</a>
              <a href="user-profile.html?id=${u._id}" class="flex-1 bg-white/5 border border-white/10 py-3 rounded-2xl text-center text-[10px] font-black uppercase tracking-widest hover:bg-white hover:text-black transition">Profile</a>
            </div>
          </div>
        `).join("");
      };

      if (searchInput) searchInput.oninput = render;
      render();
    },
    /* first duplicate profile removed — kept the more complete version below */

    profile: async () => {
      const urlParams = new URLSearchParams(window.location.search);
      let userId = urlParams.get('id');
      const currentUser = auth.current();
      
      if (!userId && currentUser) {
        userId = currentUser.id || currentUser._id;
      }
      if (!userId) {
        window.location.href = 'index.html';
        return;
      }

      const isOwnProfile = currentUser && ((currentUser.id || currentUser._id) === userId);

      const profileRes = await api.get(`/profile/user/${userId}`);
      if (!profileRes || profileRes.msg) {
        document.getElementById('userName').textContent = "User not found";
        document.getElementById('userBio').textContent = "No information available.";
        return;
      }

      const { user, stats } = profileRes;

      document.getElementById('userName').textContent = helpers.escape(user.name);
      document.getElementById('userEmail').textContent = helpers.escape(user.email);
      document.getElementById('userRole').textContent = helpers.escape(user.role).toUpperCase();
      
      // Role Specific Details
      if (user.role === 'student') {
        const pDetails = document.getElementById('studentDetails');
        if (pDetails) {
          pDetails.textContent = `${user.year ? user.year + ' yr • ' : ''}${helpers.escape(user.department || 'No Dept')}`;
          pDetails.classList.remove('hidden');
        }
      } else {
        const pDetails = document.getElementById('facultyDetails');
        if (pDetails) {
          pDetails.classList.remove('hidden');
          document.getElementById('facultyDept').textContent = `${helpers.escape(user.department || 'Academic')} FACULTY`;
          if (user.educationalQualification) {
            document.getElementById('facultyEdu').textContent = `🎓 ${helpers.escape(user.educationalQualification)}`;
          }
          if (user.googleScholarId) {
            document.getElementById('facultyScholar').innerHTML = `<a href="https://scholar.google.com/citations?user=${user.googleScholarId}" target="_blank" class="hover:text-cyan-300 transition">📚 Google Scholar Profile ↗</a>`;
          }
        }
      }

      // Stats
      if (stats) {
        document.getElementById('statDoubtsAsked').textContent = stats.doubtsAsked || 0;
        document.getElementById('statAnswersGiven').textContent = stats.answersGiven || 0;
        document.getElementById('statBlogsPosted').textContent = stats.blogsPosted || 0;
      }

      // Action Buttons
      const msgBtn = document.getElementById('messageBtn');
      const editBtn = document.getElementById('editProfileBtn');
      
      if (isOwnProfile) {
        if (msgBtn) msgBtn.classList.add('hidden');
        if (editBtn) {
          editBtn.classList.remove('hidden');
          editBtn.onclick = () => {
            window.location.href = user.role === 'faculty' ? 'profile-teacher.html' : 'profile-student.html';
          };
        }
      } else {
        if (msgBtn) {
          msgBtn.classList.remove('hidden');
          msgBtn.onclick = () => window.location.href = `chat.html?user=${userId}`;
        }
      }

      // Not fetching additional tabs as per user request to limit visibility
    },
    profileStudent: async () => {
      const current = auth.current();
      if (!current) return;
      
      const profileData = await api.get('/profile/me');
      const user = profileData?.user || current;

      const nameEl = document.getElementById("profileName");
      const emailEl = document.getElementById("profileEmail");
      const deptYearEl = document.getElementById("profileDeptYear");
      if (nameEl) nameEl.textContent = user.name;
      if (emailEl) emailEl.textContent = user.email;
      if (deptYearEl && user.year && user.department) {
        deptYearEl.textContent = `${user.year}${['st','nd','rd','th'][Math.min(user.year-1, 3)] || 'th'} Year • ${user.department}`;
        deptYearEl.classList.remove("hidden");
      }

      const stats = await api.get('/profile/stats');
      const setText = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(v);
      };
      setText("statQuestions", stats.contributions || 0);
      
      const bookingStats = await api.get('/bookings/stats');
      setText("statBookings", bookingStats.count || 0);
      
      const clubStats = await api.get('/clubs/stats');
      setText("statClubs", clubStats.count || 0);

      // Render Heatmap
      const heatmapContainer = document.getElementById('contributionHeatmap');
      if (heatmapContainer) {
        let html = '';
        for(let w=0; w<52; w++) {
          html += '<div class="flex flex-col gap-1">';
          for(let d=0; d<7; d++) {
            const activity = Math.random();
            let opacity = 'bg-white/5 border border-white/10';
            if (activity > 0.95) opacity = `bg-cyan-400 border border-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.5)]`;
            else if (activity > 0.85) opacity = `bg-cyan-700/60 border border-cyan-500`;
            else if (activity > 0.70) opacity = `bg-cyan-900/40 border border-cyan-800`;
            html += `<div class="w-3 h-3 rounded-sm ${opacity} cursor-pointer hover:border-white transition" title="Activity on day"></div>`;
          }
          html += '</div>';
        }
        heatmapContainer.innerHTML = html;
      }

      // Edit Profile Modal Logic
      const editBtn = document.getElementById('editProfileBtn');
      const editModal = document.getElementById('editProfileModal');
      const closeEditModal = document.getElementById('closeEditModal');
      const editForm = document.getElementById('editProfileForm');

      if (editBtn && editModal) {
        editBtn.onclick = () => {
          document.getElementById('editName').value = user.name || '';
          if(user.year) document.getElementById('editYear').value = user.year;
          if(user.department) document.getElementById('editDept').value = user.department;
          editModal.classList.remove('hidden');
        };
        closeEditModal.onclick = () => editModal.classList.add('hidden');
        
        editForm.onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById('saveProfileBtn');
          const originalText = btn.textContent;
          btn.textContent = 'Saving...';
          btn.disabled = true;

          try {
            const formData = new FormData(editForm);
            const data = Object.fromEntries(formData.entries());
            await api.put('/profile/user', data);
            
            showToast('✓ Profile updated successfully', 'success');
            setTimeout(() => window.location.reload(), 1000);
          } catch (err) {
            console.error("Profile update error", err);
            alert("Failed to update profile. Please try again.");
          } finally {
            btn.textContent = originalText;
            btn.disabled = false;
          }
        };
      }
    },
    profileTeacher: async () => {
      const current = auth.current();
      if (!current) return;
      
      const profileData = await api.get('/profile/me');
      const user = profileData?.user || current;

      const nameEl = document.getElementById("profileName");
      const emailEl = document.getElementById("profileEmail");
      const deptYearEl = document.getElementById("profileDeptYear");
      const eduEl = document.getElementById("profileEdu");
      const scholarEl = document.getElementById("profileScholar");
      
      if (nameEl) nameEl.textContent = user.name;
      if (emailEl) emailEl.textContent = user.email;
      
      if (deptYearEl && user.department) {
        deptYearEl.textContent = `${user.department} FACULTY`;
        deptYearEl.classList.remove("hidden");
      }
      if (eduEl && user.educationalQualification) {
        eduEl.textContent = `🎓 ${user.educationalQualification}`;
        eduEl.classList.remove("hidden");
      }
      if (scholarEl && user.googleScholarId) {
        scholarEl.innerHTML = `<a href="https://scholar.google.com/citations?user=${user.googleScholarId}" target="_blank" class="hover:text-cyan-300 transition">📚 Google Scholar Profile ↗</a>`;
        scholarEl.classList.remove("hidden");
      }

      const setText = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(v);
      };

      const pendingResources = await api.get('/resources/pending');
      setText("statPendingResources", pendingResources.length || 0);
      
      const pendingPosts = await api.get('/posts/pending');
      setText("statPendingQuestions", pendingPosts.length || 0);

      // Render Heatmap (Purple for Faculty)
      const heatmapContainer = document.getElementById('contributionHeatmap');
      if (heatmapContainer) {
        let html = '';
        for(let w=0; w<52; w++) {
          html += '<div class="flex flex-col gap-1">';
          for(let d=0; d<7; d++) {
            const activity = Math.random();
            let opacity = 'bg-white/5 border border-white/10';
            if (activity > 0.95) opacity = `bg-purple-400 border border-purple-300 shadow-[0_0_8px_rgba(168,85,247,0.5)]`;
            else if (activity > 0.85) opacity = `bg-purple-700/60 border border-purple-500`;
            else if (activity > 0.70) opacity = `bg-purple-900/40 border border-purple-800`;
            html += `<div class="w-3 h-3 rounded-sm ${opacity} cursor-pointer hover:border-white transition" title="Activity on day"></div>`;
          }
          html += '</div>';
        }
        heatmapContainer.innerHTML = html;
      }

      // Edit Profile Modal Logic
      const editBtn = document.getElementById('editProfileBtn');
      const editModal = document.getElementById('editProfileModal');
      const closeEditModal = document.getElementById('closeEditModal');
      const editForm = document.getElementById('editProfileForm');

      if (editBtn && editModal) {
        editBtn.onclick = () => {
          document.getElementById('editName').value = user.name || '';
          if(user.department) document.getElementById('editDept').value = user.department;
          if(user.educationalQualification) document.getElementById('editEdu').value = user.educationalQualification;
          if(user.googleScholarId) document.getElementById('editScholar').value = user.googleScholarId;
          editModal.classList.remove('hidden');
        };
        closeEditModal.onclick = () => editModal.classList.add('hidden');
        
        editForm.onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById('saveProfileBtn');
          const originalText = btn.textContent;
          btn.textContent = 'Saving...';
          btn.disabled = true;

          try {
            const formData = new FormData(editForm);
            const data = Object.fromEntries(formData.entries());
            await api.put('/profile/user', data);
            
            showToast('✓ Profile updated successfully', 'success');
            setTimeout(() => window.location.reload(), 1000);
          } catch (err) {
            console.error("Profile update error", err);
            alert("Failed to update profile. Please try again.");
          } finally {
            btn.textContent = originalText;
            btn.disabled = false;
          }
        };
      }
    },
    clubs: async () => {
      const list = document.getElementById('clubList');
      const eventList = document.getElementById('eventList');
      const newsList = document.getElementById('clubNewsList');
      const modal = document.getElementById('clubModal');
      const newBtn = document.getElementById('newClubBtn');
      const closeBtn = document.getElementById('closeClubModal');
      const form = document.getElementById('clubForm');
      if (!list) return;

      const user = auth.current();
      if (newBtn && user.role !== 'faculty') newBtn.style.display = 'none';

      const categoryEmoji = { tech: '💻', academic: '📚', cultural: '🎭', sport: '⚽', social: '🤝', other: '🌟' };

      const render = async () => {
        const clubs = await api.get('/clubs');
        list.innerHTML = clubs.length === 0
          ? '<div class="text-gray-600 p-10 text-center uppercase text-xs font-black tracking-widest">No clubs yet. Faculty can create one!</div>'
          : clubs.map(c => {
          const isMember = (c.members || []).some(m => (m._id || m).toString() === (user?.id || ''));
          const isPending = (c.pendingMembers || []).some(m => (m._id || m).toString() === (user?.id || ''));
          const isLeader = c.leader && ((c.leader._id || c.leader).toString() === (user?.id || ''));
          const isFaculty = c.faculty && ((c.faculty._id || c.faculty).toString() === (user?.id || ''));

          let actionBtn;
          if (isMember || isLeader || isFaculty) {
            actionBtn = `<a href="club-profile.html?id=${c._id}" class="text-[10px] border border-white/20 text-white px-6 py-2 rounded-full uppercase font-black tracking-widest hover:bg-white hover:text-black transition">View Club →</a>`;
          } else if (isPending) {
            actionBtn = `<span class="text-[10px] border border-amber-500/50 text-amber-400 px-6 py-2 rounded-full uppercase font-black tracking-widest">Pending...</span>`;
          } else {
            actionBtn = `<button onclick="APP.pages.clubs.apply('${c._id}')" class="text-[10px] border border-cyan-500/50 text-cyan-400 px-6 py-2 rounded-full uppercase font-black tracking-widest hover:bg-cyan-500 hover:text-black transition">Apply to Join</button>`;
          }

          // Collect all events for sidebar
          return `
            <div class="p-10 bg-white/[0.02] border border-white/10 rounded-[3rem] hover:border-white/20 transition">
              <div class="flex justify-between items-start mb-6">
                <div class="flex items-center gap-4">
                  <span class="text-4xl">${categoryEmoji[c.category] || '🌟'}</span>
                  <div>
                    <h3 class="text-3xl font-black tracking-tighter">${helpers.escape(c.name)}</h3>
                    <span class="text-[9px] uppercase tracking-widest text-gray-600 font-black">${helpers.escape(c.category || 'Other')} Club</span>
                  </div>
                </div>
                ${actionBtn}
              </div>
              <p class="text-gray-400 leading-relaxed text-lg mb-4">${helpers.escape(c.description)}</p>
              ${c.motive ? `<p class="text-gray-500 text-sm italic mb-6">"${helpers.escape(c.motive)}"</p>` : ''}
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-4">
                  <div class="flex -space-x-3">
                    ${(c.members || []).slice(0, 4).map(() => `<div class="w-8 h-8 rounded-full border-2 border-black bg-gray-800 flex items-center justify-center text-[10px]">👤</div>`).join('')}
                  </div>
                  <span class="text-[10px] text-gray-600 font-black uppercase tracking-widest">${c.members?.length || 0} MEMBERS</span>
                </div>
                ${c.faculty ? `<span class="text-[9px] text-gray-600 font-black uppercase">Faculty: ${helpers.escape(c.faculty?.name || '')}</span>` : ''}
              </div>
              ${c.news && c.news.length > 0 ? `
                <div class="mt-6 p-4 rounded-2xl bg-cyan-500/5 border border-cyan-500/20">
                  <div class="text-[9px] uppercase font-black text-cyan-400 tracking-widest mb-2">📢 Latest News</div>
                  <p class="text-sm text-white font-semibold">${helpers.escape(c.news[0].title)}</p>
                  ${c.news[0].content ? `<p class="text-xs text-gray-400 mt-1">${helpers.escape(c.news[0].content)}</p>` : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('');

        // Collect all events from all clubs for sidebar
        const allEvents = clubs.flatMap(c => (c.events || []).map(e => ({ ...e, clubName: c.name })))
          .filter(e => e.date && new Date(e.date) >= new Date())
          .sort((a, b) => new Date(a.date) - new Date(b.date));

        if (eventList) {
          eventList.innerHTML = allEvents.length === 0
            ? '<div class="text-gray-600 uppercase text-[9px] font-black tracking-widest text-center py-10 border border-white/5 rounded-2xl">No upcoming club events</div>'
            : allEvents.slice(0, 5).map(e => `
              <div class="p-4 rounded-2xl border border-white/5 bg-white/[0.01]">
                <div class="text-[9px] uppercase font-black text-cyan-400 tracking-widest">${helpers.escape(e.clubName)}</div>
                <div class="text-sm font-bold text-white mt-1">${helpers.escape(e.title)}</div>
                <div class="text-[9px] text-gray-500 mt-1">${new Date(e.date).toLocaleDateString()}</div>
              </div>
            `).join('');
        }

        // Club news feed
        if (newsList) {
          const allNews = clubs.flatMap(c => (c.news || []).map(n => ({ ...n, clubName: c.name, clubId: c._id })))
            .sort((a, b) => new Date(b.date) - new Date(a.date));
          newsList.innerHTML = allNews.length === 0
            ? '<div class="text-gray-600 uppercase text-[9px] font-black tracking-widest text-center py-6">No club news yet</div>'
            : allNews.slice(0, 5).map(n => `
              <div class="p-4 rounded-2xl border border-white/5 bg-white/[0.01]">
                <div class="text-[9px] uppercase font-black text-amber-400 tracking-widest">${helpers.escape(n.clubName)}</div>
                <div class="text-sm font-bold text-white mt-1">${helpers.escape(n.title)}</div>
                ${n.content ? `<p class="text-xs text-gray-400 mt-1">${helpers.escape(n.content)}</p>` : ''}
                <div class="text-[9px] text-gray-600 mt-2">${helpers.fmtDate(n.date)}</div>
              </div>
            `).join('');
        }
      };

      APP.pages.clubs.apply = async (id) => {
        const res = await api.post(`/clubs/apply/${id}`, {});
        showToast(res.msg || 'Application sent!', res.msg?.includes('already') ? 'error' : 'success');
        render();
      };

      if (newBtn) newBtn.onclick = () => modal.classList.remove('hidden');
      if (closeBtn) closeBtn.onclick = () => modal.classList.add('hidden');
      
      if (form) {
        form.onsubmit = async (e) => {
          e.preventDefault();
          const formData = new FormData(form);
          const data = Object.fromEntries(formData);
          const res = await api.post('/clubs', data);
          if (res._id) {
            showToast('✓ Club created!', 'success');
            modal.classList.add('hidden');
            form.reset();
            window.location.href = `club-profile.html?id=${res._id}`;
          } else {
            showToast(res.msg || 'Failed to create club', 'error');
          }
        };
      }

      render();
    },
    clubProfile: async () => {
      const id = new URLSearchParams(window.location.search).get('id');
      if (!id) return;

      const container = document.getElementById('clubProfileContainer');
      if (!container) return;

      const user = auth.current();
      const currentUserId = user?.id || user?._id;

      const render = async () => {
        const club = await api.get(`/clubs/${id}`);
        if (!club || club.msg) {
          container.innerHTML = '<div class="text-red-400 p-8">Club not found.</div>';
          return;
        }

        const isFaculty = club.faculty && (club.faculty._id || club.faculty).toString() === currentUserId;
        const isLeader = club.leader && (club.leader._id || club.leader).toString() === currentUserId;
        const isMember = (club.members || []).some(m => (m._id || m).toString() === currentUserId);
        const canManage = isFaculty || isLeader;
        const categoryEmoji = { tech: '💻', academic: '📚', cultural: '🎭', sport: '⚽', social: '🤝', other: '🌟' };

        container.innerHTML = `
          <div class="space-y-10">
            <!-- Club Header -->
            <div class="p-10 rounded-[3rem] border border-white/10 bg-gradient-to-br from-cyan-900/20 to-black">
              <div class="flex items-start justify-between gap-6 flex-wrap">
                <div class="flex items-center gap-6">
                  <div class="text-6xl">${categoryEmoji[club.category] || '🌟'}</div>
                  <div>
                    <h1 class="text-5xl font-black tracking-tighter">${helpers.escape(club.name)}</h1>
                    <div class="flex gap-3 mt-2 flex-wrap">
                      <span class="text-[9px] uppercase tracking-widest text-gray-500 font-black border border-white/10 px-3 py-1 rounded-full">${helpers.escape(club.category || 'Other')}</span>
                      ${club.faculty ? `<span class="text-[9px] uppercase tracking-widest text-purple-400 font-black border border-purple-500/30 px-3 py-1 rounded-full">Faculty: ${helpers.escape(club.faculty?.name || '')}</span>` : ''}
                      ${club.leader ? `<span class="text-[9px] uppercase tracking-widest text-cyan-400 font-black border border-cyan-500/30 px-3 py-1 rounded-full">Leader: ${helpers.escape(club.leader?.name || '')}</span>` : ''}
                    </div>
                  </div>
                </div>
                <div class="flex gap-3">
                  ${canManage ? `
                    <button onclick="APP.pages.clubProfile.showNewsForm()" class="border border-amber-500/50 text-amber-400 px-6 py-2 rounded-full text-xs font-black uppercase hover:bg-amber-500 hover:text-black transition">+ Post News</button>
                    <button onclick="APP.pages.clubProfile.showEventForm()" class="border border-cyan-500/50 text-cyan-400 px-6 py-2 rounded-full text-xs font-black uppercase hover:bg-cyan-500 hover:text-black transition">+ Add Event</button>
                  ` : isMember ? `
                    <button onclick="APP.pages.clubProfile.showNewsForm()" class="border border-amber-500/50 text-amber-400 px-6 py-2 rounded-full text-xs font-black uppercase hover:bg-amber-500 hover:text-black transition">+ Post News</button>
                  ` : ''}
                </div>
              </div>
              <p class="text-xl text-gray-300 mt-6 leading-relaxed">${helpers.escape(club.description)}</p>
              ${club.motive ? `<p class="text-gray-400 italic mt-4 text-lg">"${helpers.escape(club.motive)}"</p>` : ''}
            </div>

            <!-- News Form (hidden by default) -->
            <div id="newsFormContainer" class="hidden p-8 rounded-[2rem] border border-amber-500/30 bg-amber-900/10">
              <h3 class="text-lg font-bold mb-4">Post Club News</h3>
              <form id="newsForm" class="space-y-4">
                <input name="title" required placeholder="News title..." class="w-full bg-white/5 border border-white/10 px-4 py-3 rounded-xl outline-none focus:border-amber-500 text-white">
                <textarea name="content" rows="3" placeholder="Details..." class="w-full bg-white/5 border border-white/10 px-4 py-3 rounded-xl outline-none focus:border-amber-500 text-white"></textarea>
                <div class="flex gap-3">
                  <button type="submit" class="bg-amber-500 text-black px-6 py-2 rounded-xl font-black text-xs uppercase">Post</button>
                  <button type="button" onclick="document.getElementById('newsFormContainer').classList.add('hidden')" class="border border-white/10 px-6 py-2 rounded-xl text-xs font-black uppercase text-gray-400">Cancel</button>
                </div>
              </form>
            </div>

            <!-- Event Form (hidden by default) -->
            <div id="eventFormContainer" class="hidden p-8 rounded-[2rem] border border-cyan-500/30 bg-cyan-900/10">
              <h3 class="text-lg font-bold mb-4">Add Club Event</h3>
              <form id="eventForm" class="space-y-4">
                <input name="title" required placeholder="Event title..." class="w-full bg-white/5 border border-white/10 px-4 py-3 rounded-xl outline-none focus:border-cyan-500 text-white">
                <textarea name="description" rows="2" placeholder="Description..." class="w-full bg-white/5 border border-white/10 px-4 py-3 rounded-xl outline-none focus:border-cyan-500 text-white"></textarea>
                <input type="date" name="date" required class="w-full bg-white/5 border border-white/10 px-4 py-3 rounded-xl outline-none focus:border-cyan-500 text-white">
                <div class="flex gap-3">
                  <button type="submit" class="bg-cyan-500 text-black px-6 py-2 rounded-xl font-black text-xs uppercase">Add</button>
                  <button type="button" onclick="document.getElementById('eventFormContainer').classList.add('hidden')" class="border border-white/10 px-6 py-2 rounded-xl text-xs font-black uppercase text-gray-400">Cancel</button>
                </div>
              </form>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <!-- Members -->
              <div class="lg:col-span-1 space-y-6">
                <div class="p-8 rounded-[2rem] border border-white/10 bg-white/[0.02]">
                  <h2 class="text-lg font-black uppercase tracking-widest mb-6">Members (${club.members?.length || 0})</h2>
                  <div class="space-y-3">
                    ${(club.members || []).map(m => {
                      const mId = (m._id || m).toString();
                      const isLeaderMark = club.leader && (club.leader._id || club.leader).toString() === mId;
                      return `
                      <div class="flex items-center justify-between">
                        <div class="flex items-center gap-3">
                          <div class="w-8 h-8 rounded-full bg-cyan-900/30 flex items-center justify-center text-sm">👤</div>
                          <div>
                            <div class="text-sm font-bold text-white">${helpers.escape(m.name || 'Member')}</div>
                            <div class="text-[9px] text-gray-500 uppercase">${helpers.escape(m.role || '')} ${m.year ? `• ${m.year} yr` : ''}</div>
                          </div>
                        </div>
                        ${isLeaderMark ? `<span class="text-[9px] text-cyan-400 font-black uppercase border border-cyan-500/30 px-2 py-0.5 rounded-full">Leader</span>` : ''}
                      </div>`;
                    }).join('') || '<div class="text-gray-600 text-xs text-center py-4">No members yet</div>'}
                  </div>
                </div>

                <!-- Pending Members (for faculty/leader) -->
                ${canManage && club.pendingMembers && club.pendingMembers.length > 0 ? `
                  <div class="p-8 rounded-[2rem] border border-amber-500/30 bg-amber-900/10">
                    <h2 class="text-lg font-black uppercase tracking-widest mb-6 text-amber-400">Pending Requests (${club.pendingMembers.length})</h2>
                    <div class="space-y-3">
                      ${club.pendingMembers.map(m => `
                        <div class="flex items-center justify-between">
                          <div class="flex items-center gap-3">
                            <div class="w-8 h-8 rounded-full bg-amber-900/30 flex items-center justify-center text-sm">👤</div>
                            <div>
                              <div class="text-sm font-bold text-white">${helpers.escape(m.name || 'Applicant')}</div>
                              <div class="text-[9px] text-gray-500 uppercase">${helpers.escape(m.role || '')} ${m.year ? `• ${m.year} yr` : ''}</div>
                            </div>
                          </div>
                          <div class="flex gap-2">
                            <button onclick="APP.pages.clubProfile.acceptMember('${(m._id || m).toString()}')" class="bg-cyan-500 text-black px-3 py-1 rounded-full text-[9px] font-black uppercase hover:bg-white transition">✓</button>
                            <button onclick="APP.pages.clubProfile.rejectMember('${(m._id || m).toString()}')" class="border border-red-500/50 text-red-400 px-3 py-1 rounded-full text-[9px] font-black uppercase hover:bg-red-500 hover:text-white transition">✗</button>
                          </div>
                        </div>
                      `).join('')}
                    </div>
                  </div>
                ` : ''}
              </div>

              <!-- News & Events -->
              <div class="lg:col-span-2 space-y-6">
                <!-- News -->
                <div class="p-8 rounded-[2rem] border border-white/10 bg-white/[0.02]">
                  <h2 class="text-lg font-black uppercase tracking-widest mb-6">Club News</h2>
                  <div class="space-y-4">
                    ${(club.news || []).map(n => `
                      <div class="p-6 rounded-2xl border border-amber-500/20 bg-amber-900/10">
                        <div class="text-xs font-black text-amber-400 uppercase tracking-widest">📢 ${helpers.escape(n.title)}</div>
                        ${n.content ? `<p class="text-gray-300 mt-2 text-sm">${helpers.escape(n.content)}</p>` : ''}
                        <div class="text-[9px] text-gray-600 mt-3">${helpers.escape(n.postedBy?.name || 'Anonymous')} • ${helpers.fmtDate(n.date)}</div>
                      </div>
                    `).join('') || '<div class="text-gray-600 text-xs text-center py-4">No news yet</div>'}
                  </div>
                </div>

                <!-- Events -->
                <div class="p-8 rounded-[2rem] border border-white/10 bg-white/[0.02]">
                  <h2 class="text-lg font-black uppercase tracking-widest mb-6">Upcoming Events</h2>
                  <div class="space-y-4">
                    ${(club.events || []).sort((a,b) => new Date(a.date) - new Date(b.date)).map(e => `
                      <div class="p-6 rounded-2xl border border-cyan-500/20 bg-cyan-900/10 flex items-center gap-6">
                        <div class="text-center min-w-[60px]">
                          <div class="text-2xl font-black text-cyan-400">${e.date ? new Date(e.date).getDate() : '—'}</div>
                          <div class="text-[9px] text-gray-500 uppercase">${e.date ? new Date(e.date).toLocaleString('default', { month: 'short' }) : ''}</div>
                        </div>
                        <div>
                          <div class="font-bold text-white">${helpers.escape(e.title)}</div>
                          ${e.description ? `<p class="text-xs text-gray-400 mt-1">${helpers.escape(e.description)}</p>` : ''}
                        </div>
                      </div>
                    `).join('') || '<div class="text-gray-600 text-xs text-center py-4">No events scheduled</div>'}
                  </div>
                </div>
              </div>
            </div>

            <!-- Kanban Board -->
            <div class="mt-8">
              <div class="flex items-center justify-between mb-6">
                <h2 class="text-xl font-black uppercase tracking-widest">Project Board</h2>
                ${canManage ? `<button onclick="APP.pages.clubProfile.showTaskForm()" class="bg-purple-500 text-black px-6 py-2 rounded-full text-xs font-black uppercase hover:bg-white transition">+ Add Task</button>` : ''}
              </div>
              
              <!-- Task Form (hidden) -->
              <div id="taskFormContainer" class="hidden p-8 rounded-[2rem] border border-purple-500/30 bg-purple-900/10 mb-8">
                <h3 class="text-lg font-bold mb-4">Add Task</h3>
                <form id="taskForm" class="space-y-4">
                  <input name="title" required placeholder="Task title..." class="w-full bg-white/5 border border-white/10 px-4 py-3 rounded-xl outline-none focus:border-purple-500 text-white">
                  <input name="assignee" placeholder="Assignee (optional)..." class="w-full bg-white/5 border border-white/10 px-4 py-3 rounded-xl outline-none focus:border-purple-500 text-white">
                  <div class="flex gap-3">
                    <button type="submit" class="bg-purple-500 text-black px-6 py-2 rounded-xl font-black text-xs uppercase">Add</button>
                    <button type="button" onclick="document.getElementById('taskFormContainer').classList.add('hidden')" class="border border-white/10 px-6 py-2 rounded-xl text-xs font-black uppercase text-gray-400">Cancel</button>
                  </div>
                </form>
              </div>

              <!-- Kanban Columns -->
              <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <!-- TODO -->
                <div class="p-6 rounded-[2rem] border border-white/10 bg-white/[0.02] flex flex-col h-full">
                  <h3 class="text-sm font-black uppercase tracking-widest text-gray-400 mb-4 border-b border-white/10 pb-2">To Do <span class="text-[10px] ml-2 bg-white/10 px-2 py-0.5 rounded-full" id="count-todo">0</span></h3>
                  <div class="space-y-3 flex-1 overflow-y-auto min-h-[150px]" id="kanban-todo"></div>
                </div>
                <!-- DOING -->
                <div class="p-6 rounded-[2rem] border border-white/10 bg-white/[0.02] flex flex-col h-full">
                  <h3 class="text-sm font-black uppercase tracking-widest text-cyan-400 mb-4 border-b border-cyan-500/20 pb-2">In Progress <span class="text-[10px] ml-2 bg-cyan-500/20 px-2 py-0.5 rounded-full" id="count-doing">0</span></h3>
                  <div class="space-y-3 flex-1 overflow-y-auto min-h-[150px]" id="kanban-doing"></div>
                </div>
                <!-- DONE -->
                <div class="p-6 rounded-[2rem] border border-white/10 bg-white/[0.02] flex flex-col h-full">
                  <h3 class="text-sm font-black uppercase tracking-widest text-green-400 mb-4 border-b border-green-500/20 pb-2">Done <span class="text-[10px] ml-2 bg-green-500/20 px-2 py-0.5 rounded-full" id="count-done">0</span></h3>
                  <div class="space-y-3 flex-1 overflow-y-auto min-h-[150px]" id="kanban-done"></div>
                </div>
              </div>
            </div>

          </div>
        `;

        // Kanban Board Render
        const renderTasks = () => {
          const tasks = club.tasks || [];
          const cols = { todo: [], doing: [], done: [] };
          tasks.forEach(t => cols[t.status || 'todo'].push(t));

          ['todo', 'doing', 'done'].forEach(status => {
            const el = document.getElementById(`kanban-${status}`);
            const countEl = document.getElementById(`count-${status}`);
            if(countEl) countEl.textContent = cols[status].length;
            if(!el) return;

            el.innerHTML = cols[status].length === 0 ? `<div class="text-xs text-gray-600 text-center py-4">No tasks</div>` : cols[status].map(t => `
              <div class="p-4 rounded-xl border border-white/5 bg-black/40 hover:border-white/20 transition group relative">
                <div class="font-bold text-sm text-white mb-1 pr-6">${helpers.escape(t.title)}</div>
                ${t.assignee ? `<div class="text-[9px] uppercase font-black tracking-widest text-cyan-400 mb-2">👤 ${helpers.escape(t.assignee)}</div>` : ''}
                <div class="flex justify-between items-center mt-3 pt-3 border-t border-white/5">
                  <span class="text-[8px] text-gray-600 uppercase font-black">${helpers.fmtDate(t.createdAt).split(',')[0]}</span>
                  ${canManage ? `
                    <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                      ${status !== 'todo' ? `<button onclick="APP.pages.clubProfile.moveTask('${t._id}', 'todo')" class="w-6 h-6 rounded-md bg-white/10 hover:bg-white hover:text-black flex items-center justify-center text-xs" title="Move to To Do">⬅</button>` : ''}
                      ${status !== 'doing' ? `<button onclick="APP.pages.clubProfile.moveTask('${t._id}', 'doing')" class="w-6 h-6 rounded-md bg-white/10 ${status === 'todo' ? 'hover:bg-cyan-500' : 'hover:bg-white'} hover:text-black flex items-center justify-center text-xs" title="Move to Doing">${status === 'todo' ? '➡' : '⬅'}</button>` : ''}
                      ${status !== 'done' ? `<button onclick="APP.pages.clubProfile.moveTask('${t._id}', 'done')" class="w-6 h-6 rounded-md bg-white/10 hover:bg-green-500 hover:text-black flex items-center justify-center text-xs" title="Move to Done">➡</button>` : ''}
                      <button onclick="APP.pages.clubProfile.deleteTask('${t._id}')" class="w-6 h-6 rounded-md bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-xs ml-1" title="Delete Task">×</button>
                    </div>
                  ` : ''}
                </div>
              </div>
            `).join('');
          });
        };
        renderTasks();


        // Wire news form
        const newsForm = document.getElementById('newsForm');
        if (newsForm) {
          newsForm.onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(newsForm);
            const data = Object.fromEntries(fd);
            const res = await api.post(`/clubs/news/${id}`, data);
            if (Array.isArray(res)) {
              showToast('✓ News posted!', 'success');
              document.getElementById('newsFormContainer')?.classList.add('hidden');
              newsForm.reset();
              render();
            } else {
              showToast(res.msg || 'Failed to post news', 'error');
            }
          };
        }

        // Wire event form
        const eventForm = document.getElementById('eventForm');
        if (eventForm) {
          eventForm.onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(eventForm);
            const data = Object.fromEntries(fd);
            const res = await api.post(`/clubs/events/${id}`, data);
            if (Array.isArray(res)) {
              showToast('✓ Event added!', 'success');
              document.getElementById('eventFormContainer')?.classList.add('hidden');
              eventForm.reset();
              render();
            } else {
              showToast(res.msg || 'Failed to add event', 'error');
            }
          };
        }

        const taskForm = document.getElementById('taskForm');
        if (taskForm) {
          taskForm.onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(taskForm);
            const data = Object.fromEntries(fd);
            const res = await api.post(`/clubs/tasks/${id}`, data);
            if (Array.isArray(res)) {
              showToast('✓ Task added!', 'success');
              document.getElementById('taskFormContainer')?.classList.add('hidden');
              taskForm.reset();
              render();
            } else {
              showToast(res.msg || 'Failed to add task', 'error');
            }
          };
        }
      };

      APP.pages.clubProfile.showNewsForm = () => {
        document.getElementById('newsFormContainer')?.classList.remove('hidden');
        document.getElementById('newsFormContainer')?.scrollIntoView({ behavior: 'smooth' });
      };
      APP.pages.clubProfile.showEventForm = () => {
        document.getElementById('eventFormContainer')?.classList.remove('hidden');
        document.getElementById('eventFormContainer')?.scrollIntoView({ behavior: 'smooth' });
      };
      APP.pages.clubProfile.acceptMember = async (userId) => {
        const res = await api.post(`/clubs/accept/${id}/${userId}`, {});
        if (res._id || res.name) {
          showToast('✓ Member accepted!', 'success');
          render();
        } else {
          showToast(res.msg || 'Failed to accept member', 'error');
        }
      };
      APP.pages.clubProfile.rejectMember = async (userId) => {
        const res = await api.post(`/clubs/reject/${id}/${userId}`, {});
        showToast(res.msg || 'Member rejected', 'info');
        render();
      };
      APP.pages.clubProfile.showTaskForm = () => {
        document.getElementById('taskFormContainer')?.classList.remove('hidden');
        document.getElementById('taskFormContainer')?.scrollIntoView({ behavior: 'smooth' });
      };
      
      APP.pages.clubProfile.moveTask = async (taskId, newStatus) => {
        const res = await api.put(`/clubs/tasks/${id}/${taskId}`, { status: newStatus });
        if (Array.isArray(res)) render();
        else showToast(res.msg || 'Failed to update task', 'error');
      };

      APP.pages.clubProfile.deleteTask = async (taskId) => {
        if(!confirm('Delete this task?')) return;
        const res = await api.delete(`/clubs/tasks/${id}/${taskId}`);
        if (Array.isArray(res)) showToast('Task deleted', 'info'), render();
        else showToast(res.msg || 'Failed to delete task', 'error');
      };

      render();
    },
    calendar: async () => {
      const grid = document.getElementById('calendarGrid');
      const selectedDateEl = document.getElementById('selectedDate');
      const dayEventsEl = document.getElementById('dayEvents');
      const prevBtn = document.getElementById('prevMonth');
      const nextBtn = document.getElementById('nextMonth');
      const monthYearEl = document.getElementById('monthYear');
      const eventForm = document.getElementById('eventForm');
      if (!grid) return;

      let currentMonth = new Date().getMonth();
      let currentYear = new Date().getFullYear();
      let selectedDay = new Date().getDate();
      let allEvents = [];
      let allBookings = [];

      const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      const typeColors = {
        'class': 'bg-cyan-400', 'slot': 'bg-pink-400', 'club': 'bg-amber-400',
        'booking': 'bg-green-400', 'other': 'bg-purple-400'
      };

      const fetchData = async () => {
        const [events, bookings] = await Promise.all([
          api.get('/calendar'),
          api.get('/bookings'),
        ]);
        allEvents = Array.isArray(events) ? events : [];
        allBookings = Array.isArray(bookings) ? bookings : [];
      };

      const getEventsForDate = (y, m, d) => {
        const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
        const calEvents = allEvents.filter(e => {
          const eDate = new Date(e.start);
          return eDate.getFullYear() === y && eDate.getMonth() === m && eDate.getDate() === d;
        }).map(e => ({ ...e, source: 'calendar' }));
        const bookingEvents = allBookings.filter(b => b.bookingDate === dateStr && b.status !== 'cancelled').map(b => ({
          title: `Booking: ${b.teacher?.name || 'Faculty'} at ${b.slot}`,
          start: b.bookingDate,
          type: 'booking',
          status: b.status,
          source: 'booking',
          _id: b._id,
        }));
        return [...calEvents, ...bookingEvents];
      };

      const renderCalendar = () => {
        if (monthYearEl) monthYearEl.textContent = `${MONTH_NAMES[currentMonth]} ${currentYear}`;
        const firstDay = new Date(currentYear, currentMonth, 1).getDay();
        const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
        const today = new Date();
        const startDay = firstDay === 0 ? 6 : firstDay - 1; // Mon=0

        let html = '';
        // Empty cells before first day
        for (let i = 0; i < startDay; i++) {
          html += `<div class="calendar-day p-2 rounded-lg border border-white/5 opacity-30"></div>`;
        }
        for (let d = 1; d <= daysInMonth; d++) {
          const dayEvents = getEventsForDate(currentYear, currentMonth, d);
          const isToday = today.getDate() === d && today.getMonth() === currentMonth && today.getFullYear() === currentYear;
          const isSelected = selectedDay === d;
          const dots = dayEvents.slice(0, 4).map(e => `<span class="event-dot ${typeColors[e.type] || 'bg-gray-400'}" style="width:6px;height:6px;border-radius:50%;display:inline-block;margin:1px;"></span>`).join('');

          html += `
            <div class="calendar-day p-2 rounded-lg border cursor-pointer transition hover:bg-white/5
              ${isToday ? 'border-cyan-500/50 bg-cyan-500/5' : 'border-white/5'}
              ${isSelected ? 'ring-2 ring-cyan-400' : ''}"
              onclick="APP.pages.calendar.selectDay(${d})">
              <div class="text-sm font-bold ${isToday ? 'text-cyan-400' : ''}">${d}</div>
              <div class="flex flex-wrap mt-1">${dots}</div>
              ${dayEvents.length > 4 ? `<div class="text-[8px] text-gray-500">+${dayEvents.length - 4}</div>` : ''}
            </div>
          `;
        }
        grid.innerHTML = html;
        renderDayEvents();
      };

      const renderDayEvents = () => {
        const events = getEventsForDate(currentYear, currentMonth, selectedDay);
        const dateStr = `${MONTH_NAMES[currentMonth]} ${selectedDay}, ${currentYear}`;
        if (selectedDateEl) selectedDateEl.textContent = dateStr;

        if (!dayEventsEl) return;
        if (events.length === 0) {
          dayEventsEl.innerHTML = '<div class="text-gray-400 text-sm">No events scheduled</div>';
          return;
        }
        dayEventsEl.innerHTML = events.map(e => {
          const time = e.start && e.source === 'calendar' ? new Date(e.start).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : (e.slot || '');
          const color = typeColors[e.type] || 'bg-gray-400';
          const statusBadge = e.status ? `<span class="text-[9px] px-2 py-0.5 rounded-full ${e.status === 'confirmed' ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-400'} uppercase font-bold">${e.status}</span>` : '';
          return `
            <div class="flex items-start gap-4 p-4 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/5 transition">
              <div class="w-3 h-3 rounded-full ${color} mt-1.5 flex-shrink-0"></div>
              <div class="flex-1">
                <div class="font-bold text-white">${helpers.escape(e.title)}</div>
                <div class="flex items-center gap-2 mt-1">
                  ${time ? `<span class="text-xs text-gray-400">${time}</span>` : ''}
                  <span class="text-[9px] text-gray-600 uppercase">${e.type || 'other'}</span>
                  ${statusBadge}
                </div>
                ${e.description ? `<p class="text-xs text-gray-500 mt-1">${helpers.escape(e.description)}</p>` : ''}
              </div>
              ${e.source === 'calendar' ? `<button onclick="APP.pages.calendar.deleteEvent('${e._id}')" class="text-red-400 text-xs hover:text-red-300">✕</button>` : ''}
            </div>
          `;
        }).join('');
      };

      APP.pages.calendar.selectDay = (d) => {
        selectedDay = d;
        renderCalendar();
      };

      APP.pages.calendar.deleteEvent = async (id) => {
        if (!confirm('Delete this event?')) return;
        await api.delete(`/calendar/${id}`);
        await fetchData();
        renderCalendar();
        showToast('Event deleted', 'success');
      };

      if (prevBtn) prevBtn.onclick = () => {
        currentMonth--;
        if (currentMonth < 0) { currentMonth = 11; currentYear--; }
        selectedDay = 1;
        renderCalendar();
      };
      if (nextBtn) nextBtn.onclick = () => {
        currentMonth++;
        if (currentMonth > 11) { currentMonth = 0; currentYear++; }
        selectedDay = 1;
        renderCalendar();
      };

      if (eventForm) {
        eventForm.onsubmit = async (e) => {
          e.preventDefault();
          const title = document.getElementById('eventTitle')?.value;
          const type = document.getElementById('eventType')?.value;
          const time = document.getElementById('eventTime')?.value;
          const desc = document.getElementById('eventDesc')?.value;
          if (!title || !time) { showToast('Title and time are required', 'error'); return; }
          const res = await api.post('/calendar', { title, start: new Date(time).toISOString(), type: type || 'other', description: desc || '' });
          if (res._id) {
            showToast('✓ Event added to calendar!', 'success');
            eventForm.reset();
            await fetchData();
            renderCalendar();
          } else {
            showToast(res.msg || 'Failed to add event', 'error');
          }
        };
      }

      await fetchData();
      renderCalendar();
    },
    index: () => {
      // If user is already logged in, replace auth buttons with "Go to Feed"
      if (auth.current()) {
        const authLinks = document.querySelectorAll('a[href="signup.html"], a[href="login.html"]');
        authLinks.forEach(el => {
          const parent = el.parentElement;
          if (parent && !parent.dataset.replaced) {
            parent.dataset.replaced = '1';
            parent.innerHTML = `
              <a href="feed.html" class="bg-cyan-500 text-black px-16 py-6 font-black text-sm uppercase tracking-widest hover:bg-white transition">Go to Feed →</a>
            `;
          }
        });
      }

      const reveals = document.querySelectorAll(".reveal");
      const reveal = () => {
        for (let i = 0; i < reveals.length; i++) {
          const windowHeight = window.innerHeight;
          const elementTop = reveals[i].getBoundingClientRect().top;
          const elementVisible = 150;
          if (elementTop < windowHeight - elementVisible) {
            reveals[i].classList.add("active");
          } else {
            reveals[i].classList.remove("active");
          }
        }
      };
      window.addEventListener("scroll", reveal);
      reveal();
    },
    ask: () => {
      const form = document.getElementById('askForm');
      if (!form) return;

      // Wire custom file input to show selected filename
      const askFileInput = document.getElementById('askFileInput');
      const askFileLabel = document.getElementById('askFileLabel');
      if (askFileInput && askFileLabel) {
        askFileInput.addEventListener('change', () => {
          askFileLabel.textContent = askFileInput.files[0] ? askFileInput.files[0].name : 'No file chosen';
        });
      }

      form.onsubmit = async (e) => {
        e.preventDefault();
        try {
          const formData = new FormData(form);
          // Only send image if a file is selected
          const imageFile = formData.get('image');
          if (imageFile && imageFile.size === 0) {
            formData.delete('image');
          }
          // Rename 'body' to 'content' for backend consistency
          const content = formData.get('body');
          if (content) {
            formData.set('content', content);
            formData.delete('body');
          }

          // Split tags by comma and trim
          const tagsStr = formData.get('tags');
          if (tagsStr) {
             const tagsArr = tagsStr.split(',').map(t => t.trim()).filter(t => t !== "");
             formData.delete('tags');
             tagsArr.forEach(t => formData.append('tags', t));
           }
          
          const res = await api.upload('/posts', formData);
          if (res._id) {
            showToast('✓ Discussion posted successfully!', 'success');
            setTimeout(() => window.location.href = 'feed.html', 1000);
          }
          else alert(res.msg || "Failed to post. Please check if all fields are filled.");
        } catch (err) {
          console.error("Post Error:", err);
          alert("An unexpected error occurred while posting.");
        }
      };
    },
    myDoubts: async () => {
      const list = document.getElementById('myDoubtsList');
      if (!list) return;
      const user = auth.current();
      const render = async () => {
        const mine = await api.get(`/posts/user/${user.id}`);
        list.innerHTML = mine.map(p => `
          <div class="p-8 rounded-[2rem] border border-white/10 bg-white/[0.02]">
            <div class="flex justify-between items-center">
              <h3 class="text-xl font-bold">${helpers.escape(p.title)}</h3>
              <span class="text-[10px] uppercase font-bold text-gray-500">${helpers.fmtDate(p.date)}</span>
            </div>
            <div class="mt-4 flex gap-4">
              <a href="post-detail.html?id=${p._id}" class="text-cyan-400 text-xs font-bold uppercase hover:underline">View Discussion</a>
              <span class="text-gray-600 text-xs uppercase font-bold">${p.comments?.length || 0} ANSWERS</span>
            </div>
          </div>
        `).join('');
      };
      render();
    },
    notifications: async () => {
      const list = document.getElementById('notificationList');
      const markBtn = document.getElementById('markAllRead');
      const clearBtn = document.getElementById('clearAll');
      if (!list) return;
      const render = async () => {
        const notes = await api.get('/notifications');
        list.innerHTML = notes.length === 0 
          ? '<p class="text-gray-500 text-center py-10">No new notifications.</p>'
          : notes.map(n => `
            <div class="p-6 rounded-2xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.03] transition flex justify-between items-center">
              <div>
                <p class="text-white">${helpers.escape(n.message)}</p>
                <p class="text-[9px] text-gray-600 uppercase font-black mt-2">${helpers.fmtDate(n.date)}</p>
              </div>
              ${!n.read ? `<div class="w-2 h-2 rounded-full bg-cyan-500"></div>` : ''}
            </div>
          `).join('');
      };

      if (markBtn) {
        markBtn.onclick = async () => {
          await api.post('/notifications/mark-read', {});
          render();
          injectNavbar(); // Update navbar count
        };
      }

      if (clearBtn) {
        clearBtn.onclick = async () => {
          if (confirm("Are you sure you want to clear all notifications?")) {
            await api.delete('/notifications/clear');
            render();
            injectNavbar(); // Update navbar count
          }
        };
      }
      render();
    },
    tutoring: async () => {
      const grid = document.getElementById('tutorGrid'); // Check reference tutoring.html for correct ID
      if (!grid) return;
      const render = async () => {
        const users = await api.get('/auth/users');
        const tutors = users.filter(u => u.role === 'faculty' || u.role === 'teacher');
        grid.innerHTML = tutors.map(t => `
          <div class="tutor-card p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.03] hover:border-cyan-500/30 transition">
            <div class="flex justify-between items-start mb-6">
              <div class="w-16 h-16 rounded-full bg-purple-900/30 border border-purple-500/30 flex items-center justify-center text-3xl">👨‍🏫</div>
              <span class="bg-purple-900/50 text-purple-300 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest">Expert</span>
            </div>
            <h3 class="text-2xl font-black tracking-tighter">${helpers.escape(t.name)}</h3>
            <p class="text-purple-400 text-xs font-bold uppercase tracking-widest mt-1">${helpers.escape(t.department || 'Academic')} Faculty</p>
            <p class="text-gray-500 text-sm mt-4 line-clamp-2">${helpers.escape(t.bio || 'Available for personalized tutoring and doubt clearing.')}</p>
            <button onclick="window.location.href='slots.html?faculty=${t._id}'" class="w-full mt-8 bg-purple-600 text-white py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-white hover:text-black transition">Book Session</button>
          </div>
        `).join('');
      };
      render();
    },
    moderation: async () => {
      const resContainer = document.getElementById('pendingResources');
      const postContainer = document.getElementById('pendingQuestions');
      if (!resContainer) return;

      const render = async () => {
        const resources = await api.get('/resources/pending');
        resContainer.innerHTML = resources.length === 0 
          ? '<div class="text-gray-600 uppercase text-[10px] font-black tracking-widest p-10 text-center">No pending resource verification</div>'
          : resources.map(r => `
            <div class="p-8 bg-white/[0.02] border border-white/10 rounded-[2.5rem] flex justify-between items-center gap-10">
              <div>
                <h3 class="font-bold text-xl">${helpers.escape(r.title)}</h3>
                <p class="text-sm text-gray-500 mt-2">${helpers.escape(r.description)}</p>
              </div>
              <div class="flex gap-4">
                <button onclick="APP.pages.moderation.verifyResource('${r._id}', true)" class="bg-cyan-500 text-black px-6 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-white transition">Approve</button>
                <button onclick="APP.pages.moderation.verifyResource('${r._id}', false)" class="border border-red-500/40 text-red-400 px-6 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-red-500 hover:text-white transition">Reject</button>
              </div>
            </div>
          `).join('');

        const posts = await api.get('/posts/pending');
        if (postContainer) postContainer.innerHTML = posts.length === 0
          ? '<div class="text-gray-600 uppercase text-[10px] font-black tracking-widest p-10 text-center">No pending forum questions</div>'
          : posts.map(p => `
            <div class="p-8 bg-white/[0.02] border border-white/10 rounded-[2.5rem] flex justify-between items-center gap-10">
              <div>
                <h3 class="font-bold text-xl">${helpers.escape(p.title)}</h3>
                <p class="text-sm text-gray-500 mt-2">${helpers.escape(p.content)}</p>
              </div>
              <div class="flex gap-4">
                <button onclick="APP.pages.moderation.verifyPost('${p._id}', true)" class="bg-cyan-500 text-black px-6 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest">Approve</button>
                <button onclick="APP.pages.moderation.verifyPost('${p._id}', false)" class="border border-red-500/40 text-red-400 px-6 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest">Reject</button>
              </div>
            </div>
          `).join('');
      };

      APP.pages.moderation.verifyResource = async (id, approve) => {
        await api.post(`/resources/verify/${id}`, { approve });
        render();
      };

      APP.pages.moderation.verifyPost = async (id, approve) => {
        await api.post(`/posts/verify/${id}`, { approve });
        render();
      };

      render();
    },
    dashboard: async () => {
      const container = document.getElementById('dashboardContent');
      if (!container) return;
      const user = auth.current();
      if (!user) return;
      const role = user.role || 'student';
      const userId = user.id || user._id;

      container.innerHTML = '<div class="text-center py-20 text-gray-500 text-sm uppercase tracking-widest animate-pulse">Loading your dashboard...</div>';

      try {
        const isFaculty = role === 'faculty' || role === 'teacher';

        // Fetch data in parallel
        const [bookings, posts, clubs, calEvents, notifications] = await Promise.all([
          api.get('/bookings'),
          api.get('/posts?sort=recent'),
          api.get('/clubs'),
          api.get('/calendar'),
          api.get('/notifications'),
        ]);

        const myBookings = Array.isArray(bookings) ? bookings : [];
        const allPosts = Array.isArray(posts) ? posts : [];
        const allClubs = Array.isArray(clubs) ? clubs : [];
        const myEvents = Array.isArray(calEvents) ? calEvents : [];
        const allNotifs = Array.isArray(notifications) ? notifications : [];
        const unreadNotifs = allNotifs.filter(n => !n.read);

        // Upcoming bookings (next 7 days)
        const today = new Date();
        const upcomingBookings = myBookings.filter(b => {
          if (b.status === 'cancelled') return false;
          const bDate = new Date(b.bookingDate);
          return bDate >= new Date(today.toDateString());
        }).sort((a, b) => new Date(a.bookingDate) - new Date(b.bookingDate));

        // My clubs
        const myClubs = allClubs.filter(c => (c.members || []).some(m => (m._id || m).toString() === userId));

        if (isFaculty) {
          // ====== FACULTY DASHBOARD ======
          const pendingBookings = myBookings.filter(b => b.status === 'pending');
          const confirmedBookings = myBookings.filter(b => b.status === 'confirmed');
          const recentPosts = allPosts.slice(0, 5);

          container.innerHTML = `
            <div class="space-y-8">
              <div class="p-10 rounded-[3rem] border border-white/10 bg-gradient-to-br from-purple-900/20 to-black">
                <div class="flex items-center gap-6">
                  <div class="w-16 h-16 rounded-full bg-purple-900/40 border-2 border-purple-500/30 flex items-center justify-center text-3xl">👨‍🏫</div>
                  <div>
                    <h1 class="text-4xl font-black tracking-tighter">Welcome, ${helpers.escape(user.name)}</h1>
                    <p class="text-purple-400 text-sm font-bold uppercase tracking-widest mt-1">Faculty Dashboard</p>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div class="p-6 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
                  <div class="text-3xl font-black text-amber-400">${pendingBookings.length}</div>
                  <div class="text-[9px] text-gray-500 uppercase font-bold mt-2">Pending Bookings</div>
                </div>
                <div class="p-6 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
                  <div class="text-3xl font-black text-green-400">${confirmedBookings.length}</div>
                  <div class="text-[9px] text-gray-500 uppercase font-bold mt-2">Confirmed</div>
                </div>
                <div class="p-6 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
                  <div class="text-3xl font-black text-cyan-400">${myEvents.length}</div>
                  <div class="text-[9px] text-gray-500 uppercase font-bold mt-2">Calendar Events</div>
                </div>
                <div class="p-6 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
                  <div class="text-3xl font-black text-red-400">${unreadNotifs.length}</div>
                  <div class="text-[9px] text-gray-500 uppercase font-bold mt-2">Unread Notifs</div>
                </div>
              </div>

              ${pendingBookings.length > 0 ? `
                <div class="p-8 rounded-[2.5rem] border border-amber-500/30 bg-amber-900/10">
                  <h2 class="text-xl font-black uppercase tracking-widest mb-6 text-amber-400">⏳ Pending Booking Requests</h2>
                  <div class="space-y-4">
                    ${pendingBookings.map(b => `
                      <div class="p-4 rounded-xl border border-white/10 bg-white/[0.02] flex justify-between items-center gap-4 flex-wrap">
                        <div>
                          <p class="font-bold text-white">${helpers.escape(b.student?.name || 'Student')}</p>
                          <p class="text-xs text-gray-400">${helpers.escape(b.bookingDate)} at ${helpers.escape(b.slot)}</p>
                        </div>
                        <div class="flex gap-2">
                          <button onclick="APP.pages.dashboard.updateBooking('${b._id}', 'confirmed')" class="bg-green-500 text-black px-4 py-2 rounded-xl text-[10px] font-black uppercase hover:bg-white transition">✓ Approve</button>
                          <button onclick="APP.pages.dashboard.updateBooking('${b._id}', 'cancelled')" class="border border-red-500/50 text-red-400 px-4 py-2 rounded-xl text-[10px] font-black uppercase hover:bg-red-500 hover:text-white transition">✗ Reject</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : ''}

              <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.02]">
                  <h2 class="text-lg font-black uppercase tracking-widest mb-6">📅 Upcoming Schedule</h2>
                  ${upcomingBookings.length === 0 ? '<p class="text-gray-500 text-sm">No upcoming bookings</p>' : upcomingBookings.slice(0, 5).map(b => `
                    <div class="p-4 rounded-xl border border-white/5 bg-white/[0.01] mb-3 flex justify-between items-center">
                      <div>
                        <p class="font-bold text-sm">${helpers.escape(b.student?.name || b.teacher?.name || 'User')}</p>
                        <p class="text-[10px] text-gray-500">${helpers.escape(b.bookingDate)} at ${helpers.escape(b.slot)}</p>
                      </div>
                      <span class="text-[9px] px-2 py-1 rounded-full ${b.status === 'confirmed' ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-400'} uppercase font-bold">${b.status}</span>
                    </div>
                  `).join('')}
                </div>

                <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.02]">
                  <h2 class="text-lg font-black uppercase tracking-widest mb-6">📝 Recent Student Posts</h2>
                  ${recentPosts.length === 0 ? '<p class="text-gray-500 text-sm">No recent posts</p>' : recentPosts.map(p => `
                    <a href="post-detail.html?id=${p._id}" class="block p-4 rounded-xl border border-white/5 bg-white/[0.01] mb-3 hover:bg-white/5 transition">
                      <p class="font-bold text-sm line-clamp-1">${helpers.escape(p.title)}</p>
                      <p class="text-[10px] text-gray-500 mt-1">${helpers.escape(p.user?.name || 'Anonymous')} • ${p.comments?.length || 0} answers</p>
                    </a>
                  `).join('')}
                </div>
              </div>

              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <a href="resources-upload.html" class="p-6 rounded-2xl border border-cyan-500/30 bg-cyan-900/10 text-center hover:bg-cyan-900/20 transition block">
                  <div class="text-2xl mb-2">📚</div>
                  <div class="text-xs font-black text-cyan-400 uppercase">Review Resources</div>
                </a>
                <a href="calendar.html" class="p-6 rounded-2xl border border-purple-500/30 bg-purple-900/10 text-center hover:bg-purple-900/20 transition block">
                  <div class="text-2xl mb-2">📅</div>
                  <div class="text-xs font-black text-purple-400 uppercase">Calendar</div>
                </a>
                <a href="play.html" class="p-6 rounded-2xl border border-green-500/30 bg-green-900/10 text-center hover:bg-green-900/20 transition block">
                  <div class="text-2xl mb-2">🎬</div>
                  <div class="text-xs font-black text-green-400 uppercase">Upload Lecture</div>
                </a>
                <a href="faculty-gate.html" class="p-6 rounded-2xl border border-amber-500/30 bg-amber-900/10 text-center hover:bg-amber-900/20 transition block">
                  <div class="text-2xl mb-2">🛡️</div>
                  <div class="text-xs font-black text-amber-400 uppercase">Moderation</div>
                </a>
              </div>
            </div>
          `;
        } else {
          // ====== STUDENT DASHBOARD ======
          const myPosts = allPosts.filter(p => {
            const pUser = p.user?._id || p.user;
            return pUser === userId;
          });
          const recentPosts = allPosts.slice(0, 5);

          container.innerHTML = `
            <div class="space-y-8">
              <div class="p-10 rounded-[3rem] border border-white/10 bg-gradient-to-br from-cyan-900/20 to-black">
                <div class="flex items-center gap-6">
                  <div class="w-16 h-16 rounded-full bg-cyan-900/40 border-2 border-cyan-500/30 flex items-center justify-center text-3xl">🎓</div>
                  <div>
                    <h1 class="text-4xl font-black tracking-tighter">Welcome, ${helpers.escape(user.name)}</h1>
                    <p class="text-cyan-400 text-sm font-bold uppercase tracking-widest mt-1">Student Dashboard</p>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div class="p-6 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
                  <div class="text-3xl font-black text-cyan-400">${myPosts.length}</div>
                  <div class="text-[9px] text-gray-500 uppercase font-bold mt-2">My Posts</div>
                </div>
                <div class="p-6 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
                  <div class="text-3xl font-black text-green-400">${upcomingBookings.length}</div>
                  <div class="text-[9px] text-gray-500 uppercase font-bold mt-2">Upcoming Slots</div>
                </div>
                <div class="p-6 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
                  <div class="text-3xl font-black text-purple-400">${myClubs.length}</div>
                  <div class="text-[9px] text-gray-500 uppercase font-bold mt-2">My Clubs</div>
                </div>
                <div class="p-6 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
                  <div class="text-3xl font-black text-red-400">${unreadNotifs.length}</div>
                  <div class="text-[9px] text-gray-500 uppercase font-bold mt-2">Unread Notifs</div>
                </div>
              </div>

              <!-- Level & XP Progress -->
              <div class="px-4">
                <div class="flex justify-between items-end mb-2">
                  <div class="text-xs font-black uppercase tracking-widest text-purple-400">Level ${Math.floor((user.xp || 0) / 100) + 1}</div>
                  <div class="text-[10px] text-gray-500">${(user.xp || 0)} / ${((Math.floor((user.xp || 0) / 100) + 1) * 100)} XP</div>
                </div>
                <div class="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-cyan-400 to-purple-400" style="width: ${((user.xp || 0) % 100)}%"></div>
                </div>
              </div>

              <!-- Daily Quests -->
              <div class="p-8 rounded-[2.5rem] border border-cyan-500/30 bg-cyan-900/10 relative overflow-hidden group">
                <div class="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl -mr-20 -mt-20 transition group-hover:bg-cyan-500/20"></div>
                <h2 class="text-lg font-black uppercase tracking-widest mb-6 relative z-10 flex items-center justify-between">
                  <span>🎯 Daily Quests</span>
                  <span class="text-[10px] bg-cyan-500/20 text-cyan-400 px-3 py-1 rounded-full">Resets in 14h</span>
                </h2>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 relative z-10">
                  ${[
                    { id: 'focus_25', title: 'Deep Work', desc: 'Complete 1 Focus Session', req: 1, xp: 50 },
                    { id: 'ask_1', title: 'Curiosity', desc: 'Ask 1 Question', req: 1, xp: 20 },
                    { id: 'club_1', title: 'Socializer', desc: 'Join 1 Club', req: 1, xp: 30 }
                  ].map(q => {
                    const uq = (user.quests || []).find(x => x.id === q.id) || { progress: 0 };
                    const isDone = uq.progress >= q.req;
                    const progressPct = Math.min(100, Math.round((uq.progress / q.req) * 100));
                    return `
                      <div class="p-5 rounded-2xl border border-white/5 bg-black/40 flex flex-col justify-between">
                        <div>
                          <p class="text-xs font-black text-cyan-400 uppercase tracking-wider mb-1">${q.title}</p>
                          <p class="text-sm font-bold text-white">${q.desc}</p>
                        </div>
                        <div class="mt-4">
                          <div class="flex justify-between items-end mb-2">
                            <span class="text-[10px] text-gray-500 uppercase">+${q.xp} XP</span>
                            <span class="text-[10px] font-bold ${isDone ? 'text-green-400' : 'text-gray-400'}">${uq.progress}/${q.req}</span>
                          </div>
                          <div class="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <div class="h-full ${isDone ? 'bg-green-400' : 'bg-cyan-400'}" style="width: ${progressPct}%"></div>
                          </div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>

              <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.02]">
                  <h2 class="text-lg font-black uppercase tracking-widest mb-6">📅 My Upcoming Bookings</h2>
                  ${upcomingBookings.length === 0 ? '<p class="text-gray-500 text-sm">No upcoming bookings. <a href="slots.html" class="text-cyan-400 hover:underline">Book a slot →</a></p>' : upcomingBookings.slice(0, 5).map(b => `
                    <div class="p-4 rounded-xl border border-white/5 bg-white/[0.01] mb-3 flex justify-between items-center">
                      <div>
                        <p class="font-bold text-sm">${helpers.escape(b.teacher?.name || 'Faculty')}</p>
                        <p class="text-[10px] text-gray-500">${helpers.escape(b.bookingDate)} at ${helpers.escape(b.slot)}</p>
                      </div>
                      <span class="text-[9px] px-2 py-1 rounded-full ${b.status === 'confirmed' ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-400'} uppercase font-bold">${b.status}</span>
                    </div>
                  `).join('')}
                </div>

                <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.02]">
                  <h2 class="text-lg font-black uppercase tracking-widest mb-6">🔥 Recent Feed</h2>
                  ${recentPosts.length === 0 ? '<p class="text-gray-500 text-sm">No posts yet.</p>' : recentPosts.map(p => `
                    <a href="post-detail.html?id=${p._id}" class="block p-4 rounded-xl border border-white/5 bg-white/[0.01] mb-3 hover:bg-white/5 transition">
                      <p class="font-bold text-sm line-clamp-1">${helpers.escape(p.title)}</p>
                      <p class="text-[10px] text-gray-500 mt-1">${helpers.escape(p.user?.name || 'Anonymous')} • ${p.comments?.length || 0} answers</p>
                    </a>
                  `).join('')}
                </div>
              </div>

              <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <a href="ask.html" class="p-6 rounded-2xl border border-cyan-500/30 bg-cyan-900/10 text-center hover:bg-cyan-900/20 transition block">
                  <div class="text-2xl mb-2">❓</div>
                  <div class="text-xs font-black text-cyan-400 uppercase">Ask Question</div>
                </a>
                <a href="slots.html" class="p-6 rounded-2xl border border-green-500/30 bg-green-900/10 text-center hover:bg-green-900/20 transition block">
                  <div class="text-2xl mb-2">📅</div>
                  <div class="text-xs font-black text-green-400 uppercase">Book Slot</div>
                </a>
                <a href="resources.html" class="p-6 rounded-2xl border border-purple-500/30 bg-purple-900/10 text-center hover:bg-purple-900/20 transition block">
                  <div class="text-2xl mb-2">📚</div>
                  <div class="text-xs font-black text-purple-400 uppercase">Resources</div>
                </a>
                <a href="clubs.html" class="p-6 rounded-2xl border border-amber-500/30 bg-amber-900/10 text-center hover:bg-amber-900/20 transition block">
                  <div class="text-2xl mb-2">🎭</div>
                  <div class="text-xs font-black text-amber-400 uppercase">Clubs</div>
                </a>
              </div>

              ${myClubs.length > 0 ? `
                <div class="p-8 rounded-[2.5rem] border border-white/10 bg-white/[0.02]">
                  <h2 class="text-lg font-black uppercase tracking-widest mb-6">🎭 My Clubs</h2>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    ${myClubs.map(c => `
                      <a href="club-profile.html?id=${c._id}" class="p-4 rounded-xl border border-white/5 bg-white/[0.01] hover:bg-white/5 transition flex items-center gap-4">
                        <span class="text-2xl">${{'tech':'💻','academic':'📚','cultural':'🎭','sport':'⚽','social':'🤝'}[c.category] || '🌟'}</span>
                        <div>
                          <p class="font-bold text-sm">${helpers.escape(c.name)}</p>
                          <p class="text-[9px] text-gray-500 uppercase">${c.members?.length || 0} members</p>
                        </div>
                      </a>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        }

        // Wire faculty booking actions
        APP.pages.dashboard.updateBooking = async (id, status) => {
          const res = await api.put(`/bookings/${id}`, { status });
          if (res._id || res.status) {
            showToast(`Booking ${status}!`, 'success');
            pages.dashboard(); // Re-render
          } else {
            showToast(res.msg || 'Failed to update booking', 'error');
          }
        };
      } catch (err) {
        console.error("Dashboard Error:", err);
        container.innerHTML = '<div class="text-red-400 p-8 text-center">Failed to load dashboard. Please refresh the page.</div>';
      }
    },
    focus: () => {
      const timeDisplay = document.getElementById('timeDisplay');
      const startBtn = document.getElementById('startTimerBtn');
      const resetBtn = document.getElementById('resetTimerBtn');
      const lofiBtn = document.getElementById('toggleLofiBtn');
      const timerCircle = document.getElementById('timerCircle');
      const lofiPlayer = document.getElementById('lofiPlayer');
      const activeText = document.getElementById('activeFocusers');
      
      if (!timeDisplay || !startBtn) return;
      
      let timer = null;
      let timeLeft = 25 * 60; // 25 minutes
      const totalTime = 25 * 60;
      let isRunning = false;
      let lofiPlaying = false;

      // Mock random active users
      activeText.textContent = Math.floor(Math.random() * 20) + 5;

      const updateDisplay = () => {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        timeDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        // Update SVG circle
        const dashoffset = 283 - (283 * (timeLeft / totalTime));
        timerCircle.style.strokeDashoffset = dashoffset;
      };

      const completeSession = async () => {
        clearInterval(timer);
        isRunning = false;
        startBtn.textContent = 'Session Complete 🌟';
        startBtn.disabled = true;
        
        try {
          const res = await api.post('/auth/xp', { amount: 50 });
          if (res.xp) showToast('🎉 Focus complete! Earned 50 XP!', 'success');
        } catch (e) {
          console.error(e);
        }
      };

      startBtn.addEventListener('click', () => {
        if (!isRunning) {
          isRunning = true;
          startBtn.textContent = 'Pause Focus';
          timer = setInterval(() => {
            if (timeLeft > 0) {
              timeLeft--;
              updateDisplay();
            } else {
              completeSession();
            }
          }, 1000);
        } else {
          isRunning = false;
          startBtn.textContent = 'Resume Focus';
          clearInterval(timer);
        }
      });

      resetBtn.addEventListener('click', () => {
        clearInterval(timer);
        isRunning = false;
        timeLeft = totalTime;
        startBtn.textContent = 'Start Focus';
        startBtn.disabled = false;
        updateDisplay();
      });

      lofiBtn.addEventListener('click', () => {
        lofiPlaying = !lofiPlaying;
        if (lofiPlaying) {
          lofiPlayer.innerHTML = '<iframe width="0" height="0" src="https://www.youtube.com/embed/jfKfPfyJRdk?autoplay=1&mute=0" allow="autoplay" style="display:none"></iframe>';
          lofiBtn.classList.add('border-cyan-500', 'bg-cyan-500/20');
        } else {
          lofiPlayer.innerHTML = '';
          lofiBtn.classList.remove('border-cyan-500', 'bg-cyan-500/20');
        }
      });

      updateDisplay();
    }
  };

  const init = async () => {
    console.log("IIITK Overflow Engine: Full-Stack Mode");
    await auth.check();
    theme.apply();
    await injectNavbar();
    applyRoleVisibility();

    // Global notification listener
    if (auth.current() && typeof io !== 'undefined') {
      const socket = io(CONFIG.SOCKET_URL);
      socket.emit('join', auth.current().id);
      socket.on('notification', (data) => {
        injectNavbar(); // Re-inject to update badge
        if (data && data.message) {
          showToast('🔔 ' + data.message, 'info');
        }
      });
      // Forward server-side content events as browser CustomEvents
      // so individual page handlers can react without needing their own socket.
      ['new_post', 'delete_post', 'new_comment', 'vote_update',
       'new_doubt', 'new_answer', 'new_blog', 'delete_blog'].forEach(evt => {
        socket.on(evt, (data) => {
          window.dispatchEvent(new CustomEvent('realtime:' + evt, { detail: data }));
        });
      });
    }

    // Handle Navbar Padding
    const path = window.location.href;
    const noPaddingPages = ['index.html', 'login.html', 'signup.html', 'dashboard.html'];
    const isNoPadding = noPaddingPages.some(p => path.includes(p)) || path.endsWith('/') || (path.split('/').pop() === "");
    
    if (isNoPadding) {
      document.body.style.setProperty("padding-top", "0px", "important");
    }

    const p = document.body.dataset.page;
    if (p && pages[p]) pages[p]();
  };

  return { init, auth, pages, helpers };
})();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", APP.init);
} else {
  APP.init();
}
