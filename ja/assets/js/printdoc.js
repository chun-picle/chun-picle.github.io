/* ============================================================
 * 월령 · PDF 소장용 문서 (printdoc.js) — v5 매거진 에디션 · 컷신 레일
 *
 * 화면의 카드·버튼을 인쇄용으로 다시 짜지 않고, 리포트 계산 결과(core·rep)에서
 * 「月令 · PRIVATE WEALTH EDITION」 한 권을 새로 조립한다.
 *  - 표지 → 명식 → 성격의 뼈대(격국) → 인생 네 구간(4대 궁) → 부딪히고 붙는 자리
 *    → 10년 흐름(대운) → 고민 처방 → 돈 새는 구멍 → 4대 영역 → 12개월 → 365일
 *  - 본문 페이지마다 한쪽(좌우 번갈아)에 작은 컷신 + 사주가 요약 말풍선을 세운다.
 *    글씨만 빽빽한 지면을 없애고, 컷과 요약만 훑어도 그 장의 결론이 잡히게.
 *  - 한 장(.pd-sheet)이 A4 한 페이지. 화면에서는 숨고 @media print 에서만 보인다.
 *
 * DOM을 만지지 않는 순수 문자열 생성 모듈이다.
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

  /* 合・沖などの関係タイプ表示（内部キー・CSSクラスは韓国語のまま） */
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

  /* 四半期ラベル（report 側で日本語化済みならそのまま通す） */
  var QUARTER_JA = { '공격': '攻め', '방어': '守り', '수확': '収穫', '정비': '整え' };
  function quarterJa(v) { return QUARTER_JA[v] || v; }

  var C = root.CONTENT;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function elColor(el) {
    var info = (C && C.ELEMENT_INFO && C.ELEMENT_INFO[el]) || null;
    return info ? info.color : '#8A8275';
  }

  function dateStr(core) {
    var i = core.input;
    var s = i.year + '.' + pad(i.month) + '.' + pad(i.day);
    s += i.timeUnknown ? ' · 時刻不明' : ' ' + pad(i.hour) + ':' + pad(i.minute);
    return s;
  }

  function Cuts() { return root.WolryeongCuts || null; }

  function genderOf(core) { return (core.input && core.input.gender) === 'm' ? 'm' : 'f'; }

  function tellerFor(core) {
    var g = genderOf(core);
    if (Cuts()) return Cuts().tellerOf(g);
    return {
      key: g,
      portraitJpg: 'assets/img/cut-clash.jpg?v=20261212i',
      faceJpg: 'assets/img/face-m.jpg?v=20261212i',
      name: 'ヤンドサ · ニャンドサ'
    };
  }

  /* 컷신 한 장 — 화면(index.html)과 같은 파일·같은 번호 */
  function cutOf(key) {
    if (Cuts() && Cuts().cutOf) return Cuts().cutOf(key);
    return null;
  }

  function quote(rep, core) {
    if (Cuts()) return Cuts().coverQuote(rep, genderOf(core));
    return '“稼いでも稼いでも通帳が空になる理由は、命式に書いてあるよ。”';
  }

  /* 컷 말풍선 문구 — 화면 본문과 같은 함수를 쓴다(성별 목소리 동일) */
  function line(fn, rep, core) {
    if (!Cuts() || !Cuts()[fn]) return '';
    try { return Cuts()[fn](rep, genderOf(core)); } catch (e) { return ''; }
  }

  /* ---------- 표지 ---------- */
  function cover(core, rep) {
    var t = tellerFor(core);
    var p = core.pillarName.day;
    var gtxt = core.input.gender === 'm' ? '男性' : '女性';
    return '<section class="pd-sheet pd-cover">' +
      '<div class="pd-cover-top">' +
      '<p class="pd-masthead pd-brand"><span class="pd-mast-mark">月霊四柱</span>' +
      '<span class="pd-mast-en">PRIVATE WEALTH EDITION</span></p>' +
      '<p class="pd-issue">VOL. 01 · 丁未 2027</p>' +
      '</div>' +
      '<p class="pd-kicker">韓国発・お金に強い四柱推命 — お金・仕事・契約・不動産 2027年保存版レポート</p>' +
      '<h1 class="pd-cover-title">稼いでも稼いでも<br><em>通帳が空になる理由</em></h1>' +
      '<p class="pd-cover-deck"><b>' + esc(JA.pillar(p.name)) + '日柱 · ' + esc(rep.dayMaster.name) + '</b> · ' +
      gtxt + ' · ' + esc(dateStr(core)) + '</p>' +
      '<figure class="pd-cover-fig"><img src="' + t.portraitJpg + '" alt="">' +
      '<figcaption>CUT 00 · 2027年、お金の流れを読む占い師</figcaption></figure>' +
      '<blockquote class="pd-cover-quote">' + quote(rep, core) +
      '<cite>' + esc(t.name) + ' · 月霊四柱</cite></blockquote>' +
      '<p class="pd-cover-foot"><span>wolryeong-saju.vercel.app/ja</span>' +
      '<span>参考・娯楽用コンテンツ</span></p>' +
      '</section>';
  }

  function runhead(no, label) {
    return '<header class="pd-runhead"><span>月霊四柱 · PRIVATE WEALTH EDITION</span>' +
      '<span>' + no + ' — ' + esc(label) + '</span></header>';
  }

  function folio(no) {
    return '<footer class="pd-folio">— ' + no + ' —</footer>';
  }

  /* ---------- 컷신 레일 (좌·우 번갈아) ---------- */
  function rail(core, key, lineHtml, side, caption) {
    var c = cutOf(key);
    var t = tellerFor(core);
    if (!c || !lineHtml) return null;
    return {
      side: side === 'left' ? 'left' : 'right',
      html: '<aside class="pd-rail">' +
        '<figure class="pd-rail-fig">' +
        '<img src="' + c.jpg + '" alt="' + esc(c.alt) + '" width="900" height="1125">' +
        '<figcaption><b>' + esc(c.no) + '</b> ' + esc(caption || c.label) + '</figcaption>' +
        '</figure>' +
        '<div class="pd-rail-bubble">' +
        '<p class="pd-rail-who"><img class="pd-rail-face" src="' + t.faceJpg + '" alt="">' +
        '<span>' + esc(t.name) + 'のまとめ</span></p>' +
        '<p class="pd-rail-line">' + lineHtml + '</p>' +
        '</div></aside>'
    };
  }

  /* 레일이 있는 페이지 / 없는 페이지 공통 조립 */
  function shell(o) {
    var cls = 'pd-sheet pd-page' + (o.rail ? ' has-rail' : '') + (o.cls ? ' ' + o.cls : '');
    if (o.rail) cls += ' rail-' + o.rail.side;
    var body = o.rail
      ? '<div class="pd-pagebody">' + o.body + '</div>' + o.rail.html
      : o.body;
    return '<section class="' + cls + '">' +
      runhead(o.no, o.label) + body + (o.foot ? foot() : '') + folio(o.no) +
      '</section>';
  }

  /* 잡지 지면에 맞춰 한 문장만 (첫 문장이 없으면 max자에서 자른다) */
  function shorten(text, max) {
    var t = String(text || '');
    var m = t.match(/。|\. /);
    var i = m ? m.index : -1;
    if (i > 0 && i < max) return t.slice(0, i + 1);
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  /* 첫 문장(안내 문장)을 떼고 max자까지 — 4대 궁 본문처럼 도입문이 붙은 글에 쓴다 */
  function after(text, max) {
    var t = String(text || '');
    var m = t.match(/。|\. /);
    var i = m ? m.index : -1;
    if (i > 0 && i < 40) t = t.slice(i + (t.charAt(i) === '。' ? 1 : 2)).replace(/^\s+/, '');
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  /* ---------- 01. 사주 명식표 ---------- */
  function chart(core, rep) {
    var p = core.pillarName;
    var order = [];
    if (p.hour) order.push({ key: 'hour', label: '時柱', palace: '晩年・子ども' });
    order.push({ key: 'day', label: '日柱', palace: '自分・配偶者' });
    order.push({ key: 'month', label: '月柱', palace: '親・社会' });
    order.push({ key: 'year', label: '年柱', palace: '祖先・幼少期' });

    var cells = order.map(function (o) {
      var pl = p[o.key];
      var ssGan = pl.sipsungGan === '일간' ? '自分' : JA.tenGod(pl.sipsungGan);
      return '<div class="pd-pillar' + (o.key === 'day' ? ' is-day' : '') + '">' +
        '<p class="pd-pillar-head">' + o.label + '<span>' + o.palace + '</span></p>' +
        '<p class="pd-ss">' + esc(ssGan) + '</p>' +
        '<p class="pd-char">' + esc(JA.kanji(pl.ganHan)) + '</p>' +
        '<p class="pd-char">' + esc(JA.kanji(pl.jiHan)) + '</p>' +
        '<p class="pd-ss">' + esc(JA.tenGod(pl.sipsungJi)) + '</p>' +
        '<p class="pd-el">' + esc(JA.el(pl.elGan)) + ' · ' + esc(JA.el(pl.elJi)) + '</p>' +
        '</div>';
    }).join('');

    var els = rep.elements.map(function (e) {
      return '<span class="pd-el-chip"><i style="background:' + elColor(e.el) + '"></i>' + esc(JA.el(e.el)) +
        ' ' + e.count + '個 · ' + e.pct + '%</span>';
    }).join('');

    var st = rep.strength, ys = rep.yongsin;
    var body =
      '<h2 class="pd-h2"><b>01</b>命式表 — 八つの文字</h2>' +
      '<div class="pd-chart">' + cells + '</div>' +
      '<p class="pd-note">上下の小さな文字は、自分（日干）を基準に見たその文字の気の名前（通変星）です。' +
      (p.hour ? '' : '出生時刻が分からないため、時柱を除いた六つの文字で計算しました。') + '</p>' +
      '<div class="pd-el-row">' + els + '</div>' +
      '<div class="pd-keyline">' +
      '<p><b>自分の力</b> ' + esc(JA.strength(st.label)) + ' · 自分を支える力 ' + st.ratio + '%</p>' +
      '<p><b>用神</b> ' + esc(JA.el(ys.yongEl)) + ' · 一番力になる気</p>' +
      '<p><b>忌神</b> ' + esc(JA.el(ys.giEl)) + ' · 減らすとよい気</p>' +
      '<p><b>2027</b> ' + esc(rep.y2027.gan) + '·' + esc(rep.y2027.ji) + ' — ' + esc(rep.y2027.title) + '</p>' +
      '</div>' +
      '<div class="pd-cols">' +
      '<div class="pd-block"><h3 class="pd-sub-h">自分の力の強さ — ' + esc(JA.strength(st.label)) + '</h3>' +
      '<p class="pd-body">' + esc(st.body) + '</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">用神 — ' + esc(JA.el(ys.yongEl)) + '</h3>' +
      '<p class="pd-body">' + esc(ys.reason) + '</p>' +
      '<p class="pd-body"><b>方位</b> ' + esc(ys.rx.dir) + ' · <b>色</b> ' + esc(ys.rx.color) + '</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">2027年 丁未 — ' + esc(rep.y2027.title) + '</h3>' +
      '<p class="pd-body">' + esc(rep.y2027.body) + '</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">生まれ持った気質 — ' + esc(rep.ilju.title) + '</h3>' +
      '<p class="pd-body">' + esc(rep.ilju.body) + '</p></div>' +
      '</div>';

    return shell({
      no: '01', label: '命式',
      rail: rail(core, 'strength', line('strengthLine', rep, core), 'right'),
      body: body
    });
  }

  /* ---------- 02. 성격의 뼈대 — 격국 · 핵심 구조 ---------- */
  function gyeok(core, rep) {
    var wg = rep.wonguk || {};
    var gk = wg.gyeok;
    if (!gk) return '';
    var pats = (wg.patterns || []).map(function (pt) {
      return '<div class="pd-li"><span class="pd-k">' + esc(pt.name) + '</span>' +
        '<span class="pd-v">' + esc(pt.head) + '</span></div>';
    }).join('');
    var nature = '';
    if (wg.outer && wg.inner) {
      nature = '<div class="pd-grid2 pd-nature">' +
        '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">表</span>表に見える自分</p>' +
        '<p class="pd-card-lead">' + esc(wg.outer.head.replace(/^[^—]*— /, '')) + '</p>' +
        '<p class="pd-card-lead">' + esc(after(wg.outer.body, 150)) + '</p></div>' +
        '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">裏</span>内側に敷かれた自分</p>' +
        '<p class="pd-card-lead">' + esc(wg.inner.head.replace(/^[^—]*— /, '')) + '</p>' +
        '<p class="pd-card-lead">' + esc(after(wg.inner.body, 150)) + '</p></div></div>';
    }
    /* 십성 분포 — 어느 기운이 몇 개인지 한 줄로 */
    var ssMap = (rep.sipsung && rep.sipsung.map) || {};
    var ssKeys = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
    var ssChips = ssKeys.map(function (k) {
      var n = ssMap[k] || 0;
      return '<span class="pd-ss-chip' + (n ? ' is-on' : '') + '">' + esc(JA.tenGod(k)) + '<b>' + n + '</b></span>';
    }).join('');
    var ssRow = '<div class="pd-sub"><h3>通変星の分布 — 自分を基準に数えた八つの文字</h3>' +
      '<div class="pd-ss-chips">' + ssChips + '</div>' +
      '<p class="pd-note">数が多い気は繰り返し使うやり方、0の気はこの命式で空いている場所です。</p></div>';
    var body =
      '<h2 class="pd-h2"><b>02</b>性格の骨格 — 格局と核になる構造</h2>' +
      '<p class="pd-lead">' + esc(gk.head) + '</p>' +
      '<div class="pd-gyeok">' +
      '<p class="pd-gyeok-name">' + esc(JA.gyeok(gk.name)) + '<span>' + esc(JA.tenGod(gk.ss)) + ' · 月支の中心の気</span></p>' +
      '<p class="pd-body">' + esc(gk.body) + '</p>' +
      '</div>' +
      '<div class="pd-sub"><h3>命式の核になる構造</h3>' + pats + '</div>' +
      ssRow +
      nature;

    return shell({
      no: '02', label: '性格の骨格',
      rail: rail(core, 'structure', line('structureLine', rep, core), 'left'),
      body: body
    });
  }

  /* ---------- 03. 인생 네 구간 — 4대 궁 ---------- */
  function palaces(core, rep) {
    var wg = rep.wonguk || {};
    var list = wg.palaces || [];
    if (!list.length) return '';
    var rows = list.map(function (pl) {
      var row = (wg.rows || []).filter(function (r) { return r.key === pl.key; })[0];
      var gm = row && row.gongmang ? '<span class="pd-palace-gm">空亡</span>' : '';
      return '<div class="pd-palace">' +
        '<p class="pd-palace-head">' + esc(pl.title) +
        '<span>' + esc(pl.range) + '</span>' + gm + '</p>' +
        '<p class="pd-palace-k">' + esc(pl.head) + '</p>' +
        '<p class="pd-body">' + esc(after(pl.body, 210)) + '</p>' +
        '</div>';
    }).join('');
    var gmList = (wg.gongmang && wg.gongmang.pillars) || [];
    var gmNote = gmList.length
      ? '<p class="pd-note">空亡 — ' + esc(gmList.map(function (x) { return JA.pos(x); }).join('・')) + 'は空いていて、なかなか満たされない場所です。ここで得ようとするより、ほかの場所で満たすほうがよいでしょう。</p>'
      : '<p class="pd-note">四つの柱に空亡（空いていて満たされにくい場所）はかかっていません。</p>';
    var body =
      '<h2 class="pd-h2"><b>03</b>人生の四つの区間 — 年柱・月柱・日柱・時柱</h2>' +
      '<p class="pd-lead">幼少期の根、青年期の社会、中年の自分・配偶者、晩年の実り — 四つの柱が順に開きます。</p>' +
      rows + gmNote;

    return shell({
      no: '03', label: '人生の四つの区間',
      rail: rail(core, 'pillars', line('pillarsLine', rep, core), 'right'),
      body: body
    });
  }

  /* ---------- 04. 부딪히고 붙는 자리 — 합충형파해 · 신살 ---------- */
  function clash(core, rep) {
    var wg = rep.wonguk || {};
    var rel = (wg.relations || []);
    var sinsal = (wg.sinsal || []);
    var KIND = { good: '貴人', caution: '注意', neutral: '中立' };
    var cnt = { '합': 0, '충': 0, '형': 0, '파': 0, '해': 0 };
    rel.forEach(function (r) { if (cnt[r.type] != null) cnt[r.type]++; });
    var chips = [];
    if (cnt['합']) chips.push('<span class="pd-rel-chip is-stick">合 ' + cnt['합'] + '</span>');
    ['충', '형', '파', '해'].forEach(function (t) {
      if (cnt[t]) chips.push('<span class="pd-rel-chip is-break">' + relTypeJa(t) + ' ' + cnt[t] + '</span>');
    });

    var relRows = rel.slice(0, 6).map(function (r) {
      return '<div class="pd-rel">' +
        '<p class="pd-rel-head"><span class="pd-rel-type is-' + esc(r.type) + '">' + esc(relTypeJa(r.type)) + '</span>' +
        esc(JA.relation(r.name, r.type)) + '<em>' + esc(JA.t(r.a)) + (r.b ? '-' + esc(JA.t(r.b)) : '') + '</em></p>' +
        '<p class="pd-rel-b">' + esc(after(r.body, 96)) + '</p></div>';
    }).join('') || '<p class="pd-body">八つの文字同士が直接ぶつかったり結ばれたりする関係はありません。環境がつくる場で勝負が分かれます。</p>';

    var sinsalRows = sinsal.slice(0, 8).map(function (s) {
      return '<div class="pd-sinsal is-' + esc(s.kind) + '">' +
        '<p class="pd-sinsal-name">' + esc(sinsalJa(s.name)) + '<span></span></p>' +
        '<p class="pd-sinsal-k">' + esc(KIND[s.kind] || '') + ' · ' + esc(baseJa(s.base)) + '</p>' +
        '<p class="pd-sinsal-b">' + esc(after(s.head + '。' + s.body, 78)) + '</p></div>';
    }).join('') || '<p class="pd-body">命式に神殺は出ていません。貴人は人で満たせば大丈夫です。</p>';

    var body =
      '<h2 class="pd-h2"><b>04</b>ぶつかり、結びつく場所 — 合・沖・刑・破・害</h2>' +
      '<p class="pd-lead">文字同士が惹かれ合い、ぶつかる場所こそ、出来事が起こる場所です。</p>' +
      '<div class="pd-rel-chips">' + chips.join('') + '</div>' +
      '<div class="pd-sub"><h3>八つの文字同士の関係</h3>' + relRows + '</div>' +
      '<div class="pd-sub"><h3>自分の命式に実際にある神殺・貴人</h3>' +
      '<div class="pd-sinsals">' + sinsalRows + '</div></div>';
    return shell({
      no: '04', label: 'ぶつかり、結びつく場所',
      rail: rail(core, 'clash', line('clashLine', rep, core), 'left'),
      body: body
    });
  }

  /* ---------- 05. 10년의 흐름 — 대운 ---------- */
  function daeun(core, rep) {
    var d = rep.daeun;
    if (!d || !d.current) return '';
    var strip = (d.list || []).map(function (x, i) {
      var now = i === d.currentIndex;
      return '<div class="pd-dc tone-' + esc(x.tone) + (now ? ' is-now' : '') + '">' +
        '<p class="pd-dc-age">' + x.startAge + '–' + x.endAge + '</p>' +
        '<p class="pd-dc-char">' + esc(JA.pillar(x.label)) + '</p>' +
        '<p class="pd-dc-ss">' + esc(JA.tenGod(x.ganSS)) + '·' + esc(JA.tenGod(x.jiSS)) + '</p>' +
        '<p class="pd-dc-y">' + x.startYear + '</p>' +
        '</div>';
    }).join('');

    var next = (d.list || [])[d.currentIndex + 1];
    var nextCard = '<div class="pd-grid2 pd-next">' +
      '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">後</span>次の10年</p>' +
      '<p class="pd-card-lead">' + (next
        ? esc(JA.pillar(next.label) + ' · ' + next.startAge + '–' + next.endAge + '歳') + '<br>' +
          esc(JA.tenGod(next.ganSS) + '·' + JA.tenGod(next.jiSS)) + (next.ganTheme ? ' — ' + esc(next.ganTheme) : '')
        : 'この大運が最後の区間です。') + '</p></div>' +
      '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">年</span>2027年 丁未</p>' +
      '<p class="pd-card-lead">' + esc(rep.y2027.title) + ' — ' + esc(after(rep.y2027.body, 96)) + '</p></div></div>';

    var body =
      '<h2 class="pd-h2"><b>05</b>10年の流れ — 今の大運と次の大運</h2>' +      '<p class="pd-lead">' + esc(d.whoText) + ' · ' + esc(d.directionText) +
      ' — 大運数 ' + d.startAge + '歳 · 現在満' + d.age + '歳</p>' +
      '<div class="pd-daeun-strip">' + strip + '</div>' +
      '<p class="pd-note">左から10年単位。金色の枠が今立っている区間です。</p>' +
      '<div class="pd-sub"><h3>' + esc(d.head) + '</h3>' +
      '<p class="pd-body">' + esc(d.body) + '</p>' +
      '<p class="pd-body">' + esc(d.with2027) + '</p></div>' +
      nextCard +
      '<blockquote class="pd-pull">' + esc(d.current.tone === 'good'
        ? 'この10年は力が乗る期間。稼いで、次の大運へ渡そう。'
        : d.current.tone === 'bad'
          ? 'この10年は守る期間。広げるより、漏れを止めよう。'
          : 'この10年は淡々とした期間。準備した分だけ返ってくる。') +
      '<cite>月霊四柱 · 大運をもとに</cite></blockquote>';

    return shell({
      no: '05', label: '10年の流れ',
      rail: rail(core, 'daeun', line('daeunLine', rep, core), 'right'),
      body: body
    });
  }

  /* ---------- 06. 지금 고민 맞춤 처방 ---------- */
  function concernBlock(cn) {
    if (!cn) return '';
    var basis = cn.basis.map(function (t) { return '<p class="pd-body">' + esc(t) + '</p>'; }).join('');
    var moves = cn.moves.map(function (m) {
      return '<div class="pd-li"><span class="pd-k">' + esc(m.k) + '</span>' +
        '<span class="pd-v">' + esc(m.v) + '</span></div>';
    }).join('');
    var traps = cn.traps.map(function (t) {
      return '<div class="pd-li is-trap"><span class="pd-k">' + esc(t.k) + '</span>' +
        '<span class="pd-v">' + esc(t.v) + '</span></div>';
    }).join('');
    return shell({
      no: '06', label: 'オーダーメイドの処方',
      body: '<h2 class="pd-h2"><b>06</b>今の悩みへの処方 — ' + esc(cn.label) + '</h2>' +
        '<p class="pd-lead">' + esc(cn.lead) + '</p>' +
        '<div class="pd-cols">' + basis + '</div>' +
        '<div class="pd-sub"><h3>今やること</h3>' + moves + '</div>' +
        '<blockquote class="pd-pull">' + esc(cn.yearLine) + '<cite>2027年 丁未 · 自分の命式をもとに</cite></blockquote>' +
        '<div class="pd-sub"><h3>避けるべき落とし穴</h3>' + traps + '</div>' +
        '<div class="pd-timing"><p><b>いつ動くか</b> ' + esc(cn.timing) + '</p>' +
        '<p><b>気を満たす</b> ' + esc(cn.rxLine) + '</p></div>'
    });
  }

  /* ---------- 07. 돈 새는 구멍 & 보완 규칙 ---------- */
  function leakBlock(core, rep) {
    var lf = rep.leakFix;
    if (!lf) return '';
    var leaks = lf.leaks || [];
    var cards = leaks.map(function (x, i) {
      var wide = (i === leaks.length - 1 && leaks.length % 2 === 1) ? ' is-wide' : '';
      return '<div class="pd-card' + wide + '"><p class="pd-card-head"><span class="pd-mark-sm">漏</span>' + esc(x.title) + '</p>' +
        '<p class="pd-card-lead">' + esc(x.leak) + '</p></div>';
    }).join('');
    var fixes = lf.fixes.map(function (f) {
      return '<div class="pd-li"><span class="pd-k">' + esc(f.k) + '</span>' +
        '<span class="pd-v">' + esc(f.v) + '</span></div>';
    }).join('');
    var atk = (rep.wealth.attack || []).slice(0, 4).map(function (m) { return m.no + '月'; }).join('·');
    var dfn = (rep.wealth.defend || []).slice(0, 4).map(function (m) { return m.no + '月'; }).join('·');
    var bestM = rep.wealth.best;
    var timing = '<div class="pd-timing">' +
      '<p><b>攻めの区間</b> ' + (atk ? esc(atk) + ' — 契約・決済を進めてよい月' : 'はっきりした攻めの月はありません。12か月の表（09）で●4〜5個の月を選んでください。') + '</p>' +
      '<p><b>守りの区間</b> ' + (dfn ? esc(dfn) + ' — 署名・大きな支出を先送りする月' : '大きな守りの月はありません。') + '</p>' +
      (bestM ? '<p><b>一番よい月</b> ' + bestM.no + '月 ' + esc(JA.pillar(bestM.label)) + ' — ' + esc(bestM.title) + '</p>' : '') +
      '</div>';
    var body =
      '<h2 class="pd-h2"><b>07</b>お金が漏れる穴 &amp; 現実的な補完戦略</h2>' +
      '<p class="pd-lead">' + esc(lf.lead) + '</p>' +
      '<div class="pd-grid2">' + cards +
      '<div class="pd-card is-wide"><p class="pd-card-head"><span class="pd-mark-sm">契</span>2027年の契約・手付金リスク</p>' +
      '<p class="pd-card-lead">' + esc(lf.contract) + '</p></div></div>' +
      '<div class="pd-sub"><h3>現実的な補完処方 — 今日から使えるルール</h3>' + fixes + '</div>' +
      timing;

    return shell({
      no: '07', label: 'お金が漏れる穴',
      rail: rail(core, 'money-leak', line('leakLine', rep, core), 'left', 'お金が漏れる穴'),
      body: body
    });
  }

  /* ---------- 08. 4대 재물 영역 ---------- */
  function domains(core, rep) {
    var list = (rep.domains && rep.domains.list) || [];
    var lastGroup = null;
    var cards = list.map(function (d) {
      var bullets = d.bullets.slice(0, 2).map(function (b) {
        return '<div class="pd-li"><span class="pd-k">' + esc(b.k) + '</span>' +
          '<span class="pd-v">' + esc(b.v) + '</span></div>';
      }).join('');
      var groupLabel = '';
      if (d.group && d.group !== lastGroup) {
        lastGroup = d.group;
        groupLabel = '<p class="pd-group-label">' +
          (d.group === 'life' ? 'ニャンドサの総合運30' : 'ヤンドサの金運70') + '</p>';
      }
      var line = d.line
        ? '<p class="pd-card-line">' + (d.who === 'nyang' ? 'ニャンドサ' : 'ヤンドサ') + ' — “' + esc(d.line) + '”</p>'
        : '';
      return groupLabel + '<div class="pd-card">' +
        '<p class="pd-card-head"><span class="pd-mark-sm">' + esc(d.mark) + '</span>' + esc(d.title) + '</p>' +
        '<p class="pd-card-lead">' + esc(d.head) + '</p>' + line +
        bullets + '</div>';
    }).join('');
    var body =
      '<h2 class="pd-h2"><b>08</b>2027年 金運70・総合運30</h2>' +
      '<p class="pd-lead">金運70（キャッシュフロー・仕事・契約・不動産・パートナーとの縁・健康＝お金）をヤンドサが、総合運30（恋愛・健康・職場・学業）をニャンドサが読み解きます。</p>' +
      '<div class="pd-grid2">' + cards + '</div>' +
      '<blockquote class="pd-pull">住まいは、きみに足りない' + esc(JA.el(rep.yongsin.yongEl)) + 'の気の方位で選んで。マンションでも一戸建てでも、' +
      esc(rep.yongsin.rx.dir) + 'のほうがお金は漏れにくいよ。日当たりや駅近だけじゃなく、ハザードマップも見てね。<cite>月霊四柱 · 住まい選びの方位をもとに</cite></blockquote>';

    return shell({
      no: '08', label: '金運70・総合運30',
      rail: rail(core, 'realestate', line('estateLine', rep, core), 'right', '住まい・立地'),
      body: body
    });
  }

  /* ---------- 09. 12개월 ---------- */
  function months(rep) {
    var rows = rep.months.map(function (m) {
      var bars = '';
      for (var i = 1; i <= 5; i++) bars += '<i class="' + (i <= m.grade ? 'on' : '') + '"></i>';
      var fav = m.fav === 'yong' ? '用神' : m.fav === 'hui' ? '喜神' : m.fav === 'gi' ? '忌神' : '';
      return '<tr>' +
        '<td class="pd-m">' + m.no + '月<span>' + esc(JA.pillar(m.label)) + '</span></td>' +
        '<td class="pd-range">' + esc(m.range) + '</td>' +
        '<td class="pd-grade">' + bars + (fav ? '<em>' + fav + '</em>' : '') + '</td>' +
        '<td class="pd-mt">' + esc(m.title) + ' — ' + esc(m.actMoney) + '</td>' +
        '</tr>';
    }).join('');

    var quarters = '';
    try {
      quarters = rep.quarters.map(function (q) {
        return '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">' + esc(q.key) + '</span>' +
          esc(quarterJa(q.label)) + ' · ' + esc(q.head) + '</p>' +
          '<p class="pd-card-lead">' + esc(shorten(q.body, 58)) + '</p></div>';
      }).join('');
    } catch (e) { quarters = ''; }

    return shell({
      no: '09', label: '12か月',
      body: '<h2 class="pd-h2"><b>09</b>2027年12か月 — お金・契約のタイミング</h2>' +
        '<table class="pd-table"><thead><tr><th>月</th><th>区間</th><th>流れ</th><th>やること</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table>' +
        '<p class="pd-note">月の区切りはカレンダーではなく、季節が変わる日（節入り日）基準です。</p>' +
        (quarters ? '<div class="pd-sub"><h3>四つの区間の資金戦略</h3><div class="pd-quarters">' + quarters + '</div></div>' : '')
    });
  }

  /* ---------- 10. 365일 ---------- */
  function calendar(cal) {
    if (!cal) return '';
    var pick = function (arr) {
      return arr.length ? arr.map(function (d) { return d.d + '日'; }).join('·') : '–';
    };
    var rows = cal.months.map(function (mo) {
      return '<tr>' +
        '<td class="pd-m">' + mo.no + '月</td>' +
        '<td class="pd-good">' + mo.good + '日</td>' +
        '<td class="pd-care">' + mo.care + '日</td>' +
        '<td>' + pick(mo.bestDays) + '</td>' +
        '<td>' + pick(mo.careDays) + '</td>' +
        '</tr>';
    }).join('');

    var topGood = cal.summary.topGood.map(function (d) {
      return '<li><b>' + d.m + '/' + d.d + '</b> ' + esc(d.label) + ' · ' + esc(d.note) + '</li>';
    }).join('');
    var topCare = cal.summary.topCare.map(function (d) {
      return '<li><b>' + d.m + '/' + d.d + '</b> ' + esc(d.label) + ' · ' + esc(d.note) + '</li>';
    }).join('');

    return shell({
      no: '10', label: '365日の金運', foot: true,
      body: '<h2 class="pd-h2"><b>10</b>2027年365日の金運 — 大切な吉日・注意日</h2>' +
        '<p class="pd-sum">よい流れ <b>' + cal.summary.good + '日</b> · 普通 ' + cal.summary.mid +
        '日 · 慎重 <b>' + cal.summary.care + '日</b>（計 ' + cal.summary.total + '日）</p>' +
        '<table class="pd-table pd-table-cal"><thead><tr><th>月</th><th>よい日</th><th>慎重な日</th>' +
        '<th>主な吉日</th><th>注意日</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="pd-grid2 pd-toplists">' +
        '<div><p class="pd-sub-h">一番よい日</p><ul class="pd-list">' + topGood + '</ul></div>' +
        '<div><p class="pd-sub-h">一番気をつける日</p><ul class="pd-list">' + topCare + '</ul></div>' +
        '</div>'
    });
  }

  function foot() {
    return '<footer class="pd-foot">' +
      '<p>月霊四柱のレポートは、伝統的な命理学の計算ルールをプログラムに移した参考・娯楽用コンテンツです。' +
      '医療・法律・投資の判断の根拠にはできず、どんな結果も未来を保証しません。</p>' +
      '<p class="pd-foot-mark">月霊四柱 · PRIVATE WEALTH EDITION · © 2026 月霊四柱 · wolryeong-saju.vercel.app/ja</p>' +
      '</footer>';
  }

  /* ---------- 조립 ---------- */
  function build(o) {
    if (!o || !o.core || !o.rep) return '';
    var body = '<article class="pd-doc">' +
      cover(o.core, o.rep) +
      chart(o.core, o.rep) +
      gyeok(o.core, o.rep) +
      palaces(o.core, o.rep) +
      clash(o.core, o.rep) +
      daeun(o.core, o.rep) +
      concernBlock(o.concern) +
      leakBlock(o.core, o.rep) +
      domains(o.core, o.rep) +
      months(o.rep) +
      calendar(o.cal);
    body += '</article>';
    return body;
  }

  root.PrintDoc = { build: build, version: 'v5-magazine-rail' };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PrintDoc;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
