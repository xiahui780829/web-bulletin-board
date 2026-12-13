# 心聲角落 · 網頁留言板

一個使用 **Flask + SQLite** 打造的完整留言板，具備用戶系統與管理員後台。

## 功能

### 多語言
- 支援 **繁體中文 / 简体中文 / English**，導航列的語言切換器可即時切換，全站（含後台、彈窗、提示訊息）跟著更新
- 選擇會記錄在瀏覽器 `localStorage`，下次造訪自動沿用；首次造訪依瀏覽器語言自動判斷

### 前台
- 用戶註冊 / 登入 / 登出（密碼雜湊儲存，Session 驗證）
- **修改密碼**：登入後在導航列點「修改密碼」，需驗證目前密碼，新密碼兩次輸入需一致（6–128 字）
- 發布留言（標題 + 內容，字數限制）
- **匿名發布**：勾選後一般用戶只看到「匿名用戶」，管理員可在前台（标注「僅管理員可見」）與後台查到真實帳號
- 編輯 / 刪除自己的留言（匿名留言同樣可管理）
- **評論功能**：在留言卡片點「💬 評論」展開，可發表 / 編輯 / 刪除評論（上限 1000 字）
  - **匿名評論**：勾選後一般用戶只看到「匿名用戶」，管理員仍可查到真實帳號
- 留言搜尋、相對時間顯示
- 響應式設計，手機也能使用

### 後台（`/admin`）
- 統計儀表板（用戶數、留言數、評論數、今日新增、最新留言）
- 留言管理：搜尋、刪除任意留言
- 評論管理：搜尋、刪除任意評論
- 用戶管理：搜尋、調整角色（一般用戶／管理員）、刪除用戶（連同留言與評論）

## 啟動方式

```bash
cd guestbook
cp .env.example .env      # 並編輯 .env 填入管理員密碼與 SECRET_KEY
python3.11 app.py
```

然後開啟：

- 前台：<http://localhost:5000>
- 後台：<http://localhost:5000/admin>

### 管理員帳號

管理員密碼與 Session 金鑰由 `.env` 提供，**不會寫在程式碼裡，也不會進版本控制**。

| 環境變數 | 說明 |
| --- | --- |
| `ADMIN_USERNAME` | 管理員用戶名，預設 `admin` |
| `ADMIN_PASSWORD` | 管理員密碼，請自訂強密碼 |
| `SECRET_KEY` | Session 簽章金鑰，可用 `python3 -c "import secrets; print(secrets.token_hex(32))"` 產生 |

> 管理員帳號只在資料庫不存在時建立。若修改了 `ADMIN_PASSWORD`，請同步更新資料庫中該用戶的 `password_hash`。`.env` 與 `guestbook.db` 都已加入 `.gitignore`。
>
> 若管理員是透過前台「修改密碼」功能變更密碼，也請把新密碼同步寫回 `.env` 的 `ADMIN_PASSWORD`，以免未來重建資料庫時用回舊密碼。一般用戶改密碼則無此問題。

## 資料庫

首次啟動會自動建立 `guestbook.db`（SQLite），包含 `users`、`messages` 與 `comments` 三張表，並建立管理員帳號。既有資料庫會自動升級（新增缺少的欄位與資料表），不會遺失原有留言。刪除該檔案可重置整個網站資料。

## 環境需求

- Python 3.11+
- Flask 3.x、Werkzeug（皆已預裝）

---

## 部署到 Cloudflare Workers

> **想直接部署？** 請切換到本倉庫的 **`cloudflare` 分支**——該分支的根目錄就是改造完成的部署包（`wrangler.jsonc`、`pyproject.toml`、`src/worker.py`、`public/` 靜態資源、D1 `schema.sql`），可直接被 Workers Builds 連接部署，不必再設定子目錄。只要建立 D1、填入 `database_id`、設好 4 個綁定 / Secret 即可。以下為原理說明。
>
> 舊的 `cloudflare/` 子目錄仍保留在本分支供對照，但**建議以 `cloudflare` 分支為部署來源**。

Cloudflare 的 **Python Workers** 已正式支援 Flask（透過 WSGI 配接器），可以把這個留言板跑在全球邊緣節點。但 Workers 的執行環境與本機不同，**不能把上面的 `app.py` 原封不動部署**，需要兩個關鍵改造：

| 本機版 | Workers 版 | 原因 |
| --- | --- | --- |
| `sqlite3` + `guestbook.db` 檔案 | **D1 資料庫**（Cloudflare 的 serverless SQLite） | Workers 只有暫態記憶體檔案系統，isolate 重建資料就消失，且檔案不跨實例共享 |
| `render_template()` / `send_from_directory()` 讀templates | **Workers Static Assets** 提供前端 | 同上，模板與靜態檔要交給 Static Assets 處理 |
| `session`（Flask signed cookie） | 可沿用，但 `SECRET_KEY` 改用 Workers Secret | signed cookie 存在瀏覽器，不需伺服器狀態，可直接用 |
| `generate_password_hash`（Werkzeug 預設 scrypt） | 改用 **PBKDF2-HMAC-SHA256** | Pyodide 的 `hashlib` 不支援依賴 OpenSSL 的演算法（含 scrypt），需改用純 Python 可運作的 PBKDF2 |

