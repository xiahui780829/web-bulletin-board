# 部署到 Cloudflare Workers

> 📦 **你在 `cloudflare` 分支**：本分支的根目錄就是一個**可以直接上傳 / 部署**的 Cloudflare Python Workers 專案；在 Workers Builds 連接本分支時，**Root directory 請留空（或填 `.`）**。若你在 `master` 分支，請改用子目錄 `cloudflare/`。

這個專案已針對 Workers 環境改造完成：

| 項目 | 本機版 | Workers 版 |
| --- | --- | --- |
| 資料庫 | SQLite 檔案 `guestbook.db` | D1（binding 名稱 `DB`） |
| 頁面 | `render_template()` | Workers Static Assets（binding 名稱 `ASSETS`） |
| 密碼雜湊 | Werkzeug scrypt | PBKDF2-HMAC-SHA256（scrypt 在 Pyodide 不可用） |
| Session | Flask 簽章 Cookie | 同上，金鑰由 `SECRET_KEY` Secret 提供 |
| 機密 | `.env` 檔案 | Workers Secrets |

> Flask 的 session 存在客戶端 signed cookie，伺服器無狀態，因此在 Workers 上可正常使用，這點與先前的判斷不同。

---

## 用 GitHub 自動部署（Workers Builds）— 常見錯誤提醒

如果你是從 **Workers & Pages → 選取既有 Worker → 設定 → Builds → 連接 GitHub 儲存庫** 的方式部署（就像截圖的 build log），後台設定要注意：

| 設定項 | 應填值 | 說明 |
| --- | --- | --- |
| **Git branch（分支）** | `cloudflare` | 請選擇本分支，根目錄即部署包 |
| **Root directory（根目錄）** | 留空 / `.` | `cloudflare` 分支的根目錄就是部署包；若連的是 `master` 分支才需填 `cloudflare` |
| **Build command** | `npm run build` | 保留預設即可。本目錄已附 `package.json`，build 是 no-op，不會再出現 `ENOENT: package.json` 錯誤 |
| **Deploy command** | `npm run deploy` | ⚠️ **關鍵，必須改**：`package.json` 的 `deploy` script 是 `uv run pywrangler deploy`。**千萬不要用預設的 `npx wrangler deploy`**——它不會打包 Python 依賴，部署時會報 `ModuleNotFoundError: No module named 'flask'`（正是本次錯誤） |
| **Worker 名稱** | `web-bulletin-board` | 必須與後台完全一致（見下） |

> ⚠️ **名稱一致性**：後台的 Worker 名稱與 `wrangler.jsonc` 的 `name` 欄位必須完全相同，否則 build 會失敗。本部署包已設為 `web-bulletin-board`。若你的 Worker 叫別的名字，請修改 `wrangler.jsonc` 的 `name` 來配合。

> 為什麼需要 `package.json`？Workers Builds 的 build 階段跑的是 `npm run build`（Node 工具鏈），即使 Python Worker 本質上不需要 npm 建置。沒有 `package.json` 就會報 `ENOENT`；有它但 build script 是 no-op 即可順利通過。
>
> 關鍵 difference：Python 依賴**不是**由 build 階段自動安裝，而是由 **deploy 階段的 `pywrangler deploy`** 打包進 Worker。所以 Deploy command 一定要用 `npm run deploy`（內部呼叫 `uv run pywrangler deploy`）。

### 报错 `ModuleNotFoundError: No module named 'flask'` 怎麼辦

這表示 Deploy command 用了預設的 `npx wrangler deploy`，它只會上傳 `worker.py`，**不會**把 `pyproject.toml` 宣告的 Python 依賴（flask 等）打包進 bundle。Pyodide 載入 `worker.py` 时 `from flask import ...` 就失敗。

**本分支已內建保險**：`python_modules/` 目錄已預先 vendor 好 flask、werkzeug、jinja2 等依賴並提交進版本控制。即使 Deploy command 忘了改，wrangler 也會把這個目錄一起打包，flask 依然可用。若你更新了 `pyproject.toml` 的依賴，請执行 `uv run pywrangler sync` 重新產生 `python_modules/` 並提交。

不過**仍強烈建議**把後台的 Deploy command 改成正確值（讓依賴能隨程式碼自動更新）：到 **Workers & Pages → 你的 Worker → 設定 → Build → Deploy command**，改成：

```
npm run deploy
```

（`package.json` 已定義 `deploy = uv run pywrangler deploy`，它會先自動 vendor 依賴再部署。）

> 若你更傾向直接寫完整指令，Deploy command 也可以填 `uv run pywrangler deploy`，效果相同。

