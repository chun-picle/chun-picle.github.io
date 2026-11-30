/* ============================================================
 * 월령 · PDF 소장용 문서 (printdoc.js) — v5 매거진 에디션
 *
 * 화면의 카드·버튼을 인쇄용으로 다시 짜지 않고, 리포트 계산 결과(core·rep)에서
 * 「月令 · PRIVATE WEALTH EDITION」 한 권을 새로 조립한다.
 *  - 표지(마스트헤드·풀쿼트·일러스트) → 명식 → 처방 → 4대 영역 → 12개월 → 365일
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

  function tellerFor(core) {
    var g = (core.input && core.input.gender) === 'm' ? 'm' : 'f';
    if (Cuts()) return Cuts().tellerOf(g);
    return {
      key: g,
      portraitJpg: g === 'm' ? 'assets/img/intro-f.jpg?v=20261130e' : 'assets/img/intro-1.jpg?v=20261130e',
      faceJpg: g === 'm' ? 'assets/img/face-f.jpg?v=20261130e' : 'assets/img/face-m.jpg?v=20261130e',
      name: g === 'm' ? '여자 사주가' : '남자 사주가'
    };
  }

  function quote(rep, core) {
    var g = (core.input && core.input.gender) === 'm' ? 'm' : 'f';
    if (Cuts()) return Cuts().coverQuote(rep, g);
    return '“벌어도 벌어도 통장이 비는 이유는 사주에 적혀 있습니다.”';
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
    return '<section class="pd-sheet pd-page">' +
      runhead('01', '사주 명식') +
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
      '<p class="pd-body">' + esc(st.body) + '</p>' +
      '<p class="pd-body"><b>나를 돕는 힘 ' + st.ratio + '%</b> · 빠져나가는 힘 ' + (100 - st.ratio) + '%</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">용신 — ' + esc(ys.yongEl) + '(' + esc(ys.yongHan) + ')</h3>' +
      '<p class="pd-body">' + esc(ys.reason) + '</p>' +
      '<p class="pd-body"><b>방위</b> ' + esc(ys.rx.dir) + ' · <b>색</b> ' + esc(ys.rx.color) + '</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">2027 정미년 — ' + esc(rep.y2027.title) + '</h3>' +
      '<p class="pd-body">' + esc(rep.y2027.body) + '</p></div>' +
      '<div class="pd-block"><h3 class="pd-sub-h">타고난 기질 — ' + esc(rep.ilju.title) + '</h3>' +
      '<p class="pd-body">' + esc(rep.ilju.body) + '</p></div>' +
      '</div>' +
      '<div class="pd-bubble">' +
      '<img src="' + tellerFor(core).faceJpg + '" alt="">' +
      '<div><p class="pd-bubble-k">' + esc(tellerFor(core).name) + '의 한마디</p>' +
      '<p>' + esc(rep.leakFix.head) + ' — 이 자리부터 보자. 네 사주는 벌이는 힘보다 지키는 순서가 문제야.</p></div>' +
      '</div>' +
      folio('01') +
      '</section>';
  }

  /* ---------- 02. 지금 고민 맞춤 처방 ---------- */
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
    return '<section class="pd-sheet pd-page">' +
      runhead('02', '맞춤 처방') +
      '<h2 class="pd-h2"><b>02</b>지금 고민 맞춤 처방 — ' + esc(cn.label) + '</h2>' +
      '<p class="pd-lead">' + esc(cn.lead) + '</p>' +
      '<div class="pd-cols">' + basis + '</div>' +
      '<div class="pd-sub"><h3>지금 할 일</h3>' + moves + '</div>' +
      '<blockquote class="pd-pull">' + esc(cn.yearLine) + '<cite>2027 정미년 · 내 사주 기준</cite></blockquote>' +
      '<div class="pd-sub"><h3>피해야 할 함정</h3>' + traps + '</div>' +
      '<div class="pd-timing"><p><b>언제 움직일까</b> ' + esc(cn.timing) + '</p>' +
      '<p><b>기운 채우기</b> ' + esc(cn.rxLine) + '</p></div>' +
      folio('02') +
      '</section>';
  }

  /* ---------- 03. 돈 새는 구멍 & 보완 규칙 ---------- */
  function leakBlock(core, rep) {
    var lf = rep.leakFix;
    if (!lf) return '';
    var cards = lf.leaks.map(function (x) {
      return '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">漏</span>' + esc(x.title) + '</p>' +
        '<p class="pd-card-lead">' + esc(x.leak) + '</p></div>';
    }).join('');
    var fixes = lf.fixes.map(function (f) {
      return '<div class="pd-li"><span class="pd-k">' + esc(f.k) + '</span>' +
        '<span class="pd-v">' + esc(f.v) + '</span></div>';
    }).join('');
    return '<section class="pd-sheet pd-page">' +
      runhead('03', '돈 새는 구멍') +
      '<h2 class="pd-h2"><b>03</b>돈 새는 구멍 &amp; 현실 보완 전략</h2>' +
      '<p class="pd-lead">' + esc(lf.lead) + '</p>' +
      '<div class="pd-grid2">' + cards +
      '<div class="pd-card"><p class="pd-card-head"><span class="pd-mark-sm">契</span>2027년 계약·명의 리스크</p>' +
      '<p class="pd-card-lead">' + esc(lf.contract) + '</p></div></div>' +
      '<figure class="pd-fig"><img src="assets/img/cut-money-leak.jpg?v=20261130e" alt="">' +
      '<figcaption>CUT 01 · 황금 저울과 붉은 실 — 돈이 새는 자리</figcaption></figure>' +
      '<div class="pd-sub"><h3>현실 보완 처방 — 오늘부터 적용할 규칙</h3>' + fixes + '</div>' +
      '<div class="pd-bubble"><img src="' + tellerFor(core).faceJpg + '" alt="">' +
      '<div><p class="pd-bubble-k">' + esc(tellerFor(core).name) + '의 한마디</p>' +
      '<p>돈은 버는 순서보다 막는 순서가 먼저야. 위 네 줄만 지켜도 새는 양이 눈에 띄게 줄어.</p></div></div>' +
      folio('03') +
      '</section>';
  }

  /* ---------- 04. 4대 재물 영역 ---------- */
  function domains(rep) {
    var list = (rep.domains && rep.domains.list) || [];
    var cards = list.map(function (d) {
      var bullets = d.bullets.slice(0, 3).map(function (b) {
        return '<div class="pd-li"><span class="pd-k">' + esc(b.k) + '</span>' +
          '<span class="pd-v">' + esc(b.v) + '</span></div>';
      }).join('');
      return '<div class="pd-card">' +
        '<p class="pd-card-head"><span class="pd-mark-sm">' + esc(d.mark) + '</span>' + esc(d.title) + '</p>' +
        '<p class="pd-card-lead">' + esc(d.head) + '</p>' +
        bullets + '</div>';
    }).join('');
    return '<section class="pd-sheet pd-page">' +
      runhead('04', '4대 재물 영역') +
      '<h2 class="pd-h2"><b>04</b>2027년 4대 재물 영역</h2>' +
      '<p class="pd-lead">현금흐름·투자 · 사업·수익모델 · 계약·문서·리스크 · 부동산·자산 증식 — 네 갈래로 2027 정미년을 풉니다.</p>' +
      '<div class="pd-grid2">' + cards + '</div>' +
      '<figure class="pd-fig"><img src="assets/img/cut-realestate.jpg?v=20261130e" alt="">' +
      '<figcaption>CUT 02 · 배산임수와 나침반 — 2027 부동산·입지</figcaption></figure>' +
      '<blockquote class="pd-pull">부동산은 네게 부족한 ' + esc(rep.yongsin.yongEl) + ' 기운의 방위에서 사라. ' +
      esc(rep.yongsin.rx.dir) + ' 쪽이 네 돈을 덜 흘린다.<cite>월령 · 부동산 방위 기준</cite></blockquote>' +
      folio('04') +
      '</section>';
  }

  /* 잡지 지면에 맞춰 한 문장만 (첫 문장이 없으면 58자에서 자른다) */
  function shorten(text, max) {
    var t = String(text || '');
    var i = t.indexOf('. ');
    if (i > 0 && i < max) return t.slice(0, i + 1);
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  /* ---------- 05. 12개월 ---------- */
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

    return '<section class="pd-sheet pd-page">' +
      runhead('05', '12개월') +
      '<h2 class="pd-h2"><b>05</b>2027년 12개월 — 돈·계약 타이밍</h2>' +
      '<table class="pd-table"><thead><tr><th>달</th><th>구간</th><th>흐름</th><th>할 일</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<p class="pd-note">월 구분은 달력이 아니라 계절이 바뀌는 날(절입일) 기준입니다.</p>' +
      (quarters ? '<div class="pd-sub"><h3>네 구간 자금 전략</h3><div class="pd-quarters">' + quarters + '</div></div>' : '') +
      folio('05') +
      '</section>';
  }

  /* ---------- 06. 365일 ---------- */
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

    return '<section class="pd-sheet pd-page">' +
      runhead('06', '365일') +
      '<h2 class="pd-h2"><b>06</b>2027년 365일 재물운 — 핵심 길일·주의일</h2>' +
      '<p class="pd-sum">좋은 흐름 <b>' + cal.summary.good + '일</b> · 보통 ' + cal.summary.mid +
      '일 · 신중 <b>' + cal.summary.care + '일</b> (총 ' + cal.summary.total + '일)</p>' +
      '<table class="pd-table pd-table-cal"><thead><tr><th>달</th><th>좋은 날</th><th>신중한 날</th>' +
      '<th>주요 길일</th><th>주의일</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="pd-grid2 pd-toplists">' +
      '<div><p class="pd-sub-h">가장 좋은 날</p><ul class="pd-list">' + topGood + '</ul></div>' +
      '<div><p class="pd-sub-h">가장 조심할 날</p><ul class="pd-list">' + topCare + '</ul></div>' +
      '</div>' +
      foot() +
      folio('06') +
      '</section>';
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
      concernBlock(o.concern) +
      leakBlock(o.core, o.rep) +
      domains(o.rep) +
      months(o.rep) +
      calendar(o.cal);
    body += '</article>';
    return body;
  }

  root.PrintDoc = { build: build, version: 'v5-magazine' };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PrintDoc;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
