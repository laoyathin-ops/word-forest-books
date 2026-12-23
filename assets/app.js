/* 词林 · WORD FOREST —— 纯前端；词库可选从云端读取，进度只存本机 */
(function () {
  'use strict';

  var KEY = 'wordforest.local.v1';
  // 云端词库（JS 文件，用 script 标签加载，不受跨域限制；file:// 直接打开也能读）
  var CLOUD_BOOKS_URL = 'https://cdn.jsdelivr.net/gh/laoyathin-ops/word-forest-books@main/mybooks.js';
  var cloudState = { status: 'idle', books: 0, words: 0, msg: '' };
  // 本地 data/mybooks.js 已同步执行完，先把它的值存到独立变量，避免被云端脚本覆盖
  window.WF_LOCAL_BOOKS_TEXT = window.WF_MY_BOOKS_TEXT || '';
  var INTERVALS = [1, 2, 4, 7, 15, 30, 60, 120]; // 艾宾浩斯间隔（天）
  var MASTER = 6;                                 // stage >= 6 视为已掌握
  // 手机端底部胶囊栏只放 5 个高频入口；「设置」挪到顶栏主题按钮旁边（桌面端顶栏导航仍保留设置）
  var NAV = [
    { h: '#/books', t: '书库', i: 'books' },
    { h: '#/study', t: '学习', i: 'study' },
    { h: '#/dictation', t: '听写', i: 'dictation' },
    { h: '#/review', t: '复习', i: 'review' },
    { h: '#/stats', t: '统计', i: 'stats' }
  ];
  // 顶栏左侧导航（桌面端显示）用完整列表，含设置
  var TOPNAV = NAV.concat([{ h: '#/settings', t: '设置', i: 'settings' }]);
  var dropletController = null;
  var tabSuppressClick = false;
  // 统一内联 SVG 图标：24x24 网格、1.85 线宽、圆头圆角，跟随文字色；不依赖字体或外部图标库
  var ICONS = {
    books: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7"/>',
    study: '<path d="m12 2 2.2 6.1L20.5 10l-6.3 1.9L12 18l-2.2-6.1L3.5 10l6.3-1.9L12 2z"/><path d="m19 16 .6 1.6 1.6.6-1.6.6L19 20.4l-.6-1.6-1.6-.6 1.6-.6L19 16z"/>',
    dictation: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/>',
    review: '<path d="M3 12a9 9 0 0 1 15.4-6.4L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.4 6.4L3 16"/><path d="M3 21v-5h5"/>',
    stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.08A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.08A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 8.9 4.6h.08A1.7 1.7 0 0 0 10 3.04V3a2 2 0 1 1 4 0v.08A1.7 1.7 0 0 0 15.1 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 8.9v.08A1.7 1.7 0 0 0 20.96 10H21a2 2 0 1 1 0 4h-.08a1.7 1.7 0 0 0-1.52 1z"/>',
    theme: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>',
    sound: '<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 13 4 4L19 7"/>',
    cross: '<path d="M18 6 6 18M6 6l12 12"/>',
    spark: '<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2z"/>'
  };
  function ico(n, cls) {
    return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || ICONS.spark) + '</svg>';
  }

  // 给「识别课文照片单词表」那个对话的录入指令，网页内可一键复制；与 词库导入规范.md 保持一致
  var HANDOFF_PROMPT = [
    '【词库录入 · 直接写入文件】在「识别课文照片单词表」原有规则基础上追加，请照此执行。',
    '',
    '原规则照旧：只识别印刷体，手写批注 / 涂改 / 随手写的同义词不收录；书上印的音标原样照抄（保留英式 IPA）；书上没印音标的（一般是词组）由你按英式音标补；课文正文、标题、译文一律不动，只出单词表；每次只处理本次发来的这一页，说「汇总」才跨图合并。',
    '',
    '输出内容不变（还是那个 5 列 markdown 表格），但不要只发在聊天里，请直接写入下面这个文件：',
    '',
    '目标文件（绝对路径，UTF-8）：',
    'C:/Users/hin.liu/WorkBuddy/2026-12-10-11-03-00/word-forest/data/mybooks.js',
    '',
    '怎么写：',
    '1. 先读这个文件的现有内容。文件里只有一行 window.WF_MY_BOOKS_TEXT = 后面跟着两个反引号，中间是已有词库文本。',
    '2. 把本次这一页的词库文本追加到反引号之间已有内容的后面，不要删改、不要覆盖已有词书；首尾两行和文件里的注释都不要动。',
    '3. 每本词书第一行写：词库名称：<单元 + 小节 + 页码>，例如「词库名称：第八单元 商务会议 8.2.1（第 227 页）」',
    '4. 接着是固定 5 列 markdown 表格：',
    '| 序号 | 单词·词组 | 音标 | 词性 | 释义 |',
    '| --- | --- | --- | --- | --- |',
    '   序号从 1 连续；单词照抄印刷体不改写；音标用 / / 包裹，补标的词组音标前加 ※；词性单词填 n. / v. / adj. 等、词组一律填「词组」；释义只写中文，一行写完。',
    '5. 表格之后可附 2–4 条说明（手写排除项、跨栏接续、页码），写在表格外面；网页会自动忽略。',
    '6. 严禁把这三样写进文件内容：代码围栏（三个反引号）、单个反引号、${ 。它们会破坏文件；上面这段说明里的符号只是说明，不要照抄进文件。',
    '7. 只写这一页，不跨图累积；多页分多次发、分多次追加，每页都带自己的「词库名称：」行。',
    '8. 不要改本文件以外的任何文件（尤其不要动 data/books.js、index.html、assets/ 里的文件）。',
    '',
    '写完回一句「已写入 + 本次词库名称 + 词条数」即可，不用在聊天里重复贴整张表格。',
    '',
    '示例（追加进反引号之间的内容长这样）：',
    '词库名称：第三单元 职业选择 3.2.1（第 42–43 页）',
    '| 序号 | 单词·词组 | 音标 | 词性 | 释义 |',
    '| --- | --- | --- | --- | --- |',
    '| 1 | candidate | /ˈkændɪdət/ | n. | 候选人，应试者 |',
    '| 2 | apply for | ※ /əˈplaɪ fɔː(r)/ | 词组 | 申请 |',
    '| 3 | qualification | /ˌkwɒlɪfɪˈkeɪʃn/ | n. | 资格，资质 |',
    '',
    '说明：手写批注未收录；本页跨栏接续已合并。',
    '',
    '补充：如果你没有写这个文件的权限（例如被限制在自己的工作区），就退回原方式——把上面这段文本原样发在聊天里，由用户粘贴到网页「设置 → 新建 / 导入词书」。'
  ].join('\n');

  function defaults() {
    return {
      v: 1, customBooks: [], progress: {}, hideBuiltin: false,
      settings: { daily: 20, autoSpeak: false, theme: 'light', voiceGB: '', voiceUS: '', voice: '', rate: 0.88 },
      stats: { days: {} }, dictWrong: {}, lastBook: null
    };
  }

  var S = load();
  var session = null;
  var dict = null;
  var currentBookId = null;
  var ui = { q: '', letter: '', importWords: [], importName: '' };
  var toastTimer = null;

  /* ---------------- 基础工具 ---------------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      var o = JSON.parse(raw);
      var d = defaults();
      o.customBooks = o.customBooks || [];
      o.progress = o.progress || {};
      var legacyVoice = o.settings && o.settings.voice;
      o.settings = Object.assign(d.settings, o.settings || {});
      if (legacyVoice && !o.settings.voiceGB && !o.settings.voiceUS) o.settings.voiceGB = legacyVoice;
      o.stats = o.stats || { days: {} };
      o.stats.days = o.stats.days || {};
      o.dictWrong = o.dictWrong || {};
      return o;
    } catch (e) { return defaults(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('本地存储不可用，进度可能不会保存'); }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function today() { return fmt(new Date()); }
  function addDays(s, n) {
    var p = s.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() + n);
    return fmt(d);
  }
  /* ---- 录入词库文件（data/mybooks.js）---- */
  function hashId(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function makeFileBook(name, sub, words, origin) {
    origin = origin || 'local';
    return {
      id: 'file-' + hashId(name), name: name,
      subtitle: sub || (origin === 'cloud' ? '录入词库 · 云端同步' : '录入词库 · data/mybooks.js'),
      tag: origin === 'cloud' ? '云端' : '录入', color: '#9a7440', builtin: true, source: 'file',
      words: words
    };
  }
  // 模板字符串里的文本按「词库名称：」切成多本
  function splitFileText(text) {
    var segs = [], cur = null;
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var m = /^(?:#\s*)?(?:词库名称|词书名称|名称|Book\s*Name)\s*[:：]\s*(.+)$/.exec(line.trim());
      if (m) { cur = { name: m[1].trim(), lines: [] }; segs.push(cur); return; }
      if (!cur) { cur = { name: '', lines: [] }; segs.push(cur); }
      cur.lines.push(line);
    });
    return segs;
  }
  // 解析一份词库文本 -> book 数组；origin: local(本机文件) / cloud(云端)
  function booksFromText(text, origin) {
    var out = [];
    if (typeof text !== 'string' || !text.trim()) return out;
    // 写法 A（可选）：结构化数组 window.WF_MY_BOOKS（仅本机）
    if (origin === 'local' && Array.isArray(window.WF_MY_BOOKS)) {
      window.WF_MY_BOOKS.forEach(function (b) {
        if (!b || typeof b.name !== 'string' || !Array.isArray(b.words)) return;
        var words = normalize(b.words.map(function (x) {
          if (!x || typeof x !== 'object') return { w: '' };
          return { w: x.w || x.word, ph: x.ph || x.phonetic, pos: x.pos,
                   m: x.m || x.mean || x.meaning || x.trans };
        }));
        if (words.length) out.push(makeFileBook(b.name, b.subtitle || '', words, origin));
      });
    }
    // 写法 B（主推）：markdown 文本
    splitFileText(text).forEach(function (seg, i) {
      var words = parseWords(seg.lines.join('\n'));
      if (words.length) out.push(makeFileBook(seg.name || ('录入词库 ' + (i + 1)), '', words, origin));
    });
    return out;
  }
  function fileBooks() {
    // 本地优先：本机文件 + 云端，按词书名去重，同名的保留本机那份
    var local = booksFromText(window.WF_LOCAL_BOOKS_TEXT, 'local');
    var cloud = booksFromText(window.WF_CLOUD_BOOKS_TEXT, 'cloud');
    var seen = {}, out = [];
    local.concat(cloud).forEach(function (b) {
      if (seen[b.name]) return;
      seen[b.name] = 1; out.push(b);
    });
    return out;
  }
  // 当前云端地址（支持 URL 参数 ?books=<url> 覆盖）
  function cloudUrl() {
    var url = CLOUD_BOOKS_URL;
    try {
      var q = new URLSearchParams(window.location.search).get('books');
      if (q && /^https?:\/\//.test(q)) url = q;
    } catch (e) {}
    return url;
  }
  // 从云端加载词库（script 标签不受跨域限制，file:// 下也能读）
  var cloudLoaded = false;
  function fetchCloudBooks(done) {
    var old = document.querySelector('script[data-cloud]');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var url = cloudUrl();
    var s = document.createElement('script');
    s.src = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + Date.now();
    s.charset = 'utf-8'; s.setAttribute('data-cloud', '1');
    s.onload = function () {
      cloudLoaded = true;
      // 云端脚本把内容写进 WF_MY_BOOKS_TEXT，转存到云端专用变量后还原本机值
      if (typeof window.WF_MY_BOOKS_TEXT === 'string') {
        window.WF_CLOUD_BOOKS_TEXT = window.WF_MY_BOOKS_TEXT;
        window.WF_MY_BOOKS_TEXT = window.WF_LOCAL_BOOKS_TEXT;
      }
      var cb = booksFromText(window.WF_CLOUD_BOOKS_TEXT, 'cloud');
      cloudState.books = cb.length;
      cloudState.words = cb.reduce(function (n, b) { return n + b.words.length; }, 0);
      cloudState.status = 'ok';
      if (done) done(true);
    };
    s.onerror = function () {
      cloudLoaded = true;
      cloudState.status = 'fail';
      cloudState.msg = '读不到云端词库（检查网络），本机词书不受影响';
      if (done) done(false);
    };
    document.head.appendChild(s);
  }
  function loadCloudBooks() {
    fetchCloudBooks(function () {
      if (route().name === 'books' || route().name === 'settings') render();
    });
  }
  function allBooks() {
    // hideBuiltin 只管内置 3 本示例；录入词书是正式数据，始终显示
    var builtin = S.hideBuiltin ? [] : (window.WF_BOOKS || []);
    return builtin.concat(fileBooks(), S.customBooks);
  }
  function bookById(id) { return allBooks().filter(function (b) { return b.id === id; })[0]; }
  function wkey(w) { return String(w).toLowerCase().trim(); }
  function prog(bid, w) { var p = S.progress[bid]; return p ? p[wkey(w)] : null; }
  function setProg(bid, w, p) {
    if (!S.progress[bid]) S.progress[bid] = {};
    S.progress[bid][wkey(w)] = p;
  }
  function shortName(b) {
    var s = String(b.name || '').replace(/^第.{1,3}单元\s*/, '');
    return (s || b.id).slice(0, 2);
  }
  function bookStat(b) {
    var total = (b.words || []).length, seen = 0, mastered = 0;
    (b.words || []).forEach(function (w) {
      var p = prog(b.id, w.w);
      if (p) { seen++; if ((p.stage || 0) >= MASTER) mastered++; }
    });
    return { total: total, seen: seen, mastered: mastered, pct: total ? Math.round(mastered / total * 100) : 0 };
  }
  function globalStat() {
    var seen = 0, mastered = 0, learning = 0;
    allBooks().forEach(function (b) {
      (b.words || []).forEach(function (w) {
        var p = prog(b.id, w.w);
        if (!p) return;
        seen++;
        if ((p.stage || 0) >= MASTER) mastered++; else learning++;
      });
    });
    return { seen: seen, mastered: mastered, learning: learning };
  }
  function dueList() {
    var t = today(), out = [];
    allBooks().forEach(function (b) {
      (b.words || []).forEach(function (w) {
        var p = prog(b.id, w.w);
        if (p && (p.stage || 0) < MASTER && p.due && p.due <= t) {
          out.push({ bookId: b.id, bookName: b.name, w: w, p: p });
        }
      });
    });
    out.sort(function (a, b) { return (a.p.due || '').localeCompare(b.p.due || ''); });
    return out;
  }
  function bumpStat(field, n) {
    var t = today();
    if (!S.stats.days[t]) S.stats.days[t] = { new: 0, review: 0 };
    S.stats.days[t][field] += n;
  }
  function hasRec(k) { var r = S.stats.days[k]; return !!(r && (r.new || r.review)); }
  function streak() {
    var n = 0, d = new Date();
    if (!hasRec(fmt(d))) d.setDate(d.getDate() - 1);
    for (var i = 0; i < 400; i++) {
      if (hasRec(fmt(d))) { n++; d.setDate(d.getDate() - 1); } else break;
    }
    return n;
  }
  /* ---------------- 朗读语音 ---------------- */
  function voiceList() {
    try { return ('speechSynthesis' in window) ? (window.speechSynthesis.getVoices() || []) : []; }
    catch (e) { return []; }
  }
  function enVoices() {
    return voiceList().filter(function (v) { return /^en([-_]|$)/i.test(v.lang || ''); });
  }
  function isNatural(v) { return /Online \(Natural\)/i.test(v.name || ''); }
  function accentName(a) { return a === 'us' ? '美音' : '英音'; }
  // 按口音挑语音：设置里指定的模型 > 该口音自然语音 > 该口音任意语音 > 任意英文自然语音 > 任意英文
  function pickVoice(accent) {
    var vs = voiceList();
    if (!vs.length) return null;
    var gb = accent !== 'us';
    var want = gb ? S.settings.voiceGB : S.settings.voiceUS;
    if (want) {
      var hit = vs.filter(function (v) { return v.name === want || v.voiceURI === want; })[0];
      if (hit) return hit;
    }
    var en = enVoices();
    var lang = gb ? 'en-gb' : 'en-us';
    return en.filter(function (v) { return (v.lang || '').toLowerCase() === lang && isNatural(v); })[0]
      || en.filter(function (v) { return (v.lang || '').toLowerCase() === lang; })[0]
      || en.filter(isNatural)[0]
      || en[0] || null;
  }
  function speak(text, accent) {
    if (!('speechSynthesis' in window)) { toast('这个浏览器不支持朗读'); return; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text).replace(/（.*?）/g, ''));
      var v = pickVoice(accent);
      if (v) { u.voice = v; u.lang = v.lang || 'en-US'; } else u.lang = accent === 'us' ? 'en-US' : 'en-GB';
      u.rate = Math.min(1.2, Math.max(0.6, parseFloat(S.settings.rate) || 0.88));
      window.speechSynthesis.speak(u);
    } catch (e) { toast('朗读失败'); }
  }
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }
  function openModal(html) {
    document.getElementById('modalBox').innerHTML = html;
    document.getElementById('modal').classList.remove('hidden');
  }
  function closeModal() { document.getElementById('modal').classList.add('hidden'); }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }

  /* ---------------- 学习会话 ---------------- */
  function startNew(id) {
    var b = bookById(id); if (!b) return;
    var q = [];
    (b.words || []).forEach(function (w) { if (!prog(b.id, w.w)) q.push({ bookId: b.id, w: w }); });
    if (!q.length) { toast('这本词书都学过了，去复习吧'); return; }
    var daily = Math.max(1, parseInt(S.settings.daily, 10) || 20);
    session = { mode: 'new', bookId: b.id, queue: q.slice(0, daily), idx: 0, revealed: false, done: [0, 0, 0] };
    S.lastBook = b.id; save();
    go('#/study');
  }
  function startReview() {
    var list = dueList();
    if (!list.length) { toast('今天没有到期的复习词'); return; }
    session = {
      mode: 'review', bookId: null,
      queue: list.map(function (x) { return { bookId: x.bookId, w: x.w }; }),
      idx: 0, revealed: false, done: [0, 0, 0]
    };
    go('#/study');
  }
  function rate(level) {
    if (!session || session.idx >= session.queue.length) return;
    var item = session.queue[session.idx];
    var p = prog(item.bookId, item.w.w) || { stage: 0, seen: 0, right: 0, wrong: 0 };
    var t = today();
    if (level === 2) {
      p.stage = Math.min(INTERVALS.length, (p.stage || 0) + 1);
      p.right = (p.right || 0) + 1;
      p.due = addDays(t, INTERVALS[Math.min(p.stage - 1, INTERVALS.length - 1)]);
    } else if (level === 1) {
      p.due = addDays(t, 1);
    } else {
      p.stage = 0; p.wrong = (p.wrong || 0) + 1; p.due = t;
      session.queue.push(item); // 不认识的词当天回到队尾再来一次
    }
    p.seen = (p.seen || 0) + 1; p.last = t;
    setProg(item.bookId, item.w.w, p);
    bumpStat(session.mode === 'new' ? 'new' : 'review', 1);
    session.done[level]++;
    session.idx++;
    session.revealed = false;
    save();
    render();
    if (S.settings.autoSpeak && session.idx < session.queue.length) speak(session.queue[session.idx].w.w, 'gb');
  }
  function flip() {
    if (!session || session.idx >= session.queue.length || session.revealed) return;
    session.revealed = true;
    render();
    if (S.settings.autoSpeak) speak(session.queue[session.idx].w.w, 'gb');
  }

  /* ---------------- 听写 ---------------- */
  function normWord(s) {
    return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');
  }
  // 错词按词书分别记录：S.dictWrong = { [bookId]: [单词原文, ...] }
  function wrongOf(bookId) {
    var b = bookById(bookId);
    if (!b) return [];
    var list = S.dictWrong[bookId] || [], seen = {}, out = [];
    list.forEach(function (s) {
      if (seen[wkey(s)]) return;
      seen[wkey(s)] = 1;
      var hit = (b.words || []).filter(function (w) { return wkey(w.w) === wkey(s); })[0];
      if (hit) out.push({ bookId: b.id, w: hit });
    });
    return out;
  }
  function markWrong(bookId, w) {
    var list = S.dictWrong[bookId] || (S.dictWrong[bookId] = []);
    if (list.filter(function (s) { return wkey(s) === wkey(w); }).length) return;
    list.push(w);
  }
  function clearWrong(bookId, w) {
    if (!S.dictWrong[bookId]) return;
    S.dictWrong[bookId] = S.dictWrong[bookId].filter(function (s) { return wkey(s) !== wkey(w); });
    if (!S.dictWrong[bookId].length) delete S.dictWrong[bookId];
  }
  function dictPool(bookId, scope) {
    var b = bookById(bookId);
    if (!b) return [];
    var words = (b.words || []).map(function (w) { return { bookId: b.id, w: w }; });
    if (scope === 'wrong') return wrongOf(bookId);
    if (scope === 'learned') return words.filter(function (x) { return !!prog(b.id, x.w.w); });
    if (scope === 'due') {
      var due = {};
      dueList().forEach(function (x) { due[x.bookId + '|' + wkey(x.w.w)] = 1; });
      return words.filter(function (x) { return !!due[b.id + '|' + wkey(x.w.w)]; });
    }
    return words;
  }
  function startDictation(bookId, scope, count) {
    var pool = dictPool(bookId, scope);
    if (!pool.length) {
      if (scope === 'wrong') toast('这本词书还没有错词，先做一轮听写积累错词吧');
      else toast('这个范围里没有词，换个范围或词书吧');
      return;
    }
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = pool[i];
      pool[i] = pool[j]; pool[j] = t;
    }
    dict = {
      bookId: bookId, scope: scope, count: count,
      queue: pool.slice(0, Math.min(count || 10, pool.length)),
      idx: 0, input: '', checked: false, ok: false, hint: 0,
      accent: 'us', lastAccent: '',
      correct: 0, wrong: 0, wrongList: []
    };
    go('#/dictation');
    dictSpeak();
  }
  function dictSpeak() {
    if (!dict || dict.idx >= dict.queue.length) return;
    var ac = dict.accent || 'us';
    speak(dict.queue[dict.idx].w.w, ac);
    dict.lastAccent = ac;
    dict.accent = ac === 'us' ? 'gb' : 'us';
    updateDictAccentUI();
    // 点发音不该打断拼写：保持输入框焦点
    if (!dict.checked) {
      var el = document.getElementById('dictInput');
      if (el && document.activeElement !== el) {
        try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      }
    }
  }
  // 只更新口音提示，不重建整页（否则输入框内容和焦点会丢）
  function updateDictAccentUI() {
    if (!dict) return;
    var small = document.querySelector('.dict-play small');
    if (small) small.textContent = '点读 ' + accentName(dict.accent);
    var note = document.getElementById('dictAccentNote');
    if (note) note.textContent = dict.lastAccent ? ('刚才读的是' + accentName(dict.lastAccent)) : '点一下读美音，再点一下读英音';
    var btn = document.querySelector('.dict-play');
    if (btn) { btn.classList.remove('pulse'); void btn.offsetWidth; btn.classList.add('pulse'); }
  }
  function dictSubmit() {
    if (!dict || dict.checked || dict.idx >= dict.queue.length) return;
    var el = document.getElementById('dictInput');
    if (el) dict.input = el.value;
    var w = dict.queue[dict.idx].w;
    dict.checked = true;
    dict.ok = normWord(dict.input) === normWord(w.w);
    if (dict.ok) { dict.correct++; clearWrong(dict.bookId, w.w); }
    else { dict.wrong++; dict.wrongList.push(w); markWrong(dict.bookId, w.w); }
    bumpStat('review', 1); save();
    render();
  }
  function dictNext() {
    if (!dict) return;
    dict.idx++; dict.input = ''; dict.checked = false; dict.ok = false; dict.hint = 0;
    dict.accent = 'us'; dict.lastAccent = '';
    if (dict.idx >= dict.queue.length) { render(); return; }
    render();
    dictSpeak();
    var el = document.getElementById('dictInput'); if (el) el.focus();
  }
  function diffHtml(ans, inp) {
    var a = normWord(ans), b = normWord(inp), out = '', n = Math.max(a.length, b.length);
    for (var i = 0; i < n; i++) {
      var ca = a.charAt(i), cb = b.charAt(i);
      if (!ca) out += '<span class="dc-bad" title="多打的字">' + esc(cb) + '</span>';
      else if (!cb) out += '<span class="dc-miss" title="漏打的字">' + esc(ca) + '</span>';
      else if (ca === cb) out += '<span class="dc-ok">' + esc(cb) + '</span>';
      else out += '<span class="dc-bad" title="应为 ' + esc(ca) + '">' + esc(cb) + '</span>';
    }
    return out || '<span class="tiny">（没输入）</span>';
  }
  function hintHtml(w) {
    var s = normWord(w), out = '';
    for (var i = 0; i < s.length; i++) out += s.charAt(i) === ' ' ? ' / ' : (i === 0 ? s.charAt(i) : '_');
    return out;
  }

  /* ---------------- 词库导入 ---------------- */
  var POS_HEAD = /^((?:n|v|vi|vt|adj|adv|prep|conj|modal|int|pron|num|art|aux)\.(?:\s*&\s*(?:n|v|vi|vt|adj|adv)\.)?)\s*/i;
  function splitPos(m) {
    var mo = POS_HEAD.exec(m || '');
    return mo ? { pos: mo[1], m: (m || '').slice(mo[0].length).trim() } : { pos: '', m: m || '' };
  }
  function normalize(arr) {
    var seen = {}, out = [];
    arr.forEach(function (x) {
      var w = String(x.w || '').trim();
      if (!w || seen[wkey(w)]) return;
      seen[wkey(w)] = 1;
      var sp = splitPos(String(x.m || '').trim());
      out.push({
        w: w,
        ph: String(x.ph || '').trim(),
        pos: String(x.pos || sp.pos || '').trim(),
        m: x.pos ? String(x.m || '').trim() : sp.m
      });
    });
    return out;
  }
  function parseWords(text) {
    text = (text || '').trim();
    if (!text) return [];
    if (text.charAt(0) === '[' || text.charAt(0) === '{') {
      try {
        var j = JSON.parse(text);
        var arr = Array.isArray(j) ? j : (j.words || []);
        return normalize(arr.map(function (x) {
          return { w: x.w || x.word, ph: x.ph || x.phonetic, pos: x.pos, m: x.m || x.mean || x.meaning || x.trans };
        }));
      } catch (e) { /* 当成普通文本继续 */ }
    }
    var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    // 有 markdown 表格时只认表格行：表后说明、标题、代码围栏、注释一概忽略
    var hasTable = lines.some(function (l) { return l.charAt(0) === '|'; });
    lines = lines.filter(function (l) {
      if (l.indexOf('```') === 0 || l.indexOf('<!--') === 0 || l.indexOf('-->') === 0) return false;
      return hasTable ? l.charAt(0) === '|' : true;
    });
    var header = null, seenData = false, out = [];
    function findIdx(names) {
      if (!header) return -1;
      for (var i = 0; i < header.length; i++) {
        for (var k = 0; k < names.length; k++) if (header[i].indexOf(names[k]) >= 0) return i;
      }
      return -1;
    }
    lines.forEach(function (line) {
      var cells;
      if (line.charAt(0) === '|') {
        cells = line.split('|').slice(1, -1).map(function (c) { return c.trim(); });
        if (cells.every(function (c) { return /^[:-\s]+$/.test(c) && c.length; })) return; // 分隔行
      } else if (line.indexOf('\t') >= 0) cells = line.split('\t').map(function (c) { return c.trim(); });
      else if (line.indexOf(',') >= 0) cells = line.split(',').map(function (c) { return c.trim(); });
      else cells = line.split(/\s{2,}|\s+/).map(function (c) { return c.trim(); });
      cells = cells.filter(function (c, i) { return c !== '' || i < cells.length - 1; });
      if (!seenData && /单词|音标|词性|释义|解释|word|phonetic|meaning/i.test(cells.join(''))) {
        header = cells; return;
      }
      seenData = true;
      var iw, iph = -1, ipos = -1, im = -1;
      if (header) {
        iw = findIdx(['单词', 'word', '词汇']);
        iph = findIdx(['音标', 'phonetic']);
        ipos = findIdx(['词性', 'pos']);
        im = findIdx(['释义', '解释', 'meaning', '中文']);
        if (iw < 0) iw = 0;
      } else {
        if (cells.length >= 5) { iw = 1; iph = 2; ipos = 3; im = 4; }
        else if (cells.length === 4) { iw = 0; iph = 1; ipos = 2; im = 3; }
        else if (cells.length === 3) {
          iw = 0; im = 2;
          if (/\//.test(cells[1])) iph = 1; else ipos = 1;
        } else if (cells.length === 2) { iw = 0; im = 1; }
        else { iw = 0; im = -1; }
      }
      if (im < 0) im = cells.length - 1;
      var w = cells[iw] || '', m = im >= 0 ? (cells[im] || '') : '';
      if (!w) return;
      out.push({ w: w, ph: iph >= 0 ? (cells[iph] || '') : '', pos: ipos >= 0 ? (cells[ipos] || '') : '', m: m });
    });
    return normalize(out);
  }
  function download(name, text) {
    try {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) { toast('导出失败'); }
  }
  function openSpecModal() {
    openModal(
      '<h3>词库导入规范</h3>' +
      '<div class="sub">另一个对话负责录入，直接写进 data/mybooks.js；网页这边只管读取、展示和复习排期。</div>' +
      '<div class="card section" style="box-shadow:none;margin-bottom:14px">' +
      '<b style="font-size:13px">网页认的格式</b>' +
      '<p class="tiny" style="margin:8px 0 0;line-height:1.8">文件里放 markdown 表格，5 列：序号 / 单词·词组 / 音标 / 词性 / 释义。每本词书以「词库名称：xxx」开头，多本往下接着写。词组音标前加 ※ 表示补标，词性填「词组」。表后说明、代码围栏、标题、名称行都会被自动忽略。识别状态在「设置 → 词库」查看。临时补词仍可用 CSV、Tab 分隔、JSON 数组粘贴导入。</p></div>' +
      '<div class="field"><label>给另一个对话的指令（整段复制过去）</label>' +
      '<textarea id="specText" style="min-height:250px" readonly>' + esc(HANDOFF_PROMPT) + '</textarea></div>' +
      '<div class="modal-actions"><button class="btn" data-action="closeModal">关闭</button>' +
      '<button class="btn primary" data-action="copySpec">复制指令</button></div>'
    );
  }
  function openImportModal() {
    ui.importWords = [];
    openModal(
      '<h3>新建词书 / 导入词库</h3>' +
      '<div class="sub">正式词库由另一个对话直接写进 data/mybooks.js，刷新即生效；这里用于临时补词或对方没法写文件时兜底。支持 markdown 表格、CSV、Tab 分隔、JSON。</div>' +
      '<div class="field"><label>词书名称</label><input id="impName" placeholder="例如：第三单元 职业选择" value="' + esc(ui.importName) + '"></div>' +
      '<div class="field"><label>副标题（可选）</label><input id="impSub" placeholder="例如：3.2.1 Words and Expressions"></div>' +
      '<div class="field"><label>粘贴词库内容</label>' +
      '<textarea id="impText" placeholder="| 序号 | 单词·词组 | 音标 | 词性 | 释义 |\n| --- | --- | --- | --- | --- |\n| 1 | deliver a product or service |  | 词组 | 交付产品或服务 |\n| 2 | sustainable | /səˈsteɪnəbl/ | adj. | 可持续的 |"></textarea>' +
      '<div class="tip">也可以选文件（.txt / .csv / .json）：<input type="file" id="impFile" accept=".txt,.csv,.json,.tsv" style="margin-top:8px;border:0;padding:0"></div></div>' +
      '<div id="impPreview" class="import-preview tiny">预览：还没识别到词条</div>' +
      '<div class="modal-actions"><button class="btn" data-action="closeModal">取消</button>' +
      '<button class="btn primary" data-action="createBook">创建词书</button></div>'
    );
    document.getElementById('impName').focus();
  }
  function parseBookName(text) {
    var m = /^(?:#\s*)?(?:词库名称|词书名称|名称|Book\s*Name)\s*[:：]\s*(.+)$/im.exec(text || '');
    return m ? m[1].trim() : '';
  }
  function refreshImportPreview() {
    var box = document.getElementById('impPreview');
    if (!box) return;
    var t = document.getElementById('impText');
    var raw = t ? t.value : '';
    ui.importWords = parseWords(raw);
    var nameEl = document.getElementById('impName');
    if (nameEl && !nameEl.value.trim()) {
      var auto = parseBookName(raw);
      if (auto) nameEl.value = auto;
    }
    if (!ui.importWords.length) { box.innerHTML = '预览：还没识别到词条'; return; }
    box.innerHTML = '<b>识别到 ' + ui.importWords.length + ' 条</b><br>' + ui.importWords.slice(0, 6).map(function (x) {
      return esc(x.w) + ' <span class="muted">' + esc(x.ph) + '</span> ' + esc(x.pos) + ' ' + esc(x.m);
    }).join('<br>') + (ui.importWords.length > 6 ? '<br>…' : '');
  }
  function createBook() {
    var name = (document.getElementById('impName').value || '').trim();
    var sub = (document.getElementById('impSub').value || '').trim();
    if (!name) { toast('先给词书起个名字'); return; }
    refreshImportPreview();
    if (!ui.importWords.length) { toast('没识别到词条，检查一下粘贴内容'); return; }
    var b = {
      id: 'custom-' + Date.now(), name: name, subtitle: sub || '自定义词书',
      tag: '自定义', color: '#6a6f9c', builtin: false, words: ui.importWords
    };
    S.customBooks.push(b); save(); ui.importName = '';
    closeModal(); toast('已创建「' + name + '」，' + b.words.length + ' 词');
    go('#/books');
  }

  /* ---------------- 渲染 ---------------- */
  function route() {
    var h = (location.hash || '#/books').replace(/^#\/?/, '');
    var p = h.split('/');
    return { name: p[0] || 'books', arg: p[1] };
  }
  function renderNav() {
    var cur = route().name === 'book' ? 'books' : route().name;
    document.getElementById('nav').innerHTML = TOPNAV.map(function (n) {
      return '<button data-action="go" data-hash="' + n.h + '" class="' + (n.h === '#/' + cur ? 'on' : '') + '">' + n.t + '</button>';
    }).join('');
    var tb = document.getElementById('tabbar');
    // 圆形玻璃透镜 + 蓝色液体圆底常驻，不随切页重建，避免残影
    if (!tb.querySelector('button')) {
      tb.innerHTML = '<div class="tab-lens" id="tabLens" aria-hidden="true"></div>' +
        NAV.map(function (n) {
          return '<button data-action="go" data-hash="' + n.h + '" class="' + (n.h === '#/' + cur ? 'on' : '') + '">' + ico(n.i) + '<span>' + n.t + '</span></button>';
        }).join('');
    } else {
      var bs = tb.querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', NAV[i].h === '#/' + cur);
    }
    if (dropletController) {
      for (var k = 0; k < NAV.length; k++) if (NAV[k].h === '#/' + cur) { dropletController.sync(k); break; }
    }
  }
  function head(title, desc, right) {
    return '<div class="page-head"><div><h1>' + esc(title) + '</h1><p>' + esc(desc) + '</p></div>' +
      '<div class="row wrap">' + (right || '') + '</div></div>';
  }
  function overviewHtml() {
    var g = globalStat(), d = S.stats.days[today()] || { new: 0, review: 0 };
    return '<div class="overview">' +
      '<div class="ov"><div class="n">' + (d.new + d.review) + '</div><div class="l">今日已学 / 复习</div></div>' +
      '<div class="ov"><div class="n">' + dueList().length + '</div><div class="l">待复习</div></div>' +
      '<div class="ov"><div class="n">' + g.mastered + '</div><div class="l">已掌握</div></div>' +
      '<div class="ov"><div class="n">' + streak() + '</div><div class="l">连续打卡（天）</div></div>' +
      '</div>';
  }
  function bookCard(b) {
    var st = bookStat(b), color = b.color || '#3f7d5d';
    var del = b.builtin ? '' : '<button class="btn sm" style="flex:0 0 auto;padding:7px 10px" data-action="delBook" data-id="' + esc(b.id) + '" title="删除词书">删</button>';
    return '<div class="book-card">' +
      '<div class="book-top" data-action="openBook" data-id="' + esc(b.id) + '">' +
      '<div class="book-cover" style="background:' + esc(color) + '">' + esc(shortName(b)) + '</div>' +
      '<div class="book-meta"><h3>' + esc(b.name) + '</h3>' +
      '<div class="sub">' + esc(b.subtitle || '') + '</div>' +
      '<div class="cnt">词汇量 ' + st.total + ' · <span class="tag">' + esc(b.tag || '词书') + '</span></div></div></div>' +
      '<div class="book-prog"><div class="bar"><i style="width:' + st.pct + '%"></i></div>' +
      '<div class="prog-txt"><span>已学 ' + st.seen + ' / 掌握 ' + st.mastered + '</span><span>' + st.pct + '%</span></div></div>' +
      '<div class="book-foot"><button class="btn sm primary" data-action="startNew" data-id="' + esc(b.id) + '">开始学习</button>' +
      '<button class="btn sm" data-action="openBook" data-id="' + esc(b.id) + '">查看词汇</button>' + del + '</div></div>';
  }
  function renderBooks() {
    var books = allBooks();
    document.getElementById('view').innerHTML =
      head('单词书', '挑一本开始，进度会存在当前浏览器里',
        '<button class="btn primary" data-action="import">' + ico('plus') + '新建词书</button>') +
      overviewHtml() +
      (books.length ? '' : '<div class="card section" style="margin-bottom:18px">书库现在是空的。正式词库让那个对话写进 <b>data/mybooks.js</b>，刷新网页就会自动出现；临时补词点下面「新建 / 导入词书」粘贴也行。想看示例可在「设置 → 数据」里恢复。</div>') +
      '<div class="books-grid">' + books.map(bookCard).join('') +
      '<button class="book-card card-add" data-action="import">' + ico('plus', 'xl') + '<span>新建 / 导入词书</span></button>' +
      '</div>';
  }
  function renderBookDetail(id) {
    var b = bookById(id);
    if (!b) { go('#/books'); return; }
    currentBookId = id;
    var st = bookStat(b);
    var words = b.words || [];
    var q = ui.q.trim().toLowerCase();
    var list = words.map(function (w, i) { return { w: w, i: i }; }).filter(function (x) {
      if (ui.letter && (x.w.w || '').charAt(0).toUpperCase() !== ui.letter) return false;
      if (q && (x.w.w || '').toLowerCase().indexOf(q) < 0 && (x.w.m || '').indexOf(q) < 0) return false;
      return true;
    });
    var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(function (c) {
      return '<button data-action="letter" data-c="' + c + '" class="' + (ui.letter === c ? 'on' : '') + '">' + c + '</button>';
    }).join('');
    var rows = list.map(function (x) {
      var w = x.w, p = prog(b.id, w.w);
      var stt = !p ? '<span class="state st-new">未学</span>' :
        (p.stage || 0) >= MASTER ? '<span class="state st-ok">已掌握</span>' :
          '<span class="state st-ing">Lv.' + (p.stage || 0) + '</span>';
      return '<div class="wrow"><div class="num">' + (x.i + 1) + '</div>' +
        '<div class="en">' + esc(w.w) + '</div>' +
        '<div class="ph">' + esc(w.ph || '—') + '</div>' +
        '<div class="pos">' + esc(w.pos || '') + '</div>' +
        '<div class="cn">' + esc(w.m) + '</div>' +
        '<div class="row wact"><button class="spk" data-action="speak" data-i="' + x.i + '" title="朗读">' + ico('sound') + '</button>' + stt + '</div></div>';
    }).join('');
    document.getElementById('view').innerHTML =
      head(b.name, b.subtitle + ' · 共 ' + st.total + ' 词 · 已掌握 ' + st.mastered + '（' + st.pct + '%）',
        '<button class="btn" data-action="go" data-hash="#/books">' + ico('back') + '返回书库</button>' +
        '<button class="btn" data-action="startDictBook" data-id="' + esc(b.id) + '">' + ico('dictation') + '听写这本</button>' +
        '<button class="btn primary" data-action="startNew" data-id="' + esc(b.id) + '">开始学习</button>') +
      '<div class="toolbar"><div class="search"><input id="q" placeholder="搜索单词或释义" value="' + esc(ui.q) + '"></div>' +
      '<button class="btn" data-action="exportBook" data-id="' + esc(b.id) + '">导出这本</button></div>' +
      '<div class="letters"><button data-action="letter" data-c="" class="' + (!ui.letter ? 'on' : '') + '">全部</button>' + letters + '</div>' +
      '<div class="word-table"><div class="whead"><div>#</div><div>单词 / 词组</div><div>音标</div><div>词性</div><div>释义</div><div style="text-align:right">状态</div></div>' +
      (rows || '<div class="empty">没有匹配的词条</div>') + '</div>';
  }
  function renderStudy() {
    var v = document.getElementById('view');
    if (session && session.idx < session.queue.length) {
      var item = session.queue[session.idx];
      var b = bookById(item.bookId), w = item.w;
      var p = prog(item.bookId, w.w);
      var total = session.queue.length;
      var pct = Math.round(session.idx / total * 100);
      var accentBtns = '<span class="accent-btns">' +
        '<button data-action="speakAccent" data-accent="gb" title="读英音">英音</button>' +
        '<button data-action="speakAccent" data-accent="us" title="读美音">美音</button></span>';
      var back = session.revealed
        ? '<div class="ph-line"><span class="ph">' + esc(w.ph || '（词组 / 无音标）') + '</span>' + accentBtns + '</div>' +
          (w.pos ? '<div class="pos">' + esc(w.pos) + '</div>' : '') +
          '<div class="cn">' + esc(w.m) + '</div>'
        : '<div class="flip-tip">点卡片 / 按空格 看释义</div>';
      v.innerHTML = '<div class="study-wrap">' +
        head(session.mode === 'review' ? '复习中' : '学习中', (b ? b.name : '') + ' · 第 ' + (session.idx + 1) + ' / ' + total + ' 词',
          '<button class="btn sm" data-action="quitStudy">退出</button>') +
        '<div class="study-bar"><span>' + (session.mode === 'review' ? '到期复习' : '今日新词') + '</span><span>已处理 ' + session.idx + ' / ' + total + '</span></div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="flash" data-action="flip"><div class="hint">' + esc(b ? b.name : '') + '</div>' +
        (p ? '<div class="badge tag">Lv.' + (p.stage || 0) + '</div>' : '') +
        '<div class="word">' + esc(w.w) + '</div>' + back + '</div>' +
        '<div class="acts"><button class="a0" data-action="rate" data-l="0"' + (session.revealed ? '' : ' disabled') + '>不认识 1</button>' +
        '<button class="a1" data-action="rate" data-l="1"' + (session.revealed ? '' : ' disabled') + '>模糊 2</button>' +
        '<button class="a2" data-action="rate" data-l="2"' + (session.revealed ? '' : ' disabled') + '>认识 3</button></div>' +
        '<div class="study-tools"><button class="btn sm" data-action="speakAccent" data-accent="us">' + ico('sound') + '美音</button>' +
        '<button class="btn sm" data-action="speakAccent" data-accent="gb">' + ico('sound') + '英音</button>' +
        '<button class="btn sm" data-action="flip">翻面</button>' +
        '<button class="btn sm" data-action="autoSpeak">自动发音：' + (S.settings.autoSpeak ? '开' : '关') + '</button></div>' +
        '<div class="keys"><kbd>空格</kbd>翻面　<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd>评级　<kbd>S</kbd>朗读　<kbd>Esc</kbd>退出</div>' +
        '</div>';
      return;
    }
    if (session) {
      var d = session.done;
      v.innerHTML = '<div class="study-wrap card summary"><div class="emoji">' + ico('spark', 'xl') + '</div>' +
        '<h2>这一轮完成</h2><div class="muted">' + (session.mode === 'review' ? '复习' : '新学') + ' ' + session.idx + ' 词</div>' +
        '<div class="nums"><div><b>' + d[2] + '</b><span class="tiny">认识</span></div>' +
        '<div><b>' + d[1] + '</b><span class="tiny">模糊</span></div>' +
        '<div><b>' + d[0] + '</b><span class="tiny">不认识</span></div></div>' +
        '<div class="row" style="justify-content:center;flex-wrap:wrap"><button class="btn" data-action="go" data-hash="#/books">回书库</button>' +
        '<button class="btn primary" data-action="startReview">去复习（' + dueList().length + '）</button></div></div>';
      return;
    }
    var books = allBooks();
    v.innerHTML = head('开始学习', '选一本词书，或先把今天到期的词复习掉',
      '<button class="btn primary" data-action="startReview">复习到期词（' + dueList().length + '）</button>') +
      '<div class="books-grid">' + books.map(function (b) {
        var st = bookStat(b);
        return '<div class="book-card"><div class="book-top"><div class="book-cover" style="background:' + esc(b.color || '#3f7d5d') + '">' + esc(shortName(b)) + '</div>' +
          '<div class="book-meta"><h3>' + esc(b.name) + '</h3><div class="sub">' + esc(b.subtitle || '') + '</div>' +
          '<div class="cnt">未学 ' + (st.total - st.seen) + ' / ' + st.total + ' 词</div></div></div>' +
          '<div class="book-foot"><button class="btn sm primary" data-action="startNew" data-id="' + esc(b.id) + '">' +
          (st.total - st.seen > 0 ? '学 ' + Math.min(S.settings.daily, st.total - st.seen) + ' 个新词' : '已学完 · 去复习') + '</button></div></div>';
      }).join('') + '</div>';
  }
  function refreshDictNotice() {
    var db = document.getElementById('dictBook'), ds = document.getElementById('dictScope');
    var no = document.getElementById('dictNotice');
    if (!db || !ds || !no) return;
    var btn = document.querySelector('[data-action="startDict"]');
    var n = wrongOf(db.value).length;
    var op = ds.querySelector('option[value="wrong"]');
    if (op) op.textContent = '错词本（' + n + ' 词）';
    if (ds.value === 'wrong' && !n) {
      no.textContent = '这本词书还没有错词，先做一轮听写积累错词吧';
      no.className = 'dict-notice warn';
    } else {
      no.textContent = ds.value === 'wrong' ? '只练这本词书历次拼错的词，拼对后会自动移出' : '';
      no.className = 'dict-notice';
    }
    if (btn) btn.disabled = !allBooks().length || (ds.value === 'wrong' && !n);
  }
  function renderDictation() {
    var v = document.getElementById('view');
    if (dict && dict.idx < dict.queue.length) {
      var w = dict.queue[dict.idx].w, b = bookById(dict.bookId);
      var total = dict.queue.length, pct = Math.round(dict.idx / total * 100);
      var playBtn = '<button class="dict-play" data-action="dictSpeak" title="点一下读美音，再点一下读英音">' + ico('sound', 'xl') + '<small>点读 ' + esc(accentName(dict.accent)) + '</small></button>' +
        '<div id="dictAccentNote" class="dict-accent-note">' +
        (dict.lastAccent ? '刚才读的是' + esc(accentName(dict.lastAccent)) : '点一下读美音，再点一下读英音') + '</div>';
      var hintLabels = ['提示 1：首字母', '提示 2：中文释义', '提示已用完'];
      var hintBody = '';
      if (dict.hint >= 1) hintBody += '<div class="dict-tip-line">首字母：<b>' + esc(hintHtml(w.w)) + '</b></div>';
      if (dict.hint >= 2) hintBody += '<div class="dict-tip-line">中文释义：<b>' + esc(w.m || '（这个词条没有中文释义）') + '</b></div>';
      var inputHtml = dict.checked ? '' :
        '<div class="dict-answer"><input id="dictInput" class="dict-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="听到什么就拼什么，回车提交" value="' + esc(dict.input) + '">' +
        '<button class="btn primary" data-action="dictSubmit">检查 ↵</button></div>' +
        '<div class="dict-tip">' + (hintBody || '') +
        '<button class="btn sm" data-action="dictHint"' + (dict.hint >= 2 ? ' disabled' : '') + '>' + hintLabels[dict.hint] + '</button></div>' +
        '<div class="keys"><kbd>Enter</kbd>提交　<kbd>Alt</kbd>+<kbd>S</kbd>重听　<kbd>Esc</kbd>退出</div>';
      var resultHtml = '';
      if (dict.checked) {
        resultHtml = '<div class="dict-result ' + (dict.ok ? 'ok' : 'bad') + '">' +
          '<div class="dict-verdict">' + ico(dict.ok ? 'check' : 'cross') + (dict.ok ? '拼对了' : '拼错了') + '</div>' +
          '<div class="dict-correct">正确答案：<b>' + esc(w.w) + '</b>' +
          (w.ph ? ' <span class="muted">' + esc(w.ph) + '</span>' : '') + '</div>' +
          ((w.pos || w.m) ? '<div class="tiny">' + esc(w.pos || '') + ' ' + esc(w.m || '') + '</div>' : '') +
          '<div class="dict-diff"><div class="tiny">你的拼写（逐字对比）</div><div class="dict-chars">' + diffHtml(w.w, dict.input) + '</div>' +
          '<div class="tiny" style="margin-top:6px">红色＝拼错 / 多打　橙色＝漏打　绿色＝正确</div></div>' +
          '<div class="row wrap" style="justify-content:center;margin-top:14px">' +
          '<button class="btn sm" data-action="dictSpeak">' + ico('sound') + '再听一次</button>' +
          '<button class="btn primary" data-action="dictNext">' + (dict.idx + 1 >= total ? '看结果' : '下一词 →') + '</button></div>' +
          '<div class="keys" style="margin-top:10px">再按一次 <kbd>Enter</kbd> ' + (dict.idx + 1 >= total ? '看结果' : '进入下一词') + '　<kbd>Alt</kbd>+<kbd>S</kbd>重听</div></div>';
      }
      v.innerHTML = '<div class="study-wrap">' +
        head('听写', (b ? b.name : '') + ' · 第 ' + (dict.idx + 1) + ' / ' + total + ' 词',
          '<button class="btn sm" data-action="dictQuit">退出</button>') +
        '<div class="study-bar"><span>听音拼写</span><span>对 ' + dict.correct + ' · 错 ' + dict.wrong + ' · 已处理 ' + (dict.idx + (dict.checked ? 1 : 0)) + ' / ' + total + '</span></div>' +
        '<div class="bar" style="margin-bottom:20px"><i style="width:' + pct + '%"></i></div>' +
        '<div class="card dict-card">' + playBtn +
        '<div class="dict-hint-text">' + (dict.checked ? '这一词已作答' : '语音已播放一次，没听清就点上面重听') + '</div>' +
        inputHtml + resultHtml + '</div></div>';
      return;
    }
    if (dict) {
      var rate = Math.round(dict.correct / Math.max(1, dict.queue.length) * 100);
      var wrongRows = dict.wrongList.map(function (x, i) {
        return '<div class="review-item"><div class="en">' + esc(x.w) + '</div><div class="cn">' + esc(x.m || '') + '</div>' +
          '<button class="spk" data-action="dictWrongSpeak" data-i="' + i + '">' + ico('sound') + '</button></div>';
      }).join('');
      v.innerHTML = head('这一轮听写完成', '正确率 ' + rate + '%（' + dict.correct + ' / ' + dict.queue.length + '）') +
        '<div class="card summary"><div class="emoji">' + ico(rate >= 80 ? 'spark' : 'review', 'xl') + '</div><h2>' + rate + '%</h2>' +
        '<div class="muted">对 ' + dict.correct + ' 词 · 错 ' + dict.wrong + ' 词</div>' +
        (wrongRows ? '<div class="card" style="margin-top:18px;text-align:left;box-shadow:none">' +
          '<div style="padding:10px 16px"><b style="font-size:13px">本轮错词（点喇叭重听）</b>' +
          '<div class="tiny" style="margin-top:2px">已记入这本词书的错词本，可在错词本里点「开始听写」专练</div></div>' + wrongRows + '</div>'
          : '<p class="tiny" style="margin-top:16px">全对，一个错的都没有</p>') +
        '<div class="row" style="justify-content:center;flex-wrap:wrap;margin-top:18px">' +
        '<button class="btn" data-action="dictQuit">回书库</button>' +
        (dict.wrongList.length ? '<button class="btn" data-action="dictAgainWrong">只练错词</button>' : '') +
        '<button class="btn primary" data-action="dictAgain">再来一轮</button></div></div>';
      return;
    }
    var books = allBooks();
    var opts = books.map(function (b) {
      return '<option value="' + esc(b.id) + '"' + (S.lastBook === b.id ? ' selected' : '') + '>' + esc(b.name) + '（' + (b.words || []).length + ' 词）</option>';
    }).join('');
    var curBook = books.filter(function (b) { return b.id === S.lastBook; })[0] || books[0];
    var wrongRows = books.map(function (b) {
      var n = wrongOf(b.id).length;
      if (!n) return '';
      return '<div class="pl dict-wrong-row"><span class="dict-wrong-name">' + esc(b.name) +
        ' <span class="tiny">(' + n + ' 个错词)</span></span>' +
        '<span class="dict-wrong-acts">' +
        '<button class="btn sm primary" data-action="startDictWrong" data-id="' + esc(b.id) + '">开始听写</button>' +
        '<button class="btn sm danger" data-action="clearWrongBook" data-id="' + esc(b.id) + '">清空</button></span></div>';
    }).filter(Boolean).join('');
    v.innerHTML = head('听写练习', '语音读一次单词，你来拼写，系统逐字检查错误') +
      '<div class="dict-layout">' +
      '<div class="card section dict-setup">' +
      (books.length ? '' : '<div class="empty">书库还是空的，先导入词书吧</div>') +
      '<div class="field"><label>词书</label><select id="dictBook"' + (books.length ? '' : ' disabled') + '>' + opts + '</select></div>' +
      '<div class="field"><label>范围</label><select id="dictScope">' +
      '<option value="learned">已学过的词（推荐）</option><option value="all">全部词</option><option value="due">今天待复习的词</option>' +
      '<option value="wrong">错词本（' + (curBook ? wrongOf(curBook.id).length : 0) + ' 词）</option></select></div>' +
      '<div class="field"><label>本轮词数</label><select id="dictCount">' +
      '<option value="5">5 词</option><option value="10" selected>10 词</option><option value="20">20 词</option><option value="999">全部</option></select></div>' +
      '<div id="dictNotice" class="dict-notice"></div>' +
      '<button class="btn primary" data-action="startDict"' + (books.length ? '' : ' disabled') + '>开始听写</button>' +
      '<p class="tiny" style="margin-top:14px">词组也能听写：大小写、多余空格不影响判定，逐字对比会标出拼错、多打和漏打的位置。听写只记入统计，不改艾宾浩斯复习进度。</p>' +
      '</div>' +
      '<div class="card section dict-setup dict-wrong-panel"><h3>错词本（按词书记录）</h3>' +
      '<div class="desc">历次拼错的词会记在对应词书下；点「开始听写」可直接专练这本词书的错词，拼对后自动移出。</div>' +
      (wrongRows ? '<div class="progress-list" style="margin-top:10px">' + wrongRows + '</div>' : '<p class="tiny" style="margin-top:10px">还没有错词</p>') +
      '</div>' +
      '</div>';
    refreshDictNotice();
  }
  function renderReview() {
    var list = dueList();
    var rows = list.map(function (x, i) {
      return '<div class="review-item"><div class="en">' + esc(x.w.w) + '</div>' +
        '<div class="cn">' + esc(x.w.m) + '</div>' +
        '<span class="tag">Lv.' + (x.p.stage || 0) + '</span>' +
        '<span class="due">' + esc(x.p.due) + '</span>' +
        '<button class="spk" data-action="speakReview" data-i="' + i + '">' + ico('sound') + '</button></div>';
    }).join('');
    document.getElementById('view').innerHTML =
      head('复习计划', '按艾宾浩斯遗忘曲线排期 · 间隔 1 / 2 / 4 / 7 / 15 / 30 / 60 / 120 天',
        '<button class="btn primary" data-action="startReview"' + (list.length ? '' : ' disabled') + '>开始复习（' + list.length + '）</button>') +
      '<div class="card">' + (rows || '<div class="empty"><span class="big">' + ico('spark', 'xl') + '</span>今天没有到期的词，先去学点新词吧</div>') + '</div>' +
      '<p class="tiny" style="margin-top:14px">规则：点「认识」升级到下一档间隔；「模糊」明天再见；「不认识」归零并在本轮队尾重现。升到 Lv.6 算已掌握，不再进入复习。</p>';
  }
  function renderStats() {
    var g = globalStat(), days = [], max = 1;
    for (var i = 6; i >= 0; i--) {
      var k = addDays(today(), -i), r = S.stats.days[k] || { new: 0, review: 0 };
      var n = r.new + r.review; if (n > max) max = n;
      days.push({ k: k, n: n, label: k.slice(5).replace('-', '/') });
    }
    var chart = days.map(function (d) {
      return '<div class="col"><b>' + (d.n || '') + '</b><i style="height:' + Math.round(d.n / max * 100) + '%"></i><span>' + d.label + '</span></div>';
    }).join('');
    var plist = allBooks().map(function (b) {
      var st = bookStat(b);
      return '<div class="pl"><div class="spread"><b>' + esc(b.name) + '</b><span class="tiny">' + st.mastered + ' / ' + st.total + '（' + st.pct + '%）</span></div>' +
        '<div class="bar" style="margin-top:8px"><i style="width:' + st.pct + '%"></i></div></div>';
    }).join('');
    document.getElementById('view').innerHTML =
      head('学习统计', '数据全部来自本机浏览器') +
      '<div class="stat-grid">' +
      '<div class="ov"><div class="n">' + g.seen + '</div><div class="l">累计学过</div></div>' +
      '<div class="ov"><div class="n">' + g.mastered + '</div><div class="l">已掌握</div></div>' +
      '<div class="ov"><div class="n">' + g.learning + '</div><div class="l">学习中</div></div>' +
      '<div class="ov"><div class="n">' + streak() + '</div><div class="l">连续打卡</div></div></div>' +
      '<div class="card section"><h3>近 7 天</h3><div class="desc">每天新学 + 复习的词次</div><div class="chart">' + chart + '</div></div>' +
      '<div class="card section progress-list"><h3>各词书进度</h3><div class="desc">掌握数 / 总词数</div>' + plist + '</div>';
  }
  // 设置页：按口音列模型（只列该口音的语音；没有时退回全部英文）
  function voiceOptions(accent) {
    var lang = accent === 'us' ? 'en-us' : 'en-gb';
    var same = enVoices().filter(function (v) { return (v.lang || '').toLowerCase() === lang; });
    var list = same.length ? same : enVoices();
    var want = accent === 'us' ? S.settings.voiceUS : S.settings.voiceGB;
    return '<option value="">自动（优先该口音自然语音）</option>' + list.map(function (x) {
      return '<option value="' + esc(x.name) + '"' + (want === x.name ? ' selected' : '') + '>' +
        esc(x.name.replace(/^Microsoft /, '').replace(/ Online \(Natural\)/, '')) +
        ' · ' + esc(x.lang) + (isNatural(x) ? ' · 自然' : ' · 本地') + '</option>';
    }).join('');
  }
  function voiceState(accent) {
    var cur = pickVoice(accent);
    return cur ? esc(cur.name) + (cur.localService ? '（本地语音）' : '（在线自然语音）') : '没读到可用语音';
  }
  function renderSettings() {
    var fb = fileBooks();
    var fbCount = fb.reduce(function (n, b) { return n + b.words.length; }, 0);
    var localCount = booksFromText(window.WF_LOCAL_BOOKS_TEXT, 'local').reduce(function (n, b) { return n + b.words.length; }, 0);
    var hasText = !!(window.WF_LOCAL_BOOKS_TEXT || '').trim();
    var fbState = fb.length
      ? '已识别 <b>' + fb.length + ' 本 / ' + fbCount + ' 词</b>' + (localCount ? '（本机 ' + localCount + ' 词' + (fbCount > localCount ? ' + 云端 ' + (fbCount - localCount) + ' 词' : '') + '）' : '（来自云端）')
      : (hasText ? '<b style="color:#c0392b">文件有内容但没识别到词库，检查格式</b>' : (cloudState.status === 'ok' ? '本机无词库，云端也没读到' : '还没录入词库'));
    var cloudLabel = cloudState.status === 'ok'
      ? '<span style="color:#2f6b4f">已连接 · ' + cloudState.books + ' 本 / ' + cloudState.words + ' 词</span>'
      : cloudState.status === 'fail'
        ? '<span style="color:#c0392b">' + esc(cloudState.msg) + '</span>'
        : cloudState.status === 'loading' ? '正在读取…' : '待读取';
    var cloudRow = '<div class="pl spread"><span>云端词库 <span class="tiny">jsDelivr / GitHub</span></span><span class="tiny">' + cloudLabel + '</span></div>' +
      '<p class="tiny" style="margin:6px 0 10px">地址：<code style="font-size:11px;word-break:break-all">' + esc(cloudUrl()) + '</code></p>' +
      '<div class="row wrap" style="margin-bottom:6px"><button class="btn sm" data-action="reloadCloud">重新读取云端</button>' +
      '<button class="btn sm" data-action="copyCloudUrl">复制云端地址</button></div>';
    var vlist = voiceList(), ev = enVoices();
    var voiceNote = vlist.length
      ? ('读到 ' + vlist.length + ' 个语音，其中英文 ' + ev.length + ' 个')
      : '还没读到语音列表，刷新一下页面（用 Edge 才有那批自然语音）';
    var rateVal = Math.min(1.2, Math.max(0.6, parseFloat(S.settings.rate) || 0.88));
    var customs = S.customBooks.length
      ? S.customBooks.map(function (b) {
        return '<div class="pl spread"><span>' + esc(b.name) + ' <span class="tiny">(' + b.words.length + ' 词)</span></span>' +
          '<button class="btn sm danger" data-action="delBook" data-id="' + esc(b.id) + '">删除</button></div>';
      }).join('')
      : '<p class="tiny">还没有自建词书</p>';
    document.getElementById('view').innerHTML =
      head('设置', '只影响当前浏览器') +
      '<div class="card section"><h3>学习</h3><div class="desc">每天新词量与发音</div>' +
      '<div class="field"><label>每天新词量</label><input id="setDaily" type="number" min="1" max="200" value="' + S.settings.daily + '"></div>' +
      '<div class="spread" style="margin-bottom:10px"><span>显示新词时自动朗读</span><div class="seg">' +
      '<button data-action="autoSpeak" data-v="0" class="' + (!S.settings.autoSpeak ? 'on' : '') + '">关</button>' +
      '<button data-action="autoSpeak" data-v="1" class="' + (S.settings.autoSpeak ? 'on' : '') + '">开</button></div></div>' +
      '<div class="spread"><span>主题</span><div class="seg">' +
      '<button data-action="theme" data-v="light" class="' + (S.settings.theme === 'light' ? 'on' : '') + '">浅色</button>' +
      '<button data-action="theme" data-v="dark" class="' + (S.settings.theme === 'dark' ? 'on' : '') + '">深色</button></div></div>' +
      '<div class="modal-actions"><button class="btn primary" data-action="saveSettings">保存学习设置</button></div></div>' +
      '<div class="card section"><h3>朗读语音</h3><div class="desc">Edge 阅读器那批在线自然语音，网页可以直接调用；只在点朗读时才联网，词库与进度仍在本机</div>' +
      '<div class="voice-now">当前英音：<b>' + voiceState('gb') + '</b><br>当前美音：<b>' + voiceState('us') + '</b><br><span class="tiny">' + voiceNote + '</span></div>' +
      '<div class="field"><label>英音模型（en-GB）</label><select id="setVoiceGB">' + voiceOptions('gb') + '</select>' +
      '<button class="btn sm" data-action="tryVoice" data-accent="gb" style="margin-top:8px">' + ico('sound') + '试听英音</button></div>' +
      '<div class="field"><label>美音模型（en-US）</label><select id="setVoiceUS">' + voiceOptions('us') + '</select>' +
      '<button class="btn sm" data-action="tryVoice" data-accent="us" style="margin-top:8px">' + ico('sound') + '试听美音</button></div>' +
      '<div class="field"><label>语速 <span id="rateVal" class="tiny">' + rateVal.toFixed(2) + '</span>（两种口音共用）</label>' +
      '<input id="setRate" type="range" min="0.6" max="1.2" step="0.02" value="' + rateVal + '"></div>' +
      '<div class="row wrap"><button class="btn primary" data-action="saveSettings">保存语音设置</button></div>' +
      '<p class="tiny" style="margin-top:12px">学习页音标后可点「英音 / 美音」分别朗读；听写点一下读美音、再点一下读英音。只有 Edge 有这批在线自然语音，Chrome 会退回系统语音。语速 0.6（慢）～ 1.2（快）。</p></div>' +
      '<div class="card section"><h3>词库</h3><div class="desc">本机录入写在 data/mybooks.js；分发给朋友时网页会自动从云端读同一份词库。同名以本机为准；自建词书存在浏览器里，可导出备份</div>' +
      '<div class="pl spread"><span>本机录入 <span class="tiny">data/mybooks.js</span></span><span class="tiny">' + fbState + '</span></div>' +
      cloudRow +
      '<div class="row wrap"><button class="btn primary" data-action="import">' + ico('plus') + '新建 / 导入词书</button>' +
      '<button class="btn" data-action="spec">导入规范 / 复制指令</button>' +
      '<button class="btn" data-action="exportBackup">导出全部备份</button>' +
      '<button class="btn" data-action="restoreBackup">恢复备份</button></div>' +
      '<div style="margin-top:16px"><b style="font-size:13px">自建词书（浏览器内）</b><div class="progress-list" style="margin-top:8px">' + customs + '</div></div>' +
      '<p class="tiny" style="margin-top:14px">临时补词仍可粘贴：markdown 表格（| 序号 | 单词 | 音标 | 词性 | 释义 |）、CSV、Tab 分隔或 JSON 数组都行。表头可有可无，词性写在释义开头（如 “n. 集体行为”）也能自动拆开。</p></div>' +
      '<div class="card section"><h3>数据</h3><div class="desc">录入词书与内置示例都写在 data/ 下的 js 文件里，不属于浏览器数据，清空不会删文件。清空只清学习进度、统计与自建词书，并隐藏内置的 3 本示例词书；录入词书会保留。</div>' +
      '<div class="row wrap"><button class="btn danger" data-action="clearAll">清空全部学习数据与自建词书</button>' +
      '<button class="btn" data-action="toggleBuiltin">' + (S.hideBuiltin ? '恢复内置 3 本示例词书' : '隐藏内置 3 本示例词书') + '</button></div></div>' +
      '<div class="card section"><h3>关于</h3>' +
      '<div class="desc">词林（WORD FOREST），一个纯静态 H5 背单词工具。词库可自动从云端同步，学习进度只保存在当前浏览器。</div>' +
      '<div class="voice-now" style="margin:0">' +
      '<b>致谢与声明</b><br>本站的实现思路与交互方式参考了 <a href="https://wordforest.cn" target="_blank" rel="noopener">单词森林（wordforest.cn）</a>，在此向原作者表示感谢与致敬。本站为个人学习、非商业用途，与原作者及原站点无任何隶属或授权关系。若原作者认为本站内容涉及侵权，请联系作者，本站将立即删除相关内容并停止使用。' +
      '</div></div>';
  }
  function render() {
    var r = route();
    document.documentElement.setAttribute('data-theme', S.settings.theme === 'dark' ? 'dark' : 'light');
    renderNav();
    if (r.name === 'book') renderBookDetail(r.arg);
    else if (r.name === 'study') renderStudy();
    else if (r.name === 'dictation') renderDictation();
    else if (r.name === 'review') renderReview();
    else if (r.name === 'stats') renderStats();
    else if (r.name === 'settings') renderSettings();
    else renderBooks();
    window.scrollTo(0, 0);
    if (r.name === 'dictation' && dict && !dict.checked && dict.idx < dict.queue.length) {
      var di = document.getElementById('dictInput'); if (di) di.focus();
    }
  }

  /* ---------------- 事件 ---------------- */
  // 听写页点发音/提示按钮时不抢输入框焦点（按下阶段就拦住，避免先失焦再抢回）
  document.addEventListener('mousedown', function (e) {
    var t = e.target.closest('[data-action]');
    if (t && (t.getAttribute('data-action') === 'dictSpeak' || t.getAttribute('data-action') === 'dictHint')) {
      e.preventDefault();
    }
  });
  document.addEventListener('click', function (e) {
    if (tabSuppressClick) { tabSuppressClick = false; e.preventDefault(); return; }
    var t = e.target.closest('[data-action]');
    if (!t) {
      if (e.target.id === 'modal') closeModal();
      return;
    }
    var a = t.getAttribute('data-action'), id = t.getAttribute('data-id');
    switch (a) {
      case 'go': {
        var hash = t.getAttribute('data-hash');
        // 顶栏「设置」按钮（非标签栏入口）不触发透镜滑动
        if (dropletController && t.closest('#tabbar')) {
          for (var ti = 0; ti < NAV.length; ti++) if (NAV[ti].h === hash) { dropletController.slideTo(ti); break; }
        }
        go(hash);
        break;
      }
      case 'openBook': ui.q = ''; ui.letter = ''; go('#/book/' + encodeURIComponent(id)); break;
      case 'startNew': startNew(id); break;
      case 'startReview': startReview(); break;
      case 'flip': flip(); break;
      case 'rate': rate(parseInt(t.getAttribute('data-l'), 10)); break;
      case 'speak': {
        var b = bookById(currentBookId); if (b) speak((b.words[parseInt(t.getAttribute('data-i'), 10)] || {}).w);
        break;
      }
      case 'speakReview': { var l = dueList(); if (l[parseInt(t.getAttribute('data-i'), 10)]) speak(l[parseInt(t.getAttribute('data-i'), 10)].w.w); break; }
      case 'speakCur': if (session && session.idx < session.queue.length) speak(session.queue[session.idx].w.w); break;
      case 'quitStudy': session = null; go('#/books'); break;
      case 'startDict': {
        var db = document.getElementById('dictBook'), ds = document.getElementById('dictScope'), dc = document.getElementById('dictCount');
        if (db) startDictation(db.value, ds ? ds.value : 'learned', parseInt(dc ? dc.value : '10', 10) || 10);
        break;
      }
      case 'startDictBook': {
        var pl = dictPool(id, 'learned');
        startDictation(id, pl.length ? 'learned' : 'all', 10);
        break;
      }
      case 'startDictWrong': {
        if (wrongOf(id).length) {
          S.lastBook = id; save();
          startDictation(id, 'wrong', 999);
        }
        break;
      }
      case 'dictSpeak': dictSpeak(); break;
      case 'dictSubmit': dictSubmit(); break;
      case 'dictNext': dictNext(); break;
      case 'dictHint': if (dict && dict.hint < 2) { dict.hint++; render(); } break;
      case 'dictQuit': dict = null; go('#/books'); break;
      case 'dictAgain': if (dict) startDictation(dict.bookId, dict.scope, dict.count); break;
      case 'dictAgainWrong': if (dict) startDictation(dict.bookId, 'wrong', 999); break;
      case 'clearWrongBook': {
        var cb = bookById(id), cn = wrongOf(id).length;
        if (cb && cn && confirm('清空「' + cb.name + '」的 ' + cn + ' 个错词记录？词库和学习进度不受影响。')) {
          delete S.dictWrong[id]; save(); toast('已清空该词书的错词'); render();
        }
        break;
      }
      case 'dictWrongSpeak': {
        var wi = parseInt(t.getAttribute('data-i'), 10);
        if (dict && dict.wrongList[wi]) speak(dict.wrongList[wi].w);
        break;
      }
      case 'tryVoice': {
        var ac = t.getAttribute('data-accent') === 'us' ? 'us' : 'gb';
        var sel = document.getElementById(ac === 'us' ? 'setVoiceUS' : 'setVoiceGB');
        var tr = document.getElementById('setRate');
        if (sel) { if (ac === 'us') S.settings.voiceUS = sel.value; else S.settings.voiceGB = sel.value; }
        if (tr) S.settings.rate = Math.min(1.2, Math.max(0.6, parseFloat(tr.value) || 0.88));
        save(); speak('candidate', ac); toast('试听' + accentName(ac) + '：candidate');
        break;
      }
      case 'speakAccent': {
        var ac2 = t.getAttribute('data-accent') === 'us' ? 'us' : 'gb';
        if (session && session.idx < session.queue.length) speak(session.queue[session.idx].w.w, ac2);
        break;
      }
      case 'autoSpeak': S.settings.autoSpeak = (t.getAttribute('data-v') !== null) ? t.getAttribute('data-v') === '1' : !S.settings.autoSpeak; save(); render(); break;
      case 'letter': ui.letter = t.getAttribute('data-c') || ''; render(); break;
      case 'import': openImportModal(); break;
      case 'spec': openSpecModal(); break;
      case 'reloadCloud': {
        cloudState.status = 'loading'; render();
        fetchCloudBooks(function (ok) {
          toast(ok ? ('云端已更新：' + cloudState.books + ' 本 / ' + cloudState.words + ' 词') : cloudState.msg);
          if (route().name === 'settings') render();
        });
        break;
      }
      case 'copyCloudUrl': {
        var u = cloudUrl();
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(u).then(function () { toast('云端地址已复制'); });
          } else throw 0;
        } catch (e) { prompt('复制这个地址：', u); }
        break;
      }
      case 'copySpec': {
        var st = document.getElementById('specText');
        if (!st) break;
        st.removeAttribute('readonly');
        st.focus(); st.select(); st.setSelectionRange(0, st.value.length);
        var copied = false;
        try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
        st.setAttribute('readonly', 'readonly');
        if (!copied && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(st.value).then(
            function () { toast('已复制，去另一个对话粘贴'); },
            function () { toast('复制失败，手动全选复制吧'); }
          );
        } else {
          toast(copied ? '已复制，去另一个对话粘贴' : '复制失败，手动全选复制吧');
        }
        break;
      }
      case 'closeModal': closeModal(); break;
      case 'createBook': createBook(); break;
      case 'delBook': {
        var bb = bookById(id);
        if (bb && confirm('删除自建词书「' + bb.name + '」？该词书的学习进度也会一并清掉。')) {
          S.customBooks = S.customBooks.filter(function (x) { return x.id !== id; });
          delete S.progress[id]; save(); toast('已删除'); render();
        }
        break;
      }
      case 'exportBook': {
        var eb = bookById(id);
        if (eb) download('词库-' + eb.name + '.json', JSON.stringify({ name: eb.name, words: eb.words }, null, 2));
        break;
      }
      case 'exportBackup': download('词林备份-' + today() + '.json', JSON.stringify(S, null, 2)); break;
      case 'restoreBackup': {
        var fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.json';
        fi.onchange = function () {
          var f = fi.files[0]; if (!f) return;
          var rd = new FileReader();
          rd.onload = function () {
            try {
              var o = JSON.parse(rd.result);
              if (!o || typeof o !== 'object' || !o.settings) throw new Error('bad');
              S = Object.assign(defaults(), o); save(); toast('备份已恢复'); go('#/books');
            } catch (err) { toast('备份文件不对'); }
          };
          rd.readAsText(f, 'utf-8');
        };
        fi.click();
        break;
      }
      case 'saveSettings': {
        var n = parseInt(document.getElementById('setDaily').value, 10);
        S.settings.daily = Math.min(200, Math.max(1, n || 20));
        var sg = document.getElementById('setVoiceGB'); if (sg) S.settings.voiceGB = sg.value;
        var su = document.getElementById('setVoiceUS'); if (su) S.settings.voiceUS = su.value;
        var sr = document.getElementById('setRate'); if (sr) S.settings.rate = Math.min(1.2, Math.max(0.6, parseFloat(sr.value) || 0.88));
        save(); toast('已保存'); render(); break;
      }
      case 'theme': S.settings.theme = t.getAttribute('data-v'); save(); render(); break;
      case 'clearAll': {
        if (confirm('清空全部学习进度、统计和自建词书，并隐藏内置的 3 本示例词书？\n\n录入词书（data/mybooks.js）和所有词库文件都会保留，不会被删除。')) {
          S = defaults(); S.hideBuiltin = true; save(); session = null; dict = null;
          toast('已清空，示例词书已隐藏'); go('#/books');
        }
        break;
      }
      case 'toggleBuiltin': {
        S.hideBuiltin = !S.hideBuiltin; save();
        toast(S.hideBuiltin ? '已隐藏内置示例词书' : '已恢复内置示例词书'); render(); break;
      }
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'q') { ui.q = e.target.value; renderBookDetail(currentBookId); var nq = document.getElementById('q'); if (nq) { nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); } }
    if (e.target.id === 'impText') refreshImportPreview();
    if (e.target.id === 'impName') ui.importName = e.target.value;
    if (e.target.id === 'dictInput') { if (dict) dict.input = e.target.value; }
    if (e.target.id === 'setRate') {
      var rv = document.getElementById('rateVal');
      if (rv) rv.textContent = parseFloat(e.target.value).toFixed(2);
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'dictBook' || e.target.id === 'dictScope') { refreshDictNotice(); return; }
    if (e.target.id === 'impFile') {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var ta = document.getElementById('impText');
        if (ta) { ta.value = rd.result; refreshImportPreview(); }
      };
      rd.readAsText(f, 'utf-8');
    }
  });
  document.getElementById('themeBtn').addEventListener('click', function () {
    S.settings.theme = S.settings.theme === 'dark' ? 'light' : 'dark'; save(); render();
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.id === 'dictInput') {
      if (e.key === 'Enter') { e.preventDefault(); dictSubmit(); return; }
      if (e.altKey && (e.key || '').toLowerCase() === 's') { e.preventDefault(); dictSpeak(); return; }
      if (e.key === 'Escape') { e.preventDefault(); dict = null; go('#/books'); return; }
    }
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (route().name === 'dictation' && dict && dict.idx < dict.queue.length) {
      if (e.key === 'Enter' && dict.checked) { e.preventDefault(); dictNext(); return; }
      if (e.altKey && (e.key || '').toLowerCase() === 's') { e.preventDefault(); dictSpeak(); }
      else if (e.key === 'Escape') { dict = null; go('#/books'); }
      return;
    }
    if (!session || session.idx >= session.queue.length) return;
    if (e.code === 'Space') { e.preventDefault(); flip(); }
    else if (e.key === '1' || e.key === '2' || e.key === '3') rate(parseInt(e.key, 10) - 1);
    else if (e.key.toLowerCase() === 's') speak(session.queue[session.idx].w.w, 'gb');
    else if (e.key === 'Escape') { session = null; go('#/books'); }
  });
  // 仅 Chromium 系支持 backdrop-filter 内联 SVG 折射；Safari / Firefox 自动降级为毛玻璃
  if (/Chrome\/|Chromium\/|Edg\//.test(navigator.userAgent || '')) {
    document.documentElement.setAttribute('data-lg', 'on');
  }
  document.getElementById('brandMark').innerHTML = ico('spark');
  document.getElementById('themeBtn').innerHTML = ico('theme');
  var sBtn = document.getElementById('settingsBtn');
  if (sBtn) sBtn.innerHTML = ico('settings');
  // 移动端悬浮标签栏：滚动时轻微收窄，把空间让给内容
  window.addEventListener('scroll', function () {
    var tb = document.getElementById('tabbar');
    if (!tb) return;
    var was = tb.classList.contains('compact');
    var now = (window.scrollY || 0) > 60;
    tb.classList.toggle('compact', now);
    // 紧凑态改变了栏的内边距/缩放，胶囊必须按新几何重排，否则会和图标错位
    if (was !== now && dropletController) {
      // 等布局落定（class 切换后的样式生效）再重排
      requestAnimationFrame(function () {
        var on = -1, bs = tb.querySelectorAll('button');
        for (var i = 0; i < bs.length; i++) if (bs[i].classList.contains('on')) { on = i; break; }
        if (on >= 0) dropletController.sync(on);
      });
    }
  }, { passive: true });
  // 移动端按压反馈：iOS Safari 对普通按钮的 :active 默认不触发，
  // 且系统 tap 高亮已关闭，这里用 pointer 事件显式打 .is-pressed
  var pressEl = null, pressX = 0, pressY = 0;
  function clearPress() {
    if (pressEl) { pressEl.classList.remove('is-pressed'); pressEl = null; }
  }
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    var t = e.target && e.target.closest ? e.target.closest('button, .brand, .book-card, .flash, .card-add') : null;
    if (!t || t.disabled) return;
    clearPress();
    pressEl = t; pressX = e.clientX; pressY = e.clientY;
    t.classList.add('is-pressed');
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) {} }
  }, { passive: true });
  document.addEventListener('pointermove', function (e) {
    if (pressEl && Math.abs(e.clientX - pressX) + Math.abs(e.clientY - pressY) > 12) clearPress();
  }, { passive: true });
  document.addEventListener('pointerup', clearPress, { passive: true });
  document.addEventListener('pointercancel', clearPress, { passive: true });
  window.addEventListener('scroll', clearPress, { passive: true });
  // 先建好底部标签栏与液态玻璃节点，再绑定交互
  renderNav();
  // iOS 26 液态玻璃胶囊栏：静止是栏内阴影块，触摸/滑动才点亮成溢出玻璃透镜
  (function () {
    var tb = document.getElementById('tabbar');
    var lens = document.getElementById('tabLens');
    var drag = null, anims = [], suppressTimer = null, liquidTimer = null;
    var baseScale = 14, liveLens = 26;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var animating = false, curIdx = 0;
    var rafId = 0, refVals = { edge: baseScale, lens: 0 };
    var lgOn = document.documentElement.getAttribute('data-lg') === 'on';
    function applyRefract() {
      var a = document.querySelector('#lg-refract feDisplacementMap');
      var b = document.querySelector('#lg-lens feDisplacementMap');
      if (a) a.setAttribute('scale', refVals.edge.toFixed(1));
      if (b) b.setAttribute('scale', refVals.lens.toFixed(1));
    }
    // 折射强度用 rAF 平滑插值，避免停住时数值阶梯跳变造成「抽搐」
    function refractTo(edge, lens, dur) {
      if (!lgOn) return;
      if (rafId) cancelAnimationFrame(rafId);
      var fromE = refVals.edge, fromL = refVals.lens, t0 = performance.now();
      function step(now) {
        var p = Math.min(1, (now - t0) / (dur || 300));
        var e = 1 - Math.pow(1 - p, 3);
        refVals.edge = fromE + (edge - fromE) * e;
        refVals.lens = fromL + (lens - fromL) * e;
        applyRefract();
        if (p < 1) rafId = requestAnimationFrame(step); else rafId = 0;
      }
      rafId = requestAnimationFrame(step);
    }
    function refractNow(edge, lens) {
      if (!lgOn) return;
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      refVals.edge = edge; refVals.lens = lens;
      applyRefract();
    }
    function bs() { return tb.querySelectorAll('button'); }
    function metrics() {
      // 液态态下整条栏被 scale(1.07) 放大：getBoundingClientRect 拿到的是放大后的值。
      // 所有几何统一换算成「静止(scale=1)基准」，否则尺寸和位置会随放大漂移、对不上。
      var r = tb.getBoundingClientRect();
      var cs = getComputedStyle(tb);
      // 用未受 transform 影响的布局尺寸（offsetWidth/offsetHeight）与真实缩放系数换算，
      // 过渡中途（sx 是中间值）也能得到同一个「静止基准」，不会时而大时而小
      var sx = 1, mtx = cs.transform;
      if (mtx && mtx !== 'none') {
        var mm = mtx.match(/matrix\(([^)]+)\)/);
        if (mm) sx = parseFloat(mm[1].split(',')[0]) || 1;
      }
      var W = tb.offsetWidth, H = tb.offsetHeight;
      var bl = parseFloat(cs.borderLeftWidth) || 1, bt = parseFloat(cs.borderTopWidth) || 1;
      var buttons = bs(), centers = [];
      for (var i = 0; i < buttons.length; i++) {
        var ico = buttons[i].querySelector('.ico');
        var ir = (ico || buttons[i]).getBoundingClientRect();
        centers.push({ x: (ir.left - r.left) / sx - bl + ir.width / sx / 2, y: (ir.top - r.top) / sx - bt + ir.height / sx / 2 });
      }
      var slot = centers.length > 1 ? Math.abs(centers[1].x - centers[0].x) : W / (centers.length || 1);
      // 液态玻璃：把「选中块」这个形状整体放大（按同一比例缩放宽高与圆角），
      // 所以静止是小胶囊、触摸时变成同样形状的大胶囊。
      // 放大后与栏的间隙反而要「更小」——所以倍数放大到 1.34，胶囊几乎撑满栏
      var liveK = 1.34;
      // 选中块 = 外层胶囊「整体缩小一圈」：同一套圆角逻辑（圆角 = 高度的一半，等比缩小后自然一致）
      var pad = parseFloat(cs.paddingLeft) || 7;
      // 间距比内边距再收紧一点（同心圆的环宽）
      var gap = Math.max(3, pad - 2);
      var midY = (H - bt * 2) / 2;
      var midX = (W - bl * 2) / 2;
      // 同心圆（选中块与外框弧线平行、间距处处相等）：
      // 选中块圆角 = 外框圆角 - 间距；且块的左上/左下圆心必须与外框圆心重合 →
      // 外框圆心相对其盒 = (outerR, outerR)；块的中心由图标决定（第1格图标中心距内边 = pad + slot/2），
      // 于是块宽 w 需满足 left(=中心 - w/2) = gap → w = 2*(中心 - gap)。
      var outerR = parseFloat(cs.borderTopLeftRadius) || 30;
      var restR = Math.max(0, outerR - gap);
      var firstCenter = centers.length ? centers[0].x + bl : pad + slot / 2;
      // 每格都按「该格图标中心到栏边的对称距离」定宽：第 1/末格贴边，中间格用 slot。
      // 用统一宽会导致最右一格（中心距右内边更近）错位，所以按「到最近栏边的距离」逐格计算。
      // 每格对称：格中心距栏内边 near = pad + slot/2；块半宽 = near - gap → 宽 = 2*pad + slot - 2*gap。
      // 五格完全一致（同一 slot），所以不需要逐格算。
      var restW = Math.max(30, slot + 2 * (pad - gap));
      // 高度相对「栏盒」（含 border）算，四边相对外框的间距才是同一个 gap，与外框圆角同心
      var restH = Math.max(26, H - gap * 2);
      // live 用「rest 基础尺寸 + 缩放系数 k」表达：胶囊的宽高/圆角始终是 rest 那套，
      // 放大靠 transform: scale(k) 围绕自身中心 → 不会出现「左缘固定、右边长」的偏轴放大。
      return {
        centers: centers, n: centers.length, restW: restW,
        // 选中块始终以整条栏的中线为准上下居中（不是图标中心，图标偏上会把块顶出栏外）；
        // 静止：几乎撑满整格的圆角阴影块，上下与左右间隙一致；
        // 液态：同一形状放大 k 倍（scale）
        midY: midY, midX: midX, liveK: liveK,
        live: { w: restW, h: restH, r: restR, k: liveK },
        rest: { w: restW, h: restH, r: restR, k: 1 }
      };
    }
    function isLive() { return tb.classList.contains('liquid'); }
    function tf(cx, cy, s, sx, sy) {
      var k = s.k || 1;
      return 'translate3d(' + (cx - s.w / 2).toFixed(1) + 'px,' + (cy - s.h / 2).toFixed(1) + 'px,0) scale(' + ((sx || 1) * k).toFixed(3) + ',' + ((sy || 1) * k).toFixed(3) + ')';
    }
    function putLens(s, cx, cy, sx, sy) {
      lens.style.width = s.w + 'px';
      lens.style.height = s.h + 'px';
      if (s.r) lens.style.borderRadius = s.r + 'px';
      lens.style.transform = tf(cx, cy, s, sx, sy);
    }
    // 按当前状态把透镜放到某个 tab 中心；尺寸差异交给 CSS 过渡
    function rest(m, c) { putLens(isLive() ? m.live : m.rest, c.x, m.midY, 1, 1); }
    function setActive(idx) {
      var buttons = bs();
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('on', i === idx);
        buttons[i].classList.remove('drop-over');
      }
      curIdx = idx;
    }
    function cancelAnims() {
      for (var i = 0; i < anims.length; i++) {
        try { anims[i].onfinish = anims[i].oncancel = null; anims[i].cancel(); } catch (err) {}
      }
      anims = []; animating = false;
    }
    // 液态玻璃只在手指触摸 / 滑动 / 切换动画期间点亮，之后平滑收敛回静止阴影态
    function activate() {
      clearTimeout(liquidTimer);
      if (!isLive()) {
        tb.classList.add('liquid');
        var m = metrics(), c = m.centers[curIdx];
        if (c) putLens(m.live, c.x, m.midY, 1, 1);
      }
      refractTo(baseScale, liveLens, 240);
    }
    function deactivate(delay, tries) {
      clearTimeout(liquidTimer);
      var n = tries || 0;
      liquidTimer = setTimeout(function () {
        if ((drag || animating) && n < 12) { deactivate(120, n + 1); return; }
        tb.classList.remove('liquid');
        var m = metrics(), c = m.centers[curIdx];
        if (c) putLens(m.rest, c.x, m.midY, 1, 1);
        refractTo(baseScale, 0, 380);
      }, delay == null ? 420 : delay);
    }
    // 弹性「duang」：透镜滑行 → 过冲拉长 → 压扁回弹；选中态靠图标/文字变色，不叠圆底
    function springTo(m, fromX, fromY, toIdx) {
      cancelAnims();
      clearTimeout(liquidTimer);
      var c = m.centers[toIdx];
      if (!c) return;
      // 触摸/点击切换的弹性动画期间必须是液态玻璃：栏放大 + 圆形透镜 + 折射
      if (!isLive()) tb.classList.add('liquid');
      m = metrics();
      c = m.centers[toIdx] || c;
      var s = m.live, ly = m.midY;
      var over = c.x + Math.max(-12, Math.min(12, (c.x - fromX) * 0.16));
      setActive(toIdx);
      // 先把内联样式落到最终位置：动画无 fill，结束回落时不会有一帧跳变
      putLens(s, c.x, ly, 1, 1);
      refractTo(baseScale, liveLens, 220);
      if (!lens.animate || reduceMotion) { deactivate(260); return; }
      animating = true;
      var frames = [
        { transform: tf(fromX, fromY, s, 1, 1) },
        { transform: tf(over, ly, s, 1.09, .93), offset: .55 },
        { transform: tf(c.x, ly, s, .97, 1.03), offset: .8 },
        { transform: tf(c.x, ly, s, 1, 1) }
      ];
      var a = lens.animate(frames, { duration: 480, easing: 'cubic-bezier(.22,.75,.3,1)' });
      anims = [a];
      // onfinish 兜底：即使 WAAPI 回调未派发，也一定收尾收敛
      var done = false;
      function finishSpring() {
        if (done || anims.indexOf(a) === -1) return;
        done = true;
        // 先把内联样式落到液态态的终点位置，再取消动画
        var mm = metrics(), cc = mm.centers[curIdx];
        if (cc) putLens(mm.live, cc.x, mm.midY, 1, 1);
        try { if (a.playState !== 'finished') a.cancel(); } catch (err) {}
        animating = false; anims = [];
        deactivate(180);
      }
      a.onfinish = finishSpring;
      setTimeout(finishSpring, 640);
    }
    function sync(idx) {
      if (drag || animating || !lens) return;
      if (getComputedStyle(tb).display === 'none') return;
      var m = metrics(), c = m.centers[idx];
      setActive(idx);
      if (c) rest(m, c);
    }
    dropletController = {
      sync: sync,
      slideTo: function (idx) {
        if (drag || !lens || idx === curIdx || getComputedStyle(tb).display === 'none') return;
        // 点击切换前先取消待执行的 deactivate（否则它会在动画中把液态态摘掉，
        // 把透镜尺寸改回静止块，和仍在跑的动画叠加成错位双形状）
        clearTimeout(liquidTimer);
        // 切页会把页面滚回顶部、compact 随之消失；先摘掉它，避免「按 0.96 算尺寸、下一帧变 1.07」
        // 这种基准不一致导致的先大后正（错位一帧）
        tb.classList.remove('compact');
        // 先把液态态点亮（栏放大到 1.07），再在同一坐标系量起点/终点
        activate();
        var m = metrics(), from = m.centers[curIdx];
        if (!from) return;
        springTo(m, from.x, m.midY, idx);
      }
    };
    tb.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' || getComputedStyle(tb).display === 'none') return;
      var btn = e.target.closest && e.target.closest('button');
      if (!btn) return;
      var buttons = bs(), idx = -1;
      for (var i = 0; i < buttons.length; i++) if (buttons[i] === btn) { idx = i; break; }
      if (idx < 0) return;
      // 先点亮液态态（栏放大到 1.07），再在同一坐标系里量图标中心；
      // 否则 drag 坐标是 scale=1 的，而拖动/松手时栏已经是放大态，透镜会错位成两个圆
      activate();
      var m = metrics(), c = m.centers[curIdx] || m.centers[idx];
      drag = {
        id: e.pointerId, startX: e.clientX, startY: e.clientY,
        lastX: e.clientX, lastT: performance.now(), vel: 0,
        startIdx: idx, m: m,
        startLens: { x: c.x, y: m.midY },
        lensX: c.x, active: false,
        lsx: 1, lsy: 1
      };
    }, { passive: true });
    tb.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
      if (!drag.active) {
        if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
        drag.active = true;
        cancelAnims();
        clearPress();
        tb.classList.add('dragging');
        try { tb.setPointerCapture(e.pointerId); } catch (err) {}
      }
      var now = performance.now(), dt = Math.max(1, now - drag.lastT);
      var v = (e.clientX - drag.lastX) / dt;
      drag.vel = drag.vel * 0.55 + v * 0.45;
      drag.lastX = e.clientX; drag.lastT = now;
      var min = drag.m.centers[0].x, max = drag.m.centers[drag.m.n - 1].x;
      var speed = Math.min(Math.abs(drag.vel), 1.4);
      drag.lensX = Math.max(min, Math.min(max, drag.startLens.x + dx));
      drag.lsx = reduceMotion ? 1 : 1 + speed * 0.24;
      drag.lsy = reduceMotion ? 1 : 1 - speed * 0.07;
      putLens(drag.m.live, drag.lensX, drag.startLens.y, drag.lsx, drag.lsy);
      var idx = 0, best = 1e9;
      for (var i = 0; i < drag.m.n; i++) {
        var dist = Math.abs(drag.m.centers[i].x - drag.lensX);
        if (dist < best) { best = dist; idx = i; }
      }
      var buttons = bs();
      for (var j = 0; j < buttons.length; j++) {
        buttons[j].classList.toggle('on', j === idx);
        buttons[j].classList.toggle('drop-over', j === idx);
      }
      curIdx = idx;
      refractNow(baseScale + (reduceMotion ? 0 : speed * 10), liveLens + (reduceMotion ? 0 : speed * 6));
    }, { passive: true });
    function finish(e, cancelled) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      try { tb.releasePointerCapture(e.pointerId); } catch (err) {}
      if (!d.active) { deactivate(260); return; }
      tb.classList.remove('dragging');
      var target = cancelled ? d.startIdx : curIdx;
      tabSuppressClick = true;
      clearTimeout(suppressTimer);
      suppressTimer = setTimeout(function () { tabSuppressClick = false; }, 400);
      // 从松开那一刻透镜所在的位置起弹（不是按放大态旧坐标落到目标格），动画期间保持液态玻璃
      var fm = metrics();
      springTo(fm, d.lensX, fm.midY, target);
      go(NAV[target].h);
    }
    tb.addEventListener('pointerup', function (e) { finish(e, false); }, { passive: true });
    tb.addEventListener('pointercancel', function (e) { finish(e, true); }, { passive: true });
  })();
  window.addEventListener('hashchange', render);
  if ('speechSynthesis' in window && window.speechSynthesis.addEventListener) {
    window.speechSynthesis.addEventListener('voiceschanged', function () {
      if (route().name === 'settings') render();
    });
  }
  render();
  loadCloudBooks();
})();