---

## 你需要添加的綁定（重點）

部署前請確認以下 **4 個綁定 / 設定**，其中前 3 個是必須的：

| 類型 | 名稱 | 來源 | 是否必須 | 說明 |
| --- | --- | --- | --- | --- |
| D1 資料庫 | `DB` | `wrangler.jsonc` 的 `d1_databases` | ✅ 必須 | 存放用戶與留言；`binding` 必須是 `DB` |
| Static Assets | `ASSETS` | `wrangler.jsonc` 的 `assets` | ✅ 必須 | 提供 HTML/CSS/JS；`binding` 必須是 `ASSETS` |
| Secret | `SECRET_KEY` | `wrangler secret put SECRET_KEY` | ✅ 必須 | 簽章 session cookie |
| Secret | `ADMIN_PASSWORD` | `wrangler secret put ADMIN_PASSWORD` | ✅ 必須 | 首次啟動建立管理員用 |
| 環境變數 | `ADMIN_USERNAME` | `wrangler.jsonc` 的 `vars` | 選填 | 管理員帳號，預設 `admin` |

> 在 Cloudflare 後台可以查看的路徑：**Workers & Pages → 你的 Worker → 設定 → 綁定**，會看到 D1 資料庫與 Static Assets；Secrets 則顯示在「環境變數」區塊（值不會明文顯示）。

---

## 部署步驟

### 1. 安裝工具

需要 [Node.js](https://nodejs.org/) 與 [uv](https://docs.astral.sh/uv/)：

```bash
npx wrangler login
```

### 2. 建立 D1 資料庫

```bash
npx wrangler d1 create guestbook-db
```

輸出會有一段 `d1_databases` 設定，把裡面的 `database_id` 複製到本目錄 `wrangler.jsonc` 中，取代 `REPLACE_WITH_YOUR_D1_DATABASE_ID`。

資料表會由程式在首次請求時自動建立。若想事先初始化：

```bash
npx wrangler d1 execute guestbook-db --remote --file=schema.sql
```

### 3. 產生一組 Session 金鑰

```bash
python3.11 -c "import secrets; print(secrets.token_hex(32))"
```

### 4. 設定 Secrets（兩條都要執行）

```bash
npx wrangler secret put SECRET_KEY
# 貼上上一步產生的 64 位十六進位字串

npx wrangler secret put ADMIN_PASSWORD
# 輸入管理員密碼（建議 16 字以上）
```

### 5. 部署

```bash
uv run pywrangler deploy
```

首次執行會自動安裝 Python 依賴。部署完成後會顯示網址，例如：

```
https://web-bulletin-board.YOUR_SUBDOMAIN.workers.dev
```

---

## 本機開發（選填）

```bash
# 建立本機 D1
uv run pywrangler d1 execute guestbook-db --local --file=schema.sql

# 啟動（本機需要設定 Secret）
uv run pywrangler dev
```

---

## 注意事項

1. **不要在 `wrangler.jsonc` 裡寫密碼**。`SECRET_KEY` 與 `ADMIN_PASSWORD` 只能用 `wrangler secret put` 設定。
2. **修改 `ADMIN_PASSWORD` Secret 不會自動改資料庫裡的密碼**。管理員請登入後用前台的「修改密碼」功能变更；若資料庫是全新的，則會用 Secret 的值建立管理員。
3. **D1 免費方案**每日有 100,000 次讀取 / 50,000 次寫入額度，個人留言板一般夠用。
4. **冷啟動**：長時間沒有請求後，第一次請求會稍慢（需載入 Python 執行環境）。
5. **換 SECRET_KEY 會讓所有人的登入狀態失效**，需重新登入，這是正常現象。
6. **域名**：可用 `wrangler deploy --domain` 或到後台綁定自己的網域。

---

## 檔案結構

```
(cloudflare 分支根目錄)
├── wrangler.jsonc        # Worker 設定（D1、Assets、vars）
├── pyproject.toml        # Python 依賴
├── package.json          # npm build (no-op) + deploy = uv run pywrangler deploy
├── python_modules/       # 預先 vendor 的 Python 依賴（flask 等），提交的保險
├── schema.sql            # D1 資料表結構（選用）
├── README.md             # 本說明
├── src/
│   └── worker.py         # Flask 應用進入點（D1 + Assets + 密碼 + Session）
└── public/               # Static Assets 目錄
    ├── index.html
    ├── admin.html
    └── static/
        ├── style.css
        ├── app.js
        ├── admin.js
        ├── i18n.js
        └── favicon.svg
```
