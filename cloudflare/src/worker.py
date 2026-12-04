"""
心聲角落 · 留言板 — Cloudflare Workers 版本
Flask (WSGI) + D1 + Workers Static Assets

與本機版的差異：
  1. SQLite 檔案 -> D1 binding（透過 run_sync 橋接非同步呼叫）
  2. render_template -> Static Assets binding (ASSETS)
  3. Werkzeug 預設 scrypt 在 Pyodide 不可用 -> 改用 PBKDF2-HMAC-SHA256
  4. Session 仍使用 Flask 簽章 Cookie（無伺服器狀態，可用），金鑰由 SECRET_KEY 提供

需要設定的綁定請見同目錄 README.md。
"""

import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta
from functools import wraps

from flask import Flask, Response, jsonify, request, session
from flask.sessions import SecureCookieSessionInterface
from itsdangerous import URLSafeTimedSerializer
from pyodide.ffi import run_sync
from workers import wsgi

# ---------------------------------------------------------------- 設定

app = Flask(__name__, static_folder=None)
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=7)
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024  # 64KB
app.json.sort_keys = False

# ---------------------------------------------------------------- 機密 / 環境變數


def _worker_env():
    """取得 Workers bindings（在 WSGI 中由 request.environ 提供）。"""
    try:
        return request.environ.get("workers.env")
    except Exception:
        return None


def _config(key, default=""):
    """優先讀 Workers binding（含 Secret），其次讀 os.environ。"""
    env = _worker_env()
    value = None
    if env is not None:
        try:
            value = getattr(env, key, None)
        except Exception:
            value = None
    if value is None:
        value = os.environ.get(key)
    return value or default


def _secret_key():
    return _config("SECRET_KEY", "") or ""


class EnvSessionInterface(SecureCookieSessionInterface):
    """在開/存 session 時才向 Workers 環境取金鑰，避免模組載入時拿不到 binding。"""

    def get_signing_serializer(self, app_obj):
        secret = _secret_key()
        if not secret:
            return None
        signer_kwargs = dict(key_derivation="hmac", digest_method=hashlib.sha1)
        return URLSafeTimedSerializer(
            secret,
            salt=self.salt,
            serializer=self.serializer,
            signer_kwargs=signer_kwargs,
        )


app.session_interface = EnvSessionInterface()
# 僅作為避免 None 的佔位值；實際簽章由 EnvSessionInterface 即時向 Workers 環境取 SECRET_KEY。
app.secret_key = os.environ.get("SECRET_KEY") or "worker-bootstrap-secret"

# ---------------------------------------------------------------- 密碼雜湊
# Pyodide 的 hashlib 不支援 OpenSSL 演算法（scrypt 不可用）。
# 使用純 Python HMAC-SHA256 的 PBKDF2，格式與 Werkzeug pbkdf2:sha256 相容。

try:
    hashlib.pbkdf2_hmac("sha256", b"probe", b"salt", 1)
    _NATIVE_PBKDF2 = True
    _ITERATIONS = 100_000
except Exception:
    _NATIVE_PBKDF2 = False
    _ITERATIONS = 8_000  # 純 Python 備援，迭代次數降低以免 WASM 過慢


def _pbkdf2(password: bytes, salt: bytes, iterations: int, dklen: int = 32) -> bytes:
    if _NATIVE_PBKDF2:
        return hashlib.pbkdf2_hmac("sha256", password, salt, iterations, dklen)
    dklen = dklen or hashlib.sha256().digest_size
    hlen = hashlib.sha256().digest_size
    blocks = (dklen + hlen - 1) // hlen
    out = bytearray()
    for i in range(1, blocks + 1):
        u = hmac.new(password, salt + i.to_bytes(4, "big"), hashlib.sha256).digest()
        block = bytearray(u)
        for _ in range(iterations - 1):
            u = hmac.new(password, u, hashlib.sha256).digest()
            for j in range(hlen):
                block[j] ^= u[j]
        out.extend(block)
    return bytes(out[:dklen])


