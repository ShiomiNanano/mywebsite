# 白日梦咖啡馆 · 绘空事

汐凪岛上的白日梦咖啡馆与原创长篇小说《绘空事》连载站，运行在 **Cloudflare Pages + Pages Functions + D1** 上，零构建步骤，`public/` 即线上发布产物。

- **线上地址**：<https://daydream7.pages.dev>
- **前端架构**：原生 JavaScript（Hash 路由）+ 手写 CSS，无打包器、无框架依赖
  - **主站（日系咖啡馆 · 和纸文库风）**：`public/index.html` + `public/jp/`，支持 **朝 / 夕 / 夜** 三套光影主题切换
  - **怀旧版入口**：`public/classic.html` + `public/js/` + `public/css/`
- **后端架构**：Cloudflare Pages Functions 单文件路由 `functions/api/[[route]].js`
- **数据存储**：Cloudflare D1（绑定名 `DB`），媒体小图支持内联存储与 `/api/media/*` 静态缓存分发
- **安全策略**：全站严格 CSP（`script-src 'self'`，禁止内联脚本执行），配置位于 `public/_headers`

---

## 核心功能一览

### 1. 小说书架与沉浸阅读
- **多板块连载**：主线故事、个人章（塔罗牌面角色绘卷 `tarot-art.js`）、世界设定与防剧透简介卡片。
- **交互式世界观馆藏**：
  - **世界海图与地图册**（`public/jp/world-atlas.js`）：汐凪岛、奥里亚、辰海泉崎、诺斯塔伽等区域交互漫游。
  - **星愿日历**（`public/jp/star-calendar.js`）：咖啡馆历法与重要节点记录。
  - **节日氛围皮肤**（`public/jp/festival.js`）：店长后台可配置节日主题，读者端可自由开关。
- **标记式编辑器与导入导出**：支持实时预览、自定义块级排版语法、Word（`.docx`）一键解析导入（`public/js/docx.js`）以及文章导出。

### 2. 咖啡馆互动与店长后台
- **留言板与声音氛围**：黑板风留言板（`board-studio.js`）、八音盒曲库与咖啡馆轻音效（`cafe-sfx.js`）。
- **邻桌友链 · 杯垫集**：支持在店长后台管理友链排序与简介，支持**本地上传专属头像**（自动裁切压缩为 128×128 方形图），也支持输入网址后**自动/一键抓取目标站点 Logo 与图标**（`POST /api/links/fetch-icon`，服务端安全校验并转为 CSP 兼容格式）。
- **店长后台（`#/admin/*`）**：统一管理章节文章、用户角色权限、八音盒曲目、友链、角色绘卷、节日皮肤，以及「星愿茶话厅」各角色的台词、简介与专属背景音乐（`tea-admin.js`）。

### 3. 游艺角与「幻梦牌 · Dream Card」
独立和纸牌桌位于 `public/games/quality/`（从主站「游艺角」进入），支持朝/夕/夜切换与噩梦难度专属暗蚀压迫视觉覆写，内含三大独立玩法模式与复盘室：

- **经典段位模式**（`engine.js` + `game.js`）：
  - 32 张特殊牌池（8 种花色 × 2「普卡」+ 1「金卡」+ 1「彩卡」+ 0 点常驻「空白」），遵循 v8.3 十层结算流水线。
  - 支持简单 / 普通 / 困难 / 噩梦多档难度与云端段位风云榜；噩梦难度隐藏对手已知牌与冷却信息以强化压迫感。
- **星愿茶话厅**（`tea-table.js`）：
  - 8 位小说角色性格化 AI 邀约对坐，开局必携各自象征彩卡；台词、简介与进场音乐均可在店长后台自定义。
  - 战胜后解锁对应角色徽记茶印，并与账号云端同步，不污染经典段位。
- **梦境远征 · Roguelike 模式**（`rogue-engine.js` + `rogue.js`）：
  - **64 张守恒牌池**：8 花色 ×（4 普 + 3 金 + 1 彩），起手自选 3 金 2 普，卡包内卡牌物理封存不落入牌堆与敌手；战败仅失本场手牌，牌尽包空方为梦醒。
  - **双难度航线**：标准 4 幕 28 站「巡梦航线」与困难 7 幕 49 站「深梦之径」（单行横向拖动浏览），另含 4 站快速新手教学关。
  - **构筑系统**：
    - **奖励神龛**：3 选 1 唯一祝福、单卡独立刷新、随时查看当前行囊、八花色四阶「羁旅之途」逐阶解锁、神龛专属绿增/红减/深蓝数字/关键词加粗语义排版。
    - **织梦工坊**：提供「祝福重铸」（流派整系同阶转职）、「卡牌重洗」与「秘酿淬炼」三项工坊职能。
    - **敌方词条与困难「七原罪」**：14 项敌方随机词条、精英战 0 彩卡保底、困难模式专属 7 张「罪牌」与 6 枚原罪祝福、7 连平死局重置保护。
  - **梦旅勋章与幻梦卡背**：21 枚云端同步勋章与 10 款全模式通用幻梦卡背（含隐秘契机限定收藏）。
