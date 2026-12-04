/* ============ 心聲角落 · 後台管理邏輯 ============ */

let adminMessages = [];
let adminUsers = [];
let adminComments = [];
let me = null;

/* ---------- 工具函式 ---------- */
async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let data = {};
  try { data = await res.json(); } catch (e) { /* 忽略 */ }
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
  const localeMap = { "zh-TW": "zh-TW", "zh-CN": "zh-CN", "en": "en-US" };
  return d.toLocaleString(localeMap[getLang()] || "zh-TW", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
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

async function adminLogout() {
  await api("/api/auth/logout", { method: "POST" }).catch(() => {});
  location.href = "/";
}

/* ---------- 分頁 ---------- */
function switchTab(name) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
  const idx = name === "messages" ? 0 : name === "comments" ? 1 : 2;
  document.querySelectorAll(".tab")[idx].classList.add("active");
  const panelName = name === "messages" ? "Messages" : name === "comments" ? "Comments" : "Users";
  document.getElementById("panel" + panelName).classList.add("active");
}

/* ---------- 統計 ---------- */
async function loadStats() {
  try {
    const s = await api("/api/admin/stats");
    document.getElementById("statUsers").textContent = s.total_users;
    document.getElementById("statMessages").textContent = s.total_messages;
    document.getElementById("statComments").textContent = s.total_comments;
    document.getElementById("statToday").textContent = s.today_messages;
    document.getElementById("statLatest").textContent = s.latest_message
      ? formatTime(s.latest_message.created_at)
      : t("admin.none");
  } catch (err) { showToast(err.message, "error"); }
}

/* ---------- 留言管理 ---------- */
async function loadAdminMessages() {
  try {
    adminMessages = await api("/api/admin/messages");
    renderAdminMessages();
  } catch (err) { showToast(err.message, "error"); }
}

function renderAdminMessages() {
  const body = document.getElementById("adminMsgBody");
  const kw = (document.getElementById("adminMsgSearch").value || "").trim().toLowerCase();
  const list = adminMessages.filter((m) =>
    m.title.toLowerCase().includes(kw) || m.content.toLowerCase().includes(kw) || m.username.toLowerCase().includes(kw)
  );

  if (!list.length) {
    body.innerHTML = `<tr><td colspan="4" class="table-empty">${t("admin.noMessages")}</td></tr>`;
    return;
  }

  body.innerHTML = list.map((m) => `
    <tr>
      <td>
        <strong>${escapeHTML(m.username)}</strong>
        ${m.is_anonymous ? `<span class="badge badge-anon">${t("admin.badgeAnonPost")}</span>` : ""}
      </td>
      <td>
        <div class="cell-title">${escapeHTML(m.title)}</div>
        <div class="cell-content" title="${escapeHTML(m.content)}">${escapeHTML(m.content)}</div>
      </td>
      <td class="muted">${formatTime(m.created_at)}</td>
      <td style="text-align:right">
        <div class="action-group" style="justify-content:flex-end">
          <button class="btn btn-danger btn-sm" onclick="adminDeleteMessage(${m.id})">刪除</button>
        </div>
      </td>
    </tr>`).join("");
}

async function adminDeleteMessage(id) {
  if (!confirm(t("admin.confirmDeleteMessage"))) return;
  try {
    await api(`/api/admin/messages/${id}`, { method: "DELETE" });
    showToast(t("admin.messageDeleted"), "success");
    await Promise.all([loadAdminMessages(), loadStats()]);
  } catch (err) { showToast(err.message, "error"); }
}

/* ---------- 評論管理 ---------- */
async function loadAdminComments() {
  try {
    adminComments = await api("/api/admin/comments");
    renderAdminComments();
  } catch (err) { showToast(err.message, "error"); }
}

function renderAdminComments() {
  const body = document.getElementById("adminCommentBody");
  const kw = (document.getElementById("adminCommentSearch").value || "").trim().toLowerCase();
  const list = adminComments.filter((c) =>
    c.content.toLowerCase().includes(kw) ||
    c.username.toLowerCase().includes(kw) ||
    (c.message_title || "").toLowerCase().includes(kw)
  );

  if (!list.length) {
    body.innerHTML = `<tr><td colspan="5" class="table-empty">${t("admin.noComments")}</td></tr>`;
    return;
  }

  body.innerHTML = list.map((c) => `
    <tr>
      <td><strong>${escapeHTML(c.username)}</strong>${c.is_anonymous ? `<span class="badge badge-anon">${t("admin.badgeAnonComment")}</span>` : ""}</td>
      <td>
        <div class="cell-content" title="${escapeHTML(c.content)}">${escapeHTML(c.content)}</div>
      </td>
      <td class="muted" title="${escapeHTML(c.message_title || "")}">${escapeHTML((c.message_title || "").slice(0, 24))}</td>
      <td class="muted">${formatTime(c.created_at)}</td>
      <td style="text-align:right">
        <div class="action-group" style="justify-content:flex-end">
          <button class="btn btn-danger btn-sm" onclick="adminDeleteComment(${c.id})">刪除</button>
        </div>
      </td>
    </tr>`).join("");
}

