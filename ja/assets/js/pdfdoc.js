/* ============================================================
 * 월령 · PDF 소장본 생성기 (pdfdoc.js) — A4 벡터 PDF
 *
 * 왜 브라우저 인쇄(window.print)가 아니라 이 모듈인가:
 *  - iOS Safari 인쇄는 CSS 페이지 나눔(break-*)을 무시하고 긴 지면을 일정 높이로
 *    잘라 버려서, 카드·문장이 중간에서 끊기고 반쪽 페이지(빈 검은 블록 + 푸터만)
 *    가 생긴다. 여백·머리글도 강제로 붙는다.
 *  - 그래서 화면과 같은 데이터로 A4(210×297mm) PDF를 처음부터 직접 그린다.
 *    페이지 나눔·여백·글자 크기를 우리가 정하므로 어느 기기에서나 결과가 같다.
 *
 *  - 글자는 벡터(Noto Serif KR 서브셋, OFL)로 박히고, 컷신은 인쇄 해상도로
 *    다시 그려 넣어 용량을 줄인다. 라이브러리(pdf-lib·fontkit)는 버튼을 누를 때만
 *    내려받는다(assets/vendor).
 *
 *  window.WolryeongPdf.build(opts) → Promise<Uint8Array>
 *  window.WolryeongPdf.save(opts)  → Promise<{name, size}>
 * ============================================================ */
