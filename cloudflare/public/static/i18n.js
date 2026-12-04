/* ============ 心聲角落 · 多語言模組 ============ */
/* 支援：繁體中文 (zh-TW) / 简体中文 (zh-CN) / English (en) */

const I18N = {
  "zh-TW": {
    "brand.name": "心聲角落",
    "nav.board": "留言板", "nav.admin": "後台管理", "nav.login": "登入",
    "nav.register": "註冊", "nav.changePassword": "修改密碼", "nav.logout": "登出",
    "hero.badge": "✦ 屬於你的小角落",
    "hero.title1": "留下你的", "hero.titleEm": "心聲",
    "hero.subtitle": "說說想法、分享日常，讓每一句話都被看見。",
    "composer.title": "寫下留言", "composer.subtitle": "分享此刻的想法吧",
    "composer.titlePlaceholder": "留言標題...", "composer.contentPlaceholder": "在這裡寫下你的想法...",
    "composer.anonymous": "匿名發布",
    "composer.anonymousHint": "其他用戶只會看到「匿名用戶」，管理員仍可查到發布帳號",
    "composer.post": "發布留言",
    "messages.title": "全部留言", "messages.search": "搜尋留言...",
    "messages.emptyTitle": "還沒有留言", "messages.emptyDesc": "成為第一個留下心聲的人吧！",
    "footer.tagline": "心聲角落 · 用 Flask + SQLite 打造", "footer.admin": "管理後台",
    "footer.openSource": "本網站是開源項目", "footer.back": "返回留言板",
    "auth.login": "登入", "auth.register": "註冊", "auth.username": "用戶名",
    "auth.password": "密碼", "auth.email": "電子郵件", "auth.usernamePh": "輸入用戶名",
    "auth.passwordPh": "輸入密碼", "auth.usernameRegPh": "2–30 個字", "auth.emailPh": "you@example.com",
    "auth.passwordRegPh": "至少 6 個字", "auth.loginSubmit": "登入", "auth.registerSubmit": "註冊並登入",
    "auth.adminHint": "管理員帳號請向網站管理員取得",
    "pwd.title": "修改密碼", "pwd.old": "目前密碼", "pwd.new": "新密碼",
    "pwd.confirm": "確認新密碼", "pwd.oldPh": "輸入目前密碼", "pwd.newPh": "至少 6 個字",
    "pwd.confirmPh": "再次輸入新密碼", "pwd.submit": "更新密碼", "pwd.hint": "更新後請使用新密碼登入",
    "edit.title": "編輯留言", "edit.titleLabel": "標題", "edit.content": "內容", "edit.submit": "儲存變更",
    "common.close": "關閉", "footer.viewSource": "查看原始碼",

    "msg.loginSuccess": "登入成功，歡迎回來！", "msg.registerSuccess": "註冊成功！請使用帳號登入",
    "msg.logout": "已登出", "msg.pwdUpdated": "密碼已更新，請使用新密碼登入",
    "msg.postSuccess": "留言發布成功！", "msg.fillTitleContent": "請填寫標題與內容",
    "msg.updateSuccess": "更新成功", "msg.titleContentEmpty": "標題與內容不能為空",
    "msg.confirmDelete": "確定要刪除這則留言嗎？此操作無法復原。", "msg.deleted": "留言已刪除",
    "msg.requestFail": "請求失敗，請稍後再試", "msg.loginRequired": "請先登入",

    "label.admin": "管理員", "label.me": "我", "label.anonymous": "匿名",
    "label.anonymousUser": "匿名用戶", "label.adminOnly": "僅管理員可見：", "label.edited": "· 已編輯",
    "label.maxChars": "最多 1000 字",

    "time.justNow": "剛剛", "time.minutes": "{n} 分鐘前", "time.hours": "{n} 小時前", "time.days": "{n} 天前",

    "comment.toggle": "💬 評論 {n}", "comment.empty": "還沒有評論，來當第一個吧！",
    "comment.placeholder": "寫下你的評論...", "comment.anonymous": "匿名評論",
    "comment.anonymousHint": "其他用戶只會看到「匿名用戶」，管理員仍可查到帳號",
    "comment.submit": "送出評論", "comment.emptyError": "請填寫評論內容", "comment.success": "評論成功",
    "comment.contentEmpty": "評論內容不能為空", "comment.updated": "評論已更新",
    "comment.confirmDelete": "確定要刪除這則評論嗎？", "comment.deleted": "評論已刪除",
    "comment.edit": "編輯", "comment.delete": "刪除", "comment.save": "儲存", "comment.cancel": "取消",

    "admin.title": "後台管理", "admin.subtitle": "管理留言與用戶，掌握網站運行狀態",
    "admin.tabMessages": "留言管理", "admin.tabComments": "評論管理", "admin.tabUsers": "用戶管理",
    "admin.statUsers": "註冊用戶", "admin.statMessages": "留言總數", "admin.statComments": "評論總數",
    "admin.statToday": "今日新增", "admin.statLatest": "最新留言", "admin.none": "尚無",
    "admin.allMessages": "所有留言", "admin.allComments": "所有評論", "admin.allUsers": "所有用戶",
    "admin.searchMessages": "搜尋留言...", "admin.searchComments": "搜尋評論...", "admin.searchUsers": "搜尋用戶...",
    "admin.colAuthor": "作者", "admin.colTitleContent": "標題 / 內容", "admin.colContent": "評論內容",
    "admin.colMessage": "所屬留言", "admin.colUser": "用戶", "admin.colEmail": "信箱", "admin.colRole": "角色",
    "admin.colMessageCount": "留言數", "admin.colRegistered": "註冊時間", "admin.colTime": "時間", "admin.colAction": "操作",
    "admin.noMessages": "沒有符合的留言", "admin.noComments": "沒有符合的評論", "admin.noUsers": "沒有符合的用戶",
    "admin.badgeAnonPost": "匿名發布", "admin.badgeAnonComment": "匿名評論",
    "admin.confirmDeleteMessage": "確定刪除這則留言？", "admin.confirmDeleteComment": "確定刪除這則評論？",
    "admin.confirmDeleteUser": "確定刪除該用戶？其所有留言與評論也將一併刪除，且無法復原。",
    "admin.roleAdmin": "管理員", "admin.roleUser": "一般用戶", "admin.self": "(我)",
    "admin.roleUpdated": "角色已更新", "admin.userDeleted": "用戶已刪除",
    "admin.messageDeleted": "留言已刪除", "admin.commentDeleted": "評論已刪除",

    "server.noPermission": "無權限執行此操作", "server.usernameLength": "用戶名長度需為 2–30 個字",
    "server.invalidEmail": "請輸入有效的電子郵件", "server.passwordLength": "密碼長度需為 6–128 個字",
    "server.usernameTaken": "此用戶名已被使用", "server.emailTaken": "此電子郵件已被使用",
    "server.badCredentials": "用戶名或密碼錯誤", "server.enterCurrentPwd": "請輸入目前密碼",
    "server.pwdMismatch": "兩次輸入的新密碼不一致", "server.newPwdLength": "新密碼長度需為 6–128 個字",
    "server.currentPwdWrong": "目前密碼不正確", "server.titleContentLong": "標題或內容過長",
    "server.messageNotFound": "留言不存在", "server.editOwnOnly": "只能編輯自己的留言",
    "server.deleteOwnOnly": "只能刪除自己的留言", "server.commentNotFound": "評論不存在",
    "server.editOwnCommentOnly": "只能編輯自己的評論", "server.deleteOwnCommentOnly": "只能刪除自己的評論",
    "server.commentContentLong": "評論內容過長（上限 1000 字）", "server.roleInvalid": "角色值無效",
    "server.cannotChangeSelfRole": "不能變更自己的角色", "server.userNotFound": "用戶不存在",
    "server.cannotDeleteSelf": "不能刪除自己", "server.userAndMessagesDeleted": "用戶及其留言已刪除"
  },

  "zh-CN": {
    "brand.name": "心声角落",
    "nav.board": "留言板", "nav.admin": "后台管理", "nav.login": "登录",
    "nav.register": "注册", "nav.changePassword": "修改密码", "nav.logout": "退出",
    "hero.badge": "✦ 属于你的小角落",
    "hero.title1": "留下你的", "hero.titleEm": "心声",
    "hero.subtitle": "说说想法、分享日常，让每一句话都被看见。",
    "composer.title": "写下留言", "composer.subtitle": "分享此刻的想法吧",
    "composer.titlePlaceholder": "留言标题...", "composer.contentPlaceholder": "在这里写下你的想法...",
    "composer.anonymous": "匿名发布",
    "composer.anonymousHint": "其他用户只会看到「匿名用户」，管理员仍可查到发布账号",
    "composer.post": "发布留言",
    "messages.title": "全部留言", "messages.search": "搜索留言...",
    "messages.emptyTitle": "还没有留言", "messages.emptyDesc": "成为第一个留下心声的人吧！",
    "footer.tagline": "心声角落 · 用 Flask + SQLite 打造", "footer.admin": "管理后台",
    "footer.openSource": "本网站是开源项目", "footer.back": "返回留言板",
    "auth.login": "登录", "auth.register": "注册", "auth.username": "用户名",
    "auth.password": "密码", "auth.email": "电子邮件", "auth.usernamePh": "输入用户名",
    "auth.passwordPh": "输入密码", "auth.usernameRegPh": "2–30 个字", "auth.emailPh": "you@example.com",
    "auth.passwordRegPh": "至少 6 个字", "auth.loginSubmit": "登录", "auth.registerSubmit": "注册并登录",
    "auth.adminHint": "管理员账号请向网站管理员取得",
    "pwd.title": "修改密码", "pwd.old": "当前密码", "pwd.new": "新密码",
    "pwd.confirm": "确认新密码", "pwd.oldPh": "输入当前密码", "pwd.newPh": "至少 6 个字",
    "pwd.confirmPh": "再次输入新密码", "pwd.submit": "更新密码", "pwd.hint": "更新后请使用新密码登录",
    "edit.title": "编辑留言", "edit.titleLabel": "标题", "edit.content": "内容", "edit.submit": "保存变更",
    "common.close": "关闭", "footer.viewSource": "查看源码",

    "msg.loginSuccess": "登录成功，欢迎回来！", "msg.registerSuccess": "注册成功！请使用账号登录",
    "msg.logout": "已退出", "msg.pwdUpdated": "密码已更新，请使用新密码登录",
    "msg.postSuccess": "留言发布成功！", "msg.fillTitleContent": "请填写标题与内容",
    "msg.updateSuccess": "更新成功", "msg.titleContentEmpty": "标题与内容不能为空",
    "msg.confirmDelete": "确定要删除这则留言吗？此操作无法复原。", "msg.deleted": "留言已删除",
    "msg.requestFail": "请求失败，请稍后再试", "msg.loginRequired": "请先登录",

    "label.admin": "管理员", "label.me": "我", "label.anonymous": "匿名",
    "label.anonymousUser": "匿名用户", "label.adminOnly": "仅管理员可见：", "label.edited": "· 已编辑",
    "label.maxChars": "最多 1000 字",

    "time.justNow": "刚刚", "time.minutes": "{n} 分钟前", "time.hours": "{n} 小时前", "time.days": "{n} 天前",

    "comment.toggle": "💬 评论 {n}", "comment.empty": "还没有评论，来当第一个吧！",
    "comment.placeholder": "写下你的评论...", "comment.anonymous": "匿名评论",
    "comment.anonymousHint": "其他用户只会看到「匿名用户」，管理员仍可查到账号",
    "comment.submit": "送出评论", "comment.emptyError": "请填写评论内容", "comment.success": "评论成功",
    "comment.contentEmpty": "评论内容不能为空", "comment.updated": "评论已更新",
    "comment.confirmDelete": "确定要删除这则评论吗？", "comment.deleted": "评论已删除",
    "comment.edit": "编辑", "comment.delete": "删除", "comment.save": "保存", "comment.cancel": "取消",

    "admin.title": "后台管理", "admin.subtitle": "管理留言与用户，掌握网站运行状态",
    "admin.tabMessages": "留言管理", "admin.tabComments": "评论管理", "admin.tabUsers": "用户管理",
    "admin.statUsers": "注册用户", "admin.statMessages": "留言总数", "admin.statComments": "评论总数",
    "admin.statToday": "今日新增", "admin.statLatest": "最新留言", "admin.none": "尚无",
    "admin.allMessages": "所有留言", "admin.allComments": "所有评论", "admin.allUsers": "所有用户",
    "admin.searchMessages": "搜索留言...", "admin.searchComments": "搜索评论...", "admin.searchUsers": "搜索用户...",
    "admin.colAuthor": "作者", "admin.colTitleContent": "标题 / 内容", "admin.colContent": "评论内容",
    "admin.colMessage": "所属留言", "admin.colUser": "用户", "admin.colEmail": "邮箱", "admin.colRole": "角色",
    "admin.colMessageCount": "留言数", "admin.colRegistered": "注册时间", "admin.colTime": "时间", "admin.colAction": "操作",
    "admin.noMessages": "没有符合的留言", "admin.noComments": "没有符合的评论", "admin.noUsers": "没有符合的用户",
    "admin.badgeAnonPost": "匿名发布", "admin.badgeAnonComment": "匿名评论",
    "admin.confirmDeleteMessage": "确定删除这则留言？", "admin.confirmDeleteComment": "确定删除这则评论？",
    "admin.confirmDeleteUser": "确定删除该用户？其所有留言与评论也将一并删除，且无法复原。",
    "admin.roleAdmin": "管理员", "admin.roleUser": "一般用户", "admin.self": "(我)",
    "admin.roleUpdated": "角色已更新", "admin.userDeleted": "用户已删除",
    "admin.messageDeleted": "留言已删除", "admin.commentDeleted": "评论已删除",

    "server.noPermission": "无权执行此操作", "server.usernameLength": "用户名长度需为 2–30 个字",
    "server.invalidEmail": "请输入有效的电子邮件", "server.passwordLength": "密码长度需为 6–128 个字",
    "server.usernameTaken": "此用户名已被使用", "server.emailTaken": "此电子邮件已被使用",
    "server.badCredentials": "用户名或密码错误", "server.enterCurrentPwd": "请输入当前密码",
    "server.pwdMismatch": "两次输入的新密码不一致", "server.newPwdLength": "新密码长度需为 6–128 个字",
    "server.currentPwdWrong": "当前密码不正确", "server.titleContentLong": "标题或内容过长",
    "server.messageNotFound": "留言不存在", "server.editOwnOnly": "只能编辑自己的留言",
    "server.deleteOwnOnly": "只能删除自己的留言", "server.commentNotFound": "评论不存在",
    "server.editOwnCommentOnly": "只能编辑自己的评论", "server.deleteOwnCommentOnly": "只能删除自己的评论",
    "server.commentContentLong": "评论内容过长（上限 1000 字）", "server.roleInvalid": "角色值无效",
    "server.cannotChangeSelfRole": "不能变更自己的角色", "server.userNotFound": "用户不存在",
    "server.cannotDeleteSelf": "不能删除自己", "server.userAndMessagesDeleted": "用户及其留言已删除"
  },

  "en": {
    "brand.name": "HeartVoice",
    "nav.board": "Guestbook", "nav.admin": "Admin", "nav.login": "Log in",
    "nav.register": "Sign up", "nav.changePassword": "Change password", "nav.logout": "Log out",
    "hero.badge": "✦ Your little corner",
    "hero.title1": "Leave your ", "hero.titleEm": "voice",
    "hero.subtitle": "Share your thoughts and daily life — let every word be seen.",
    "composer.title": "Write a message", "composer.subtitle": "Share what's on your mind",
    "composer.titlePlaceholder": "Message title...", "composer.contentPlaceholder": "Write your thoughts here...",
    "composer.anonymous": "Post anonymously",
    "composer.anonymousHint": "Others only see \"Anonymous\"; admins can still identify the author",
    "composer.post": "Post message",
    "messages.title": "All messages", "messages.search": "Search messages...",
    "messages.emptyTitle": "No messages yet", "messages.emptyDesc": "Be the first to leave a message!",
    "footer.tagline": "HeartVoice · Built with Flask + SQLite", "footer.admin": "Admin panel",
    "footer.openSource": "This site is open source", "footer.back": "Back to guestbook",
    "auth.login": "Log in", "auth.register": "Sign up", "auth.username": "Username",
    "auth.password": "Password", "auth.email": "Email", "auth.usernamePh": "Enter username",
    "auth.passwordPh": "Enter password", "auth.usernameRegPh": "2–30 characters", "auth.emailPh": "you@example.com",
    "auth.passwordRegPh": "At least 6 characters", "auth.loginSubmit": "Log in", "auth.registerSubmit": "Sign up & log in",
    "auth.adminHint": "Contact the site admin for an admin account",
    "pwd.title": "Change password", "pwd.old": "Current password", "pwd.new": "New password",
    "pwd.confirm": "Confirm new password", "pwd.oldPh": "Enter current password", "pwd.newPh": "At least 6 characters",
    "pwd.confirmPh": "Re-enter new password", "pwd.submit": "Update password", "pwd.hint": "Please log in with your new password afterwards",
    "edit.title": "Edit message", "edit.titleLabel": "Title", "edit.content": "Content", "edit.submit": "Save changes",
    "common.close": "Close", "footer.viewSource": "View source",

    "msg.loginSuccess": "Logged in successfully. Welcome back!", "msg.registerSuccess": "Registered! Please log in.",
    "msg.logout": "Logged out", "msg.pwdUpdated": "Password updated. Please log in again.",
    "msg.postSuccess": "Message posted!", "msg.fillTitleContent": "Please fill in the title and content",
    "msg.updateSuccess": "Updated", "msg.titleContentEmpty": "Title and content cannot be empty",
    "msg.confirmDelete": "Delete this message? This cannot be undone.", "msg.deleted": "Message deleted",
    "msg.requestFail": "Request failed. Please try again later.", "msg.loginRequired": "Please log in first",

    "label.admin": "Admin", "label.me": "Me", "label.anonymous": "Anonymous",
    "label.anonymousUser": "Anonymous user", "label.adminOnly": "Admin only: ", "label.edited": "· edited",
    "label.maxChars": "Max 1000 characters",

    "time.justNow": "Just now", "time.minutes": "{n} min ago", "time.hours": "{n} h ago", "time.days": "{n} d ago",

    "comment.toggle": "💬 Comments {n}", "comment.empty": "No comments yet. Be the first!",
    "comment.placeholder": "Write a comment...", "comment.anonymous": "Comment anonymously",
    "comment.anonymousHint": "Others only see \"Anonymous\"; admins can still identify the author",
    "comment.submit": "Post comment", "comment.emptyError": "Please enter a comment", "comment.success": "Comment posted",
    "comment.contentEmpty": "Comment cannot be empty", "comment.updated": "Comment updated",
    "comment.confirmDelete": "Delete this comment?", "comment.deleted": "Comment deleted",
    "comment.edit": "Edit", "comment.delete": "Delete", "comment.save": "Save", "comment.cancel": "Cancel",

    "admin.title": "Admin panel", "admin.subtitle": "Manage messages and users, keep track of your site",
    "admin.tabMessages": "Messages", "admin.tabComments": "Comments", "admin.tabUsers": "Users",
    "admin.statUsers": "Users", "admin.statMessages": "Messages", "admin.statComments": "Comments",
    "admin.statToday": "New today", "admin.statLatest": "Latest", "admin.none": "None",
    "admin.allMessages": "All messages", "admin.allComments": "All comments", "admin.allUsers": "All users",
    "admin.searchMessages": "Search messages...", "admin.searchComments": "Search comments...", "admin.searchUsers": "Search users...",
    "admin.colAuthor": "Author", "admin.colTitleContent": "Title / Content", "admin.colContent": "Comment",
    "admin.colMessage": "Message", "admin.colUser": "User", "admin.colEmail": "Email", "admin.colRole": "Role",
    "admin.colMessageCount": "Messages", "admin.colRegistered": "Registered", "admin.colTime": "Time", "admin.colAction": "Actions",
    "admin.noMessages": "No matching messages", "admin.noComments": "No matching comments", "admin.noUsers": "No matching users",
    "admin.badgeAnonPost": "Anonymous", "admin.badgeAnonComment": "Anonymous",
    "admin.confirmDeleteMessage": "Delete this message?", "admin.confirmDeleteComment": "Delete this comment?",
    "admin.confirmDeleteUser": "Delete this user? All their messages and comments will also be removed. This cannot be undone.",
    "admin.roleAdmin": "Admin", "admin.roleUser": "User", "admin.self": "(me)",
    "admin.roleUpdated": "Role updated", "admin.userDeleted": "User deleted",
    "admin.messageDeleted": "Message deleted", "admin.commentDeleted": "Comment deleted",

    "server.noPermission": "Permission denied", "server.usernameLength": "Username must be 2–30 characters",
    "server.invalidEmail": "Please enter a valid email", "server.passwordLength": "Password must be 6–128 characters",
    "server.usernameTaken": "Username already taken", "server.emailTaken": "Email already taken",
    "server.badCredentials": "Incorrect username or password", "server.enterCurrentPwd": "Please enter current password",
    "server.pwdMismatch": "New passwords do not match", "server.newPwdLength": "New password must be 6–128 characters",
    "server.currentPwdWrong": "Current password is incorrect", "server.titleContentLong": "Title or content too long",
    "server.messageNotFound": "Message not found", "server.editOwnOnly": "You can only edit your own messages",
    "server.deleteOwnOnly": "You can only delete your own messages", "server.commentNotFound": "Comment not found",
    "server.editOwnCommentOnly": "You can only edit your own comments", "server.deleteOwnCommentOnly": "You can only delete your own comments",
    "server.commentContentLong": "Comment too long (max 1000 characters)", "server.roleInvalid": "Invalid role",
    "server.cannotChangeSelfRole": "Cannot change your own role", "server.userNotFound": "User not found",
    "server.cannotDeleteSelf": "Cannot delete yourself", "server.userAndMessagesDeleted": "User and messages deleted"
  }
};

