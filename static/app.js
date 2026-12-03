/* ============ 心聲角落 · 前台互動邏輯 ============ */

let currentUser = null;
let messages = [];

/* ---------- 工具函式 ---------- */
async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let data = {};
  try { data = await res.json(); } catch (e) { /* 忽略空回應 */ }
  if (!res.ok) throw new Error(data.error || "請求失敗，請稍後再試");
  return data;
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function formatTime(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "剛剛";
  if (diff < 3600) return `${Math.floor(diff / 60)} 分鐘前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小時前`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} 天前`;
  return d.toLocaleDateString("zh-TW", { year: "numeric", month: "short", day: "numeric" });
}

let toastTimer;
function showToast(message, type = "") {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.className = "toast" + (type ? " " + type : "");
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
}

/* ---------- 用戶狀態 ---------- */
async function loadMe() {
  try {
    const data = await api("/api/auth/me");
    currentUser = data.user;
    updateAuthUI();
  } catch (e) {
    console.error(e);
  }
}

function updateAuthUI() {
  const guest = document.getElementById("guestNav");
  const userNav = document.getElementById("userNav");
  const composer = document.getElementById("composer");
  const adminLink = document.getElementById("adminLink");

  if (currentUser) {
    guest.hidden = true;
    userNav.hidden = false;
    composer.hidden = false;
    document.getElementById("userName").textContent = currentUser.username;
    document.getElementById("userAvatar").textContent = currentUser.username[0] || "U";
    document.getElementById("composerAvatar").textContent = currentUser.username[0] || "U";
    adminLink.hidden = currentUser.role !== "admin";
  } else {
    guest.hidden = false;
    userNav.hidden = true;
    composer.hidden = true;
    adminLink.hidden = true;
  }
}

function userMenu(e) {
  e.stopPropagation();
  // 保留佔位：目前僅顯示名稱，投遞後可擴充下拉選單
}

/* ---------- 彈窗 ---------- */
function openAuth(mode) {
  document.getElementById("authModal").hidden = false;
  switchAuth(mode);
}
function closeAuth() { document.getElementById("authModal").hidden = true; }
function switchAuth(mode) {
  const isLogin = mode === "login";
  document.getElementById("tabLogin").classList.toggle("active", isLogin);
  document.getElementById("tabRegister").classList.toggle("active", !isLogin);
  document.getElementById("loginForm").hidden = !isLogin;
  document.getElementById("registerForm").hidden = isLogin;
}

async function submitLogin(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        username: form.username.value,
        password: form.password.value,
      }),
    });
    currentUser = data.user;
    form.reset();
    closeAuth();
    updateAuthUI();
    showToast("登入成功，歡迎回來！", "success");
    await loadMessages();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
  }
}

async function submitRegister(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  try {
    await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        username: form.username.value,
        email: form.email.value,
        password: form.password.value,
      }),
    });
    form.reset();
    switchAuth("login");
    showToast("註冊成功！請使用帳號登入", "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
  }
}

async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } catch (e) { /* 忽略 */ }
  currentUser = null;
  updateAuthUI();
  showToast("已登出");
  await loadMessages();
}

/* ---------- 修改密碼 ---------- */
function openPasswordModal() {
  if (!currentUser) { openAuth("login"); return; }
  document.getElementById("passwordForm").reset();
  document.getElementById("passwordModal").hidden = false;
}
function closePasswordModal() { document.getElementById("passwordModal").hidden = true; }

async function submitChangePassword(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  try {
    await api("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({
        old_password: form.oldPassword.value,
        new_password: form.newPassword.value,
        confirm_password: form.confirmPassword.value,
      }),
    });
    form.reset();
    closePasswordModal();
    showToast("密碼已更新，請使用新密碼登入", "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
  }
}

/* ---------- 留言 ---------- */
async function loadMessages() {
  try {
    messages = await api("/api/messages");
    renderMessages();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function renderMessages() {
  const list = document.getElementById("messageList");
  const empty = document.getElementById("emptyState");
  document.getElementById("msgCount").textContent = messages.length;

  const keyword = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  const filtered = messages.filter(
    (m) => m.title.toLowerCase().includes(keyword) ||
           m.content.toLowerCase().includes(keyword) ||
           m.username.toLowerCase().includes(keyword)
  );

  if (filtered.length === 0) {
    list.innerHTML = "";
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  list.innerHTML = filtered.map((m) => {
    const isMine = currentUser && m.is_mine;
    const isAdmin = currentUser && currentUser.role === "admin";
    const edited = m.updated_at !== m.created_at ? '<span class="edited">· 已編輯</span>' : "";

    let roleTag = "";
    if (m.is_anonymous) {
      roleTag = '<span class="role-tag anon">匿名</span>'
        + (isMine ? '<span class="role-tag me">我</span>' : "");
    } else if (m.username === "admin") {
      roleTag = '<span class="role-tag admin">管理員</span>';
    } else if (isMine) {
      roleTag = '<span class="role-tag me">我</span>';
    }

    const realName = (m.is_anonymous && m.real_username)
      ? `<span class="real-name">僅管理員可見：${escapeHTML(m.real_username)}</span>` : "";
    const avatarClass = m.is_anonymous ? "avatar avatar-anon" : "avatar";
    const avatarText = m.is_anonymous ? "?" : (m.username[0] || "U");

    const actions = (isMine || isAdmin) ? `
      <div class="message-actions">
        <button class="btn btn-ghost btn-sm" onclick="openEdit(${m.id})">編輯</button>
        <button class="btn btn-danger btn-sm" onclick="deleteMsg(${m.id})">刪除</button>
      </div>` : "";

    return `
      <article class="message-card">
        <div class="message-top">
          <span class="${avatarClass}">${escapeHTML(avatarText)}</span>
          <div class="message-meta">
            <div class="message-author">${escapeHTML(m.username)}${roleTag}${realName}</div>
            <div class="message-time">${formatTime(m.created_at)}${edited}</div>
          </div>
          ${actions}
        </div>
        <h3 class="message-title">${escapeHTML(m.title)}</h3>
        <p class="message-content">${escapeHTML(m.content)}</p>
      </article>`;
  }).join("");
}

async function postMessage() {
  if (!currentUser) { openAuth("login"); return; }
  const titleEl = document.getElementById("msgTitle");
  const contentEl = document.getElementById("msgContent");
  const anonEl = document.getElementById("msgAnonymous");
  const title = titleEl.value.trim();
  const content = contentEl.value.trim();
  if (!title || !content) { showToast("請填寫標題與內容", "error"); return; }

  const btn = document.getElementById("postBtn");
  btn.disabled = true;
  try {
    await api("/api/messages", {
      method: "POST",
      body: JSON.stringify({ title, content, is_anonymous: anonEl.checked }),
    });
    titleEl.value = "";
    contentEl.value = "";
    anonEl.checked = false;
    document.getElementById("charCount").textContent = "0 / 2000";
    showToast("留言發布成功！", "success");
    await loadMessages();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
  }
}

function openEdit(id) {
  const m = messages.find((x) => x.id === id);
  if (!m) return;
  document.getElementById("editId").value = id;
  document.getElementById("editTitle").value = m.title;
  document.getElementById("editContent").value = m.content;
  document.getElementById("editModal").hidden = false;
}
function closeEdit() { document.getElementById("editModal").hidden = true; }

async function submitEdit() {
  const id = document.getElementById("editId").value;
  const title = document.getElementById("editTitle").value.trim();
  const content = document.getElementById("editContent").value.trim();
  if (!title || !content) { showToast("標題與內容不能為空", "error"); return; }
  try {
    await api(`/api/messages/${id}`, {
      method: "PUT",
      body: JSON.stringify({ title, content }),
    });
    closeEdit();
    showToast("更新成功", "success");
    await loadMessages();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteMsg(id) {
  if (!confirm("確定要刪除這則留言嗎？此操作無法復原。")) return;
  try {
    await api(`/api/messages/${id}`, { method: "DELETE" });
    showToast("留言已刪除", "success");
    await loadMessages();
  } catch (err) {
    showToast(err.message, "error");
  }
}

/* ---------- 初始化 ---------- */
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("msgContent").addEventListener("input", (e) => {
    document.getElementById("charCount").textContent = `${e.target.value.length} / 2000`;
  });
  document.addEventListener("click", (e) => {
    if (e.target.id === "authModal") closeAuth();
    if (e.target.id === "editModal") closeEdit();
    if (e.target.id === "passwordModal") closePasswordModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeAuth(); closeEdit(); closePasswordModal(); }
  });
  loadMe();
  loadMessages();
});
