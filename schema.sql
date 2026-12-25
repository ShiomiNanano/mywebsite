-- 白日梦咖啡馆 · D1 数据库结构
--
-- 用法（首次部署或换了新库时执行一次）：
--   npx wrangler d1 execute daydream --remote --file=schema.sql
--
-- 说明：
--   1. 全部语句都是 IF NOT EXISTS，对已经存在的表不会有任何改动（你现有的数据是安全的）。
--   2. 下面的字段是照着代码里的 SQL 还原出来的，和线上库保持一致。
--   3. 代码里已经不再有运行时建表（CREATE TABLE），所以新库必须先跑这个文件，
--      否则 /api/chat 与后台的「对话设定」会报表不存在。

/* ---------- 用户 ---------- */
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL,
  password_hash TEXT    NOT NULL,              -- 格式：<salt-hex>$<pbkdf2-hex>
  role          TEXT    NOT NULL DEFAULT 'user', -- 'user' | 'admin'
  avatar        TEXT    NOT NULL DEFAULT '',   -- 头像 URL；建议只存 https:// 或压缩后的 data:image/webp
  token_version INTEGER NOT NULL DEFAULT 1,    -- 会话版本号（改密 / 全端下线 / 重置密码后 +1，旧 Cookie 立刻作废）
  created_at    TEXT    NOT NULL               -- UTC，格式 YYYY-MM-DD HH:MM:SS
);

/* ---------- 文章 ---------- */
-- category = 'main'     主线：chapter_no / chapter_title / section_no / section_title 有值
-- category = 'personal' 个人章：只用 title
-- category = 'settings' 设定：只用 title
CREATE TABLE IF NOT EXISTS articles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  category      TEXT    NOT NULL,
  chapter_no    INTEGER,
  chapter_title TEXT,
  section_no    INTEGER,
  section_title TEXT,
  title         TEXT,
  content       TEXT    NOT NULL DEFAULT '',   -- HTML（由 plainToHtml 自动分段转成 <p>，或用 RAW 模式直接写）
  sort_order    INTEGER NOT NULL DEFAULT 0,
  source        TEXT,                     -- 富文本标记原文（后台编辑时回填，读者接口不返回）
  created_at    TEXT,
  updated_at    TEXT
);

/* ---------- 留言 ---------- */
-- username / avatar 是写入时的快照，用户注销后留言仍保留并显示为「已注销」
CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id INTEGER NOT NULL,
  user_id    INTEGER,
  username   TEXT    NOT NULL DEFAULT '',
  avatar     TEXT    NOT NULL DEFAULT '',
  content    TEXT    NOT NULL,
  created_at TEXT
);

/* ---------- 站点设置（对话人格 / 开场白 / 开关） ---------- */
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

/* ---------- 对话限流 ---------- */
-- 每用户每分钟计数（防刷屏）
CREATE TABLE IF NOT EXISTS chat_usage (
  user_id INTEGER PRIMARY KEY,
  minute  INTEGER NOT NULL,
  cnt     INTEGER NOT NULL
);

-- 全站每天计数（防账单被刷爆；上限由环境变量 CHAT_DAILY_LIMIT 控制）
CREATE TABLE IF NOT EXISTS chat_daily (
  day INTEGER PRIMARY KEY,   -- Math.floor(Date.now() / 86400000)
  cnt INTEGER NOT NULL
);

/* ---------- 登录失败计数（防暴力破解） ---------- */
CREATE TABLE IF NOT EXISTS login_attempts (
  username      TEXT PRIMARY KEY,
  window_minute INTEGER NOT NULL,  -- Math.floor(Date.now() / 60000)
  fails         INTEGER NOT NULL
);