async function adminDeleteComment(id) {
  if (!confirm(t("admin.confirmDeleteComment"))) return;
  try {
    await api(`/api/admin/comments/${id}`, { method: "DELETE" });
    showToast(t("admin.commentDeleted"), "success");
    await Promise.all([loadAdminComments(), loadStats()]);
  } catch (err) { showToast(err.message, "error"); }
}

/* ---------- 用戶管理 ---------- */
async function loadAdminUsers() {
  try {
    adminUsers = await api("/api/admin/users");
    renderAdminUsers();
  } catch (err) { showToast(err.message, "error"); }
}

function renderAdminUsers() {
  const body = document.getElementById("adminUserBody");
  const kw = (document.getElementById("adminUserSearch").value || "").trim().toLowerCase();
  const list = adminUsers.filter((u) =>
    u.username.toLowerCase().includes(kw) || u.email.toLowerCase().includes(kw)
  );

  if (!list.length) {
    body.innerHTML = `<tr><td colspan="6" class="table-empty">${t("admin.noUsers")}</td></tr>`;
    return;
  }

  body.innerHTML = list.map((u) => {
    const isSelf = me && u.id === me.id;
    const roleBadge = u.role === "admin"
      ? `<span class="badge badge-admin">${t("admin.roleAdmin")}</span>`
      : `<span class="badge badge-user">${t("admin.roleUser")}</span>`;
    return `
      <tr>
        <td><strong>${escapeHTML(u.username)}</strong>${isSelf ? ` <span class="muted">${t("admin.self")}</span>` : ""}</td>
        <td class="muted">${escapeHTML(u.email)}</td>
        <td>${roleBadge}</td>
        <td>${u.message_count}</td>
        <td class="muted">${formatTime(u.created_at)}</td>
        <td style="text-align:right">
          <div class="action-group" style="justify-content:flex-end">
            <select class="select-role" onchange="changeRole(${u.id}, this.value)" ${isSelf ? "disabled" : ""}>
              <option value="user" ${u.role === "user" ? "selected" : ""}>${t("admin.roleUser")}</option>
              <option value="admin" ${u.role === "admin" ? "selected" : ""}>${t("admin.roleAdmin")}</option>
            </select>
            <button class="btn btn-danger btn-sm" onclick="adminDeleteUser(${u.id})" ${isSelf ? "disabled" : ""}>${t("comment.delete")}</button>
          </div>
        </td>
      </tr>`;
  }).join("");
}

async function changeRole(id, role) {
  try {
    await api(`/api/admin/users/${id}/role`, { method: "PUT", body: JSON.stringify({ role }) });
    showToast(t("admin.roleUpdated"), "success");
    await loadAdminUsers();
  } catch (err) {
    showToast(err.message, "error");
    await loadAdminUsers();
  }
}

async function adminDeleteUser(id) {
  if (!confirm(t("admin.confirmDeleteUser"))) return;
  try {
    await api(`/api/admin/users/${id}`, { method: "DELETE" });
    showToast(t("admin.userDeleted"), "success");
    await Promise.all([loadAdminUsers(), loadAdminMessages(), loadAdminComments(), loadStats()]);
  } catch (err) { showToast(err.message, "error"); }
}

/* ---------- 初始化 ---------- */
document.addEventListener("DOMContentLoaded", async () => {
  initI18n();
  document.addEventListener("languagechanged", () => {
    renderAdminMessages();
    renderAdminComments();
    renderAdminUsers();
  });
  try {
    const data = await api("/api/auth/me");
    if (!data.user || data.user.role !== "admin") {
      location.href = "/";
      return;
    }
    me = data.user;
    document.getElementById("adminName").textContent = me.username;
    document.getElementById("adminAvatar").textContent = me.username[0] || "A";
    await Promise.all([loadStats(), loadAdminMessages(), loadAdminComments(), loadAdminUsers()]);
  } catch (err) {
    showToast(err.message, "error");
  }
});
