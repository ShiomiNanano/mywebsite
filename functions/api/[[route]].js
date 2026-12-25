// Cloudflare Pages Function —— 白日梦咖啡馆 API（D1 数据库版）
//
// 表结构见仓库根目录 schema.sql（换新库时先跑一次）。
// 需要的环境变量（Pages → Settings → Environment variables）：
//   AUTH_SECRET        必填，至少 32 位的随机字符串，用于签发登录令牌
//   DEEPSEEK_API_KEY   对话功能的密钥（该功能已下线，恢复时才需要）
//   CHAT_DAILY_LIMIT   可选，全站每日对话条数上限，默认 300，设为 0 表示不限制（同上）
//   TURNSTILE_SITE_KEY / TURNSTILE_SECRET  可选，两个都要配才会启用注册/登录人机验证
//
// 安全要点（改动说明）：
//   1. AUTH_SECRET 不再有硬编码兜底：没配置就不认任何会话，登录会直接报错提示去配置。
//   2. Cookie 加了 Secure。
//   3. 所有 JSON 响应默认 no-store，只有公开只读接口显式允许缓存。
//   4. 头像限制长度与协议；登录有失败次数限制；对话有全站每日预算。

// 幻梦牌的规则实现（与 public/games/quality/engine.js 是同一份文件，
// 由 preflight 的哈希校验保证不漂移）。它没有 import/export 语法，
// 作为副作用导入后挂在 globalThis.QCEngine 上。文件名带下划线 = 不会被当成路由。
import './_engine.js';

const COOKIE = 'daydream_session';
const ONE_DAY = 86400;
const MAX_BODY = 1024 * 1024;      // 请求体上限 1MB
const MAX_AVATAR = 64000;          // 头像字符串上限（约 46KB 图片）
/* 头像不再出现在列表接口里：数据库照旧存 data URL（单条，只给本人看），
   但留言板 / 文章评论这些「一次返回 N 条」的地方一律只给 /api/avatar/<uid>，
   浏览器可以长期缓存，也不会因为一条留言把接口撑到 1MB。 */
// 文章配图：单张上限。请求体整体被 MAX_BODY(1MB) 卡着，base64 会膨胀 4/3，
// 所以这里按解码后的字节算，留出编码余量。
const MAX_MEDIA = 700000;
const MAX_CONTENT = 200000;        // 单篇正文上限
const CHAT_PER_MINUTE = 15;        // 每个用户每分钟的对话条数
const LOGIN_MAX_FAILS = 10;        // 同一用户名在窗口内的最大失败次数
const LOGIN_WINDOW_MIN = 15;       // 登录失败统计窗口（分钟）
const MAX_PASSWORD_LEN = 128;      // 密码长度上限（防超长口令拖垮 PBKDF2 CPU）
const DUMMY_PW_SALT = '00112233445566778899aabbccddeeff';
const WEAK_PASSWORDS = new Set([
  '12345678', '123456789', '1234567890', '87654321', '00000000',
  'password', 'password1', 'password123', 'qwertyui', 'qwerty123',
  'abcd1234', 'abc12345', 'a1234567', '11111111', '88888888',
]);
const CHAT_PAGE_SIZE = 50;         // 留言默认每页条数
const CHAT_PAGE_MAX = 100;

// 头像地址（列表接口只发这个，不发 base64）
// 没有头像时回一张 1×1 透明 PNG：避免每个没设头像的用户都换来一次 404
const BLANK_PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='),
  (ch) => ch.charCodeAt(0)
);
const BLANK_PNG_HEADERS = {
  'Content-Type': 'image/png',
  'Content-Length': String(BLANK_PNG.length),
  'Cache-Control': 'public, max-age=300',
  'X-Content-Type-Options': 'nosniff',
};

function avatarURL(uid) {
  return uid ? '/api/avatar/' + uid : '';
}
// 把结果集里的 avatar 字段换成可缓存地址
function withAvatarURL(rows) {
  return (rows || []).map((r) => Object.assign({}, r, { avatar: avatarURL(r.user_id) }));
}

// 咖啡馆前台（AI 对话）开关：暂时下线。
//   false = /api/chat、/api/chat/config、/api/admin/chat-config 一律返回 404，
//           前端也已经没有入口（前端代码存档在 archive/chat-module.js）。
//   恢复方法见 archive/chat-module.js 顶部说明：把这里改成 true，再把前端接回去。
const CHAT_FEATURE = false;

const DEFAULT_PERSONA = '你是汐凪岛「白日梦咖啡馆」的咖啡师潮見柒乃。你安静少言，说话简短而温柔，偶尔带一点神秘感。你不追问来客的姓名，也不在意谁记得谁，你只是陪愿意坐下来的人聊几句。回答请用中文，尽量简短自然（一般不超过150字），像日常说话一样，不要说“作为一个AI/语言模型”之类的话。';
const DEFAULT_GREETING = '欢迎来到白日梦咖啡馆。今天想聊点什么？';

/* ---------- 错误：只有 HttpError 的 message 会返回给前端 ---------- */
class HttpError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

/* ---------- 基础工具 ---------- */
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}
// 公开只读接口：短缓存 + 后台续期，减轻 D1 读取
function jsonPublic(data, maxAge = 30) {
  return json(data, 200, { 'Cache-Control': `public, max-age=${maxAge}, stale-while-revalidate=300` });
}
function nowStr() { return new Date().toISOString().slice(0, 19).replace('T', ' '); }
function todayDateStr() { return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10); }
function yesterdayDateStr() { return new Date(Date.now() + 8 * 3600 * 1000 - 86400000).toISOString().slice(0, 10); }
function shownName(u) {
  if (!u) return '';
  return (u.display_name && String(u.display_name).trim()) || u.username || '';
}
function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    display_name: u.display_name || '',
    bio: u.bio || '',
    avatar: u.avatar || '',
    role: u.role,
    created_at: u.created_at,
    last_login: u.last_login || '',
    login_days: Number(u.login_days) || 1,
    streak_days: Number(u.streak_days) || 1,
    last_login_date: u.last_login_date || '',
  };
}
function parseCookies(req) {
  const h = req.headers.get('cookie') || '';
  const o = {};
  h.split(';').forEach(c => { const i = c.indexOf('='); if (i > -1) o[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return o;
}
function setCookie(token) { return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ONE_DAY * 7}`; }
function clearCookie() { return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`; }
const enc = new TextEncoder();
function toHex(buf) { return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); }
function encB64(obj) { return btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function decB64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return JSON.parse(atob(s)); }

/* ---------- 密钥：没有配置就拒绝，绝不回退到默认值 ---------- */
// 长度下限 16 位；短于 32 位会在日志里提醒一次（建议换成 32 位以上的随机串）。
// 注意：这里只做长度检查，不做强度检查——密钥的强度靠你自己挑选。
let warnedShortSecret = false;
function authSecret(env) {
  const s = env.AUTH_SECRET;
  if (!s || String(s).length < 16) {
    throw new HttpError('服务端未配置 AUTH_SECRET，请在 Cloudflare Pages 的环境变量里设置一个至少 16 位的字符串', 500);
  }
  const str = String(s);
  if (str.length < 32 && !warnedShortSecret) {
    warnedShortSecret = true;
    console.warn('AUTH_SECRET 长度只有 ' + str.length + ' 位，建议换成 32 位以上的随机串（openssl rand -hex 32）');
  }
  return str;
}

/* ---------- 密码（PBKDF2）与登录令牌（HMAC 签名） ---------- */
async function hashPassword(password, salt) {
  const km = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, km, 256);
  return toHex(bits);
}
async function makePasswordHash(password) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return salt + '$' + await hashPassword(password, salt);
}
function validatePasswordPolicy(pw, username) {
  const s = String(pw || '');
  if (s.length < 8) return '密码至少 8 位';
  if (s.length > MAX_PASSWORD_LEN) return '密码长度不能超过 128 位';
  const low = s.toLowerCase();
  if (username && low === String(username).trim().toLowerCase()) return '密码不能与用户名完全相同';
  if (/^(.)\1+$/.test(s)) return '密码过于简单，请换一组更安全的密码';
  if (WEAK_PASSWORDS.has(low)) return '密码过于常见，请换一组更安全的密码';
  return '';
}

function clientIp(request) {
  const cf = request.headers.get('cf-connecting-ip');
  if (cf && cf.trim()) return cf.trim().slice(0, 64);
  const xff = request.headers.get('x-forwarded-for');
  if (xff && xff.trim()) return xff.split(',')[0].trim().slice(0, 64);
  return '';
}

function checkSameOrigin(request, url) {
  const m = request.method;
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return null;
  const sfs = (request.headers.get('sec-fetch-site') || '').toLowerCase().trim();
  if (sfs === 'cross-site') return json({ error: '请求来源异常，已拦截' }, 403);
  const orig = (request.headers.get('origin') || '').trim();
  if (orig) {
    try {
      if (new URL(orig).origin !== url.origin) return json({ error: '请求来源异常，已拦截' }, 403);
    } catch (e) {
      return json({ error: '请求来源异常，已拦截' }, 403);
    }
  }
  return null;
}

async function hitRateLimit(env, scope, key, limit, windowSec) {
  if (!key) return { ok: true };
  const bucket = `${scope}:${key}`;
  const nowSec = Math.floor(Date.now() / 1000);
  try {
    const row = await env.DB.prepare('SELECT window_start, cnt FROM rate_limits WHERE bucket=?').bind(bucket).first();
    if (!row || nowSec - Number(row.window_start) >= windowSec) {
      await env.DB.prepare(
        'INSERT INTO rate_limits (bucket, window_start, cnt) VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET window_start=excluded.window_start, cnt=1'
      ).bind(bucket, nowSec).run();
      return { ok: true };
    }
    if (Number(row.cnt) >= limit) {
      return { ok: false, retryAfter: Math.max(1, windowSec - (nowSec - Number(row.window_start))) };
    }
    await env.DB.prepare('UPDATE rate_limits SET cnt=cnt+1 WHERE bucket=?').bind(bucket).run();
    return { ok: true };
  } catch (e) {
    return { ok: true };
  }
}

async function issueSessionToken(u, secret) {
  const tv = Number(u && u.token_version) || 1;
  return sign(encB64({ uid: u.id, tv, exp: Math.floor(Date.now() / 1000) + ONE_DAY * 7 }), secret);
}

// 定长比较，避免用 === 泄露前缀信息
function safeEqual(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function verifyPassword(password, stored) {
  const [salt, h] = (stored || '').split('$');
  if (!salt || !h) return false;
  return safeEqual(h, await hashPassword(password, salt));
}
async function sign(data, secret) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
  let s = ''; sig.forEach(b => s += String.fromCharCode(b));
  return data + '.' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function verifyToken(token, secret) {
  if (!token) return null;
  const dot = token.lastIndexOf('.');
  if (dot < 0) return null;
  const data = token.slice(0, dot), sigPart = token.slice(dot + 1);
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  try {
    let sig = sigPart.replace(/-/g, '+').replace(/_/g, '/'); while (sig.length % 4) sig += '=';
    const bytes = Uint8Array.from(atob(sig), c => c.charCodeAt(0));
    const ok = await crypto.subtle.verify('HMAC', key, bytes, enc.encode(data));
    if (!ok) return null;
    const p = decB64(data);
    if (p.exp < Date.now() / 1000) return null;
    return p;
  } catch (e) { return null; }
}

/* ---------- 正文格式转换 ---------- */
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}
/* ---------- 简易富文本标记 → HTML ----------
   ⚠️ 必须和 public/js/rich.js 里的 render() 保持一致：前端用它做实时预览，
      后端用它生成正式正文。两边不一致，作者看到的和发布的就不一样了。
      （测试里有一条"逐条比对两边输出"守这个。）
   先转义再套标签 —— 顺序反了的话，粘贴进来的 <script> 会被当成真标签执行。 */
var COLOR_NAME = { r: 'red', o: 'orange', y: 'yellow', g: 'green', c: 'cyan', b: 'blue', p: 'purple', m: 'mute', s: 'shine', a: 'abyss', d: 'digital', v: 'veil', w: 'whisper', x: 'corrupt', e: 'stele', h: 'void', moon: 'moon', veloria: 'veloria', aurea: 'aurea', chenhai: 'chenhai', tide: 'tide', star: 'star', amber: 'amber' };

function richInline(s) {
  return escapeHtml(String(s == null ? '' : s))
    .replace(/\{\{([rybgocpmsadvwxeh]|moon|veloria|aurea|chenhai|tide|star|amber)\|([^{}]+)\}\}/g, function (m, k, t) {
      return '<span class="t-' + COLOR_NAME[k] + '">' + t + '</span>';
    })
          .replace(/\[\[([^\[\]|]+)(?:\|([^\[\]]+))?\]\]/g, function (m, target, label) {
        const t = String(target).trim();
        const show = String(label || target).trim();
        return '<a class="wiki" href="#/wiki/' + encodeURIComponent(t) + '">' + show + '</a>';
      })
      // 高亮：==文字==（像用荧光笔划了一道）/ 划掉：~~文字~~
      .replace(/==([^=\n]+)==/g, '<mark class="hl">$1</mark>')
      .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
      // 涂黑：%%文字%%（读的时候点一下才显形）
      .replace(/%%([^%\n]+)%%/g, '<span class="rc-redact" tabindex="0" title="点一下显形">$1</span>')
      // 相对放大：^^文字^^（比正文大一号，正文是 17px，这里是 1.16 倍）
      .replace(/\^\^([^^\n]+)\^\^/g, '<span class="fs-up">$1</span>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
}
function richParas(buf, cls) {
  return buf.map(b => b.trim()).filter(Boolean)
    .map(b => '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + richInline(b) + '</p>')
    .join('');
}
function richCard(head, buf) {
  const parts = String(head || '').split('|');
  const name = (parts[0] || '').trim();
  const note = (parts[1] || '').trim();
  const lines = buf.slice();
  let meta = '';
  if (lines.length && /^@\s?/.test(lines[0].trim())) meta = lines.shift().trim().replace(/^@\s?/, '');
  return '<div class="char-block">' +
    ((name || note)
      ? '<div class="char-head">' +
        (name ? '<span class="char-name">' + richInline(name) + '</span>' : '') +
        (note ? '<span class="char-note">' + richInline(note) + '</span>' : '') +
        '</div>'
      : '') +
    (meta ? '<p class="char-meta">' + richInline(meta) + '</p>' : '') +
    richParas(lines, 'char-desc') +
    '</div>';
}
function richNote(head, buf) {
  return '<div class="rc-note">' +
    (head ? '<p class="rc-note-title">' + richInline(head) + '</p>' : '') +
    richParas(buf) +
    '</div>';
}
function richToHtml(text) {
  const src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
  const lines = src.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const t = raw.trim();
    if (!t) { i++; continue; }

    const img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(t);
    if (img) {
      out.push('<figure><img src="' + img[2] + '" alt="' + escapeHtml(img[1]) + '" loading="lazy" decoding="async">' +
        (img[1] ? '<figcaption>' + escapeHtml(img[1]) + '</figcaption>' : '') + '</figure>');
      i++; continue;
    }
    if (/^(?:-\s*){3,}$/.test(t) || /^(?:\*\s*){3,}$/.test(t)) { out.push('<hr>'); i++; continue; }

    const h = /^(#{2,3})\s+(.+)$/.exec(t);
    if (h) {
      const lv = h[1].length;
      out.push('<h' + lv + '>' + richInline(h[2]) + '</h' + lv + '>');
      i++; continue;
    }
    if (/^>\s?/.test(t)) {
      const q = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '').trim()); i++; }
      out.push('<blockquote>' + richParas(q) + '</blockquote>');
      continue;
    }
      // 场景分隔：单独一行 :::scene，不需要收尾
      if (/^:::scene\s*$/.test(t)) {
        out.push('<div class="rc-scene" role="separator">\u2767</div>');
        i++; continue;
      }
      // 对白 / 书信 / 剧透折叠（后者用原生 <details>，不需要任何 JS）
      var blk4 = /^:::(say|letter|spoiler)\s*(.*)$/.exec(t);
      if (blk4) {
        var kind4 = blk4[1], head4 = blk4[2].trim(), buf4 = [];
        i++;
        while (i < lines.length && lines[i].trim() !== ':::') { buf4.push(lines[i]); i++; }
        i++;
        if (kind4 === 'say') {
          var sp4 = head4.split('|');
          var who4 = (sp4[0] || '').trim(), note4 = (sp4[1] || '').trim();
          out.push('<div class="rc-say">' + (who4 ? '<span class="rc-say-who">' + richInline(who4) + '</span>' : '')
            + (note4 ? '<span class="rc-say-note">' + richInline(note4) + '</span>' : '')
            + '<div class="rc-say-body">' + richParas(buf4) + '</div></div>');
        } else if (kind4 === 'letter') {
          var lp4 = head4.split('|');
          var lh4 = (lp4[0] || '').trim(), ls4 = (lp4[1] || '').trim();
          out.push('<div class="rc-letter">' + (lh4 ? '<div class="rc-letter-head">' + richInline(lh4) + '</div>' : '')
            + '<div class="rc-letter-body">' + richParas(buf4) + '</div>'
            + (ls4 ? '<div class="rc-letter-sign">' + richInline(ls4) + '</div>' : '') + '</div>');
        } else {
          out.push('<details class="rc-spoiler"><summary>' + (head4 ? richInline(head4) : '剧透预警')
            + '</summary><div class="rc-spoiler-body">' + richParas(buf4) + '</div></details>');
        }
        continue;
      }
      // 题记 / 档案 / 便签 / 低语 / 印章：都有 ::: 收尾
      var blk5 = /^:::(epi|doc|memo|whisper|seal)\s*(.*)$/.exec(t);
      if (blk5) {
        var kind5 = blk5[1], head5 = blk5[2].trim(), buf5 = [];
        i++;
        while (i < lines.length && lines[i].trim() !== ':::') { buf5.push(lines[i]); i++; }
        i++;
        if (kind5 === 'epi') {
          out.push('<div class="rc-epi">' + richParas(buf5) + (head5 ? '<cite>' + richInline(head5) + '</cite>' : '') + '</div>');
        } else if (kind5 === 'doc') {
          out.push('<div class="rc-doc">' + (head5 ? '<div class="rc-doc-head">' + richInline(head5) + '</div>' : '')
            + '<div class="rc-doc-body">' + richParas(buf5) + '</div></div>');
        } else if (kind5 === 'memo') {
          out.push('<div class="rc-memo">' + (head5 ? '<div class="rc-memo-head">' + richInline(head5) + '</div>' : '')
            + '<div class="rc-memo-body">' + richParas(buf5) + '</div></div>');
        } else if (kind5 === 'whisper') {
          out.push('<div class="rc-whisper">' + richParas(buf5) + '</div>');
        } else {
          out.push('<div class="rc-seal"><span>' + richInline(head5 || buf5.join(' ') || '印') + '</span></div>');
        }
        continue;
      }
      // 消息 / 日志 / 黑板 / 广播 / 梦境：都有 ::: 收尾
      var blk7 = /^:::(msg|log|board|broadcast|dream)\s*(.*)$/.exec(t);
      if (blk7) {
        var kind7 = blk7[1], head7 = blk7[2].trim(), buf7 = [];
        i++;
        while (i < lines.length && lines[i].trim() !== ':::') { buf7.push(lines[i]); i++; }
        i++;
        // 空块（点了按钮又把内容删光）不留空壳
        if (!buf7.some(function (line) { return String(line).trim(); })) continue;
        if (kind7 === 'msg') {
          var msgRows = buf7.map(function (line) {
            var s7 = String(line).trim();
            if (!s7) return '';
            var m7 = /^([^：:]{1,12})[：:]\s*(.*)$/.exec(s7);
            var sys7 = /^[-·]\s*(.*)$/.exec(s7);
            if (sys7) return '<div class="rc-msg-sys">' + richInline(sys7[1]) + '</div>';
            if (!m7) return '<div class="rc-msg-sys">' + richInline(s7) + '</div>';
            var who7 = m7[1].trim(), body7 = m7[2].trim(), mine7 = !!head7 && who7 === head7;
            return '<div class="rc-msg-row' + (mine7 ? ' is-me' : '') + '">'
              + (mine7 ? '' : '<span class="rc-msg-who">' + richInline(who7) + '</span>')
              + '<div class="rc-msg-b">' + richInline(body7) + '</div></div>';
          }).join('');
          out.push('<div class="rc-msg">' + msgRows + '</div>');
        } else if (kind7 === 'log') {
          var logRows = buf7.map(function (line) {
            var s7 = String(line).trim();
            if (!s7) return '';
            var m7 = /^(\d{1,2}:\d{2}(?::\d{2})?)\s*(.*)$/.exec(s7);
            return '<p class="rc-log-line">' + (m7
              ? '<span class="rc-log-t">' + m7[1] + '</span>' + richInline(m7[2])
              : '<span class="rc-log-t">·</span>' + richInline(s7)) + '</p>';
          }).join('');
          out.push('<div class="rc-log">' + (head7 ? '<div class="rc-log-head">' + richInline(head7) + '</div>' : '') + logRows + '</div>');
        } else if (kind7 === 'board') {
          out.push('<div class="rc-board">' + (head7 ? '<div class="rc-board-head">' + richInline(head7) + '</div>' : '') + richParas(buf7) + '</div>');
        } else if (kind7 === 'broadcast') {
          out.push('<div class="rc-broadcast">' + (head7 ? '<div class="rc-broadcast-head">' + richInline(head7) + '</div>' : '') + richParas(buf7) + '</div>');
        } else {
          out.push('<div class="rc-dream">' + richParas(buf7) + '</div>');
        }
        continue;
      }
      // 版式块：居中 / 放大 / 缩小 / 手写体 / 楷体（都要 ::: 收尾）
      // 可以叠着写：:::center big 就是「既居中又放大」，同一行里写几个都行
      var blk6 = /^:::(center|big|small|hw|kai)((?:\s+(?:center|big|small|hw|kai))*)\s*$/.exec(t);
      if (blk6) {
        var LAY6 = { center: 'rc-center', big: 'rc-big', small: 'rc-small', hw: 'rc-hw', kai: 'rc-kai' };
        var kinds6 = (blk6[1] + blk6[2]).split(/\s+/).filter(Boolean);
        var cls6 = kinds6.map(function (k) { return LAY6[k]; }).join(' ');
        var buf6 = [];
        i++;
        while (i < lines.length && lines[i].trim() !== ':::') { buf6.push(lines[i]); i++; }
        i++;
        out.push('<div class="' + cls6 + '">' + richParas(buf6) + '</div>');
        continue;
      }
      // 静默 / 时间标：单行，不需要收尾
      var beat = /^:::beat\s*(.*)$/.exec(t);
      if (beat) { out.push('<div class="rc-beat">' + richInline(beat[1].trim() || '·') + '</div>'); i++; continue; }
      var tm = /^:::time\s+(.+)$/.exec(t);
      if (tm) { out.push('<div class="rc-time"><span>' + richInline(tm[1].trim()) + '</span></div>'); i++; continue; }
      const blk = /^:::(card|note)\s*(.*)$/.exec(t);
    if (blk) {
      const kind = blk[1], head = blk[2].trim(), buf = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') { buf.push(lines[i]); i++; }
      i++;
      out.push(kind === 'card' ? richCard(head, buf) : richNote(head, buf));
      continue;
    }
    let html = richInline(t);
    while (/ {2}$/.test(lines[i]) && i + 1 < lines.length && lines[i + 1].trim()) {
      i++;
      html += '<br>' + richInline(lines[i].trim());
    }
    out.push('<p>' + html + '</p>');
    i++;
  }
  return out.join('\n');
}

