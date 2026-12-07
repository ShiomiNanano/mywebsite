/* ============================================================================
   简易富文本标记 → HTML（浏览器端）
   ----------------------------------------------------------------------------
   ⚠️ 这套规则必须和 functions/api/[[route]].js 里的 richToHtml() 完全一致 ——
      前端用它做实时预览，后端用它生成正式正文。两边不一致的话，
      作者看到的和实际发布的就不一样了。测试里有一条"逐条比对两边输出"守这个。

   标记一览（写的时候可以不记，编辑器工具栏会插）：
     一行就是一段
     **加粗**   *斜体*
     ## 小标题      ### 更小的标题
     > 引用一段
     ---            分隔线
     ![说明](图片地址)
     :::card 名字 | 别名
     @ 一句话简介
     正文……
     :::
     :::note 提示标题
     内容
     :::
   行尾打两个空格 = 和下一行之间用软换行（不另起一段）
   ============================================================================ */
window.Rich = (function () {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // 行内标记。先转义再套标签 —— 顺序反了的话，粘贴进来的 <script> 会被当成真标签。
    var COLOR_NAME = { r: 'red', o: 'orange', y: 'yellow', g: 'green', c: 'cyan', b: 'blue', p: 'purple', m: 'mute', s: 'shine', a: 'abyss', d: 'digital', v: 'veil', w: 'whisper', x: 'corrupt', e: 'stele', h: 'void', moon: 'moon', veloria: 'veloria', aurea: 'aurea', chenhai: 'chenhai', tide: 'tide', star: 'star', amber: 'amber' };

  function inline(s) {
    return esc(String(s == null ? '' : s))
      // 字体颜色与特效：单字母颜色/字效 + 世界观专属语义字效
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

  function paras(buf, cls) {
    return buf.map(function (b) { return b.trim(); }).filter(Boolean)
      .map(function (b) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + inline(b) + '</p>'; })
      .join('');
  }

  // 人物卡：复用站点原有的 .char-block / .char-name / .char-note / .char-meta / .char-desc
  function cardHtml(head, buf) {
    var parts = String(head || '').split('|');
    var name = (parts[0] || '').trim();
    var note = (parts[1] || '').trim();
    var lines = buf.slice();
    var meta = '';
    if (lines.length && /^@\s?/.test(lines[0].trim())) meta = lines.shift().trim().replace(/^@\s?/, '');
    return '<div class="char-block">' +
      ((name || note)
        ? '<div class="char-head">' +
          (name ? '<span class="char-name">' + inline(name) + '</span>' : '') +
          (note ? '<span class="char-note">' + inline(note) + '</span>' : '') +
          '</div>'
        : '') +
      (meta ? '<p class="char-meta">' + inline(meta) + '</p>' : '') +
      paras(lines, 'char-desc') +
      '</div>';
  }

  function noteHtml(head, buf) {
    return '<div class="rc-note">' +
      (head ? '<p class="rc-note-title">' + inline(head) + '</p>' : '') +
      paras(buf) +
      '</div>';
  }

  function render(text) {
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var out = [];
    var i = 0;
    while (i < lines.length) {
      var raw = lines[i];
      var t = raw.trim();
      if (!t) { i++; continue; }

      var img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(t);
      if (img) {
        out.push('<figure><img src="' + img[2] + '" alt="' + esc(img[1]) + '" loading="lazy" decoding="async">' +
          (img[1] ? '<figcaption>' + esc(img[1]) + '</figcaption>' : '') + '</figure>');
        i++; continue;
      }

      if (/^(?:-\s*){3,}$/.test(t) || /^(?:\*\s*){3,}$/.test(t)) { out.push('<hr>'); i++; continue; }

      var h = /^(#{2,3})\s+(.+)$/.exec(t);
      if (h) {
        var lv = h[1].length;
        out.push('<h' + lv + '>' + inline(h[2]) + '</h' + lv + '>');
        i++; continue;
      }

      if (/^>\s?/.test(t)) {
        var q = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          q.push(lines[i].replace(/^\s*>\s?/, '').trim());
          i++;
        }
        out.push('<blockquote>' + paras(q) + '</blockquote>');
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
          out.push('<div class="rc-say">' + (who4 ? '<span class="rc-say-who">' + inline(who4) + '</span>' : '')
            + (note4 ? '<span class="rc-say-note">' + inline(note4) + '</span>' : '')
            + '<div class="rc-say-body">' + paras(buf4) + '</div></div>');
        } else if (kind4 === 'letter') {
          var lp4 = head4.split('|');
          var lh4 = (lp4[0] || '').trim(), ls4 = (lp4[1] || '').trim();
          out.push('<div class="rc-letter">' + (lh4 ? '<div class="rc-letter-head">' + inline(lh4) + '</div>' : '')
            + '<div class="rc-letter-body">' + paras(buf4) + '</div>'
            + (ls4 ? '<div class="rc-letter-sign">' + inline(ls4) + '</div>' : '') + '</div>');
        } else {
          out.push('<details class="rc-spoiler"><summary>' + (head4 ? inline(head4) : '剧透预警')
            + '</summary><div class="rc-spoiler-body">' + paras(buf4) + '</div></details>');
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
          out.push('<div class="rc-epi">' + paras(buf5) + (head5 ? '<cite>' + inline(head5) + '</cite>' : '') + '</div>');
        } else if (kind5 === 'doc') {
          out.push('<div class="rc-doc">' + (head5 ? '<div class="rc-doc-head">' + inline(head5) + '</div>' : '')
            + '<div class="rc-doc-body">' + paras(buf5) + '</div></div>');
        } else if (kind5 === 'memo') {
          out.push('<div class="rc-memo">' + (head5 ? '<div class="rc-memo-head">' + inline(head5) + '</div>' : '')
            + '<div class="rc-memo-body">' + paras(buf5) + '</div></div>');
        } else if (kind5 === 'whisper') {
          out.push('<div class="rc-whisper">' + paras(buf5) + '</div>');
        } else {
          out.push('<div class="rc-seal"><span>' + inline(head5 || buf5.join(' ') || '印') + '</span></div>');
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
            if (sys7) return '<div class="rc-msg-sys">' + inline(sys7[1]) + '</div>';
            if (!m7) return '<div class="rc-msg-sys">' + inline(s7) + '</div>';
            var who7 = m7[1].trim(), body7 = m7[2].trim(), mine7 = !!head7 && who7 === head7;
            return '<div class="rc-msg-row' + (mine7 ? ' is-me' : '') + '">'
              + (mine7 ? '' : '<span class="rc-msg-who">' + inline(who7) + '</span>')
              + '<div class="rc-msg-b">' + inline(body7) + '</div></div>';
          }).join('');
          out.push('<div class="rc-msg">' + msgRows + '</div>');
        } else if (kind7 === 'log') {
          var logRows = buf7.map(function (line) {
            var s7 = String(line).trim();
            if (!s7) return '';
            var m7 = /^(\d{1,2}:\d{2}(?::\d{2})?)\s*(.*)$/.exec(s7);
            return '<p class="rc-log-line">' + (m7
              ? '<span class="rc-log-t">' + m7[1] + '</span>' + inline(m7[2])
              : '<span class="rc-log-t">·</span>' + inline(s7)) + '</p>';
          }).join('');
          out.push('<div class="rc-log">' + (head7 ? '<div class="rc-log-head">' + inline(head7) + '</div>' : '') + logRows + '</div>');
        } else if (kind7 === 'board') {
          out.push('<div class="rc-board">' + (head7 ? '<div class="rc-board-head">' + inline(head7) + '</div>' : '') + paras(buf7) + '</div>');
        } else if (kind7 === 'broadcast') {
          out.push('<div class="rc-broadcast">' + (head7 ? '<div class="rc-broadcast-head">' + inline(head7) + '</div>' : '') + paras(buf7) + '</div>');
        } else {
          out.push('<div class="rc-dream">' + paras(buf7) + '</div>');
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
        out.push('<div class="' + cls6 + '">' + paras(buf6) + '</div>');
        continue;
      }
      // 静默 / 时间标：单行，不需要收尾
      var beat = /^:::beat\s*(.*)$/.exec(t);
      if (beat) { out.push('<div class="rc-beat">' + inline(beat[1].trim() || '·') + '</div>'); i++; continue; }
      var tm = /^:::time\s+(.+)$/.exec(t);
      if (tm) { out.push('<div class="rc-time"><span>' + inline(tm[1].trim()) + '</span></div>'); i++; continue; }
      var blk = /^:::(card|note)\s*(.*)$/.exec(t);
      if (blk) {
        var kind = blk[1], head = blk[2].trim(), buf = [];
        i++;
        while (i < lines.length && lines[i].trim() !== ':::') { buf.push(lines[i]); i++; }
        i++;   // 吃掉收尾的 :::
        out.push(kind === 'card' ? cardHtml(head, buf) : noteHtml(head, buf));
        continue;
      }

      // 普通段落：一行一段；行尾两个空格 = 与下一行软换行相连
      var html = inline(t);
      while (/ {2}$/.test(lines[i]) && i + 1 < lines.length && lines[i + 1].trim()) {
        i++;
        html += '<br>' + inline(lines[i].trim());
      }
      out.push('<p>' + html + '</p>');
      i++;
    }
    return out.join('\n');
  }

  /* ---------- 编辑器工具栏用的小工具 ---------- */

  // 把选中的文字包起来；没选中就插入占位符并把光标放到中间
  function surround(el, before, after, placeholder) {
    var s = el.selectionStart, e = el.selectionEnd, v = el.value;
    var sel = v.slice(s, e) || placeholder || '';
    el.value = v.slice(0, s) + before + sel + after + v.slice(e);
    el.focus();
    el.setSelectionRange(s + before.length, s + before.length + sel.length);
    return el.value;
  }

  // 在选中行的行首加前缀（多行一起加）
  function prefixLines(el, prefix) {
    var v = el.value;
    var s = v.lastIndexOf('\n', Math.max(0, el.selectionStart - 1)) + 1;
    var e = v.indexOf('\n', el.selectionEnd);
    if (e < 0) e = v.length;
    var block = v.slice(s, e) || '这里写内容';
    var out = block.split('\n').map(function (l) { return prefix + l.replace(/^(\s*)(?:#{2,3}\s+|>\s?)?/, '$1'); }).join('\n');
    el.value = v.slice(0, s) + out + v.slice(e);
    el.focus();
    el.setSelectionRange(s, s + out.length);
    return el.value;
  }

  // 在光标处插入一个块级标记（前后保证独立成行；文末也留一个换行，
  // 否则作者接着敲的字会粘在标记后面，比如 ---文字）
  function insertBlock(el, text, selStart, selEnd) {
    var v = el.value, s = el.selectionStart, e = el.selectionEnd;
    var before = v.slice(0, s);
    var after = v.slice(e);
    var pad = (before && !/\n$/.test(before)) ? '\n' : '';
    var tail = after ? (/^\n/.test(after) ? '' : '\n') : '\n';
    el.value = before + pad + text + tail + after;
    el.focus();
    var base = before.length + pad.length;
    if (selStart == null) el.setSelectionRange(base + text.length, base + text.length);
    else el.setSelectionRange(base + selStart, base + (selEnd == null ? text.length : selEnd));
    return el.value;
  }

  return { render: render, inline: inline, esc: esc, surround: surround, prefixLines: prefixLines, insertBlock: insertBlock };
})();