def generate_password_hash(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = _pbkdf2(password.encode("utf-8"), bytes.fromhex(salt), _ITERATIONS).hex()
    return f"pbkdf2:sha256:{_ITERATIONS}${salt}${digest}"


def check_password_hash(stored: str, password: str) -> bool:
    try:
        method, salt_hex, digest_hex = stored.split("$", 2)
        _algo, _hash_name, iterations = method.split(":")
        candidate = _pbkdf2(
            password.encode("utf-8"),
            bytes.fromhex(salt_hex),
            int(iterations),
            len(bytes.fromhex(digest_hex)),
        ).hex()
        return hmac.compare_digest(candidate, digest_hex)
    except Exception:
        return False


# ---------------------------------------------------------------- D1 相容層
# 讓 API 程式碼維持與本機版相同的 db.execute(...).fetchone()/fetchall() 寫法。


def _to_dict(row):
    if row is None:
        return None
    if isinstance(row, dict):
        return row
    try:
        converted = row.to_py()
        if isinstance(converted, dict):
            return converted
    except Exception:
        pass
    try:
        return dict(row)
    except Exception:
        return row


class D1Cursor:
    def __init__(self, rows, lastrowid=None):
        self._rows = [_to_dict(r) for r in rows]
        self.lastrowid = lastrowid

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return self._rows


class D1Adapter:
    def __init__(self, binding):
        self.binding = binding

    def execute(self, sql, params=()):
        stmt = self.binding.prepare(sql)
        if params:
            stmt = stmt.bind(*params)
        upper = sql.lstrip().upper()
        if upper.startswith("SELECT") or upper.startswith("PRAGMA") or "RETURNING" in upper:
            result = run_sync(stmt.all())
            return D1Cursor(result.results)
        result = run_sync(stmt.run())
        last_id = None
        try:
            last_id = result.meta.last_row_id
        except Exception:
            pass
        return D1Cursor([], lastrowid=last_id)

    def commit(self):
        # D1 為自動提交，無需額外處理
        return None


_db_ready = False


def get_db():
    global _db_ready
    env = _worker_env()
    if env is None:
        raise RuntimeError("找不到 workers.env binding")
    db = D1Adapter(env.DB)
    if not _db_ready:
        _ensure_schema(db, env)
        _db_ready = True
    return db


def _ensure_schema(db, env):
    """首次請求時建立資料表與管理員帳號（也可事先用 wrangler d1 execute 匯入 schema.sql）。"""
    # 需在 request context 內即時讀取 Workers binding（模組載入時拿不到 env）
    admin_username = _config("ADMIN_USERNAME", "admin")
    db.execute(
        """CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user',
            created_at TEXT NOT NULL
        )"""
    )
    db.execute(
        """CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            is_anonymous INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )"""
    )
    db.execute(
        """CREATE TABLE IF NOT EXISTS comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            message_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            content TEXT NOT NULL,
            is_anonymous INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )"""
    )
    admin = db.execute(
        "SELECT id FROM users WHERE username = ?", (admin_username,)
    ).fetchone()
    if not admin:
        password = _config("ADMIN_PASSWORD", "")
        if not password:
            raise RuntimeError("尚未設定 ADMIN_PASSWORD Secret，無法建立管理員帳號")
        db.execute(
            "INSERT INTO users (username, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
            (
                admin_username,
                "admin@guestbook.local",
                generate_password_hash(password),
                "admin",
                datetime.now().isoformat(),
            ),
        )
    db.commit()


def row_to_dict(row):
    return _to_dict(row)


def comments_for_message(db, message_id, uid, is_admin):
    """取得留言的評論，並套用與留言相同的匿名可見性規則。"""
    rows = db.execute(
        """SELECT c.id, c.message_id, c.content, c.created_at, c.updated_at,
                  c.is_anonymous, u.id AS user_id, u.username
           FROM comments c JOIN users u ON c.user_id = u.id
           WHERE c.message_id = ?
           ORDER BY c.created_at ASC""",
        (message_id,),
    ).fetchall()
    result = []
    for r in rows:
        item = row_to_dict(r)
        item["is_mine"] = r["user_id"] == uid
        if item["is_anonymous"]:
            item["username"] = "匿名用戶"
            item["user_id"] = None
            if is_admin:
                item["real_username"] = r["username"]
                item["real_user_id"] = r["user_id"]
        result.append(item)
    return result


# ---------------------------------------------------------------- 權限裝飾器


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"error": "請先登入"}), 401
        return view(*args, **kwargs)

    return wrapped


def admin_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"error": "請先登入"}), 401
        if session.get("role") != "admin":
            return jsonify({"error": "無權限執行此操作"}), 403
        return view(*args, **kwargs)

    return wrapped


# ---------------------------------------------------------------- 靜態檔案


def _serve_asset(path):
    env = _worker_env()
    assets = env.ASSETS
    response = run_sync(assets.fetch(f"https://assets.local/{path}"))
    body = run_sync(response.bytes())
    # 官方範例直接轉傳 headers；轉成 dict 以相容 Flask Response
    headers = dict(response.headers) if hasattr(response.headers, "items") else response.headers
    return Response(body, status=response.status, headers=headers)


@app.route("/")
def index():
    return _serve_asset("index.html")