/* ---------- 幻梦牌 · 双人对局（异步轮流出牌） ---------- */
-- 房间：只存元信息 + 随机种子。局面不落库，靠 seed + 出牌记录重放出来，
-- 这样对手的手牌永远不出服务端。
CREATE TABLE IF NOT EXISTS pvp_rooms (
  code       TEXT PRIMARY KEY,           -- 6 位房间码（去掉 0/O/1/I）
  host_id    INTEGER NOT NULL,
  host_name  TEXT,
  guest_id   INTEGER,
  guest_name TEXT,
  seed       INTEGER NOT NULL,           -- 整局的唯一随机源
  t0         INTEGER NOT NULL,           -- 开局时间戳（回放时当 newGame 的 second arg）
  status     TEXT NOT NULL DEFAULT 'waiting',   -- waiting / playing / done
  winner     TEXT,                       -- host / guest / draw（认输时写）
  reason     TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 动作记录：每人每回合每类动作一行（出牌 / 弃牌各一行），两个人同时提交不会冲突。
-- 房间超过 24 小时没动过就按"不存在"处理（读取时判断，不用定时任务清理）。
CREATE TABLE IF NOT EXISTS pvp_moves (
  code     TEXT NOT NULL,
  round_no INTEGER NOT NULL,
  side     TEXT NOT NULL,                -- host / guest
  kind     TEXT NOT NULL DEFAULT 'play', -- play / discard
  cards    TEXT NOT NULL,                -- JSON 数组，存牌的 id（如 ["☕️|彩|1","🌙|普|2"]）
  at       TEXT NOT NULL,
  PRIMARY KEY (code, round_no, side, kind)
);

/* ---------- 小游戏与幻梦牌段位 ---------- */
-- 一款游戏一个榜，取每个用户的最高分排前五
CREATE TABLE IF NOT EXISTS scores (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  game       TEXT    NOT NULL,           -- memory / number …
  user_id    INTEGER,
  username   TEXT,
  score      INTEGER NOT NULL,
  created_at TEXT
);

-- 幻梦牌段位：每人一行，服务端保存（换设备也在）
CREATE TABLE IF NOT EXISTS game_rank (
  game       TEXT    NOT NULL,
  user_id    INTEGER NOT NULL,
  username   TEXT,
  rating     INTEGER NOT NULL DEFAULT 0,
  wins       INTEGER NOT NULL DEFAULT 0,
  losses     INTEGER NOT NULL DEFAULT 0,
  streak     INTEGER NOT NULL DEFAULT 0, -- 连胜（连胜奖励按它算）
  updated_at TEXT,
  PRIMARY KEY (game, user_id)
);

/* ---------- 编辑器上传的插图 ---------- */
-- 正文里写 ![说明](/api/media/<id>)，图片本身以 base64 存在这里，由 Worker 解成二进制输出。
-- 单张上限 700KB（见 [[route]].js 的 MAX_MEDIA）。项目没有 R2 / KV，量再大就该搬走。
CREATE TABLE IF NOT EXISTS media (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER,
  name       TEXT,
  mime       TEXT    NOT NULL,
  bytes      INTEGER NOT NULL,
  width      INTEGER,
  height     INTEGER,
  data       TEXT    NOT NULL,           -- base64（不含 data: 前缀）
  created_at TEXT
);

/* ---------- 索引 ---------- */
-- 注意：user 唯一索引要求库里没有重名账号。先跑这条检查，有结果就先清理再建索引：
--   SELECT username, COUNT(*) c FROM users GROUP BY username HAVING c > 1;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username    ON users(username);

-- 评论按文章取列表 + 分页
CREATE INDEX IF NOT EXISTS idx_comments_article ON comments(article_id, id);
-- 注销用户时按 user_id 反查
CREATE INDEX IF NOT EXISTS idx_comments_user    ON comments(user_id);
-- 排行榜：按游戏取分数倒序
CREATE INDEX IF NOT EXISTS idx_scores_game      ON scores(game, score DESC);

-- 目录接口的排序
CREATE INDEX IF NOT EXISTS idx_articles_order   ON articles(category, chapter_no, section_no, sort_order, id);

-- 「我还没打完的房间」列表
CREATE INDEX IF NOT EXISTS idx_pvp_host  ON pvp_rooms(host_id);
CREATE INDEX IF NOT EXISTS idx_pvp_guest ON pvp_rooms(guest_id);

CREATE TABLE IF NOT EXISTS music (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  artist TEXT DEFAULT '',
  src TEXT NOT NULL,
  sort INTEGER DEFAULT 0,
  album_id INTEGER,
  lyrics TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

/* ---------- 7の小屋（创作者个人站） ---------- */
CREATE TABLE IF NOT EXISTS room_state (
  id         INTEGER PRIMARY KEY,
  data       TEXT    NOT NULL DEFAULT '{}',
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS room_questions (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT    NOT NULL,
  answer   TEXT    NOT NULL DEFAULT '',
  created  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_room_questions_time ON room_questions(created);

CREATE TABLE IF NOT EXISTS room_hidden_questions (
  question_id INTEGER PRIMARY KEY
);

/* ---------- 通用频率限制（按 IP / 用户防刷注册、撞库、灌水） ---------- */
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket       TEXT    PRIMARY KEY,
  window_start INTEGER NOT NULL,
  cnt          INTEGER NOT NULL
);
