"""
心聲角落 · 網頁留言板
Flask + SQLite 全端應用（用戶系統 + 留言板 + 管理員後台）
"""

import os
import secrets
import sqlite3
from datetime import datetime, timedelta
from functools import wraps

from flask import Flask, g, jsonify, render_template, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE = os.path.join(BASE_DIR, "guestbook.db")

# 從 .env 讀取機密設定（檔案不進版本控制）
_env_path = os.path.join(BASE_DIR, ".env")
if os.path.exists(_env_path):
    with open(_env_path, encoding="utf-8") as _f:
        for _line in _f:
            _line = _line.strip()
            if not _line or _line.startswith("#") or "=" not in _line:
                continue
            _key, _value = _line.split("=", 1)
            os.environ.setdefault(_key.strip(), _value.strip().strip('"').strip("'"))

app = Flask(__name__, template_folder="templates", static_folder="static")
app.secret_key = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=7)
app.config["MAX_CONTENT_LENGTH"] = 64 * 1024  # 64KB

ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "admin")
# 正式環境請在 .env 設定 ADMIN_PASSWORD；以下僅為本機開發用預設值
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "dev-only-password")


# ------------------------------ 資料庫 ------------------------------

def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DATABASE)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


@app.teardown_appcontext
def close_db(error=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    db = sqlite3.connect(DATABASE)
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
    db.execute("CREATE INDEX IF NOT EXISTS idx_comments_message ON comments(message_id)")
    cols = {row[1] for row in db.execute("PRAGMA table_info(messages)").fetchall()}
    if "is_anonymous" not in cols:
        db.execute("ALTER TABLE messages ADD COLUMN is_anonymous INTEGER NOT NULL DEFAULT 0")
    admin = db.execute("SELECT id FROM users WHERE username = ?", (ADMIN_USERNAME,)).fetchone()
    if not admin:
        db.execute(
            "INSERT INTO users (username, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
            (
                ADMIN_USERNAME,
                "admin@guestbook.local",
                generate_password_hash(ADMIN_PASSWORD),
                "admin",
                datetime.now().isoformat(),
            ),
        )
    db.commit()
    db.close()


def row_to_dict(row):
    return dict(row) if row is not None else None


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


# ------------------------------ 權限裝飾器 ------------------------------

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


# ------------------------------ 頁面路由 ------------------------------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/admin")
def admin_page():
    if session.get("role") != "admin":
        return render_template("index.html")
    return render_template("admin.html")


@app.route("/favicon.ico")
def favicon():
    return send_from_directory(os.path.join(BASE_DIR, "static"), "favicon.svg")


# ------------------------------ 用戶 API ------------------------------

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


# ------------------------------ 留言 API ------------------------------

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


# ------------------------------ 評論 API ------------------------------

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


# ------------------------------ 管理員 API ------------------------------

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


# ------------------------------ 啟動 ------------------------------

if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", "5000"))
    print("=" * 52)
    print("  心聲角落 · 留言板已啟動")
    print(f"  前台:http://localhost:{port}")
    print(f"  後台:http://localhost:{port}/admin")
    print(f"  管理員帳號: {ADMIN_USERNAME} / {ADMIN_PASSWORD}")
    print("=" * 52)
    app.run(host="0.0.0.0", port=port, debug=False)