(function (root) {
  'use strict';

  /* 日本語表示ヘルパー (ja.js) — 読み込み順に依存しないよう遅延参照し、
     未読み込み時は恒等フォールバックで落とさない。 */
  var JA_FALLBACK = (function () {
    var id = function (v) { return v; };
    return {
      el: id, tenGod: id, stem: id, branch: id, pillar: id, animal: id,
      unsung: id, strength: id, gyeok: id, pos: id, sinsal: id,
      monthName: id, kanji: id, t: id,
      relation: function (n) { return n; }
    };
  })();
  function jaApi() { return (root && root.WolryeongJA) || JA_FALLBACK; }
  var JA = {};
  ['el', 'tenGod', 'stem', 'branch', 'pillar', 'animal', 'unsung', 'strength',
   'gyeok', 'pos', 'sinsal', 'monthName', 'kanji', 't'].forEach(function (k) {
    JA[k] = function (v) { var a = jaApi(); return a[k] ? a[k](v) : v; };
  });
  JA.relation = function (n, t) { var a = jaApi(); return a.relation ? a.relation(n, t) : n; };

  /* 合・沖などの関係タイプ表示（内部キーは韓国語のまま） */
  var REL_TYPE_JA = {
    '천간합': '天干合', '천간충': '天干沖', '합': '合', '충': '沖', '형': '刑',
    '파': '破', '해': '害', '원진': '怨嗔', '삼합': '三合', '반합': '半合',
    '방합': '方合', '반방': '半方'
  };
  function relTypeJa(t) { return REL_TYPE_JA[t] || JA.t(t); }

  /* ja.js の神殺辞書にないもの */
  var SINSAL_EXTRA = { '백호대살': '白虎大殺', '원진살': '怨嗔殺' };
  function sinsalJa(n) { return SINSAL_EXTRA[n] || JA.sinsal(n); }

  /* 神殺の基準表記 '일간 갑' / '일지 자 기준' / '지지 관계' などを日本語化 */
  function baseJa(v) {
    return String(v == null ? '' : v).split(' · ').map(function (part) {
      if (part === '지지 관계') return '地支の関係';
      var w = part.split(' ');
      if (w.length >= 2) {
        var head = JA.pos(w[0]);
        var ch = /간$/.test(w[0]) ? JA.stem(w[1]) : JA.branch(w[1]);
        return head + ' ' + ch + (w[2] === '기준' ? ' 基準' : (w[2] ? ' ' + w[2] : ''));
      }
      return JA.t(part);
    }).join(' · ');
  }

  var PT = 25.4 / 72;      /* 1pt → mm */
  var MM = 72 / 25.4;      /* 1mm → pt */
  var PAGE = { w: 210, h: 297 };
  var PAD = { t: 18, r: 17, b: 16, l: 17 };
  var CW = PAGE.w - PAD.l - PAD.r;             /* 176mm 본문 폭 */
  var FOOT = 12;                              /* 아래 푸터 예약 높이(mm) */
  var BOTTOM = PAGE.h - PAD.b - FOOT;         /* 본문이 내려갈 수 있는 마지막 y */

  var C = {
    bg: [0.984, 0.961, 0.914],
    bgHi: [0.961, 0.929, 0.863],
    ink: [0.216, 0.192, 0.165],
    ink2: [0.361, 0.333, 0.275],
    body: [0.290, 0.263, 0.216],
    muted: [0.494, 0.459, 0.396],
    gold: [0.612, 0.447, 0.094],
    gold2: [0.851, 0.718, 0.357],
    card: [1.0, 0.992, 0.969],
    line: [0.85, 0.80, 0.70],
    jade: [0.122, 0.478, 0.361],
    red: [0.753, 0.322, 0.267]
  };

  var LIB = {
    pdf: 'assets/vendor/pdf-lib.min.js',
    fontkit: 'assets/vendor/fontkit.umd.min.js',
    reg: 'assets/fonts/NotoSerifJP-Regular.sub.otf',
    bold: 'assets/fonts/NotoSerifJP-Bold.sub.otf'
  };

  /* ---------- 작은 도구 ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function isFn(v) { return typeof v === 'function'; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('読み込めませんでした: ' + src)); };
      document.head.appendChild(s);
    });
  }

  function fetchBuf(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('ファイルを読み込めませんでした: ' + url);
      return r.arrayBuffer();
    });
  }

  function ensureLibs() {
    var jobs = [];
    if (!root.PDFLib) jobs.push(loadScript(LIB.pdf));
    if (!root.fontkit) jobs.push(loadScript(LIB.fontkit));
    return Promise.all(jobs);
  }

  /* 컷신을 인쇄 크기·해상도에 맞춰 다시 그려 JPEG로 (용량 절감 + 크롭 고정) */
  function imageJpeg(url, wmm, hmm, opt) {
    opt = opt || {};
    var dpi = opt.dpi || 168;
    var posY = opt.posY == null ? 0.32 : opt.posY;   /* object-position 세로 */
    var q = opt.quality || 0.82;
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var w = Math.round(wmm / 25.4 * dpi);
          var h = Math.round(hmm / 25.4 * dpi);
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          var cx = cv.getContext('2d');
          var sw = img.naturalWidth, sh = img.naturalHeight;
          var scale = Math.max(w / sw, h / sh);
          var dw = sw * scale, dh = sh * scale;
          var dx = (w - dw) / 2;
          var dy = (h - dh) * clamp(posY, 0, 1);
          cx.fillStyle = '#081012';
          cx.fillRect(0, 0, w, h);
          cx.drawImage(img, dx, dy, dw, dh);
          cv.toBlob(function (blob) {
            if (!blob) { resolve(null); return; }
            blob.arrayBuffer().then(function (b) { resolve(new Uint8Array(b)); });
          }, 'image/jpeg', q);
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      img.src = url;
    });
  }

  /* ---------- 조판 엔진 ---------- */
  function Book(ctx) {
    this.PDF = ctx.PDF;
    this.doc = ctx.doc;
    this.reg = ctx.reg;
    this.bold = ctx.bold;
    this.images = ctx.images || {};
    this.warn = ctx.warn || function () {};
    this.page = null;
    this.y = PAD.t;
    this.section = { no: '', label: '' };
    this.count = 0;
    this.first = true;
    this.checkFont = makeCharCheck(ctx);
    this.rgb = ctx.rgb;
  }

  function makeCharCheck(ctx) {
    var sets = [];
    try {
      var a = ctx.reg.getCharacterSet ? ctx.reg.getCharacterSet() : null;
      var b = ctx.bold.getCharacterSet ? ctx.bold.getCharacterSet() : null;
      sets = [a, b];
    } catch (e) { sets = [null, null]; }
    return function (text, which) {
      var set = sets[which === 'bold' ? 1 : 0];
      if (!set || !set.length) return text;
      var has = {};
      for (var i = 0; i < set.length; i++) has[set[i]] = 1;
      var out = '';
      for (var j = 0; j < text.length; j++) {
        var code = text.charCodeAt(j);
        if (code === 10 || code === 32) { out += text.charAt(j); continue; }
        out += has[code] ? text.charAt(j) : '';
      }
      return out;
    };
  }

  Book.prototype.col = function (arr, op) {
    var self = this;
    var c = this.rgb(arr[0], arr[1], arr[2]);
    return c;
  };

  Book.prototype.mmX = function (x) { return x * MM; };
  Book.prototype.mmY = function (yFromTop) { return (PAGE.h - yFromTop) * MM; };

  Book.prototype.newPage = function (opts) {
    opts = opts || {};
    var page = this.doc.addPage([PAGE.w * MM, PAGE.h * MM]);
    /* 배경 */
    page.drawRectangle({ x: 0, y: 0, width: PAGE.w * MM, height: PAGE.h * MM, color: this.rgb(C.bg[0], C.bg[1], C.bg[2]) });
    /* 위쪽 은은한 광 */
    var strips = 26, hh = 120 / strips;
    for (var i = 0; i < strips; i++) {
      var t = 1 - i / strips;
      var a = 0.05 * t * t;
      page.drawRectangle({
        x: 0, y: (PAGE.h - (i + 1) * hh) * MM, width: PAGE.w * MM, height: hh * MM,
        color: this.rgb(C.bgHi[0], C.bgHi[1], C.bgHi[2]), opacity: a
      });
    }
    /* 금색 얇은 테두리 (인쇄물 액자 느낌) */
    page.drawRectangle({
      x: 6 * MM, y: 6 * MM, width: (PAGE.w - 12) * MM, height: (PAGE.h - 12) * MM,
      borderColor: this.rgb(C.gold[0], C.gold[1], C.gold[2]), borderWidth: 0.5, opacity: 0, borderOpacity: 0.26
    });
    this.page = page;
    this.count++;
    this.y = PAD.t;
    if (!opts.cover) this.runhead(opts.cont ? this.section.no : (opts.no || ''), opts.cont ? (this.section.label + ' · 続き') : (opts.label || ''));
    return page;
  };

  Book.prototype.startSection = function (no, label) {
    this.section = { no: no, label: label };
    this.newPage({ no: no, label: label });
  };

  Book.prototype.continuePage = function () {
    this.newPage({ cont: true });
  };

  Book.prototype.ensure = function (h) {
    if (this.y + h > BOTTOM) this.continuePage();
  };

  /* 머리글 */
  Book.prototype.runhead = function (no, label) {
    var page = this.page;
    this.spaced('月霊四柱', PAD.l, this.y - 2.2, 9.6, 'bold', C.gold, 0.02, 0.55);
    var t1 = 'PRIVATE WEALTH EDITION';
    this.spaced(t1, PAD.l + 17, this.y - 2.0, 6.4, 'reg', C.gold, 0.05, 0.6);
    if (no && label) {
      var t2 = no + ' — ' + label;
      var w = this.width(t2, 6.8, 'reg');
      this.text(t2, PAGE.w - PAD.r - w, this.y - 1.8, 6.8, 'reg', C.gold, 0.78);
    }
    page.drawLine({
      start: { x: PAD.l * MM, y: this.mmY(this.y + 2.4) },
      end: { x: (PAGE.w - PAD.r) * MM, y: this.mmY(this.y + 2.4) },
      thickness: 0.45, color: this.rgb(C.gold[0], C.gold[1], C.gold[2]), opacity: 0.35
    });
    this.y += 9.5;
  };

  Book.prototype.width = function (text, size, which) {
    var f = which === 'bold' ? this.bold : this.reg;
    try { return f.widthOfTextAtSize(text, size) / MM; } catch (e) { return text.length * size * PT * 0.95; }
  };
  Book.prototype.height = function (size) {
    var f = this.reg;
    try { return f.heightAtSize(size) / MM; } catch (e) { return size * PT * 1.2; }
  };

  Book.prototype.text = function (text, x, yTop, size, which, col, opacity) {
    text = this.checkFont(String(text == null ? '' : text), which);
    if (!text) return;
    this.page.drawText(text, {
      x: x * MM, y: this.mmY(yTop + size * PT * preBaseline(which)),
      size: size, font: which === 'bold' ? this.bold : this.reg,
      color: this.rgb(col[0], col[1], col[2]),
      opacity: opacity == null ? 1 : opacity
    });
  };

  /* 자간 있는 작은 라벨 */
  Book.prototype.spaced = function (text, x, yTop, size, which, col, tracking, opacity) {
    text = this.checkFont(String(text || ''), which);
    if (!text) return;
    var f = which === 'bold' ? this.bold : this.reg;
    var cx = x;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      this.page.drawText(ch, {
        x: cx * MM, y: this.mmY(yTop + size * PT * preBaseline(which)),
        size: size, font: f, color: this.rgb(col[0], col[1], col[2]),
        opacity: opacity == null ? 1 : opacity
      });
      var wpt;
      try { wpt = f.widthOfTextAtSize(ch, size); } catch (e) { wpt = size * 0.95; }
      cx += wpt / MM + (tracking || 0) * size * PT;
    }
    return cx;
  };

  function preBaseline(which) { return which === 'bold' ? 0.80 : 0.80; }

  /* 문단 — 줄바꿈해서 그리고 다음 y 반환 */
  Book.prototype.para = function (text, opt) {
    opt = opt || {};
    var size = opt.size || 10;
    var which = opt.font || 'reg';
    var col = opt.color || C.body;
    var lh = (opt.lh || 1.62) * size * PT;         /* mm */
    var x = opt.x == null ? PAD.l : opt.x;
    var w = opt.w == null ? CW : opt.w;
    var opacity = opt.opacity == null ? 1 : opt.opacity;
    var lines = this.wrap(text, size, which, w);
    var i;
    if (opt.keep) this.ensure(lines.length * lh + (opt.gap || 0));
    for (i = 0; i < lines.length; i++) {
      if (this.y + lh > BOTTOM) {
        this.continuePage();
        if (opt.hangFirst === false) { /* 다음 페이지 첫 줄 들여쓰기 없음 */ }
      }
      this.text(lines[i], x, this.y, size, which, col, opacity);
      this.y += lh;
    }
    if (opt.gap) this.y += opt.gap;
    return this.y;
  };

  Book.prototype.wrap = function (text, size, which, maxW) {
    var f = which === 'bold' ? this.bold : this.reg;
    var s = String(text == null ? '' : text).replace(/\s+/g, ' ').replace(/^\s|\s$/g, '');
    s = this.checkFont(s, which);
    var lines = [], line = '';
    var parts = s.split(/(\s+)/);
    function wpx(t) {
      try { return f.widthOfTextAtSize(t, size) / MM; } catch (e) { return t.length * size * PT; }
    }
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (!line) continue;
        if (wpx(line + ' ') <= maxW) line += ' ';
        else { lines.push(line); line = ''; }
        continue;
      }
      var chars = part.split('');
      var word = '';
      for (var j = 0; j < chars.length; j++) {
        var ch = chars[j];
        if (wpx(line + word + ch) > maxW && (line.length || word.length)) {
          lines.push((line + word).replace(/\s+$/, ''));
          line = ''; word = '';
        }
        word += ch;
      }
      line += word;
    }
    if (line) lines.push(line.replace(/\s+$/, ''));
    /* 문장부호만 다음 줄로 떨어지면 앞 줄 끝에 붙여 준다(살짝 넘침 허용) */
    var PUNCT = '.,·)]}〉》」』”’…!?、。・！？';
    for (var q = 1; q < lines.length; q++) {
      var cur = lines[q];
      if (cur && PUNCT.indexOf(cur.charAt(0)) >= 0 && lines[q - 1]) {
        lines[q - 1] += cur.charAt(0);
        lines[q] = cur.slice(1);
        if (!lines[q]) { lines.splice(q, 1); q--; }
      }
    }
    return lines.length ? lines : [''];
  };

  Book.prototype.measure = function (text, opt) {
    opt = opt || {};
    var size = opt.size || 10;
    var lh = (opt.lh || 1.62) * size * PT;
    return this.wrap(text, size, opt.font || 'reg', opt.w == null ? CW : opt.w).length * lh;
  };

  /* 둥근 사각형 경로 (y는 위에서부터) */
  Book.prototype.roundRect = function (x, yTop, w, h, r) {
    /* pdf-lib drawSvgPath 는 SVG 좌표계(위에서 아래로) + pt 단위로 해석한다 */
    var t = yTop * MM, b = (yTop + h) * MM, l = x * MM, rt = (x + w) * MM;
    r = r * MM;
    r = Math.min(r, w / 2, h / 2);
    return [
      'M ' + (l + r) + ' ' + t,
      'L ' + (rt - r) + ' ' + t,
      'Q ' + rt + ' ' + t + ' ' + rt + ' ' + (t - r),
      'L ' + rt + ' ' + (b + r),
      'Q ' + rt + ' ' + b + ' ' + (rt - r) + ' ' + b,
      'L ' + (l + r) + ' ' + b,
      'Q ' + l + ' ' + b + ' ' + l + ' ' + (b + r),
      'L ' + l + ' ' + (t - r),
      'Q ' + l + ' ' + t + ' ' + (l + r) + ' ' + t,
      'Z'
    ].join(' ');
  };

  Book.prototype.cardBox = function (x, yTop, w, h, opt) {
    opt = opt || {};
    var c = opt.color || C.line;
    this.page.drawRectangle({
      x: x * MM, y: this.mmY(yTop + h), width: w * MM, height: h * MM,
      borderColor: this.rgb(c[0], c[1], c[2]), borderWidth: opt.bw || 0.5,
      color: this.rgb(C.card[0], C.card[1], C.card[2]), opacity: opt.fill == null ? 0.55 : opt.fill,
      borderOpacity: opt.borderOpacity == null ? 1 : opt.borderOpacity
    });
  };

  Book.prototype.hair = function (yTop, x1, x2, opacity, col) {
    var c = col || C.line;
    this.page.drawLine({
      start: { x: (x1 == null ? PAD.l : x1) * MM, y: this.mmY(yTop) },
      end: { x: (x2 == null ? PAGE.w - PAD.r : x2) * MM, y: this.mmY(yTop) },
      thickness: 0.45, color: this.rgb(c[0], c[1], c[2]), opacity: opacity == null ? 0.6 : opacity
    });
  };

  /* ---------- 블록 ---------- */
  Book.prototype.h2 = function (no, title) {
    this.ensure(20);
    var size = 17;
    this.text(no, PAD.l, this.y, 9, 'bold', C.gold, 0.95);
    var nw = this.width(no, 9, 'bold');
    this.text(title, PAD.l + nw + 4, this.y - 0.6, size, 'bold', C.ink);
    this.y += size * PT * 1.28;
    this.hair(this.y + 1.5, PAD.l, PAGE.w - PAD.r, 0.55, C.gold);
    this.y += 6.4;
  };

  Book.prototype.lead = function (text) {
    this.para(text, { size: 11, lh: 1.62, color: C.ink2, gap: 3.4, keep: true });
  };

  Book.prototype.note = function (text) {
    this.para(text, { size: 8.4, lh: 1.58, color: C.muted, gap: 2.6 });
  };

  Book.prototype.kv = function (items, opt) {
    opt = opt || {};
    var lw = opt.labelW || 30;
    var gap = 3.2;
    var size = opt.size || 9.6;
    var lh = opt.lh || 1.58;
    var rowPad = opt.rowPad == null ? 2.4 : opt.rowPad;
    var x0 = opt.x == null ? PAD.l : opt.x;
    var wAll = (opt.w == null ? PAGE.w - PAD.r : opt.w) - x0;
    items.forEach(function (it) {
      var lines = this.wrap(it.v, size, 'reg', wAll - lw - gap);
      var h = Math.max(lines.length * size * PT * lh, 5.6) + rowPad;
      this.ensure(h);
      this.text(it.k, x0, this.y + 0.4, opt.labelSize || 8.6, 'bold', opt.labelColor || C.gold, 0.95);
      var yy = this.y;
      lines.forEach(function (ln) {
        this.text(ln, x0 + lw, yy, size, 'reg', C.body);
        yy += size * PT * lh;
      }, this);
      this.y += h;
      this.hair(this.y - 1.5, x0, PAGE.w - PAD.r, 0.35);
    }, this);
    this.y += 2.2;
  };

  /* 카드 묶음 (기본 2단) */
  Book.prototype.cards = function (items, opt) {
    opt = opt || {};
    var cols = opt.cols || 2;
    var gap = opt.gap == null ? 4.6 : opt.gap;
    var cw = (CW - gap * (cols - 1)) / cols;
    var padX = 4.2, padY = 3.8;
    var titleSize = opt.titleSize || 10.2;
    var bodySize = opt.bodySize || 9.1;
    var self = this;
    var i = 0;
    while (i < items.length) {
      var row = items.slice(i, i + cols);
      var heights = row.map(function (it) {
        var tLines = it.title ? self.wrap(it.title, titleSize, 'bold', cw - padX * 2 - (it.mark ? 7.2 : 0)).length : 0;
        var tH = tLines * titleSize * PT * 1.3;
        var bH = it.body ? self.wrap(it.body, bodySize, 'reg', cw - padX * 2).length * bodySize * PT * 1.62 : 0;
        var extras = 0;
        (it.rows || []).forEach(function (r) {
          extras += self.wrap(r.k, 8.2, 'bold', cw - padX * 2).length * 8.2 * PT * 1.4
            + self.wrap(r.v, 8.8, 'reg', cw - padX * 2).length * 8.8 * PT * 1.56 + 1.8;
        });
        return padY * 2 + tH + bH + extras + (it.kicker ? 4 : 0);
      });
      var rowH = Math.max.apply(null, heights);
      if (this.y + rowH > BOTTOM && rowH > BOTTOM - PAD.t) rowH = BOTTOM - this.y;
      this.ensure(rowH + (opt.gapY == null ? 3.4 : opt.gapY));
      var rowTop = this.y;
      var x = PAD.l;
      for (var k = 0; k < row.length; k++) {
        var it = row[k];
        this.cardBox(x, rowTop, cw, rowH, { color: it.tone === 'red' ? C.red : it.tone === 'jade' ? C.jade : C.line });
        var yy = rowTop + padY;
        if (it.kicker) {
          this.text(it.kicker, x + padX, yy, 7.2, 'reg', C.gold, 0.85);
          yy += 4;
        }
        if (it.title) {
          var tl = this.wrap(it.title, titleSize, 'bold', cw - padX * 2 - (it.mark ? 6.5 : 0));
          tl.forEach(function (ln, n) {
            if (n === 0 && it.mark) {
              this.markBox(x + padX, yy - 0.9, it.mark);
              this.text(ln, x + padX + 7.2, yy, titleSize, 'bold', C.ink);
            } else {
              this.text(ln, x + padX + (it.mark ? 7.2 : 0), yy, titleSize, 'bold', C.ink);
            }
            yy += titleSize * PT * 1.3;
          }, this);
        }
        if (it.body) {
          yy = this.para(it.body, { x: x + padX, w: cw - padX * 2, size: bodySize, lh: 1.62, color: C.body, y0: yy });
        }
        (it.rows || []).forEach(function (r) {
          var kl = this.wrap(r.k, 8.2, 'bold', cw - padX * 2);
          kl.forEach(function (ln) {
            this.text(ln, x + padX, yy, 8.2, 'bold', it.tone === 'red' ? C.red : C.gold, 0.95);
            yy += 8.2 * PT * 1.4;
          }, this);
          var lines = this.wrap(r.v, 8.8, 'reg', cw - padX * 2);
          lines.forEach(function (ln) {
            this.text(ln, x + padX, yy, 8.8, 'reg', C.body);
            yy += 8.8 * PT * 1.56;
          }, this);
          yy += 1.8;
        }, this);
        x += cw + gap;
      }
      this.y = rowTop + rowH + (opt.gapY == null ? 3.4 : opt.gapY);
      i += cols;
    }
  };

  Book.prototype.markBox = function (x, yTop, ch) {
    this.page.drawRectangle({
      x: x * MM, y: this.mmY(yTop + 5.6), width: 5.6 * MM, height: 5.6 * MM,
      color: this.rgb(0.16, 0.38, 0.33)
    });
    this.text(ch, x + 1.35, yTop + 1.1, 8, 'bold', C.gold2);
  };

  Book.prototype.pull = function (text, cite) {
    var size = 12.2;
    var w = CW - 12;
    var lines = this.wrap(text, size, 'bold', w);
    var h = lines.length * size * PT * 1.55 + 9;
    this.ensure(h + 4);
    var y0 = this.y;
    this.page.drawRectangle({
      x: PAD.l * MM, y: this.mmY(y0 + h), width: CW * MM, height: h * MM,
      color: this.rgb(0.22, 0.17, 0.06), opacity: 0.55
    });
    this.page.drawRectangle({
      x: PAD.l * MM, y: this.mmY(y0 + h), width: 1.1 * MM, height: h * MM,
      color: this.rgb(0.769, 0.608, 0.231)
    });
    var yy = y0 + 4.6;
    lines.forEach(function (ln) {
      this.text(ln, PAD.l + 6, yy, size, 'bold', C.ink);
      yy += size * PT * 1.55;
    }, this);
    if (cite) {
      this.text(cite, PAD.l + 6, yy + 0.6, 7, 'reg', C.gold, 0.9);
      yy += 5;
    }
    this.y = y0 + h + 4.5;
  };

  Book.prototype.box = function (rows, opt) {
    opt = opt || {};
    var padX = 4.4, padY = 3.6;
    var self = this;
    var lw = 0;
    rows.forEach(function (r) {
      if (!r.k) return;
      var w = self.width(r.k, 8.4, 'bold') + 3.4;
      if (w > lw) lw = w;
    });
    lw = Math.min(lw, 28);
    var size = 9.4;
    var total = padY * 2;
    var prepared = rows.map(function (r) {
      var lines = self.wrap(r.v, size, 'reg', CW - padX * 2 - (r.k ? lw : 0));
      var h = Math.max(1, lines.length) * size * PT * 1.56;
      total += h + 1.6;
      return { r: r, lines: lines, h: h };
    });
    this.ensure(total + 4);
    var y0 = this.y;
    this.cardBox(PAD.l, y0, CW, total, { fill: 0.7 });
    var yy = y0 + padY;
    prepared.forEach(function (p) {
      if (p.r.k) this.text(p.r.k, PAD.l + padX, yy, 8.4, 'bold', opt.labelColor || C.jade, 0.95);
      p.lines.forEach(function (ln) {
        this.text(ln, PAD.l + padX + (p.r.k ? lw : 0), yy, size, 'reg', C.body);
        yy += size * PT * 1.56;
      }, this);
      yy += 1.6;
    }, this);
    this.y = y0 + total + 4.5;
  };

  /* 표 */
  Book.prototype.table = function (head, rows, widths, opt) {
    opt = opt || {};
    var size = opt.size || 9;
    var x0 = PAD.l;
    var y0 = this.y;
    this.ensure(10);
    /* 머리행 */
    var x = x0;
    head.forEach(function (h, i) {
      this.text(h, x, this.y, 7.6, 'bold', C.gold, 0.9);
      x += widths[i];
    }, this);
    this.y += 5.6;
    this.hair(this.y - 1.2, PAD.l, PAGE.w - PAD.r, 0.55, C.gold);
    this.y += 1.2;
    rows.forEach(function (row) {
      var cells = row.map(this.wrap.bind(this));
      var lines = row.map(function (txt, i) { return this.wrap(txt, size, 'reg', widths[i] - 2.5); }, this);
      var maxL = Math.max.apply(null, lines.map(function (l) { return l.length; }));
      var h = maxL * size * PT * (opt.lh || 1.55) + (opt.rowPad == null ? 2.6 : opt.rowPad);
      if (this.y + h > BOTTOM) {
        this.continuePage();
        var xx = x0;
        head.forEach(function (hh, i) { this.text(hh, xx, this.y, 7.6, 'bold', C.gold, 0.9); xx += widths[i]; }, this);
        this.y += 5.6;
        this.hair(this.y - 1.2, PAD.l, PAGE.w - PAD.r, 0.55, C.gold);
        this.y += 1.2;
      }
      var cx = x0;
      lines.forEach(function (ls, i) {
        var col = (opt.cellColor && opt.cellColor[row[i], i]) || C.body;
        ls.forEach(function (ln, n) {
          this.text(ln, cx, this.y + n * size * PT * (opt.lh || 1.55), size, i === 0 ? 'bold' : 'reg', i === 0 ? C.ink : C.body);
        }, this);
        cx += widths[i];
      }, this);
      this.y += h;
      this.hair(this.y - 1.4, PAD.l, PAGE.w - PAD.r, 0.32);
    }, this);
    this.y += 2.4;
  };

  Book.prototype.measureTable = function (head, rows, widths, opt) {
    opt = opt || {};
    var size = opt.size || 9;
    var h = 5.6 + 1.2;
    rows.forEach(function (row) {
      var lines = row.map(function (txt, i) {
        return this.wrap(txt, size, 'reg', widths[i] - 2.5).length;
      }, this);
      h += Math.max.apply(null, lines) * size * PT * (opt.lh || 1.55) + (opt.rowPad == null ? 2.6 : opt.rowPad);
    }, this);
    return h + 2.4;
  };

  Book.prototype.measureCards = function (items, opt) {
    opt = opt || {};
    var cols = opt.cols || 2;
    var gapY = opt.gapY == null ? 3.4 : opt.gapY;
    var cw = (CW - (opt.gap == null ? 4.6 : opt.gap) * (cols - 1)) / cols;
    var padX = 4.2, padY = 3.8;
    var titleSize = opt.titleSize || 10.2;
    var bodySize = opt.bodySize || 9.1;
    var total = 0;
    for (var i = 0; i < items.length; i += cols) {
      var row = items.slice(i, i + cols);
      var rowH = 0;
      row.forEach(function (it) {
        var tLines = it.title ? this.wrap(it.title, titleSize, 'bold', cw - padX * 2 - (it.mark ? 7.2 : 0)).length : 0;
        var h = padY * 2 + tLines * titleSize * PT * 1.3 +
          (it.body ? this.wrap(it.body, bodySize, 'reg', cw - padX * 2).length * bodySize * PT * 1.62 : 0) +
          (it.kicker ? 4 : 0);
        (it.rows || []).forEach(function (r) {
          h += this.wrap(r.k, 8.2, 'bold', cw - padX * 2).length * 8.2 * PT * 1.4 +
            this.wrap(r.v, 8.8, 'reg', cw - padX * 2).length * 8.8 * PT * 1.56 + 1.8;
        }, this);
        if (h > rowH) rowH = h;
      }, this);
      total += rowH + gapY;
    }
    return total;
  };

  /* 컷 배너 */
  Book.prototype.banner = function (key, caption, opt) {
    opt = opt || {};
    var h = opt.h || 58;
    var img = this.images[key];
    this.ensure(h + 10);
    if (img) {
      this.page.drawImage(img, {
        x: PAD.l * MM, y: this.mmY(this.y + h), width: CW * MM, height: h * MM
      });
      this.page.drawRectangle({
        x: PAD.l * MM, y: this.mmY(this.y + h), width: CW * MM, height: h * MM,
        borderColor: this.rgb(C.gold[0], C.gold[1], C.gold[2]), borderWidth: 0.5, borderOpacity: 0.4, opacity: 0
      });
    }
    this.y += h + 2.6;
    if (caption) {
      this.text(caption, PAD.l, this.y, 7.4, 'reg', C.gold, 0.85);
      this.y += 5.4;
    }
  };

  /* 명식표 */
  Book.prototype.chart = function (core, rep) {
    var p = core.pillarName;
    var cols = [];
    if (p.hour) cols.push({ key: 'hour', label: '時柱', palace: '晩年・子ども' });
    cols.push({ key: 'day', label: '日柱', palace: '自分・配偶者' });
    cols.push({ key: 'month', label: '月柱', palace: '親・社会' });
    cols.push({ key: 'year', label: '年柱', palace: '祖先・幼少期' });
    var h = 56;
    this.ensure(h + 6);
    var w = CW / cols.length;
    var y0 = this.y;
    this.cardBox(PAD.l, y0, CW, h, { fill: 0.45 });
    cols.forEach(function (c, i) {
      var pl = p[c.key];
      var x = PAD.l + w * i;
      if (i > 0) {
        this.page.drawLine({
          start: { x: x * MM, y: this.mmY(y0 + 4) }, end: { x: x * MM, y: this.mmY(y0 + h - 4) },
          thickness: 0.4, color: this.rgb(C.line[0], C.line[1], C.line[2]), opacity: 0.9
        });
      }
      var cx = x + w / 2;
      var t = c.label;
      this.text(t, cx - this.width(t, 8, 'bold') / 2, y0 + 4.4, 8, 'bold', C.gold, 0.95);
      var t2 = c.palace;
      this.text(t2, cx - this.width(t2, 6.6, 'reg') / 2, y0 + 8.6, 6.6, 'reg', C.muted);
      var ss = pl.sipsungGan === '일간' ? '自分' : JA.tenGod(pl.sipsungGan);
      this.text(ss, cx - this.width(ss, 7.6, 'reg') / 2, y0 + 13, 7.6, 'reg', C.body);
      this.text(JA.kanji(pl.ganHan), cx - this.width(JA.kanji(pl.ganHan), 22, 'bold') / 2, y0 + 17.5, 22, 'bold', C.ink);
      this.text(JA.kanji(pl.jiHan), cx - this.width(JA.kanji(pl.jiHan), 22, 'bold') / 2, y0 + 29.5, 22, 'bold', C.ink);
      var ssj = JA.tenGod(pl.sipsungJi);
      this.text(ssj, cx - this.width(ssj, 7.6, 'reg') / 2, y0 + 42, 7.6, 'reg', C.body);
      var el = JA.el(pl.elGan) + ' · ' + JA.el(pl.elJi);
      this.text(el, cx - this.width(el, 6.8, 'reg') / 2, y0 + 46.6, 6.8, 'reg', C.gold, 0.85);
      if (c.key === 'day') {
        this.page.drawRectangle({
          x: x * MM, y: this.mmY(y0 + h - 0.5), width: w * MM, height: 0.9 * MM,
          color: this.rgb(C.jade[0], C.jade[1], C.jade[2]), opacity: 0.75
        });
      }
    }, this);
    this.y += h + 4;
  };

  /* 오행 칩 한 줄 */
  Book.prototype.chips = function (items, opt) {
    opt = opt || {};
    var size = opt.size || 8;
    var gap = 2.2;
    var x = PAD.l, rowH = 6.2;
    this.ensure(rowH + 2);
    items.forEach(function (it) {
      var label = it.t + (it.n != null ? ' ' + it.n : '');
      var w = this.width(label, size, 'reg') + 5;
      if (x + w > PAGE.w - PAD.r) { x = PAD.l; this.y += rowH; this.ensure(rowH); }
      this.cardBox(x, this.y, w, 5.4, { color: it.on ? C.gold : C.line, fill: 0.3 });
      this.text(label, x + 2.5, this.y + 1.1, size, 'reg', it.on ? C.ink : C.muted, it.on ? 1 : 0.75);
      x += w + gap;
    }, this);
    this.y += rowH + 1.4;
  };

  /* 대운 스트립 */
  Book.prototype.strip = function (list, currentIndex) {
    var n = list.length;
    var gap = 1.6;
    var w = (CW - gap * (n - 1)) / n;
    var h = 21;
    this.ensure(h + 4);
    var y0 = this.y;
    list.forEach(function (d, i) {
      var x = PAD.l + (w + gap) * i;
      var now = i === currentIndex;
      this.cardBox(x, y0, w, h, { color: now ? C.gold : C.line, bw: now ? 0.9 : 0.4, fill: now ? 0.9 : 0.35 });
      var cx = x + w / 2;
      function mid(t, y, size, which, col, op) {
        this.text(t, cx - this.width(t, size, which) / 2, y, size, which, col, op);
      }
      mid.call(this, String(d.startAge) + '–' + String(d.endAge), y0 + 2.2, 6.4, 'reg', C.muted, 0.9);
      mid.call(this, JA.pillar(d.label), y0 + 5.6, 11, 'bold', C.ink);
      mid.call(this, JA.tenGod(d.ganSS) + '·' + JA.tenGod(d.jiSS), y0 + 12.4, 6.2, 'reg', C.gold, 0.85);
      mid.call(this, String(d.startYear), y0 + 16.2, 6.2, 'reg', C.muted, 0.75);
    }, this);
    this.y += h + 3;
  };

  /* 표지 */
  Book.prototype.cover = function (core, rep, coverQuote, tellerName) {
    this.newPage({ cover: true });
    var y = PAD.t + 2;
    this.spaced('月霊四柱', PAD.l, y, 24, 'bold', C.ink, 0.02);
    this.spaced('PRIVATE WEALTH EDITION', PAD.l + 40, y + 1.2, 7, 'reg', C.gold, 0.05, 0.85);
    var issue = 'VOL. 01 · 丁未 2027';
    this.text(issue, PAGE.w - PAD.r - this.width(issue, 7, 'reg'), y + 1.2, 7, 'reg', C.muted, 0.85);
    y += 16;
    this.text('韓国発・お金に強い四柱推命 — お金・仕事・契約・不動産 2027年保存版レポート', PAD.l, y, 8, 'reg', C.gold, 0.95);
    y += 8;
    this.text('稼いでも稼いでも', PAD.l, y, 30, 'bold', C.ink);
    y += 13.2;
    this.text('通帳が空になる理由', PAD.l, y, 30, 'bold', C.ink);
    /* 밑줄 하이라이트 */
    var tw = this.width('通帳が空になる理由', 30, 'bold');
    this.page.drawRectangle({
      x: PAD.l * MM, y: this.mmY(y + 12.4), width: tw * MM, height: 4.2 * MM,
      color: this.rgb(0.80, 0.66, 0.30), opacity: 0.35
    });
    y += 17.5;
    var p = core.pillarName.day;
    var gtxt = core.input.gender === 'm' ? '男性' : '女性';
    var deck = JA.pillar(p.name) + '日柱 · ' + rep.dayMaster.name + ' · ' + gtxt + ' · ' + dateStr(core);
    this.text(deck, PAD.l, y, 9.6, 'reg', C.ink2, 0.9);
    y += 7.5;

    var img = this.images.cover;
    var ih = 136;
    if (img) {
      this.page.drawImage(img, { x: PAD.l * MM, y: this.mmY(y + ih), width: CW * MM, height: ih * MM });
      this.page.drawRectangle({
        x: PAD.l * MM, y: this.mmY(y + ih), width: CW * MM, height: ih * MM,
        borderColor: this.rgb(C.gold[0], C.gold[1], C.gold[2]), borderWidth: 0.6, borderOpacity: 0.45, opacity: 0
      });
      this.text('CUT 00 · 2027年、お金の流れを読む占い師', PAD.l, y + ih + 2.4, 7.2, 'reg', C.gold, 0.8);
      y += ih + 8;
    } else { y += 6; }

    /* 인용 */
    var qlines = this.wrap(coverQuote, 13, 'bold', CW - 8);
    var qh = qlines.length * 13 * PT * 1.6;
    this.page.drawRectangle({
      x: PAD.l * MM, y: this.mmY(y + qh + 6), width: 1.2 * MM, height: qh + 6,
      color: this.rgb(0.769, 0.608, 0.231)
    });
    var yy = y + 2;
    qlines.forEach(function (ln) {
      this.text(ln, PAD.l + 5, yy, 13, 'bold', C.ink);
      yy += 13 * PT * 1.6;
    }, this);
    this.text(tellerName + ' · 月霊四柱', PAD.l + 5, yy + 1.4, 7.2, 'reg', C.gold, 0.9);
    this.y = yy + 8;
    /* 표지 하단 */
    var fy = PAGE.h - PAD.b - 4;
    this.hair(fy - 2.6, PAD.l, PAGE.w - PAD.r, 0.4);
    this.text('wolryeong-saju.vercel.app/ja', PAD.l, fy, 7, 'reg', C.muted, 0.9);
    var note = '参考・娯楽用コンテンツ';
    this.text(note, PAGE.w - PAD.r - this.width(note, 7, 'reg'), fy, 7, 'reg', C.muted, 0.9);
  };

  Book.prototype.finish = function (opt) {
    opt = opt || {};
    var pages = this.doc.getPages();
    var self = this;
    pages.forEach(function (pg, i) {
      if (i === 0) return;
      var no = pad2(i + 1);
      pg.drawLine({
        start: { x: PAD.l * MM, y: (PAD.b + 6.4) * MM },
        end: { x: (PAGE.w - PAD.r) * MM, y: (PAD.b + 6.4) * MM },
        thickness: 0.45, color: self.rgb(C.gold[0], C.gold[1], C.gold[2]), opacity: 0.4
      });
      pg.drawText('— ' + no + ' —', {
        x: (PAGE.w - PAD.r - 16) * MM, y: (PAD.b + 2.2) * MM, size: 7.6,
        font: self.reg, color: self.rgb(C.gold[0], C.gold[1], C.gold[2]), opacity: 0.85
      });
      pg.drawText('月霊四柱 · 2027 お金・仕事・契約・不動産の四柱推命 · wolryeong-saju.vercel.app/ja', {
        x: PAD.l * MM, y: (PAD.b + 2.2) * MM, size: 6.6,
        font: self.reg, color: self.rgb(C.muted[0], C.muted[1], C.muted[2]), opacity: 0.9
      });
    });
  };

  function dateStr(core) {
    var i = core.input;
    var s = i.year + '.' + pad2(i.month) + '.' + pad2(i.day);
    s += i.timeUnknown ? ' · 時刻不明' : ' ' + pad2(i.hour) + ':' + pad2(i.minute);
    return s;
  }

  /* ---------- 본문 조립 ---------- */
  function buildBody(book, opts) {
    var rep = opts.rep, core = opts.core, cn = opts.concern, cal = opts.cal;
    var Cuts = root.WolryeongCuts || null;
    var gender = (core.input && core.input.gender) === 'm' ? 'm' : 'f';
    function line(fn) {
      if (!Cuts || !Cuts[fn]) return '';
      try { return Cuts[fn](rep, gender); } catch (e) { return ''; }
    }
    function teller() {
      if (Cuts) return Cuts.tellerOf(gender);
      return { name: 'ヤンドサ' };
    }
    var t = teller();
    function cutCap(key, fallback) {
      try {
        var c = Cuts && Cuts.cutOf(key);
        if (c && c.no && c.label) return c.no + ' · ' + c.label;
      } catch (e) {}
      return fallback || '';
    }

    /* --- 표지 --- */
    var coverQuote = '';
    try { coverQuote = Cuts ? Cuts.coverQuote(rep, gender) : ''; } catch (e) { coverQuote = ''; }
    book.cover(core, rep, coverQuote, t.name);

    /* --- 01 명식 --- */
    book.startSection('01', '命式');
    book.h2('01', '命式表 — 八つの文字');
    book.lead('生まれ持った八つの文字の中で、どの気が強く、どの気が足りないのか。お金が入る通り道と、漏れる穴はここで分かれます。');
    book.chart(core, rep);
    book.para('上下の小さな文字は、自分（日干）を基準に見たその文字の気の名前（通変星）です。' +
      (core.pillarName.hour ? '' : '出生時刻が分からないため、時柱を除いた六つの文字で計算しました。'),
      { size: 8.4, lh: 1.58, color: C.muted, gap: 3 });
    book.chips(rep.elements.map(function (e) {
      return { t: JA.el(e.el) + ' ' + e.count + '個 · ' + e.pct + '%', on: e.pct >= 20 };
    }), { size: 8 });
    var st = rep.strength, ys = rep.yongsin;
    book.box([
      { k: '自分の力', v: JA.strength(st.label) + ' · 自分を支える力 ' + st.ratio + '%' },
      { k: '用神', v: JA.el(ys.yongEl) + ' · 一番力になる気 — 方位 ' + ys.rx.dir + ' · 色 ' + ys.rx.color },
      { k: '忌神', v: JA.el(ys.giEl) + ' · 減らすとよい気' },
      { k: '2027', v: rep.y2027.gan + '·' + rep.y2027.ji + ' — ' + rep.y2027.title }
    ], { labelColor: C.gold });

    book.y += 2;
    book.para(st.body, { size: 10, lh: 1.66, color: C.body, gap: 4 });
    book.para('用神 — ' + JA.el(ys.yongEl) + '。' + ys.reason, { size: 10, lh: 1.66, color: C.body, gap: 4 });
    book.para('2027年 丁未 — ' + rep.y2027.title + '。' + rep.y2027.body, { size: 10, lh: 1.66, color: C.body, gap: 4 });
    book.para('生まれ持った気質 — ' + rep.ilju.title + '。' + rep.ilju.body, { size: 10, lh: 1.66, color: C.body, gap: 3 });

    /* --- 02 격국 --- */
    var wg = rep.wonguk || {};
    var gk = wg.gyeok;
    if (gk) {
      book.startSection('02', '性格の骨格');
      book.h2('02', '性格の骨格 — 格局と核になる構造');
      book.lead(gk.head);
      var gh = book.measure(gk.body, { size: 10, lh: 1.66, w: CW - 10 }) + 16;
      book.ensure(gh);
      var y0 = book.y;
      book.cardBox(PAD.l, y0, CW, gh, { color: C.gold, fill: 0.5, bw: 0.6 });
      book.text(JA.gyeok(gk.name), PAD.l + 5, y0 + 3.4, 13, 'bold', C.ink);
      book.text(JA.tenGod(gk.ss) + ' · 月支の中心の気', PAD.l + 5, y0 + 9.6, 7.2, 'reg', C.gold, 0.9);
      book.y = y0 + 13.4;
      book.para(gk.body, { x: PAD.l + 5, w: CW - 10, size: 10, lh: 1.66, color: C.body });
      book.y = y0 + gh + 5;

      if (wg.patterns && wg.patterns.length) {
        book.para('命式の核になる構造', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.6 });
        book.kv(wg.patterns.map(function (pt) { return { k: pt.name, v: pt.head }; }), { labelW: 22 });
      }
      /* 십성 분포 */
      var ssMap = (rep.sipsung && rep.sipsung.map) || {};
      var ssKeys = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
      book.para('通変星の分布 — 自分を基準に数えた八つの文字', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.6 });
      book.chips(ssKeys.map(function (k) { return { t: JA.tenGod(k) + ' ' + (ssMap[k] || 0), on: !!ssMap[k] }; }), { size: 8.2 });
      book.note('数が多い気は繰り返し使うやり方、0の気はこの命式で空いている場所です。');

      if (wg.outer && wg.inner) {
        book.cards([
          {
            kicker: '表', title: wg.outer.head.replace(/^[^—]*— /, ''),
            body: wg.outer.body
          },
          {
            kicker: '裏', title: wg.inner.head.replace(/^[^—]*— /, ''),
            body: wg.inner.body
          }
        ], { bodySize: 9.1 });
      }
      book.bottomBanner('structure', cutCap('structure', 'CUT 05 · 性格の骨格'));
    }

    /* --- 03 4대 궁 --- */
    var palaces = (rep.wonguk || {}).palaces || [];
    if (palaces.length) {
      book.startSection('03', '人生の四つの区間');
      book.h2('03', '人生の四つの区間 — 年柱・月柱・日柱・時柱');
      book.lead('幼少期の根、青年期の社会、中年の自分・配偶者、晩年の実り — 四つの柱が順に開きます。');
      var rows = (rep.wonguk.rows || []);
      palaces.forEach(function (pl) {
        var row = rows.filter(function (r) { return r.key === pl.key; })[0];
        var gm = row && row.gongmang ? ' · 空亡' : '';
        var bodyLines = book.wrap(pl.body, 10, 'reg', CW);
        var headH = 5.6;
        var need = headH + 4.6 + bodyLines.length * 10 * PT * 1.62 + 6;
        book.ensure(Math.min(need, 80));
        book.text(pl.title, PAD.l, book.y, 10.4, 'bold', C.ink);
        book.text(pl.range + gm, PAGE.w - PAD.r - book.width(pl.range + gm, 7.4, 'reg'), book.y + 1, 7.4, 'reg', C.gold, 0.9);
        book.y += headH;
        book.text(pl.head, PAD.l, book.y, 9, 'reg', C.ink2, 0.95);
        book.y += 4.6;
        book.para(pl.body, { size: 10, lh: 1.62, color: C.body, gap: 2.4 });
        book.hair(book.y - 1, PAD.l, PAGE.w - PAD.r, 0.35);
        book.y += 3.2;
      });
      var gmList = (rep.wonguk.gongmang && rep.wonguk.gongmang.pillars) || [];
      book.note(gmList.length
        ? '空亡 — ' + gmList.map(function (x) { return JA.pos(x); }).join('・') + 'は空いていて、なかなか満たされない場所です。ここで得ようとするより、ほかの場所で満たすほうがよいでしょう。'
        : '四つの柱に空亡（空いていて満たされにくい場所）はかかっていません。');
    }

    /* --- 04 합충·신살 --- */
    var rel = (rep.wonguk || {}).relations || [];
    var sinsal = (rep.wonguk || {}).sinsal || [];
    var KIND = { good: '貴人', caution: '注意', neutral: '中立' };
    book.startSection('04', 'ぶつかり、結びつく場所');
    book.h2('04', 'ぶつかり、結びつく場所 — 合・沖・刑・破・害');
    book.lead('文字同士が惹かれ合い、ぶつかる場所こそ、出来事が起こる場所です。契約書に実印を押す瞬間も、お金が拘束される瞬間も、ここで分かれます。');
    var cnt = { '합': 0, '충': 0, '형': 0, '파': 0, '해': 0 };
    rel.forEach(function (r) { if (cnt[r.type] != null) cnt[r.type]++; });
    var chips = [];
    if (cnt['합']) chips.push({ t: '合 ' + cnt['합'], on: true });
    ['충', '형', '파', '해'].forEach(function (x) { if (cnt[x]) chips.push({ t: relTypeJa(x) + ' ' + cnt[x], on: true }); });
    if (chips.length) book.chips(chips, { size: 8.4 });

    book.para('八つの文字同士の関係', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.8 });
    if (rel.length) {
      book.kv(rel.slice(0, 8).map(function (r) {
        return { k: relTypeJa(r.type) + ' ' + JA.relation(r.name, r.type) + (r.a ? ' (' + JA.t(r.a) + (r.b ? '-' + JA.t(r.b) : '') + ')' : ''), v: r.body };
      }), { labelW: 40 });
    } else {
      book.para('八つの文字同士が直接ぶつかったり結ばれたりする関係はありません。環境がつくる場で勝負が分かれます。', { size: 10, lh: 1.66, color: C.body, gap: 3 });
    }

    if (sinsal.length) {
      book.para('自分の命式に実際にある神殺・貴人', { size: 8.6, lh: 1.4, color: C.gold, gap: 2.2 });
      book.cards(sinsal.slice(0, 10).map(function (s) {
        return {
          title: sinsalJa(s.name),
          kicker: (KIND[s.kind] || '') + (s.base ? ' · ' + baseJa(s.base) : ''),
          body: s.head + '。' + s.body,
          tone: s.kind === 'good' ? 'jade' : s.kind === 'caution' ? 'red' : null
        };
      }), { bodySize: 8.9, titleSize: 9.8 });
    }
    book.bottomBanner('clash', cutCap('clash', 'CUT 07 · ぶつかり、結びつく場所'));


    /* --- 05 대운 --- */
    var d = rep.daeun;
    if (d && d.current) {
      book.startSection('05', '10年の流れ');
      book.h2('05', '10年の流れ — 今の大運と次の大運');
      book.lead(d.whoText + ' · ' + d.directionText + ' — 大運数 ' + d.startAge + '歳 · 現在満' + d.age + '歳');
      book.strip(d.list || [], d.currentIndex);
      book.note('左から10年単位。金色の枠が今立っている区間です。');
      book.para(d.head, { size: 11, lh: 1.6, color: C.ink, gap: 2.6 });
      book.para(d.body, { size: 10, lh: 1.66, color: C.body, gap: 3.4 });
      book.para(d.with2027, { size: 10, lh: 1.66, color: C.body, gap: 3.4 });
      var next = (d.list || [])[d.currentIndex + 1];
      book.cards([
        {
          kicker: '後', title: '次の10年',
          body: next
            ? JA.pillar(next.label) + ' · ' + next.startAge + '–' + next.endAge + '歳。' + JA.tenGod(next.ganSS) + '·' + JA.tenGod(next.jiSS) + (next.ganTheme ? ' — ' + next.ganTheme : '')
            : 'この大運が最後の区間です。'
        },
        {
          kicker: '年', title: '2027年 丁未',
          body: rep.y2027.title + ' — ' + rep.y2027.body
        }
      ]);
      book.pull(d.current.tone === 'good'
        ? 'この10年は力が乗る期間。稼いで、次の大運へ渡そう。'
        : d.current.tone === 'bad'
          ? 'この10年は守る期間。広げるより、漏れを止めよう。'
          : 'この10年は淡々とした期間。準備した分だけ返ってくる。',
        '月霊四柱 · 大運をもとに');
      book.bottomBanner('daeun', cutCap('daeun', 'CUT 08 · 10年の流れ'));
    }

    /* --- 06 고민 처방 --- */
    if (cn) {
      book.startSection('06', 'オーダーメイドの処方');
      book.h2('06', '今の悩みへの処方 — ' + cn.label);
      book.lead(cn.lead);
      cn.basis.forEach(function (t2) {
        book.para(t2, { size: 10, lh: 1.66, color: C.body, gap: 3 });
      });
      book.y += 1.4;
      book.para('今やること', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.8 });
      book.kv(cn.moves, { labelW: 26 });
      book.pull(cn.yearLine, '2027年 丁未 · 自分の命式をもとに');
      book.para('避けるべき落とし穴', { size: 8.6, lh: 1.4, color: C.red, gap: 1.8 });
      book.kv(cn.traps, { labelW: 26, labelColor: C.red });
      book.box([
        { k: 'いつ動くか', v: cn.timing },
        { k: '気を満たす', v: cn.rxLine }
      ]);
    }

    /* --- 07 돈 새는 구멍 --- */
    var lf = rep.leakFix;
    if (lf) {
      book.startSection('07', 'お金が漏れる穴');
      book.h2('07', 'お金が漏れる穴 & 現実的な補完戦略');
      book.lead(lf.lead);
      book.cards((lf.leaks || []).map(function (x, i) {
        return { mark: '漏', title: x.title, body: x.leak };
      }).concat([{ mark: '契', title: '2027年の契約・手付金リスク', body: lf.contract, tone: 'red' }]), { bodySize: 9.1 });

      book.para('現実的な補完処方 — 今日から使えるルール', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.8 });
      book.kv(lf.fixes, { labelW: 26 });

      var atk = (rep.wealth.attack || []).slice(0, 4).map(function (m) { return m.no + '月'; }).join('·');
      var dfn = (rep.wealth.defend || []).slice(0, 4).map(function (m) { return m.no + '月'; }).join('·');
      var bestM = rep.wealth.best;
      var rows2 = [];
      if (atk) rows2.push({ k: '攻めの区間', v: atk + ' — 契約・決済を進めてよい月' });
      if (dfn) rows2.push({ k: '守りの区間', v: dfn + ' — 署名・大きな支出を先送りする月' });
      if (bestM) rows2.push({ k: '一番よい月', v: bestM.no + '月 ' + JA.pillar(bestM.label) + ' — ' + bestM.title });
      if (rows2.length) book.box(rows2);
      var leakLine = line('leakLine');
      if (leakLine) {
        book.y += 1;
        book.para(String(leakLine).replace(/<[^>]+>/g, ''), { size: 9.6, lh: 1.6, color: C.ink2, gap: 3 });
      }
      book.bottomBanner('money-leak', cutCap('money-leak', 'CUT 02 · お金が漏れる穴'));
    }

    /* --- 08 돈복 70 · 운세 30 --- */
    var domains = (rep.domains && rep.domains.list) || [];
    if (domains.length) {
      book.startSection('08', '金運70・総合運30');
      book.h2('08', '2027年 金運70・総合運30');
      book.lead('金運70（キャッシュフロー・仕事・契約・不動産・パートナーとの縁・健康＝お金）をヤンドサが、総合運30（恋愛・健康・職場・学業）をニャンドサが読み解きます。');
      var lastGroup = null;
      domains.forEach(function (d2, di) {
        if (d2.group && d2.group !== lastGroup) {
          lastGroup = d2.group;
          book.ensure(10);
          book.text(d2.group === 'life' ? 'ニャンドサの総合運30' : 'ヤンドサの金運70',
            PAD.l, book.y, 10, 'bold', C.gold);
          book.y += 7.5;
        }
        var bodyLines = book.wrap(d2.head, 9.4, 'reg', CW - 8);
        var headH = 8.0 + bodyLines.length * 9.4 * PT * 1.55 + 2;
        book.ensure(Math.min(headH, 70));
        var y0 = book.y;
        book.text(d2.mark, PAD.l, y0 + 0.4, 9.6, 'bold', C.gold, 0.95);
        book.text(d2.title, PAD.l + 7.5, y0 - 0.4, 11, 'bold', C.ink);
        book.y = y0 + 7.0;
        book.para(d2.head, { x: PAD.l + 7.5, w: CW - 7.5, size: 9.4, lh: 1.55, color: C.ink2, gap: 1.6 });
        if (d2.line) {
          book.para((d2.who === 'nyang' ? 'ニャンドサ' : 'ヤンドサ') + ' — “' + d2.line + '”',
            { x: PAD.l + 7.5, w: CW - 7.5, size: 9.2, lh: 1.55, color: C.gold, gap: 1.6 });
        }
        book.kv((d2.bullets || []).map(function (b) { return { k: b.k, v: b.v }; }),
          { labelW: 24, x: PAD.l + 7.5, size: 9.2, lh: 1.55, rowPad: 2 });
        book.y += 1.2;
      });
      var estLine = line('estateLine');
      if (estLine) {
        book.para(String(estLine).replace(/<[^>]+>/g, ''), { size: 9.6, lh: 1.6, color: C.ink2, gap: 3 });
      }
      book.bottomBanner('realestate', cutCap('realestate', 'CUT 03 · 住まい・立地'));
    }

    /* --- 09 12개월 --- */
    book.startSection('09', '12か月');
    book.h2('09', '2027年12か月 — お金・契約のタイミング');
    book.lead('契約・決済を進めてよい月と先送りすべき月を分けておけば、同じお金が二度漏れることはありません。');
    var mrows = rep.months.map(function (m) {
      var fav = m.fav === 'yong' ? '用神' : m.fav === 'hui' ? '喜神' : m.fav === 'gi' ? '忌神' : '';
      var bars = '';
      for (var i = 1; i <= 5; i++) bars += (i <= m.grade ? '●' : '○');
      return [m.no + '月 ' + JA.pillar(m.label), m.range, bars + (fav ? ' ' + fav : ''), m.title + ' — ' + m.actMoney];
    });
    var mHead = ['月', '区間', '流れ', 'やること'];
    var mW = [22, 24, 28, 102];
    var qItems = [];
    try {
      qItems = (rep.quarters || []).map(function (q) {
        return { kicker: q.key, title: q.head, body: q.body };
      });
    } catch (e) { qItems = []; }
    var qH = qItems.length ? book.measureCards(qItems, { cols: 4, bodySize: 7.6, titleSize: 8.2, gap: 3, gapY: 0 }) + 6 : 0;
    var mSizes = [8.1, 7.9, 7.7, 7.5, 7.3];
    var mSize = mSizes[mSizes.length - 1];
    for (var mi = 0; mi < mSizes.length; mi++) {
      var tH = book.measureTable(mHead, mrows, mW, { size: mSizes[mi], lh: 1.4, rowPad: 1.1 });
      if (book.y + tH + 8 + qH <= BOTTOM) { mSize = mSizes[mi]; break; }
    }
    book.table(mHead, mrows, mW, { size: mSize, lh: 1.4, rowPad: 1.1 });
    book.note('月の区切りは節入り日基準 · ●が多いほど、その月の気は味方です。');
    try {
      if (rep.quarters && rep.quarters.length) {
        book.para('四つの区間の資金戦略', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.6 });
        book.cards(rep.quarters.map(function (q) {
          return { kicker: q.key, title: q.head, body: q.body };
        }), { cols: 4, bodySize: 7.6, titleSize: 8.2, gap: 3, gapY: 0 });
      }
    } catch (e) {}

    /* --- 10 365일 --- */
    if (cal) {
      book.startSection('10', '365日の金運');
      book.h2('10', '2027年365日の金運 — 大切な吉日・注意日');
      var sum = cal.summary;
      book.lead('よい流れ ' + sum.good + '日 · 普通 ' + sum.mid + '日 · 慎重 ' + sum.care + '日（計 ' + sum.total + '日）。お金が大きく動く日は、この表から選んでください。');
      var pick = function (arr) {
        return arr.length ? arr.map(function (d3) { return d3.d + '日'; }).join('·') : '–';
      };
      var crows = cal.months.map(function (mo) {
        return [mo.no + '月', mo.good + '日', mo.care + '日', pick(mo.bestDays), pick(mo.careDays)];
      });
      book.table(['月', 'よい日', '慎重な日', '主な吉日', '注意日'], crows, [18, 22, 24, 56, 56], { size: 8.4, lh: 1.4, rowPad: 1.6 });
      try {
        var mostGood = cal.months.slice().sort(function (a, b) { return b.good - a.good; })[0];
        var mostCare = cal.months.slice().sort(function (a, b) { return b.care - a.care; })[0];
        book.box([
          { k: '一番開けた月', v: mostGood.no + '月 — よい日 ' + mostGood.good + '日。契約・入金・購入をこの月に集めても大丈夫です。' },
          { k: '一番詰まった月', v: mostCare.no + '月 — 慎重な日 ' + mostCare.care + '日。大きな支出と署名はこの月を避けてください。' }
        ], { labelColor: C.gold });
      } catch (e) {}
      try {
        if (rep.wealth && rep.wealth.best) {
          book.pull(rep.wealth.best.no + '月 ' + JA.pillar(rep.wealth.best.label) + ' — ' + rep.wealth.best.title +
            '。2027年でお金が一番大きく回る月だから、契約・入金・購入はこの月に集めよう。', '月霊四柱 · 12か月の運勢をもとに');
        }
      } catch (e) {}

      book.y += 2;
      book.para('スマホにこのカレンダーを入れる方法', { size: 8.8, lh: 1.4, color: C.gold, gap: 2 });
      book.box([
        { k: 'カレンダーファイル', v: 'レポートの「2027年金運カレンダー（.ics）保存」を押すと、2027年の吉日・注意日がiPhone・Googleカレンダーにそのまま入ります。' },
        { k: '朝の確認', v: 'その日の流れとやることが予定として表示されるので、契約・入金・大きな支出はその欄を見て決めてください。' },
        { k: '1か月単位', v: '月初にその月の攻めの区間・守りの区間（09章）を先に見て、急ぎの案件は吉日へ移すやり方が一番安全です。' }
      ], { labelColor: C.gold });
      book.y += 1;

      /* 날짜 상세는 새 장에서 — 표와 섞여 반쪽 페이지가 되지 않게 */
      book.continuePage();
      book.h2('10', 'お金が大きく動く日 — 吉日と注意日');
      book.lead('契約・決済、住まいの購入契約のように後戻りしにくいことは、下の日付に合わせてください。吉日は進めてよい日、注意日は一日先送りするほうがよい日です。');
      book.para('一番よい日 — お金が大きく入る日', { size: 8.6, lh: 1.4, color: C.gold, gap: 2 });
      book.kv(cal.summary.topGood.map(function (d3) {
        return { k: d3.m + '/' + d3.d + ' ' + d3.label, v: d3.note };
      }), { labelW: 26, size: 9.2, lh: 1.55, rowPad: 2 });
      book.para('一番気をつける日 — 契約・決済を先送りする日', { size: 8.6, lh: 1.4, color: C.red, gap: 2 });
      book.kv(cal.summary.topCare.map(function (d3) {
        return { k: d3.m + '/' + d3.d + ' ' + d3.label, v: d3.note };
      }), { labelW: 26, size: 9.2, lh: 1.55, rowPad: 2, labelColor: C.red });

      book.y += 3;
      try {
        var sumRows = [];
        sumRows.push({ k: '味方', v: JA.el(rep.yongsin.yongEl) + ' — 方位 ' + rep.yongsin.rx.dir +
          '、色 ' + rep.yongsin.rx.color + '。大きな決断は、この方位・色をそばに置いて行ってください。' });
        if (rep.daeun && rep.daeun.current) {
          sumRows.push({ k: '今の10年', v: JA.pillar(rep.daeun.current.label) + ' · ' + rep.daeun.current.startAge + '–' +
            rep.daeun.current.endAge + '歳 — ' + (rep.daeun.current.tone === 'good' ? '稼いで渡す区間'
              : rep.daeun.current.tone === 'bad' ? '守る区間、拡大より漏れを止める' : '淡々とした区間、準備した分だけ') });
        }
        var atk2 = (rep.wealth.attack || []).slice(0, 3).map(function (m) { return m.no + '月'; }).join('·');
        var dfn2 = (rep.wealth.defend || []).slice(0, 3).map(function (m) { return m.no + '月'; }).join('·');
        if (atk2 || dfn2) {
          sumRows.push({ k: '動く月', v: (atk2 ? '進めてよい月 ' + atk2 : '') + (dfn2 ? ' / 先送りする月 ' + dfn2 : '') +
            '。署名・入金・購入は、この二つに分けておけば大丈夫です。' });
        }
        if (rep.leakFix && rep.leakFix.leaks && rep.leakFix.leaks.length) {
          sumRows.push({ k: '先に塞ぐ場所', v: rep.leakFix.leaks[0].title + ' — ' + rep.leakFix.leaks[0].leak });
        }
        sumRows.push({ k: '2027年の一行', v: rep.y2027.gan + '·' + rep.y2027.ji + ' — ' + rep.y2027.title + '。' +
          (rep.y2027.body ? String(rep.y2027.body).split(/。|\. /)[0] + '。' : '') });
        book.para('1枚まとめ — 2027年はこの5行だけ守ろう', { size: 9.4, lh: 1.4, color: C.gold, gap: 2 });
        book.box(sumRows, { labelColor: C.gold });
      } catch (e) {}
      book.y += 1;
      book.para('このレポートは、伝統的な命理学の計算ルールをプログラムに移した参考・娯楽用コンテンツです。医療・法律・投資の判断の根拠にはできず、どんな結果も未来を保証しません。', { size: 8.4, lh: 1.58, color: C.muted, gap: 2 });
    }
  }

  /* 카드 본문에 줄바꿈(\n)이 있으면 여러 문단으로 그린다.
     y0 를 주면 그 자리에서만 그리고 this.y 는 건드리지 않는다(카드 조판용). */
  var _para = Book.prototype.para;
  Book.prototype.para = function (text, opt) {
    opt = opt || {};
    if (opt.y0 == null) return _para.call(this, text, opt);
    var saveY = this.y;
    var y = opt.y0;
    var parts = String(text == null ? '' : text).split('\n');
    for (var i = 0; i < parts.length; i++) {
      this.y = y;
      _para.call(this, parts[i], {
        x: opt.x, w: opt.w, size: opt.size, lh: opt.lh, color: opt.color, keep: false
      });
      y = this.y;
    }
    this.y = saveY;
    return y;
  };

  /* 페이지 아래쪽이 비면 컷신을 지면처럼 깔아 준다 */
  Book.prototype.bottomBanner = function (key, caption) {
    var img = this.images[key];
    if (!img) return false;
    var slack = BOTTOM - this.y;
    root.WolryeongPdf._dbg = (root.WolryeongPdf._dbg || []);
    root.WolryeongPdf._dbg.push(key + ':' + Math.round(slack) + '/' + this.count);
    if (slack < 30) return false;
    var h = Math.max(26, Math.min(56, slack - 13));
    var y0 = BOTTOM - h - 6;
    this.page.drawImage(img, { x: PAD.l * MM, y: this.mmY(y0 + h), width: CW * MM, height: h * MM });
    this.page.drawRectangle({
      x: PAD.l * MM, y: this.mmY(y0 + h), width: CW * MM, height: h * MM,
      borderColor: this.rgb(C.gold[0], C.gold[1], C.gold[2]), borderWidth: 0.5, borderOpacity: 0.35, opacity: 0
    });
    if (caption) this.text(caption, PAD.l, y0 + h + 2.4, 7.2, 'reg', C.gold, 0.8);
    return true;
  };

  /* ---------- 공개 API ---------- */
  function collectCuts() {
    var Cuts = root.WolryeongCuts || null;
    var keys = ['strength', 'structure', 'pillars', 'clash', 'daeun', 'money-leak', 'realestate'];
    var out = {};
    if (!Cuts) return out;
    keys.forEach(function (k) {
      try {
        var c = Cuts.cutOf(k);
        if (c && c.jpg) out[k] = c.jpg;
      } catch (e) {}
    });
    return out;
  }

  function build(opts) {
    opts = opts || {};
    if (!opts.core || !opts.rep) return Promise.reject(new Error('四柱推命の結果がありません。'));
    if (isFn(opts.onProgress)) opts.onProgress('lib');
    return ensureLibs().then(function () {
      var PDFLib = root.PDFLib;
      return PDFLib.PDFDocument.create();
    }).then(function (doc) {
      var PDFLib = root.PDFLib;
      try { doc.setTitle('月霊四柱 2027年 金運レポート — 韓国発・お金に強い四柱推命'); } catch (e) {}
      doc.registerFontkit(root.fontkit);
      if (isFn(opts.onProgress)) opts.onProgress('font');
      return Promise.all([fetchBuf(LIB.reg), fetchBuf(LIB.bold)]).then(function (bufs) {
        return Promise.all([
          doc.embedFont(bufs[0], { subset: false }),
          doc.embedFont(bufs[1], { subset: false })
        ]);
      }).then(function (fonts) {
        if (isFn(opts.onProgress)) opts.onProgress('image');
        var Cuts = root.WolryeongCuts || null;
        var teller = Cuts ? Cuts.tellerOf((opts.core.input && opts.core.input.gender) === 'm' ? 'm' : 'f') : null;
        var cuts = collectCuts();
        var jobs = [];
        jobs.push(imageJpeg(teller ? teller.portraitJpg : 'assets/img/intro-f.jpg', CW, 118, { posY: 0.22, dpi: 172 }).then(function (b) { return { key: 'cover', bytes: b }; }));
        ['structure', 'clash', 'daeun', 'money-leak', 'realestate'].forEach(function (k) {
          if (!cuts[k]) return;
          jobs.push(imageJpeg(cuts[k], CW, 56, { posY: 0.35, dpi: 160 }).then(function (b) { return { key: k, bytes: b }; }));
        });
        return Promise.all(jobs).then(function (list) {
          return Promise.all(list.map(function (it) {
            if (!it.bytes) return null;
            return doc.embedJpg(it.bytes).then(function (img) { return { key: it.key, img: img }; })
              .catch(function () { return null; });
          })).then(function (embedded) {
            var images = {};
            embedded.forEach(function (it) { if (it) images[it.key] = it.img; });
            root.WolryeongPdf._images = Object.keys(images);
          if (isFn(opts.onProgress)) opts.onProgress('layout');
          var book = new Book({
            PDF: PDFLib, doc: doc, reg: fonts[0], bold: fonts[1],
            rgb: PDFLib.rgb, images: images,
            warn: function (m) { try { console.warn('[pdf]', m); } catch (e) {} }
          });
          buildBody(book, opts);
          book.finish();
          return doc.save({ useObjectStreams: true }).then(function (bytes) {
            if (isFn(opts.onProgress)) opts.onProgress('done');
            return bytes;
          });
          });
        });
      });
    });
  }

  function filename(rep, core) {
    var d = new Date();
    var stamp = d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
    var name = '月霊四柱-2027-金運レポート';
    try {
      if (rep && rep.dayMaster && rep.dayMaster.name) {
        name += '-' + String(rep.dayMaster.name).replace(/[(（].*$/, '').trim();
      }
    } catch (e) {}
    return name + '-' + stamp + '.pdf';
  }

  function save(opts) {
    opts = opts || {};
    return build(opts).then(function (bytes) {
      var blob = new Blob([bytes], { type: 'application/pdf' });
      var name = filename(opts.rep, opts.core);
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { URL.revokeObjectURL(url); } catch (e) {}
        if (a.parentNode) a.parentNode.removeChild(a);
      }, 8000);
      return { name: name, size: bytes.length, bytes: bytes };
    });
  }

  root.WolryeongPdf = {
    build: build,
    save: save,
    version: 'v6-a4-pdf'
  };
})(typeof window !== 'undefined' ? window : this);
