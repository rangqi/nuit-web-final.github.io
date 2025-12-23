(function () {
  "use strict";

  // 本地存储 key
  const KEY_USERS = "wf_users";
  const KEY_CURRENT = "wf_current_user";

  // 默认商品数据（用于本地文件打开时兜底）
  const DEFAULT_PRODUCTS = [
    { id: "p1", name: "WF 智能手机 Pro", category: "手机数码", price: 2999, desc: "6.7英寸高刷屏，学习娱乐两不误。", image: "assets/img/product.svg" },
    { id: "p2", name: "WF 蓝牙耳机", category: "手机数码", price: 199, desc: "通勤好伙伴，支持降噪（演示）。", image: "assets/img/product.svg" },
    { id: "p3", name: "WF 轻薄笔记本 14英寸", category: "电脑办公", price: 4299, desc: "适合上课与办公，轻薄便携。", image: "assets/img/product.svg" },
    { id: "p4", name: "机械键盘 87键", category: "电脑办公", price: 259, desc: "手感舒适，写代码更顺手（演示）。", image: "assets/img/product.svg" },
    { id: "p5", name: "简约卫衣", category: "服饰鞋包", price: 129, desc: "基础百搭款，多色可选（演示）。", image: "assets/img/product.svg" },
    { id: "p6", name: "轻便运动鞋", category: "服饰鞋包", price: 199, desc: "透气舒适，日常走路不累。", image: "assets/img/product.svg" },
    { id: "p7", name: "坚果礼盒", category: "零食饮料", price: 89, desc: "学习追剧来一份，快乐加倍。", image: "assets/img/product.svg" },
    { id: "p8", name: "速溶咖啡 20条", category: "零食饮料", price: 49, desc: "期末周续命神器（演示）。", image: "assets/img/product.svg" }
  ];

  // 简化 DOM 查询
  function $(sel, root = document) {
    return root.querySelector(sel);
  }
  function $all(sel, root = document) {
    return Array.from(root.querySelectorAll(sel));
  }

  // 简单的 XSS 转义
  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  // localStorage 读写
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  // 处理相对路径（支持子页面）
  function getBase() {
    const base = document.body?.dataset?.base || "./";
    return base.endsWith("/") ? base : base + "/";
  }
  function url(path) {
    return getBase() + path.replace(/^\.\//, "");
  }

  // 底部轻提示
  function toast(msg) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("is-show"), 1600);
  }

  // 渲染学号与姓名
  function renderStudentInfo() {
    const cfg = window.WF_CONFIG || {};
    $all(".js-student-id").forEach((el) => (el.textContent = cfg.studentId || ""));
    $all(".js-student-name").forEach((el) => (el.textContent = cfg.studentName || ""));
  }

  // 用户列表相关
  function getUsers() {
    const users = readJSON(KEY_USERS, []);
    return Array.isArray(users) ? users : [];
  }
  function saveUsers(users) {
    writeJSON(KEY_USERS, users);
  }

  // 当前用户相关
  function getCurrentUsername() {
    const cur = readJSON(KEY_CURRENT, null);
    return cur && typeof cur === "object" ? String(cur.username || "") : "";
  }
  function setCurrentUsername(username) {
    writeJSON(KEY_CURRENT, { username });
  }
  function logout() {
    localStorage.removeItem(KEY_CURRENT);
  }
  function getCurrentUserRecord() {
    const username = getCurrentUsername();
    if (!username) return null;
    const users = getUsers();
    return users.find((u) => u.username === username) || null;
  }

  // 顶部用户区域
  function renderUserArea() {
    const el = $("#userArea");
    if (!el) return;

    const user = getCurrentUserRecord();
    if (!user) {
      const page = document.body?.dataset?.page || "";
      el.innerHTML = page === "login" ? `<span class="muted tiny">未登录</span>` : `<a class="nav-link" href="${url("pages/login.html")}">登录/注册</a>`;
      return;
    }

    el.innerHTML = `
      <a class="nav-link" href="${url("pages/profile.html")}">你好，${escapeHtml(user.nickname || user.username)}</a>
      <button class="btn btn-ghost" type="button" id="navLogoutBtn">退出</button>
    `;
    $("#navLogoutBtn", el)?.addEventListener("click", () => {
      logout();
      toast("已退出登录");
      setTimeout(() => (location.href = url("index.html")), 450);
    });
  }

  // 简单登录拦截
  function requireLogin() {
    const user = getCurrentUserRecord();
    if (user) return user;
    toast("请先登录");
    setTimeout(() => (location.href = url("pages/login.html")), 450);
    return null;
  }

  // 表单校验
  function validateUsername(username) {
    const v = String(username || "").trim();
    if (!v) return "请输入用户名";
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(v)) return "用户名需 3~16 位，字母/数字/下划线";
    return "";
  }
  function validatePassword(password) {
    const v = String(password || "");
    if (!v) return "请输入密码";
    if (v.length < 6) return "密码至少 6 位";
    return "";
  }
  function setFieldError(key, msg) {
    const el = document.querySelector(`[data-error-for="${key}"]`);
    if (el) el.textContent = msg || "";
  }

  // 价格格式化
  function money(n) {
    const num = Number(n) || 0;
    return "￥" + num.toFixed(2);
  }

  // 商品数据标准化
  function normalizeProduct(p) {
    const obj = p && typeof p === "object" ? p : {};
    const rawImg = String(obj.image || "assets/img/product.svg");
    const img = /^(https?:|data:|\/)/.test(rawImg) ? rawImg : url(rawImg);
    return { ...obj, image: img };
  }

  // 拉取商品数据（失败时使用默认数据）
  async function loadProducts() {
    try {
      const res = await fetch(url("data/products.json"), { cache: "no-store" });
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error("Bad JSON");
      return data.map(normalizeProduct);
    } catch {
      if (!loadProducts._warned) {
        loadProducts._warned = true;
        toast("提示：未启动本地服务器，已使用内置商品数据（演示）");
      }
      return DEFAULT_PRODUCTS.map(normalizeProduct);
    }
  }

  // 轮播图逻辑
  function initCarousel() {
    const track = $("#carouselTrack");
    const dots = $("#carouselDots");
    if (!track || !dots) return;

    const slides = $all(".carousel-img", track);
    const total = slides.length;
    if (total <= 1) return;
    let idx = 0;
    let timer = null;

    dots.innerHTML = slides
      .map((_, i) => `<button class="dot ${i === 0 ? "is-active" : ""}" type="button" aria-label="第${i + 1}张" data-idx="${i}"></button>`)
      .join("");

    function render() {
      track.style.transform = `translateX(-${idx * 100}%)`;
      $all(".dot", dots).forEach((d, i) => d.classList.toggle("is-active", i === idx));
    }
    function go(next) {
      idx = (next + total) % total;
      render();
    }
    function auto() {
      clearInterval(timer);
      timer = setInterval(() => go(idx + 1), 3500);
    }

    $("#prevBtn")?.addEventListener("click", () => {
      go(idx - 1);
      auto();
    });
    $("#nextBtn")?.addEventListener("click", () => {
      go(idx + 1);
      auto();
    });
    dots.addEventListener("click", (e) => {
      const btn = e.target.closest(".dot");
      if (!btn) return;
      go(Number(btn.dataset.idx) || 0);
      auto();
    });

    auto();
  }

  // 首页逻辑：商品渲染 + 搜索 + 分类
  async function initHome() {
    const grid = $("#productGrid");
    const chips = $("#categoryChips");
    const hint = $("#resultHint");
    const clearBtn = $("#clearFilterBtn");
    const searchForm = $("#searchForm");
    const searchInput = $("#searchInput");
    if (!grid || !chips || !hint) return;

    initCarousel();
    const products = await loadProducts();
    const categories = Array.from(new Set(products.map((p) => p.category))).filter(Boolean);

    let activeCategory = "";
    let keyword = "";

    function renderProducts(list) {
      grid.innerHTML = list
        .map((p) => {
          return `
            <div class="product">
              <a href="${url(`pages/product.html?id=${encodeURIComponent(p.id)}`)}">
                <img class="product-img" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
              </a>
              <div class="product-body">
                <div class="product-name">${escapeHtml(p.name)}</div>
                <div class="product-meta">
                  <span class="tag">${escapeHtml(p.category)}</span>
                  <span class="price">${money(p.price)}</span>
                </div>
                <div class="product-actions">
                  <a class="btn btn-primary" href="${url(`pages/product.html?id=${encodeURIComponent(p.id)}`)}">查看详情</a>
                </div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    function applyFilter() {
      const k = keyword.trim().toLowerCase();
      const list = products.filter((p) => {
        const name = String(p.name || "").toLowerCase();
        const cat = String(p.category || "").toLowerCase();
        const okK = !k || name.includes(k) || cat.includes(k);
        const okC = !activeCategory || p.category === activeCategory;
        return okK && okC;
      });
      renderProducts(list);
      hint.textContent = `共 ${list.length} 件商品`;
    }

    chips.innerHTML = categories
      .map((c) => `<button class="chip" type="button" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
      .join("");

    chips.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      activeCategory = btn.dataset.cat || "";
      $all(".chip", chips).forEach((x) => x.classList.toggle("is-active", x.dataset.cat === activeCategory));
      applyFilter();
    });

    clearBtn?.addEventListener("click", () => {
      activeCategory = "";
      keyword = "";
      if (searchInput) searchInput.value = "";
      $all(".chip", chips).forEach((x) => x.classList.remove("is-active"));
      applyFilter();
    });

    searchForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      keyword = searchInput?.value || "";
      applyFilter();
    });

    renderProducts(products);
    hint.textContent = `共 ${products.length} 件商品`;
  }

  // 登录/注册逻辑
  function initLogin() {
    const existing = getCurrentUserRecord();
    if (existing) {
      toast("你已登录，正在进入个人中心…");
      setTimeout(() => (location.href = url("pages/profile.html")), 500);
      return;
    }

    const tabLogin = $("#tabLogin");
    const tabRegister = $("#tabRegister");
    const loginForm = $("#loginForm");
    const registerForm = $("#registerForm");
    if (!tabLogin || !tabRegister || !loginForm || !registerForm) return;

    function show(which) {
      const isLogin = which === "login";
      tabLogin.classList.toggle("is-active", isLogin);
      tabRegister.classList.toggle("is-active", !isLogin);
      tabLogin.setAttribute("aria-selected", String(isLogin));
      tabRegister.setAttribute("aria-selected", String(!isLogin));
      loginForm.classList.toggle("is-hidden", !isLogin);
      registerForm.classList.toggle("is-hidden", isLogin);
      $all(".error").forEach((e) => (e.textContent = ""));
    }

    tabLogin.addEventListener("click", () => show("login"));
    tabRegister.addEventListener("click", () => show("register"));

    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(loginForm);
      const username = String(fd.get("username") || "").trim();
      const password = String(fd.get("password") || "");

      setFieldError("login-username", validateUsername(username));
      setFieldError("login-password", validatePassword(password));
      if (validateUsername(username) || validatePassword(password)) return;

      const users = getUsers();
      const user = users.find((u) => u.username === username);
      if (!user || user.password !== password) {
        toast("用户名或密码错误");
        return;
      }

      setCurrentUsername(user.username);
      toast("登录成功");
      setTimeout(() => (location.href = url("index.html")), 500);
    });

    registerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(registerForm);
      const username = String(fd.get("username") || "").trim();
      const password = String(fd.get("password") || "");
      const confirm = String(fd.get("confirm") || "");

      const uErr = validateUsername(username);
      const pErr = validatePassword(password);
      const cErr = confirm !== password ? "两次密码不一致" : "";
      setFieldError("reg-username", uErr);
      setFieldError("reg-password", pErr);
      setFieldError("reg-confirm", cErr);
      if (uErr || pErr || cErr) return;

      const users = getUsers();
      if (users.some((u) => u.username === username)) {
        toast("该用户名已存在");
        return;
      }

      users.push({ username, password, role: "buyer", nickname: "" });
      saveUsers(users);
      setCurrentUsername(username);
      toast("注册成功");
      setTimeout(() => (location.href = url("pages/profile.html")), 500);
    });
  }

  // 商品详情逻辑
  async function initProduct() {
    const wrap = $("#productDetail");
    if (!wrap) return;

    const params = new URLSearchParams(location.search);
    const id = params.get("id");
    if (!id) {
      wrap.innerHTML = `<div class="muted">缺少商品ID，返回 <a class="nav-link" href="${url("index.html")}">首页</a></div>`;
      return;
    }

    const products = await loadProducts();
    const p = products.find((x) => String(x.id) === String(id));
    if (!p) {
      wrap.innerHTML = `<div class="muted">未找到该商品，返回 <a class="nav-link" href="${url("index.html")}">首页</a></div>`;
      return;
    }

    wrap.innerHTML = `
      <div class="detail-grid">
        <img class="detail-img" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
        <div>
          <h1 class="detail-name">${escapeHtml(p.name)}</h1>
          <div class="row" style="margin-bottom:10px">
            <span class="tag">${escapeHtml(p.category)}</span>
            <span class="price" style="font-size:20px">${money(p.price)}</span>
          </div>
          <div class="muted" style="line-height:1.7; margin-bottom:14px">${escapeHtml(p.desc || "暂无简介")}</div>
          <div class="row">
            <a class="btn btn-primary" href="${url("index.html")}">返回首页</a>
            <a class="btn btn-ghost" href="${url("pages/login.html")}">登录/注册</a>
          </div>
        </div>
      </div>
    `;
  }

  // 个人中心逻辑
  function initProfile() {
    const user = requireLogin();
    if (!user) return;

    const usernameEl = $("#profileUsername");
    const roleEl = $("#profileRole");
    const nicknameInput = $("#nicknameInput");
    const logoutBtn = $("#logoutBtn");
    const deleteBtn = $("#deleteAccountBtn");

    if (usernameEl) usernameEl.textContent = user.username;
    if (roleEl) roleEl.textContent = user.role ? `角色：${user.role}` : "角色：buyer";
    if (nicknameInput) nicknameInput.value = user.nickname || "";

    $("#profileForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const nickname = String(nicknameInput?.value || "").trim();
      if (nickname.length > 12) {
        toast("昵称最多 12 个字符");
        return;
      }

      const users = getUsers();
      const idx = users.findIndex((u) => u.username === user.username);
      if (idx < 0) {
        toast("用户不存在，请重新登录");
        logout();
        setTimeout(() => (location.href = url("pages/login.html")), 450);
        return;
      }
      users[idx].nickname = nickname;
      saveUsers(users);
      renderUserArea();
      toast("已保存");
    });

    logoutBtn?.addEventListener("click", () => {
      logout();
      toast("已退出登录");
      setTimeout(() => (location.href = url("index.html")), 450);
    });

    deleteBtn?.addEventListener("click", () => {
      if (!confirm("确定删除当前账号吗？（演示：会清除本地保存的该账号信息）")) return;
      const users = getUsers().filter((u) => u.username !== user.username);
      saveUsers(users);
      logout();
      toast("账号已删除");
      setTimeout(() => (location.href = url("pages/login.html")), 550);
    });
  }

  // 启动入口
  function boot() {
    renderStudentInfo();
    renderUserArea();

    const page = document.body?.dataset?.page || "";
    if (page === "home") initHome();
    if (page === "login") initLogin();
    if (page === "product") initProduct();
    if (page === "profile") initProfile();
  }

  document.addEventListener("DOMContentLoaded", boot);
})();