@app.route("/admin")
def admin_page():
    if session.get("role") != "admin":
        return _serve_asset("index.html")
    return _serve_asset("admin.html")


@app.route("/favicon.ico")
def favicon():
    return _serve_asset("static/favicon.svg")


@app.route("/static/<path:filename>")
def static_files(filename):
    return _serve_asset(f"static/{filename}")


# ---------------------------------------------------------------- 用戶 API


@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    email = str(data.get("email", "")).strip()
    password = str(data.get("password", ""))

    if not (2 <= len(username) <= 30):
        return jsonify({"error": "用戶名長度需為 2–30 個字"}), 400
    if "@" not in email or len(email) > 120:
        return jsonify({"error": "請輸入有效的電子郵件"}), 400
    if len(password) < 6 or len(password) > 128:
        return jsonify({"error": "密碼長度需為 6–128 個字"}), 400

    db = get_db()
    if db.execute("SELECT 1 FROM users WHERE username = ?", (username,)).fetchone():
        return jsonify({"error": "此用戶名已被使用"}), 409
    if db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        return jsonify({"error": "此電子郵件已被使用"}), 409

    db.execute(
        "INSERT INTO users (username, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
        (username, email, generate_password_hash(password), "user", datetime.now().isoformat()),
    )
    db.commit()
    return jsonify({"message": "註冊成功，請登入"}), 201


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))

    db = get_db()
    user = db.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "用戶名或密碼錯誤"}), 401

    session.permanent = True
    session["user_id"] = user["id"]
    session["username"] = user["username"]
    session["role"] = user["role"]
    return jsonify(
        {
            "message": "登入成功",
            "user": {"id": user["id"], "username": user["username"], "role": user["role"]},
        }
    )