/* 後端回傳的 zh-TW 原文 → i18n key */
const SERVER_MSG = {
  "請先登入": "msg.loginRequired", "無權限執行此操作": "server.noPermission",
  "用戶名長度需為 2–30 個字": "server.usernameLength", "請輸入有效的電子郵件": "server.invalidEmail",
  "密碼長度需為 6–128 個字": "server.passwordLength", "此用戶名已被使用": "server.usernameTaken",
  "此電子郵件已被使用": "server.emailTaken", "用戶名或密碼錯誤": "server.badCredentials",
  "請輸入目前密碼": "server.enterCurrentPwd", "兩次輸入的新密碼不一致": "server.pwdMismatch",
  "新密碼長度需為 6–128 個字": "server.newPwdLength", "目前密碼不正確": "server.currentPwdWrong",
  "密碼已更新，請使用新密碼登入": "msg.pwdUpdated", "標題與內容不能為空": "msg.titleContentEmpty",
  "標題或內容過長": "server.titleContentLong", "留言不存在": "server.messageNotFound",
  "只能編輯自己的留言": "server.editOwnOnly", "只能刪除自己的留言": "server.deleteOwnOnly",
  "評論內容不能為空": "comment.contentEmpty", "評論內容過長（上限 1000 字）": "server.commentContentLong",
  "評論不存在": "server.commentNotFound", "只能編輯自己的評論": "server.editOwnCommentOnly",
  "只能刪除自己的評論": "server.deleteOwnCommentOnly", "角色值無效": "server.roleInvalid",
  "不能變更自己的角色": "server.cannotChangeSelfRole", "用戶不存在": "server.userNotFound",
  "不能刪除自己": "server.cannotDeleteSelf", "用戶及其留言已刪除": "server.userAndMessagesDeleted",
  "留言成功": "msg.postSuccess", "更新成功": "msg.updateSuccess", "已刪除": "msg.deleted",
  "評論成功": "comment.success", "評論已更新": "comment.updated", "評論已刪除": "comment.deleted",
  "角色已更新": "admin.roleUpdated", "留言已刪除": "admin.messageDeleted"
};