> 以下步驟改自 [Cloudflare 官方 Flask 文件](https://developers.cloudflare.com/workers/languages/python/packages/flask/) 與 [D1 + Python Workers 範例](https://developers.cloudflare.com/d1/examples/query-d1-from-python-workers/)。官方另有一個可直接參考的 [`flask-todo` 完整範例](https://github.com/cloudflare/python-workers-examples/tree/main/flask-todo)，展示了 Flask + D1 + `run_sync` 的完整寫法，建議先跑通它再移植本專案。

### 1. 安裝工具

需要 [uv](https://docs.astral.sh/uv/) 與 Node.js，然後用 Cloudflare 帳號登入：

```bash
npx wrangler login
```

### 2. 建立 D1 資料庫

```bash
npx wrangler d1 create guestbook-db
```

指令會輸出一個 `database_id`，下一步會用到。接著建立資料表（把專案根目錄的 `schema.sql` 內容拿來執行）：

```bash
npx wrangler d1 execute guestbook-db --remote --file=./schema.sql
```

> `schema.sql` 就是本機 `init_db()` 裡的兩段 `CREATE TABLE`，加上 `is_anonymous` 欄位。管理員帳號可在本機產生 `password_hash` 後用 `INSERT` 寫入，或用下方的初始化邏輯。

### 3. 加入 Workers 設定檔

在專案根目錄新增 `wrangler.jsonc`（`database_id` 換成你自己的）：

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "heartvoice-guestbook",
  "main": "src/worker.py",
  // 設為部署當天的日期
  "compatibility_date": "2026-12-02",
  "compatibility_flags": ["python_workers"],

  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "guestbook-db",
      "database_id": "YOUR_DATABASE_ID"
    }
  ],

  "assets": {
    "directory": "./public/",
    "binding": "ASSETS",
    "run_worker_first": true
  }
}
```

### 4. 宣告依賴

新增 `pyproject.toml`：

```toml
[project]
name = "guestbook-worker"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = [
    "flask",
    "werkzeug",
]

[dependency-groups]
dev = [
    "workers-py",
    "workers-runtime-sdk",
]
```

### 5. 改造進入點

新增 `src/worker.py`。核心是把原本的 `sqlite3` 呼叫換成 D1 binding，並用 `run_sync` 把非同步的 D1 操作橋接回 Flask 的同步 handler：

```python
from flask import Flask, jsonify, request, session
from pyodide.ffi import run_sync
from workers import wsgi

app = Flask(__name__)
# SECRET_KEY 由 Workers Secret 提供，不要用寫死的值
app.secret_key = __import__("os").environ["SECRET_KEY"]

def db():
    return request.environ["workers.env"].DB

def all_rows(sql, params=()):
    stmt = db().prepare(sql)
    if params:
        stmt = stmt.bind(*params)
    return run_sync(stmt.all()).results

def one_row(sql, params=()):
    stmt = db().prepare(sql)
    if params:
        stmt = stmt.bind(*params)
    return run_sync(stmt.first())

def run(sql, params=()):
    stmt = db().prepare(sql)
    if params:
        stmt = stmt.bind(*params)
    return run_sync(stmt.run())

@app.get("/api/messages")
def list_messages():
    rows = all_rows(
        """SELECT m.id, m.title, m.content, m.created_at, m.updated_at,
                  u.id AS user_id, u.username, m.is_anonymous
           FROM messages m JOIN users u ON m.user_id = u.id
           ORDER BY m.created_at DESC"""
    )
    # 匿名與權限過濾的邏輯與本機版相同，可直接沿用
    ...
    return jsonify(result)

# 其餘註冊 / 登入 / 留言 / 後台 API 比照上面的方式改寫：
#   db.execute(...).fetchall()       -> all_rows(...)
#   db.execute(...).fetchone()       -> one_row(...)
#   db.execute(...) + db.commit()    -> run(...)
# D1 的 write 是立即生效的，不需要 commit()。

@app.get("/")
@app.get("/<path:path>")
def frontend(path=""):
    # 前端交給 Static Assets，API 路由優先由上面的 Flask 處理
    from flask import Response
    assets = request.environ["workers.env"].ASSETS
    asset_response = run_sync(assets.fetch(f"https://assets.local/{path or 'index.html'}"))
    body = run_sync(asset_response.bytes())
    return Response(body, status=asset_response.status, headers=asset_response.headers)

Default = wsgi.entrypoint(app)
```

> 注意：D1 不支援外鍵的 `ON DELETE CASCADE`，刪除用戶時要像本機版一樣手動 `DELETE FROM messages WHERE user_id = ?`。

### 6. 放置前端靜態檔

把 `templates/` 與 `static/` 的內容搬到 `public/`，並把 HTML 裡的模板語法（本專案沒有用到 Jinja 變數）直接當成靜態頁。API 路徑用相對路徑 `/api/...`，可無縫配合。

### 7. 設定機密並部署

```bash
# SECRET_KEY 用 Workers Secret，不要進版本控制
python3 -c "import secrets; print(secrets.token_hex(32))" | npx wrangler secret put SECRET_KEY

uv run pywrangler dev     # 本機模擬 Workers 環境測試
uv run pywrangler deploy  # 部署到 Cloudflare
```

部署完成後會得到 `https://<worker-name>.<subdomain>.workers.dev` 網址。

### 限制提醒

- **D1 寫入延遲**：D1 是單一寫入者架構，高併發寫入不適合；一般留言板流量沒問題。
- **免費額度**：每天 10 萬次請求、單次請求 10 ms CPU 時間、128 MB 記憶體；後台的統計查詢資料量大時要注意 CPU 時間。
- **首次冷啟動**：Python Workers 啟動約 1 秒，首次請求會較慢。
- **管理員初始化**：Workers 上沒有 `if __name__ == "__main__"` 的啟動流程，請改用 `wrangler d1 execute` 手動插入管理員，或寫一個一次性初始化 endpoint 並用完即移除。