- **对局复盘室 v2**（`analysis.html` + `analysis.js`）：
  - 外链脚本严格符合站点 CSP，可在线一键导入复盘，也可在游戏内一键打包下载为单文件离线 HTML；完整兼容经典、茶话厅与梦境远征对局记录。

---

## 目录结构

```text
public/                             静态资源（Cloudflare Pages 发布目录，原样部署）
  index.html                        现代日系和纸文库风主站入口
  classic.html                      怀旧深色夜读版入口
  robots.txt                        爬虫规则
  _headers                          安全响应头（严格 CSP）与静态资源缓存策略
  jp/                               主站前端模块
    app.js                          路由、书架、阅读、个人中心与店长后台核心逻辑
    style.css                       朝/夕/夜和纸主题样式
    theme-boot.js                   首屏渲染前定好主题与字号，避免闪烁
    tarot-art.js / tarot.css        角色绘卷与塔罗牌面艺术
    board-studio.js / .css          白日梦黑板留言板
    games-parlor.js / .css          游艺角大厅与休闲小游戏
    world-atlas.js / -data.js / .css 交互式世界海图与地图册
    star-calendar.js / .css         星愿日历
    festival.js / .css              节日限定皮肤模块
    tea-admin.js / .css             店长后台 · 茶话厅角色台词与音乐配置
    cafe-sfx.js                     咖啡馆环境轻音效
  js/                               公共工具与怀旧版前端
    api.js                          统一 fetch 请求封装
    rich.js                         正文标记语法 → HTML（前端预览，须与后端一致）
    docx.js                         Word (.docx) / 纯文本导入解析
    app.js                          怀旧版主逻辑
  css/style.css                     怀旧版样式
  games/quality/                    幻梦牌 · Dream Card 独立游戏模块
    index.html / style.css          牌桌、茶话厅与远征完整界面与视觉样式
    engine.js                       经典规则引擎（须与 functions/api/_engine.js 一致）
    game.js                         对局流程、特效调度、音效与存档
    card-art.js / vfx.js            八花色与七原罪矢量牌面、专属触发演出
    tea-table.js                    星愿茶话厅角色人格 AI 与茶印记录
    rogue-engine.js / rogue.js      梦境远征独立规则引擎与全流程控制
    pvp.js                          双人异步联机模块（保留兼容）
    analysis.html / analysis.js     对局复盘室 v2（支持在线使用与单文件离线打包下载）
    sfx-data.js                     内置采样音效包
  media/                            站点图标、Logo 蒙版、壁纸与插画资源
functions/api/
  [[route]].js                      全站后端 API、鉴权、D1 读写、富文本渲染与友链图标抓取
  _engine.js                        服务端幻梦牌引擎副本（须与 public/games/quality/engine.js 逐字节一致）
schema.sql                          D1 数据库全量表结构与索引
wrangler.toml                       Cloudflare Pages & D1 绑定配置
.github/workflows/backup.yml        每周自动导出 D1 数据库备份
tools/                              本地素材处理脚本
archive/                            已下线历史功能存档（不在 public/ 中，不会部署）
.preview/                           本地预览环境与假后端（已 gitignore）
```

---

## 环境变量

在 Cloudflare 控制台 **Pages → 项目 → Settings → Environment variables** 中配置：

| 名称 | 必填 | 说明 |
| --- | --- | --- |
| `AUTH_SECRET` | 必填 | 登录令牌签名密钥，至少 16 位（建议 32 字节随机十六进制串）。未配置时站点仍可匿名浏览，但禁止登录（不回退到默认密钥）。 |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET` | 可选 | Cloudflare Turnstile 人机验证，两项需同时配置以启用注册/登录校验。 |
| `DEEPSEEK_API_KEY` / `CHAT_DAILY_LIMIT` | 停用 | 原咖啡馆 AI 前台对话配置（功能已下线归档于 `archive/`）。 |

生成随机 `AUTH_SECRET`：

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 部署与本地开发

### 首次建库与初始化

```bash
# 1. 创建 D1 数据库（如尚未创建）
npx wrangler d1 create daydream

