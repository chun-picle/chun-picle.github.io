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
    s += i.timeUnknown ? ' · 시각 미상' : ' ' + pad(i.hour) + ':' + pad(i.minute);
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
      name: '양도사 · 냥도사'
    };
  }

  /* 컷신 한 장 — 화면(index.html)과 같은 파일·같은 번호 */
  function cutOf(key) {
    if (Cuts() && Cuts().cutOf) return Cuts().cutOf(key);
    return null;
  }

  function quote(rep, core) {
    if (Cuts()) return Cuts().coverQuote(rep, genderOf(core));
    return '“벌어도 벌어도 통장이 비는 이유는 사주에 적혀 있습니다.”';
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
    var gtxt = core.input.gender === 'm' ? '남성' : '여성';
    return '<section class="pd-sheet pd-cover">' +
      '<div class="pd-cover-top">' +
      '<p class="pd-masthead pd-brand"><span class="pd-mast-mark">月令</span>' +
      '<span class="pd-mast-en">PRIVATE WEALTH EDITION</span></p>' +
      '<p class="pd-issue">VOL. 01 · 丁未 2027</p>' +
      '</div>' +
      '<p class="pd-kicker">돈 · 사업 · 계약 · 부동산 — 2027 소장용 리포트</p>' +
      '<h1 class="pd-cover-title">벌어도 벌어도<br><em>통장이 비는 이유</em></h1>' +
      '<p class="pd-cover-deck"><b>' + esc(p.name) + '일주 · ' + esc(rep.dayMaster.name) + '</b> · ' +
      gtxt + ' · ' + esc(dateStr(core)) + '</p>' +
      '<figure class="pd-cover-fig"><img src="' + t.portraitJpg + '" alt="">' +
      '<figcaption>CUT 00 · 2027, 돈의 흐름을 읽는 사주가</figcaption></figure>' +
      '<blockquote class="pd-cover-quote">' + quote(rep, core) +
      '<cite>' + esc(t.name) + ' · 월령 月令</cite></blockquote>' +
      '<p class="pd-cover-foot"><span>wolryeong-saju.vercel.app</span>' +
      '<span>참고·오락용 콘텐츠</span></p>' +
      '</section>';
  }

  function runhead(no, label) {
    return '<header class="pd-runhead"><span>月令 · PRIVATE WEALTH EDITION</span>' +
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
        '<span>' + esc(t.name) + '의 요약</span></p>' +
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
    var i = t.indexOf('. ');
    if (i > 0 && i < max) return t.slice(0, i + 1);
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  /* 첫 문장(안내 문장)을 떼고 max자까지 — 4대 궁 본문처럼 도입문이 붙은 글에 쓴다 */
  function after(text, max) {
    var t = String(text || '');
    var i = t.indexOf('. ');
    if (i > 0 && i < 40) t = t.slice(i + 2);
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  /* ---------- 01. 사주 명식표 ---------- */
  function chart(core, rep) {
    var p = core.pillarName;
    var order = [];
    if (p.hour) order.push({ key: 'hour', label: '시주', palace: '말년·자녀' });
    order.push({ key: 'day', label: '일주', palace: '나·배우자' });
    order.push({ key: 'month', label: '월주', palace: '부모·사회' });
    order.push({ key: 'year', label: '년주', palace: '조상·초년' });

    var cells = order.map(function (o) {
      var pl = p[o.key];
      var ssGan = pl.sipsungGan === '일간' ? '나' : pl.sipsungGan;
      return '<div class="pd-pillar' + (o.key === 'day' ? ' is-day' : '') + '">' +
        '<p class="pd-pillar-head">' + o.label + '<span>' + o.palace + '</span></p>' +
        '<p class="pd-ss">' + esc(ssGan) + '</p>' +
        '<p class="pd-char">' + esc(pl.ganHan) + '</p>' +
        '<p class="pd-char">' + esc(pl.jiHan) + '</p>' +
        '<p class="pd-ss">' + esc(pl.sipsungJi) + '</p>' +
        '<p class="pd-el">' + esc(pl.elGan) + ' · ' + esc(pl.elJi) + '</p>' +
        '</div>';
    }).join('');

    var els = rep.elements.map(function (e) {
      return '<span class="pd-el-chip"><i style="background:' + elColor(e.el) + '"></i>' + esc(e.el) +
        '(' + esc(e.han) + ') ' + e.count + '개 · ' + e.pct + '%</span>';
    }).join('');

    var st = rep.strength, ys = rep.yongsin;
    var body =
      '<h2 class="pd-h2"><b>01</b>사주 명식표 — 여덟 글자</h2>' +
      '<div class="pd-chart">' + cells + '</div>' +
      '<p class="pd-note">위·아래 작은 글씨는 나(일간)를 기준으로 본 그 글자의 기운 이름(십성)입니다.' +
      (p.hour ? '' : ' 출생 시각을 몰라 시주를 뺀 여섯 글자로 계산했습니다.') + '</p>' +
      '<div class="pd-el-row">' + els + '</div>' +
      '<div class="pd-keyline">' +
      '<p><b>내 힘</b> ' + esc(st.label) + ' · 나를 돕는 힘 ' + st.ratio + '%</p>' +
      '<p><b>용신</b> ' + esc(ys.yongEl) + '(' + esc(ys.yongHan) + ') · 가장 힘이 되는 기운</p>' +
      '<p><b>기신</b> ' + esc(ys.giEl) + '(' + esc(ys.giHan) + ') · 줄이면 좋은 기운</p>' +
      '<p><b>2027</b> ' + esc(rep.y2027.gan) + '·' + esc(rep.y2027.ji) + ' — ' + esc(rep.y2027.title) + '</p>' +
      '</div>' +
      '<div class="pd-cols">' +
      '<div class="pd-block"><h3 class="pd-sub-h">내 힘의 세기 — ' + esc(st.label) + '</h3>' +
      '<p class="pd-body">' + esc(st.body) + '</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">용신 — ' + esc(ys.yongEl) + '(' + esc(ys.yongHan) + ')</h3>' +
      '<p class="pd-body">' + esc(ys.reason) + '</p>' +
      '<p class="pd-body"><b>방위</b> ' + esc(ys.rx.dir) + ' · <b>색</b> ' + esc(ys.rx.color) + '</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">2027 정미년 — ' + esc(rep.y2027.title) + '</h3>' +
      '<p class="pd-body">' + esc(rep.y2027.body) + '</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">타고난 기질 — ' + esc(rep.ilju.title) + '</h3>' +
      '<p class="pd-body">' + esc(rep.ilju.body) + '</p></div>' +
      '</div>';

    return shell({
      no: '01', label: '사주 명식',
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
        '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">表</span>겉으로 보이는 나</p>' +
        '<p class="pd-card-lead">' + esc(wg.outer.head.replace(/^겉으로 보이는 나 — /, '')) + '</p>' +
        '<p class="pd-card-lead">' + esc(after(wg.outer.body, 150)) + '</p></div>' +
        '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">裏</span>속에 깔린 나</p>' +
        '<p class="pd-card-lead">' + esc(wg.inner.head.replace(/^속에 깔린 나 — /, '')) + '</p>' +
        '<p class="pd-card-lead">' + esc(after(wg.inner.body, 150)) + '</p></div></div>';
    }
    /* 십성 분포 — 어느 기운이 몇 개인지 한 줄로 */
    var ssMap = (rep.sipsung && rep.sipsung.map) || {};
    var ssKeys = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
    var ssChips = ssKeys.map(function (k) {
      var n = ssMap[k] || 0;
      return '<span class="pd-ss-chip' + (n ? ' is-on' : '') + '">' + esc(k) + '<b>' + n + '</b></span>';
    }).join('');
    var ssRow = '<div class="pd-sub"><h3>십성 분포 — 나를 기준으로 센 여덟 글자</h3>' +
      '<div class="pd-ss-chips">' + ssChips + '</div>' +
      '<p class="pd-note">개수가 많은 기운이 반복해서 쓰는 방식, 0인 기운이 이 사주에서 비어 있는 자리입니다.</p></div>';
    var body =
      '<h2 class="pd-h2"><b>02</b>성격의 뼈대 — 격국과 핵심 구조</h2>' +
      '<p class="pd-lead">' + esc(gk.head) + '</p>' +
      '<div class="pd-gyeok">' +
      '<p class="pd-gyeok-name">' + esc(gk.name) + '<span>' + esc(gk.ss) + ' · 월지 중심 기운</span></p>' +
      '<p class="pd-body">' + esc(gk.body) + '</p>' +
      '</div>' +
      '<div class="pd-sub"><h3>사주 핵심 구조</h3>' + pats + '</div>' +
      ssRow +
      nature;

    return shell({
      no: '02', label: '성격의 뼈대',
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
      var gm = row && row.gongmang ? '<span class="pd-palace-gm">공망</span>' : '';
      return '<div class="pd-palace">' +
        '<p class="pd-palace-head">' + esc(pl.title) +
        '<span>' + esc(pl.range) + '</span>' + gm + '</p>' +
        '<p class="pd-palace-k">' + esc(pl.head) + '</p>' +
        '<p class="pd-body">' + esc(after(pl.body, 210)) + '</p>' +
        '</div>';
    }).join('');
    var gmList = (wg.gongmang && wg.gongmang.pillars) || [];
    var gmNote = gmList.length
      ? '<p class="pd-note">공망(空亡) — ' + esc(gmList.join('·')) + '은 비어서 잘 채워지지 않는 자리입니다. 여기서 얻으려 하기보다 다른 자리에서 채우는 편이 낫습니다.</p>'
      : '<p class="pd-note">네 기둥에는 공망(비어서 잘 채워지지 않는 자리)이 걸리지 않았습니다.</p>';
    var body =
      '<h2 class="pd-h2"><b>03</b>인생 네 구간 — 년주·월주·일주·시주</h2>' +
      '<p class="pd-lead">초년의 뿌리, 청년의 사회, 중년의 나·배우자, 말년의 결실 — 네 기둥이 순서대로 열립니다.</p>' +
      rows + gmNote;

    return shell({
      no: '03', label: '인생 네 구간',
      rail: rail(core, 'pillars', line('pillarsLine', rep, core), 'right'),
      body: body
    });
  }

  /* ---------- 04. 부딪히고 붙는 자리 — 합충형파해 · 신살 ---------- */
  function clash(core, rep) {
    var wg = rep.wonguk || {};
    var rel = (wg.relations || []);
    var sinsal = (wg.sinsal || []);
    var KIND = { good: '귀인', caution: '주의', neutral: '중립' };
    var cnt = { '합': 0, '충': 0, '형': 0, '파': 0, '해': 0 };
    rel.forEach(function (r) { if (cnt[r.type] != null) cnt[r.type]++; });
    var chips = [];
    if (cnt['합']) chips.push('<span class="pd-rel-chip is-stick">합 ' + cnt['합'] + '</span>');
    ['충', '형', '파', '해'].forEach(function (t) {
      if (cnt[t]) chips.push('<span class="pd-rel-chip is-break">' + t + ' ' + cnt[t] + '</span>');
    });

    var relRows = rel.slice(0, 6).map(function (r) {
      return '<div class="pd-rel">' +
        '<p class="pd-rel-head"><span class="pd-rel-type is-' + esc(r.type) + '">' + esc(r.type) + '</span>' +
        esc(r.name) + '<em>' + esc(r.a) + (r.b ? '-' + esc(r.b) : '') + '</em></p>' +
        '<p class="pd-rel-b">' + esc(after(r.body, 96)) + '</p></div>';
    }).join('') || '<p class="pd-body">여덟 글자끼리 직접 부딪히거나 묶이는 관계는 없습니다. 환경이 만든 판에서 승부가 갈립니다.</p>';

    var sinsalRows = sinsal.slice(0, 8).map(function (s) {
      return '<div class="pd-sinsal is-' + esc(s.kind) + '">' +
        '<p class="pd-sinsal-name">' + esc(s.name) + '<span>' + esc(s.han) + '</span></p>' +
        '<p class="pd-sinsal-k">' + esc(KIND[s.kind] || '') + ' · ' + esc(s.base) + '</p>' +
        '<p class="pd-sinsal-b">' + esc(after(s.head + '. ' + s.body, 78)) + '</p></div>';
    }).join('') || '<p class="pd-body">원국에 잡히는 신살이 없습니다. 귀인은 사람으로 채우면 됩니다.</p>';

    var body =
      '<h2 class="pd-h2"><b>04</b>부딪히고 붙는 자리 — 합·충·형·파·해</h2>' +
      '<p class="pd-lead">글자끼리 끌리고 부딪히는 자리가 곧 사건이 나는 자리입니다.</p>' +
      '<div class="pd-rel-chips">' + chips.join('') + '</div>' +
      '<div class="pd-sub"><h3>여덟 글자끼리의 관계</h3>' + relRows + '</div>' +
      '<div class="pd-sub"><h3>내 사주에 실제로 있는 신살·귀인</h3>' +
      '<div class="pd-sinsals">' + sinsalRows + '</div></div>';
    return shell({
      no: '04', label: '부딪히고 붙는 자리',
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
        '<p class="pd-dc-char">' + esc(x.label) + '</p>' +
        '<p class="pd-dc-ss">' + esc(x.ganSS) + '·' + esc(x.jiSS) + '</p>' +
        '<p class="pd-dc-y">' + x.startYear + '</p>' +
        '</div>';
    }).join('');

    var next = (d.list || [])[d.currentIndex + 1];
    var nextCard = '<div class="pd-grid2 pd-next">' +
      '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">後</span>다음 10년</p>' +
      '<p class="pd-card-lead">' + (next
        ? esc(next.label + ' · ' + next.startAge + '–' + next.endAge + '세') + '<br>' +
          esc(next.ganSS + '·' + next.jiSS) + (next.ganTheme ? ' — ' + esc(next.ganTheme) : '')
        : '이 대운이 마지막 구간입니다.') + '</p></div>' +
      '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">年</span>2027 정미년</p>' +
      '<p class="pd-card-lead">' + esc(rep.y2027.title) + ' — ' + esc(after(rep.y2027.body, 96)) + '</p></div></div>';

    var body =
      '<h2 class="pd-h2"><b>05</b>10년의 흐름 — 지금 대운과 다음 대운</h2>' +      '<p class="pd-lead">' + esc(d.whoText) + ' · ' + esc(d.directionText) +
      ' — 대운수 ' + d.startAge + '세 · 지금 만 ' + d.age + '세</p>' +
      '<div class="pd-daeun-strip">' + strip + '</div>' +
      '<p class="pd-note">왼쪽부터 10년 단위. 금색 테두리가 지금 서 있는 구간입니다.</p>' +
      '<div class="pd-sub"><h3>' + esc(d.head) + '</h3>' +
      '<p class="pd-body">' + esc(d.body) + '</p>' +
      '<p class="pd-body">' + esc(d.with2027) + '</p></div>' +
      nextCard +
      '<blockquote class="pd-pull">' + esc(d.current.tone === 'good'
        ? '이 10년은 힘이 실리는 구간 — 벌어서 다음 대운에 넘겨라.'
        : d.current.tone === 'bad'
          ? '이 10년은 지키는 구간 — 확장보다 새는 곳을 막아라.'
          : '이 10년은 담백한 구간 — 준비한 만큼만 나온다.') +
      '<cite>월령 · 대운 기준</cite></blockquote>';

    return shell({
      no: '05', label: '10년의 흐름',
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
      no: '06', label: '맞춤 처방',
      body: '<h2 class="pd-h2"><b>06</b>지금 고민 맞춤 처방 — ' + esc(cn.label) + '</h2>' +
        '<p class="pd-lead">' + esc(cn.lead) + '</p>' +
        '<div class="pd-cols">' + basis + '</div>' +
        '<div class="pd-sub"><h3>지금 할 일</h3>' + moves + '</div>' +
        '<blockquote class="pd-pull">' + esc(cn.yearLine) + '<cite>2027 정미년 · 내 사주 기준</cite></blockquote>' +
        '<div class="pd-sub"><h3>피해야 할 함정</h3>' + traps + '</div>' +
        '<div class="pd-timing"><p><b>언제 움직일까</b> ' + esc(cn.timing) + '</p>' +
        '<p><b>기운 채우기</b> ' + esc(cn.rxLine) + '</p></div>'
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
    var atk = (rep.wealth.attack || []).slice(0, 4).map(function (m) { return m.no + '월'; }).join('·');
    var dfn = (rep.wealth.defend || []).slice(0, 4).map(function (m) { return m.no + '월'; }).join('·');
    var bestM = rep.wealth.best;
    var timing = '<div class="pd-timing">' +
      '<p><b>공격 구간</b> ' + (atk ? esc(atk) + ' — 계약·결제를 밀어도 되는 달' : '뚜렷한 공격 달이 없습니다. 12개월 표(09)에서 4~5칸 달을 고르세요.') + '</p>' +
      '<p><b>방어 구간</b> ' + (dfn ? esc(dfn) + ' — 서명·큰 지출을 미룰 달' : '큰 방어 달이 없습니다.') + '</p>' +
      (bestM ? '<p><b>가장 좋은 달</b> ' + bestM.no + '월 ' + esc(bestM.label) + ' — ' + esc(bestM.title) + '</p>' : '') +
      '</div>';
    var body =
      '<h2 class="pd-h2"><b>07</b>돈 새는 구멍 &amp; 현실 보완 전략</h2>' +
      '<p class="pd-lead">' + esc(lf.lead) + '</p>' +
      '<div class="pd-grid2">' + cards +
      '<div class="pd-card is-wide"><p class="pd-card-head"><span class="pd-mark-sm">契</span>2027년 계약·명의 리스크</p>' +
      '<p class="pd-card-lead">' + esc(lf.contract) + '</p></div></div>' +
      '<div class="pd-sub"><h3>현실 보완 처방 — 오늘부터 적용할 규칙</h3>' + fixes + '</div>' +
      timing;

    return shell({
      no: '07', label: '돈 새는 구멍',
      rail: rail(core, 'money-leak', line('leakLine', rep, core), 'left', '돈 새는 구멍'),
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
          (d.group === 'life' ? '냥도사의 일반 운세 30' : '양도사의 돈복 70') + '</p>';
      }
      var line = d.line
        ? '<p class="pd-card-line">' + (d.who === 'nyang' ? '냥도사' : '양도사') + ' — “' + esc(d.line) + '”</p>'
        : '';
      return groupLabel + '<div class="pd-card">' +
        '<p class="pd-card-head"><span class="pd-mark-sm">' + esc(d.mark) + '</span>' + esc(d.title) + '</p>' +
        '<p class="pd-card-lead">' + esc(d.head) + '</p>' + line +
        bullets + '</div>';
    }).join('');
    var body =
      '<h2 class="pd-h2"><b>08</b>2027년 돈복 70 · 운세 30</h2>' +
      '<p class="pd-lead">양도사가 돈복 70(현금흐름·사업·계약·부동산·배우자 인연·건강이 돈이다)을, 냥도사가 일반 운세 30(연애·건강·직장·학업)을 풉니다.</p>' +
      '<div class="pd-grid2">' + cards + '</div>' +
      '<blockquote class="pd-pull">부동산은 네게 부족한 ' + esc(rep.yongsin.yongEl) + ' 기운의 방위에서 사라. ' +
      esc(rep.yongsin.rx.dir) + ' 쪽이 네 돈을 덜 흘린다.<cite>월령 · 부동산 방위 기준</cite></blockquote>';

    return shell({
      no: '08', label: '돈복 70 · 운세 30',
      rail: rail(core, 'realestate', line('estateLine', rep, core), 'right', '부동산·입지'),
      body: body
    });
  }

  /* ---------- 09. 12개월 ---------- */
  function months(rep) {
    var rows = rep.months.map(function (m) {
      var bars = '';
      for (var i = 1; i <= 5; i++) bars += '<i class="' + (i <= m.grade ? 'on' : '') + '"></i>';
      var fav = m.fav === 'yong' ? '용신' : m.fav === 'hui' ? '희신' : m.fav === 'gi' ? '기신' : '';
      return '<tr>' +
        '<td class="pd-m">' + m.no + '월<span>' + esc(m.label) + '</span></td>' +
        '<td class="pd-range">' + esc(m.range) + '</td>' +
        '<td class="pd-grade">' + bars + (fav ? '<em>' + fav + '</em>' : '') + '</td>' +
        '<td class="pd-mt">' + esc(m.title) + ' — ' + esc(m.actMoney) + '</td>' +
        '</tr>';
    }).join('');

    var quarters = '';
    try {
      quarters = rep.quarters.map(function (q) {
        return '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">' + esc(q.key) + '</span>' +
          esc(q.label) + ' · ' + esc(q.head) + '</p>' +
          '<p class="pd-card-lead">' + esc(shorten(q.body, 58)) + '</p></div>';
      }).join('');
    } catch (e) { quarters = ''; }

    return shell({
      no: '09', label: '12개월',
      body: '<h2 class="pd-h2"><b>09</b>2027년 12개월 — 돈·계약 타이밍</h2>' +
        '<table class="pd-table"><thead><tr><th>달</th><th>구간</th><th>흐름</th><th>할 일</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table>' +
        '<p class="pd-note">월 구분은 달력이 아니라 계절이 바뀌는 날(절입일) 기준입니다.</p>' +
        (quarters ? '<div class="pd-sub"><h3>네 구간 자금 전략</h3><div class="pd-quarters">' + quarters + '</div></div>' : '')
    });
  }

  /* ---------- 10. 365일 ---------- */
  function calendar(cal) {
    if (!cal) return '';
    var pick = function (arr) {
      return arr.length ? arr.map(function (d) { return d.d + '일'; }).join('·') : '–';
    };
    var rows = cal.months.map(function (mo) {
      return '<tr>' +
        '<td class="pd-m">' + mo.no + '월</td>' +
        '<td class="pd-good">' + mo.good + '일</td>' +
        '<td class="pd-care">' + mo.care + '일</td>' +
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
      no: '10', label: '365일', foot: true,
      body: '<h2 class="pd-h2"><b>10</b>2027년 365일 재물운 — 핵심 길일·주의일</h2>' +
        '<p class="pd-sum">좋은 흐름 <b>' + cal.summary.good + '일</b> · 보통 ' + cal.summary.mid +
        '일 · 신중 <b>' + cal.summary.care + '일</b> (총 ' + cal.summary.total + '일)</p>' +
        '<table class="pd-table pd-table-cal"><thead><tr><th>달</th><th>좋은 날</th><th>신중한 날</th>' +
        '<th>주요 길일</th><th>주의일</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="pd-grid2 pd-toplists">' +
        '<div><p class="pd-sub-h">가장 좋은 날</p><ul class="pd-list">' + topGood + '</ul></div>' +
        '<div><p class="pd-sub-h">가장 조심할 날</p><ul class="pd-list">' + topCare + '</ul></div>' +
        '</div>'
    });
  }

  function foot() {
    return '<footer class="pd-foot">' +
      '<p>월령의 리포트는 전통 명리학의 계산 규칙을 프로그램으로 옮긴 참고·오락용 콘텐츠입니다. ' +
      '의료·법률·투자 판단의 근거로 쓸 수 없으며, 어떤 결과도 미래를 보장하지 않습니다.</p>' +
      '<p class="pd-foot-mark">月令 · PRIVATE WEALTH EDITION · © 2026 월령 · wolryeong-saju.vercel.app</p>' +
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
