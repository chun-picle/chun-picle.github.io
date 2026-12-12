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
    reg: 'assets/fonts/NotoSerifKR-Regular.sub.ttf',
    bold: 'assets/fonts/NotoSerifKR-Bold.sub.ttf'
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
      s.onerror = function () { reject(new Error('불러오지 못했습니다: ' + src)); };
      document.head.appendChild(s);
    });
  }

  function fetchBuf(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('파일을 불러오지 못했습니다: ' + url);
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
    if (!opts.cover) this.runhead(opts.cont ? this.section.no : (opts.no || ''), opts.cont ? (this.section.label + ' · 계속') : (opts.label || ''));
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
    this.spaced('月令', PAD.l, this.y - 2.2, 9.6, 'bold', C.gold, 0.02, 0.55);
    var t1 = 'PRIVATE WEALTH EDITION';
    this.spaced(t1, PAD.l + 12, this.y - 2.0, 6.4, 'reg', C.gold, 0.05, 0.6);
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
    var PUNCT = '.,·)]}〉》」』”’…!?';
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
    if (p.hour) cols.push({ key: 'hour', label: '시주', palace: '말년·자녀' });
    cols.push({ key: 'day', label: '일주', palace: '나·배우자' });
    cols.push({ key: 'month', label: '월주', palace: '부모·사회' });
    cols.push({ key: 'year', label: '년주', palace: '조상·초년' });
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
      var ss = pl.sipsungGan === '일간' ? '나' : pl.sipsungGan;
      this.text(ss, cx - this.width(ss, 7.6, 'reg') / 2, y0 + 13, 7.6, 'reg', C.body);
      this.text(pl.ganHan, cx - this.width(pl.ganHan, 22, 'bold') / 2, y0 + 17.5, 22, 'bold', C.ink);
      this.text(pl.jiHan, cx - this.width(pl.jiHan, 22, 'bold') / 2, y0 + 29.5, 22, 'bold', C.ink);
      var ssj = pl.sipsungJi;
      this.text(ssj, cx - this.width(ssj, 7.6, 'reg') / 2, y0 + 42, 7.6, 'reg', C.body);
      var el = pl.elGan + ' · ' + pl.elJi;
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
      mid.call(this, d.label, y0 + 5.6, 11, 'bold', C.ink);
      mid.call(this, d.ganSS + '·' + d.jiSS, y0 + 12.4, 6.2, 'reg', C.gold, 0.85);
      mid.call(this, String(d.startYear), y0 + 16.2, 6.2, 'reg', C.muted, 0.75);
    }, this);
    this.y += h + 3;
  };

  /* 표지 */
  Book.prototype.cover = function (core, rep, coverQuote, tellerName) {
    this.newPage({ cover: true });
    var y = PAD.t + 2;
    this.spaced('月令', PAD.l, y, 24, 'bold', C.ink, 0.02);
    this.spaced('PRIVATE WEALTH EDITION', PAD.l + 23, y + 1.2, 7, 'reg', C.gold, 0.05, 0.85);
    var issue = 'VOL. 01 · 丁未 2027';
    this.text(issue, PAGE.w - PAD.r - this.width(issue, 7, 'reg'), y + 1.2, 7, 'reg', C.muted, 0.85);
    y += 16;
    this.text('돈 · 사업 · 계약 · 부동산 — 2027 소장용 리포트', PAD.l, y, 8, 'reg', C.gold, 0.95);
    y += 8;
    this.text('벌어도 벌어도', PAD.l, y, 30, 'bold', C.ink);
    y += 13.2;
    this.text('통장이 비는 이유', PAD.l, y, 30, 'bold', C.ink);
    /* 밑줄 하이라이트 */
    var tw = this.width('통장이 비는 이유', 30, 'bold');
    this.page.drawRectangle({
      x: PAD.l * MM, y: this.mmY(y + 12.4), width: tw * MM, height: 4.2 * MM,
      color: this.rgb(0.80, 0.66, 0.30), opacity: 0.35
    });
    y += 17.5;
    var p = core.pillarName.day;
    var gtxt = core.input.gender === 'm' ? '남성' : '여성';
    var deck = p.name + '일주 · ' + rep.dayMaster.name + ' · ' + gtxt + ' · ' + dateStr(core);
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
      this.text('CUT 00 · 2027, 돈의 흐름을 읽는 사주가', PAD.l, y + ih + 2.4, 7.2, 'reg', C.gold, 0.8);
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
    this.text(tellerName + ' · 월령 月令', PAD.l + 5, yy + 1.4, 7.2, 'reg', C.gold, 0.9);
    this.y = yy + 8;
    /* 표지 하단 */
    var fy = PAGE.h - PAD.b - 4;
    this.hair(fy - 2.6, PAD.l, PAGE.w - PAD.r, 0.4);
    this.text('wolryeong-saju.vercel.app', PAD.l, fy, 7, 'reg', C.muted, 0.9);
    var note = '참고·오락용 콘텐츠';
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
      pg.drawText('월령 · 2027 돈·사업·계약·부동산 사주 · wolryeong-saju.vercel.app', {
        x: PAD.l * MM, y: (PAD.b + 2.2) * MM, size: 6.6,
        font: self.reg, color: self.rgb(C.muted[0], C.muted[1], C.muted[2]), opacity: 0.9
      });
    });
  };

  function dateStr(core) {
    var i = core.input;
    var s = i.year + '.' + pad2(i.month) + '.' + pad2(i.day);
    s += i.timeUnknown ? ' · 시각 미상' : ' ' + pad2(i.hour) + ':' + pad2(i.minute);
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
      return { name: '사주가' };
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
    book.startSection('01', '사주 명식');
    book.h2('01', '사주 명식표 — 여덟 글자');
    book.lead('타고난 여덟 글자와 그 안에서 어느 기운이 세고 어느 기운이 비었는지. 돈이 들어오는 통로와 새는 구멍이 여기서 갈립니다.');
    book.chart(core, rep);
    book.para('위·아래 작은 글씨는 나(일간)를 기준으로 본 그 글자의 기운 이름(십성)입니다.' +
      (core.pillarName.hour ? '' : ' 출생 시각을 몰라 시주를 뺀 여섯 글자로 계산했습니다.'),
      { size: 8.4, lh: 1.58, color: C.muted, gap: 3 });
    book.chips(rep.elements.map(function (e) {
      return { t: e.el + '(' + e.han + ') ' + e.count + '개 · ' + e.pct + '%', on: e.pct >= 20 };
    }), { size: 8 });
    var st = rep.strength, ys = rep.yongsin;
    book.box([
      { k: '내 힘', v: st.label + ' · 나를 돕는 힘 ' + st.ratio + '%' },
      { k: '용신', v: ys.yongEl + '(' + ys.yongHan + ') · 가장 힘이 되는 기운 — 방위 ' + ys.rx.dir + ' · 색 ' + ys.rx.color },
      { k: '기신', v: ys.giEl + '(' + ys.giHan + ') · 줄이면 좋은 기운' },
      { k: '2027', v: rep.y2027.gan + '·' + rep.y2027.ji + ' — ' + rep.y2027.title }
    ], { labelColor: C.gold });

    book.y += 2;
    book.para(st.body, { size: 10, lh: 1.66, color: C.body, gap: 4 });
    book.para('용신 — ' + ys.yongEl + '(' + ys.yongHan + '). ' + ys.reason, { size: 10, lh: 1.66, color: C.body, gap: 4 });
    book.para('2027 정미년 — ' + rep.y2027.title + '. ' + rep.y2027.body, { size: 10, lh: 1.66, color: C.body, gap: 4 });
    book.para('타고난 기질 — ' + rep.ilju.title + '. ' + rep.ilju.body, { size: 10, lh: 1.66, color: C.body, gap: 3 });

    /* --- 02 격국 --- */
    var wg = rep.wonguk || {};
    var gk = wg.gyeok;
    if (gk) {
      book.startSection('02', '성격의 뼈대');
      book.h2('02', '성격의 뼈대 — 격국과 핵심 구조');
      book.lead(gk.head);
      var gh = book.measure(gk.body, { size: 10, lh: 1.66, w: CW - 10 }) + 16;
      book.ensure(gh);
      var y0 = book.y;
      book.cardBox(PAD.l, y0, CW, gh, { color: C.gold, fill: 0.5, bw: 0.6 });
      book.text(gk.name, PAD.l + 5, y0 + 3.4, 13, 'bold', C.ink);
      book.text(gk.ss + ' · 월지 중심 기운', PAD.l + 5, y0 + 9.6, 7.2, 'reg', C.gold, 0.9);
      book.y = y0 + 13.4;
      book.para(gk.body, { x: PAD.l + 5, w: CW - 10, size: 10, lh: 1.66, color: C.body });
      book.y = y0 + gh + 5;

      if (wg.patterns && wg.patterns.length) {
        book.para('사주 핵심 구조', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.6 });
        book.kv(wg.patterns.map(function (pt) { return { k: pt.name, v: pt.head }; }), { labelW: 22 });
      }
      /* 십성 분포 */
      var ssMap = (rep.sipsung && rep.sipsung.map) || {};
      var ssKeys = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
      book.para('십성 분포 — 나를 기준으로 센 여덟 글자', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.6 });
      book.chips(ssKeys.map(function (k) { return { t: k + ' ' + (ssMap[k] || 0), on: !!ssMap[k] }; }), { size: 8.2 });
      book.note('개수가 많은 기운이 반복해서 쓰는 방식, 0인 기운이 이 사주에서 비어 있는 자리입니다.');

      if (wg.outer && wg.inner) {
        book.cards([
          {
            kicker: '表', title: wg.outer.head.replace(/^겉으로 보이는 나 — /, ''),
            body: wg.outer.body
          },
          {
            kicker: '裏', title: wg.inner.head.replace(/^속에 깔린 나 — /, ''),
            body: wg.inner.body
          }
        ], { bodySize: 9.1 });
      }
      book.bottomBanner('structure', cutCap('structure', 'CUT 05 · 성격의 뼈대'));
    }

    /* --- 03 4대 궁 --- */
    var palaces = (rep.wonguk || {}).palaces || [];
    if (palaces.length) {
      book.startSection('03', '인생 네 구간');
      book.h2('03', '인생 네 구간 — 년주·월주·일주·시주');
      book.lead('초년의 뿌리, 청년의 사회, 중년의 나·배우자, 말년의 결실 — 네 기둥이 순서대로 열립니다.');
      var rows = (rep.wonguk.rows || []);
      palaces.forEach(function (pl) {
        var row = rows.filter(function (r) { return r.key === pl.key; })[0];
        var gm = row && row.gongmang ? ' · 공망' : '';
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
        ? '공망(空亡) — ' + gmList.join('·') + '은 비어서 잘 채워지지 않는 자리입니다. 여기서 얻으려 하기보다 다른 자리에서 채우는 편이 낫습니다.'
        : '네 기둥에는 공망(비어서 잘 채워지지 않는 자리)이 걸리지 않았습니다.');
    }

    /* --- 04 합충·신살 --- */
    var rel = (rep.wonguk || {}).relations || [];
    var sinsal = (rep.wonguk || {}).sinsal || [];
    var KIND = { good: '귀인', caution: '주의', neutral: '중립' };
    book.startSection('04', '부딪히고 붙는 자리');
    book.h2('04', '부딪히고 붙는 자리 — 합·충·형·파·해');
    book.lead('글자끼리 끌리고 부딪히는 자리가 곧 사건이 나는 자리입니다. 계약서에 도장을 찍는 순간도, 돈이 묶이는 순간도 여기서 갈립니다.');
    var cnt = { '합': 0, '충': 0, '형': 0, '파': 0, '해': 0 };
    rel.forEach(function (r) { if (cnt[r.type] != null) cnt[r.type]++; });
    var chips = [];
    if (cnt['합']) chips.push({ t: '합 ' + cnt['합'], on: true });
    ['충', '형', '파', '해'].forEach(function (x) { if (cnt[x]) chips.push({ t: x + ' ' + cnt[x], on: true }); });
    if (chips.length) book.chips(chips, { size: 8.4 });

    book.para('여덟 글자끼리의 관계', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.8 });
    if (rel.length) {
      book.kv(rel.slice(0, 8).map(function (r) {
        return { k: r.type + ' ' + r.name + (r.a ? ' (' + r.a + (r.b ? '-' + r.b : '') + ')' : ''), v: r.body };
      }), { labelW: 40 });
    } else {
      book.para('여덟 글자끼리 직접 부딪히거나 묶이는 관계는 없습니다. 환경이 만든 판에서 승부가 갈립니다.', { size: 10, lh: 1.66, color: C.body, gap: 3 });
    }

    if (sinsal.length) {
      book.para('내 사주에 실제로 있는 신살·귀인', { size: 8.6, lh: 1.4, color: C.gold, gap: 2.2 });
      book.cards(sinsal.slice(0, 10).map(function (s) {
        return {
          title: s.name + ' ' + s.han,
          kicker: (KIND[s.kind] || '') + (s.base ? ' · ' + s.base : ''),
          body: s.head + '. ' + s.body,
          tone: s.kind === 'good' ? 'jade' : s.kind === 'caution' ? 'red' : null
        };
      }), { bodySize: 8.9, titleSize: 9.8 });
    }
    book.bottomBanner('clash', cutCap('clash', 'CUT 07 · 부딪히고 붙는 자리'));


    /* --- 05 대운 --- */
    var d = rep.daeun;
    if (d && d.current) {
      book.startSection('05', '10년의 흐름');
      book.h2('05', '10년의 흐름 — 지금 대운과 다음 대운');
      book.lead(d.whoText + ' · ' + d.directionText + ' — 대운수 ' + d.startAge + '세 · 지금 만 ' + d.age + '세');
      book.strip(d.list || [], d.currentIndex);
      book.note('왼쪽부터 10년 단위. 금색 테두리가 지금 서 있는 구간입니다.');
      book.para(d.head, { size: 11, lh: 1.6, color: C.ink, gap: 2.6 });
      book.para(d.body, { size: 10, lh: 1.66, color: C.body, gap: 3.4 });
      book.para(d.with2027, { size: 10, lh: 1.66, color: C.body, gap: 3.4 });
      var next = (d.list || [])[d.currentIndex + 1];
      book.cards([
        {
          kicker: '後', title: '다음 10년',
          body: next
            ? next.label + ' · ' + next.startAge + '–' + next.endAge + '세. ' + next.ganSS + '·' + next.jiSS + (next.ganTheme ? ' — ' + next.ganTheme : '')
            : '이 대운이 마지막 구간입니다.'
        },
        {
          kicker: '年', title: '2027 정미년',
          body: rep.y2027.title + ' — ' + rep.y2027.body
        }
      ]);
      book.pull(d.current.tone === 'good'
        ? '이 10년은 힘이 실리는 구간 — 벌어서 다음 대운에 넘겨라.'
        : d.current.tone === 'bad'
          ? '이 10년은 지키는 구간 — 확장보다 새는 곳을 막아라.'
          : '이 10년은 담백한 구간 — 준비한 만큼만 나온다.',
        '월령 · 대운 기준');
      book.bottomBanner('daeun', cutCap('daeun', 'CUT 08 · 10년의 흐름'));
    }

    /* --- 06 고민 처방 --- */
    if (cn) {
      book.startSection('06', '맞춤 처방');
      book.h2('06', '지금 고민 맞춤 처방 — ' + cn.label);
      book.lead(cn.lead);
      cn.basis.forEach(function (t2) {
        book.para(t2, { size: 10, lh: 1.66, color: C.body, gap: 3 });
      });
      book.y += 1.4;
      book.para('지금 할 일', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.8 });
      book.kv(cn.moves, { labelW: 26 });
      book.pull(cn.yearLine, '2027 정미년 · 내 사주 기준');
      book.para('피해야 할 함정', { size: 8.6, lh: 1.4, color: C.red, gap: 1.8 });
      book.kv(cn.traps, { labelW: 26, labelColor: C.red });
      book.box([
        { k: '언제 움직일까', v: cn.timing },
        { k: '기운 채우기', v: cn.rxLine }
      ]);
    }

    /* --- 07 돈 새는 구멍 --- */
    var lf = rep.leakFix;
    if (lf) {
      book.startSection('07', '돈 새는 구멍');
      book.h2('07', '돈 새는 구멍 & 현실 보완 전략');
      book.lead(lf.lead);
      book.cards((lf.leaks || []).map(function (x, i) {
        return { mark: '漏', title: x.title, body: x.leak };
      }).concat([{ mark: '契', title: '2027년 계약·명의 리스크', body: lf.contract, tone: 'red' }]), { bodySize: 9.1 });

      book.para('현실 보완 처방 — 오늘부터 적용할 규칙', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.8 });
      book.kv(lf.fixes, { labelW: 26 });

      var atk = (rep.wealth.attack || []).slice(0, 4).map(function (m) { return m.no + '월'; }).join('·');
      var dfn = (rep.wealth.defend || []).slice(0, 4).map(function (m) { return m.no + '월'; }).join('·');
      var bestM = rep.wealth.best;
      var rows2 = [];
      if (atk) rows2.push({ k: '공격 구간', v: atk + ' — 계약·결제를 밀어도 되는 달' });
      if (dfn) rows2.push({ k: '방어 구간', v: dfn + ' — 서명·큰 지출을 미룰 달' });
      if (bestM) rows2.push({ k: '가장 좋은 달', v: bestM.no + '월 ' + bestM.label + ' — ' + bestM.title });
      if (rows2.length) book.box(rows2);
      var leakLine = line('leakLine');
      if (leakLine) {
        book.y += 1;
        book.para(String(leakLine).replace(/<[^>]+>/g, ''), { size: 9.6, lh: 1.6, color: C.ink2, gap: 3 });
      }
      book.bottomBanner('money-leak', cutCap('money-leak', 'CUT 02 · 돈 새는 구멍'));
    }

    /* --- 08 돈복 70 · 운세 30 --- */
    var domains = (rep.domains && rep.domains.list) || [];
    if (domains.length) {
      book.startSection('08', '돈복 70 · 운세 30');
      book.h2('08', '2027년 돈복 70 · 운세 30');
      book.lead('양도사가 돈복 70(현금흐름·사업·계약·부동산·배우자 인연·건강이 돈이다)을, 냥도사가 일반 운세 30(연애·건강·직장·학업)을 풉니다.');
      var lastGroup = null;
      domains.forEach(function (d2, di) {
        if (d2.group && d2.group !== lastGroup) {
          lastGroup = d2.group;
          book.ensure(10);
          book.text(d2.group === 'life' ? '냥도사의 일반 운세 30' : '양도사의 돈복 70',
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
          book.para((d2.who === 'nyang' ? '냥도사' : '양도사') + ' — “' + d2.line + '”',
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
      book.bottomBanner('realestate', cutCap('realestate', 'CUT 03 · 부동산·입지'));
    }

    /* --- 09 12개월 --- */
    book.startSection('09', '12개월');
    book.h2('09', '2027년 12개월 — 돈·계약 타이밍');
    book.lead('계약·결제를 밀어도 되는 달과 미뤄야 하는 달을 갈라 두면, 같은 돈이 두 번 새지 않습니다.');
    var mrows = rep.months.map(function (m) {
      var fav = m.fav === 'yong' ? '용신' : m.fav === 'hui' ? '희신' : m.fav === 'gi' ? '기신' : '';
      var bars = '';
      for (var i = 1; i <= 5; i++) bars += (i <= m.grade ? '●' : '○');
      return [m.no + '월 ' + m.label, m.range, bars + (fav ? ' ' + fav : ''), m.title + ' — ' + m.actMoney];
    });
    var mHead = ['달', '구간', '흐름', '할 일'];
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
    book.note('월 구분은 절입일 기준 · ● 많을수록 그 달 기운이 내 편입니다.');
    try {
      if (rep.quarters && rep.quarters.length) {
        book.para('네 구간 자금 전략', { size: 8.6, lh: 1.4, color: C.gold, gap: 1.6 });
        book.cards(rep.quarters.map(function (q) {
          return { kicker: q.key, title: q.head, body: q.body };
        }), { cols: 4, bodySize: 7.6, titleSize: 8.2, gap: 3, gapY: 0 });
      }
    } catch (e) {}

    /* --- 10 365일 --- */
    if (cal) {
      book.startSection('10', '365일 재물운');
      book.h2('10', '2027년 365일 재물운 — 핵심 길일·주의일');
      var sum = cal.summary;
      book.lead('좋은 흐름 ' + sum.good + '일 · 보통 ' + sum.mid + '일 · 신중 ' + sum.care + '일 (총 ' + sum.total + '일). 돈이 크게 움직일 날은 이 표에서 고르세요.');
      var pick = function (arr) {
        return arr.length ? arr.map(function (d3) { return d3.d + '일'; }).join('·') : '–';
      };
      var crows = cal.months.map(function (mo) {
        return [mo.no + '월', mo.good + '일', mo.care + '일', pick(mo.bestDays), pick(mo.careDays)];
      });
      book.table(['달', '좋은 날', '신중한 날', '주요 길일', '주의일'], crows, [18, 22, 24, 56, 56], { size: 8.4, lh: 1.4, rowPad: 1.6 });
      try {
        var mostGood = cal.months.slice().sort(function (a, b) { return b.good - a.good; })[0];
        var mostCare = cal.months.slice().sort(function (a, b) { return b.care - a.care; })[0];
        book.box([
          { k: '가장 트인 달', v: mostGood.no + '월 — 좋은 날 ' + mostGood.good + '일. 계약·입금·매수를 이 달에 몰아도 좋습니다.' },
          { k: '가장 막힌 달', v: mostCare.no + '월 — 신중한 날 ' + mostCare.care + '일. 큰 지출과 서명은 이 달을 비껴가세요.' }
        ], { labelColor: C.gold });
      } catch (e) {}
      try {
        if (rep.wealth && rep.wealth.best) {
          book.pull(rep.wealth.best.no + '월 ' + rep.wealth.best.label + ' — ' + rep.wealth.best.title +
            '. 2027년에 돈이 가장 크게 도는 달이니, 계약·입금·매수를 이 달로 모아라.', '월령 · 12개월 운세 기준');
        }
      } catch (e) {}

      book.y += 2;
      book.para('이 캘린더를 휴대폰에 넣어 두는 법', { size: 8.8, lh: 1.4, color: C.gold, gap: 2 });
      book.box([
        { k: '캘린더 파일', v: '리포트의 「2027 재물운 캘린더(.ics) 저장」을 누르면 2027년 길일·주의일이 아이폰·구글 캘린더에 그대로 들어갑니다.' },
        { k: '아침 확인', v: '그날의 흐름과 할 일이 일정으로 떠 있으니, 계약·입금·큰 지출은 그 칸을 보고 정하세요.' },
        { k: '한 달 단위', v: '월초에 그달의 공격 구간·방어 구간(09장)을 먼저 보고, 급한 건은 길일로 옮기는 식이 가장 안전합니다.' }
      ], { labelColor: C.gold });
      book.y += 1;

      /* 날짜 상세는 새 장에서 — 표와 섞여 반쪽 페이지가 되지 않게 */
      book.continuePage();
      book.h2('10', '돈이 크게 움직이는 날 — 길일과 주의일');
      book.lead('계약·결제·부동산 서명처럼 되돌리기 어려운 일은 아래 날짜에 맞추세요. 길일은 밀어도 되는 날, 주의일은 하루 미루는 게 나은 날입니다.');
      book.para('가장 좋은 날 — 돈이 크게 들어오는 날', { size: 8.6, lh: 1.4, color: C.gold, gap: 2 });
      book.kv(cal.summary.topGood.map(function (d3) {
        return { k: d3.m + '/' + d3.d + ' ' + d3.label, v: d3.note };
      }), { labelW: 26, size: 9.2, lh: 1.55, rowPad: 2 });
      book.para('가장 조심할 날 — 계약·결제를 미룰 날', { size: 8.6, lh: 1.4, color: C.red, gap: 2 });
      book.kv(cal.summary.topCare.map(function (d3) {
        return { k: d3.m + '/' + d3.d + ' ' + d3.label, v: d3.note };
      }), { labelW: 26, size: 9.2, lh: 1.55, rowPad: 2, labelColor: C.red });

      book.y += 3;
      try {
        var sumRows = [];
        sumRows.push({ k: '내 편', v: rep.yongsin.yongEl + '(' + rep.yongsin.yongHan + ') — 방위 ' + rep.yongsin.rx.dir +
          ', 색 ' + rep.yongsin.rx.color + '. 큰 결정은 이 방위·색을 곁에 두고 하세요.' });
        if (rep.daeun && rep.daeun.current) {
          sumRows.push({ k: '지금 10년', v: rep.daeun.current.label + ' · ' + rep.daeun.current.startAge + '–' +
            rep.daeun.current.endAge + '세 — ' + (rep.daeun.current.tone === 'good' ? '벌어서 넘기는 구간'
              : rep.daeun.current.tone === 'bad' ? '지키는 구간, 확장보다 누수 차단' : '담백한 구간, 준비한 만큼만') });
        }
        var atk2 = (rep.wealth.attack || []).slice(0, 3).map(function (m) { return m.no + '월'; }).join('·');
        var dfn2 = (rep.wealth.defend || []).slice(0, 3).map(function (m) { return m.no + '월'; }).join('·');
        if (atk2 || dfn2) {
          sumRows.push({ k: '움직일 달', v: (atk2 ? '밀어도 되는 달 ' + atk2 : '') + (dfn2 ? ' / 미룰 달 ' + dfn2 : '') +
            '. 서명·입금·매수는 이 두 갈래로 갈라 두면 됩니다.' });
        }
        if (rep.leakFix && rep.leakFix.leaks && rep.leakFix.leaks.length) {
          sumRows.push({ k: '먼저 막을 곳', v: rep.leakFix.leaks[0].title + ' — ' + rep.leakFix.leaks[0].leak });
        }
        sumRows.push({ k: '2027 한 줄', v: rep.y2027.gan + '·' + rep.y2027.ji + ' — ' + rep.y2027.title + '. ' +
          (rep.y2027.body ? String(rep.y2027.body).split('. ')[0] + '.' : '') });
        book.para('한 장 요약 — 2027년에 이 다섯 줄만 지켜라', { size: 9.4, lh: 1.4, color: C.gold, gap: 2 });
        book.box(sumRows, { labelColor: C.gold });
      } catch (e) {}
      book.y += 1;
      book.para('이 리포트는 전통 명리학의 계산 규칙을 프로그램으로 옮긴 참고·오락용 콘텐츠입니다. 의료·법률·투자 판단의 근거로 쓸 수 없으며, 어떤 결과도 미래를 보장하지 않습니다.', { size: 8.4, lh: 1.58, color: C.muted, gap: 2 });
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
    if (!opts.core || !opts.rep) return Promise.reject(new Error('사주 결과가 없습니다.'));
    if (isFn(opts.onProgress)) opts.onProgress('lib');
    return ensureLibs().then(function () {
      var PDFLib = root.PDFLib;
      return PDFLib.PDFDocument.create();
    }).then(function (doc) {
      var PDFLib = root.PDFLib;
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
    var name = '월령-2027-재물사주';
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
