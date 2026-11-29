# 心聲角落 · 網頁留言板

一個使用 **Flask + SQLite** 打造的完整留言板，具備用戶系統與管理員後台。

## 功能

### 前台
- 用戶註冊 / 登入 / 登出（密碼雜湊儲存，Session 驗證）
- 發布留言（標題 + 內容，字數限制）
- **匿名發布**：勾選後一般用戶只看到「匿名用戶」，管理員可在前台（标注「僅管理員可見」）與後台查到真實帳號
- 編輯 / 刪除自己的留言（匿名留言同樣可管理）
- 留言搜尋、相對時間顯示
- 響應式設計，手機也能使用

### 後台（`/admin`）
- 統計儀表板（用戶數、留言數、今日新增、最新留言）
- 留言管理：搜尋、刪除任意留言
- 用戶管理：搜尋、調整角色（一般用戶／管理員）、刪除用戶（連同留言）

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

## 資料庫

首次啟動會自動建立 `guestbook.db`（SQLite），包含 `users` 與 `messages` 兩張表，並建立管理員帳號。刪除該檔案可重置整個網站資料。

## 環境需求

- Python 3.11+
- Flask 3.x、Werkzeug（皆已預裝）
