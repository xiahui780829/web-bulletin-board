/* ============ 心聲角落 · 前台互動邏輯 ============ */

let currentUser = null;
let messages = [];
const openComments = new Set();   // 記錄哪些留言的評論區已展開
let editingCommentId = null;      // 正在行內編輯的評論 id

/* ---------- 工具函式 ---------- */
async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let data = {};
  try { data = await res.json(); } catch (e) { /* 忽略空回應 */ }
  if (!res.ok) throw new Error(serverText(data.error) || t("msg.requestFail"));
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
  if (diff < 60) return t("time.justNow");
  if (diff < 3600) return t("time.minutes", { n: Math.floor(diff / 60) });
  if (diff < 86400) return t("time.hours", { n: Math.floor(diff / 3600) });
  if (diff < 604800) return t("time.days", { n: Math.floor(diff / 86400) });
  const localeMap = { "zh-TW": "zh-TW", "zh-CN": "zh-CN", "en": "en-US" };
  return d.toLocaleDateString(localeMap[getLang()] || "zh-TW", { year: "numeric", month: "short", day: "numeric" });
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
    showToast(t("msg.loginSuccess"), "success");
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
    showToast(t("msg.registerSuccess"), "success");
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
  showToast(t("msg.logout"));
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
    showToast(t("msg.pwdUpdated"), "success");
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