# 2. 执行表结构与索引（幂等 IF NOT EXISTS）
npx wrangler d1 execute daydream --remote --file=schema.sql

# 3. 授予首个管理员权限
npx wrangler d1 execute daydream --remote --command \
  "UPDATE users SET role='admin' WHERE username='你的用户名';"
```

> 后端 `ensureSchema()` 在 Isolate 首次请求时会自动补齐新增表与字段（如 `links`、`characters`、`tea_records`、`rogue_progress`、`media` 等），但索引建议通过 `schema.sql` 维护以保证查询性能。

### 本地预览运行

```bash
npx wrangler pages dev public --d1 DB=daydream
```

---

## 正文标记语法与双端一致性

后台编辑器支持以下标记语法（工具栏可一键插入）：

| 语法 | 渲染效果 |
| --- | --- |
| 普通换行 / 空行分段 | 段落（兼容 Word 粘贴） |
| `**文字**` / `*文字*` | 加粗 / 斜体 |
| `## 标题` / `### 标题` | 小标题 / 次级标题 |
| `> 文字` / `---` | 引用块 / 分隔线 |
| `![说明](图片地址)` | 章节插图（支持编辑器直传本地图片） |
| `{{r\|字}}` `{{y\|字}}` `{{b\|字}}` `{{g\|字}}` | 柔和红 / 黄 / 蓝 / 绿字色 |
| `:::card 标题 \| 副标题` ... `:::` | 人物卡片 |
| `:::note 标题` ... `:::` | 提示卡片 |
| `:::say 角色名` ... `:::` | 对白框 |
| `:::letter 标题` ... `:::` | 书信信纸 |
| `:::spoiler 标题` ... `:::` | 原生 `<details>` 剧透折叠（无 JS 也可展开） |
| `:::scene` | 场景切换印记 `❧` |

### 关键同步约束

1. **富文本渲染双端一致**：前端 `public/js/rich.js` 与后端 `functions/api/[[route]].js` 中的 `richToHtml` 必须保持等价，确保编辑预览与线上正文一致。
2. **幻梦牌经典引擎双端一致**：`public/games/quality/engine.js` 与 `functions/api/_engine.js` 必须保持逐字节完全一致。
3. **静态资源版本戳**：修改 `public/` 下的 JS 或 CSS 后，需同步递增对应 HTML（`public/index.html`、`public/games/quality/index.html`、`public/games/quality/analysis.html` 等）中的 `?v=` 查询参数，避免浏览器命中旧缓存。
4. **严格 CSP 规范**：`public/_headers` 禁止内联 `<script>`，所有页面交互逻辑均须置于外链 `.js` 文件中并通过 `addEventListener` 绑定事件。

---

## 主要后端接口（`/api/*`）

| 分类 | 接口示例 | 说明 |
| --- | --- | --- |
| 鉴权与用户 | `POST /api/auth/register`、`POST /api/auth/login`、`GET /api/auth/me`、`PUT /api/auth/profile` | 注册、登录、登出、个人资料与头像更新 |
| 文章与评论 | `GET/POST /api/articles`、`GET/PUT/DELETE /api/articles/:id`、`GET/POST /api/articles/:id/comments` | 章节目录、正文读写、评论分页 |
| 互动与设置 | `GET/POST /api/board`、`GET/POST/PUT/DELETE /api/music`、`GET/PUT /api/settings` | 留言板、八音盒曲库、全站配置与节日皮肤 |
| 友链与绘卷 | `GET/POST/PUT/DELETE /api/links`、`POST /api/links/fetch-icon`、`GET/POST/PUT/DELETE /api/characters` | 友链管理、站点 Logo 抓取、角色绘卷管理 |
| 幻梦牌云同步 | `GET/POST /api/rank`、`GET/POST /api/tea/records`、`GET/POST /api/rogue/progress`、`GET/PUT /api/tea/config` | 经典段位、茶话厅茶印与角色后台配置、远征勋章与卡背同步 |
| 媒体存储 | `POST /api/media`、`GET /api/media/:id` | 图片上传与缓存读取 |

---

## 备份与上线自测

- **自动备份**：`.github/workflows/backup.yml` 定期自动导出 D1 数据备份。
- **上线前自测**：推送 `origin/main` 前运行自测套件 `preflight.mjs`（涵盖前端渲染、样式规则、假后端一致性、Word 导入、后端 SQL 绑定、双端富文本解析器一致、双端幻梦牌引擎一致、JS 语法检查及 PvP 重放与接口测试，共 16 项），全部通过后由 Cloudflare Pages 自动构建发布。