const LANG_LABELS = { "zh-TW": "繁體中文", "zh-CN": "简体中文", "en": "English" };
let currentLang = "zh-TW";

/* ---------- 核心函式 ---------- */
function getLang() { return currentLang; }

function t(key, vars) {
  let s = (I18N[currentLang] && I18N[currentLang][key]) || I18N["zh-TW"][key] || key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll("{" + k + "}", String(v));
  return s;
}

/* 把後端回傳的中文訊息轉成目前語言 */
function serverText(msg) {
  if (!msg) return msg;
  const key = SERVER_MSG[msg];
  return key ? t(key) : msg;
}

/* 套用所有 data-i18n 標記 */
function applyI18n(root) {
  const scope = root || document;
  scope.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  scope.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  scope.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  scope.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  scope.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
}

/* ---------- 語言切換 ---------- */
function setLang(lang) {
  if (!I18N[lang]) return;
  currentLang = lang;
  try { localStorage.setItem("guestbook_lang", lang); } catch (e) { /* ignore */ }
  document.documentElement.lang = lang;
  applyI18n();
  updateLangSwitcher();
  const menu = document.getElementById("langMenu");
  if (menu) menu.hidden = true;
  document.dispatchEvent(new CustomEvent("languagechanged", { detail: { lang } }));
}