/* ---------- 評論區渲染 ---------- */
function commentSectionHTML(m) {
  const isAdmin = currentUser && currentUser.role === "admin";
  const canComment = !!currentUser;
  const comments = m.comments || [];
  const isOpen = openComments.has(m.id);

  const listHTML = comments.map((c) => {
    const cIsMine = currentUser && c.is_mine;
    const cEdited = c.updated_at !== c.created_at ? `<span class="edited">${t("label.edited")}</span>` : "";
    let cRoleTag = "";
    if (c.is_anonymous) {
      cRoleTag = `<span class="role-tag anon">${t("label.anonymous")}</span>` + (cIsMine ? `<span class="role-tag me">${t("label.me")}</span>` : "");
    } else if (c.username === "admin") {
      cRoleTag = `<span class="role-tag admin">${t("label.admin")}</span>`;
    } else if (cIsMine) {
      cRoleTag = `<span class="role-tag me">${t("label.me")}</span>`;
    }
    const cRealName = (c.is_anonymous && c.real_username)
      ? `<span class="real-name">${t("label.adminOnly")}${escapeHTML(c.real_username)}</span>` : "";
    const cAvatarClass = c.is_anonymous ? "avatar avatar-anon avatar-xs" : "avatar avatar-xs";
    const cAvatarText = c.is_anonymous ? "?" : (c.username[0] || "U");
    const cActions = (cIsMine || isAdmin)
      ? `<div class="comment-actions">
           <button class="btn btn-ghost btn-sm" onclick="startEditComment(${m.id}, ${c.id})">${t("comment.edit")}</button>
           <button class="btn btn-danger btn-sm" onclick="deleteComment(${m.id}, ${c.id})">${t("comment.delete")}</button>
         </div>` : "";
    const editing = editingCommentId === c.id;
    const bodyHTML = editing
      ? `<div class="comment-edit-box">
           <textarea class="input textarea" id="editCommentText" rows="2" maxlength="1000">${escapeHTML(c.content)}</textarea>
           <div class="comment-edit-actions">
             <button class="btn btn-primary btn-sm" onclick="submitEditComment(${m.id}, ${c.id})">${t("comment.save")}</button>
             <button class="btn btn-ghost btn-sm" onclick="cancelEditComment()">${t("comment.cancel")}</button>
           </div>
         </div>`
      : `<p class="comment-content">${escapeHTML(c.content)}</p>`;

    return `
      <div class="comment-item">
        <span class="${cAvatarClass}">${escapeHTML(cAvatarText)}</span>
        <div class="comment-body">
          <div class="comment-meta">
            <span class="comment-author">${escapeHTML(c.username)}${cRoleTag}${cRealName}</span>
            <span class="comment-time">${formatTime(c.created_at)}${cEdited}</span>
          </div>
          ${bodyHTML}
        </div>
        ${cActions}
      </div>`;
  }).join("");

  const emptyTip = comments.length === 0
    ? `<div class="comment-empty">${t("comment.empty")}</div>` : "";

  const composerHTML = canComment ? `
    <div class="comment-composer">
      <textarea class="input textarea comment-input" id="commentInput_${m.id}" placeholder="${t("comment.placeholder")}" maxlength="1000" rows="2"></textarea>
      <label class="anon-toggle anon-toggle-sm">
        <input type="checkbox" id="commentAnon_${m.id}">
        <span class="anon-toggle-text">
          <strong>${t("comment.anonymous")}</strong>
          <small>${t("comment.anonymousHint")}</small>
        </span>
      </label>
      <div class="composer-foot">
        <span class="char-count">${t("label.maxChars")}</span>
        <button class="btn btn-primary btn-sm" onclick="postComment(${m.id})">${t("comment.submit")}</button>
      </div>
    </div>` : "";

  return `
    <div class="comment-section">
      <button class="comment-toggle" onclick="toggleComments(${m.id})">
        <span>${t("comment.toggle", { n: comments.length })}</span>
        <span class="comment-toggle-icon">${isOpen ? "▾" : "▸"}</span>
      </button>
      ${isOpen ? `
        <div class="comment-panel">
          ${listHTML || emptyTip}
          ${composerHTML}
        </div>` : ""}
    </div>`;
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
    const edited = m.updated_at !== m.created_at ? `<span class="edited">${t("label.edited")}</span>` : "";

    let roleTag = "";
    if (m.is_anonymous) {
      roleTag = `<span class="role-tag anon">${t("label.anonymous")}</span>`
        + (isMine ? `<span class="role-tag me">${t("label.me")}</span>` : "");
    } else if (m.username === "admin") {
      roleTag = `<span class="role-tag admin">${t("label.admin")}</span>`;
    } else if (isMine) {
      roleTag = `<span class="role-tag me">${t("label.me")}</span>`;
    }

    const realName = (m.is_anonymous && m.real_username)
      ? `<span class="real-name">${t("label.adminOnly")}${escapeHTML(m.real_username)}</span>` : "";
    const avatarClass = m.is_anonymous ? "avatar avatar-anon" : "avatar";
    const avatarText = m.is_anonymous ? "?" : (m.username[0] || "U");

    const actions = (isMine || isAdmin) ? `
      <div class="message-actions">
        <button class="btn btn-ghost btn-sm" onclick="openEdit(${m.id})">${t("comment.edit")}</button>
        <button class="btn btn-danger btn-sm" onclick="deleteMsg(${m.id})">${t("comment.delete")}</button>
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
        ${commentSectionHTML(m)}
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
  if (!title || !content) { showToast(t("msg.fillTitleContent"), "error"); return; }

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
    showToast(t("msg.postSuccess"), "success");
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
  if (!title || !content) { showToast(t("msg.titleContentEmpty"), "error"); return; }
  try {
    await api(`/api/messages/${id}`, {
      method: "PUT",
      body: JSON.stringify({ title, content }),
    });
    closeEdit();
    showToast(t("msg.updateSuccess"), "success");
    await loadMessages();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteMsg(id) {
  if (!confirm(t("msg.confirmDelete"))) return;
  try {
    await api(`/api/messages/${id}`, { method: "DELETE" });
    showToast(t("msg.deleted"), "success");
    openComments.delete(id);
    await loadMessages();
  } catch (err) {
    showToast(err.message, "error");
  }
}

/* ---------- 評論操作 ---------- */
function toggleComments(id) {
  if (openComments.has(id)) openComments.delete(id);
  else openComments.add(id);
  renderMessages();
}

async function postComment(messageId) {
  if (!currentUser) { openAuth("login"); return; }
  const input = document.getElementById(`commentInput_${messageId}`);
  const anon = document.getElementById(`commentAnon_${messageId}`);
  const content = input.value.trim();
  if (!content) { showToast(t("comment.emptyError"), "error"); return; }
  try {
    await api(`/api/messages/${messageId}/comments`, {
      method: "POST",
      body: JSON.stringify({ content, is_anonymous: anon.checked }),
    });
    input.value = "";
    anon.checked = false;
    showToast(t("comment.success"), "success");
    await loadMessages();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function startEditComment(messageId, id) {
  editingCommentId = id;
  openComments.add(messageId);
  renderMessages();
  const el = document.getElementById("editCommentText");
  if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}

function cancelEditComment() {
  editingCommentId = null;
  renderMessages();
}

async function submitEditComment(messageId, id) {
  const el = document.getElementById("editCommentText");
  const content = el.value.trim();
  if (!content) { showToast(t("comment.contentEmpty"), "error"); return; }
  try {
    await api(`/api/comments/${id}`, {
      method: "PUT",
      body: JSON.stringify({ content }),
    });
    editingCommentId = null;
    showToast(t("comment.updated"), "success");
    await loadMessages();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteComment(messageId, id) {
  if (!confirm(t("comment.confirmDelete"))) return;
  try {
    await api(`/api/comments/${id}`, { method: "DELETE" });
    showToast(t("comment.deleted"), "success");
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
  document.addEventListener("languagechanged", () => { renderMessages(); });
  initI18n();
  loadMe();
  loadMessages();
});