@app.route("/api/auth/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "已登出"})


@app.route("/api/auth/change-password", methods=["POST"])
@login_required
def change_password():
    data = request.get_json(silent=True) or {}
    old_password = str(data.get("old_password", ""))
    new_password = str(data.get("new_password", ""))
    confirm_password = str(data.get("confirm_password", ""))

    if not old_password:
        return jsonify({"error": "請輸入目前密碼"}), 400
    if new_password != confirm_password:
        return jsonify({"error": "兩次輸入的新密碼不一致"}), 400
    if len(new_password) < 6 or len(new_password) > 128:
        return jsonify({"error": "新密碼長度需為 6–128 個字"}), 400

    db = get_db()
    user = db.execute(
        "SELECT password_hash FROM users WHERE id = ?", (session["user_id"],)
    ).fetchone()
    if not user or not check_password_hash(user["password_hash"], old_password):
        return jsonify({"error": "目前密碼不正確"}), 401

    db.execute(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        (generate_password_hash(new_password), session["user_id"]),
    )
    db.commit()
    return jsonify({"message": "密碼已更新，請使用新密碼登入"})


@app.route("/api/auth/me")
def me():
    if "user_id" not in session:
        return jsonify({"user": None})
    return jsonify(
        {
            "user": {
                "id": session["user_id"],
                "username": session["username"],
                "role": session["role"],
            }
        }
    )


# ---------------------------------------------------------------- 留言 API


@app.route("/api/messages", methods=["GET"])
def list_messages():
    db = get_db()
    rows = db.execute(
        """SELECT m.id, m.title, m.content, m.created_at, m.updated_at,
                  u.id AS user_id, u.username, m.is_anonymous
           FROM messages m JOIN users u ON m.user_id = u.id
           ORDER BY m.created_at DESC"""
    ).fetchall()
    is_admin = session.get("role") == "admin"
    uid = session.get("user_id")
    result = []
    for r in rows:
        item = row_to_dict(r)
        item["is_mine"] = r["user_id"] == uid
        if item["is_anonymous"]:
            item["username"] = "匿名用戶"
            item["user_id"] = None
            if is_admin:
                item["real_username"] = r["username"]
                item["real_user_id"] = r["user_id"]
        item["comments"] = comments_for_message(db, r["id"], uid, is_admin)
        item["comment_count"] = len(item["comments"])
        result.append(item)
    return jsonify(result)


@app.route("/api/messages", methods=["POST"])
@login_required
def create_message():
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    content = str(data.get("content", "")).strip()

    if not title or not content:
        return jsonify({"error": "標題與內容不能為空"}), 400
    if len(title) > 100 or len(content) > 2000:
        return jsonify({"error": "標題或內容過長"}), 400

    anonymous = 1 if data.get("is_anonymous") else 0
    now = datetime.now().isoformat()
    db = get_db()
    cur = db.execute(
        "INSERT INTO messages (user_id, title, content, is_anonymous, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        (session["user_id"], title, content, anonymous, now, now),
    )
    db.commit()
    return jsonify({"message": "留言成功", "id": cur.lastrowid}), 201


@app.route("/api/messages/<int:message_id>", methods=["PUT"])
@login_required
def update_message(message_id):
    data = request.get_json(silent=True) or {}
    title = str(data.get("title", "")).strip()
    content = str(data.get("content", "")).strip()

    if not title or not content:
        return jsonify({"error": "標題與內容不能為空"}), 400
    if len(title) > 100 or len(content) > 2000:
        return jsonify({"error": "標題或內容過長"}), 400

    db = get_db()
    row = db.execute("SELECT user_id FROM messages WHERE id = ?", (message_id,)).fetchone()
    if not row:
        return jsonify({"error": "留言不存在"}), 404
    if row["user_id"] != session["user_id"] and session.get("role") != "admin":
        return jsonify({"error": "只能編輯自己的留言"}), 403

    db.execute(
        "UPDATE messages SET title = ?, content = ?, updated_at = ? WHERE id = ?",
        (title, content, datetime.now().isoformat(), message_id),
    )
    db.commit()
    return jsonify({"message": "更新成功"})


@app.route("/api/messages/<int:message_id>", methods=["DELETE"])
@login_required
def delete_message(message_id):
    db = get_db()
    row = db.execute("SELECT user_id FROM messages WHERE id = ?", (message_id,)).fetchone()
    if not row:
        return jsonify({"error": "留言不存在"}), 404
    if row["user_id"] != session["user_id"] and session.get("role") != "admin":
        return jsonify({"error": "只能刪除自己的留言"}), 403

    db.execute("DELETE FROM messages WHERE id = ?", (message_id,))
    db.commit()
    return jsonify({"message": "已刪除"})


# ---------------------------------------------------------------- 評論 API


@app.route("/api/messages/<int:message_id>/comments", methods=["POST"])
@login_required
def create_comment(message_id):
    data = request.get_json(silent=True) or {}
    content = str(data.get("content", "")).strip()
    if not content:
        return jsonify({"error": "評論內容不能為空"}), 400
    if len(content) > 1000:
        return jsonify({"error": "評論內容過長（上限 1000 字）"}), 400

    db = get_db()
    if not db.execute("SELECT 1 FROM messages WHERE id = ?", (message_id,)).fetchone():
        return jsonify({"error": "留言不存在"}), 404

    anonymous = 1 if data.get("is_anonymous") else 0
    now = datetime.now().isoformat()
    cur = db.execute(
        """INSERT INTO comments (message_id, user_id, content, is_anonymous, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (message_id, session["user_id"], content, anonymous, now, now),
    )
    db.commit()
    return jsonify({"message": "評論成功", "id": cur.lastrowid}), 201


@app.route("/api/comments/<int:comment_id>", methods=["PUT"])
@login_required
def update_comment(comment_id):
    data = request.get_json(silent=True) or {}
    content = str(data.get("content", "")).strip()
    if not content:
        return jsonify({"error": "評論內容不能為空"}), 400
    if len(content) > 1000:
        return jsonify({"error": "評論內容過長（上限 1000 字）"}), 400

    db = get_db()
    row = db.execute("SELECT user_id FROM comments WHERE id = ?", (comment_id,)).fetchone()
    if not row:
        return jsonify({"error": "評論不存在"}), 404
    if row["user_id"] != session["user_id"] and session.get("role") != "admin":
        return jsonify({"error": "只能編輯自己的評論"}), 403

    db.execute(
        "UPDATE comments SET content = ?, updated_at = ? WHERE id = ?",
        (content, datetime.now().isoformat(), comment_id),
    )
    db.commit()
    return jsonify({"message": "評論已更新"})


@app.route("/api/comments/<int:comment_id>", methods=["DELETE"])
@login_required
def delete_comment(comment_id):
    db = get_db()
    row = db.execute("SELECT user_id FROM comments WHERE id = ?", (comment_id,)).fetchone()
    if not row:
        return jsonify({"error": "評論不存在"}), 404
    if row["user_id"] != session["user_id"] and session.get("role") != "admin":
        return jsonify({"error": "只能刪除自己的評論"}), 403

    db.execute("DELETE FROM comments WHERE id = ?", (comment_id,))
    db.commit()
    return jsonify({"message": "評論已刪除"})


# ---------------------------------------------------------------- 管理員 API


@app.route("/api/admin/stats")
@admin_required
def admin_stats():
    db = get_db()
    total_users = db.execute("SELECT COUNT(*) AS n FROM users").fetchone()["n"]
    total_messages = db.execute("SELECT COUNT(*) AS n FROM messages").fetchone()["n"]
    total_comments = db.execute("SELECT COUNT(*) AS n FROM comments").fetchone()["n"]
    today = datetime.now().date().isoformat()
    today_messages = db.execute(
        "SELECT COUNT(*) AS n FROM messages WHERE substr(created_at, 1, 10) = ?", (today,)
    ).fetchone()["n"]
    latest = db.execute(
        """SELECT u.username, m.created_at
           FROM messages m JOIN users u ON m.user_id = u.id
           ORDER BY m.created_at DESC LIMIT 1"""
    ).fetchone()
    return jsonify(
        {
            "total_users": total_users,
            "total_messages": total_messages,
            "total_comments": total_comments,
            "today_messages": today_messages,
            "latest_message": row_to_dict(latest),
        }
    )


@app.route("/api/admin/messages")
@admin_required
def admin_messages():
    db = get_db()
    rows = db.execute(
        """SELECT m.id, m.title, m.content, m.created_at, m.updated_at,
                  u.id AS user_id, u.username, m.is_anonymous
           FROM messages m JOIN users u ON m.user_id = u.id
           ORDER BY m.created_at DESC"""
    ).fetchall()
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/admin/messages/<int:message_id>", methods=["DELETE"])
@admin_required
def admin_delete_message(message_id):
    db = get_db()
    if not db.execute("SELECT 1 FROM messages WHERE id = ?", (message_id,)).fetchone():
        return jsonify({"error": "留言不存在"}), 404
    db.execute("DELETE FROM messages WHERE id = ?", (message_id,))
    db.commit()
    return jsonify({"message": "留言已刪除"})


@app.route("/api/admin/comments")
@admin_required
def admin_comments():
    db = get_db()
    rows = db.execute(
        """SELECT c.id, c.message_id, c.content, c.created_at, c.updated_at,
                  c.is_anonymous, u.id AS user_id, u.username,
                  m.title AS message_title
           FROM comments c
           JOIN users u ON c.user_id = u.id
           JOIN messages m ON c.message_id = m.id
           ORDER BY c.created_at DESC"""
    ).fetchall()
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/admin/comments/<int:comment_id>", methods=["DELETE"])
@admin_required
def admin_delete_comment(comment_id):
    db = get_db()
    if not db.execute("SELECT 1 FROM comments WHERE id = ?", (comment_id,)).fetchone():
        return jsonify({"error": "評論不存在"}), 404
    db.execute("DELETE FROM comments WHERE id = ?", (comment_id,))
    db.commit()
    return jsonify({"message": "評論已刪除"})


@app.route("/api/admin/users")
@admin_required
def admin_users():
    db = get_db()
    rows = db.execute(
        """SELECT u.id, u.username, u.email, u.role, u.created_at,
                  (SELECT COUNT(*) FROM messages m WHERE m.user_id = u.id) AS message_count
           FROM users u ORDER BY u.created_at DESC"""
    ).fetchall()
    return jsonify([row_to_dict(r) for r in rows])


@app.route("/api/admin/users/<int:user_id>/role", methods=["PUT"])
@admin_required
def admin_set_role(user_id):
    data = request.get_json(silent=True) or {}
    role = data.get("role")
    if role not in ("user", "admin"):
        return jsonify({"error": "角色值無效"}), 400
    if user_id == session["user_id"]:
        return jsonify({"error": "不能變更自己的角色"}), 400

    db = get_db()
    if not db.execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone():
        return jsonify({"error": "用戶不存在"}), 404
    db.execute("UPDATE users SET role = ? WHERE id = ?", (role, user_id))
    db.commit()
    return jsonify({"message": "角色已更新"})


@app.route("/api/admin/users/<int:user_id>", methods=["DELETE"])
@admin_required
def admin_delete_user(user_id):
    if user_id == session["user_id"]:
        return jsonify({"error": "不能刪除自己"}), 400
    db = get_db()
    if not db.execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone():
        return jsonify({"error": "用戶不存在"}), 404
    db.execute("DELETE FROM messages WHERE user_id = ?", (user_id,))
    db.execute("DELETE FROM users WHERE id = ?", (user_id,))
    db.commit()
    return jsonify({"message": "用戶及其留言已刪除"})


# ---------------------------------------------------------------- catch-all
@app.route("/<path:path>")
def catch_all(path):
    # API 路徑不存在時回 JSON 404，其餘交給前端
    if path.startswith("api/"):
        return jsonify({"error": "找不到此 API"}), 404
    return _serve_asset("index.html")


Default = wsgi.entrypoint(app)