// 纯文本 → HTML（后台粘贴正文用）。默认转义，避免粘贴进来的 <script> 被当成标签执行。
//   整篇一个空行都没有 → 每行自动算一段（从 Word / 网页直接粘过来就是这种形态，作者不用手动补空行）
//   整篇有空行        → 按空行分段，段内的单个换行保留为 <br>
// 这样"手动粘贴"和"Word 导入"两条路径都能自动分段，旧文重新编辑也不会变形。
function plainToHtml(text) {
  const src = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
  if (!src) return '';
  const blocks = /\n[ \t]*\n/.test(src) ? src.split(/\n[ \t]*\n+/) : src.split('\n');
  return blocks.map(b => {
    b = b.trim();
    return b ? '<p>' + escapeHtml(b).replace(/\n/g, '<br>') + '</p>' : '';
  }).join('');
}
function htmlToPlain(h) {
  return (h || '').replace(/<\/p>/g, '\n\n').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
// 后台表单：勾了「原始 HTML」就原样存，否则交给 plainToHtml 自动分段
function makeContent(body) {
  // 富文本模式：编辑器把标记原文放在 source 里，正文 HTML 由后端统一生成
  if (typeof body.source === 'string' && body.raw_html !== true) {
    return richToHtml(body.source).slice(0, MAX_CONTENT);
  }
  const raw = String(body.content || '').trim();
  if (body.raw_html === true) return raw.slice(0, MAX_CONTENT);
  return plainToHtml(raw);
}
// 标记原文：只有富文本模式才存；切到原始 HTML 模式就清空，
// 否则下次打开编辑器会拿旧的标记覆盖掉刚写的 HTML。
function makeSource(body) {
  return (typeof body.source === 'string' && body.raw_html !== true)
    ? body.source.slice(0, MAX_CONTENT) : '';
}
// 判断正文里是否有 <p>/<br> 之外的富文本结构（用于后台自动切换 HTML 模式）
function looksRich(html) {
  return /<(div|h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|blockquote|section|article|figure|figcaption|span|strong|em|b|i|u|img|a|hr|pre|code)\b/i.test(html || '');
}
// 目录用的短摘要：先截断 HTML，再转纯文本，再截 42 字
function makeExcerpt(head) {
  const plain = htmlToPlain(String(head || '')).replace(/<[^>]*$/, '')
    .replace(/^[\s」』）】"'”’]+/, '');   // 别以右引号开头
  return plain.length > 42 ? plain.slice(0, 42) + '…' : plain;
}

/* 把正文切成「可以当引文的句子」。
   正文用「」当双引号，句末标点后面经常紧跟一个 」——
   要是直接在 。！？… 后面切，下一句就会以 」 开头，招牌上看着像个错字。
   所以：句末标点后面紧跟右引号时不切，并把句子开头的右引号/标点洗掉。 */
function quoteSentences(plain) {
  const text = String(plain || '');
  const END = '。！？…';
  const CLOSE = '」』）】"\'”’';   // 引号/括号的右半边
  const out = [];
  let buf = '';
  let depth = 0;                   // 「 的嵌套层数：>0 表示正处在一句对话里
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    buf += ch;
    if (ch === '「' || ch === '『') depth++;
    else if (ch === '」' || ch === '』') depth = Math.max(0, depth - 1);
    // 一段对话刚好在这里收尾（……。」）也算一个完整的切点
    if ((ch === '」' || ch === '』') && depth === 0 && END.indexOf(text[i - 1]) >= 0) {
      while (i + 1 < text.length && CLOSE.indexOf(text[i + 1]) >= 0) { buf += text[++i]; }
      out.push(buf);
      buf = '';
      continue;
    }
    if (depth > 0 || END.indexOf(ch) < 0) continue;
    // 句末标点：把后面紧跟的右引号一起收进来再切，别让下一句以 」 开头
    while (i + 1 < text.length && CLOSE.indexOf(text[i + 1]) >= 0) { buf += text[++i]; }
    out.push(buf);
    buf = '';
  }
  if (buf.trim()) out.push(buf);
  return out
    .map(s => s.replace(/^[\s」』）】"'”’，。！？…、；：]+/, '').trim())
    .filter(s => s && !/^[」』）】"'”’，。！？…、；：]+$/.test(s));
}

/* ---------- 表结构：每个 isolate 只检查一次（不再是每个请求都建表） ---------- */
let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  // 老库没有 articles.source（富文本编辑器的标记原文），这里补一下。
  // 注意：别用 PRAGMA table_info 去探测 —— D1 上那条会抛错（被 catch 吞掉后
  // 字段就永远加不上，表现为 SELECT source 直接 500）。直接 ALTER 最省事：
  // 字段已存在时这条会报错，忽略即可；表还不存在则交给下面的建表语句。
  try { await env.DB.prepare('ALTER TABLE articles ADD COLUMN source TEXT').run(); } catch (e) {}
  // 卡片简介（可单独编辑，避免卡片上剧透正文）
  try { await env.DB.prepare('ALTER TABLE articles ADD COLUMN summary TEXT').run(); } catch (e) {}
  /* 设定篇的标签：类型复用 chapter_title（设定类文章本来不用章标题），
     标签另开一列，逗号分隔。老库自动补列。 */
  try { await env.DB.prepare('ALTER TABLE articles ADD COLUMN tags TEXT').run(); } catch (e) {}
  /* 设定的公开性：0 = 公开，1 = 锁定。锁定的设定在列表里只露名字，读不到正文。 */
  try { await env.DB.prepare('ALTER TABLE articles ADD COLUMN locked INTEGER').run(); } catch (e) {}
  /* 最后登录时间、外显 ID（昵称）、个性签名与按自然日累计的登录天数 */
  try { await env.DB.prepare('ALTER TABLE users ADD COLUMN last_login TEXT').run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE users ADD COLUMN display_name TEXT').run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE users ADD COLUMN bio TEXT').run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE users ADD COLUMN login_days INTEGER NOT NULL DEFAULT 1').run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE users ADD COLUMN streak_days INTEGER NOT NULL DEFAULT 1').run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE users ADD COLUMN last_login_date TEXT').run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1').run(); } catch (e) {}

  /* 小游戏的分数表：一款游戏一个榜，取每个用户的最高分排前五 */
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT, game TEXT NOT NULL, user_id INTEGER, username TEXT, score INTEGER NOT NULL, created_at TEXT)'
    ).run();
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_scores_game ON scores (game, score DESC)').run();
    /* 幻梦牌的段位：每人一行，服务端保存（跨设备）。rating 是段位分。 */
    await env.DB.prepare(
    'CREATE TABLE IF NOT EXISTS game_rank (game TEXT NOT NULL, user_id INTEGER NOT NULL, username TEXT, rating INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, updated_at TEXT, PRIMARY KEY (game, user_id))'
    ).run();
    /* 连胜：服务端也记一份，连胜奖励按这里的数算（跨设备一致）。老库自动补列。 */
    try { await env.DB.prepare('ALTER TABLE game_rank ADD COLUMN streak INTEGER NOT NULL DEFAULT 0').run(); } catch (e) { /* 已经有了 */ }
  } catch (e) {}
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS chat_usage (user_id INTEGER PRIMARY KEY, minute INTEGER NOT NULL, cnt INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS chat_daily (day INTEGER PRIMARY KEY, cnt INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS login_attempts (username TEXT PRIMARY KEY, window_minute INTEGER NOT NULL, fails INTEGER NOT NULL)`),
    /* 幻梦牌双人对局：房间 + 出牌记录（局面靠 seed 重放，不落库） */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS pvp_rooms (
      code TEXT PRIMARY KEY, host_id INTEGER NOT NULL, host_name TEXT,
      guest_id INTEGER, guest_name TEXT, seed INTEGER NOT NULL, t0 INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'waiting', winner TEXT, reason TEXT,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS pvp_moves (
      code TEXT NOT NULL, round_no INTEGER NOT NULL, side TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'play',
      cards TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (code, round_no, side, kind))`),
    /* 文章配图：后台直接上传的本地图片，base64 存在 D1 里，由 /api/media/<id> 发出去。
       图片内容一旦写进去就不会改，所以读的时候可以给 immutable 的长缓存。 */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, name TEXT, mime TEXT NOT NULL,
      bytes INTEGER NOT NULL, width INTEGER, height INTEGER, data TEXT NOT NULL, created_at TEXT)`),
    /* 柒乃的八音盒：只存"指向"，音频本体不放数据库（D1 放不下几 MB 的音频） */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS music (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      artist TEXT NOT NULL DEFAULT '',
      src TEXT NOT NULL,
      sort INTEGER NOT NULL DEFAULT 0,
      album_id INTEGER,
      lyrics TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ''
    )`),
    /* 八音盒专辑：歌可以分到不同专辑里 */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS albums (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sort INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ''
    )`),
    /* 友链与角色卡建表提前到 ensureSchema，避免每次请求重复跑 DDL */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      desc TEXT,
      icon TEXT,
      sort INTEGER DEFAULT 0,
      locked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS characters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      intro TEXT,
      initial TEXT,
      accent TEXT,
      edge TEXT,
      cover TEXT,
      texture TEXT,
      font TEXT,
      mark TEXT,
      sort INTEGER DEFAULT 0,
      locked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT
    )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_pvp_host ON pvp_rooms (host_id)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_pvp_guest ON pvp_rooms (guest_id)`),
    /* 幻梦牌 · 星愿茶话厅：每个账号独立云端同步茶印与各角色战绩 */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS tea_progress (
      user_id INTEGER PRIMARY KEY,
      username TEXT,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT
    )`),
    /* 幻梦牌 · 梦境远征：每个账号独立云端同步梦旅勋章、佩戴牌匾、全模式卡背与通关统计 */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS rogue_progress (
      user_id INTEGER PRIMARY KEY,
      username TEXT,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT
    )`),
    /* 7の小屋（创作者个人站）：云端内容存档与公开匿名提问箱（与主站小说表严格隔离） */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS room_state (
      id INTEGER PRIMARY KEY,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS room_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL DEFAULT '',
      created INTEGER NOT NULL
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS room_hidden_questions (
      question_id INTEGER PRIMARY KEY
    )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_room_questions_time ON room_questions (created)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS rate_limits (
      bucket TEXT PRIMARY KEY,
      window_start INTEGER NOT NULL,
      cnt INTEGER NOT NULL
    )`),
  ]);
  // 老库补列
  try { await env.DB.prepare('ALTER TABLE music ADD COLUMN album_id INTEGER').run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE music ADD COLUMN lyrics TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE links ADD COLUMN desc TEXT').run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE links ADD COLUMN icon TEXT').run(); } catch (e) {}
  for (const col of ['locked INTEGER NOT NULL DEFAULT 0', 'edge TEXT', 'cover TEXT', 'texture TEXT']) {
    try { await env.DB.prepare('ALTER TABLE characters ADD COLUMN ' + col).run(); } catch (e) {}
  }
  schemaReady = true;
}

/* ---------- 设置项（管理员配置对话人格等） ---------- */
async function getSetting(env, key, def) {
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(key).first();
  return r ? r.value : def;
}
function setSettingStmt(env, key, value) {
  return env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key, value);
}
async function setSetting(env, key, value) {
  await setSettingStmt(env, key, value).run();
}

/* ---------- 对话限流：每用户每分钟 + 全站每天 ---------- */
async function chatRateLimit(env, userId) {
  const minute = Math.floor(Date.now() / 60000);
  const row = await env.DB.prepare('SELECT * FROM chat_usage WHERE user_id=?').bind(userId).first();
  if (!row) {
    await env.DB.prepare('INSERT INTO chat_usage (user_id, minute, cnt) VALUES (?,?,?)').bind(userId, minute, 1).run();
    return true;
  }
  if (row.minute === minute) {
    if (row.cnt >= CHAT_PER_MINUTE) return false;
    await env.DB.prepare('UPDATE chat_usage SET cnt=cnt+1 WHERE user_id=?').bind(userId).run();
    return true;
  }
  await env.DB.prepare('UPDATE chat_usage SET minute=?, cnt=1 WHERE user_id=?').bind(minute, userId).run();
  return true;
}
async function chatDailyAllow(env) {
  const limit = parseInt(env.CHAT_DAILY_LIMIT || '300', 10);
  if (!isNaN(limit) && limit <= 0) return true;   // 设 0 = 不限制
  const cap = isNaN(limit) ? 300 : limit;
  const day = Math.floor(Date.now() / 86400000);
  const row = await env.DB.prepare('SELECT * FROM chat_daily WHERE day=?').bind(day).first();
  if (!row) {
    await env.DB.prepare('INSERT INTO chat_daily (day, cnt) VALUES (?,?)').bind(day, 1).run();
    return true;
  }
  if (row.cnt >= cap) return false;
  await env.DB.prepare('UPDATE chat_daily SET cnt=cnt+1 WHERE day=?').bind(day).run();
  return true;
}

/* ---------- 登录失败限制 ---------- */
async function loginFails(env, username) {
  const row = await env.DB.prepare('SELECT * FROM login_attempts WHERE username=?').bind(username).first();
  if (!row) return 0;
  if (Math.floor(Date.now() / 60000) - row.window_minute >= LOGIN_WINDOW_MIN) return 0;
  return row.fails;
}
async function loginFail(env, username) {
  const now = Math.floor(Date.now() / 60000);
  const row = await env.DB.prepare('SELECT * FROM login_attempts WHERE username=?').bind(username).first();
  if (!row || now - row.window_minute >= LOGIN_WINDOW_MIN) {
    await env.DB.prepare('INSERT INTO login_attempts (username, window_minute, fails) VALUES (?,?,1) ON CONFLICT(username) DO UPDATE SET window_minute=excluded.window_minute, fails=1')
      .bind(username, now).run();
  } else {
    await env.DB.prepare('UPDATE login_attempts SET fails=fails+1 WHERE username=?').bind(username).run();
  }
}
async function loginClear(env, username) {
  await env.DB.prepare('DELETE FROM login_attempts WHERE username=?').bind(username).run();
}

/* ---------- 人机验证（可选，配了 TURNSTILE_SECRET 才生效） ---------- */
async function verifyTurnstile(env, request, body) {
  const secret = env.TURNSTILE_SECRET;
  if (!secret) return;
  const token = (body && body.turnstile_token) || '';
  if (!token) throw new HttpError('请先完成人机验证', 400);
  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  const ip = request.headers.get('cf-connecting-ip');
  if (ip) form.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!data || !data.success) throw new HttpError('人机验证失败，请重试', 400);
}

/* ---------- 调用 DeepSeek ---------- */
async function callDeepSeek(env, messages) {
  const key = env.DEEPSEEK_API_KEY || '';
  if (!key) throw new Error('对话服务未配置（缺少 DEEPSEEK_API_KEY）');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60000);
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({ model: 'deepseek-chat', messages, temperature: 0.8, max_tokens: 500 }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      let detail = '';
      try { const j = await res.json(); detail = (j.error && j.error.message) || ''; } catch (e) {}
      throw new Error('对话服务出错了（' + res.status + '）' + (detail ? '：' + detail : ''));
    }
    const data = await res.json();
    const reply = ((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '').trim();
    if (!reply) throw new Error('对话服务返回为空');
    return reply;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('对话服务响应超时，请稍后再试');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function touchUserVisit(env, u, force) {
  if (!u) return;
  try {
    const today = todayDateStr();
    const now = nowStr();
    if (u.last_login_date !== today) {
      const prevDays = Number(u.login_days) || 0;
      const nextDays = u.last_login_date ? prevDays + 1 : Math.max(1, prevDays);
      const nextStreak = u.last_login_date === yesterdayDateStr()
        ? (Number(u.streak_days) || 0) + 1
        : 1;
      await env.DB.prepare('UPDATE users SET last_login=?, login_days=?, streak_days=?, last_login_date=? WHERE id=?')
        .bind(now, nextDays, nextStreak, today, u.id).run();
      u.last_login = now;
      u.login_days = nextDays;
      u.streak_days = nextStreak;
      u.last_login_date = today;
      return;
    }
    const t = u.last_login ? Date.parse(String(u.last_login).replace(' ', 'T') + 'Z') : 0;
    if (force || !t || Date.now() - t > 3600 * 1000) {
      await env.DB.prepare('UPDATE users SET last_login=? WHERE id=?').bind(now, u.id).run();
      u.last_login = now;
    }
  } catch (e) { /* 写失败不影响请求 */ }
}

async function currentUser(env, request) {
  // 没配置 AUTH_SECRET 时：不认任何会话（也不回退到默认密钥），公开阅读仍可用
  let secret;
  try { secret = authSecret(env); } catch (e) { return null; }
  const cookies = parseCookies(request);
  const payload = await verifyToken(cookies[COOKIE], secret);
  if (!payload) return null;
  const u = await env.DB.prepare('SELECT id, username, display_name, bio, avatar, role, created_at, last_login, login_days, streak_days, last_login_date, token_version FROM users WHERE id=?').bind(payload.uid).first();
  if (!u) return null;
  const dbTv = Number(u.token_version) || 1;
  // 兼容本次上线前签发的老会话（payload.tv 未定义时仅当 dbTv === 1 放行；一旦改密/全端下线/重置密码，dbTv >= 2 立即全部作废）
  if (payload.tv !== undefined) {
    if (Number(payload.tv) !== dbTv) return null;
  } else if (dbTv > 1) {
    return null;
  }
  await touchUserVisit(env, u, false);
  return publicUser(u);
}

async function readBody(request) { try { return await request.json(); } catch (e) { return {}; } }

/* ---------- 主入口 ---------- */
/* ---------- 幻梦牌 · 双人对局（PvP，异步轮流出牌） ----------
   两张表：pvp_rooms（房间元信息）+ pvp_moves（每人每回合一行，主键互不冲突）。
   局面不落库 —— 服务端拿 seed + 出牌记录重放（engine.pvpReplay），
   所以对手手牌永远不出服务端；两个客户端也不可能算出不同结果。 */
const PVP_ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';   // 去掉 0/O/1/I，念的时候不混
const PVP_ROOMS_PER_USER = 20;                          // 一个人最多同时挂着几个未结束的房间
const PVP_TTL_MS = 3 * 3600 * 1000;                     // 3 小时没人动就自动作废（并顺手清掉）

function pvpNewCode() {
  const buf = new Uint8Array(6);
  crypto.getRandomValues(buf);
  let s = '';
  for (const b of buf) s += PVP_ALPHA[b % PVP_ALPHA.length];
  return s;
}
/* 段位名字：和前端、和 /games/rank 共用同一张阶梯表 */
function rankTier(rating) {
  if (rating >= 6000) return '白日梦掌梦人';
  if (rating >= 4200) return '清醒造梦官';
  if (rating >= 3000) return '日光调梦师';
  if (rating >= 2000) return '梦游咖啡师';
  if (rating >= 1200) return '半醒学徒';
  if (rating >= 500) return '云游熟客';
  return '浅眠初客';
}
async function pvpRankOf(env, userId) {
  if (!userId) return null;
  const r = await env.DB.prepare("SELECT rating FROM game_rank WHERE game='quality' AND user_id=?").bind(userId).first();
  const rating = (r && r.rating) || 0;
  return { rating, tier: rankTier(rating) };
}

function pvpLabel(c) { return c.blank ? '空白' : c.type + c.q + c.pts; }
function pvpCard(c, round) {
  return {
    id: c.id, type: c.type, q: c.q, pts: c.pts, blank: !!c.blank,
    cd: c.cdUntil === undefined ? 0 : Math.max(0, c.cdUntil - round + 1),
  };
}
// 读出房间 + 动作记录（按回合聚合：出牌 / 弃牌各一条）
async function pvpLoad(env, code) {
  const room = await env.DB.prepare('SELECT * FROM pvp_rooms WHERE code=?').bind(code).first();
  if (!room) return null;
  // 过期房间当作不存在：3 小时没人动就作废，不用定时任务清理
  const ts = Date.parse(String(room.updated_at || '').replace(' ', 'T') + 'Z');
  if (Number.isFinite(ts) && Date.now() - ts > PVP_TTL_MS) return null;
  const rows = await env.DB.prepare(
    'SELECT round_no, side, kind, cards FROM pvp_moves WHERE code=? ORDER BY round_no ASC'
  ).bind(code).all();
  const map = new Map();
  const rematch = { host: false, guest: false };   // 结算后点了「再来一局」的一方
  for (const m of ((rows && rows.results) || [])) {
    // round_no=0 的那几行不是出牌记录，是「想再来一局」的旗标
    if (m.kind === 'rematch') {
      if (m.side === 'host' || m.side === 'guest') rematch[m.side] = true;
      continue;
    }
    const n = Number(m.round_no);
    let cur = map.get(n);
    if (!cur) { cur = { round: n }; map.set(n, cur); }
    let arr = null;
    try { arr = JSON.parse(m.cards); } catch (e) { continue; }
    if (m.kind === 'discard') cur[m.side + 'Drop'] = arr;
    else cur[m.side] = arr;
  }
  return { room, rounds: [...map.values()].sort((a, b) => a.round - b.round), rematch };
}
// 已结算回合的明细（按"你 / 对方"重新翻译一遍，engine 里 host 恒为 me）
function pvpHistory(resolved, mineIsHost) {
  return resolved.map((it) => {
    const mine = mineIsHost ? it.mine : it.theirs;
    const theirs = mineIsHost ? it.theirs : it.mine;
    const r = it.res.result;
    return {
      r: it.round,
      mine: mine.map(pvpLabel),
      theirs: theirs.map(pvpLabel),
      mp: mineIsHost ? it.res.pP : it.res.aP,
      op: mineIsHost ? it.res.aP : it.res.pP,
      res: r === 'tie' ? 'tie' : ((r === 'me') === mineIsHost ? 'me' : 'ai'),
      fx: (it.res.sk || []).map((x) => ((x.side === 'me') === mineIsHost ? 'me' : 'opp')),
    };
  });
}

function pvpLast(resolved, mineIsHost) {
  if (!resolved.length) return null;
  const it = resolved[resolved.length - 1];
  const mine = mineIsHost ? it.mine : it.theirs;
  const theirs = mineIsHost ? it.theirs : it.mine;
  const r = it.res.result;
  return {
    r: it.round,
    mine: mine.map((c) => ({ id: c.id, type: c.type, q: c.q, pts: c.pts, blank: !!c.blank })),
    theirs: theirs.map((c) => ({ id: c.id, type: c.type, q: c.q, pts: c.pts, blank: !!c.blank })),
    mp: mineIsHost ? it.res.pP : it.res.aP,
    op: mineIsHost ? it.res.aP : it.res.pP,
    res: r === 'tie' ? 'tie' : ((r === 'me') === mineIsHost ? 'me' : 'ai'),
    fx: (it.res.sk || []).map((x) => ({ side: ((x.side === 'me') === mineIsHost) ? 'me' : 'ai', type: x.type, name: x.name })),
  };
}

async function pvpViewFull(env, loaded, user) {
  const room = loaded.room;
  const [h, g] = await Promise.all([pvpRankOf(env, room.host_id), pvpRankOf(env, room.guest_id)]);
  return pvpView(loaded, user, { host: h, guest: g });
}

function pvpView(loaded, user, ranks) {
  const E = globalThis.QCEngine;
  const { room, rounds } = loaded;
  const want = loaded.rematch || {};      // { host:true, guest:true }
  const rank = ranks || {};
  const isHost = !!(user && user.id === room.host_id);
  const isGuest = !!(user && room.guest_id && user.id === room.guest_id);
  const replay = E.pvpReplay(room.seed, room.t0, rounds);
  const { g, resolved } = replay;
  const done = g.over || room.status === 'done';
  const cur = rounds.find((r) => r.round === g.round) || {};
  const mySide = isHost ? 'host' : 'guest';
  const oppSide = isHost ? 'guest' : 'host';
  // 已经盖在桌上的牌不再留在手里：否则同一张牌会在「手牌」和「牌桌」各出现一次，
  // 客户端乐观出牌后也会因为服务端又把它塞回手里而闪一下。
  const minusCommitted = (list, ids) => {
    const s = new Set((ids || []).map(String));
    return s.size ? list.filter((c) => !s.has(String(c.id))) : list;
  };
  const myHand = minusCommitted(isHost ? g.me.hand : (isGuest ? g.ai.hand : []), cur[mySide]);
  const oppCount = minusCommitted(isHost ? g.ai.hand : (isGuest ? g.me.hand : []), cur[oppSide]).length;
  const myDiscard = done ? 0 : (isHost ? replay.need : replay.needAi);
  const oppDiscard = done ? 0 : (isHost ? replay.needAi : replay.need);

  let winner = null;
  if (done) {
    const w = room.status === 'done' && room.winner
      ? room.winner
      : (g.winner === 'me' ? 'host' : g.winner === 'ai' ? 'guest' : 'draw');
    winner = w === 'draw' ? 'draw' : (w === mySide ? 'you' : 'opp');
  }
  // 有人点了「退出本局」：房间判给留下的一方，reason 记成 left（认输是另一条路）
  const left = done && room.reason === 'left';
  const leftSide = left ? (room.winner === 'host' ? 'guest' : 'host') : null;
  return {
    ok: true,
    code: room.code,
    status: left ? 'left' : (done ? 'done' : (room.guest_id ? 'playing' : 'waiting')),
    seat: isHost ? 'host' : (isGuest ? 'guest' : null),
    round: g.round,
    host: { name: room.host_name || '房主', tier: (rank.host && rank.host.tier) || '', rating: (rank.host && rank.host.rating) || 0 },
    guest: room.guest_id
      ? { name: room.guest_name || '对手', tier: (rank.guest && rank.guest.tier) || '', rating: (rank.guest && rank.guest.rating) || 0 }
      : null,
    hand: myHand.map((c) => pvpCard(c, g.round)),
    oppCount,
    deckCount: g.deck.length,
    dealLeft: Math.max(0, g.dealUntil - g.round + 1),
    myPlayed: !!(cur[mySide] && cur[mySide].length),
    oppPlayed: !!(room.guest_id && cur[oppSide] && cur[oppSide].length),
    stage: done ? 'done' : replay.stage,       // play / discard / done
    myDiscard, oppDiscard,                     // 还欠几张弃牌（0 = 不用弃）
    myDiscardWhy: myDiscard > 0
      ? ((isHost ? g.pending : g.pendingAi) ? 'moon' : 'cap')
      : '',
    history: pvpHistory(resolved, isHost),
    last: pvpLast(resolved, isHost),          // 最近结算的一回合（前端拿它播翻牌和横幅）
    over: done,
    winner,
    reason: room.status === 'done' && room.reason && room.reason !== 'left' ? room.reason : (done ? g.reason : ''),
    // 结算窗：谁点了「再来一局」 / 谁退出了房间
    rematchMine: !!want[mySide],
    rematchOpp: !!want[oppSide],
    leftBy: leftSide ? (leftSide === mySide ? 'you' : 'opp') : '',
  };
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');
  const method = request.method;

  try {
    const originErr = checkSameOrigin(request, url);
    if (originErr) return originErr;

    /* 上传音频要走二进制、单首可到 20MB，不吃全局 1MB 的 JSON 上限 */
    const isMusicUpload = method === 'POST' && path === '/music/upload';
    if (!isMusicUpload && Number(request.headers.get('content-length') || 0) > MAX_BODY) {
      return json({ error: '请求体过大' }, 413);
    }

    await ensureSchema(env);
    const user = await currentUser(env, request);

    // 咖啡馆前台（AI 对话）已下线：相关接口统一 404，连登录都不必校验
    if (!CHAT_FEATURE && (path === '/chat' || path === '/chat/config' || path === '/admin/chat-config')) {
      return json({ error: '这个功能已经下线了' }, 404);
    }

    /* ===== 站点公开配置 ===== */
    if (method === 'GET' && path === '/config') {
      const festRaw = await getSetting(env, 'festival_theme', 'christmas');
      const festival = ['none', 'christmas', 'newyear'].includes(festRaw) ? festRaw : 'christmas';
      return jsonPublic({ turnstile_site_key: env.TURNSTILE_SITE_KEY || '', festival }, 15);
    }
    if (method === 'GET' && path === '/atlas') {
      const raw = await getSetting(env, 'world_atlas_custom', '');
      let custom = null;
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) custom = parsed;
        } catch (e) {}
      }
      return jsonPublic({ custom }, 15);
    }
    if (method === 'GET' && path === '/calendar') {
      const raw = await getSetting(env, 'star_calendar_custom', '');
      let custom = null;
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) custom = parsed;
        } catch (e) {}
      }
      return jsonPublic({ custom }, 15);
    }
    if (method === 'GET' && path === '/tea-table') {
      const raw = await getSetting(env, 'tea_table_custom', '');
      let custom = null;
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) custom = parsed;
        } catch (e) {}
      }
      return jsonPublic({ custom }, 15);
    }
    if (method === 'GET' && path === '/health') {
      return json({ ok: true, time: nowStr() });
    }

    /* ===== 认证 ===== */
    if (method === 'POST' && path === '/login') {
      authSecret(env);   // 配置缺失就在这里立刻报错，而不是等密码校验通过之后
      const body = await readBody(request);
      await verifyTurnstile(env, request, body);
      const name = (body.username || '').trim();
      const pw = String(body.password || '');
      if (pw.length > MAX_PASSWORD_LEN) return json({ error: '用户名或密码错误' }, 401);
      const ip = clientIp(request);
      if (ip) {
        const row = await env.DB.prepare('SELECT window_start, cnt FROM rate_limits WHERE bucket=?').bind('login_ip:' + ip).first().catch(() => null);
        const nowSec = Math.floor(Date.now() / 1000);
        if (row && nowSec - Number(row.window_start) < LOGIN_WINDOW_MIN * 60 && Number(row.cnt) >= 30) {
          return json({ error: '当前网络登录尝试过于频繁，请稍后再试' }, 429);
        }
      }
      if (name && (await loginFails(env, name)) >= LOGIN_MAX_FAILS) {
        return json({ error: '尝试次数过多，请 ' + LOGIN_WINDOW_MIN + ' 分钟后再试' }, 429);
      }
      const u = await env.DB.prepare('SELECT * FROM users WHERE username=?').bind(name).first();
      let okPw = false;
      if (u) {
        okPw = await verifyPassword(pw, u.password_hash);
      } else {
        // 均衡耗时：用户名不存在时也执行一次虚拟 PBKDF2，避免通过响应时差枚举账号
        await hashPassword(pw || 'dummy', DUMMY_PW_SALT);
      }
      if (!u || !okPw) {
        if (name) await loginFail(env, name);
        if (ip) await hitRateLimit(env, 'login_ip', ip, 30, LOGIN_WINDOW_MIN * 60);
        return json({ error: '用户名或密码错误' }, 401);
      }
      await loginClear(env, name);
      await touchUserVisit(env, u, true);
      const token = await issueSessionToken(u, authSecret(env));
      return json({ ok: true, user: publicUser(u) }, 200, { 'Set-Cookie': setCookie(token) });
    }
    if (method === 'POST' && path === '/register') {
      // 先确认密钥配置好了：否则会出现「账号已入库但接口返回 500」的半途失败
      authSecret(env);
      const body = await readBody(request);
      await verifyTurnstile(env, request, body);
      const ip = clientIp(request);
      const rl = await hitRateLimit(env, 'reg_ip', ip, 5, 3600);
      if (!rl.ok) return json({ error: '当前网络注册过于频繁，请稍后再试' }, 429);
      const name = (body.username || '').trim();
      const pw = String(body.password || '');
      if (!/^[\w\u4e00-\u9fff]{2,20}$/.test(name)) return json({ error: '用户名需为2-20位的中文、字母、数字或下划线' }, 400);
      const pwErr = validatePasswordPolicy(pw, name);
      if (pwErr) return json({ error: pwErr }, 400);
      if (await env.DB.prepare('SELECT id FROM users WHERE username=?').bind(name).first()) return json({ error: '用户名已存在' }, 400);
      let r;
      try {
        r = await env.DB.prepare('INSERT INTO users (username, password_hash, role, created_at, last_login, display_name, login_days, streak_days, last_login_date, token_version) VALUES (?,?,?,?,?,?,?,?,?,1)')
          .bind(name, await makePasswordHash(pw), 'user', nowStr(), nowStr(), name, 1, 1, todayDateStr()).run();
      } catch (e) {
        // 并发注册同名会被唯一索引拦下
        if (/UNIQUE|constraint/i.test(String(e && e.message))) return json({ error: '用户名已存在' }, 400);
        throw e;
      }
      const u = await env.DB.prepare('SELECT id, username, display_name, bio, avatar, role, created_at, last_login, login_days, streak_days, last_login_date, token_version FROM users WHERE id=?').bind(r.meta.last_row_id).first();
      const token = await issueSessionToken(u, authSecret(env));
      return json({ ok: true, user: publicUser(u) }, 201, { 'Set-Cookie': setCookie(token) });
    }
    if (method === 'POST' && path === '/logout') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
    if (method === 'POST' && path === '/logout-all') {
      if (!user) return json({ error: '请先登录' }, 401);
      await env.DB.prepare('UPDATE users SET token_version = COALESCE(token_version, 1) + 1 WHERE id=?').bind(user.id).run();
      return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
    }
    if (method === 'PUT' && path === '/me/password') {
      if (!user) return json({ error: '请先登录' }, 401);
      authSecret(env);
      const rl = await hitRateLimit(env, 'pw_chg', String(user.id), 6, 900);
      if (!rl.ok) return json({ error: '修改密码操作过于频繁，请 15 分钟后再试' }, 429);
      const body = await readBody(request);
      const oldPw = String(body.old_password || '');
      const newPw = String(body.new_password || '');
      if (!oldPw || oldPw.length > MAX_PASSWORD_LEN) return json({ error: '请输入当前密码' }, 400);
      const row = await env.DB.prepare('SELECT id, username, password_hash, token_version FROM users WHERE id=?').bind(user.id).first();
      if (!row || !(await verifyPassword(oldPw, row.password_hash))) {
        return json({ error: '当前密码不正确' }, 400);
      }
      const pwErr = validatePasswordPolicy(newPw, row.username);
      if (pwErr) return json({ error: pwErr }, 400);
      if (newPw === oldPw) return json({ error: '新密码不能与当前密码相同' }, 400);
      const nextTv = (Number(row.token_version) || 1) + 1;
      await env.DB.prepare('UPDATE users SET password_hash=?, token_version=? WHERE id=?')
        .bind(await makePasswordHash(newPw), nextTv, user.id).run();
      await loginClear(env, row.username);
      const token = await issueSessionToken({ id: user.id, token_version: nextTv }, authSecret(env));
      return json({ ok: true }, 200, { 'Set-Cookie': setCookie(token) });
    }
    if (method === 'GET' && path === '/me') return json({ user });

    if (method === 'PUT' && path === '/me/avatar') {
      if (!user) return json({ error: '请先登录' }, 401);
      const body = await readBody(request);
      const avatar = String(body.avatar || '').trim();
      if (avatar.length > MAX_AVATAR) return json({ error: '头像过大，请压缩后再试' }, 413);
      if (/^data:image\/gif/i.test(avatar)) {
        return json({ error: '头像请用静态图片（PNG / JPG / WebP），动图太占地方' }, 415);
      }
      if (avatar && !(/^data:image\/(png|jpeg|jpg|webp|avif);base64,/i.test(avatar) || avatar.startsWith('https://'))) {
        return json({ error: '头像格式无效（仅支持 PNG / JPG / WebP / AVIF 或 https 图片链接）' }, 400);
      }
      await env.DB.prepare('UPDATE users SET avatar=? WHERE id=?').bind(avatar, user.id).run();
      const u = await env.DB.prepare('SELECT id, username, display_name, bio, avatar, role, created_at, last_login, login_days, streak_days, last_login_date FROM users WHERE id=?').bind(user.id).first();
      return json({ ok: true, user: publicUser(u) });
    }

    if (method === 'PUT' && path === '/me/profile') {
      if (!user) return json({ error: '请先登录' }, 401);
      const body = await readBody(request);
      const updates = [];
      const params = [];
      if (body.display_name !== undefined) {
        const dn = String(body.display_name || '').trim();
        if (dn && (dn.length < 2 || dn.length > 20)) {
          return json({ error: '外显 ID 需为 2~20 个字符' }, 400);
        }
        updates.push('display_name=?');
        params.push(dn);
      }
      if (body.bio !== undefined) {
        const bio = String(body.bio || '').trim().slice(0, 60);
        updates.push('bio=?');
        params.push(bio);
      }
      if (updates.length) {
        params.push(user.id);
        await env.DB.prepare('UPDATE users SET ' + updates.join(', ') + ' WHERE id=?').bind(...params).run();
      }
      const u = await env.DB.prepare('SELECT id, username, display_name, bio, avatar, role, created_at, last_login, login_days, streak_days, last_login_date FROM users WHERE id=?').bind(user.id).first();
      return json({ ok: true, user: publicUser(u) });
    }

    /* ===== 阅读（公开，游客可读） ===== */
    if (method === 'GET' && path === '/menu') {
      // 注意：这里取回 content 只在 worker 里用 —— 一是算「纯文字」字数（要跟阅读页那行
      // 「约 N 字」完全一致，所以必须去掉标签和空白，SQL 的 LENGTH 会把 <p> 之类也算进去），
      // 二是截前 400 字做摘要。返回给前端时 content 一律剔掉，目录接口不会因此变胖。
      const rows = await env.DB.prepare(`SELECT a.id, a.category, a.chapter_no, a.chapter_title,
        a.section_no, a.section_title, a.title, a.created_at, a.updated_at,
        a.content, a.summary, a.tags, a.chapter_title AS setting_type, a.locked,
        (SELECT COUNT(*) FROM comments c WHERE c.article_id = a.id) AS comment_count
        FROM articles a ORDER BY a.category, a.chapter_no, a.section_no, a.sort_order, a.id`).all();
      const main = [], mmap = {}, personal = [], settings = [];
      // 每个分类里最新一篇文章的发布时间（UTC 的 "YYYY-MM-DD HH:MM:SS"，字符串比较即时间先后）。
      // 只回这一个时间戳，不给每条都带上 created_at —— 那样目录接口会白胖一圈。
      const latest = { main: '', personal: '', settings: '' };
      let latestStoryTs = '';
      let latestStoryId = 0;
      for (const a of rows.results) {
        if (a.created_at && a.created_at > (latest[a.category] || '')) latest[a.category] = a.created_at;
        if ((a.category === 'main' || (a.category === 'personal' && !Number(a.locked)))) {
          const ts = a.created_at || '';
          if (ts > latestStoryTs || (ts === latestStoryTs && Number(a.id) > latestStoryId)) {
            latestStoryTs = ts;
            latestStoryId = Number(a.id);
          }
        }
        const it = {
          id: a.id, category: a.category,
          chapter_no: a.chapter_no, chapter_title: a.chapter_title,
          section_no: a.section_no, section_title: a.section_title,
          title: a.title,
          excerpt: (a.summary && String(a.summary).trim()) ? String(a.summary).trim() : makeExcerpt(String(a.content || '').slice(0, 400)),
          setting_type: a.setting_type || '',
          locked: Number(a.locked) ? 1 : 0,
          tags: a.tags || '',
          updated_at: a.updated_at || a.created_at || '',
          // 与前端阅读页的 plainLen 同一套算法：去掉标签、再去掉所有空白
          chars: String(a.content || '').replace(/<[^>]+>/g, '').replace(/\s+/g, '').length,
          comment_count: Number(a.comment_count),
        };
        if (a.category === 'main') {
          const k = a.chapter_no + '|' + a.chapter_title;
          if (!mmap[k]) { mmap[k] = { chapter_no: a.chapter_no, chapter_title: a.chapter_title, sections: [] }; main.push(mmap[k]); }
          mmap[k].sections.push(it);
        } else if (a.category === 'personal') personal.push(it);
        else settings.push(it);
      }
      return jsonPublic({ main, personal, settings, latest, latest_story_id: latestStoryId }, 60);
    }

    // 文章详情：只查文章本身（上下篇由前端用已缓存的目录计算）
    let m = path.match(/^\/article\/(\d+)$/);
    if (method === 'GET' && m) {
      const a = await env.DB.prepare('SELECT * FROM articles WHERE id=?').bind(Number(m[1])).first();
      if (!a) return json({ error: '文章不存在' }, 404);
      // 锁定的设定：只有管理员能读正文（列表里仍然只有名字 ✓）
      if (Number(a.locked) && !(user && user.role === 'admin')) {
        return json({ error: '这篇设定是锁定的', locked: 1 }, 403);
      }
      // source 是作者的标记原文，只走后台接口；塞进给读者的响应会让它大一倍
      const pub = Object.assign({}, a);
      delete pub.source;
      return jsonPublic(pub, 300);
    }

    // 书架页的「今日一句」：从正文里随机挑一句还算完整的话。
    // 只挑长度合适、以句末标点结尾的句子，避免摘出半句话或者一整段。
    if (method === 'GET' && path === '/quote') {
      const row = await env.DB.prepare(
        "SELECT title, chapter_title, section_title, content FROM articles WHERE category IN ('main','personal') ORDER BY RANDOM() LIMIT 1"
      ).first();
      if (!row) return json({ text: '', from: '' });
      const plain = htmlToPlain(row.content || '').replace(/\s+/g, ' ').trim();
      const all = quoteSentences(plain);
      const sentences = all.filter(s => s.length >= 10 && s.length <= 48);
      const text = sentences.length
        ? sentences[Math.floor(Math.random() * sentences.length)]
        : (all[0] || plain).slice(0, 48);
      const from = row.chapter_title ? (row.chapter_title + ' · ' + row.section_title) : row.title;
      return jsonPublic({ text, from: from || '' }, 60);
    }

    /* 头像：只回二进制，让浏览器缓存。数据库里存的是 data URL（老数据可能很大），
       这里解成字节发出去；外链头像直接 302；没设置头像 404（前端回退成首字母）。 */
    m = path.match(/^\/avatar\/(\d+)$/);
    if (method === 'GET' && m) {
      const row = await env.DB.prepare('SELECT avatar FROM users WHERE id=?').bind(Number(m[1])).first();
      const av = String((row && row.avatar) || '');
      if (!av) return new Response(BLANK_PNG, { headers: BLANK_PNG_HEADERS });
      if (av.startsWith('https://')) return Response.redirect(av, 302);
      const hit = av.match(/^data:(image\/(?:png|jpeg|jpg|webp|avif));base64,([\s\S]+)$/i);
      if (!hit) return new Response(BLANK_PNG, { headers: BLANK_PNG_HEADERS });
      let bin;
      try {
        bin = Uint8Array.from(atob(hit[2].replace(/\s+/g, '')), (ch) => ch.charCodeAt(0));
      } catch (e) {
        return new Response(null, { status: 500, headers: { 'Cache-Control': 'no-store' } });
      }
      return new Response(bin, {
        headers: {
          'Content-Type': hit[1].toLowerCase(),
          'Content-Length': String(bin.length),
          'Cache-Control': 'public, max-age=604800, immutable',
          'ETag': '"av-' + m[1] + '-' + bin.length + '"',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': 'sandbox',
        },
      });
    }

    m = path.match(/^\/article\/(\d+)\/comments$/);
    if (method === 'GET' && m) {
      const articleId = Number(m[1]);
      const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || String(CHAT_PAGE_SIZE), 10) || CHAT_PAGE_SIZE, 1), CHAT_PAGE_MAX);
      const before = parseInt(url.searchParams.get('before') || '', 10);
      const base = 'SELECT id, article_id, user_id, username, avatar, content, created_at FROM comments WHERE article_id=?';
      const rows = before
        ? await env.DB.prepare(base + ' AND id<? ORDER BY id DESC LIMIT ?').bind(articleId, before, limit + 1).all()
        : await env.DB.prepare(base + ' ORDER BY id DESC LIMIT ?').bind(articleId, limit + 1).all();
      const got = rows.results || [];
      const hasMore = got.length > limit;
      const items = (hasMore ? got.slice(0, limit) : got).reverse();  // 按时间正序展示
      const totalRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM comments WHERE article_id=?').bind(articleId).first();
      return jsonPublic({
        items: withAvatarURL(items),
        has_more: hasMore,
        total: Number((totalRow && totalRow.c) || items.length),
        next_before: items.length ? items[0].id : null,
      }, 15);
    }
    if (method === 'POST' && m) {
      if (!user) return json({ error: '请先登录' }, 401);
      if (user.role !== 'admin') {
        const rl = await hitRateLimit(env, 'cmt_u', String(user.id), 6, 300);
        if (!rl.ok) return json({ error: '留言太快啦，请稍等片刻再发' }, 429);
      }
      const body = await readBody(request);
      const content = String(body.content || '').trim();
      if (!content) return json({ error: '留言不能为空' }, 400);
      if (content.length > 2000) return json({ error: '留言过长' }, 400);
      const r = await env.DB.prepare('INSERT INTO comments (article_id, user_id, username, avatar, content, created_at) VALUES (?,?,?,?,?,?)')
        .bind(Number(m[1]), user.id, shownName(user), '', content, nowStr()).run();
      const c = await env.DB.prepare('SELECT * FROM comments WHERE id=?').bind(r.meta.last_row_id).first();
      return json(Object.assign({}, c, { avatar: avatarURL(user.id) }), 201);
    }

    /* 删掉一条文章留言：本人可以删自己的，管理员可以删任何一条。
       （留言板那条 DELETE /board/comments/:id 只管 article_id = 0，
        这里按文章收口，免得删到别处的留言。） */
    m = path.match(/^\/article\/(\d+)\/comments\/(\d+)$/);
    if (method === 'DELETE' && m) {
      if (!user) return json({ error: '请先登录' }, 401);
      const articleId = Number(m[1]);
      const cid = Number(m[2]);
      const row = await env.DB.prepare('SELECT id, user_id FROM comments WHERE id=? AND article_id=?').bind(cid, articleId).first();
      if (!row) return json({ error: '留言不存在' }, 404);
      if (!(user.role === 'admin' || row.user_id === user.id)) {
        return json({ error: '只能删自己的留言' }, 403);
      }
      await env.DB.prepare('DELETE FROM comments WHERE id=?').bind(cid).run();
      return json({ ok: true });
    }

    /* ===== 留言板 =====
       复用 comments 表：article_id = 0 表示「留言板」。
       （真实文章 id 从 1 开始，所以不会撞上任何文章；目录接口里那个
        comment_count 子查询是按 article_id = a.id 关联的，也不会把留言板算进去。）
       黑板上的那段话存在 settings 表，key = board_note，只能由管理员修改。 */
    /* ===== 小游戏排行榜 =====
       读：公开（前五名，取每人最高分）。写：需登录 + 开局令牌 + 服务端封顶。
       分数越高越好，所以排序是 score DESC。

       ⚠️ 防作弊（2026-10 加）：以前客户端 POST 什么分数就存什么，改个包就能交
       99999。现在开一局要先领一枚 HMAC 令牌（含游戏名、用户 id、开局时间），
       交卷必须带上它；服务端用"开局到现在过了多少秒"反推理论上限：
         memory 满分 = 1000 − 8 步×20 − 秒数×3   （8 对牌，最少 8 步）
         number 满分 = 1000 − 3 次×20 − 秒数×3   （三个数，最少 3 次）
       超过上限直接拒收 —— 手速再快也快不过真实时间。令牌绑用户、绑游戏、
       两小时过期，所以拿别人的令牌或者拿昨天的令牌重放都不成立。 */
    const GAME_LIMIT = {
      memory: { steps: 8, stepPts: 20, minSec: 10, hard: 840 },
      number: { steps: 3, stepPts: 20, minSec: 3, hard: 940 }
    };
    if (method === 'POST' && path === '/games/start') {
      if (!user) return json({ error: '登录后才能开始' }, 401);
      const body = await readBody(request);
      const game = String(body.game || '').slice(0, 32) || 'memory';
      if (!GAME_LIMIT[game]) return json({ error: '没有这个游戏' }, 400);
      const t = Math.floor(Date.now() / 1000);
      const token = await sign(encB64({ g: game, u: user.id, t: t, exp: t + 7200 }), authSecret(env));
      return json({ ok: true, game, token });
    }
    if (method === 'GET' && path === '/games/scores') {
      const game = String(url.searchParams.get('game') || '').slice(0, 32) || 'memory';
      const rows = await env.DB.prepare(
        'SELECT user_id, username, MAX(score) AS score FROM scores WHERE game=? GROUP BY user_id, username ORDER BY score DESC LIMIT 5'
      ).bind(game).all();
      return jsonPublic({ game, tops: (rows && rows.results) || [] }, 10);
    }
    if (method === 'POST' && path === '/games/scores') {
      if (!user) return json({ error: '登录后才能上榜' }, 401);
      const body = await readBody(request);
      const game = String(body.game || '').slice(0, 32) || 'memory';
      const lim = GAME_LIMIT[game];
      if (!lim) return json({ error: '没有这个游戏' }, 400);
      const score = Math.floor(Number(body.score));
      if (!Number.isFinite(score) || score < 0) return json({ error: '分数不合法' }, 400);
      const claim = await verifyToken(String(body.token || ''), authSecret(env));
      if (!claim || claim.g !== game || claim.u !== user.id) {
        return json({ error: '这一局的凭证对不上，刷新页面重新开始吧' }, 400);
      }
      const spent = Math.floor(Date.now() / 1000) - Number(claim.t || 0);
      if (!(spent >= 0)) return json({ error: '凭证时间异常' }, 400);
      if (spent < lim.minSec) return json({ error: '这一局结束得太快了' }, 400);
      /* 理论满分：1000 起手，每步/每次固定扣分，每秒扣 3 分。
         留 2 秒的宽限（回合计时按整秒截断，客户端与服务端各数一次）。
         再夹到 100 —— 慢局本来就只拿保底 100 分，不能因为太慢反被拒。 */
      const ceiling = Math.min(lim.hard, Math.max(100, 1000 - lim.steps * lim.stepPts - Math.max(0, spent - 2) * 3));
      if (score > ceiling) {
        return json({ error: '这个分数不可能（按用时上限 ' + ceiling + ' 分），已拒收' }, 400);
      }
      await env.DB.prepare('INSERT INTO scores (game, user_id, username, score, created_at) VALUES (?,?,?,?,?)')
        .bind(game, user.id, shownName(user), score, nowStr()).run();
      const mine = await env.DB.prepare(
        'SELECT MAX(score) AS best FROM scores WHERE game=? AND user_id=?'
      ).bind(game, user.id).first();
      const rows = await env.DB.prepare(
        'SELECT username, MAX(score) AS score FROM scores WHERE game=? GROUP BY user_id, username ORDER BY score DESC LIMIT 5'
      ).bind(game).all();
      return json({ ok: true, best: (mine && mine.best) || score, tops: (rows && rows.results) || [] });
    }

    /* ===== 幻梦牌 · 段位 =====
       读：需登录（返回自己的段位）
       写：需登录，服务端自己算涨幅（不信客户端传来的分数）
       榜：公开，按段位分前五
       段位阶梯与前端一致（七段）：
         浅眠初客 0 / 云游熟客 500 / 半醒学徒 1200 / 梦游咖啡师 2000 /
         日光调梦师 3000 / 清醒造梦官 4200 / 白日梦掌梦人 6000
       对应的 AI：简单 / 普通 / 普通 / 困难 / 困难 / 噩梦 / 噩梦
       （游戏里的 AI 由前端按同一张表决定；这里只管名字和分数线） */
    const RANK_GAME = 'quality';
    async function readRank(env, userId) {
      const row = await env.DB.prepare(
        'SELECT rating, wins, losses, streak FROM game_rank WHERE game=? AND user_id=?'
      ).bind(RANK_GAME, userId).first();
      const rating = (row && row.rating) || 0;
      return {
        rating, tier: rankTier(rating), wins: (row && row.wins) || 0, losses: (row && row.losses) || 0,
        streak: (row && row.streak) || 0
      };
    }
    if (method === 'GET' && path === '/games/rank') {
      if (!user) return json({ error: '登录后才能查看段位' }, 401);
      const me = await readRank(env, user.id);
      return json({ game: RANK_GAME, ...me });
    }
    if (method === 'POST' && path === '/games/rank') {
      if (!user) return json({ error: '登录后才能记录段位' }, 401);
      const body = await readBody(request);
      const result = String(body.result || '').slice(0, 12);
      const rounds = Math.max(0, Math.min(999, Math.floor(Number(body.rounds) || 0)));
      const oppPts = Math.max(0, Math.min(999, Math.floor(Number(body.oppPts) || 0)));
      // 客户端算好的六维综合分（0~100）：有就用它当基础分，没有就回退到老公式
      const hasScore = typeof body.composite === 'number' && isFinite(body.composite);
      const composite = hasScore ? Math.max(0, Math.min(100, Math.round(body.composite))) : 0;
      const cur = await readRank(env, user.id);
      const haunt = body.haunt === true;      // 这一局是不是"被噩梦盯上"的那局
      let rating = cur.rating;
      let wins = cur.wins;
      let losses = cur.losses;
      let streak = cur.streak;
      let delta = 0;
      let omenX2 = false;
      let streakBonus = 0;
      if (result === 'win') {
        // 基础分 = 客户端算的六维综合分（0~100）；老客户端没带就退回旧公式（钳 5~50）
        const base = hasScore ? composite : Math.max(5, Math.min(50, Math.round((1000 - rounds * 8 - oppPts * 3 - 400) / 12)));
        // 连胜奖励：到 3 连胜起，每赢一局额外 +3×连胜数（3 连胜 +9、4 连胜 +12…）
        streak = cur.streak + 1;
        if (streak >= 3) { streakBonus = 3 * streak; }
        // 连胜彩蛋：本来打不到噩梦的段位（<4200 分 = 梦游咖啡师及以下）打赢被盯上的那局 → 结算分整体 ×2
        omenX2 = !!(haunt && cur.rating < 4200);
        delta = (base + streakBonus) * (omenX2 ? 2 : 1);
        rating += delta;
        wins += 1;
      } else if (result === 'loss' || result === 'abandon') {
        // 扣分 = (100 − 综合分) / 3，最多扣 34
        const cut = hasScore ? Math.max(0, Math.min(34, Math.round((100 - composite) / 3))) : 18;
        delta = -cut;
        rating = Math.max(0, rating - cut);
        losses += 1;
        streak = 0;                 // 输了 / 中途放弃 = 连胜中断
      } else {
        return json({ error: '结果不合法' }, 400);
      }
      await env.DB.prepare(
        'INSERT INTO game_rank (game, user_id, username, rating, wins, losses, streak, updated_at) VALUES (?,?,?,?,?,?,?,?) ' +
        'ON CONFLICT(game, user_id) DO UPDATE SET username=excluded.username, rating=excluded.rating, wins=excluded.wins, losses=excluded.losses, streak=excluded.streak, updated_at=excluded.updated_at'
      ).bind(RANK_GAME, user.id, shownName(user), rating, wins, losses, streak, nowStr()).run();
      return json({ ok: true, delta, rating, tier: rankTier(rating), wins, losses, streak, bonus: { omen: omenX2 ? 1 : 0, streak: streakBonus, composite: hasScore ? composite : null } });
    }
    if (method === 'GET' && path === '/games/rank/tops') {
      const rows = await env.DB.prepare(
        'SELECT username, rating FROM game_rank WHERE game=? ORDER BY rating DESC, updated_at ASC LIMIT 6'
      ).bind(RANK_GAME).all();
      const tops = ((rows && rows.results) || []).map((x) => ({ username: x.username, rating: x.rating, tier: rankTier(x.rating) }));
      return jsonPublic({ game: RANK_GAME, tops }, 10);
    }

    /* ===== 幻梦牌 · 星愿茶话厅每账号茶印云端同步（严格独立于经典段位） ===== */
    const TEA_CHAR_IDS = ['yuu', 'Aoba', 'Inori', 'Noah', 'Kaede', 'Akine', 'Lutsuki', 'NanaNo'];
    const sanitizeTeaChars = (raw) => {
      const out = {};
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
      for (const cid of TEA_CHAR_IDS) {
        const it = raw[cid];
        if (!it || typeof it !== 'object') continue;
        const wins = Math.max(0, Math.min(99999, Math.floor(Number(it.wins) || 0)));
        const losses = Math.max(0, Math.min(99999, Math.floor(Number(it.losses) || 0)));
        const draws = Math.max(0, Math.min(99999, Math.floor(Number(it.draws) || 0)));
        const sealed = !!(it.sealed || wins > 0);
        if (wins || losses || draws || sealed) {
          out[cid] = { wins, losses, draws, sealed };
        }
      }
      return out;
    };
    const mergeTeaChars = (baseRaw, incRaw) => {
      const base = sanitizeTeaChars(baseRaw);
      const inc = sanitizeTeaChars(incRaw);
      const merged = {};
      for (const cid of TEA_CHAR_IDS) {
        const a = base[cid] || { wins: 0, losses: 0, draws: 0, sealed: false };
        const b = inc[cid] || { wins: 0, losses: 0, draws: 0, sealed: false };
        const wins = Math.max(a.wins, b.wins);
        const losses = Math.max(a.losses, b.losses);
        const draws = Math.max(a.draws, b.draws);
        const sealed = !!(a.sealed || b.sealed || wins > 0);
        if (wins || losses || draws || sealed) {
          merged[cid] = { wins, losses, draws, sealed };
        }
      }
      return merged;
    };
    const readTeaProgress = async (userId) => {
      const row = await env.DB.prepare(
        'SELECT data, updated_at FROM tea_progress WHERE user_id=?'
      ).bind(userId).first();
      let parsed = {};
      if (row && row.data) {
        try { parsed = JSON.parse(row.data); } catch (e) {}
      }
      const charsObj = (parsed && typeof parsed === 'object' && parsed.chars && typeof parsed.chars === 'object')
        ? parsed.chars
        : parsed;
      return { chars: sanitizeTeaChars(charsObj), updated_at: (row && row.updated_at) || null };
    };
    if (method === 'GET' && path === '/tea-table/progress') {
      if (!user) return json({ error: '登录后才能同步茶印进度' }, 401);
      const prog = await readTeaProgress(user.id);
      return json({
        ok: true,
        user: { id: user.id, username: shownName(user) },
        chars: prog.chars,
        updated_at: prog.updated_at
      });
    }
    if (method === 'POST' && path === '/tea-table/progress') {
      if (!user) return json({ error: '登录后才能同步茶印进度' }, 401);
      const body = await readBody(request);
      const cur = await readTeaProgress(user.id);
      let nextChars = cur.chars;
      if (body && body.chars && typeof body.chars === 'object' && !Array.isArray(body.chars)) {
        nextChars = mergeTeaChars(cur.chars, body.chars);
      } else if (body && body.match && typeof body.match === 'object') {
        const cid = String(body.match.charId || '');
        const winner = String(body.match.winner || '');
        if (!TEA_CHAR_IDS.includes(cid)) return json({ error: '无效的茶客标识' }, 400);
        nextChars = Object.assign({}, cur.chars);
        const prev = nextChars[cid] || { wins: 0, losses: 0, draws: 0, sealed: false };
        const upd = { wins: prev.wins, losses: prev.losses, draws: prev.draws, sealed: prev.sealed };
        if (winner === 'me') { upd.wins = Math.min(99999, upd.wins + 1); upd.sealed = true; }
        else if (winner === 'ai') { upd.losses = Math.min(99999, upd.losses + 1); }
        else if (winner === 'draw') { upd.draws = Math.min(99999, upd.draws + 1); }
        else return json({ error: '对局结果不合法' }, 400);
        nextChars[cid] = upd;
      }
      const updatedAt = nowStr();
      const payloadStr = JSON.stringify({ chars: nextChars });
      await env.DB.prepare(
        'INSERT INTO tea_progress (user_id, username, data, updated_at) VALUES (?,?,?,?) ' +
        'ON CONFLICT(user_id) DO UPDATE SET username=excluded.username, data=excluded.data, updated_at=excluded.updated_at'
      ).bind(user.id, shownName(user), payloadStr, updatedAt).run();
      return json({
        ok: true,
        user: { id: user.id, username: shownName(user) },
        chars: nextChars,
        updated_at: updatedAt
      });
    }
    /* ===== 幻梦牌 · 梦境远征勋章与卡背（账号云端同步，跨设备自动合并） ===== */
    const ROGUE_MEDAL_IDS = [
      'std_clear', 'hard_clear', 'flawless_std', 'flawless_hard',
      'suit_master', 'double_suit_master', 'alchemy_miracle', 'brew_alchemist',
      'ember_comeback', 'rainbow_hoard', 'all_eight_rainbows',
      'plain_champion', 'last_ember_clear', 'stalemate_breaker',
      'sin_keeper', 'sin_breaker', 'sin_purifier', 'abyss_pure',
      'world_observer', 'sin_bearer', 'twin_crowns'
    ];
    const ROGUE_BACK_REQ = {
      default: '',
      shionagi: 'std_clear',
      ivory_gold: 'flawless_std',
      alchemy_amber: 'alchemy_miracle',
      veloria_dusk: 'all_eight_rainbows',
      chenhai_ink: 'plain_champion',
      horizon: 'hard_clear',
      nostalgia_ash: 'flawless_hard',
      world_xxi: 'world_observer',
      seven_sins: 'sin_bearer'
    };
    const sanitizeRogueProg = (raw) => {
      const s = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
      const clamp = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
      const runs = clamp(s.runs, 99999);
      const clears = clamp(s.clears, 99999);
      const normBest = (lbl) => {
        const t = String(lbl || '—').trim().slice(0, 24);
        return /^全\s*\d+\s*幕通关$/.test(t) ? '通关' : (t || '—');
      };
      const bestOrder = clamp(s.bestOrder, 99);
      const bestLabel = normBest(s.bestLabel);
      const hardClears = clamp(s.hardClears, 99999);
      const hardBestOrder = clamp(s.hardBestOrder, 99);
      const hardBestLabel = normBest(s.hardBestLabel);
      const medSet = new Set(Array.isArray(s.medals) ? s.medals.filter((id) => ROGUE_MEDAL_IDS.includes(id)) : []);
      if (clears > 0) medSet.add('std_clear');
      if (hardClears > 0) medSet.add('hard_clear');
      if (s.worldUnlocked) medSet.add('world_observer');
      if (s.sinUnlocked) medSet.add('sin_bearer');
      const medals = Array.from(medSet);
      const worldUnlocked = !!s.worldUnlocked || medSet.has('world_observer');
      const sinUnlocked = !!s.sinUnlocked || medSet.has('sin_bearer');
      const pinnedMedal = (typeof s.pinnedMedal === 'string' && medSet.has(s.pinnedMedal)) ? s.pinnedMedal : '';
      const rawBack = String(s.cardBack || 'default');
      const req = Object.prototype.hasOwnProperty.call(ROGUE_BACK_REQ, rawBack) ? ROGUE_BACK_REQ[rawBack] : null;
      const cardBack = (req !== null && (!req || medSet.has(req))) ? rawBack : 'default';
      return { runs, clears, bestOrder, bestLabel, hardClears, hardBestOrder, hardBestLabel, worldUnlocked, sinUnlocked, medals, pinnedMedal, cardBack };
    };
    const mergeRogueProg = (baseRaw, incRaw) => {
      const a = sanitizeRogueProg(baseRaw);
      const b = sanitizeRogueProg(incRaw);
      const medSet = new Set(a.medals.concat(b.medals));
      const clears = Math.max(a.clears, b.clears);
      const hardClears = Math.max(a.hardClears, b.hardClears);
      if (clears > 0) medSet.add('std_clear');
      if (hardClears > 0) medSet.add('hard_clear');
      if (a.worldUnlocked || b.worldUnlocked) medSet.add('world_observer');
      if (a.sinUnlocked || b.sinUnlocked) medSet.add('sin_bearer');
      const medals = Array.from(medSet);
      const pinnedCand = (incRaw && typeof incRaw.pinnedMedal === 'string') ? incRaw.pinnedMedal : a.pinnedMedal;
      const pinnedMedal = (pinnedCand && medSet.has(pinnedCand)) ? pinnedCand : '';
      const backCand = (incRaw && typeof incRaw.cardBack === 'string') ? incRaw.cardBack : a.cardBack;
      const req = Object.prototype.hasOwnProperty.call(ROGUE_BACK_REQ, backCand) ? ROGUE_BACK_REQ[backCand] : null;
      const cardBack = (req !== null && (!req || medSet.has(req))) ? backCand : a.cardBack;
      return {
        runs: Math.max(a.runs, b.runs),
        clears,
        bestOrder: Math.max(a.bestOrder, b.bestOrder),
        bestLabel: b.bestOrder > a.bestOrder ? b.bestLabel : a.bestLabel,
        hardClears,
        hardBestOrder: Math.max(a.hardBestOrder, b.hardBestOrder),
        hardBestLabel: b.hardBestOrder > a.hardBestOrder ? b.hardBestLabel : a.hardBestLabel,
        worldUnlocked: medSet.has('world_observer') || a.worldUnlocked || b.worldUnlocked,
        sinUnlocked: medSet.has('sin_bearer') || a.sinUnlocked || b.sinUnlocked,
        medals,
        pinnedMedal,
        cardBack
      };
    };
    const readRogueProgress = async (userId) => {
      const row = await env.DB.prepare(
        'SELECT data, updated_at FROM rogue_progress WHERE user_id=?'
      ).bind(userId).first();
      let parsed = {};
      if (row && row.data) {
        try { parsed = JSON.parse(row.data); } catch (e) {}
      }
      return { progress: sanitizeRogueProg(parsed), updated_at: (row && row.updated_at) || null };
    };
    if (method === 'GET' && path === '/rogue/progress') {
      if (!user) return json({ error: '登录后才能同步远征勋章与卡背' }, 401);
      const prog = await readRogueProgress(user.id);
      return json({
        ok: true,
        user: { id: user.id, username: shownName(user) },
        progress: prog.progress,
        updated_at: prog.updated_at
      });
    }
    if (method === 'POST' && path === '/rogue/progress') {
      if (!user) return json({ error: '登录后才能同步远征勋章与卡背' }, 401);
      const body = await readBody(request);
      const cur = await readRogueProgress(user.id);
      const inc = (body && body.progress && typeof body.progress === 'object') ? body.progress : {};
      const nextProg = mergeRogueProg(cur.progress, inc);
      const updatedAt = nowStr();
      const payloadStr = JSON.stringify(nextProg);
      await env.DB.prepare(
        'INSERT INTO rogue_progress (user_id, username, data, updated_at) VALUES (?,?,?,?) ' +
        'ON CONFLICT(user_id) DO UPDATE SET username=excluded.username, data=excluded.data, updated_at=excluded.updated_at'
      ).bind(user.id, shownName(user), payloadStr, updatedAt).run();
      return json({
        ok: true,
        user: { id: user.id, username: shownName(user) },
        progress: nextProg,
        updated_at: updatedAt
      });
    }
    /* ===== 幻梦牌 · 双人对局（异步轮流出牌） =====
       建房 → 拿 6 位房间码 → 对方用 ?room=CODE 加入 → 各自出牌。
       不计分、不计段位；只有"谁先赢"和"认输"。 */
    if (method === 'POST' && path === '/pvp/rooms') {
      if (!user) return json({ error: '登录后才能开房' }, 401);
      const open = await env.DB.prepare(
        "SELECT COUNT(*) AS c FROM pvp_rooms WHERE status<>'done' AND (host_id=? OR guest_id=?)"
      ).bind(user.id, user.id).first();
      if (Number((open && open.c) || 0) >= PVP_ROOMS_PER_USER) {
        return json({ error: '你手上还没打完的房间有点多，先收几个吧' }, 429);
      }
      let code = pvpNewCode();
      for (let i = 0; i < 6; i++) {
        const dup = await env.DB.prepare('SELECT code FROM pvp_rooms WHERE code=?').bind(code).first();
        if (!dup) break;
        code = pvpNewCode();
      }
      const seed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      const t0 = Date.now();
      await env.DB.prepare(
        'INSERT INTO pvp_rooms (code, host_id, host_name, seed, t0, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)'
      ).bind(code, user.id, user.username, seed, t0, 'waiting', nowStr(), nowStr()).run();
      return json({ ok: true, code, url: '/games/quality/?room=' + code }, 201);
    }

    if (method === 'GET' && path === '/pvp/rooms') {
      if (!user) return json({ error: '登录后才能查看' }, 401);
      // 顺手把超过 3 小时没动过的房间真删掉（没有定时任务，就借列表请求做清理）
      try {
        const cutoff = new Date(Date.now() - PVP_TTL_MS).toISOString().slice(0, 19).replace('T', ' ');
        await env.DB.prepare(
          'DELETE FROM pvp_moves WHERE code IN (SELECT code FROM pvp_rooms WHERE updated_at < ?)'
        ).bind(cutoff).run();
        await env.DB.prepare('DELETE FROM pvp_rooms WHERE updated_at < ?').bind(cutoff).run();
      } catch (e) { /* 清理失败不影响列表 */ }
      const rows = await env.DB.prepare(
        "SELECT * FROM pvp_rooms WHERE (host_id=? OR guest_id=?) AND status<>'done' ORDER BY updated_at DESC LIMIT ?"
      ).bind(user.id, user.id, PVP_ROOMS_PER_USER).all();
      const out = [];
      for (const room of ((rows && rows.results) || [])) {
        const loaded = await pvpLoad(env, room.code);
        if (!loaded) continue;
        const v = await pvpViewFull(env, loaded, user);
        out.push({
          code: v.code, status: v.status, round: v.round,
          opponent: (v.seat === 'host' ? (v.guest && v.guest.name) : (v.host && v.host.name)) || '等对方加入',
          my_turn: v.status === 'playing' && ((!v.myPlayed && v.stage === 'play') || (v.myDiscard > 0)),
          over: v.over,
        });
      }
      return json({ ok: true, rooms: out, limit: PVP_ROOMS_PER_USER });
    }

    m = path.match(/^\/pvp\/rooms\/([A-Z0-9]{4,8})$/);
    if (method === 'GET' && m) {
      if (!user) return json({ error: '登录后才能查看房间' }, 401);
      const loaded = await pvpLoad(env, m[1]);
      if (!loaded) return json({ error: '房间不存在或已过期（超过 3 小时没动过）' }, 404);
      const room = loaded.room;
      if (room.host_id !== user.id && room.guest_id !== user.id) {
        return json({ error: '你不在这个房间里' }, 403);
      }
      return json(await pvpViewFull(env, loaded, user));
    }

    m = path.match(/^\/pvp\/rooms\/([A-Z0-9]{4,8})\/join$/);
    if (method === 'POST' && m) {
      if (!user) return json({ error: '登录后才能加入' }, 401);
      const loaded = await pvpLoad(env, m[1]);
      if (!loaded) return json({ error: '房间不存在或已过期（超过 3 小时没动过）' }, 404);
      const room = loaded.room;
      if (room.host_id === user.id) return json({ error: '这是你自己开的房间' }, 400);
      if (room.status === 'done') return json({ error: '这局已经结束了' }, 409);
      if (room.guest_id && room.guest_id !== user.id) return json({ error: '这个房间已经有人了' }, 409);
      if (!room.guest_id) {
        const r = await env.DB.prepare(
          "UPDATE pvp_rooms SET guest_id=?, guest_name=?, status='playing', updated_at=? WHERE code=? AND guest_id IS NULL"
        ).bind(user.id, user.username, nowStr(), room.code).run();
        if (!r.meta || !r.meta.changes) return json({ error: '这个房间已经有人了' }, 409);
        room.guest_id = user.id;
        room.guest_name = user.username;
        room.status = 'playing';
      }
      return json({ ok: true, room: await pvpViewFull(env, { room, rounds: loaded.rounds }, user) });
    }

    m = path.match(/^\/pvp\/rooms\/([A-Z0-9]{4,8})\/play$/);
    if (method === 'POST' && m) {
      if (!user) return json({ error: '登录后才能出牌' }, 401);
      const loaded = await pvpLoad(env, m[1]);
      if (!loaded) return json({ error: '房间不存在或已过期（超过 3 小时没动过）' }, 404);
      const room = loaded.room;
      const isHost = room.host_id === user.id;
      if (!isHost && room.guest_id !== user.id) return json({ error: '你不在这个房间里' }, 403);
      if (!room.guest_id) return json({ error: '还在等对方加入' }, 409);
      if (room.status === 'done') return json({ error: '这局已经结束了' }, 409);

      const E = globalThis.QCEngine;
      const replay = E.pvpReplay(room.seed, room.t0, loaded.rounds);
      if (replay.g.over) return json({ error: '这局已经结束了' }, 409);
      if (replay.stage === 'discard') return json({ error: '这一回合还在等弃牌' }, 409);

      const body = await readBody(request);
      const round = Number(body.round);
      const ids = Array.isArray(body.cards) ? body.cards.map((x) => String(x)) : [];
      if (round !== replay.g.round) return json({ error: '回合对不上，刷新一下再出牌' }, 409);
      if (ids.length !== 2 || ids[0] === ids[1]) return json({ error: '要出两张不同的牌' }, 400);
      const hand = isHost ? replay.g.me.hand : replay.g.ai.hand;
      const picked = E.pickByIds(hand, ids);
      if (!picked) return json({ error: '这两张牌不在你手里，刷新一下' }, 400);
      if (picked.some((c) => !E.isPlayable(c, replay.g.round))) return json({ error: '这两张牌还在冷却' }, 400);

      const side = isHost ? 'host' : 'guest';
      const ins = await env.DB.prepare(
        "INSERT INTO pvp_moves (code, round_no, side, kind, cards, at) VALUES (?,?,?,'play',?,?) ON CONFLICT(code, round_no, side, kind) DO NOTHING"
      ).bind(room.code, round, side, JSON.stringify(ids), nowStr()).run();
      if (!ins.meta || !ins.meta.changes) return json({ error: '这一回合你已经出过牌了' }, 409);
      await env.DB.prepare('UPDATE pvp_rooms SET updated_at=? WHERE code=?').bind(nowStr(), room.code).run();

      const again = await pvpLoad(env, room.code);
      return json({ ok: true, room: await pvpViewFull(env, again, user) });
    }

    m = path.match(/^\/pvp\/rooms\/([A-Z0-9]{4,8})\/discard$/);
    if (method === 'POST' && m) {
      if (!user) return json({ error: '登录后才能操作' }, 401);
      const loaded = await pvpLoad(env, m[1]);
      if (!loaded) return json({ error: '房间不存在或已过期' }, 404);
      const room = loaded.room;
      const isHost = room.host_id === user.id;
      if (!isHost && room.guest_id !== user.id) return json({ error: '你不在这个房间里' }, 403);
      if (room.status === 'done') return json({ error: '这局已经结束了' }, 409);

      const E = globalThis.QCEngine;
      const replay = E.pvpReplay(room.seed, room.t0, loaded.rounds);
      if (replay.g.over) return json({ error: '这局已经结束了' }, 409);
      if (replay.stage !== 'discard') return json({ error: '现在不需要弃牌' }, 409);
      const need = isHost ? replay.need : replay.needAi;
      if (!need) return json({ error: '这一回合你不需要弃牌' }, 409);

      const body = await readBody(request);
      const round = Number(body.round);
      const ids = Array.isArray(body.cards) ? body.cards.map((x) => String(x)) : [];
      if (round !== replay.g.round) return json({ error: '回合对不上，刷新一下再试' }, 409);
      if (ids.length !== need || new Set(ids).size !== ids.length) return json({ error: '要弃 ' + need + ' 张不同的牌' }, 400);
      const hand = isHost ? replay.g.me.hand : replay.g.ai.hand;
      const picked = E.pickByIds(hand, ids);
      if (!picked || picked.some((c) => c.blank)) return json({ error: '这几张牌不在你手里，刷新一下' }, 400);

      const side = isHost ? 'host' : 'guest';
      const ins = await env.DB.prepare(
        "INSERT INTO pvp_moves (code, round_no, side, kind, cards, at) VALUES (?,?,?,'discard',?,?) ON CONFLICT(code, round_no, side, kind) DO NOTHING"
      ).bind(room.code, round, side, JSON.stringify(ids), nowStr()).run();
      if (!ins.meta || !ins.meta.changes) return json({ error: '这一回合你已经弃过了' }, 409);
      await env.DB.prepare('UPDATE pvp_rooms SET updated_at=? WHERE code=?').bind(nowStr(), room.code).run();

      const again = await pvpLoad(env, room.code);
      return json({ ok: true, room: await pvpViewFull(env, again, user) });
    }

    m = path.match(/^\/pvp\/rooms\/([A-Z0-9]{4,8})\/resign$/);
    if (method === 'POST' && m) {
      if (!user) return json({ error: '登录后才能操作' }, 401);
      const loaded = await pvpLoad(env, m[1]);
      if (!loaded) return json({ error: '房间不存在或已过期（超过 3 小时没动过）' }, 404);
      const room = loaded.room;
      const isHost = room.host_id === user.id;
      if (!isHost && room.guest_id !== user.id) return json({ error: '你不在这个房间里' }, 403);
      if (room.status === 'done') return json(await pvpViewFull(env, loaded, user));
      const winner = isHost ? 'guest' : 'host';
      await env.DB.prepare("UPDATE pvp_rooms SET status='done', winner=?, reason=?, updated_at=? WHERE code=?")
        .bind(winner, '认输', nowStr(), room.code).run();
      const again = await pvpLoad(env, room.code);
      return json({ ok: true, room: await pvpViewFull(env, again, user) });
    }

    /* 结算窗的「再来一局」：两个人都点了才真开新局（房间码不变，链接还能用）。
       谁点了就写一行 round_no=0 / kind='rematch' 的旗标，两边都齐了就换副新牌重开。 */
    m = path.match(/^\/pvp\/rooms\/([A-Z0-9]{4,8})\/rematch$/);
    if (method === 'POST' && m) {
      if (!user) return json({ error: '登录后才能操作' }, 401);
      const loaded = await pvpLoad(env, m[1]);
      if (!loaded) return json({ error: '房间不存在或已过期（超过 3 小时没动过）' }, 404);
      const room = loaded.room;
      const isHost = room.host_id === user.id;
      if (!isHost && room.guest_id !== user.id) return json({ error: '你不在这个房间里' }, 403);
      if (room.reason === 'left') return json({ error: '对方已经离开房间' }, 409);
      if (!room.guest_id) return json({ error: '这个房间还没有对手' }, 409);
      const E = globalThis.QCEngine;
      const replay = E.pvpReplay(room.seed, room.t0, loaded.rounds);
      if (!(replay.g.over || room.status === 'done')) return json({ error: '这局还没打完' }, 409);

      const side = isHost ? 'host' : 'guest';
      await env.DB.prepare(
        "INSERT INTO pvp_moves (code, round_no, side, kind, cards, at) VALUES (?,0,?,'rematch','[]',?) ON CONFLICT(code, round_no, side, kind) DO NOTHING"
      ).bind(room.code, side, nowStr()).run();
      const marks = await env.DB.prepare(
        "SELECT side FROM pvp_moves WHERE code=? AND round_no=0 AND kind='rematch'"
      ).bind(room.code).all();
      const sides = new Set(((marks && marks.results) || []).map((r) => r.side));
      if (sides.has('host') && sides.has('guest')) {
        const seed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
        await env.DB.prepare(
          "UPDATE pvp_rooms SET seed=?, t0=?, status='playing', winner=NULL, reason=NULL, updated_at=? WHERE code=?"
        ).bind(seed, Date.now(), nowStr(), room.code).run();
        await env.DB.prepare('DELETE FROM pvp_moves WHERE code=?').bind(room.code).run();
      } else {
        await env.DB.prepare('UPDATE pvp_rooms SET updated_at=? WHERE code=?').bind(nowStr(), room.code).run();
      }
      const again = await pvpLoad(env, room.code);
      return json({ ok: true, room: await pvpViewFull(env, again, user) });
    }

    /* 退出本局：对方会看到「对方已经离开房间」，房间也就此结束（不再出现在对局列表里） */
    m = path.match(/^\/pvp\/rooms\/([A-Z0-9]{4,8})\/leave$/);
    if (method === 'POST' && m) {
      if (!user) return json({ error: '登录后才能操作' }, 401);
      const loaded = await pvpLoad(env, m[1]);
      if (!loaded) return json({ error: '房间不存在或已过期（超过 3 小时没动过）' }, 404);
      const room = loaded.room;
      const isHost = room.host_id === user.id;
      if (!isHost && room.guest_id !== user.id) return json({ error: '你不在这个房间里' }, 403);
      if (room.status === 'done') return json(await pvpViewFull(env, loaded, user));
      const winner = room.guest_id ? (isHost ? 'guest' : 'host') : null;
      await env.DB.prepare("UPDATE pvp_rooms SET status='done', winner=?, reason='left', updated_at=? WHERE code=?")
        .bind(winner, nowStr(), room.code).run();
      const again = await pvpLoad(env, room.code);
      return json({ ok: true, room: await pvpViewFull(env, again, user) });
    }

    if (method === 'GET' && path === '/board') {
      const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '20', 10) || 20, 1), 50);
      const before = parseInt(url.searchParams.get('before') || '', 10);
      const base = 'SELECT id, user_id, username, avatar, content, created_at FROM comments WHERE article_id=0';
      const rows = before
        ? await env.DB.prepare(base + ' AND id<? ORDER BY id DESC LIMIT ?').bind(before, limit + 1).all()
        : await env.DB.prepare(base + ' ORDER BY id DESC LIMIT ?').bind(limit + 1).all();
      const got = rows.results || [];
      const hasMore = got.length > limit;
      const items = (hasMore ? got.slice(0, limit) : got).reverse();   // 按时间正序展示
      const totalRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM comments WHERE article_id=0').first();
      return jsonPublic({
        note: await getSetting(env, 'board_note', ''),
        items: withAvatarURL(items),
        has_more: hasMore,
        total: Number((totalRow && totalRow.c) || items.length),
        next_before: items.length ? items[0].id : null,
        can_post: !!user,
      }, 5);
    }
    /* 留言板：删除某条便签 —— 本人可以删自己的，管理员可以删任何一条。
       （文章留言没有这个能力，只有管理员删文章时连带删掉。留言板敞着，需要它。） */
    m = path.match(/^\/board\/comments\/(\d+)$/);
    if (method === 'DELETE' && m) {
      if (!user) return json({ error: '请先登录' }, 401);
      const id = Number(m[1]);
      const row = await env.DB.prepare('SELECT id, user_id FROM comments WHERE id=? AND article_id=0').bind(id).first();
      if (!row) return json({ error: '留言不存在' }, 404);
      if (!(user.role === 'admin' || row.user_id === user.id)) {
        return json({ error: '只能删自己的留言' }, 403);
      }
      await env.DB.prepare('DELETE FROM comments WHERE id=?').bind(id).run();
      return json({ ok: true });
    }

    if (method === 'POST' && path === '/board/comments') {
      if (!user) return json({ error: '登录后就可以留言了' }, 401);
      if (user.role !== 'admin') {
        const rl = await hitRateLimit(env, 'board_u', String(user.id), 6, 300);
        if (!rl.ok) return json({ error: '贴明信片太快啦，请稍等片刻再发' }, 429);
      }
      const body = await readBody(request);
      let content = String(body.content || '').trim();
      if (!content) return json({ error: '留言不能为空' }, 400);
      if (content.startsWith('DC_POSTCARD_V1:')) {
        if (content.length > 48000) return json({ error: '手绘明信片笔迹过多，请精简后再贴上墙' }, 413);
        let p;
        try { p = JSON.parse(content.slice('DC_POSTCARD_V1:'.length)); } catch (e) {
          return json({ error: '明信片数据格式无效' }, 400);
        }
        if (!p || typeof p !== 'object') return json({ error: '明信片数据格式无效' }, 400);
        const okPapers = new Set(['washi', 'tide', 'sunlit', 'starry', 'latte', 'sakura', 'grid', 'mint']);
        const okStamps = new Set(['cup', 'moon', 'clover', 'furin', 'cat', 'whale', 'star', 'sakura']);
        const colorRe = /^#[0-9a-fA-F]{3,8}$/;
        const text = String(p.text || '').trim().slice(0, 500);
        const strokes = Array.isArray(p.strokes) ? p.strokes.slice(0, 60).map(st => {
          const pts = Array.isArray(st && st.p) ? st.p.slice(0, 240)
            .filter(pt => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1])))
            .map(pt => [Math.round(Math.max(0, Math.min(600, Number(pt[0]))) * 10) / 10, Math.round(Math.max(0, Math.min(360, Number(pt[1]))) * 10) / 10]) : [];
          return pts.length ? {
            c: colorRe.test(String(st.c || '')) ? String(st.c) : '#3b2b23',
            w: Math.max(1, Math.min(20, Number(st.w) || 6)),
            p: pts,
          } : null;
        }).filter(Boolean) : [];
        const stamps = Array.isArray(p.stamps) ? p.stamps.slice(0, 8).map(st => ({
          id: okStamps.has(String(st && st.id)) ? String(st.id) : 'star',
          x: Math.round(Math.max(0, Math.min(600, Number(st && st.x) || 300))),
          y: Math.round(Math.max(0, Math.min(360, Number(st && st.y) || 180))),
          color: colorRe.test(String(st && st.color || '')) ? String(st.color) : '#c14b3e',
          rot: Math.max(-45, Math.min(45, Math.round(Number(st && st.rot) || 0))),
        })) : [];
        if (!text && !strokes.length && !stamps.length) {
          return json({ error: '请至少画一笔、盖一枚印章或写一句留言' }, 400);
        }
        content = 'DC_POSTCARD_V1:' + JSON.stringify({
          paper: okPapers.has(String(p.paper)) ? String(p.paper) : 'washi',
          text,
          tx: Math.round(Math.max(0, Math.min(600, Number(p.tx) || 300))),
          ty: Math.round(Math.max(0, Math.min(360, Number(p.ty) || 180))),
          textStyle: p.textStyle === 'plain' ? 'plain' : 'pill',
          textSize: ['sm', 'md', 'lg'].includes(String(p.textSize)) ? String(p.textSize) : 'md',
          textColor: colorRe.test(String(p.textColor || '')) ? String(p.textColor) : '',
          strokes,
          stamps,
        });
      } else if (content.length > 500) {
        return json({ error: '留言请控制在 500 字以内' }, 400);
      }
      /* 防刷：同一用户 10 秒内只能发一条。
         文章留言没有这个限制（在文章下面连发也算正常），但留言板敞着更该拦一下。
         时间戳解析失败就跳过限流，宁可少拦也不要误伤。 */
      const last = await env.DB.prepare('SELECT created_at FROM comments WHERE article_id=0 AND user_id=? ORDER BY id DESC LIMIT 1').bind(user.id).first();
      if (last && last.created_at) {
        const t = new Date(String(last.created_at).replace(' ', 'T') + 'Z').getTime();
        if (Number.isFinite(t) && Date.now() - t < 10000) return json({ error: '发得太快了，稍等一下再发' }, 429);
      }
      const r = await env.DB.prepare('INSERT INTO comments (article_id, user_id, username, avatar, content, created_at) VALUES (?,?,?,?,?,?)')
        .bind(0, user.id, shownName(user), '', content, nowStr()).run();
      const c = await env.DB.prepare('SELECT id, user_id, username, avatar, content, created_at FROM comments WHERE id=?').bind(r.meta.last_row_id).first();
      return json(Object.assign({}, c, { avatar: avatarURL(user.id) }), 201);
    }

    /* ===== 对话（LLM，读者与柒乃聊天，需要登录） ===== */
    if (method === 'GET' && path === '/chat/config') {
      if (!user) return json({ error: '请先登录' }, 401);
      const enabled = (await getSetting(env, 'chat_enabled', '1')) === '1';
      const greeting = await getSetting(env, 'chat_greeting', DEFAULT_GREETING);
      return json({ enabled, greeting });
    }
    if (method === 'POST' && path === '/chat') {
      if (!user) return json({ error: '请先登录' }, 401);
      const body = await readBody(request);
      const enabled = (await getSetting(env, 'chat_enabled', '1')) === '1';
      if (!enabled) return json({ error: '柒乃现在休息中，请稍后再来。' }, 403);
      const msgs = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
      const last = msgs[msgs.length - 1];
      if (!last || last.role !== 'user' || !(last.content || '').trim()) return json({ error: '消息不能为空' }, 400);
      if (!(await chatRateLimit(env, user.id))) return json({ error: '说话太快啦，让柒乃喘口气吧。' }, 429);
      if (!(await chatDailyAllow(env))) return json({ error: '今天的对话额度用完了，明天再来吧。' }, 429);
      const persona = await getSetting(env, 'chat_persona', DEFAULT_PERSONA);
      const full = [];
      if (persona) full.push({ role: 'system', content: persona });
      msgs.forEach(mm => full.push({ role: mm.role === 'assistant' ? 'assistant' : 'user', content: String(mm.content || '').slice(0, 2000) }));
      let reply;
      try {
        reply = await callDeepSeek(env, full);
      } catch (e) {
        // 让前端看到「对话服务出错了（401）」这类可读提示，而不是统一的服务器错误
        throw new HttpError(e && e.message ? e.message : '对话服务暂不可用', 502);
      }
      return json({ reply });
    }

    /* ===== 管理（管理员） ===== */
    const needAdmin = () => {
      if (!user) return json({ error: '请先登录' }, 401);
      if (user.role !== 'admin') return json({ error: '需要管理员权限' }, 403);
      return null;
    };

    /* ===== 文章配图 =====
       GET  /api/media/<id>   公开读图（长缓存）
       POST /api/media        管理员上传：{ type, data(base64), width, height, name } */
    m = path.match(/^\/media\/(\d+)$/);
    if (method === 'GET' && m) {
      const row = await env.DB.prepare('SELECT mime, data FROM media WHERE id=?').bind(Number(m[1])).first();
      if (!row || !row.data) return json({ error: '图片不存在' }, 404);
      let bin;
      try { bin = Uint8Array.from(atob(row.data), (ch) => ch.charCodeAt(0)); }
      catch (e) { return json({ error: '图片数据损坏' }, 500); }
      return new Response(bin, {
        status: 200,
        headers: {
          'Content-Type': row.mime || 'application/octet-stream',
          'Content-Length': String(bin.length),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    if (method === 'POST' && path === '/media') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const mime = String(body.type || '').toLowerCase();
      if (!/^image\/(png|jpe?g|webp|gif|avif)$/.test(mime)) {
        return json({ error: '只支持 PNG / JPG / WebP / GIF / AVIF 图片' }, 400);
      }
      const b64 = String(body.data || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
      if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) return json({ error: '图片数据无效' }, 400);
      let bin;
      try { bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)); }
      catch (err) { return json({ error: '图片数据无效' }, 400); }
      if (!bin.length) return json({ error: '图片是空的' }, 400);
      if (bin.length > MAX_MEDIA) {
        return json({ error: '图片太大（' + Math.round(bin.length / 1024) + 'KB，上限 ' + Math.round(MAX_MEDIA / 1024) + 'KB），换小一点的或先压缩' }, 413);
      }
      const w = parseInt(body.width, 10), h = parseInt(body.height, 10);
      const r = await env.DB.prepare(
        'INSERT INTO media (user_id, name, mime, bytes, width, height, data, created_at) VALUES (?,?,?,?,?,?,?,?)'
      ).bind(user.id, String(body.name || '').slice(0, 120), mime, bin.length,
        Number.isFinite(w) ? w : null, Number.isFinite(h) ? h : null, b64, nowStr()).run();
      const id = r.meta.last_row_id;
      return json({ id: id, url: '/api/media/' + id, bytes: bin.length }, 201);
    }

    /* ===== 友情链接（建表与补列已在 ensureSchema 中完成） =====
       GET 公开；POST / PUT / DELETE 管理员 */
    if (method === 'GET' && path === '/links') {
      const rows = await env.DB.prepare('SELECT id, name, url, desc, icon, sort, created_at FROM links ORDER BY sort, id').all();
      // 友链很少变；给 30 秒公共缓存，省掉每次进留言板都要现拉一次（线上实测 500ms）
      return jsonPublic(rows.results || [], 30);
    }
    if (method === 'POST' && path === '/links/fetch-icon') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const rawUrl = String(body.url || '').trim();
      let parsed;
      try { parsed = new URL(rawUrl); } catch (_) {
        return json({ ok: false, error: '网址格式不正确，需以 http:// 或 https:// 开头' }, 400);
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return json({ ok: false, error: '仅支持 http:// 或 https:// 网址' }, 400);
      }
      const isPublicHost = (h) => {
        const host = String(h || '').toLowerCase().replace(/^\[|\]$/g, '');
        if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
        if (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) return false;
        const m4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
        if (m4) {
          const [a, b] = [Number(m4[1]), Number(m4[2])];
          if (a === 0 || a === 10 || a === 127) return false;
          if (a === 169 && b === 254) return false;
          if (a === 172 && b >= 16 && b <= 31) return false;
          if (a === 192 && b === 168) return false;
          if (a === 100 && b >= 64 && b <= 127) return false;
        }
        return true;
      };
      if (!isPublicHost(parsed.hostname)) {
        return json({ ok: false, error: '不支持抓取内网或本机地址' }, 400);
      }

      const fetchWithTimeout = (target, ms, accept) => {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), ms);
        return fetch(target, {
          redirect: 'follow',
          signal: ctrl.signal,
          headers: {
            'User-Agent': 'DaydreamCafe-LinkBot/1.0 (+https://daydream7.pages.dev)',
            'Accept': accept || '*/*'
          }
        }).finally(() => clearTimeout(tid));
      };

      const bytesToB64 = (u8) => {
        let bin = '';
        for (let i = 0; i < u8.length; i += 8192) {
          bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
        }
        return btoa(bin);
      };

      const candidates = [];
      let baseHref = parsed.href;
      let pageTitle = '';
      const pushCand = (u) => {
        if (!u) return;
        try {
          const resolved = new URL(u, baseHref);
          if ((resolved.protocol === 'http:' || resolved.protocol === 'https:') && isPublicHost(resolved.hostname)) {
            if (!candidates.includes(resolved.href)) candidates.push(resolved.href);
          }
        } catch (_) {}
      };

      try {
        const pageRes = await fetchWithTimeout(parsed.href, 4500, 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8');
        if (pageRes && pageRes.ok) {
          if (pageRes.url) baseHref = pageRes.url;
          const ct = (pageRes.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('html') || ct.includes('xml') || !ct) {
            const html = (await pageRes.text()).slice(0, 120000);
            const titleM = html.match(/<title[^>]*>([\s\S]{1,120}?)<\/title>/i);
            if (titleM) pageTitle = titleM[1].replace(/\s+/g, ' ').trim();
            const linkTags = html.match(/<link\b[^>]*>/gi) || [];
            const appleIcons = [], stdIcons = [];
            for (const tag of linkTags) {
              const relM = tag.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
              const hrefM = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
              if (!relM || !hrefM) continue;
              const rel = (relM[1] || relM[2] || relM[3] || '').toLowerCase();
              const href = (hrefM[1] || hrefM[2] || hrefM[3] || '').trim();
              if (!href || href.startsWith('data:')) continue;
              if (rel.includes('apple-touch-icon')) appleIcons.push(href);
              else if (/\bicon\b/.test(rel)) stdIcons.push(href);
            }
            appleIcons.forEach(pushCand);
            stdIcons.forEach(pushCand);
            const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
            for (const tag of metaTags) {
              if (!/(?:property|name)\s*=\s*(?:"(?:og:image|twitter:image)"|'(?:og:image|twitter:image)')/i.test(tag)) continue;
              const cM = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
              if (cM) pushCand((cM[1] || cM[2] || cM[3] || '').trim());
            }
          }
        }
      } catch (_) {}

      try {
        const originUrl = new URL(baseHref);
        pushCand(originUrl.origin + '/apple-touch-icon.png');
        pushCand(originUrl.origin + '/favicon.png');
        pushCand(originUrl.origin + '/favicon.svg');
        pushCand(originUrl.origin + '/favicon.ico');
      } catch (_) {}

      const guessMime = (u, ct) => {
        const c = String(ct || '').split(';')[0].trim().toLowerCase();
        if (c.startsWith('image/')) return c;
        const low = String(u || '').toLowerCase().split('?')[0];
        if (low.endsWith('.png')) return 'image/png';
        if (low.endsWith('.svg')) return 'image/svg+xml';
        if (low.endsWith('.webp')) return 'image/webp';
        if (low.endsWith('.jpg') || low.endsWith('.jpeg')) return 'image/jpeg';
        if (low.endsWith('.gif')) return 'image/gif';
        if (low.endsWith('.ico')) return 'image/x-icon';
        return '';
      };

      for (const cand of candidates.slice(0, 6)) {
        try {
          const r = await fetchWithTimeout(cand, 3500, 'image/avif,image/webp,image/png,image/svg+xml,image/*,*/*;q=0.8');
          if (!r || !r.ok) continue;
          const ct = r.headers.get('content-type') || '';
          const mime = guessMime(r.url || cand, ct);
          if (!mime) continue;
          const buf = await r.arrayBuffer();
          if (!buf || buf.byteLength < 16 || buf.byteLength > 260000) continue;
          if (buf.byteLength <= 72000) {
            const dataUrl = 'data:' + mime + ';base64,' + bytesToB64(new Uint8Array(buf));
            return json({ ok: true, icon: dataUrl, sourceUrl: r.url || cand, title: pageTitle });
          }
          const finalUrl = r.url || cand;
          if (/^https:\/\//i.test(finalUrl)) {
            return json({ ok: true, icon: finalUrl, sourceUrl: finalUrl, title: pageTitle });
          }
        } catch (_) {}
      }

      return json({ ok: false, title: pageTitle, error: '未能从该站点抓取到可用图标，可手动上传头像或留空使用首字印章' });
    }
    if (method === 'POST' && path === '/links') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const name = String(body.name || '').trim().slice(0, 40);
      const url2 = String(body.url || '').trim().slice(0, 300);
      const desc = String(body.desc || '').trim().slice(0, 300);
      const icon = String(body.icon || '').trim().slice(0, 300000);
      if (!name) return json({ error: '请填写名字' }, 400);
      if (!/^https?:\/\//i.test(url2)) return json({ error: '网址要 http:// 或 https:// 开头' }, 400);
      const top = await env.DB.prepare('SELECT COALESCE(MAX(sort), 0) AS s FROM links').first();
      const sort = (Number(top && top.s) || 0) + 10;
      const r = await env.DB.prepare('INSERT INTO links (name, url, desc, icon, sort, created_at) VALUES (?,?,?,?,?,?)')
        .bind(name, url2, desc, icon, sort, nowStr()).run();
      return json({ id: r.meta.last_row_id }, 201);
    }
    let lm = path.match(/^\/links\/(\d+)$/);
    if (lm && method === 'DELETE') {
      const e = needAdmin(); if (e) return e;
      await env.DB.prepare('DELETE FROM links WHERE id=?').bind(Number(lm[1])).run();
      return json({ ok: true });
    }
    if (lm && method === 'PUT') {
      const e = needAdmin(); if (e) return e;
      const id = Number(lm[1]);
      const row = await env.DB.prepare('SELECT * FROM links WHERE id=?').bind(id).first();
      if (!row) return json({ error: '这条友链不在了' }, 404);
      const body = await readBody(request);
      const name = body.name != null ? String(body.name).trim().slice(0, 40) : row.name;
      const url2 = body.url != null ? String(body.url).trim().slice(0, 300) : row.url;
      const desc = body.desc != null ? String(body.desc).trim().slice(0, 300) : (row.desc || '');
      const icon = body.icon != null ? String(body.icon).trim().slice(0, 300000) : (row.icon || '');
      const sort = body.sort != null ? (parseInt(body.sort, 10) || 0) : row.sort;
      if (!name) return json({ error: '请填写名字' }, 400);
      if (!/^https?:\/\//i.test(url2)) return json({ error: '网址要 http:// 或 https:// 开头' }, 400);
      await env.DB.prepare('UPDATE links SET name=?, url=?, desc=?, icon=?, sort=? WHERE id=?').bind(name, url2, desc, icon, sort, id).run();
      return json({ ok: true });
    }

    /* ===== 角色卡（建表与补列已在 ensureSchema 中完成） =====
       GET 公开；POST / PUT / DELETE 管理员 */
    if (method === 'GET' && path === '/characters') {
      const rows = await env.DB.prepare(
        'SELECT id, slug, name, intro, initial, accent, edge, cover, texture, font, mark, sort, locked, created_at FROM characters ORDER BY sort, id'
      ).all();
      return jsonPublic(rows.results || [], 30);
    }
    if (method === 'POST' && path === '/characters') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const name = String(body.name || '').trim().slice(0, 40);
      if (!name) return json({ error: '先给角色起个名字' }, 400);
      let slug = String(body.slug || '').trim().slice(0, 60) || name.toLowerCase().replace(/\s+/g, '-');
      slug = slug.replace(/[^\w\-\u4e00-\u9fff]/g, '') || 'c' + Date.now().toString(36);
      const dup = await env.DB.prepare('SELECT id FROM characters WHERE slug=?').bind(slug).first();
      if (dup) slug = slug + '-' + Date.now().toString(36).slice(-4);
      const top = await env.DB.prepare('SELECT COALESCE(MAX(sort), 0) AS s FROM characters').first();
      const sort = body.sort != null ? (parseInt(body.sort, 10) || 0) : (Number(top && top.s) || 0) + 10;
      const r = await env.DB.prepare(
        'INSERT INTO characters (slug, name, intro, initial, accent, edge, cover, texture, font, mark, sort, locked, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'
      ).bind(
        slug, name,
        String(body.intro || '').slice(0, 400),
        String(body.initial || '').slice(0, 4),
        String(body.accent || '').slice(0, 20),
        String(body.edge || '').slice(0, 20),
        String(body.cover || '').slice(0, 400000),
        String(body.texture || '').slice(0, 20),
        String(body.font || '').slice(0, 20),
        String(body.mark || '').slice(0, 8),
        sort,
        body.locked ? 1 : 0,
        nowStr()
      ).run();
      return json({ id: r.meta.last_row_id, slug: slug }, 201);
    }
    let kc = path.match(/^\/characters\/(\d+)$/);
    if (kc && method === 'DELETE') {
      const e = needAdmin(); if (e) return e;
      await env.DB.prepare('DELETE FROM characters WHERE id=?').bind(Number(kc[1])).run();
      return json({ ok: true });
    }
    if (kc && method === 'PUT') {
      const e = needAdmin(); if (e) return e;
      const id = Number(kc[1]);
      const row = await env.DB.prepare('SELECT * FROM characters WHERE id=?').bind(id).first();
      if (!row) return json({ error: '这张角色卡不在了' }, 404);
      const body = await readBody(request);
      const pick = (k, cur, max) => (body[k] != null ? String(body[k]).slice(0, max) : cur);
      const name = (body.name != null ? String(body.name).trim().slice(0, 40) : row.name) || row.name;
      await env.DB.prepare(
        'UPDATE characters SET name=?, intro=?, initial=?, accent=?, edge=?, cover=?, texture=?, font=?, mark=?, sort=?, locked=? WHERE id=?'
      ).bind(
        name,
        pick('intro', row.intro || '', 400),
        pick('initial', row.initial || '', 4),
        pick('accent', row.accent || '', 20),
        pick('edge', row.edge || '', 20),
        pick('cover', row.cover || '', 400000),
        pick('texture', row.texture || '', 20),
        pick('font', row.font || '', 20),
        pick('mark', row.mark || '', 8),
        body.sort != null ? (parseInt(body.sort, 10) || 0) : row.sort,
        body.locked != null ? (body.locked ? 1 : 0) : (Number(row.locked) ? 1 : 0),
        id
      ).run();
      return json({ ok: true });
    }

    /* ===== 柒乃的八音盒（播放列表） =====
       GET    /api/music        公开：按 sort, id 排序
       POST   /api/music        管理员新增：{ title, artist, src }
       PUT    /api/music/<id>   管理员改：{ title?, artist?, src?, sort? }
       DELETE /api/music/<id>   管理员删
       src 允许站内 /api/music/file/<key>（上传的音频）、https:// 直链或 /media/… 路径 */
    const musicSrcOk = (v) => /^(https:\/\/|\/)/i.test(String(v || '').trim());

    /* 检测并清理 R2（env.MUSIC）中通过八音盒上传的音频资源 */
    const collectMusicKeyRefs = async () => {
      const refsMap = new Map();
      const addRef = (src, ref) => {
        if (typeof src !== 'string' || !src.startsWith('/api/music/file/')) return;
        const k = src.slice('/api/music/file/'.length).split('?')[0].trim();
        if (!k) return;
        if (!refsMap.has(k)) refsMap.set(k, []);
        refsMap.get(k).push(ref);
      };
      try {
        const mRows = await env.DB.prepare('SELECT id, title, src FROM music').all();
        for (const r of (mRows.results || [])) {
          addRef(r.src, { type: 'music', id: r.id, label: r.title || ('曲目 #' + r.id) });
        }
      } catch (e) {}
      try {
        const rawTea = await getSetting(env, 'tea_table_custom', '');
        if (rawTea) {
          const parsed = JSON.parse(rawTea);
          if (parsed && typeof parsed === 'object') {
            for (const gid of Object.keys(parsed)) {
              const g = parsed[gid];
              if (g && typeof g.bgm === 'string') {
                addRef(g.bgm, { type: 'tea', id: gid, label: '茶话厅 · ' + (g.bgmTitle || gid) });
              }
            }
          }
        }
      } catch (e) {}
      try {
        const roomRow = await env.DB.prepare('SELECT data FROM room_state WHERE id=1').first();
        if (roomRow && roomRow.data) {
          const rParsed = JSON.parse(roomRow.data);
          if (rParsed && rParsed.track && typeof rParsed.track.url === 'string') {
            addRef(rParsed.track.url, { type: 'room', id: 'room', label: '7の小屋 · ' + (rParsed.track.name || '房间音乐') });
          }
        }
      } catch (e) {}
      return refsMap;
    };

    const listAllR2Music = async () => {
      const objs = [];
      let cursor = undefined;
      for (let page = 0; page < 4; page++) {
        const res = await env.MUSIC.list({ limit: 500, cursor });
        for (const o of (res.objects || [])) objs.push(o);
        if (!res.truncated || !res.cursor) break;
        cursor = res.cursor;
      }
      return objs;
    };

    if (method === 'GET' && path === '/music/files') {
      const e = needAdmin(); if (e) return e;
      if (!env.MUSIC) {
        return json({ bound: false, totalCount: 0, totalBytes: 0, unusedCount: 0, unusedBytes: 0, files: [] });
      }
      const [objs, refsMap] = await Promise.all([listAllR2Music(), collectMusicKeyRefs()]);
      const etagCount = new Map();
      const sizeCount = new Map();
      for (const o of objs) {
        if (o.etag) etagCount.set(o.etag, (etagCount.get(o.etag) || 0) + 1);
        const sz = Number(o.size) || 0;
        if (sz > 0) sizeCount.set(sz, (sizeCount.get(sz) || 0) + 1);
      }
      let totalBytes = 0, unusedCount = 0, unusedBytes = 0;
      const files = objs.map((o) => {
        const sz = Number(o.size) || 0;
        totalBytes += sz;
        const refs = refsMap.get(o.key) || [];
        const inUse = refs.length > 0;
        if (!inUse) { unusedCount++; unusedBytes += sz; }
        const dupByEtag = !!(o.etag && (etagCount.get(o.etag) || 0) > 1);
        const dupBySize = !!(sz > 0 && (sizeCount.get(sz) || 0) > 1);
        return {
          key: o.key,
          src: '/api/music/file/' + o.key,
          size: sz,
          uploaded: o.uploaded ? new Date(o.uploaded).toISOString() : '',
          etag: o.etag || '',
          refs,
          inUse,
          duplicate: dupByEtag || dupBySize
        };
      });
      files.sort((a, b) => {
        if (a.inUse !== b.inUse) return a.inUse ? 1 : -1;
        if (a.duplicate !== b.duplicate) return a.duplicate ? -1 : 1;
        return String(b.uploaded || '').localeCompare(String(a.uploaded || ''));
      });
      return json({
        bound: true,
        totalCount: files.length,
        totalBytes,
        unusedCount,
        unusedBytes,
        files
      });
    }

    if ((method === 'DELETE' && path === '/music/files') || (method === 'POST' && path === '/music/files/delete')) {
      const e = needAdmin(); if (e) return e;
      if (!env.MUSIC) return json({ error: '还没绑定 R2 存储（MUSIC）' }, 500);
      const body = await readBody(request);
      const refsMap = await collectMusicKeyRefs();
      if (body.unusedOnly) {
        const objs = await listAllR2Music();
        const targets = objs.filter((o) => !refsMap.has(o.key));
        let freedBytes = 0;
        for (let i = 0; i < targets.length; i += 20) {
          const chunk = targets.slice(i, i + 20);
          await Promise.all(chunk.map(async (o) => {
            try { await env.MUSIC.delete(o.key); freedBytes += (Number(o.size) || 0); } catch (_) {}
          }));
        }
        return json({ ok: true, deleted: targets.length, freedBytes });
      }
      const rawKeys = Array.isArray(body.keys) ? body.keys : (body.key ? [body.key] : []);
      const keys = rawKeys.map((k) => String(k || '').trim()).filter((k) => k && !k.includes('..') && k.length <= 260);
      if (!keys.length) return json({ error: '请指定要删除的音频资源 key' }, 400);
      if (!body.force) {
        const busy = keys.filter((k) => refsMap.has(k));
        if (busy.length) {
          return json({
            error: '该音频资源正在被曲目或茶话厅引用，请先移除引用或确认强制删除',
            inUse: true,
            refs: refsMap.get(busy[0]) || []
          }, 409);
        }
      }
      for (const k of keys) {
        try { await env.MUSIC.delete(k); } catch (_) {}
      }
      return json({ ok: true, deleted: keys.length });
    }

    /* 上传音频进 R2（Pages 的 R2 绑定，变量名 MUSIC）：文件原样 POST，?name= 只取扩展名，上限 20MB */
    const AUDIO_EXT_MIME = {
      '.mp3': 'audio/mpeg',
      '.m4a': 'audio/mp4',
      '.ogg': 'audio/ogg',
      '.wav': 'audio/wav',
      '.flac': 'audio/flac',
      '.aac': 'audio/aac',
      '.webm': 'audio/webm',
    };
    const audioMimeFromKey = (k, stored) => {
      const mExt = /\.(mp3|m4a|ogg|wav|flac|aac|webm)$/i.exec(String(k || ''));
      const ext = mExt ? ('.' + mExt[1].toLowerCase()) : '';
      const byExt = ext ? AUDIO_EXT_MIME[ext] : '';
      if (byExt && (!stored || stored === 'audio/mpeg' && ext !== '.mp3')) return byExt;
      return stored || byExt || 'audio/mpeg';
    };
    if (method === 'POST' && path === '/music/upload') {
      const e = needAdmin(); if (e) return e;
      if (!env.MUSIC) return json({ error: '还没绑定 R2 存储（MUSIC），先按说明配好 bucket' }, 500);
      const name = String(url.searchParams.get('name') || 'song.mp3');
      const ext = '.' + (/(mp3|m4a|ogg|wav|flac|aac|webm)$/i.exec(name) || [0, 'mp3'])[1].toLowerCase();
      const ctRaw = String(request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const ct = (/^audio\/[a-z0-9.+-]+$/.test(ctRaw) && !(ctRaw === 'audio/mpeg' && ext !== '.mp3'))
        ? ctRaw
        : (AUDIO_EXT_MIME[ext] || 'audio/mpeg');
      const buf = await request.arrayBuffer();
      if (!buf || !buf.byteLength) return json({ error: '空文件' }, 400);
      if (buf.byteLength > 20 * 1024 * 1024) return json({ error: '文件超过 20MB' }, 413);
      const key = 'music/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + ext;
      await env.MUSIC.put(key, buf, { httpMetadata: { contentType: ct } });
      return json({ key: key, src: '/api/music/file/' + key }, 201);
    }
    m = path.match(/^\/music\/file\/(.+)$/);
    if (m && (method === 'GET' || method === 'HEAD')) {
      if (!env.MUSIC) return json({ error: '还没绑定 R2 存储（MUSIC）' }, 500);
      const edgeCache = (typeof caches !== 'undefined' && caches && caches.default) ? caches.default : null;
      const cacheKeyUrl = new URL(url.origin + url.pathname);
      const cacheKeyReq = new Request(cacheKeyUrl.toString(), { method: 'GET' });
      const rangeHeader = request.headers.get('range');

      // 优先命中 Cloudflare 边缘节点缓存（支持 Range 206 切片就近秒出，无需每次跨洋回源 R2）
      if (edgeCache) {
        try {
          const hit = await edgeCache.match(method === 'GET' ? request : cacheKeyReq);
          if (hit) {
            if (method === 'HEAD') {
              return new Response(null, { status: hit.status, headers: hit.headers });
            }
            return hit;
          }
        } catch (e) {}
      }

      const obj = rangeHeader
        ? await env.MUSIC.get(m[1], { range: request.headers })
        : await env.MUSIC.get(m[1]);
      if (!obj) return json({ error: '文件不存在' }, 404);
      const ct = audioMimeFromKey(m[1], obj.httpMetadata && obj.httpMetadata.contentType);
      const headers = {
        'content-type': ct,
        'accept-ranges': 'bytes',
        'cache-control': 'public, max-age=31536000, immutable',
      };
      if (obj.httpEtag) headers['etag'] = obj.httpEtag;
      const total = Number(obj.size);
      if (rangeHeader && obj.range && Number.isFinite(total) && total > 0) {
        let start = 0, len = total;
        if (typeof obj.range.offset === 'number') {
          start = obj.range.offset;
          len = typeof obj.range.length === 'number' ? obj.range.length : (total - start);
        } else if (typeof obj.range.suffix === 'number') {
          len = Math.min(obj.range.suffix, total);
          start = Math.max(0, total - len);
        }
        const end = Math.max(start, start + len - 1);
        headers['content-range'] = `bytes ${start}-${end}/${total}`;
        headers['content-length'] = String(end - start + 1);
        // 首次收到 Range 且文件 <= 16MB 时，后台异步将完整 200 写入边缘缓存，后续分片直接就近命中
        if (edgeCache && method === 'GET' && total <= 16 * 1024 * 1024 && typeof context.waitUntil === 'function') {
          context.waitUntil((async () => {
            try {
              const already = await edgeCache.match(cacheKeyReq);
              if (already) return;
              const fullObj = await env.MUSIC.get(m[1]);
              if (!fullObj) return;
              const fullHeaders = {
                'content-type': ct,
                'accept-ranges': 'bytes',
                'cache-control': 'public, max-age=31536000, immutable',
                'content-length': String(total),
              };
              if (fullObj.httpEtag) fullHeaders['etag'] = fullObj.httpEtag;
              await edgeCache.put(cacheKeyReq, new Response(fullObj.body, { status: 200, headers: fullHeaders }));
            } catch (e) {}
          })());
        }
        return new Response(method === 'HEAD' ? null : obj.body, { status: 206, headers });
      }
      if (Number.isFinite(total) && total >= 0) headers['content-length'] = String(total);
      const resp = new Response(method === 'HEAD' ? null : obj.body, { status: 200, headers });
      if (edgeCache && method === 'GET' && Number.isFinite(total) && total > 0 && total <= 16 * 1024 * 1024 && typeof context.waitUntil === 'function') {
        context.waitUntil(edgeCache.put(cacheKeyReq, resp.clone()).catch(() => {}));
      }
      return resp;
    }

    /* ===== 八音盒专辑 =====
       GET    /api/albums        公开：[{id,name,sort,n}]
       POST   /api/albums        管理员：{ name }
       PUT    /api/albums/<id>   管理员：{ name?, sort? }
       DELETE /api/albums/<id>   管理员：专辑删掉，里面的歌回到「未分辑」 */
    if (method === 'GET' && path === '/albums') {
      const rows = await env.DB.prepare(
        `SELECT a.id, a.name, a.sort,
                (SELECT COUNT(*) FROM music m WHERE m.album_id = a.id) AS n
           FROM albums a ORDER BY a.sort, a.id`
      ).all();
      return json(rows.results || []);
    }
    if (method === 'POST' && path === '/albums') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const name = String(body.name || '').trim().slice(0, 40);
      if (!name) return json({ error: '给专辑起个名字' }, 400);
      const top = await env.DB.prepare('SELECT COALESCE(MAX(sort), 0) AS s FROM albums').first();
      const sort = (Number(top && top.s) || 0) + 10;
      const r = await env.DB.prepare('INSERT INTO albums (name, sort, created_at) VALUES (?,?,?)')
        .bind(name, sort, nowStr()).run();
      return json({ id: r.meta.last_row_id, name: name, sort: sort, n: 0 }, 201);
    }
    m = path.match(/^\/albums\/(\d+)$/);
    if (m && method === 'PUT') {
      const e = needAdmin(); if (e) return e;
      const id = Number(m[1]);
      const row = await env.DB.prepare('SELECT * FROM albums WHERE id=?').bind(id).first();
      if (!row) return json({ error: '没有这张专辑' }, 404);
      const body = await readBody(request);
      const name = body.name != null ? String(body.name).trim().slice(0, 40) : row.name;
      const sort = body.sort != null ? (parseInt(body.sort, 10) || 0) : row.sort;
      if (!name) return json({ error: '名字不能空着' }, 400);
      await env.DB.prepare('UPDATE albums SET name=?, sort=? WHERE id=?').bind(name, sort, id).run();
      return json({ ok: true });
    }
    if (m && method === 'DELETE') {
      const e = needAdmin(); if (e) return e;
      const id = Number(m[1]);
      await env.DB.prepare('UPDATE music SET album_id=NULL WHERE album_id=?').bind(id).run();
      await env.DB.prepare('DELETE FROM albums WHERE id=?').bind(id).run();
      return json({ ok: true });
    }

    if (method === 'GET' && path === '/music') {
      const rows = await env.DB.prepare(
        "SELECT id, title, artist, src, sort, album_id, COALESCE(lyrics, '') AS lyrics, created_at FROM music ORDER BY sort, id"
      ).all();
      return json(rows.results || []);
    }
    if (method === 'POST' && path === '/music') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const title = String(body.title || '').trim().slice(0, 120);
      const artist = String(body.artist || '').trim().slice(0, 80);
      const src = String(body.src || '').trim().slice(0, 500);
      const lyrics = String(body.lyrics || '').replace(/\r\n?/g, '\n').trim().slice(0, 20000);
      if (!title) return json({ error: '请填写曲名' }, 400);
      if (!musicSrcOk(src)) return json({ error: '音频地址要站内 /api/music/file/… 或 https:// 直链' }, 400);
      const top = await env.DB.prepare('SELECT COALESCE(MAX(sort), 0) AS s FROM music').first();
      const sort = (Number(top && top.s) || 0) + 10;
      const albumId = body.album_id != null && body.album_id !== '' ? (parseInt(body.album_id, 10) || null) : null;
      const r = await env.DB.prepare(
        'INSERT INTO music (title, artist, src, sort, album_id, lyrics, created_at) VALUES (?,?,?,?,?,?,?)'
      ).bind(title, artist, src, sort, albumId, lyrics, nowStr()).run();
      return json({ id: r.meta.last_row_id }, 201);
    }
    m = path.match(/^\/music\/(\d+)$/);
    if (m && method === 'DELETE') {
      const e = needAdmin(); if (e) return e;
      const mid = Number(m[1]);
      const existing = await env.DB.prepare('SELECT src FROM music WHERE id=?').bind(mid).first();
      await env.DB.prepare('DELETE FROM music WHERE id=?').bind(mid).run();
      if (existing && env.MUSIC && typeof existing.src === 'string' && existing.src.startsWith('/api/music/file/')) {
        const key = existing.src.slice('/api/music/file/'.length).split('?')[0];
        if (key) {
          const refsAfter = await collectMusicKeyRefs();
          if (!refsAfter.has(key)) {
            try { await env.MUSIC.delete(key); } catch (err) {}
          }
        }
      }
      return json({ ok: true });
    }
    if (m && method === 'PUT') {
      const e = needAdmin(); if (e) return e;
      const id = Number(m[1]);
      const row = await env.DB.prepare('SELECT * FROM music WHERE id=?').bind(id).first();
      if (!row) return json({ error: '这首曲子不在列表里' }, 404);
      const body = await readBody(request);
      const title = body.title != null ? String(body.title).trim().slice(0, 120) : row.title;
      const artist = body.artist != null ? String(body.artist).trim().slice(0, 80) : row.artist;
      const src = body.src != null ? String(body.src).trim().slice(0, 500) : row.src;
      const sort = body.sort != null ? (parseInt(body.sort, 10) || 0) : row.sort;
      const albumId = body.album_id !== undefined
        ? (body.album_id == null || body.album_id === '' ? null : (parseInt(body.album_id, 10) || null))
        : row.album_id;
      const lyrics = body.lyrics !== undefined
        ? String(body.lyrics || '').replace(/\r\n?/g, '\n').trim().slice(0, 20000)
        : (row.lyrics || '');
      if (!title) return json({ error: '请填写曲名' }, 400);
      if (!musicSrcOk(src)) return json({ error: '音频地址要站内 /api/music/file/… 或 https:// 直链' }, 400);
      await env.DB.prepare('UPDATE music SET title=?, artist=?, src=?, sort=?, album_id=?, lyrics=? WHERE id=?')
        .bind(title, artist || '', src, sort, albumId, lyrics, id).run();
      return json({ ok: true });
    }

    // 后台编辑用：取标记原文（只有管理员拿得到，而且不缓存）。
    // ⚠️ 必须放在 needAdmin 定义之后 —— 它是局部 const，放在前面会触发 TDZ 报错（表现为 500）
    m = path.match(/^\/admin\/source\/(\d+)$/);
    if (method === 'GET' && m) {
      const e = needAdmin(); if (e) return e;
      try {
        const row = await env.DB.prepare('SELECT source, content FROM articles WHERE id=?').bind(Number(m[1])).first();
        if (!row) return json({ error: '文章不存在' }, 404);
        return json({ source: row.source || '' });
      } catch (err) {
        // 只给管理员看的诊断信息：方便定位"字段没加上"这类问题
        return json({ error: '读取标记原文失败', detail: String((err && err.message) || err).slice(0, 160) }, 500);
      }
    }

    /* ---------- 导出（管理员）----------
       · /admin/export/txt/:id  → 单篇 TXT，用于"一节一节导出"
       · /admin/export/zip      → 全部打包成 ZIP，里面一篇一个 txt（不合并成一个文件）
       · /admin/export?format=json → 完整备份（含标记原文 source，日后恢复靠它）
       ZIP 是自己按规范拼的（Worker 里没有 zip 库）：只做"存储"不压缩，
       格式简单、可预期，任何解压软件都能打开。 */
    if (method === 'GET' && (path === '/admin/export/zip' || path.indexOf('/admin/export/txt/') === 0 || path === '/admin/export')) {
      const e = needAdmin(); if (e) return e;
      const stamp = nowStr().slice(0, 10);

      // 把一篇文章渲染成 txt
      const txtOf = (a) => {
        const title = a.category === 'main'
          ? ((a.chapter_title || '') + (a.section_title ? ' · ' + a.section_title : ''))
          : (a.title || '未命名');
        return title + '\n'
          + '更新：' + (a.updated_at || '') + '\n\n'
          + '─'.repeat(20) + '\n\n'
          + htmlToPlain(a.content || '') + '\n';
      };
      // 压缩包里的路径：分类/章/节.txt
      const safe = (t) => String(t || '').replace(/[\\/:*?"<>|]/g, '_').trim() || '未命名';
      const pathOf = (a) => {
        if (a.category === 'main') {
          return '主线故事/' + safe(a.chapter_title) + '/' + safe(a.section_title) + '.txt';
        }
        return (a.category === 'personal' ? '个人章' : '设定') + '/' + safe(a.title) + '.txt';
      };

      const one = path.match(/^\/admin\/export\/txt\/(\d+)$/);
      if (one) {
        const a = await env.DB.prepare('SELECT * FROM articles WHERE id=?').bind(Number(one[1])).first();
        if (!a) return json({ error: '文章不存在' }, 404);
        const name = safe(a.category === 'main' ? (a.chapter_title + '-' + a.section_title) : a.title) + '.txt';
        return new Response(txtOf(a), { headers: {
          'content-type': 'text/plain; charset=utf-8',
          'content-disposition': 'attachment; filename="' + encodeURIComponent(name) + '"',
          'cache-control': 'no-store'
        } });
      }

      const rows = await env.DB.prepare(
        'SELECT * FROM articles ORDER BY category, chapter_no, section_no, id'
      ).all();
      const items = (rows && rows.results) || [];

      if (path === '/admin/export') {
        const payload = {
          site: '白日梦', exported_at: nowStr(), count: items.length,
          articles: items.map(a => ({
            id: a.id, category: a.category, chapter_no: a.chapter_no, chapter_title: a.chapter_title,
            section_no: a.section_no, section_title: a.section_title, title: a.title,
            source: a.source || '', text: htmlToPlain(a.content || ''),
            created_at: a.created_at, updated_at: a.updated_at
          }))
        };
        return new Response(JSON.stringify(payload, null, 2), { headers: {
          'content-type': 'application/json; charset=utf-8',
          'content-disposition': 'attachment; filename="daydream-backup-' + stamp + '.json"',
          'cache-control': 'no-store'
        } });
      }

      // ---- 下面是自己拼 ZIP（存储方式，不压缩）----
      const crc32 = (bytes) => {
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) {
          crc ^= bytes[i];
          for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
      };
      const enc = new TextEncoder();
      const files = items.map(a => ({ name: pathOf(a), data: enc.encode(txtOf(a)) }));
      const chunks = [];
      const central = [];
      let offset = 0;
      files.forEach(f => {
        const nameB = enc.encode(f.name);
        const crc = crc32(f.data);
        const lh = new DataView(new ArrayBuffer(30));
        lh.setUint32(0, 0x04034b50, true);          // 本地文件头签名
        lh.setUint16(4, 20, true);                  // 需要版本 2.0
        lh.setUint16(6, 0x0800, true);              // 文件名是 UTF-8
        lh.setUint16(8, 0, true);                   // 存储（不压缩）
        lh.setUint16(10, 0, true); lh.setUint16(12, 0, true);   // 时间/日期留 0
        lh.setUint32(14, crc, true);
        lh.setUint32(18, f.data.length, true);      // 压缩后大小 = 原大小
        lh.setUint32(22, f.data.length, true);
        lh.setUint16(26, nameB.length, true);
        lh.setUint16(28, 0, true);
        chunks.push(new Uint8Array(lh.buffer), nameB, f.data);
        const cd = new DataView(new ArrayBuffer(46));
        cd.setUint32(0, 0x02014b50, true);          // 中央目录签名
        cd.setUint16(4, 20, true); cd.setUint16(6, 20, true);
        cd.setUint16(8, 0x0800, true);
        cd.setUint16(10, 0, true);
        cd.setUint16(12, 0, true); cd.setUint16(14, 0, true);
        cd.setUint32(16, crc, true);
        cd.setUint32(20, f.data.length, true);
        cd.setUint32(24, f.data.length, true);
        cd.setUint16(28, nameB.length, true);
        cd.setUint16(30, 0, true); cd.setUint16(32, 0, true);
        cd.setUint16(34, 0, true); cd.setUint16(36, 0, true);
        cd.setUint32(38, 0, true);
        cd.setUint32(42, offset, true);             // 本地头偏移
        central.push(new Uint8Array(cd.buffer), nameB);
        offset += 30 + nameB.length + f.data.length;
      });
      const cdSize = central.reduce((n, x) => n + x.length, 0);
      const eocd = new DataView(new ArrayBuffer(22));
      eocd.setUint32(0, 0x06054b50, true);
      eocd.setUint16(8, files.length, true);
      eocd.setUint16(10, files.length, true);
      eocd.setUint32(12, cdSize, true);
      eocd.setUint32(16, offset, true);
      const all = chunks.concat(central, [new Uint8Array(eocd.buffer)]);
      const total = all.reduce((n, x) => n + x.length, 0);
      const out = new Uint8Array(total);
      let p = 0;
      all.forEach(x => { out.set(x, p); p += x.length; });
      return new Response(out, { headers: {
        'content-type': 'application/zip',
        'content-disposition': 'attachment; filename="daydream-' + stamp + '.zip"',
        'cache-control': 'no-store'
      } });
    }

    /* ===== 留言板：黑板内容（仅管理员可改，就是「今日推荐」那块） ===== */
    if (method === 'PUT' && path === '/admin/board') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const note = String(body.note || '').slice(0, 500);
      await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
        .bind('board_note', note).run();
      return json({ ok: true, note });
    }

    /* ===== 节日彩蛋模式推送（仅管理员可改，写入 D1 settings.festival_theme） ===== */
    if (method === 'PUT' && path === '/admin/festival') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const theme = String(body.theme || '').trim();
      if (!['none', 'christmas', 'newyear'].includes(theme)) {
        return json({ error: '无效的节日彩蛋主题' }, 400);
      }
      await setSetting(env, 'festival_theme', theme);
      return json({ ok: true, festival: theme });
    }

    /* ===== 世界海图自定义编排（仅管理员可改，写入 D1 settings.world_atlas_custom） ===== */
    if (method === 'PUT' && path === '/admin/atlas') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      if (body.custom === null) {
        await setSetting(env, 'world_atlas_custom', '');
        return json({ ok: true, custom: null });
      }
      if (!body.custom || typeof body.custom !== 'object' || Array.isArray(body.custom)) {
        return json({ error: '无效的海图配置数据' }, 400);
      }
      const allowedRegions = ['aurea', 'chenhai', 'veloria', 'highseas'];
      const allowedShapes = new Set(['diamond', 'star', 'hex', 'circle', 'ring', 'flag', 'anchor']);
      const sanitized = {};
      for (const rid of allowedRegions) {
        const reg = body.custom[rid];
        if (!reg || typeof reg !== 'object') continue;
        const outReg = {};
        if (Array.isArray(reg.landmarks)) {
          outReg.landmarks = reg.landmarks.slice(0, 60).map((lm, idx) => {
            const x = Number(lm && lm.x);
            const y = Number(lm && lm.y);
            const shape = allowedShapes.has(lm && lm.shape) ? lm.shape : 'diamond';
            const color = (typeof (lm && lm.color) === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(lm.color.trim()))
              ? lm.color.trim() : '#2e749e';
            const cleanLm = {
              id: String((lm && lm.id) || `${rid}-pin-${idx}`).slice(0, 64),
              name: String((lm && lm.name) || '未命名地标').trim().slice(0, 80),
              short: String((lm && lm.short) || (lm && lm.name) || '地标').trim().slice(0, 40),
              shape,
              color,
              x: Number.isFinite(x) ? Math.round(x * 100) / 100 : 0,
              y: Number.isFinite(y) ? Math.round(y * 100) / 100 : 0,
            };
            if (lm && lm.articleId != null && lm.articleId !== '') {
              cleanLm.articleId = String(lm.articleId).slice(0, 32);
            }
            if (lm && Array.isArray(lm.matchTitles)) {
              cleanLm.matchTitles = lm.matchTitles.slice(0, 8).map(t => String(t).slice(0, 80));
            }
            if (lm && lm.fallbackId != null && Number.isFinite(Number(lm.fallbackId))) {
              cleanLm.fallbackId = Number(lm.fallbackId);
            }
            if (lm && lm.footnote && typeof lm.footnote === 'object') {
              cleanLm.footnote = {
                subtitle: String(lm.footnote.subtitle || '').slice(0, 120),
                summary: String(lm.footnote.summary || '').slice(0, 1000),
                tags: Array.isArray(lm.footnote.tags)
                  ? lm.footnote.tags.slice(0, 10).map(t => String(t).slice(0, 40))
                  : [],
              };
            }
            return cleanLm;
          });
        }
        if (Array.isArray(reg.characters)) {
          outReg.characters = reg.characters.slice(0, 60).map(c => String(c).trim().slice(0, 40)).filter(Boolean);
        }
        sanitized[rid] = outReg;
      }
      const serialized = JSON.stringify(sanitized);
      if (serialized.length > 65536) {
        return json({ error: '海图配置体积超过上限（64 KB）' }, 400);
      }
      await setSetting(env, 'world_atlas_custom', serialized);
      return json({ ok: true, custom: sanitized });
    }

    /* ===== 星历自定义编排（仅管理员可改，写入 D1 settings.star_calendar_custom） ===== */
    if (method === 'PUT' && path === '/admin/calendar') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      if (body.custom === null) {
        await setSetting(env, 'star_calendar_custom', '');
        return json({ ok: true, custom: null });
      }
      if (!body.custom || typeof body.custom !== 'object' || Array.isArray(body.custom)) {
        return json({ error: '无效的星历配置数据' }, 400);
      }
      const allowedTypes = new Set(['fest', 'story', 'birthday', 'setting', 'other', 'doubt', 'memo']);
      const allowedStamps = new Set(['lantern', 'cake', 'quill', 'star', 'sakura', 'wave', 'coffee', 'seal', 'none']);
      const cleanEntry = (it) => {
        if (!it || typeof it !== 'object') return null;
        const type = allowedTypes.has(it.type) ? it.type : 'story';
        const stamp = allowedStamps.has(it.stamp) ? it.stamp : undefined;
        const title = it.title ? String(it.title).trim().slice(0, 24) : '';
        const text = String(it.text || '').trim().slice(0, 600);
        if (!title && !text) return null;
        const out = { type, text: text || title };
        if (title) out.title = title;
        if (stamp) out.stamp = stamp;
        if (it.articleId != null && Number.isFinite(Number(it.articleId)) && Number(it.articleId) > 0) {
          out.articleId = Math.round(Number(it.articleId));
          if (it.linkLabel) out.linkLabel = String(it.linkLabel).trim().slice(0, 64);
        }
        return out;
      };
      const cleanBucket = (src, keyRe, maxKeys) => {
        const out = {};
        if (!src || typeof src !== 'object' || Array.isArray(src)) return out;
        let count = 0;
        for (const k of Object.keys(src)) {
          if (count >= maxKeys) break;
          if (!keyRe.test(k) || !Array.isArray(src[k])) continue;
          const arr = src[k].slice(0, 12).map(cleanEntry).filter(Boolean);
          if (arr.length) { out[k] = arr; count++; }
        }
        return out;
      };
      const sanitized = {
        notes: cleanBucket(body.custom.notes, /^\d{1,4}-\d{1,2}-\d{1,2}$/, 400),
        yearly: cleanBucket(body.custom.yearly, /^\d{1,2}-\d{1,2}$/, 200),
      };
      const serialized = JSON.stringify(sanitized);
      if (serialized.length > 65536) {
        return json({ error: '星历配置体积超过上限（64 KB）' }, 400);
      }
      await setSetting(env, 'star_calendar_custom', serialized);
      return json({ ok: true, custom: sanitized });
    }

    /* ===== 7の小屋（创作者个人站）：云端内容读写 + 公开匿名提问箱 ===== */
    if (method === 'GET' && path === '/room/content') {
      const row = await env.DB.prepare('SELECT data, updated_at FROM room_state WHERE id=1').first();
      let content = null;
      if (row && row.data) {
        try {
          const parsed = JSON.parse(row.data);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).length) {
            content = parsed;
          }
        } catch (e) {}
      }
      return json({
        owner: !!(user && user.role === 'admin'),
        content,
        updated_at: (row && row.updated_at) || null
      });
    }
    if (method === 'PUT' && path === '/room/content') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const c = body && body.content;
      if (!c || typeof c !== 'object' || Array.isArray(c)) {
        return json({ error: '小屋内容格式不正确' }, 400);
      }
      const strOk = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
      if (!strOk(c.bio, 2400) || !strOk(c.site, 2400) || !strOk(c.status, 26)
          || !strOk(c.tagline, 30) || !strOk(c.whale, 100) || !strOk(c.greeting, 100)) {
        return json({ error: '个人资料或基础字段不符合长度要求' }, 400);
      }
      if (!Array.isArray(c.choices) || c.choices.length !== 3) {
        return json({ error: '对话选项必须为 3 项' }, 400);
      }
      const serialized = JSON.stringify(c);
      if (serialized.length > 600000) {
        return json({ error: '内容体积过大，请通过图库上传照片与 R2 上传音频' }, 413);
      }
      // 读取旧曲目路径，若新配置换掉或移除且主站八音盒/茶话厅不再引用，顺手回收 R2 冗余文件
      let oldTrackKey = '';
      if (env.MUSIC) {
        try {
          const prev = await env.DB.prepare('SELECT data FROM room_state WHERE id=1').first();
          const prevObj = prev && prev.data ? JSON.parse(prev.data) : null;
          const prevUrl = prevObj && prevObj.track && typeof prevObj.track.url === 'string' ? prevObj.track.url : '';
          const nextUrl = c.track && typeof c.track.url === 'string' ? c.track.url : '';
          if (prevUrl && prevUrl !== nextUrl && prevUrl.startsWith('/api/music/file/')) {
            oldTrackKey = prevUrl.slice('/api/music/file/'.length).split('?')[0].trim();
          }
        } catch (e) {}
      }
      const ts = nowStr();
      await env.DB.prepare(
        'INSERT INTO room_state (id, data, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at'
      ).bind(serialized, ts).run();
      if (oldTrackKey && env.MUSIC) {
        try {
          const refsAfter = await collectMusicKeyRefs();
          if (!refsAfter.has(oldTrackKey)) await env.MUSIC.delete(oldTrackKey);
        } catch (e) {}
      }
      return json({ ok: true, updated_at: ts });
    }
    if (path === '/room/questions' || path === '/questions') {
      const isAdmin = !!(user && user.role === 'admin');
      if (method === 'GET') {
        const cursor = Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER);
        if (!Number.isSafeInteger(cursor) || cursor <= 0) return json({ error: '页码无效。' }, 400);
        const includeHidden = isAdmin && url.searchParams.get('manage') === '1';
        const list = await env.DB.prepare(
          `SELECT q.id, q.question, q.answer, q.created, (h.question_id IS NOT NULL) AS hidden
             FROM room_questions q
             LEFT JOIN room_hidden_questions h ON h.question_id = q.id
            WHERE q.id < ? AND (? = 1 OR h.question_id IS NULL)
            ORDER BY q.id DESC LIMIT 26`
        ).bind(cursor, includeHidden ? 1 : 0).all();
        const rows = (list.results || []).map((r) => ({
          id: r.id, question: r.question, answer: r.answer || '', created: r.created, hidden: !!r.hidden
        }));
        return json({ items: rows.slice(0, 25), more: rows.length > 25, manager: isAdmin, adminEnabled: false });
      }
      if (method === 'POST') {
        const ip = clientIp(request);
        if (!isAdmin && ip) {
          const rl = await hitRateLimit(env, 'room_q_ip', ip, 4, 600);
          if (!rl.ok) return json({ error: '提问过于频繁，请 10 分钟后再试。' }, 429);
        }
        const body = await readBody(request);
        const q = typeof body.question === 'string' ? body.question.trim() : '';
        if (!q || q.length > 240 || q.includes('\0')) return json({ error: '请填写 1 至 240 字的问题。' }, 400);
        const now = Date.now();
        const r = await env.DB.prepare(
          `INSERT INTO room_questions (question, created)
           SELECT ?, ?
            WHERE NOT EXISTS (SELECT 1 FROM room_questions WHERE created > ? AND question = ?)
              AND (SELECT COUNT(*) FROM room_questions WHERE created > ?) < 30`
        ).bind(q, now, now - 90000, q, now - 60000).run();
        if (!r.meta || !r.meta.changes) return json({ error: '问题已提交过，或提问过于频繁。请稍后再试。' }, 429);
        return json({ ok: true }, 201);
      }
      if (method === 'PATCH' || method === 'DELETE') {
        const e = needAdmin(); if (e) return e;
        const body = await readBody(request);
        const id = Number(body && body.id);
        if (!Number.isSafeInteger(id) || id < 1) return json({ error: '问题编号无效。' }, 400);
        if (method === 'DELETE') {
          await env.DB.prepare('DELETE FROM room_hidden_questions WHERE question_id=?').bind(id).run();
          const r = await env.DB.prepare('DELETE FROM room_questions WHERE id=?').bind(id).run();
          return (r.meta && r.meta.changes) ? json({ ok: true }) : json({ error: '问题已移除。' }, 404);
        }
        if (typeof body.hidden === 'boolean') {
          if (body.hidden) {
            const exists = await env.DB.prepare('SELECT id FROM room_questions WHERE id=?').bind(id).first();
            if (!exists) return json({ error: '问题已移除。' }, 404);
            await env.DB.prepare('INSERT OR IGNORE INTO room_hidden_questions (question_id) VALUES (?)').bind(id).run();
          } else {
            await env.DB.prepare('DELETE FROM room_hidden_questions WHERE question_id=?').bind(id).run();
          }
          return json({ ok: true });
        }
        const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
        if (!answer || answer.length > 2600 || answer.includes('\0')) {
          return json({ error: '请填写 1 至 2600 字的回答。' }, 400);
        }
        const r = await env.DB.prepare('UPDATE room_questions SET answer=? WHERE id=?').bind(answer, id).run();
        return (r.meta && r.meta.changes) ? json({ ok: true }) : json({ error: '问题已移除。' }, 404);
      }
      return json({ error: '不支持此操作。' }, 405);
    }

    /* ===== 星愿茶话厅（角色茶桌）自定义编排（仅管理员可改，写入 D1 settings.tea_table_custom） ===== */
    if (method === 'PUT' && path === '/admin/tea-table') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      if (body.custom === null) {
        await setSetting(env, 'tea_table_custom', '');
        return json({ ok: true, custom: null });
      }
      if (!body.custom || typeof body.custom !== 'object' || Array.isArray(body.custom)) {
        return json({ error: '无效的角色茶桌配置数据' }, 400);
      }
      const allowedChars = new Set(['yuu', 'Aoba', 'Inori', 'Noah', 'Kaede', 'Akine', 'Lutsuki', 'NanaNo']);
      const multiSlots = ['open', 'sig', 'winRound', 'loseRound'];
      const singleSlots = ['victory', 'defeat'];
      const sanitized = {};
      for (const id of Object.keys(body.custom)) {
        if (!allowedChars.has(id)) continue;
        const src = body.custom[id];
        if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
        const entry = {};
        if (typeof src.bgm === 'string' && src.bgm.trim()) {
          const bgmUrl = src.bgm.trim().slice(0, 512);
          if (!/^(https:\/\/|\/)/.test(bgmUrl)) {
            return json({ error: '音频链接需为站内路径（/api/…）或 https:// 直链' }, 400);
          }
          entry.bgm = bgmUrl;
          if (typeof src.bgmTitle === 'string' && src.bgmTitle.trim()) {
            entry.bgmTitle = src.bgmTitle.trim().slice(0, 80);
          }
        }
        if (typeof src.quote === 'string' && src.quote.trim()) {
          entry.quote = src.quote.trim().slice(0, 240);
        }
        if (src.lines && typeof src.lines === 'object' && !Array.isArray(src.lines)) {
          const lines = {};
          for (const k of multiSlots) {
            const v = src.lines[k];
            const arr = Array.isArray(v)
              ? v.map((x) => String(x || '').trim().slice(0, 140)).filter(Boolean).slice(0, 8)
              : (typeof v === 'string' ? v.split(/\r?\n/).map((x) => x.trim().slice(0, 140)).filter(Boolean).slice(0, 8) : []);
            if (arr.length) lines[k] = arr;
          }
          for (const k of singleSlots) {
            const v = src.lines[k];
            if (typeof v === 'string' && v.trim()) {
              lines[k] = v.trim().slice(0, 180);
            }
          }
          if (Object.keys(lines).length) entry.lines = lines;
        }
        if (Object.keys(entry).length) sanitized[id] = entry;
      }
      const serialized = Object.keys(sanitized).length ? JSON.stringify(sanitized) : '';
      if (serialized.length > 65536) {
        return json({ error: '角色茶桌配置体积超过上限（64 KB）' }, 400);
      }
      await setSetting(env, 'tea_table_custom', serialized);
      return json({ ok: true, custom: Object.keys(sanitized).length ? sanitized : null });
    }

    /* ===== 清榜 / 删单条成绩（仅管理员）=====
       整榜：传 game=memory / number 清某一款；传 game=all 清全部
             （要明说 all 才清全部，免得手滑一次把两个榜都抹了）。
       单人：传 name=用户名（或 uid=数字）只删这个人在这个榜上的成绩。
             用户名注册时是唯一的，所以按名字删不会误伤同名的另一个号。 */
    if (method === 'DELETE' && path === '/admin/games/scores') {
      const e = needAdmin(); if (e) return e;
      const game = String(url.searchParams.get('game') || '').slice(0, 32);
      const name = url.searchParams.get('name');
      const uidRaw = url.searchParams.get('uid');
      const uid = Number(uidRaw);
      if (!game) return json({ error: '要说清清哪一个榜（game=memory / number / all）' }, 400);
      if (name) {
        const r = await env.DB.prepare('DELETE FROM scores WHERE game=? AND username=?').bind(game, name).run();
        const gone = (r && r.meta && r.meta.changes) || 0;
        return json({ ok: true, game: game, name: name, removed: gone });
      }
      if (uidRaw !== null && Number.isFinite(uid)) {
        const r2 = await env.DB.prepare('DELETE FROM scores WHERE game=? AND user_id=?').bind(game, uid).run();
        const gone2 = (r2 && r2.meta && r2.meta.changes) || 0;
        return json({ ok: true, game: game, uid: uid, removed: gone2 });
      }
      const r = game === 'all'
        ? await env.DB.prepare('DELETE FROM scores').run()
        : await env.DB.prepare('DELETE FROM scores WHERE game=?').bind(game).run();
      const gone = (r && r.meta && r.meta.changes) || 0;
      return json({ ok: true, game: game, removed: gone });
    }
    if (method === 'GET' && path === '/admin/chat-config') {
      const e = needAdmin(); if (e) return e;
      const enabled = (await getSetting(env, 'chat_enabled', '1')) === '1';
      const persona = await getSetting(env, 'chat_persona', DEFAULT_PERSONA);
      const greeting = await getSetting(env, 'chat_greeting', DEFAULT_GREETING);
      return json({ enabled, persona, greeting });
    }
    if (method === 'PUT' && path === '/admin/chat-config') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      await env.DB.batch([
        setSettingStmt(env, 'chat_enabled', body.enabled ? '1' : '0'),
        setSettingStmt(env, 'chat_persona', String(body.persona || '').trim()),
        setSettingStmt(env, 'chat_greeting', String(body.greeting || '').trim()),
      ]);
      return json({ ok: true });
    }

    if (method === 'GET' && path === '/admin/articles') {
      const e = needAdmin(); if (e) return e;
      // 管理列表不显示正文，别把整本书再传一遍
      const rows = await env.DB.prepare(`SELECT id, category, chapter_no, chapter_title, section_no, section_title, title, summary, LENGTH(COALESCE(source, '')) AS src_len, created_at, updated_at
        FROM articles ORDER BY category, chapter_no, section_no, sort_order, id`).all();
      return json(rows.results);
    }
    m = path.match(/^\/admin\/articles\/(\d+)$/);
    if (method === 'GET' && m) {
      const e = needAdmin(); if (e) return e;
      const a = await env.DB.prepare('SELECT * FROM articles WHERE id=?').bind(Number(m[1])).first();
      if (!a) return json({ error: '文章不存在' }, 404);
      // content 是原始 HTML（可能含 <div class="char-block"> 这类结构），content_text 是拍平后的纯文本
      return json({ ...a, content_text: htmlToPlain(a.content), rich: looksRich(a.content) });
    }
    if (method === 'POST' && path === '/admin/articles') {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      const category = body.category;
      if (!['main', 'personal', 'settings'].includes(category)) return json({ error: '分类无效' }, 400);
      const content = makeContent(body);
      if (!content) return json({ error: '正文不能为空' }, 400);
      const source = makeSource(body);
      const summary = String(body.summary == null ? '' : body.summary).slice(0, 300);
      const tags = String(body.tags == null ? '' : body.tags).slice(0, 200);
      let values;
      const type = String(body.chapter_title || '').trim();   // 同上（新增路径）
      if (category === 'main') {
        const cn = parseInt(body.chapter_no, 10), sn = parseInt(body.section_no, 10);
        if (!Number.isFinite(cn) || cn < 0) return json({ error: '章号必须是 0 或正整数（0 = 序章）' }, 400);
        if (!Number.isFinite(sn) || sn < 1) return json({ error: '节号必须是正整数' }, 400);
        const ct = String(body.chapter_title || '').trim() || (cn === 0 ? '序章' : ('第' + cn + '章'));
        const st = String(body.section_title || '').trim() || ('第' + sn + '节');
        values = [category, cn, ct, sn, st, st, content, source, summary, tags];
      } else {
        const t = String(body.title || '').trim();
        if (!t) return json({ error: '标题不能为空' }, 400);
        values = [category, null, type, null, null, t, content, source, summary, tags];
      }
      // 新增时按传入的公开性（默认公开 0）
      const lockedNew = body.locked ? 1 : 0;
      values.push(lockedNew);
      const r = await env.DB.prepare('INSERT INTO articles (category, chapter_no, chapter_title, section_no, section_title, title, content, source, summary, tags, locked, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(...values, nowStr(), nowStr()).run();
      const a = await env.DB.prepare('SELECT * FROM articles WHERE id=?').bind(r.meta.last_row_id).first();
      return json(a, 201);
    }
    if (method === 'PUT' && m) {
      const e = needAdmin(); if (e) return e;
      const old = await env.DB.prepare('SELECT * FROM articles WHERE id=?').bind(Number(m[1])).first();
      if (!old) return json({ error: '文章不存在' }, 404);
      const body = await readBody(request);
      const category = body.category || old.category;
      if (!['main', 'personal', 'settings'].includes(category)) return json({ error: '分类无效' }, 400);
      const content = makeContent(body) || old.content;
      const source = makeSource(body);
      const summary = String(body.summary == null ? '' : body.summary).slice(0, 300);
      const tags = String(body.tags == null ? '' : body.tags).slice(0, 200);
      let values;
      const type = String(body.chapter_title || '').trim() || old.chapter_title || '';   // 设定的「类型」，在分支之前定义
      if (category === 'main') {
        const cnRaw = parseInt(body.chapter_no, 10), snRaw = parseInt(body.section_no, 10);
        const cn = Number.isFinite(cnRaw) ? cnRaw : old.chapter_no;
        const sn = Number.isFinite(snRaw) && snRaw >= 1 ? snRaw : old.section_no;
        const ct = String(body.chapter_title || '').trim() || old.chapter_title || (cn === 0 ? '序章' : ('第' + cn + '章'));
        const st = String(body.section_title || '').trim() || old.section_title || ('第' + sn + '节');
        values = [category, cn, ct, sn, st, st, content, source, summary, tags];
      } else {
        const t = String(body.title || '').trim() || old.title || '未命名';
        values = [category, null, type, null, null, t, content, source, summary, tags];
      }
      // 编辑时：没传就沿用原来的公开性
      const lockedPut = body.locked == null ? (Number(old.locked) ? 1 : 0) : (body.locked ? 1 : 0);
      values.push(lockedPut);
      await env.DB.prepare('UPDATE articles SET category=?, chapter_no=?, chapter_title=?, section_no=?, section_title=?, title=?, content=?, source=?, summary=?, tags=?, locked=?, updated_at=? WHERE id=?').bind(...values, nowStr(), old.id).run();
      const a = await env.DB.prepare('SELECT * FROM articles WHERE id=?').bind(old.id).first();
      return json(a);
    }
    if (method === 'DELETE' && m) {
      const e = needAdmin(); if (e) return e;
      const id = Number(m[1]);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM articles WHERE id=?').bind(id),
        env.DB.prepare('DELETE FROM comments WHERE article_id=?').bind(id),
      ]);
      return json({ ok: true });
    }

    if (method === 'GET' && path === '/admin/users') {
      const e = needAdmin(); if (e) return e;
      const rows = await env.DB.prepare('SELECT id, username, role, created_at, last_login, display_name, login_days FROM users ORDER BY id').all();
      return json(rows.results);
    }
    m = path.match(/^\/admin\/users\/(\d+)\/password$/);
    if (method === 'PUT' && m) {
      const e = needAdmin(); if (e) return e;
      const uid = Number(m[1]);
      if (uid === user.id) return json({ error: '修改自己的密码请前往「我的 · 账号安全」' }, 400);
      const target = await env.DB.prepare('SELECT id, username FROM users WHERE id=?').bind(uid).first();
      if (!target) return json({ error: '用户不存在' }, 404);
      const body = await readBody(request);
      const newPw = String(body.new_password || '');
      const pwErr = validatePasswordPolicy(newPw, target.username);
      if (pwErr) return json({ error: pwErr }, 400);
      await env.DB.prepare('UPDATE users SET password_hash=?, token_version=COALESCE(token_version, 1) + 1 WHERE id=?')
        .bind(await makePasswordHash(newPw), uid).run();
      await loginClear(env, target.username);
      return json({ ok: true });
    }
    m = path.match(/^\/admin\/users\/(\d+)$/);
    if (method === 'PUT' && m) {
      const e = needAdmin(); if (e) return e;
      const body = await readBody(request);
      if (!['user', 'admin'].includes(body.role)) return json({ error: '角色无效' }, 400);
      const uid = Number(m[1]);
      if (uid === user.id) return json({ error: '不能修改自己的角色' }, 400);
      await env.DB.prepare('UPDATE users SET role=? WHERE id=?').bind(body.role, uid).run();
      return json({ ok: true });
    }
    if (method === 'DELETE' && m) {
      const e = needAdmin(); if (e) return e;
      const uid = Number(m[1]);
      if (uid === user.id) return json({ error: '不能删除自己' }, 400);
      const target = await env.DB.prepare('SELECT id, username FROM users WHERE id=?').bind(uid).first();
      if (!target) return json({ error: '用户不存在' }, 404);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM users WHERE id=?').bind(uid),
        env.DB.prepare('UPDATE comments SET username=?, avatar=?, user_id=NULL WHERE user_id=?').bind('已注销', '', uid),
        env.DB.prepare('DELETE FROM chat_usage WHERE user_id=?').bind(uid),
        env.DB.prepare('DELETE FROM login_attempts WHERE username=?').bind(target.username),
      ]);
      return json({ ok: true });
    }

    return json({ error: '未知请求' }, 404);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    // 数据库报错之类的内容不返回给前端，只写进日志
    console.error('API error:', err && (err.stack || err.message || String(err)));
    return json({ error: '服务器错误，请稍后再试' }, 500);
  }
}

// 导出这两个纯函数，方便测试直接验证「纯文本 → 段落」的规则（Pages 只认 onRequest*，多余导出会被忽略）
export { plainToHtml, htmlToPlain };
