/* ============ 心聲角落 · 後台管理邏輯 ============ */

let adminMessages = [];
let adminUsers = [];
let me = null;

/* ---------- 工具函式 ---------- */
async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let data = {};
  try { data = await res.json(); } catch (e) { /* 忽略 */ }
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
  return d.toLocaleString("zh-TW", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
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
  const idx = name === "messages" ? 0 : 1;
  document.querySelectorAll(".tab")[idx].classList.add("active");
  document.getElementById("panel" + (name === "messages" ? "Messages" : "Users")).classList.add("active");
}

/* ---------- 統計 ---------- */
async function loadStats() {
  try {
    const s = await api("/api/admin/stats");
    document.getElementById("statUsers").textContent = s.total_users;
    document.getElementById("statMessages").textContent = s.total_messages;
    document.getElementById("statToday").textContent = s.today_messages;
    document.getElementById("statLatest").textContent = s.latest_message
      ? formatTime(s.latest_message.created_at)
      : "尚無";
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
    body.innerHTML = '<tr><td colspan="4" class="table-empty">沒有符合的留言</td></tr>';
    return;
  }

  body.innerHTML = list.map((m) => `
    <tr>
      <td>
        <strong>${escapeHTML(m.username)}</strong>
        ${m.is_anonymous ? '<span class="badge badge-anon">匿名發布</span>' : ""}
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
  if (!confirm("確定刪除這則留言？")) return;
  try {
    await api(`/api/admin/messages/${id}`, { method: "DELETE" });
    showToast("留言已刪除", "success");
    await Promise.all([loadAdminMessages(), loadStats()]);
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
    body.innerHTML = '<tr><td colspan="6" class="table-empty">沒有符合的用戶</td></tr>';
    return;
  }

  body.innerHTML = list.map((u) => {
    const isSelf = me && u.id === me.id;
    const roleBadge = u.role === "admin"
      ? '<span class="badge badge-admin">管理員</span>'
      : '<span class="badge badge-user">一般用戶</span>';
    return `
      <tr>
        <td><strong>${escapeHTML(u.username)}</strong>${isSelf ? ' <span class="muted">(我)</span>' : ""}</td>
        <td class="muted">${escapeHTML(u.email)}</td>
        <td>${roleBadge}</td>
        <td>${u.message_count}</td>
        <td class="muted">${formatTime(u.created_at)}</td>
        <td style="text-align:right">
          <div class="action-group" style="justify-content:flex-end">
            <select class="select-role" onchange="changeRole(${u.id}, this.value)" ${isSelf ? "disabled" : ""}>
              <option value="user" ${u.role === "user" ? "selected" : ""}>一般用戶</option>
              <option value="admin" ${u.role === "admin" ? "selected" : ""}>管理員</option>
            </select>
            <button class="btn btn-danger btn-sm" onclick="adminDeleteUser(${u.id})" ${isSelf ? "disabled" : ""}>刪除</button>
          </div>
        </td>
      </tr>`;
  }).join("");
}

async function changeRole(id, role) {
  try {
    await api(`/api/admin/users/${id}/role`, { method: "PUT", body: JSON.stringify({ role }) });
    showToast("角色已更新", "success");
    await loadAdminUsers();
  } catch (err) {
    showToast(err.message, "error");
    await loadAdminUsers();
  }
}

async function adminDeleteUser(id) {
  if (!confirm("確定刪除該用戶？其所有留言也將一併刪除，且無法復原。")) return;
  try {
    await api(`/api/admin/users/${id}`, { method: "DELETE" });
    showToast("用戶已刪除", "success");
    await Promise.all([loadAdminUsers(), loadAdminMessages(), loadStats()]);
  } catch (err) { showToast(err.message, "error"); }
}

/* ---------- 初始化 ---------- */
document.addEventListener("DOMContentLoaded", async () => {
  try {
    const data = await api("/api/auth/me");
    if (!data.user || data.user.role !== "admin") {
      location.href = "/";
      return;
    }
    me = data.user;
    document.getElementById("adminName").textContent = me.username;
    document.getElementById("adminAvatar").textContent = me.username[0] || "A";
    await Promise.all([loadStats(), loadAdminMessages(), loadAdminUsers()]);
  } catch (err) {
    showToast(err.message, "error");
  }
});