function updateLangSwitcher() {
  const label = document.getElementById("langLabel");
  if (label) label.textContent = LANG_LABELS[currentLang];
  document.querySelectorAll("[data-lang]").forEach((el) => {
    el.classList.toggle("active", el.dataset.lang === currentLang);
  });
}

function toggleLangMenu(e) {
  if (e) e.stopPropagation();
  const menu = document.getElementById("langMenu");
  if (menu) menu.hidden = !menu.hidden;
}

function initLangSwitcher() {
  const nav = document.querySelector(".nav");
  if (!nav || document.getElementById("langSwitcher")) return;
  const wrap = document.createElement("div");
  wrap.className = "lang-switcher";
  wrap.id = "langSwitcher";
  wrap.innerHTML = `
    <button type="button" class="lang-btn" onclick="toggleLangMenu(event)" aria-label="Language">
      <span class="lang-globe">◎</span><span id="langLabel">繁體中文</span><span class="lang-caret">▾</span>
    </button>
    <div class="lang-menu" id="langMenu" hidden>
      ${Object.keys(LANG_LABELS).map((l) => `<button type="button" data-lang="${l}" onclick="setLang('${l}')">${LANG_LABELS[l]}</button>`).join("")}
    </div>`;
  const divider = nav.querySelector(".nav-divider");
  nav.insertBefore(wrap, divider || nav.firstChild);
  updateLangSwitcher();
}

function initI18n() {
  let saved = null;
  try { saved = localStorage.getItem("guestbook_lang"); } catch (e) { /* ignore */ }
  if (saved && I18N[saved]) currentLang = saved;
  else {
    const nav = (navigator.language || "").toLowerCase();
    if (nav.startsWith("zh-cn") || nav.startsWith("zh-sg")) currentLang = "zh-CN";
    else if (nav.startsWith("en")) currentLang = "en";
    else currentLang = "zh-TW";
  }
  document.documentElement.lang = currentLang;
  initLangSwitcher();
  applyI18n();
  updateLangSwitcher();
  document.addEventListener("click", (e) => {
    const menu = document.getElementById("langMenu");
    const wrap = document.getElementById("langSwitcher");
    if (menu && wrap && !wrap.contains(e.target)) menu.hidden = true;
  });
}
